// 姓名：王一鸣 | 学号：24002060518 | 时间：2026-11-26 | 大模型：DeepSeek-V4.1-Flash
// 会话管理控制器：会话创建、列表、重命名、删除与历史消息
const wangymSessionModel = require('../models/wangym_sessionModel');

function wangymFail(wangymRes, wangymMsg, wangymCode = 1) {
  return wangymRes.json({ code: wangymCode, msg: wangymMsg, data: null });
}

async function wangymListSessions(wangymReq, wangymRes) {
  try {
    const wangymList = await wangymSessionModel.wangymListSessions();
    console.log('[wangym_session] 会话列表数量：', wangymList.length);
    wangymRes.json({ code: 0, msg: '查询成功', data: { wangym_list: wangymList } });
  } catch (wangymErr) {
    console.error('[wangym_session] 查询会话失败：', wangymErr.message);
    wangymFail(wangymRes, '查询会话失败：' + wangymErr.message);
  }
}

async function wangymCreateSession(wangymReq, wangymRes) {
  try {
    const wangymTitle = String(wangymReq.body.wangym_title || '新会话').trim() || '新会话';
    const wangymId = await wangymSessionModel.wangymCreateSession(wangymTitle);
    console.log('[wangym_session] 新建会话：', { wangymId, wangymTitle });
    wangymRes.json({ code: 0, msg: '创建成功', data: { wangym_id: wangymId, wangym_title: wangymTitle } });
  } catch (wangymErr) {
    console.error('[wangym_session] 新建会话失败：', wangymErr.message);
    wangymFail(wangymRes, '新建会话失败：' + wangymErr.message);
  }
}

async function wangymRenameSession(wangymReq, wangymRes) {
  try {
    const wangymId = Number(wangymReq.params.id);
    const wangymTitle = String(wangymReq.body.wangym_title || '').trim();
    if (!wangymId || !wangymTitle) {
      return wangymFail(wangymRes, '会话 ID 和新标题不能为空');
    }
    await wangymSessionModel.wangymRenameSession(wangymId, wangymTitle);
    console.log('[wangym_session] 重命名会话：', { wangymId, wangymTitle });
    wangymRes.json({ code: 0, msg: '重命名成功', data: { wangym_id: wangymId, wangym_title: wangymTitle } });
  } catch (wangymErr) {
    console.error('[wangym_session] 重命名失败：', wangymErr.message);
    wangymFail(wangymRes, '重命名失败：' + wangymErr.message);
  }
}

async function wangymDeleteSession(wangymReq, wangymRes) {
  try {
    const wangymId = Number(wangymReq.params.id);
    if (!wangymId) {
      return wangymFail(wangymRes, '会话 ID 不合法');
    }
    await wangymSessionModel.wangymDeleteSession(wangymId);
    console.log('[wangym_session] 删除会话：', wangymId);
    wangymRes.json({ code: 0, msg: '删除成功', data: { wangym_id: wangymId } });
  } catch (wangymErr) {
    console.error('[wangym_session] 删除失败：', wangymErr.message);
    wangymFail(wangymRes, '删除失败：' + wangymErr.message);
  }
}

async function wangymListMessages(wangymReq, wangymRes) {
  try {
    const wangymId = Number(wangymReq.params.id);
    if (!wangymId) {
      return wangymFail(wangymRes, '会话 ID 不合法');
    }
    const wangymSession = await wangymSessionModel.wangymGetSession(wangymId);
    if (!wangymSession) {
      return wangymFail(wangymRes, '会话不存在');
    }
    const wangymMessages = await wangymSessionModel.wangymListMessages(wangymId);
    console.log('[wangym_session] 会话', wangymId, '消息数量：', wangymMessages.length);
    wangymRes.json({
      code: 0,
      msg: '查询成功',
      data: {
        wangym_session: {
          wangym_id: wangymSession.wangym_id,
          wangym_title: wangymSession.wangym_title,
          wangym_summary: wangymSession.wangym_summary || ''
        },
        wangym_list: wangymMessages
      }
    });
  } catch (wangymErr) {
    console.error('[wangym_session] 查询消息失败：', wangymErr.message);
    wangymFail(wangymRes, '查询消息失败：' + wangymErr.message);
  }
}

module.exports = {
  wangymListSessions,
  wangymCreateSession,
  wangymRenameSession,
  wangymDeleteSession,
  wangymListMessages
};
