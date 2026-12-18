import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Eye, Square, Trash2 } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Table from '../components/Table';
import SearchBar from '../components/SearchBar';
import Select from '../components/Select';
import Pagination from '../components/Pagination';
import ConfirmDialog from '../components/ConfirmDialog';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import { getMeetings, endMeeting, deleteMeeting } from '../services/meetingService';

const statusVariant = {
  live: 'success',
  scheduled: 'primary',
  ended: 'secondary',
  cancelled: 'danger'
};

const AdminMeetings = () => {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadAllMeetings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMeetings({
        page,
        limit: 10,
        search,
        status: statusFilter,
        scope: 'all'
      });
      setMeetings(res.data?.items || []);
      setTotalPages(res.data?.pages || 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load platform meetings.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadAllMeetings();
  }, [loadAllMeetings]);

  const handleEnd = async () => {
    if (!confirmEnd) return;
    try {
      await endMeeting(confirmEnd._id);
      setConfirmEnd(null);
      loadAllMeetings();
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
      loadAllMeetings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete meeting.');
      setConfirmDelete(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
            All Platform Meetings
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Monitor live conferences, inspect meeting logs, or terminate rooms.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        <Card>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <SearchBar
              className="md:col-span-2"
              placeholder="Search by meeting title or code..."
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
          </div>
        </Card>

        {loading ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : meetings.length === 0 ? (
          <EmptyState
            title="No meetings found"
            description="No meetings match the current search or status filter."
            icon={CalendarClock}
          />
        ) : (
          <div className="space-y-4">
            <Table
              headers={['Title', 'Host', 'Code', 'Status', 'Scheduled', 'Actions']}
              data={meetings}
              renderRow={(m) => (
                <tr key={m._id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="px-6 py-4 font-semibold text-slate-100">{m.title}</td>
                  <td className="px-6 py-4 text-sm text-slate-300">
                    <p>{m.host?.name || 'Unknown'}</p>
                    <p className="text-xs text-slate-500">{m.host?.email}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-mono text-xs text-indigo-300 bg-indigo-500/10 px-2 py-1 rounded border border-indigo-500/20">
                      {m.meetingCode}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={statusVariant[m.status] || 'info'}>
                      {m.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-400 whitespace-nowrap">
                    {new Date(m.scheduledAt).toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/meetings/${m._id}`)}
                        title="View Details"
                      >
                        <Eye size={14} />
                      </Button>
                      {m.status === 'live' && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setConfirmEnd(m)}
                          title="Force End Live Meeting"
                        >
                          <Square size={14} />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmDelete(m)}
                        className="text-red-400 border-red-500/30 hover:bg-red-500/10"
                        title="Delete Meeting"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              )}
            />
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmEnd)}
        title="Force End Live Meeting?"
        message={`This will immediately terminate "${confirmEnd?.title}" for all participants.`}
        confirmText="End Meeting"
        onConfirm={handleEnd}
        onCancel={() => setConfirmEnd(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title="Delete Meeting?"
        message={`Permanently delete "${confirmDelete?.title}" and all associated logs?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </DashboardLayout>
  );
};

export default AdminMeetings;
