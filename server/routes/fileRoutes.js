import express from 'express';
import {
  getMeetingFiles,
  uploadMeetingFile,
  deleteMeetingFile
} from '../controllers/fileController.js';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';
import { uploadMeetingAttachment } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/meeting/:meetingId', optionalProtect, getMeetingFiles);
router.post(
  '/meeting/:meetingId',
  optionalProtect,
  uploadMeetingAttachment.single('file'),
  uploadMeetingFile
);
router.delete('/:id', protect, deleteMeetingFile);

export default router;
