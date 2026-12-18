import express from 'express';
import {
  requestJoinMeeting,
  getParticipantStatus,
  getMeetingParticipants,
  approveParticipant,
  rejectParticipant,
  removeParticipant,
  leaveMeeting
} from '../controllers/participantController.js';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/join', optionalProtect, requestJoinMeeting);
router.get('/status/:participantId', optionalProtect, getParticipantStatus);
router.get('/meeting/:meetingId', optionalProtect, getMeetingParticipants);
router.patch('/:id/approve', protect, approveParticipant);
router.patch('/:id/reject', protect, rejectParticipant);
router.patch('/:id/remove', protect, removeParticipant);
router.patch('/:id/leave', optionalProtect, leaveMeeting);

export default router;
