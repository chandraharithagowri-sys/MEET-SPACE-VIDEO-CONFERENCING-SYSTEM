import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Plus,
  Copy,
  Check,
  Edit2,
  Trash2,
  Eye,
  Play,
  Square,
  CalendarClock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Input from '../components/Input';
import Textarea from '../components/Textarea';
import Select from '../components/Select';
import Table from '../components/Table';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import SearchBar from '../components/SearchBar';
import Pagination from '../components/Pagination';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import {
  getMeetings,
  createMeeting,
  updateMeeting,
  startMeeting,
  endMeeting,
  deleteMeeting
} from '../services/meetingService';

const statusBadgeVariant = {
  live: 'success',
  scheduled: 'primary',
  ended: 'secondary',
  cancelled: 'danger'
};

const defaultForm = {
  title: '',
  description: '',
  type: 'scheduled',
  scheduledAt: '',
  durationMinutes: 60,
  requiresApproval: true,
  allowGuest: true,
  passcode: '',
  inviteEmails: ''
};

const toLocalDatetimeInput = (dateVal) => {
  const d = dateVal ? new Date(dateVal) : new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const Meetings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState(null);
  const [formData, setFormData] = useState(defaultForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');

  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMeetings({
        page,
        limit: 8,
        search,
        status: statusFilter,
        type: typeFilter
      });
      setMeetings(res.data?.items || []);
      setTotalPages(res.data?.pages || 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load meetings.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, typeFilter]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const openCreateModal = (type = 'scheduled') => {
    setEditingMeeting(null);
    setFormData({
      ...defaultForm,
      type,
      title: type === 'instant' ? `${user?.name}'s Instant Meeting` : '',
      scheduledAt: toLocalDatetimeInput()
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (meeting) => {
    setEditingMeeting(meeting);
    setFormData({
      title: meeting.title || '',
      description: meeting.description || '',
      type: meeting.type || 'scheduled',
      scheduledAt: toLocalDatetimeInput(meeting.scheduledAt),
      durationMinutes: meeting.durationMinutes || 60,
      requiresApproval: Boolean(meeting.requiresApproval),
      allowGuest: Boolean(meeting.allowGuest),
      passcode: meeting.passcode || '',
      inviteEmails: (meeting.invitedUsers || []).map((u) => u.email).join(', ')
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFormError('Meeting title is required.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      if (editingMeeting) {
        await updateMeeting(editingMeeting._id, formData);
        setModalOpen(false);
        fetchMeetings();
      } else {
        const res = await createMeeting(formData);
        setModalOpen(false);
        if (formData.type === 'instant' && res.data?.meetingCode) {
          navigate(`/join/${res.data.meetingCode}`);
        } else {
          fetchMeetings();
        }
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save meeting.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStart = async (meeting) => {
    try {
      await startMeeting(meeting._id);
      navigate(`/join/${meeting.meetingCode}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not start meeting.');
    }
  };

  const handleEnd = async () => {
    if (!confirmEnd) return;
    try {
      await endMeeting(confirmEnd._id);
      setConfirmEnd(null);
      fetchMeetings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not end meeting.');
      setConfirmEnd(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteMeeting(confirmDelete._id);
      setConfirmDelete(null);
      fetchMeetings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete meeting.');
      setConfirmDelete(null);
    }
  };

  const copyInviteLink = (code) => {
    const link = `${window.location.origin}/join/${code}`;
    navigator.clipboard.writeText(link);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
              Meetings &amp; History
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Create instant rooms, schedule future meetings, and inspect past records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => openCreateModal('instant')} className="gap-2">
              <Video size={16} />
              <span>Instant Meet</span>
            </Button>
            <Button variant="outline" onClick={() => openCreateModal('scheduled')} className="gap-2">
              <Plus size={16} />
              <span>Schedule</span>
            </Button>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Filters */}
        <Card>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            <SearchBar
              className="md:col-span-2"
              placeholder="Search by title or Meeting ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              value={statusFilter}
              placeholder="All Statuses"
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'live', label: 'Live' },
                { value: 'scheduled', label: 'Scheduled' },
                { value: 'ended', label: 'Ended' },
                { value: 'cancelled', label: 'Cancelled' }
              ]}
            />
            <Select
              value={typeFilter}
              placeholder="All Types"
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'instant', label: 'Instant' },
                { value: 'scheduled', label: 'Scheduled' }
              ]}
            />
          </div>
        </Card>

        {/* Meetings Table */}
        {loading ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : meetings.length === 0 ? (
          <EmptyState
            title="No meetings found"
            description="Try clearing your filters or schedule a new meeting to get started."
            actionText="Schedule Meeting"
            onAction={() => openCreateModal('scheduled')}
            icon={CalendarClock}
          />
        ) : (
          <div className="space-y-4">
            <Table
              headers={['Meeting', 'Code', 'Schedule', 'Status', 'Access', 'Actions']}
              data={meetings}
              renderRow={(m) => {
                const isHost = m.host?._id === user?._id || user?.role === 'admin';
                return (
                  <tr key={m._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-100">{m.title}</p>
                      <p className="text-xs text-slate-400">Host: {m.host?.name || 'User'}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-indigo-300 bg-indigo-500/10 px-2 py-1 rounded border border-indigo-500/20">
                          {m.meetingCode}
                        </span>
                        <button
                          onClick={() => copyInviteLink(m.meetingCode)}
                          className="text-slate-400 hover:text-indigo-400 p-1"
                          title="Copy Invite Link"
                        >
                          {copiedCode === m.meetingCode ? (
                            <Check size={14} className="text-emerald-400" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-300">
                      <p>{new Date(m.scheduledAt).toLocaleString()}</p>
                      <p className="text-slate-500">{m.durationMinutes} min &bull; {m.type}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={statusBadgeVariant[m.status] || 'info'}>
                        {m.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-400">
                      <p>{m.requiresApproval ? 'Approval Required' : 'Open Entry'}</p>
                      <p>{m.allowGuest ? 'Guests Allowed' : 'Users Only'}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {m.status === 'scheduled' && isHost && (
                          <Button size="sm" variant="success" onClick={() => handleStart(m)} title="Start Meeting">
                            <Play size={13} />
                          </Button>
                        )}
                        {(m.status === 'live' || m.status === 'scheduled') && (
                          <Button
                            size="sm"
                            onClick={() => navigate(`/join/${m.meetingCode}`)}
                          >
                            Join
                          </Button>
                        )}
                        {m.status === 'live' && isHost && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setConfirmEnd(m)}
                            title="End Meeting"
                          >
                            <Square size={13} />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/meetings/${m._id}`)}
                          title="View Details"
                        >
                          <Eye size={13} />
                        </Button>
                        {isHost && m.status === 'scheduled' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(m)}
                            title="Edit"
                          >
                            <Edit2 size={13} />
                          </Button>
                        )}
                        {isHost && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmDelete(m)}
                            className="text-red-400 border-red-500/30 hover:bg-red-500/10"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }}
            />
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMeeting ? 'Edit Scheduled Meeting' : formData.type === 'instant' ? 'Start Instant Meeting' : 'Schedule New Meeting'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs px-4 py-3 rounded-lg">
              {formError}
            </div>
          )}

          <Input
            label="Meeting Title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Weekly Team Sync"
            required
          />

          <Textarea
            label="Description / Agenda"
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Optional meeting agenda or notes..."
          />

          {formData.type === 'scheduled' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Scheduled Date & Time"
                type="datetime-local"
                value={formData.scheduledAt}
                onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })}
                required
              />
              <Input
                label="Duration (Minutes)"
                type="number"
                min={5}
                max={480}
                value={formData.durationMinutes}
                onChange={(e) => setFormData({ ...formData, durationMinutes: e.target.value })}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Optional Passcode"
              value={formData.passcode}
              onChange={(e) => setFormData({ ...formData, passcode: e.target.value })}
              placeholder="Leave blank for none"
            />
            <Input
              label="Invite Registered Users (Emails)"
              value={formData.inviteEmails}
              onChange={(e) => setFormData({ ...formData, inviteEmails: e.target.value })}
              placeholder="priya@meetspace.com, user2@example.com"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <label className="flex items-center space-x-3 p-3 rounded-lg bg-slate-800/50 border border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.requiresApproval}
                onChange={(e) => setFormData({ ...formData, requiresApproval: e.target.checked })}
                className="rounded border-slate-600 text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <p className="text-sm font-medium text-slate-200">Host Approval Required</p>
                <p className="text-xs text-slate-400">Hold uninvited/guests in waiting room</p>
              </div>
            </label>

            <label className="flex items-center space-x-3 p-3 rounded-lg bg-slate-800/50 border border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.allowGuest}
                onChange={(e) => setFormData({ ...formData, allowGuest: e.target.checked })}
                className="rounded border-slate-600 text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <p className="text-sm font-medium text-slate-200">Allow Guest Users</p>
                <p className="text-xs text-slate-400">Participants can join without signing in</p>
              </div>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : editingMeeting ? 'Update Meeting' : formData.type === 'instant' ? 'Create & Enter Lobby' : 'Schedule Meeting'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* End Meeting Confirm */}
      <ConfirmDialog
        isOpen={Boolean(confirmEnd)}
        title="End Live Meeting?"
        message={`This will end "${confirmEnd?.title}" and disconnect all active participants.`}
        confirmText="End Meeting"
        onConfirm={handleEnd}
        onCancel={() => setConfirmEnd(null)}
      />

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title="Delete Meeting Record?"
        message={`Are you sure you want to permanently delete "${confirmDelete?.title}" along with its chat and file logs?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </DashboardLayout>
  );
};

export default Meetings;
