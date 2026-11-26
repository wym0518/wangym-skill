// 姓名：王一鸣 | 学号：24002060518 | 时间：2026-11-26 | 大模型：DeepSeek-V4.1-Flash
// 会话与消息数据模型
const wangymPool = require('../config/wangym_db');

async function wangymListSessions() {
  const [wangymRows] = await wangymPool.query(
    `SELECT s.wangym_id, s.wangym_title, s.wangym_summary, s.wangym_updated_at,
            (SELECT COUNT(*) FROM wangym_message m WHERE m.wangym_session_id = s.wangym_id) AS wangym_message_count
       FROM wangym_session s
      ORDER BY s.wangym_updated_at DESC, s.wangym_id DESC`
  );
  return wangymRows;
}

async function wangymCreateSession(wangymTitle) {
  const [wangymResult] = await wangymPool.query(
    'INSERT INTO wangym_session (wangym_title) VALUES (?)',
    [wangymTitle || '新会话']
  );
  return wangymResult.insertId;
}

async function wangymGetSession(wangymId) {
  const [wangymRows] = await wangymPool.query('SELECT * FROM wangym_session WHERE wangym_id = ?', [wangymId]);
  return wangymRows[0] || null;
}

async function wangymRenameSession(wangymId, wangymTitle) {
  await wangymPool.query('UPDATE wangym_session SET wangym_title = ? WHERE wangym_id = ?', [wangymTitle, wangymId]);
}

async function wangymDeleteSession(wangymId) {
  await wangymPool.query('DELETE FROM wangym_message WHERE wangym_session_id = ?', [wangymId]);
  await wangymPool.query('DELETE FROM wangym_session WHERE wangym_id = ?', [wangymId]);
}

async function wangymListMessages(wangymSessionId) {
  const [wangymRows] = await wangymPool.query(
    'SELECT wangym_id, wangym_role, wangym_content, wangym_created_at FROM wangym_message WHERE wangym_session_id = ? ORDER BY wangym_id',
    [wangymSessionId]
  );
  return wangymRows;
}

async function wangymInsertMessage(wangymSessionId, wangymRole, wangymContent) {
  await wangymPool.query(
    'INSERT INTO wangym_message (wangym_session_id, wangym_role, wangym_content) VALUES (?, ?, ?)',
    [wangymSessionId, wangymRole, wangymContent]
  );
  await wangymPool.query('UPDATE wangym_session SET wangym_updated_at = CURRENT_TIMESTAMP WHERE wangym_id = ?', [wangymSessionId]);
}

async function wangymUpdateSummary(wangymSessionId, wangymSummary) {
  await wangymPool.query('UPDATE wangym_session SET wangym_summary = ? WHERE wangym_id = ?', [wangymSummary, wangymSessionId]);
}

module.exports = {
  wangymListSessions,
  wangymCreateSession,
  wangymGetSession,
  wangymRenameSession,
  wangymDeleteSession,
  wangymListMessages,
  wangymInsertMessage,
  wangymUpdateSummary
};
