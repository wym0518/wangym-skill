// 姓名：王一鸣 | 学号：24002060518 | 时间：2026-11-23 | 大模型：DeepSeek-V4.1-Flash
// AI 聊天控制器：转发请求到硅基流动 / 七牛（OpenAI 兼容接口），并在控制台输出收发数据
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const wangymSessionModel = require('../models/wangym_sessionModel');

const WANGYM_HISTORY_BUDGET = 1200;

// 会话模式下：从数据库取历史，超预算的早期消息压缩进摘要
async function wangymBuildSessionMessages(wangymSessionId, wangymMessage) {
  const wangymSession = await wangymSessionModel.wangymGetSession(wangymSessionId);
  if (!wangymSession) {
    return { error: '会话不存在' };
  }

  const wangymHistory = await wangymSessionModel.wangymListMessages(wangymSessionId);
  const wangymKept = [];
  let wangymUsed = 0;
  for (let wangymIndex = wangymHistory.length - 1; wangymIndex >= 0; wangymIndex--) {
    const wangymLength = String(wangymHistory[wangymIndex].wangym_content || '').length;
    if (wangymUsed + wangymLength > WANGYM_HISTORY_BUDGET) break;
    wangymUsed += wangymLength;
    wangymKept.unshift(wangymHistory[wangymIndex]);
  }

  const wangymOlder = wangymHistory.slice(0, wangymHistory.length - wangymKept.length);
  let wangymSummary = wangymSession.wangym_summary || '';
  if (wangymOlder.length) {
    const wangymExtra = wangymOlder
      .map((wangymItem) => (wangymItem.wangym_role === 'user' ? '用户：' : '助手：') +
        String(wangymItem.wangym_content || '').replace(/\s+/g, ' ').slice(0, 40))
      .join('；');
    wangymSummary = (wangymSummary ? wangymSummary + '；' : '') + wangymExtra;
    if (wangymSummary.length > 800) {
      wangymSummary = wangymSummary.slice(-800);
    }
    await wangymSessionModel.wangymUpdateSummary(wangymSessionId, wangymSummary);
    console.log('[wangym_session] 已压缩早期消息，摘要长度：', wangymSummary.length);
  }

  const wangymMessages = [{ role: 'system', content: '你是一个有用的助手，请用简洁友好的中文回答问题。' }];
  if (wangymSummary) {
    wangymMessages.push({ role: 'system', content: '以下是本次会话早期内容的摘要，可结合它理解上下文：' + wangymSummary });
  }
  for (const wangymItem of wangymKept) {
    wangymMessages.push({ role: wangymItem.wangym_role, content: wangymItem.wangym_content });
  }
  wangymMessages.push({ role: 'user', content: wangymMessage });

  await wangymSessionModel.wangymInsertMessage(wangymSessionId, 'user', wangymMessage);
  return { messages: wangymMessages, sessionId: wangymSessionId, summary: wangymSummary };
}

const wangymProviders = {
  siliconflow: {
    wangymBaseUrlEnv: 'LLM_BASE_URL',
    wangymBaseUrlDefault: 'https://api.siliconflow.cn/v1',
    wangymKeyEnv: 'LLM_API_KEY',
    wangymModelEnv: 'LLM_MODEL',
    wangymDefaultModel: 'deepseek-ai/DeepSeek-V4-Flash'
  },
  qiniu: {
    wangymBaseUrlEnv: 'QINIU_BASE_URL',
    wangymBaseUrlDefault: 'https://api.qnaigc.com/v1',
    wangymKeyEnv: 'QINIU_API_KEY',
    wangymModelEnv: 'QINIU_MODEL',
    wangymDefaultModel: 'qiniu/conatus-free'
  }
};

