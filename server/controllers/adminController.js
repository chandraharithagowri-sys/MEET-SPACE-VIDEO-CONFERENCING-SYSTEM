import User from '../models/User.js';
import Meeting from '../models/Meeting.js';
import Participant from '../models/Participant.js';
import SharedFile from '../models/SharedFile.js';
import ChatMessage from '../models/ChatMessage.js';
import Notification from '../models/Notification.js';

// @desc    Get platform-wide analytics for Admin Dashboard
// @route   GET /api/admin/overview
// @access  Private (Admin)
export const getAdminOverview = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      totalMeetings,
      liveMeetings,
      scheduledMeetings,
      endedMeetings,
      totalFiles,
      totalMessages,
      recentMeetings,
      recentUsers
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      Meeting.countDocuments(),
      Meeting.countDocuments({ status: 'live' }),
      Meeting.countDocuments({ status: 'scheduled' }),
      Meeting.countDocuments({ status: 'ended' }),
      SharedFile.countDocuments(),
      ChatMessage.countDocuments(),
      Meeting.find()
        .populate('host', 'name email')
        .sort({ createdAt: -1 })
        .limit(5),
      User.find()
        .select('-password')
        .sort({ createdAt: -1 })
        .limit(5)
    ]);

    res.json({
      success: true,
      message: 'Admin overview retrieved',
      data: {
        stats: {
          totalUsers,
          activeUsers,
          totalMeetings,
          liveMeetings,
          scheduledMeetings,
          endedMeetings,
          totalFiles,
          totalMessages
        },
        recentMeetings,
        recentUsers
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users with search, filter, pagination
// @route   GET /api/admin/users
// @access  Private (Admin)
export const getAllUsers = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const search = (req.query.search || '').trim();
    const role = (req.query.role || '').trim();

    const filter = {};
    if (role) filter.role = role;
    if (search) {
      const regex = new RegExp(search, 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const total = await User.countDocuments(filter);
    const pages = Math.max(Math.ceil(total / limit), 1);
    const items = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      message: 'Users retrieved',
      data: { items, total, page, pages }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Activate or deactivate a user account
// @route   PATCH /api/admin/users/:id/status
// @access  Private (Admin)
export const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    if (user._id.toString() === req.user._id.toString()) {
      res.status(400);
      throw new Error('You cannot deactivate your own admin account');
    }

    user.isActive = !user.isActive;
    await user.save();

    res.json({
      success: true,
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a user and their hosted meetings
// @route   DELETE /api/admin/users/:id
// @access  Private (Admin)
export const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    if (user._id.toString() === req.user._id.toString()) {
      res.status(400);
      throw new Error('You cannot delete your own admin account');
    }

    const hostedMeetings = await Meeting.find({ host: user._id }).select('_id');
    const meetingIds = hostedMeetings.map((m) => m._id);

    await Promise.all([
      Participant.deleteMany({ $or: [{ user: user._id }, { meeting: { $in: meetingIds } }] }),
      ChatMessage.deleteMany({ meeting: { $in: meetingIds } }),
      SharedFile.deleteMany({ meeting: { $in: meetingIds } }),
      Notification.deleteMany({ user: user._id }),
      Meeting.deleteMany({ host: user._id }),
      user.deleteOne()
    ]);

    res.json({
      success: true,
      message: 'User deleted successfully',
      data: { _id: req.params.id }
    });
  } catch (error) {
    next(error);
  }
};
