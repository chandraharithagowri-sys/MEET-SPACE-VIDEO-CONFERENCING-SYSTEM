import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, ExternalLink } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Pagination from '../components/Pagination';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification
} from '../services/notificationService';

const Notifications = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getNotifications({ page, limit: 10 });
      setItems(res.data?.items || []);
      setTotalPages(res.data?.pages || 1);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      loadNotifications();
    } catch (err) {
      setError('Could not update notification.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      loadNotifications();
    } catch (err) {
      setError('Could not mark all notifications as read.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      loadNotifications();
    } catch (err) {
      setError('Could not delete notification.');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
              Notifications
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {unreadCount > 0 ? `${unreadCount} unread notifications` : 'You are all caught up.'}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={handleMarkAllRead} className="gap-2">
              <CheckCheck size={15} />
              <span>Mark All as Read</span>
            </Button>
          )}
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No notifications"
            description="Meeting invitations and join requests will appear here."
            icon={Bell}
          />
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <Card
                key={n._id}
                className={n.isRead ? 'opacity-75' : 'border border-indigo-500/30'}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-100 text-sm">{n.title}</h4>
                      {!n.isRead && <Badge variant="primary">NEW</Badge>}
                    </div>
                    <p className="text-sm text-slate-300">{n.message}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {n.relatedMeeting?.meetingCode && (
                      <Button
                        size="sm"
                        onClick={() => navigate(`/join/${n.relatedMeeting.meetingCode}`)}
                        className="gap-1.5"
                      >
                        <ExternalLink size={13} />
                        <span>Open Lobby</span>
                      </Button>
                    )}
                    {!n.isRead && (
                      <Button size="sm" variant="outline" onClick={() => handleMarkRead(n._id)}>
                        Mark Read
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(n._id)}
                      className="text-red-400 border-red-500/30 hover:bg-red-500/10"
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Notifications;