// POST /api/chat 发送对话消息给大模型
async function wangymChat(wangymReq, wangymRes) {
  const wangymBody = wangymReq.body || {};
  const wangymProviderName = String(wangymBody.provider || 'siliconflow');
  let wangymMessages = wangymBody.messages;
  const wangymSessionId = Number(wangymBody.sessionId) || 0;
  let wangymSummaryUsed = '';

  if (wangymSessionId) {
    const wangymMessage = String(wangymBody.message || '').trim();
    if (!wangymMessage) {
      return wangymRes.json({ code: 1, msg: 'message 不能为空', data: null });
    }
    const wangymBuilt = await wangymBuildSessionMessages(wangymSessionId, wangymMessage);
    if (wangymBuilt.error) {
      return wangymRes.json({ code: 1, msg: wangymBuilt.error, data: null });
    }
    wangymMessages = wangymBuilt.messages;
    wangymSummaryUsed = wangymBuilt.summary || '';
  }

  if (!Array.isArray(wangymMessages) || wangymMessages.length === 0) {
    return wangymRes.json({ code: 1, msg: 'messages 不能为空', data: null });
  }

  const wangymProvider = wangymProviders[wangymProviderName];
  if (!wangymProvider) {
    return wangymRes.json({ code: 1, msg: '不支持的模型提供方：' + wangymProviderName, data: null });
  }

  const wangymApiKey = process.env[wangymProvider.wangymKeyEnv];
  if (!wangymApiKey) {
    return wangymRes.json({
      code: 1,
      msg: '未配置 API Key，请在 backend/.env 中填写 ' + wangymProvider.wangymKeyEnv,
      data: null
    });
  }

  const wangymModel = process.env[wangymProvider.wangymModelEnv] || wangymProvider.wangymDefaultModel;
  const wangymBaseUrl = (process.env[wangymProvider.wangymBaseUrlEnv] || wangymProvider.wangymBaseUrlDefault).replace(/\/+$/, '');
  const wangymPayload = { model: wangymModel, messages: wangymMessages, stream: false };

  console.log('【发给大模型】' + wangymProviderName + ' | 模型：' + wangymModel + ' | 消息数：' + wangymMessages.length);
  wangymMessages.forEach((wangymItem, wangymIndex) => {
    const wangymPreview = String(wangymItem.content || '').replace(/\s+/g, ' ').slice(0, 120);
    console.log('  [' + (wangymIndex + 1) + '] ' + wangymItem.role + '：' + wangymPreview);
  });

  try {
    const wangymResponse = await fetch(wangymBaseUrl + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + wangymApiKey
      },
      body: JSON.stringify(wangymPayload),
      signal: AbortSignal.timeout(60000)
    });

    const wangymResult = await wangymResponse.json();
    const wangymUsage = wangymResult.usage || {};
    const wangymReplyText = (wangymResult.choices && wangymResult.choices[0] && wangymResult.choices[0].message
      && wangymResult.choices[0].message.content) || '';
    console.log('【模型返回】' + wangymProviderName + ' | 状态码：' + wangymResponse.status + ' | tokens：' + (wangymUsage.total_tokens || '-'));
    console.log('  内容：' + wangymReplyText.replace(/\s+/g, ' ').slice(0, 300));

    if (!wangymResponse.ok) {
      const wangymMessage = (wangymResult.error && wangymResult.error.message) || ('大模型接口返回状态码 ' + wangymResponse.status);
      return wangymRes.json({ code: 1, msg: '大模型调用失败：' + wangymMessage, data: null });
    }

    const wangymReply = wangymReplyText;

    if (wangymSessionId && wangymReply) {
      await wangymSessionModel.wangymInsertMessage(wangymSessionId, 'assistant', wangymReply);
    }

    wangymRes.json({
      code: 0,
      msg: '对话成功',
      data: {
        wangym_reply: wangymReply,
        wangym_model: wangymResult.model || wangymModel,
        wangym_usage: wangymResult.usage || null,
        wangym_session_id: wangymSessionId || null,
        wangym_summary_used: !!wangymSummaryUsed
      }
    });
  } catch (wangymErr) {
    console.error('[wangym_chat] 调用异常：', wangymErr.message);
    wangymRes.json({ code: 1, msg: '大模型调用异常：' + wangymErr.message, data: null });
  }
}

module.exports = { wangymChat };
