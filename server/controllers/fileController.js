import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Meeting from '../models/Meeting.js';
import SharedFile from '../models/SharedFile.js';
import { resolveMeetingCaller } from './participantController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// @desc    List shared files for a meeting
// @route   GET /api/files/meeting/:meetingId
// @access  Private or Admitted Guest
export const getMeetingFiles = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.meetingId);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    const { isHost, isAdmin, participant } = await resolveMeetingCaller(req, meeting);
    const allowedStatuses = ['admitted', 'left'];
    if (!isHost && !isAdmin && (!participant || !allowedStatuses.includes(participant.status))) {
      res.status(403);
      throw new Error('You must be a meeting participant to view shared files');
    }

    const files = await SharedFile.find({ meeting: meeting._id }).sort({ createdAt: -1 });

    res.json({
      success: true,
      message: 'Shared files retrieved',
      data: files
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload and share a file inside a meeting
// @route   POST /api/files/meeting/:meetingId
// @access  Private or Admitted Guest
export const uploadMeetingFile = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.meetingId);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    const { isHost, isAdmin, participant } = await resolveMeetingCaller(req, meeting);
    if (!isHost && !isAdmin && (!participant || participant.status !== 'admitted')) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(403);
      throw new Error('Only admitted participants can share files');
    }

    if (!req.file) {
      res.status(400);
      throw new Error('Please attach a file to upload');
    }

    const uploaderName = req.user ? req.user.name : participant.displayName;

    const sharedFile = await SharedFile.create({
      meeting: meeting._id,
      uploadedBy: req.user ? req.user._id : null,
      uploaderName,
      originalName: req.file.originalname,
      fileName: req.file.filename,
      fileUrl: `/uploads/${req.file.filename}`,
      mimeType: req.file.mimetype,
      fileSize: req.file.size
    });

    const io = req.app.get('io');
    if (io) {
      io.to(meeting.meetingCode).emit('file:shared', sharedFile);
    }

    res.status(201).json({
      success: true,
      message: 'File shared successfully',
      data: sharedFile
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a shared file
// @route   DELETE /api/files/:id
// @access  Private (Uploader, Host, or Admin)
export const deleteMeetingFile = async (req, res, next) => {
  try {
    const fileRecord = await SharedFile.findById(req.params.id).populate('meeting');
    if (!fileRecord) {
      res.status(404);
      throw new Error('Shared file not found');
    }

    const isUploader =
      fileRecord.uploadedBy && fileRecord.uploadedBy.toString() === req.user._id.toString();
    const isHost =
      fileRecord.meeting && fileRecord.meeting.host.toString() === req.user._id.toString();

    if (!isUploader && !isHost && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('You do not have permission to delete this file');
    }

    const diskPath = path.join(__dirname, '..', 'uploads', fileRecord.fileName);
    if (fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }

    await fileRecord.deleteOne();

    res.json({
      success: true,
      message: 'File deleted successfully',
      data: { _id: req.params.id }
    });
  } catch (error) {
    next(error);
  }
};
