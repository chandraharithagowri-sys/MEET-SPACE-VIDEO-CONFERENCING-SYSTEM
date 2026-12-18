import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Lock,
  UserCheck,
  Clock,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import Badge from '../components/Badge';
import Loader from '../components/Loader';
import { getMeetingByCode } from '../services/meetingService';
import { requestJoinMeeting, getParticipantStatus } from '../services/participantService';
import { getSocket } from '../services/socketService';

const JoinMeeting = () => {
  const { meetingCode: urlCode } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [codeInput, setCodeInput] = useState(urlCode || '');
  const [meeting, setMeeting] = useState(null);
  const [loadingMeeting, setLoadingMeeting] = useState(false);
  const [error, setError] = useState('');

  const [guestName, setGuestName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [joining, setJoining] = useState(false);

  // Pre-join media state
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [mediaWarning, setMediaWarning] = useState('');
  const localVideoRef = useRef(null);
  const previewStreamRef = useRef(null);

  // Waiting room state
  const [waitingState, setWaitingState] = useState(null); // { participantId, guestToken, status }

  const stopPreviewStream = () => {
    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((t) => t.stop());
      previewStreamRef.current = null;
    }
  };

  // Lookup meeting metadata when URL code is provided
  const lookupMeeting = async (codeToFind) => {
    const cleaned = (codeToFind || '').trim().split('/').pop().toUpperCase();
    if (!cleaned) return;
    setLoadingMeeting(true);
    setError('');
    setMeeting(null);
    try {
      const res = await getMeetingByCode(cleaned);
      setMeeting(res.data);
      setCodeInput(res.data.meetingCode);
    } catch (err) {
      setError(err.response?.data?.message || 'Meeting not found.');
    } finally {
      setLoadingMeeting(false);
    }
  };

  useEffect(() => {
    if (urlCode) {
      lookupMeeting(urlCode);
    }
    return () => stopPreviewStream();
  }, [urlCode]);

  // Initialize pre-join camera/mic preview when meeting is found
  useEffect(() => {
    if (!meeting || waitingState) return;
    let cancelled = false;

    const initPreview = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMediaWarning('Camera/microphone API is unavailable in this browser context.');
          setCamEnabled(false);
          setMicEnabled(false);
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setMediaWarning('');
      } catch (err) {
        setMediaWarning('No camera or microphone detected (or permission denied). You can still join in audio/chat mode.');
        setCamEnabled(false);
        setMicEnabled(false);
      }
    };

    initPreview();
    return () => {
      cancelled = true;
      stopPreviewStream();
    };
  }, [meeting, waitingState]);

  // Toggle preview tracks cleanly
  useEffect(() => {
    if (!previewStreamRef.current) return;
    previewStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = micEnabled;
    });
    previewStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = camEnabled;
    });
  }, [micEnabled, camEnabled]);

  // Listen for waiting room approval via Socket.IO + polling fallback
  useEffect(() => {
    if (!waitingState || waitingState.status !== 'waiting' || !meeting) return;

    const socket = getSocket();
    if (!socket.connected) socket.connect();
    socket.emit('room:join-lobby', { meetingCode: meeting.meetingCode });

    const enterRoom = () => {
      sessionStorage.setItem(
        'meetspace_room_session',
        JSON.stringify({
          meetingCode: meeting.meetingCode,
          meetingId: meeting._id,
          participantId: waitingState.participantId,
          displayName: waitingState.displayName,
          isHost: false,
          isGuest: !user,
          initialMuted: !micEnabled,
          initialCameraOff: !camEnabled
        })
      );
      stopPreviewStream();
      navigate(`/room/${meeting.meetingCode}`);
    };

    const onApproved = ({ participantId }) => {
      if (participantId === waitingState.participantId) {
        enterRoom();
      }
    };

    const onRejected = ({ participantId }) => {
      if (participantId === waitingState.participantId) {
        setWaitingState((prev) => ({ ...prev, status: 'rejected' }));
      }
    };

    const onEnded = () => {
      setError('This meeting has been ended by the host.');
      setWaitingState(null);
    };

    socket.on('participant:approved', onApproved);
    socket.on('participant:rejected', onRejected);
    socket.on('meeting:ended', onEnded);

    const pollInterval = setInterval(async () => {
      try {
        const res = await getParticipantStatus(
          waitingState.participantId,
          waitingState.guestToken
        );
        const st = res.data?.status;
        if (st === 'admitted') {
          clearInterval(pollInterval);
          enterRoom();
        } else if (st === 'rejected') {
          clearInterval(pollInterval);
          setWaitingState((prev) => ({ ...prev, status: 'rejected' }));
        } else if (res.data?.meetingStatus === 'ended') {
          clearInterval(pollInterval);
          setError('This meeting has ended.');
          setWaitingState(null);
        }
      } catch (err) {
        // Ignore transient poll errors
      }
    }, 3000);

    return () => {
      socket.off('participant:approved', onApproved);
      socket.off('participant:rejected', onRejected);
      socket.off('meeting:ended', onEnded);
      clearInterval(pollInterval);
    };
  }, [waitingState, meeting, user, micEnabled, camEnabled, navigate]);

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const cleaned = codeInput.trim().split('/').pop().toUpperCase();
    navigate(`/join/${cleaned}`);
  };

  const handleJoinMeeting = async (e) => {
    e.preventDefault();
    if (!meeting) return;

    if (!user && !guestName.trim()) {
      setError('Please enter your name to join as a guest.');
      return;
    }

    setJoining(true);
    setError('');
    try {
      const res = await requestJoinMeeting({
        meetingCode: meeting.meetingCode,
        guestName: user ? undefined : guestName.trim(),
        passcode
      });

      const { participant, guestToken } = res.data;
      if (guestToken) {
        sessionStorage.setItem('meetspace_guest_token', guestToken);
      } else {
        sessionStorage.removeItem('meetspace_guest_token');
      }

      if (participant.status === 'admitted') {
        sessionStorage.setItem(
          'meetspace_room_session',
          JSON.stringify({
            meetingCode: meeting.meetingCode,
            meetingId: meeting._id,
            participantId: participant._id,
            displayName: participant.displayName,
            isHost: participant.roleInMeeting === 'host',
            isGuest: participant.isGuest,
            initialMuted: !micEnabled,
            initialCameraOff: !camEnabled
          })
        );
        stopPreviewStream();
        navigate(`/room/${meeting.meetingCode}`);
      } else {
        setWaitingState({
          participantId: participant._id,
          guestToken,
          displayName: participant.displayName,
          status: participant.status
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to join meeting.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl space-y-6">
          <div className="flex items-center justify-between">
            <Link
              to={user ? (user.role === 'admin' ? '/admin/dashboard' : '/dashboard') : '/login'}
              className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-indigo-400"
            >
              <ArrowLeft size={16} />
              <span>{user ? 'Back to Dashboard' : 'Sign In'}</span>
            </Link>
          </div>

          {!meeting && !loadingMeeting && (
            <Card
              title="Join a MeetSpace Conference"
              subtitle="Enter a Meeting ID (e.g. MS-1001-2026) or paste an invitation link."
              className="max-w-lg mx-auto"
            >
              <form onSubmit={handleLookupSubmit} className="space-y-4">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs px-4 py-3 rounded-lg">
                    {error}
                  </div>
                )}
                <Input
                  label="Meeting ID or Invite Link"
                  placeholder="MS-1001-2026"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  required
                />
                <Button type="submit" className="w-full">
                  Find Meeting Lobby
                </Button>
              </form>
            </Card>
          )}

          {loadingMeeting && (
            <div className="py-20">
              <Loader />
            </div>
          )}

          {meeting && waitingState && (
            <Card className="max-w-lg mx-auto text-center">
              {waitingState.status === 'waiting' ? (
                <div className="py-8 space-y-4">
                  <div className="inline-flex p-4 rounded-full bg-indigo-500/10 text-indigo-400 animate-pulse">
                    <Clock size={36} />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-100">Waiting for Host Approval</h2>
                  <p className="text-sm text-slate-400 max-w-sm mx-auto">
                    You have requested to join <strong className="text-slate-200">{meeting.title}</strong> as{' '}
                    <strong className="text-indigo-300">{waitingState.displayName}</strong>.
                    You will enter automatically once the host admits you.
                  </p>
                  <div className="pt-2">
                    <Loader size="sm" />
                  </div>
                </div>
              ) : (
                <div className="py-8 space-y-4">
                  <div className="inline-flex p-4 rounded-full bg-red-500/10 text-red-400">
                    <AlertCircle size={36} />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-100">Entry Declined</h2>
                  <p className="text-sm text-slate-400">
                    The meeting host declined your request to join this session.
                  </p>
                  <Button variant="outline" onClick={() => setWaitingState(null)}>
                    Back to Lobby
                  </Button>
                </div>
              )}
            </Card>
          )}

          {meeting && !waitingState && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Device Preview Pane */}
              <Card title="Audio & Video Preview" subtitle="Check your devices before entering">
                <div className="space-y-4">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-800 flex items-center justify-center">
                    {camEnabled && !mediaWarning ? (
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="w-full h-full object-cover scale-x-[-1]"
                      />
                    ) : (
                      <div className="flex flex-col items-center text-slate-400 space-y-2">
                        <div className="h-16 w-16 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-2xl font-bold text-indigo-300">
                          {(user?.name || guestName || 'G')[0].toUpperCase()}
                        </div>
                        <span className="text-xs">Camera is Off</span>
                      </div>
                    )}
                  </div>

                  {mediaWarning && (
                    <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-lg">
                      {mediaWarning}
                    </div>
                  )}

                  <div className="flex justify-center gap-3">
                    <Button
                      type="button"
                      variant={micEnabled ? 'secondary' : 'danger'}
                      size="sm"
                      onClick={() => setMicEnabled(!micEnabled)}
                      className="gap-2"
                    >
                      {micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
                      <span>{micEnabled ? 'Mic On' : 'Mic Muted'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant={camEnabled ? 'secondary' : 'danger'}
                      size="sm"
                      onClick={() => setCamEnabled(!camEnabled)}
                      className="gap-2"
                    >
                      {camEnabled ? <Video size={16} /> : <VideoOff size={16} />}
                      <span>{camEnabled ? 'Camera On' : 'Camera Off'}</span>
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Meeting Info & Join Form */}
              <Card>
                <div className="space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Badge variant={meeting.status === 'live' ? 'success' : meeting.status === 'scheduled' ? 'primary' : 'danger'}>
                        {meeting.status.toUpperCase()}
                      </Badge>
                      <span className="text-xs font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                        {meeting.meetingCode}
                      </span>
                    </div>
                    <h2 className="text-2xl font-extrabold text-slate-100">{meeting.title}</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Hosted by <strong className="text-slate-200">{meeting.host?.name}</strong>
                    </p>
                    {meeting.description && (
                      <p className="text-sm text-slate-300 mt-3">{meeting.description}</p>
                    )}
                  </div>

                  {error && (
                    <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs px-4 py-3 rounded-lg">
                      {error}
                    </div>
                  )}

                  {meeting.status === 'ended' || meeting.status === 'cancelled' ? (
                    <div className="p-4 rounded-lg bg-slate-800/60 border border-slate-700 text-sm text-slate-300">
                      This meeting has already {meeting.status}.
                    </div>
                  ) : !user && !meeting.allowGuest ? (
                    <div className="space-y-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
                      <p className="text-sm text-amber-300">
                        Guest participation is disabled for this meeting. Please sign in to join.
                      </p>
                      <Link to="/login">
                        <Button size="sm">Sign In to Join</Button>
                      </Link>
                    </div>
                  ) : (
                    <form onSubmit={handleJoinMeeting} className="space-y-4">
                      {user ? (
                        <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/60 border border-slate-700">
                          <UserCheck size={18} className="text-indigo-400" />
                          <div className="text-sm">
                            <p className="text-slate-200 font-semibold">Joining as {user.name}</p>
                            <p className="text-xs text-slate-400">
                              {meeting.isHost ? 'You are the Host (instant admission)' : 'Authenticated participant'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <Input
                          label="Your Display Name (Guest)"
                          placeholder="Enter your name"
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          required
                        />
                      )}

                      {meeting.hasPasscode && !meeting.isHost && (
                        <div className="relative">
                          <Input
                            label="Meeting Passcode"
                            type="password"
                            placeholder="Enter passcode"
                            value={passcode}
                            onChange={(e) => setPasscode(e.target.value)}
                            required
                          />
                        </div>
                      )}

                      {meeting.requiresApproval && !meeting.isHost && (
                        <p className="text-xs text-slate-400 flex items-center gap-1.5">
                          <Lock size={13} className="text-indigo-400" />
                          <span>Host approval is enabled; you may wait briefly in the lobby.</span>
                        </p>
                      )}

                      <Button type="submit" className="w-full py-2.5" disabled={joining}>
                        {joining
                          ? 'Connecting...'
                          : meeting.isHost
                          ? 'Start & Enter Meeting Room'
                          : meeting.requiresApproval
                          ? 'Request to Join'
                          : 'Join Meeting Now'}
                      </Button>
                    </form>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default JoinMeeting;
