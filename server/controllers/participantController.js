import crypto from 'crypto';
import Meeting from '../models/Meeting.js';
import Participant from '../models/Participant.js';
import Notification from '../models/Notification.js';

// Helper to verify whether a logged-in user or guest token is an admitted participant or host/admin
export const resolveMeetingCaller = async (req, meeting) => {
  const guestToken =
    req.headers['x-guest-token'] ||
    req.query.guestToken ||
    req.body?.guestToken ||
    '';

  if (req.user) {
    const isHost = meeting.host.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const participant = await Participant.findOne({
      meeting: meeting._id,
      user: req.user._id
    }).sort({ createdAt: -1 });
    return { isHost, isAdmin, participant, isGuest: false };
  }

  if (guestToken) {
    const participant = await Participant.findOne({
      meeting: meeting._id,
      guestToken,
      isGuest: true
    });
    if (participant) {
      return { isHost: false, isAdmin: false, participant, isGuest: true };
    }
  }

  return { isHost: false, isAdmin: false, participant: null, isGuest: false };
};

// @desc    Request to join a meeting (logged-in user or guest)
// @route   POST /api/participants/join
// @access  Public (optional auth)
export const requestJoinMeeting = async (req, res, next) => {
  try {
    const { meetingCode, guestName, passcode = '' } = req.body;

    if (!meetingCode || !meetingCode.trim()) {
      res.status(400);
      throw new Error('Meeting code is required');
    }

    const meeting = await Meeting.findOne({
      meetingCode: meetingCode.trim().toUpperCase()
    });

    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    if (meeting.status === 'ended' || meeting.status === 'cancelled') {
      res.status(400);
      throw new Error(`This meeting has already ${meeting.status}`);
    }

    const isHost = req.user && meeting.host.toString() === req.user._id.toString();
    const isAdmin = req.user && req.user.role === 'admin';

    // Validate passcode for non-host participants
    if (meeting.passcode && !isHost && !isAdmin) {
      if (passcode.trim() !== meeting.passcode) {
        res.status(400);
        throw new Error('Incorrect meeting passcode');
      }
    }

    // Authenticated user flow
    if (req.user) {
      // Auto-start scheduled meeting when host enters
      if (isHost && meeting.status === 'scheduled') {
        meeting.status = 'live';
        meeting.startedAt = new Date();
        await meeting.save();
      }

      const isInvited = meeting.invitedUsers.some(
        (u) => u.toString() === req.user._id.toString()
      );
      const autoAdmit = isHost || isAdmin || !meeting.requiresApproval || isInvited;

      let participant = await Participant.findOne({
        meeting: meeting._id,
        user: req.user._id
      });

      if (participant) {
        if (participant.status === 'removed' && !isHost && !isAdmin) {
          res.status(403);
          throw new Error('You were removed from this meeting by the host');
        }
        participant.displayName = req.user.name;
        participant.roleInMeeting = isHost ? 'host' : 'participant';
        participant.status = autoAdmit ? 'admitted' : 'waiting';
        if (autoAdmit) participant.joinedAt = new Date();
        participant.leftAt = null;
        await participant.save();
      } else {
        participant = await Participant.create({
          meeting: meeting._id,
          user: req.user._id,
          displayName: req.user.name,
          isGuest: false,
          roleInMeeting: isHost ? 'host' : 'participant',
          status: autoAdmit ? 'admitted' : 'waiting',
          joinedAt: autoAdmit ? new Date() : null
        });
      }

      const io = req.app.get('io');
      if (io) {
        if (participant.status === 'waiting') {
          io.to(meeting.meetingCode).emit('meeting:join-request', participant);
        } else {
          io.to(meeting.meetingCode).emit('meeting:participant-updated', participant);
        }
      }

      if (participant.status === 'waiting') {
        await Notification.create({
          user: meeting.host,
          title: 'Join Request',
          message: `${req.user.name} is waiting to join "${meeting.title}"`,
          type: 'join_request',
          relatedMeeting: meeting._id
        });
      }

      return res.status(200).json({
        success: true,
        message:
          participant.status === 'admitted'
            ? 'Joined meeting successfully'
            : 'Waiting for host approval',
        data: {
          participant,
          meetingCode: meeting.meetingCode,
          meetingId: meeting._id,
          guestToken: ''
        }
      });
    }

    // Guest user flow (unauthenticated)
    if (!meeting.allowGuest) {
      res.status(403);
      throw new Error('Guest participation is disabled for this meeting. Please sign in.');
    }

    if (!guestName || !guestName.trim()) {
      res.status(400);
      throw new Error('Please enter your display name to join as a guest');
    }

    const guestToken = crypto.randomBytes(24).toString('hex');
    const autoAdmitGuest = !meeting.requiresApproval;

    const participant = await Participant.create({
      meeting: meeting._id,
      user: null,
      guestName: guestName.trim(),
      guestToken,
      displayName: guestName.trim(),
      isGuest: true,
      roleInMeeting: 'guest',
      status: autoAdmitGuest ? 'admitted' : 'waiting',
      joinedAt: autoAdmitGuest ? new Date() : null
    });

    const io = req.app.get('io');
    if (io) {
      if (participant.status === 'waiting') {
        io.to(meeting.meetingCode).emit('meeting:join-request', participant);
      } else {
        io.to(meeting.meetingCode).emit('meeting:participant-updated', participant);
      }
    }

    if (participant.status === 'waiting') {
      await Notification.create({
        user: meeting.host,
        title: 'Guest Join Request',
        message: `Guest "${guestName.trim()}" is waiting to join "${meeting.title}"`,
        type: 'join_request',
        relatedMeeting: meeting._id
      });
    }

    res.status(201).json({
      success: true,
      message:
        participant.status === 'admitted'
          ? 'Joined meeting as guest'
          : 'Waiting for host approval',
      data: {
        participant,
        meetingCode: meeting.meetingCode,
        meetingId: meeting._id,
        guestToken
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Check participant waiting-room / admission status
// @route   GET /api/participants/status/:participantId
// @access  Public (validated by JWT or guestToken)
export const getParticipantStatus = async (req, res, next) => {
  try {
    const participant = await Participant.findById(req.params.participantId)
      .populate('meeting', 'meetingCode title status');

    if (!participant) {
      res.status(404);
      throw new Error('Participant record not found');
    }

    const guestToken = req.headers['x-guest-token'] || req.query.guestToken || '';
    const isOwnerUser =
      req.user && participant.user && participant.user.toString() === req.user._id.toString();
    const isOwnerGuest =
      participant.isGuest && guestToken && participant.guestToken === guestToken;

    if (!isOwnerUser && !isOwnerGuest && req.user?.role !== 'admin') {
      res.status(403);
      throw new Error('Unauthorized status check');
    }

    res.json({
      success: true,
      message: 'Status retrieved',
      data: {
        status: participant.status,
        meetingStatus: participant.meeting?.status,
        meetingCode: participant.meeting?.meetingCode,
        participant
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List participants (and waiting requests for host/admin) for a meeting
// @route   GET /api/participants/meeting/:meetingId
// @access  Private or Admitted Guest
export const getMeetingParticipants = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.meetingId);
    if (!meeting) {
      res.status(404);
      throw new Error('Meeting not found');
    }

    const { isHost, isAdmin, participant } = await resolveMeetingCaller(req, meeting);

    if (!isHost && !isAdmin && (!participant || participant.status !== 'admitted')) {
      res.status(403);
      throw new Error('Access denied. You must be admitted to this meeting.');
    }

    const filter = { meeting: meeting._id };
    if (!isHost && !isAdmin) {
      filter.status = 'admitted';
    }

    const participants = await Participant.find(filter)
      .populate('user', 'name email avatar')
      .select('-guestToken')
      .sort({ createdAt: 1 });

    res.json({
      success: true,
      message: 'Participants retrieved',
      data: participants
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve a waiting participant
// @route   PATCH /api/participants/:id/approve
// @access  Private (Host or Admin)
export const approveParticipant = async (req, res, next) => {
  try {
    const participant = await Participant.findById(req.params.id).populate('meeting');
    if (!participant || !participant.meeting) {
      res.status(404);
      throw new Error('Participant not found');
    }

    const isHost = participant.meeting.host.toString() === req.user._id.toString();
    if (!isHost && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Only the meeting host or admin can approve participants');
    }

    participant.status = 'admitted';
    participant.joinedAt = new Date();
    await participant.save();

    const io = req.app.get('io');
    if (io) {
      io.to(participant.meeting.meetingCode).emit('participant:approved', {
        participantId: participant._id,
        participant
      });
      io.to(participant.meeting.meetingCode).emit('meeting:participant-updated', participant);
    }

    res.json({
      success: true,
      message: `${participant.displayName} has been admitted`,
      data: participant
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject a waiting participant
// @route   PATCH /api/participants/:id/reject
// @access  Private (Host or Admin)
export const rejectParticipant = async (req, res, next) => {
  try {
    const participant = await Participant.findById(req.params.id).populate('meeting');
    if (!participant || !participant.meeting) {
      res.status(404);
      throw new Error('Participant not found');
    }

    const isHost = participant.meeting.host.toString() === req.user._id.toString();
    if (!isHost && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Only the meeting host or admin can reject participants');
    }

    participant.status = 'rejected';
    await participant.save();

    const io = req.app.get('io');
    if (io) {
      io.to(participant.meeting.meetingCode).emit('participant:rejected', {
        participantId: participant._id
      });
    }

    res.json({
      success: true,
      message: `${participant.displayName} was declined`,
      data: participant
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove an admitted participant from a meeting
// @route   PATCH /api/participants/:id/remove
// @access  Private (Host or Admin)
export const removeParticipant = async (req, res, next) => {
  try {
    const participant = await Participant.findById(req.params.id).populate('meeting');
    if (!participant || !participant.meeting) {
      res.status(404);
      throw new Error('Participant not found');
    }

    const isHost = participant.meeting.host.toString() === req.user._id.toString();
    if (!isHost && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Only the meeting host or admin can remove participants');
    }

    if (participant.roleInMeeting === 'host') {
      res.status(400);
      throw new Error('Cannot remove the meeting host');
    }

    participant.status = 'removed';
    participant.leftAt = new Date();
    await participant.save();

    const io = req.app.get('io');
    if (io) {
      io.to(participant.meeting.meetingCode).emit('participant:removed', {
        participantId: participant._id
      });
    }

    res.json({
      success: true,
      message: `${participant.displayName} removed from meeting`,
      data: participant
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark participant as left
// @route   PATCH /api/participants/:id/leave
// @access  Public (validated by JWT or guestToken)
export const leaveMeeting = async (req, res, next) => {
  try {
    const participant = await Participant.findById(req.params.id).populate('meeting');
    if (!participant) {
      res.status(404);
      throw new Error('Participant not found');
    }

    const guestToken = req.headers['x-guest-token'] || req.body?.guestToken || '';
    const isOwnerUser =
      req.user && participant.user && participant.user.toString() === req.user._id.toString();
    const isOwnerGuest =
      participant.isGuest && guestToken && participant.guestToken === guestToken;

    if (!isOwnerUser && !isOwnerGuest && req.user?.role !== 'admin') {
      res.status(403);
      throw new Error('Unauthorized leave action');
    }

    if (participant.status === 'admitted' || participant.status === 'waiting') {
      participant.status = 'left';
      participant.leftAt = new Date();
      await participant.save();
    }

    const io = req.app.get('io');
    if (io && participant.meeting) {
      io.to(participant.meeting.meetingCode).emit('meeting:participant-updated', participant);
    }

    res.json({
      success: true,
      message: 'Left meeting',
      data: participant
    });
  } catch (error) {
    next(error);
  }
};
