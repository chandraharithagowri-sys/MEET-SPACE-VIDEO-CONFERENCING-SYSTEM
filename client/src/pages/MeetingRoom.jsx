import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  MessageSquare,
  Users,
  FolderUp,
  PhoneOff,
  Hand,
  Copy,
  Check,
  Send,
  Download,
  UserCheck,
  UserX,
  VolumeX,
  Trash2,
  X,
  Power
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Button from '../components/Button';
import Badge from '../components/Badge';
import ConfirmDialog from '../components/ConfirmDialog';
import Loader from '../components/Loader';
import { getSocket, disconnectSocket } from '../services/socketService';
import { endMeeting } from '../services/meetingService';
import {
  getMeetingParticipants,
  approveParticipant,
  rejectParticipant,
  removeParticipant,
  leaveMeeting
} from '../services/participantService';
import { getMeetingChats, sendChatMessage } from '../services/chatService';
import { getMeetingFiles, uploadMeetingFile } from '../services/fileService';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

const VideoTile = ({ stream, name, isMuted, isCameraOff, isLocal, isHost, isGuest, isScreenSharing, handRaised }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const showVideo = Boolean(stream && !isCameraOff);

  return (
    <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-800 shadow-xl flex items-center justify-center group">
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`w-full h-full object-cover ${isLocal && !isScreenSharing ? 'scale-x-[-1]' : ''}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-gradient-to-br from-indigo-600/30 to-violet-600/30 border border-indigo-500/40 flex items-center justify-center text-2xl font-bold text-indigo-300">
            {(name || 'P')[0].toUpperCase()}
          </div>
          <span className="text-xs text-slate-400">Camera Off</span>
        </div>
      )}

      {/* Top badges */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5">
        {isHost && <Badge variant="primary">HOST</Badge>}
        {isGuest && <Badge variant="warning">GUEST</Badge>}
        {isScreenSharing && <Badge variant="info">SHARING SCREEN</Badge>}
      </div>

      {handRaised && (
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-semibold flex items-center gap-1 animate-bounce">
          <Hand size={13} />
          <span>Hand Raised</span>
        </div>
      )}

      {/* Bottom name & mic indicator */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-950/75 backdrop-blur-sm border border-slate-800/80">
        <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
          {name} {isLocal ? '(You)' : ''}
        </span>
        <span className={`p-1 rounded-full ${isMuted ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
          {isMuted ? <MicOff size={13} /> : <Mic size={13} />}
        </span>
      </div>
    </div>
  );
};

const MeetingRoom = () => {
  const { meetingCode } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [session, setSession] = useState(null);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState('');

  // Media & WebRTC state
  const [localStream, setLocalStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [remotePeers, setRemotePeers] = useState({}); // socketId -> { ...peerInfo, stream }
  const [reactions, setReactions] = useState([]);

  // Side drawer state: null | 'chat' | 'files' | 'participants'
  const [drawer, setDrawer] = useState('chat');
  const [unreadChat, setUnreadChat] = useState(false);

  // Room data state
  const [participants, setParticipants] = useState([]);
  const [chats, setChats] = useState([]);
  const [chatText, setChatText] = useState('');
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peerConnectionsRef = useRef({}); // socketId -> RTCPeerConnection
  const chatEndRef = useRef(null);

  const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

  // Load room session from sessionStorage
  useEffect(() => {
    const raw = sessionStorage.getItem('meetspace_room_session');
    if (!raw) {
      navigate(`/join/${meetingCode}`, { replace: true });
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed.meetingCode?.toUpperCase() !== meetingCode?.toUpperCase()) {
        navigate(`/join/${meetingCode}`, { replace: true });
        return;
      }
      setSession(parsed);
      setIsMuted(Boolean(parsed.initialMuted));
      setIsCameraOff(Boolean(parsed.initialCameraOff));
      setLoadingRoom(false);
    } catch {
      navigate(`/join/${meetingCode}`, { replace: true });
    }
  }, [meetingCode, navigate]);

  const loadRoomData = useCallback(async (meetingId) => {
    try {
      const [pRes, cRes, fRes] = await Promise.all([
        getMeetingParticipants(meetingId),
        getMeetingChats(meetingId),
        getMeetingFiles(meetingId)
      ]);
      setParticipants(pRes.data || []);
      setChats(cRes.data || []);
      setFiles(fRes.data || []);
    } catch (err) {
      // Non-fatal; individual errors handled smoothly
    }
  }, []);

  // Cleanup helper for media & WebRTC
  const cleanupCall = useCallback(() => {
    Object.values(peerConnectionsRef.current).forEach((pc) => pc.close());
    peerConnectionsRef.current = {};
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    disconnectSocket();
  }, []);

  // Initialize local media, Socket.IO, and WebRTC signaling
  useEffect(() => {
    if (!session) return;
    let active = true;

    const createPeerConnection = (targetSocketId, peerInfo, socket) => {
      if (peerConnectionsRef.current[targetSocketId]) {
        return peerConnectionsRef.current[targetSocketId];
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      peerConnectionsRef.current[targetSocketId] = pc;

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('webrtc:ice-candidate', {
            toSocketId: targetSocketId,
            candidate: event.candidate
          });
        }
      };

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        setRemotePeers((prev) => ({
          ...prev,
          [targetSocketId]: {
            ...(prev[targetSocketId] || peerInfo || { socketId: targetSocketId, displayName: 'Participant' }),
            stream: remoteStream
          }
        }));
      };

      return pc;
    };

    const startRoom = async () => {
      await loadRoomData(session.meetingId);

      // Acquire camera/mic gracefully
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          stream.getAudioTracks().forEach((t) => {
            t.enabled = !session.initialMuted;
          });
          stream.getVideoTracks().forEach((t) => {
            t.enabled = !session.initialCameraOff;
          });
          localStreamRef.current = stream;
          setLocalStream(stream);
        }
      } catch (err) {
        // Fallback: no hardware camera/mic — join in view/chat/screen-share mode
        setIsCameraOff(true);
        setIsMuted(true);
      }

      const socket = getSocket();
      if (!socket.connected) socket.connect();

      socket.emit('room:join', {
        meetingCode: session.meetingCode,
        participantId: session.participantId,
        displayName: session.displayName,
        isHost: session.isHost,
        isGuest: session.isGuest,
        isMuted: Boolean(session.initialMuted),
        isCameraOff: Boolean(session.initialCameraOff)
      });

      socket.on('room:peers', async (peers) => {
        for (const peer of peers) {
          setRemotePeers((prev) => ({
            ...prev,
            [peer.socketId]: { ...peer, stream: prev[peer.socketId]?.stream || null }
          }));
          const pc = createPeerConnection(peer.socketId, peer, socket);
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit('webrtc:offer', { toSocketId: peer.socketId, offer });
          } catch (e) {
            // Ignore offer race
          }
        }
      });

      socket.on('room:peer-joined', (peer) => {
        setRemotePeers((prev) => ({
          ...prev,
          [peer.socketId]: { ...peer, stream: null }
        }));
        loadRoomData(session.meetingId);
      });

      socket.on('webrtc:offer', async ({ fromSocketId, peerInfo, offer }) => {
        setRemotePeers((prev) => ({
          ...prev,
          [fromSocketId]: {
            ...(peerInfo || prev[fromSocketId] || { socketId: fromSocketId, displayName: 'Participant' }),
            stream: prev[fromSocketId]?.stream || null
          }
        }));
        const pc = createPeerConnection(fromSocketId, peerInfo, socket);
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('webrtc:answer', { toSocketId: fromSocketId, answer });
        } catch (e) {
          // Ignore SDP error
        }
      });

      socket.on('webrtc:answer', async ({ fromSocketId, answer }) => {
        const pc = peerConnectionsRef.current[fromSocketId];
        if (pc) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(answer));
          } catch (e) {
            // Ignore
          }
        }
      });

      socket.on('webrtc:ice-candidate', async ({ fromSocketId, candidate }) => {
        const pc = peerConnectionsRef.current[fromSocketId];
        if (pc && candidate) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            // Ignore
          }
        }
      });

      socket.on('room:peer-media-updated', (updatedPeer) => {
        setRemotePeers((prev) => {
          if (!prev[updatedPeer.socketId]) return prev;
          return {
            ...prev,
            [updatedPeer.socketId]: {
              ...prev[updatedPeer.socketId],
              ...updatedPeer
            }
          };
        });
      });

      socket.on('room:peer-left', ({ socketId }) => {
        if (peerConnectionsRef.current[socketId]) {
          peerConnectionsRef.current[socketId].close();
          delete peerConnectionsRef.current[socketId];
        }
        setRemotePeers((prev) => {
          const copy = { ...prev };
          delete copy[socketId];
          return copy;
        });
        loadRoomData(session.meetingId);
      });

      socket.on('room:force-mute', () => {
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
        }
        setIsMuted(true);
        socket.emit('room:media-state', {
          meetingCode: session.meetingCode,
          isMuted: true
        });
      });

      socket.on('meeting:join-request', () => {
        loadRoomData(session.meetingId);
      });

      socket.on('meeting:participant-updated', () => {
        loadRoomData(session.meetingId);
      });

      socket.on('participant:removed', ({ participantId }) => {
        if (participantId === session.participantId) {
          cleanupCall();
          setRoomError('You have been removed from the meeting by the host.');
        } else {
          loadRoomData(session.meetingId);
        }
      });

      socket.on('meeting:ended', () => {
        cleanupCall();
        setRoomError('The host has ended this meeting.');
      });

      socket.on('chat:message', (msg) => {
        setChats((prev) => {
          if (prev.some((m) => m._id === msg._id)) return prev;
          return [...prev, msg];
        });
        setUnreadChat(true);
      });

      socket.on('file:shared', (fileDoc) => {
        setFiles((prev) => {
          if (prev.some((f) => f._id === fileDoc._id)) return prev;
          return [fileDoc, ...prev];
        });
      });

      socket.on('room:reaction', (reaction) => {
        setReactions((prev) => [...prev.slice(-6), reaction]);
        setTimeout(() => {
          setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
        }, 3000);
      });
    };

    startRoom();

    return () => {
      active = false;
      cleanupCall();
    };
  }, [session, loadRoomData, cleanupCall]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chats]);

  const toggleMic = () => {
    const nextMuted = !isMuted;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    setIsMuted(nextMuted);
    getSocket().emit('room:media-state', {
      meetingCode: session?.meetingCode,
      isMuted: nextMuted
    });
  };

  const toggleCamera = () => {
    const nextOff = !isCameraOff;
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = !nextOff;
      });
    }
    setIsCameraOff(nextOff);
    getSocket().emit('room:media-state', {
      meetingCode: session?.meetingCode,
      isCameraOff: nextOff
    });
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    const camTrack = localStreamRef.current?.getVideoTracks()[0];
    if (camTrack) {
      Object.values(peerConnectionsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(camTrack);
      });
    }
    setLocalStream(localStreamRef.current);
    setIsScreenSharing(false);
    getSocket().emit('room:media-state', {
      meetingCode: session?.meetingCode,
      isScreenSharing: false
    });
  };

  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      stopScreenShare();
      return;
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = screenStream;
      const screenTrack = screenStream.getVideoTracks()[0];

      Object.values(peerConnectionsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(screenTrack);
        } else {
          pc.addTrack(screenTrack, screenStream);
        }
      });

      screenTrack.onended = () => stopScreenShare();

      setLocalStream(screenStream);
      setIsScreenSharing(true);
      setIsCameraOff(false);
      getSocket().emit('room:media-state', {
        meetingCode: session?.meetingCode,
        isScreenSharing: true,
        isCameraOff: false
      });
    } catch (err) {
      // User cancelled screen picker
    }
  };

  const toggleRaiseHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    getSocket().emit('room:media-state', {
      meetingCode: session?.meetingCode,
      handRaised: next
    });
  };

  const sendReaction = (emoji) => {
    getSocket().emit('room:reaction', {
      meetingCode: session?.meetingCode,
      displayName: session?.displayName,
      emoji
    });
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatText.trim() || !session) return;
    const text = chatText.trim();
    setChatText('');
    try {
      await sendChatMessage(session.meetingId, text);
    } catch (err) {
      // Keep chat responsive
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !session) return;
    setUploading(true);
    try {
      await uploadMeetingFile(session.meetingId, file);
    } catch (err) {
      alert(err.response?.data?.message || 'File upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleApprove = async (participantId) => {
    await approveParticipant(participantId);
    loadRoomData(session.meetingId);
  };

  const handleReject = async (participantId) => {
    await rejectParticipant(participantId);
    loadRoomData(session.meetingId);
  };

  const handleKick = async (participantId) => {
    await removeParticipant(participantId);
    loadRoomData(session.meetingId);
  };

  const handleLeaveCall = async () => {
    try {
      const guestToken = sessionStorage.getItem('meetspace_guest_token') || '';
      if (session?.participantId) {
        await leaveMeeting(session.participantId, guestToken);
      }
    } catch {
      // Ignore leave error on exit
    }
    cleanupCall();
    sessionStorage.removeItem('meetspace_room_session');
    navigate(user ? (user.role === 'admin' ? '/admin/dashboard' : '/dashboard') : '/join');
  };

  const handleEndForAll = async () => {
    try {
      await endMeeting(session.meetingId);
    } catch {
      // Ignore
    }
    cleanupCall();
    sessionStorage.removeItem('meetspace_room_session');
    navigate(user?.role === 'admin' ? '/admin/meetings' : '/meetings');
  };

  const copyInvite = () => {
    navigator.clipboard.writeText(`${window.location.origin}/join/${meetingCode}`);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  if (loadingRoom) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader />
      </div>
    );
  }

  if (roomError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="glass p-8 rounded-xl max-w-md text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-100">Session Ended</h2>
          <p className="text-sm text-slate-400">{roomError}</p>
          <Button onClick={() => navigate(user ? '/dashboard' : '/join')}>
            Return Home
          </Button>
        </div>
      </div>
    );
  }

  const peerList = Object.values(remotePeers);
  const totalTiles = 1 + peerList.length;
  const gridCols =
    totalTiles === 1
      ? 'grid-cols-1 max-w-4xl mx-auto'
      : totalTiles === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const waitingList = participants.filter((p) => p.status === 'waiting');
  const admittedList = participants.filter((p) => p.status === 'admitted');

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="glass border-b border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
            <Video size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-sm sm:text-base truncate">MeetSpace Live</h1>
              <Badge variant="success">LIVE</Badge>
            </div>
            <p className="text-xs font-mono text-indigo-300 truncate">{session?.meetingCode}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={copyInvite} className="gap-1.5">
            {copiedCode ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span className="hidden sm:inline">{copiedCode ? 'Copied' : 'Copy Invite'}</span>
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Video Stage */}
        <div className="flex-1 p-4 overflow-y-auto flex items-center justify-center relative">
          {/* Floating Reactions */}
          <div className="fixed top-20 right-8 z-30 flex flex-col gap-2 pointer-events-none">
            {reactions.map((r) => (
              <div
                key={r.id}
                className="px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-700 text-sm shadow-lg animate-bounce"
              >
                <span className="mr-1.5">{r.emoji}</span>
                <span className="text-xs text-slate-300">{r.displayName}</span>
              </div>
            ))}
          </div>

          <div className={`w-full grid ${gridCols} gap-4`}>
            <VideoTile
              stream={localStream}
              name={session?.displayName}
              isMuted={isMuted}
              isCameraOff={isCameraOff}
              isLocal
              isHost={session?.isHost}
              isGuest={session?.isGuest}
              isScreenSharing={isScreenSharing}
              handRaised={handRaised}
            />

            {peerList.map((peer) => (
              <VideoTile
                key={peer.socketId}
                stream={peer.stream}
                name={peer.displayName}
                isMuted={peer.isMuted}
                isCameraOff={peer.isCameraOff}
                isHost={peer.isHost}
                isGuest={peer.isGuest}
                isScreenSharing={peer.isScreenSharing}
                handRaised={peer.handRaised}
              />
            ))}
          </div>
        </div>

        {/* Right Side Drawer (Chat / Files / Participants) */}
        {drawer && (
          <aside className="w-full sm:w-80 md:w-96 glass border-l border-slate-800 flex flex-col absolute sm:static inset-0 z-30">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant={drawer === 'chat' ? 'primary' : 'outline'}
                  onClick={() => {
                    setDrawer('chat');
                    setUnreadChat(false);
                  }}
                >
                  Chat
                </Button>
                <Button
                  size="sm"
                  variant={drawer === 'files' ? 'primary' : 'outline'}
                  onClick={() => setDrawer('files')}
                >
                  Files ({files.length})
                </Button>
                <Button
                  size="sm"
                  variant={drawer === 'participants' ? 'primary' : 'outline'}
                  onClick={() => setDrawer('participants')}
                >
                  People ({admittedList.length})
                </Button>
              </div>
              <button
                onClick={() => setDrawer(null)}
                className="text-slate-400 hover:text-slate-100 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            {/* Chat Tab */}
            {drawer === 'chat' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {chats.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-8">
                      No messages yet. Say hello!
                    </p>
                  ) : (
                    chats.map((c) => (
                      <div key={c._id} className="p-3 rounded-lg bg-slate-800/60 border border-slate-800">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-indigo-300">
                            {c.senderName} {c.isGuest ? '(Guest)' : ''}
                          </span>
                          <span className="text-slate-500">
                            {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-sm text-slate-200 break-words">{c.message}</p>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendChat} className="p-3 border-t border-slate-800 flex gap-2">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <Button type="submit" size="sm">
                    <Send size={15} />
                  </Button>
                </form>
              </div>
            )}

            {/* Files Tab */}
            {drawer === 'files' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-slate-800">
                  <label className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg border border-dashed border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-sm font-medium cursor-pointer transition-colors">
                    <FolderUp size={16} />
                    <span>{uploading ? 'Uploading...' : 'Share a File (Max 15MB)'}</span>
                    <input
                      type="file"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {files.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-8">
                      No files shared in this session yet.
                    </p>
                  ) : (
                    files.map((f) => (
                      <div
                        key={f._id}
                        className="p-3 rounded-lg bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-200 truncate">{f.originalName}</p>
                          <p className="text-xs text-slate-400">
                            {f.uploaderName} &bull; {(f.fileSize / 1024).toFixed(1)} KB
                          </p>
                        </div>
                        <a
                          href={`${apiRoot}${f.fileUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          download={f.originalName}
                        >
                          <Button size="sm" variant="outline">
                            <Download size={14} />
                          </Button>
                        </a>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Participants & Host Approval Tab */}
            {drawer === 'participants' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {session?.isHost && waitingList.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                      Waiting Room ({waitingList.length})
                    </h4>
                    <div className="space-y-2">
                      {waitingList.map((w) => (
                        <div
                          key={w._id}
                          className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-100">{w.displayName}</p>
                            <p className="text-xs text-amber-300">
                              {w.isGuest ? 'Guest Request' : 'User Request'}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <Button size="sm" variant="success" onClick={() => handleApprove(w._id)} title="Admit">
                              <UserCheck size={14} />
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => handleReject(w._id)} title="Decline">
                              <UserX size={14} />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    In Meeting ({admittedList.length})
                  </h4>
                  <div className="space-y-2">
                    {admittedList.map((p) => {
                      const matchedSocketPeer = peerList.find(
                        (sp) => sp.participantId === p._id
                      );
                      return (
                        <div
                          key={p._id}
                          className="p-3 rounded-lg bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-100 truncate">
                              {p.displayName}
                              {p._id === session?.participantId ? ' (You)' : ''}
                            </p>
                            <p className="text-xs text-slate-400">
                              {p.roleInMeeting === 'host' ? 'Host' : p.isGuest ? 'Guest' : 'Participant'}
                            </p>
                          </div>

                          {session?.isHost && p._id !== session?.participantId && (
                            <div className="flex gap-1.5">
                              {matchedSocketPeer && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    getSocket().emit('room:host-mute', {
                                      targetSocketId: matchedSocketPeer.socketId
                                    })
                                  }
                                  title="Mute Participant"
                                >
                                  <VolumeX size={13} />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => handleKick(p._id)}
                                title="Remove Participant"
                              >
                                <Trash2 size={13} />
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Controls Bar */}
      <footer className="glass border-t border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        {/* Left: Reactions */}
        <div className="hidden md:flex items-center gap-1.5">
          {['👍', '👏', '❤️', '🎉'].map((emoji) => (
            <button
              key={emoji}
              onClick={() => sendReaction(emoji)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-sm transition-colors"
              title={`Send ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>

        {/* Center: Core Media Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2 mx-auto md:mx-0">
          <Button
            variant={isMuted ? 'danger' : 'secondary'}
            size="sm"
            onClick={toggleMic}
            className="gap-1.5"
          >
            {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
            <span className="hidden sm:inline">{isMuted ? 'Unmute' : 'Mute'}</span>
          </Button>

          <Button
            variant={isCameraOff ? 'danger' : 'secondary'}
            size="sm"
            onClick={toggleCamera}
            className="gap-1.5"
          >
            {isCameraOff ? <VideoOff size={16} /> : <Video size={16} />}
            <span className="hidden sm:inline">{isCameraOff ? 'Start Video' : 'Stop Video'}</span>
          </Button>

          <Button
            variant={isScreenSharing ? 'primary' : 'secondary'}
            size="sm"
            onClick={toggleScreenShare}
            className="gap-1.5"
          >
            {isScreenSharing ? <MonitorOff size={16} /> : <MonitorUp size={16} />}
            <span className="hidden sm:inline">{isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>
          </Button>

          <Button
            variant={handRaised ? 'primary' : 'outline'}
            size="sm"
            onClick={toggleRaiseHand}
            title="Raise Hand"
          >
            <Hand size={16} />
          </Button>

          <Button
            variant="danger"
            size="sm"
            onClick={handleLeaveCall}
            className="gap-1.5"
          >
            <PhoneOff size={16} />
            <span>Leave</span>
          </Button>

          {session?.isHost && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmEndOpen(true)}
              className="gap-1.5 bg-red-700 hover:bg-red-600"
            >
              <Power size={15} />
              <span className="hidden sm:inline">End All</span>
            </Button>
          )}
        </div>

        {/* Right: Drawer Toggles */}
        <div className="flex items-center gap-2">
          <Button
            variant={drawer === 'chat' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setDrawer(drawer === 'chat' ? null : 'chat');
              setUnreadChat(false);
            }}
            className="relative"
          >
            <MessageSquare size={16} />
            {unreadChat && drawer !== 'chat' && (
              <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-indigo-400" />
            )}
          </Button>

          <Button
            variant={drawer === 'files' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setDrawer(drawer === 'files' ? null : 'files')}
          >
            <FolderUp size={16} />
          </Button>

          <Button
            variant={drawer === 'participants' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setDrawer(drawer === 'participants' ? null : 'participants')}
            className="relative"
          >
            <Users size={16} />
            {session?.isHost && waitingList.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 flex items-center justify-center">
                {waitingList.length}
              </span>
            )}
          </Button>
        </div>
      </footer>

      <ConfirmDialog
        isOpen={confirmEndOpen}
        title="End Meeting for Everyone?"
        message="This will end the conference and disconnect all admitted and waiting participants."
        confirmText="End Meeting"
        onConfirm={handleEndForAll}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </div>
  );
};

export default MeetingRoom;
