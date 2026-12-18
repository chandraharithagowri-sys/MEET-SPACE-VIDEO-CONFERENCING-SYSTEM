import http from 'http';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import app from './app.js';
import connectDB from './config/db.js';
import { registerMeetingSocket } from './socket/meetingSocket.js';

// Load Environment Variables
dotenv.config();

const PORT = process.env.PORT || 5000;

// Connect to MongoDB, then attach HTTP + Socket.IO server
connectDB().then(() => {
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
    }
  });

  // Expose io instance to controllers via req.app.get('io')
  app.set('io', io);
  registerMeetingSocket(io);

  server.listen(PORT, () => {
    console.log(`MeetSpace Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}).catch((err) => {
  console.error(`Database connection failed: ${err.message}`);
  process.exit(1);
});
