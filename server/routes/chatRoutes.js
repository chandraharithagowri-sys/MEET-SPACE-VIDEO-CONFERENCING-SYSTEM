import express from 'express';
import { getMeetingChats, sendChatMessage } from '../controllers/chatController.js';
import { optionalProtect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/meeting/:meetingId', optionalProtect, getMeetingChats);
router.post('/meeting/:meetingId', optionalProtect, sendChatMessage);

export default router;
