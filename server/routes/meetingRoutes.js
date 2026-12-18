import express from 'express';
import {
  getMeetings,
  getMeetingStats,
  getMeetingByCode,
  getMeetingById,
  createMeeting,
  updateMeeting,
  startMeeting,
  endMeeting,
  deleteMeeting
} from '../controllers/meetingController.js';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getMeetings);
router.get('/stats', protect, getMeetingStats);
router.get('/code/:meetingCode', optionalProtect, getMeetingByCode);
router.get('/:id', protect, getMeetingById);
router.post('/', protect, createMeeting);
router.put('/:id', protect, updateMeeting);
router.patch('/:id/start', protect, startMeeting);
router.patch('/:id/end', protect, endMeeting);
router.delete('/:id', protect, deleteMeeting);

export default router;
