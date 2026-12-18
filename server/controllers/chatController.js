import Meeting from '../models/Meeting.js';
import ChatMessage from '../models/ChatMessage.js';
import { resolveMeetingCaller } from './participantController.js';

// @desc    Get chat history for a meeting
// @route   GET /api/chats/meeting/:meetingId
// @access  Private or Admitted Guest
export const getMeetingChats = async (req, res, next) => {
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
      throw new Error('You must be a meeting participant to view chat messages');
    }

    const messages = await ChatMessage.find({ meeting: meeting._id }).sort({ createdAt: 1 });

    res.json({
      success: true,
      message: 'Chat messages retrieved',
      data: messages
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send a chat message in a meeting
// @route   POST /api/chats/meeting/:meetingId
// @access  Private or Admitted Guest
export const sendChatMessage = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      res.status(400);
      throw new Error('Message text is required');
    }

    const meeting = await Meeting.findById(req.params.meetingId);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    const { isHost, isAdmin, participant, isGuest } = await resolveMeetingCaller(req, meeting);

    if (!isHost && !isAdmin && (!participant || participant.status !== 'admitted')) {
      res.status(403);
      throw new Error('Only admitted participants can send chat messages');
    }

    const senderName = req.user ? req.user.name : participant.displayName;

    const chatMessage = await ChatMessage.create({
      meeting: meeting._id,
      senderUser: req.user ? req.user._id : null,
      senderName,
      isGuest: Boolean(isGuest),
      message: message.trim()
    });

    const io = req.app.get('io');
    if (io) {
      io.to(meeting.meetingCode).emit('chat:message', chatMessage);
    }

    res.status(201).json({
      success: true,
      message: 'Message sent',
      data: chatMessage
    });
  } catch (error) {
    next(error);
  }
};
