// 姓名：王一鸣 | 学号：24002060518 | 时间：2026-11-26 | 大模型：DeepSeek-V4.1-Flash
// AI 聊天页逻辑：会话管理、历史加载、多轮对话与 Markdown 渲染
(function () {
  var wangymBox = document.getElementById('wangym_chat_box');
  var wangymProvider = wangymBox.dataset.provider || 'siliconflow';
  var wangymWelcome = wangymBox.dataset.welcome || '你好，我是 AI 助手。';
  var wangymMessagesEl = document.getElementById('wangym_chat_messages');
  var wangymInput = document.getElementById('wangym_chat_input');
  var wangymSendBtn = document.getElementById('wangym_chat_send');
  var wangymSessionsEl = document.getElementById('wangym_chat_sessions');
  var wangymTitleEl = document.getElementById('wangym_chat_title');
  var wangymSummaryEl = document.getElementById('wangym_chat_summary');

  var wangymSending = false;
  var wangymSessionId = null;

  function wangymEscape(wangymText) {
    return String(wangymText || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // 轻量 Markdown 渲染：代码块、行内代码、加粗、列表
  function wangymRenderMarkdown(wangymText) {
    var wangymHtml = wangymEscape(wangymText);
    wangymHtml = wangymHtml.replace(/```([\s\S]*?)```/g, function (wangymMatch, wangymCode) {
      return '<pre><code>' + wangymCode.replace(/^\n+|\n+$/g, '') + '</code></pre>';
    });
    wangymHtml = wangymHtml.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    wangymHtml = wangymHtml.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    wangymHtml = wangymHtml.replace(/^### (.*)$/gm, '<strong>$1</strong>');
    wangymHtml = wangymHtml.replace(/^- (.*)$/gm, '• $1');
    wangymHtml = wangymHtml.replace(/\n/g, '<br />');
    return wangymHtml;
  }

  function wangymAppendMessage(wangymRole, wangymText) {
    var wangymNode = document.createElement('div');
    wangymNode.className = 'wangym_chat_msg ' + (wangymRole === 'user' ? 'is_user' : 'is_ai');
    var wangymBubble = document.createElement('div');
    wangymBubble.className = 'wangym_chat_bubble';
    if (wangymRole === 'user') {
      wangymBubble.textContent = wangymText;
    } else {
      wangymBubble.innerHTML = wangymRenderMarkdown(wangymText);
    }
    var wangymAvatar = document.createElement('span');
    wangymAvatar.className = 'wangym_chat_avatar';
    wangymAvatar.textContent = wangymRole === 'user' ? '我' : 'AI';
    wangymNode.appendChild(wangymAvatar);
    wangymNode.appendChild(wangymBubble);
    wangymMessagesEl.appendChild(wangymNode);
    wangymMessagesEl.scrollTop = wangymMessagesEl.scrollHeight;
    return wangymNode;
  }

  function wangymAppendError(wangymText) {
    var wangymNode = wangymAppendMessage('ai', wangymText);
    wangymNode.classList.add('is_error');
  }

  async function wangymRequest(wangymUrl, wangymOptions) {
    var wangymResponse = await fetch(wangymUrl, wangymOptions);
    var wangymData = await wangymResponse.json();
    console.log('[wangym_chat] 接口响应：' + wangymUrl + ' code=' + wangymData.code + ' msg=' + wangymData.msg);
    if (wangymData.code !== 0) {
      console.error('[wangym_chat] 接口失败：', wangymData.msg);
      throw new Error(wangymData.msg || '接口调用失败');
    }
    return wangymData.data;
  }

  async function wangymLoadSessions(wangymKeepActive) {
    var wangymData = await wangymRequest('/api/chat/session/list');
    var wangymSessions = wangymData.wangym_list || [];
    wangymSessionsEl.innerHTML = '';
    wangymSessions.forEach(function (wangymItem) {
      var wangymNode = document.createElement('div');
      wangymNode.className = 'wangym_chat_session' + (wangymItem.wangym_id === wangymSessionId ? ' is_active' : '');
      wangymNode.innerHTML =
        '<div class="wangym_chat_session_body">' +
        '<strong>' + wangymEscape(wangymItem.wangym_title) + '</strong>' +
        '<span>' + wangymItem.wangym_message_count + ' 条消息</span>' +
        '</div>' +
        '<div class="wangym_chat_session_ops">' +
        '<button type="button" data-op="rename">改名</button>' +
        '<button type="button" data-op="delete">删除</button>' +
        '</div>';

      wangymNode.querySelector('.wangym_chat_session_body').addEventListener('click', function () {
        wangymSelectSession(wangymItem.wangym_id);
      });

      wangymNode.querySelector('[data-op="rename"]').addEventListener('click', async function (wangymEvent) {
        wangymEvent.stopPropagation();
        var wangymTitle = prompt('输入新的会话名称', wangymItem.wangym_title);
        if (!wangymTitle || !wangymTitle.trim()) return;
        try {
          await wangymRequest('/api/chat/session/' + wangymItem.wangym_id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ wangym_title: wangymTitle.trim() })
          });
          await wangymLoadSessions();
          if (wangymItem.wangym_id === wangymSessionId) {
            wangymTitleEl.textContent = wangymTitle.trim();
          }
        } catch (wangymErr) {
          alert(wangymErr.message);
        }
      });

      wangymNode.querySelector('[data-op="delete"]').addEventListener('click', async function (wangymEvent) {
        wangymEvent.stopPropagation();
        if (!confirm('确定删除会话「' + wangymItem.wangym_title + '」及其消息吗？')) return;
        try {
          await wangymRequest('/api/chat/session/' + wangymItem.wangym_id, { method: 'DELETE' });
          if (wangymItem.wangym_id === wangymSessionId) {
            wangymSessionId = null;
            wangymTitleEl.textContent = '新会话';
            wangymSummaryEl.textContent = '';
          }
          await wangymLoadSessions();
          if (!wangymSessionId) {
            await wangymCreateSession();
          }
        } catch (wangymErr) {
          alert(wangymErr.message);
        }
      });

      wangymSessionsEl.appendChild(wangymNode);
    });

    if (!wangymKeepActive && wangymSessions.length) {
      var wangymExists = wangymSessions.some(function (wangymItem) {
        return wangymItem.wangym_id === wangymSessionId;
      });
      if (!wangymExists) {
        await wangymSelectSession(wangymSessions[0].wangym_id);
      }
    }
    return wangymSessions;
  }

  async function wangymCreateSession() {
    var wangymData = await wangymRequest('/api/chat/session/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wangym_title: '新会话' })
    });
    wangymSessionId = wangymData.wangym_id;
    wangymTitleEl.textContent = wangymData.wangym_title;
    wangymSummaryEl.textContent = '';
    wangymMessagesEl.innerHTML = '';
    wangymAppendMessage('ai', wangymWelcome);
    await wangymLoadSessions(true);
    return wangymSessionId;
  }

  async function wangymSelectSession(wangymId) {
    wangymSessionId = wangymId;
    var wangymData = await wangymRequest('/api/chat/session/' + wangymId + '/messages');
    wangymTitleEl.textContent = wangymData.wangym_session.wangym_title;
    wangymSummaryEl.textContent = wangymData.wangym_session.wangym_summary ? '已压缩早期对话' : '';
    wangymMessagesEl.innerHTML = '';
    var wangymList = wangymData.wangym_list || [];
    if (!wangymList.length) {
      wangymAppendMessage('ai', wangymWelcome);
    } else {
      wangymList.forEach(function (wangymItem) {
        if (wangymItem.wangym_role === 'user' || wangymItem.wangym_role === 'assistant') {
          wangymAppendMessage(wangymItem.wangym_role === 'user' ? 'user' : 'ai', wangymItem.wangym_content);
        }
      });
    }
    await wangymLoadSessions(true);
  }

  async function wangymSend() {
    if (wangymSending) return;
    var wangymText = wangymInput.value.trim();
    if (!wangymText) return;
    if (!wangymSessionId) {
      await wangymCreateSession();
    }

    wangymAppendMessage('user', wangymText);
    wangymInput.value = '';
    wangymSending = true;
    wangymSendBtn.disabled = true;

    var wangymTyping = wangymAppendMessage('ai', '正在思考...');
    wangymTyping.classList.add('is_typing');

    var wangymPayload = { provider: wangymProvider, sessionId: wangymSessionId, message: wangymText };
    console.log('[wangym_chat] 发送给后端的数据：' + JSON.stringify(wangymPayload));

    try {
      var wangymResponse = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wangymPayload)
      });
      var wangymResult = await wangymResponse.json();
      var wangymReplyText = (wangymResult.data && wangymResult.data.wangym_reply) || '';
      var wangymUsage = (wangymResult.data && wangymResult.data.wangym_usage) || {};
      console.log('[wangym_chat] 从后端接收到的数据：code=' + wangymResult.code + ' msg=' + wangymResult.msg +
        ' reply=' + wangymReplyText.replace(/\s+/g, ' ').slice(0, 60) +
        ' model=' + (wangymResult.data && wangymResult.data.wangym_model) +
        ' total_tokens=' + (wangymUsage.total_tokens || '-') +
        ' sessionId=' + (wangymResult.data && wangymResult.data.wangym_session_id));

      wangymTyping.remove();

      if (wangymResult.code !== 0) {
        wangymAppendError('发送失败：' + wangymResult.msg);
        return;
      }

      wangymAppendMessage('ai', wangymResult.data.wangym_reply);
      if (wangymResult.data.wangym_summary_used) {
        wangymSummaryEl.textContent = '已压缩早期对话';
      }

      var wangymCurrentTitle = wangymTitleEl.textContent;
      if (wangymCurrentTitle === '新会话') {
        var wangymNewTitle = wangymText.slice(0, 14);
        try {
          await wangymRequest('/api/chat/session/' + wangymSessionId, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ wangym_title: wangymNewTitle })
          });
          wangymTitleEl.textContent = wangymNewTitle;
        } catch (wangymRenameErr) {
          console.warn('[wangym_chat] 自动命名失败：', wangymRenameErr.message);
        }
      }
      await wangymLoadSessions(true);
    } catch (wangymErr) {
      if (wangymTyping.parentNode) {
        wangymTyping.remove();
      }
      console.error('[wangym_chat] 请求出错：', wangymErr.message);
      wangymAppendError('发送失败：' + wangymErr.message);
    } finally {
      wangymSending = false;
      wangymSendBtn.disabled = false;
      wangymInput.focus();
    }
  }

  document.getElementById('wangym_chat_new').addEventListener('click', async function () {
    if (wangymSending) return;
    await wangymCreateSession();
  });

  wangymInput.addEventListener('keydown', function (wangymEvent) {
    if (wangymEvent.key === 'Enter' && !wangymEvent.shiftKey) {
      wangymEvent.preventDefault();
      wangymSend();
    }
  });

  document.getElementById('wangym_chat_form').addEventListener('submit', function (wangymEvent) {
    wangymEvent.preventDefault();
    wangymSend();
  });

  (async function wangymInit() {
    try {
      var wangymSessions = await wangymLoadSessions();
      if (wangymSessions.length) {
        await wangymSelectSession(wangymSessions[0].wangym_id);
      } else {
        await wangymCreateSession();
      }
      console.log('[wangym_chat] 页面初始化完成，provider=' + wangymProvider);
    } catch (wangymErr) {
      console.error('[wangym_chat] 初始化失败：', wangymErr.message);
      wangymAppendError('初始化失败：' + wangymErr.message);
    }
  })();
})();
