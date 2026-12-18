import Meeting from '../models/Meeting.js';
import Participant from '../models/Participant.js';
import ChatMessage from '../models/ChatMessage.js';
import SharedFile from '../models/SharedFile.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

// Generate a readable unique code like MS-4821-9034
const generateUniqueMeetingCode = async () => {
  const randomChunk = () => Math.floor(1000 + Math.random() * 9000).toString();
  let code = `MS-${randomChunk()}-${randomChunk()}`;
  let exists = await Meeting.findOne({ meetingCode: code });
  while (exists) {
    code = `MS-${randomChunk()}-${randomChunk()}`;
    exists = await Meeting.findOne({ meetingCode: code });
  }
  return code;
};

// Resolve comma-separated or array of invite emails to existing User documents
const resolveInvitedUsers = async (inviteEmails, hostId) => {
  if (!inviteEmails) return [];
  const rawList = Array.isArray(inviteEmails)
    ? inviteEmails
    : String(inviteEmails).split(',');

  const cleanedEmails = rawList
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e && /^\S+@\S+\.\S+$/.test(e));

  if (cleanedEmails.length === 0) return [];

  const users = await User.find({
    email: { $in: cleanedEmails },
    _id: { $ne: hostId },
    isActive: { $ne: false }
  }).select('_id name email');

  return users;
};

