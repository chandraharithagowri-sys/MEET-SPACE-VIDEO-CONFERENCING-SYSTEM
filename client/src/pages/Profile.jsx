import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import Badge from '../components/Badge';

const Profile = () => {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    const res = await updateProfile({ name, avatar });
    setSaving(false);
    if (res.success) {
      setFeedback({ type: 'success', text: 'Profile updated successfully.' });
    } else {
      setFeedback({ type: 'error', text: res.message || 'Could not update profile.' });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl mx-auto">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
            My Account
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage your personal MeetSpace profile details.
          </p>
        </div>

        <Card>
          <div className="space-y-6">
            <div className="flex items-center space-x-4">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="h-16 w-16 rounded-full object-cover border border-indigo-500/30"
                />
              ) : (
                <div className="h-16 w-16 rounded-full bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 text-2xl font-bold">
                  {user?.name ? user.name[0].toUpperCase() : 'U'}
                </div>
              )}
              <div>
                <h3 className="text-lg font-bold text-slate-100">{user?.name}</h3>
                <Badge variant={user?.role === 'admin' ? 'warning' : 'primary'} className="mt-1">
                  {user?.role?.toUpperCase()}
                </Badge>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-6 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest self-center">
                  Account ID
                </span>
                <span className="col-span-2 text-sm text-slate-300 font-mono select-all truncate">
                  {user?._id}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest self-center">
                  Email
                </span>
                <span className="col-span-2 text-sm text-slate-300">
                  {user?.email}
                </span>
              </div>

              {user?.createdAt && (
                <div className="grid grid-cols-3 gap-4">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest self-center">
                    Registered On
                  </span>
                  <span className="col-span-2 text-sm text-slate-300">
                    {new Date(user.createdAt).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="border-t border-slate-800 pt-6 space-y-4">
              {feedback.text && (
                <div
                  className={`text-xs px-4 py-3 rounded-lg border ${
                    feedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                      : 'bg-red-500/10 border-red-500/20 text-red-400'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <Input
                label="Display Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              <Input
                label="Avatar Image URL (Optional)"
                placeholder="https://example.com/avatar.png"
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
              />

              <div className="flex justify-end">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Profile;
