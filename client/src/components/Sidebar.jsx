import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Video,
  LogIn,
  Bell,
  User,
  Shield,
  Users,
  CalendarClock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Badge from './Badge';

const Sidebar = ({ isOpen }) => {
  const { user } = useAuth();

  const userLinks = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'My Meetings', path: '/meetings', icon: Video },
    { name: 'Join Meeting', path: '/join', icon: LogIn },
    { name: 'Notifications', path: '/notifications', icon: Bell },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  const adminLinks = [
    { name: 'Admin Overview', path: '/admin/dashboard', icon: Shield },
    { name: 'Manage Users', path: '/admin/users', icon: Users },
    { name: 'All Meetings', path: '/admin/meetings', icon: CalendarClock },
    { name: 'My Meetings', path: '/meetings', icon: Video },
    { name: 'Join Meeting', path: '/join', icon: LogIn },
    { name: 'Notifications', path: '/notifications', icon: Bell },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  const links = user?.role === 'admin' ? adminLinks : userLinks;

  return (
    <aside
      className={`fixed md:sticky top-[73px] left-0 h-[calc(100vh-73px)] w-64 glass border-r border-slate-800 transition-transform duration-300 z-30 md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="p-6 flex flex-col h-full justify-between overflow-y-auto">
        <div className="space-y-6">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 block mb-4">
              {user?.role === 'admin' ? 'Admin Navigation' : 'Workspace'}
            </span>
            <nav className="space-y-1">
              {links.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-indigo-600/15 text-indigo-400 border border-indigo-500/25'
                          : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                      }`
                    }
                  >
                    <Icon size={18} />
                    <span>{link.name}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {user && (
            <div className="border-t border-slate-800/80 pt-5">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 block mb-3">
                Account
              </span>
              <div className="px-3 space-y-2">
                <p className="text-sm font-semibold text-slate-200 truncate">{user.name}</p>
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
                <Badge variant={user.role === 'admin' ? 'warning' : 'primary'}>
                  {user.role?.toUpperCase()}
                </Badge>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-800/80 pt-4 px-3">
          <p className="text-xs text-slate-500">
            MeetSpace RTC &bull; Real-time Conferencing
          </p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
