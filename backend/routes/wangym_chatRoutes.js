// 姓名：王一鸣 | 学号：24002060518 | 时间：2026-11-26 | 大模型：DeepSeek-V4.1-Flash
// AI 聊天路由（含会话管理）
const express = require('express');
const { wangymChat } = require('../controllers/wangym_chatController');
const wangymSessionController = require('../controllers/wangym_sessionController');

const wangymChatRouter = express.Router();

wangymChatRouter.get('/session/list', wangymSessionController.wangymListSessions);
wangymChatRouter.post('/session/create', wangymSessionController.wangymCreateSession);
wangymChatRouter.patch('/session/:id', wangymSessionController.wangymRenameSession);
wangymChatRouter.delete('/session/:id', wangymSessionController.wangymDeleteSession);
wangymChatRouter.get('/session/:id/messages', wangymSessionController.wangymListMessages);

wangymChatRouter.post('/', wangymChat);

module.exports = wangymChatRouter;
