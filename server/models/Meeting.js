import mongoose from 'mongoose';

const MeetingSchema = new mongoose.Schema(
  {
    // Unique shareable meeting identifier (e.g. MS-4821-9034)
    meetingCode: {
      type: String,
      required: [true, 'Meeting code is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: ''
    },
    // User who created and owns this meeting
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    type: {
      type: String,
      enum: ['instant', 'scheduled'],
      default: 'instant'
    },
    scheduledAt: {
      type: Date,
      default: Date.now
    },
    durationMinutes: {
      type: Number,
      default: 60,
      min: [5, 'Duration must be at least 5 minutes'],
      max: [480, 'Duration cannot exceed 480 minutes']
    },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'ended', 'cancelled'],
      default: 'scheduled'
    },
    // Host approval (waiting room) and guest access settings
    requiresApproval: {
      type: Boolean,
      default: true
    },
    allowGuest: {
      type: Boolean,
      default: true
    },
    passcode: {
      type: String,
      trim: true,
      default: ''
    },
    invitedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    startedAt: {
      type: Date,
      default: null
    },
    endedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('Meeting', MeetingSchema);
