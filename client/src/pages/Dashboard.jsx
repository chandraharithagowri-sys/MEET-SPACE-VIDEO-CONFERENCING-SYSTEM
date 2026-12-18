import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Video,
  CalendarPlus,
  LogIn,
  Copy,
  Check,
  Clock,
  Radio,
  History,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Input from '../components/Input';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import { createMeeting, getMeetings, getMeetingStats } from '../services/meetingService';

const statusBadgeVariant = {
  live: 'success',
  scheduled: 'primary',
  ended: 'secondary',
  cancelled: 'danger'
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    totalMeetings: 0,
    liveCount: 0,
    scheduledCount: 0,
    endedCount: 0,
    hostedCount: 0
  });
  const [recentMeetings, setRecentMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creatingInstant, setCreatingInstant] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, meetingsRes] = await Promise.all([
        getMeetingStats(),
        getMeetings({ page: 1, limit: 5 })
      ]);
      setStats(statsRes.data || {});
      setRecentMeetings(meetingsRes.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleInstantMeeting = async () => {
    setCreatingInstant(true);
    setError('');
    try {
      const res = await createMeeting({
        title: `${user?.name}'s Instant Meeting`,
        type: 'instant',
        requiresApproval: true,
        allowGuest: true
      });
      const meeting = res.data;
      navigate(`/join/${meeting.meetingCode}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not start instant meeting.');
    } finally {
      setCreatingInstant(false);
    }
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    const raw = joinCode.trim();
    if (!raw) return;
    // Allow pasting a full invite URL or just the MS-XXXX-XXXX code
    const parts = raw.split('/');
    const extractedCode = parts[parts.length - 1].toUpperCase();
    navigate(`/join/${extractedCode}`);
  };

  const copyInviteLink = (code) => {
    const link = `${window.location.origin}/join/${code}`;
    navigator.clipboard.writeText(link);
    setCopiedId(code);
    setTimeout(() => setCopiedId(''), 2000);
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header & Quick Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
              Welcome back, {user?.name}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Start an instant video call, schedule a meeting, or join with a Meeting ID.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={handleInstantMeeting} disabled={creatingInstant} className="gap-2">
              <Video size={16} />
              <span>{creatingInstant ? 'Starting...' : 'New Instant Meeting'}</span>
            </Button>
            <Button variant="outline" onClick={() => navigate('/meetings')} className="gap-2">
              <CalendarPlus size={16} />
              <span>Schedule Meeting</span>
            </Button>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Quick Join Bar */}
        <Card className="border border-indigo-500/20">
          <form onSubmit={handleJoinSubmit} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <Input
                label="Quick Join by Meeting ID or Invite Link"
                placeholder="e.g. MS-1001-2026 or paste link"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" className="gap-2 sm:mb-0.5">
              <LogIn size={16} />
              <span>Join Lobby</span>
            </Button>
          </form>
        </Card>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Live Now</p>
                <p className="text-3xl font-extrabold text-emerald-400 mt-1">{stats.liveCount || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400">
                <Radio size={22} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Scheduled</p>
                <p className="text-3xl font-extrabold text-indigo-400 mt-1">{stats.scheduledCount || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400">
                <Clock size={22} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Hosted by Me</p>
                <p className="text-3xl font-extrabold text-slate-100 mt-1">{stats.hostedCount || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-violet-500/10 text-violet-400">
                <Video size={22} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Completed</p>
                <p className="text-3xl font-extrabold text-slate-300 mt-1">{stats.endedCount || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-700/40 text-slate-300">
                <History size={22} />
              </div>
            </div>
          </Card>
        </div>

        {/* Recent & Upcoming Meetings */}
        <Card
          title="Recent & Upcoming Meetings"
          subtitle="Jump back into live sessions or review your schedule."
          footer={
            <div className="flex justify-end">
              <Link to="/meetings" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-400 hover:text-indigo-300">
                <span>View all meetings</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          }
        >
          {loading ? (
            <div className="py-10">
              <Loader />
            </div>
          ) : recentMeetings.length === 0 ? (
            <EmptyState
              title="No meetings yet"
              description="Start an instant meeting or schedule your first video conference."
              actionText="Go to Meetings"
              onAction={() => navigate('/meetings')}
              icon={Video}
            />
          ) : (
            <div className="divide-y divide-slate-800/80">
              {recentMeetings.map((m) => (
                <div
                  key={m._id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-slate-100">{m.title}</h4>
                      <Badge variant={statusBadgeVariant[m.status] || 'info'}>
                        {m.status.toUpperCase()}
                      </Badge>
                      <span className="text-xs font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                        {m.meetingCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Host: {m.host?.name || 'Unknown'} &bull;{' '}
                      {new Date(m.scheduledAt).toLocaleString()} &bull; {m.durationMinutes} min
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyInviteLink(m.meetingCode)}
                      className="gap-1.5"
                    >
                      {copiedId === m.meetingCode ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                      <span>{copiedId === m.meetingCode ? 'Copied' : 'Invite'}</span>
                    </Button>

                    {m.status !== 'ended' && m.status !== 'cancelled' ? (
                      <Button
                        size="sm"
                        onClick={() => navigate(`/join/${m.meetingCode}`)}
                      >
                        Enter Lobby
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/meetings/${m._id}`)}
                      >
                        View Summary
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
