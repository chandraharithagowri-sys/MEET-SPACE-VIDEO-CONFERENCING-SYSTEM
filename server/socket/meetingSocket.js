// Socket.IO real-time signaling and meeting room event coordinator
const roomPeers = new Map(); // meetingCode -> Map(socketId -> peerInfo)

const getRoomMap = (meetingCode) => {
  if (!roomPeers.has(meetingCode)) {
    roomPeers.set(meetingCode, new Map());
  }
  return roomPeers.get(meetingCode);
};

export const registerMeetingSocket = (io) => {
  io.on('connection', (socket) => {
    // Allow waiting-room clients to listen for approval/rejection/meeting-ended
    socket.on('room:join-lobby', ({ meetingCode }) => {
      if (!meetingCode) return;
      const code = meetingCode.toUpperCase();
      socket.join(code);
    });

    // Admitted participant joins the live video/audio room
    socket.on('room:join', (payload) => {
      const {
        meetingCode,
        participantId,
        displayName,
        isHost = false,
        isGuest = false,
        isMuted = false,
        isCameraOff = false
      } = payload || {};

      if (!meetingCode) return;
      const code = meetingCode.toUpperCase();
      socket.join(code);
      socket.data.meetingCode = code;
      socket.data.participantId = participantId;

      const peers = getRoomMap(code);
      const existingPeers = Array.from(peers.values()).filter(
        (p) => p.socketId !== socket.id
      );

      const peerInfo = {
        socketId: socket.id,
        participantId,
        displayName: displayName || 'Participant',
        isHost,
        isGuest,
        isMuted,
        isCameraOff,
        isScreenSharing: false,
        handRaised: false
      };

      peers.set(socket.id, peerInfo);

      // Send existing connected peers to the newly joined socket
      socket.emit('room:peers', existingPeers);

      // Notify existing peers about the newcomer
      socket.to(code).emit('room:peer-joined', peerInfo);
    });

    // WebRTC signaling relays
    socket.on('webrtc:offer', ({ toSocketId, offer }) => {
      if (!toSocketId || !offer) return;
      const code = socket.data.meetingCode;
      const peerInfo = code ? getRoomMap(code).get(socket.id) : null;
      io.to(toSocketId).emit('webrtc:offer', {
        fromSocketId: socket.id,
        peerInfo,
        offer
      });
    });

    socket.on('webrtc:answer', ({ toSocketId, answer }) => {
      if (!toSocketId || !answer) return;
      io.to(toSocketId).emit('webrtc:answer', {
        fromSocketId: socket.id,
        answer
      });
    });

    socket.on('webrtc:ice-candidate', ({ toSocketId, candidate }) => {
      if (!toSocketId || !candidate) return;
      io.to(toSocketId).emit('webrtc:ice-candidate', {
        fromSocketId: socket.id,
        candidate
      });
    });

    // Sync mic, camera, screen share, and raise-hand state across room
    socket.on('room:media-state', (payload) => {
      const code = (payload?.meetingCode || socket.data.meetingCode || '').toUpperCase();
      if (!code) return;
      const peers = getRoomMap(code);
      const existing = peers.get(socket.id);
      if (existing) {
        const updated = {
          ...existing,
          isMuted: payload.isMuted ?? existing.isMuted,
          isCameraOff: payload.isCameraOff ?? existing.isCameraOff,
          isScreenSharing: payload.isScreenSharing ?? existing.isScreenSharing,
          handRaised: payload.handRaised ?? existing.handRaised
        };
        peers.set(socket.id, updated);
        socket.to(code).emit('room:peer-media-updated', updated);
      }
    });

    // Host requests a participant to mute their mic
    socket.on('room:host-mute', ({ targetSocketId }) => {
      if (!targetSocketId) return;
      io.to(targetSocketId).emit('room:force-mute');
    });

    // Emoji reactions in live meeting
    socket.on('room:reaction', ({ meetingCode, displayName, emoji }) => {
      const code = (meetingCode || socket.data.meetingCode || '').toUpperCase();
      if (!code || !emoji) return;
      io.to(code).emit('room:reaction', {
        id: `${Date.now()}-${Math.random()}`,
        displayName: displayName || 'Participant',
        emoji
      });
    });

    const handleLeave = () => {
      const code = socket.data.meetingCode;
      if (!code) return;
      const peers = roomPeers.get(code);
      if (peers && peers.has(socket.id)) {
        const removed = peers.get(socket.id);
        peers.delete(socket.id);
        socket.to(code).emit('room:peer-left', {
          socketId: socket.id,
          participantId: removed.participantId
        });
        if (peers.size === 0) {
          roomPeers.delete(code);
        }
      }
      socket.leave(code);
      socket.data.meetingCode = null;
    };

    socket.on('room:leave', handleLeave);
    socket.on('disconnect', handleLeave);
  });
};
