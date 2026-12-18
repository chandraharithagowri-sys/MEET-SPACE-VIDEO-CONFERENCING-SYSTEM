import mongoose from 'mongoose';

// Tracks every participant (logged-in user or guest) and their waiting room / room status
const ParticipantSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    guestName: {
      type: String,
      trim: true,
      default: ''
    },
    // Random token stored on the guest browser to verify status/chat/file actions safely
    guestToken: {
      type: String,
      default: ''
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true
    },
    isGuest: {
      type: Boolean,
      default: false
    },
    roleInMeeting: {
      type: String,
      enum: ['host', 'participant', 'guest'],
      default: 'participant'
    },
    status: {
      type: String,
      enum: ['waiting', 'admitted', 'rejected', 'left', 'removed'],
      default: 'waiting'
    },
    isMuted: {
      type: Boolean,
      default: false
    },
    isCameraOff: {
      type: Boolean,
      default: false
    },
    joinedAt: {
      type: Date,
      default: null
    },
    leftAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('Participant', ParticipantSchema);
