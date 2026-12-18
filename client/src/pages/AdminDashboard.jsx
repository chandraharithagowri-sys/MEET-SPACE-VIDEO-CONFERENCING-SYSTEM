import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Video, Radio, FileText, ArrowRight } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Loader from '../components/Loader';
import { getAdminOverview } from '../services/adminService';

const statusVariant = {
  live: 'success',
  scheduled: 'primary',
  ended: 'secondary',
  cancelled: 'danger'
};

const AdminDashboard = () => {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadOverview = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await getAdminOverview();
        setOverview(res.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load admin overview.');
      } finally {
        setLoading(false);
      }
    };
    loadOverview();
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-20">
          <Loader />
        </div>
      </DashboardLayout>
    );
  }

  const stats = overview?.stats || {};

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
            Admin Overview
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Platform-wide metrics for users, live conferences, and shared resources.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Users</p>
                <p className="text-3xl font-extrabold text-slate-100 mt-1">{stats.totalUsers || 0}</p>
                <p className="text-xs text-emerald-400 mt-1">{stats.activeUsers || 0} active</p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400">
                <Users size={22} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Live Meetings</p>
                <p className="text-3xl font-extrabold text-emerald-400 mt-1">{stats.liveMeetings || 0}</p>
                <p className="text-xs text-slate-400 mt-1">{stats.scheduledMeetings || 0} scheduled</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400">
                <Radio size={22} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Meetings</p>
                <p className="text-3xl font-extrabold text-indigo-400 mt-1">{stats.totalMeetings || 0}</p>
                <p className="text-xs text-slate-400 mt-1">{stats.endedMeetings || 0} completed</p>
              </div>
              <div className="p-3 rounded-xl bg-violet-500/10 text-violet-400">
                <Video size={22} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Shared Files</p>
                <p className="text-3xl font-extrabold text-slate-100 mt-1">{stats.totalFiles || 0}</p>
                <p className="text-xs text-slate-400 mt-1">{stats.totalMessages || 0} chat msgs</p>
              </div>
              <div className="p-3 rounded-xl bg-sky-500/10 text-sky-400">
                <FileText size={22} />
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            title="Recent Meetings"
            footer={
              <Link to="/admin/meetings" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-400 hover:text-indigo-300">
                <span>Manage all meetings</span>
                <ArrowRight size={15} />
              </Link>
            }
          >
            <div className="divide-y divide-slate-800">
              {(overview?.recentMeetings || []).map((m) => (
                <div key={m._id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-100 text-sm">{m.title}</p>
                    <p className="text-xs text-slate-400">
                      {m.meetingCode} &bull; Host: {m.host?.name}
                    </p>
                  </div>
                  <Badge variant={statusVariant[m.status] || 'info'}>
                    {m.status.toUpperCase()}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card
            title="Recent Registered Users"
            footer={
              <Link to="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-400 hover:text-indigo-300">
                <span>Manage all users</span>
                <ArrowRight size={15} />
              </Link>
            }
          >
            <div className="divide-y divide-slate-800">
              {(overview?.recentUsers || []).map((u) => (
                <div key={u._id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-100 text-sm">{u.name}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={u.role === 'admin' ? 'warning' : 'primary'}>
                      {u.role.toUpperCase()}
                    </Badge>
                    <Badge variant={u.isActive ? 'success' : 'danger'}>
                      {u.isActive ? 'ACTIVE' : 'DISABLED'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