// @desc    Get meetings for current user (or all for admin) with search, filter, pagination
// @route   GET /api/meetings
// @access  Private
export const getMeetings = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const search = (req.query.search || '').trim();
    const status = (req.query.status || '').trim();
    const type = (req.query.type || '').trim();
    const scope = (req.query.scope || '').trim(); // 'all' for admin

    const filter = {};

    // Non-admins only see meetings they host, were invited to, or participated in
    if (req.user.role !== 'admin' || scope !== 'all') {
      const participatedMeetingIds = await Participant.distinct('meeting', {
        user: req.user._id
      });
      filter.$or = [
        { host: req.user._id },
        { invitedUsers: req.user._id },
        { _id: { $in: participatedMeetingIds } }
      ];
    }

    if (status) {
      filter.status = status;
    }
    if (type) {
      filter.type = type;
    }
    if (search) {
      const regex = new RegExp(search, 'i');
      const searchFilter = { $or: [{ title: regex }, { meetingCode: regex }, { description: regex }] };
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, searchFilter];
        delete filter.$or;
      } else {
        filter.$or = searchFilter.$or;
      }
    }

    const total = await Meeting.countDocuments(filter);
    const pages = Math.max(Math.ceil(total / limit), 1);
    const items = await Meeting.find(filter)
      .populate('host', 'name email avatar')
      .populate('invitedUsers', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      message: 'Meetings retrieved successfully',
      data: {
        items,
        total,
        page,
        pages
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get summary statistics for user dashboard
// @route   GET /api/meetings/stats
// @access  Private
export const getMeetingStats = async (req, res, next) => {
  try {
    const participatedMeetingIds = await Participant.distinct('meeting', {
      user: req.user._id
    });

    const userScope = {
      $or: [
        { host: req.user._id },
        { invitedUsers: req.user._id },
        { _id: { $in: participatedMeetingIds } }
      ]
    };

    const [totalMeetings, liveCount, scheduledCount, endedCount, hostedCount] = await Promise.all([
      Meeting.countDocuments(userScope),
      Meeting.countDocuments({ ...userScope, status: 'live' }),
      Meeting.countDocuments({ ...userScope, status: 'scheduled' }),
      Meeting.countDocuments({ ...userScope, status: 'ended' }),
      Meeting.countDocuments({ host: req.user._id })
    ]);

    res.json({
      success: true,
      message: 'Meeting statistics retrieved',
      data: {
        totalMeetings,
        liveCount,
        scheduledCount,
        endedCount,
        hostedCount
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public lobby metadata by meeting code (safe for guests)
// @route   GET /api/meetings/code/:meetingCode
// @access  Public (optional auth)
export const getMeetingByCode = async (req, res, next) => {
  try {
    const code = (req.params.meetingCode || '').trim().toUpperCase();
    const meeting = await Meeting.findOne({ meetingCode: code })
      .populate('host', 'name email avatar');

    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found. Please verify the Meeting ID.');
    }

    const isHost = req.user && meeting.host._id.toString() === req.user._id.toString();

    res.json({
      success: true,
      message: 'Meeting found',
      data: {
        _id: meeting._id,
        meetingCode: meeting.meetingCode,
        title: meeting.title,
        description: meeting.description,
        host: {
          _id: meeting.host._id,
          name: meeting.host.name,
          avatar: meeting.host.avatar
        },
        type: meeting.type,
        scheduledAt: meeting.scheduledAt,
        durationMinutes: meeting.durationMinutes,
        status: meeting.status,
        requiresApproval: meeting.requiresApproval,
        allowGuest: meeting.allowGuest,
        hasPasscode: Boolean(meeting.passcode),
        isHost: Boolean(isHost)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single meeting details (with participants, chats, files counts)
// @route   GET /api/meetings/:id
// @access  Private (Host, Invited, Participant, or Admin)
export const getMeetingById = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id)
      .populate('host', 'name email avatar')
      .populate('invitedUsers', 'name email');

    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    const isHost = meeting.host._id.toString() === req.user._id.toString();
    const isInvited = meeting.invitedUsers.some(
      (u) => u._id.toString() === req.user._id.toString()
    );
    const hasParticipated = await Participant.exists({
      meeting: meeting._id,
      user: req.user._id
    });

    if (!isHost && !isInvited && !hasParticipated && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('You do not have permission to view this meeting');
    }

    const [participants, chats, files] = await Promise.all([
      Participant.find({ meeting: meeting._id })
        .populate('user', 'name email avatar')
        .sort({ createdAt: 1 }),
      ChatMessage.find({ meeting: meeting._id }).sort({ createdAt: 1 }),
      SharedFile.find({ meeting: meeting._id }).sort({ createdAt: -1 })
    ]);

    res.json({
      success: true,
      message: 'Meeting details retrieved',
      data: {
        meeting,
        participants,
        chats,
        files
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create instant or scheduled meeting
// @route   POST /api/meetings
// @access  Private
export const createMeeting = async (req, res, next) => {
  try {
    const {
      title,
      description,
      type = 'instant',
      scheduledAt,
      durationMinutes = 60,
      requiresApproval = true,
      allowGuest = true,
      passcode = '',
      inviteEmails
    } = req.body;

    const meetingTitle =
      (title && title.trim()) ||
      (type === 'instant' ? `${req.user.name}'s Instant Meeting` : '');

    if (!meetingTitle) {
      res.status(400);
      throw new Error('Meeting title is required');
    }

    const meetingCode = await generateUniqueMeetingCode();
    const invited = await resolveInvitedUsers(inviteEmails, req.user._id);

    const isInstant = type === 'instant';

    const meeting = await Meeting.create({
      meetingCode,
      title: meetingTitle,
      description: description || '',
      host: req.user._id,
      type,
      scheduledAt: isInstant ? new Date() : scheduledAt || new Date(),
      durationMinutes: Number(durationMinutes) || 60,
      status: isInstant ? 'live' : 'scheduled',
      requiresApproval: Boolean(requiresApproval),
      allowGuest: Boolean(allowGuest),
      passcode: passcode ? passcode.trim() : '',
      invitedUsers: invited.map((u) => u._id),
      startedAt: isInstant ? new Date() : null
    });

    // Register creator as admitted host participant for instant meetings
    if (isInstant) {
      await Participant.create({
        meeting: meeting._id,
        user: req.user._id,
        displayName: req.user.name,
        isGuest: false,
        roleInMeeting: 'host',
        status: 'admitted',
        joinedAt: new Date()
      });
    }

    // Send in-app invite notifications to invited registered users
    if (invited.length > 0) {
      await Notification.insertMany(
        invited.map((u) => ({
          user: u._id,
          title: 'Meeting Invitation',
          message: `${req.user.name} invited you to "${meeting.title}" (${meeting.meetingCode})`,
          type: 'invite',
          relatedMeeting: meeting._id
        }))
      );
    }

    const populated = await Meeting.findById(meeting._id)
      .populate('host', 'name email avatar')
      .populate('invitedUsers', 'name email');

    res.status(201).json({
      success: true,
      message: isInstant ? 'Instant meeting created' : 'Meeting scheduled successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update meeting settings
// @route   PUT /api/meetings/:id
// @access  Private (Host or Admin)
export const updateMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    if (
      meeting.host.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Only the host or an admin can update this meeting');
    }

    const {
      title,
      description,
      scheduledAt,
      durationMinutes,
      requiresApproval,
      allowGuest,
      passcode,
      status,
      inviteEmails
    } = req.body;

    if (title !== undefined) meeting.title = title.trim();
    if (description !== undefined) meeting.description = description.trim();
    if (scheduledAt !== undefined) meeting.scheduledAt = scheduledAt;
    if (durationMinutes !== undefined) meeting.durationMinutes = Number(durationMinutes);
    if (requiresApproval !== undefined) meeting.requiresApproval = Boolean(requiresApproval);
    if (allowGuest !== undefined) meeting.allowGuest = Boolean(allowGuest);
    if (passcode !== undefined) meeting.passcode = passcode.trim();
    if (status !== undefined && ['scheduled', 'cancelled'].includes(status)) {
      meeting.status = status;
    }

    if (inviteEmails !== undefined) {
      const invited = await resolveInvitedUsers(inviteEmails, meeting.host);
      meeting.invitedUsers = invited.map((u) => u._id);
    }

    await meeting.save();

    const populated = await Meeting.findById(meeting._id)
      .populate('host', 'name email avatar')
      .populate('invitedUsers', 'name email');

    res.json({
      success: true,
      message: 'Meeting updated successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Start a scheduled meeting
// @route   PATCH /api/meetings/:id/start
// @access  Private (Host or Admin)
export const startMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    if (
      meeting.host.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Only the host or an admin can start this meeting');
    }

    if (meeting.status === 'ended' || meeting.status === 'cancelled') {
      res.status(400);
      throw new Error(`Cannot start a ${meeting.status} meeting`);
    }

    meeting.status = 'live';
    if (!meeting.startedAt) meeting.startedAt = new Date();
    await meeting.save();

    const io = req.app.get('io');
    if (io) {
      io.to(meeting.meetingCode).emit('meeting:started', {
        meetingId: meeting._id,
        meetingCode: meeting.meetingCode
      });
    }

    res.json({
      success: true,
      message: 'Meeting is now live',
      data: meeting
    });
  } catch (error) {
    next(error);
  }
};

// @desc    End a live meeting for all participants
// @route   PATCH /api/meetings/:id/end
// @access  Private (Host or Admin)
export const endMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    if (
      meeting.host.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Only the host or an admin can end this meeting');
    }

    meeting.status = 'ended';
    meeting.endedAt = new Date();
    await meeting.save();

    // Mark active or waiting participants as left
    await Participant.updateMany(
      { meeting: meeting._id, status: { $in: ['waiting', 'admitted'] } },
      { status: 'left', leftAt: new Date() }
    );

    const io = req.app.get('io');
    if (io) {
      io.to(meeting.meetingCode).emit('meeting:ended', {
        meetingId: meeting._id,
        meetingCode: meeting.meetingCode,
        endedBy: req.user.name
      });
    }

    res.json({
      success: true,
      message: 'Meeting ended for all participants',
      data: meeting
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a meeting and its associated records
// @route   DELETE /api/meetings/:id
// @access  Private (Host or Admin)
export const deleteMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    if (
      meeting.host.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Only the host or an admin can delete this meeting');
    }

    await Promise.all([
      Participant.deleteMany({ meeting: meeting._id }),
      ChatMessage.deleteMany({ meeting: meeting._id }),
      SharedFile.deleteMany({ meeting: meeting._id }),
      Notification.deleteMany({ relatedMeeting: meeting._id }),
      meeting.deleteOne()
    ]);

    res.json({
      success: true,
      message: 'Meeting deleted successfully',
      data: { _id: req.params.id }
    });
  } catch (error) {
    next(error);
  }
};
