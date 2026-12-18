import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Check,
  Users,
  MessageSquare,
  FileText,
  Download,
  Video
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Loader from '../components/Loader';
import { getMeetingById } from '../services/meetingService';

const statusBadgeVariant = {
  live: 'success',
  scheduled: 'primary',
  ended: 'secondary',
  cancelled: 'danger'
};

const MeetingDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('participants');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const loadDetails = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await getMeetingById(id);
        setData(res.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load meeting details.');
      } finally {
        setLoading(false);
      }
    };
    loadDetails();
  }, [id]);

  const copyLink = () => {
    if (!data?.meeting?.meetingCode) return;
    navigator.clipboard.writeText(`${window.location.origin}/join/${data.meeting.meetingCode}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-20">
          <Loader />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !data?.meeting) {
    return (
      <DashboardLayout>
        <Card>
          <p className="text-red-400 text-sm mb-4">{error || 'Meeting not found.'}</p>
          <Button variant="outline" onClick={() => navigate('/meetings')}>
            Back to Meetings
          </Button>
        </Card>
      </DashboardLayout>
    );
  }

  const { meeting, participants = [], chats = [], files = [] } = data;
  const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={16} />
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-100">{meeting.title}</h1>
                <Badge variant={statusBadgeVariant[meeting.status] || 'info'}>
                  {meeting.status.toUpperCase()}
                </Badge>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Code: <span className="font-mono text-indigo-300">{meeting.meetingCode}</span> &bull; Host: {meeting.host?.name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={copyLink} className="gap-1.5">
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? 'Link Copied' : 'Copy Invite Link'}</span>
            </Button>
            {(meeting.status === 'live' || meeting.status === 'scheduled') && (
              <Button size="sm" onClick={() => navigate(`/join/${meeting.meetingCode}`)} className="gap-1.5">
                <Video size={14} />
                <span>Join Lobby</span>
              </Button>
            )}
          </div>
        </div>

        {/* Summary Card */}
        <Card>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Description</p>
              <p className="text-slate-300">{meeting.description || 'No description provided.'}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Timing</p>
              <p className="text-slate-300">Scheduled: {new Date(meeting.scheduledAt).toLocaleString()}</p>
              {meeting.startedAt && (
                <p className="text-slate-400 text-xs mt-1">Started: {new Date(meeting.startedAt).toLocaleString()}</p>
              )}
              {meeting.endedAt && (
                <p className="text-slate-400 text-xs">Ended: {new Date(meeting.endedAt).toLocaleString()}</p>
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Access Settings</p>
              <p className="text-slate-300">Host Approval: {meeting.requiresApproval ? 'Enabled' : 'Disabled'}</p>
              <p className="text-slate-300">Guest Participation: {meeting.allowGuest ? 'Allowed' : 'Disabled'}</p>
            </div>
          </div>
        </Card>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <Button
            size="sm"
            variant={activeTab === 'participants' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('participants')}
            className="gap-1.5"
          >
            <Users size={14} />
            <span>Participants ({participants.length})</span>
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'chats' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('chats')}
            className="gap-1.5"
          >
            <MessageSquare size={14} />
            <span>Chat Transcript ({chats.length})</span>
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'files' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('files')}
            className="gap-1.5"
          >
            <FileText size={14} />
            <span>Shared Files ({files.length})</span>
          </Button>
        </div>

        {/* Tab Content */}
        {activeTab === 'participants' && (
          <Card title="Participant Attendance Log">
            {participants.length === 0 ? (
              <p className="text-sm text-slate-400">No participants recorded for this meeting.</p>
            ) : (
              <div className="divide-y divide-slate-800">
                {participants.map((p) => (
                  <div key={p._id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-100">
                        {p.displayName}{' '}
                        {p.isGuest && <span className="text-xs text-amber-400 font-normal">(Guest)</span>}
                      </p>
                      <p className="text-xs text-slate-400">
                        Role: {p.roleInMeeting} &bull;{' '}
                        {p.joinedAt ? `Joined ${new Date(p.joinedAt).toLocaleTimeString()}` : 'Not yet admitted'}
                      </p>
                    </div>
                    <Badge variant={p.status === 'admitted' ? 'success' : p.status === 'removed' || p.status === 'rejected' ? 'danger' : 'secondary'}>
                      {p.status.toUpperCase()}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {activeTab === 'chats' && (
          <Card title="Saved Chat Transcript">
            {chats.length === 0 ? (
              <p className="text-sm text-slate-400">No chat messages were sent in this meeting.</p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {chats.map((c) => (
                  <div key={c._id} className="p-3 rounded-lg bg-slate-800/50 border border-slate-800">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-indigo-300">
                        {c.senderName} {c.isGuest ? '(Guest)' : ''}
                      </span>
                      <span className="text-slate-500">
                        {new Date(c.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-200">{c.message}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {activeTab === 'files' && (
          <Card title="Shared Files">
            {files.length === 0 ? (
              <p className="text-sm text-slate-400">No files were shared in this meeting.</p>
            ) : (
              <div className="divide-y divide-slate-800">
                {files.map((f) => (
                  <div key={f._id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-100 text-sm">{f.originalName}</p>
                      <p className="text-xs text-slate-400">
                        Uploaded by {f.uploaderName} &bull; {(f.fileSize / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <a
                      href={`${apiRoot}${f.fileUrl}`}
                      target="_blank"
                      rel="noreferrer"
                      download={f.originalName}
                    >
                      <Button size="sm" variant="outline" className="gap-1.5">
                        <Download size={14} />
                        <span>Download</span>
                      </Button>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default MeetingDetails;
