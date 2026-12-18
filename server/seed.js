import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';
import Meeting from './models/Meeting.js';
import Participant from './models/Participant.js';
import ChatMessage from './models/ChatMessage.js';
import SharedFile from './models/SharedFile.js';
import Notification from './models/Notification.js';

dotenv.config();

const seedDatabase = async () => {
  try {
    await connectDB();

    console.log('Clearing existing MeetSpace data...');
    await Promise.all([
      Notification.deleteMany({}),
      SharedFile.deleteMany({}),
      ChatMessage.deleteMany({}),
      Participant.deleteMany({}),
      Meeting.deleteMany({}),
      User.deleteMany({})
    ]);

    console.log('Creating seeded users (1 admin, 2 users)...');
    const admin = await User.create({
      name: 'System Admin',
      email: 'admin@meetspace.com',
      password: 'Admin@123',
      role: 'admin',
      isActive: true
    });

    const alex = await User.create({
      name: 'Alex Morgan',
      email: 'alex@meetspace.com',
      password: 'User@123',
      role: 'user',
      isActive: true
    });

    const priya = await User.create({
      name: 'Priya Sharma',
      email: 'priya@meetspace.com',
      password: 'User@123',
      role: 'user',
      isActive: true
    });

    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const nextWeek = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

    console.log('Creating sample meetings...');
    const liveMeeting = await Meeting.create({
      meetingCode: 'MS-1001-2026',
      title: 'Sprint Planning & Architecture Sync',
      description: 'Live engineering standup covering WebRTC signaling and Socket.IO events.',
      host: alex._id,
      type: 'instant',
      scheduledAt: now,
      durationMinutes: 60,
      status: 'live',
      requiresApproval: true,
      allowGuest: true,
      invitedUsers: [priya._id],
      startedAt: now
    });

    const scheduledMeeting1 = await Meeting.create({
      meetingCode: 'MS-2040-8812',
      title: 'Final Year Project Viva Prep',
      description: 'Walkthrough of MVC architecture, REST APIs, and live meeting demo.',
      host: alex._id,
      type: 'scheduled',
      scheduledAt: tomorrow,
      durationMinutes: 90,
      status: 'scheduled',
      requiresApproval: true,
      allowGuest: true,
      passcode: '1234',
      invitedUsers: [priya._id]
    });

    const scheduledMeeting2 = await Meeting.create({
      meetingCode: 'MS-3099-4410',
      title: 'UI/UX Design Review',
      description: 'Reviewing MeetSpace dark theme dashboard and room layout.',
      host: priya._id,
      type: 'scheduled',
      scheduledAt: nextWeek,
      durationMinutes: 45,
      status: 'scheduled',
      requiresApproval: false,
      allowGuest: true,
      invitedUsers: [alex._id]
    });

    const endedMeeting1 = await Meeting.create({
      meetingCode: 'MS-0912-3301',
      title: 'Database Schema Walkthrough',
      description: 'Finalized Mongoose schemas for Meetings, Participants, Chats, and Files.',
      host: alex._id,
      type: 'scheduled',
      scheduledAt: yesterday,
      durationMinutes: 60,
      status: 'ended',
      requiresApproval: true,
      allowGuest: true,
      invitedUsers: [priya._id],
      startedAt: yesterday,
      endedAt: new Date(yesterday.getTime() + 50 * 60 * 1000)
    });

    const endedMeeting2 = await Meeting.create({
      meetingCode: 'MS-0855-7721',
      title: 'Client Demo & Feedback',
      description: 'Initial stakeholder presentation for MeetSpace features.',
      host: priya._id,
      type: 'instant',
      scheduledAt: twoDaysAgo,
      durationMinutes: 30,
      status: 'ended',
      requiresApproval: false,
      allowGuest: true,
      invitedUsers: [alex._id],
      startedAt: twoDaysAgo,
      endedAt: new Date(twoDaysAgo.getTime() + 28 * 60 * 1000)
    });

    console.log('Creating sample participants and chat history...');
    await Participant.insertMany([
      {
        meeting: liveMeeting._id,
        user: alex._id,
        displayName: alex.name,
        isGuest: false,
        roleInMeeting: 'host',
        status: 'admitted',
        joinedAt: now
      },
      {
        meeting: endedMeeting1._id,
        user: alex._id,
        displayName: alex.name,
        isGuest: false,
        roleInMeeting: 'host',
        status: 'left',
        joinedAt: yesterday,
        leftAt: new Date(yesterday.getTime() + 50 * 60 * 1000)
      },
      {
        meeting: endedMeeting1._id,
        user: priya._id,
        displayName: priya.name,
        isGuest: false,
        roleInMeeting: 'participant',
        status: 'left',
        joinedAt: new Date(yesterday.getTime() + 2 * 60 * 1000),
        leftAt: new Date(yesterday.getTime() + 49 * 60 * 1000)
      },
      {
        meeting: endedMeeting1._id,
        user: null,
        guestName: 'Jordan (Guest)',
        displayName: 'Jordan (Guest)',
        isGuest: true,
        roleInMeeting: 'guest',
        status: 'left',
        joinedAt: new Date(yesterday.getTime() + 5 * 60 * 1000),
        leftAt: new Date(yesterday.getTime() + 40 * 60 * 1000)
      },
      {
        meeting: endedMeeting2._id,
        user: priya._id,
        displayName: priya.name,
        isGuest: false,
        roleInMeeting: 'host',
        status: 'left',
        joinedAt: twoDaysAgo,
        leftAt: new Date(twoDaysAgo.getTime() + 28 * 60 * 1000)
      }
    ]);

    await ChatMessage.insertMany([
      {
        meeting: liveMeeting._id,
        senderUser: alex._id,
        senderName: alex.name,
        isGuest: false,
        message: 'Welcome everyone to the Sprint Planning session! Feel free to share questions here.'
      },
      {
        meeting: endedMeeting1._id,
        senderUser: alex._id,
        senderName: alex.name,
        isGuest: false,
        message: 'Sharing the finalized MongoDB schema overview now.'
      },
      {
        meeting: endedMeeting1._id,
        senderUser: priya._id,
        senderName: priya.name,
        isGuest: false,
        message: 'Looks super clean! The Participant waiting room status enum makes host approval easy.'
      },
      {
        meeting: endedMeeting1._id,
        senderUser: null,
        senderName: 'Jordan (Guest)',
        isGuest: true,
        message: 'Thanks for admitting me as a guest. Audio and video are crystal clear!'
      }
    ]);

    await Notification.insertMany([
      {
        user: priya._id,
        title: 'Meeting Invitation',
        message: `Alex Morgan invited you to "${scheduledMeeting1.title}" (${scheduledMeeting1.meetingCode})`,
        type: 'invite',
        relatedMeeting: scheduledMeeting1._id,
        isRead: false
      },
      {
        user: alex._id,
        title: 'Meeting Invitation',
        message: `Priya Sharma invited you to "${scheduledMeeting2.title}" (${scheduledMeeting2.meetingCode})`,
        type: 'invite',
        relatedMeeting: scheduledMeeting2._id,
        isRead: false
      },
      {
        user: admin._id,
        title: 'System Ready',
        message: 'MeetSpace database has been seeded with sample meetings and users.',
        type: 'system',
        isRead: false
      }
    ]);

    console.log('Seed completed successfully!');
    console.log('--- Seeded Accounts ---');
    console.log('Admin: admin@meetspace.com / Admin@123');
    console.log('User 1 (Host): alex@meetspace.com / User@123');
    console.log('User 2 (Participant): priya@meetspace.com / User@123');
    console.log('Live Sample Meeting Code: MS-1001-2026');
    console.log('Scheduled Sample Meeting Code (Passcode 1234): MS-2040-8812');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedDatabase();
