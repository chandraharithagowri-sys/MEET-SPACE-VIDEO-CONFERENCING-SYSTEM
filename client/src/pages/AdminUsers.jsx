import React, { useEffect, useState, useCallback } from 'react';
import { Users, Trash2, UserCheck, UserX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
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
import { getAllUsers, toggleUserStatus, deleteUser } from '../services/adminService';

const AdminUsers = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAllUsers({ page, limit: 10, search, role: roleFilter });
      setUsers(res.data?.items || []);
      setTotalPages(res.data?.pages || 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleStatus = async (u) => {
    try {
      await toggleUserStatus(u._id);
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user status.');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteUser(confirmDelete._id);
      setConfirmDelete(null);
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete user.');
      setConfirmDelete(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
            Manage Users
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            View registered MeetSpace accounts, toggle access, or remove inactive users.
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
              placeholder="Search users by name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              value={roleFilter}
              placeholder="All Roles"
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'user', label: 'User' },
                { value: 'admin', label: 'Admin' }
              ]}
            />
          </div>
        </Card>

        {loading ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            title="No users found"
            description="Adjust your search filter to find accounts."
            icon={Users}
          />
        ) : (
          <div className="space-y-4">
            <Table
              headers={['Name', 'Email', 'Role', 'Status', 'Joined', 'Actions']}
              data={users}
              renderRow={(u) => {
                const isSelf = u._id === currentUser?._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-100">{u.name}</td>
                    <td className="px-6 py-4 text-sm text-slate-300">{u.email}</td>
                    <td className="px-6 py-4">
                      <Badge variant={u.role === 'admin' ? 'warning' : 'primary'}>
                        {u.role.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={u.isActive ? 'success' : 'danger'}>
                        {u.isActive ? 'ACTIVE' : 'DISABLED'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-400 whitespace-nowrap">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant={u.isActive ? 'outline' : 'success'}
                          onClick={() => handleToggleStatus(u)}
                          disabled={isSelf}
                          title={u.isActive ? 'Deactivate User' : 'Activate User'}
                        >
                          {u.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmDelete(u)}
                          disabled={isSelf}
                          className="text-red-400 border-red-500/30 hover:bg-red-500/10"
                          title="Delete User"
                        >
                          <Trash2 size={14} />
                        </Button>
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

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title="Delete User Account?"
        message={`This will permanently delete ${confirmDelete?.name} and all meetings they hosted.`}
        confirmText="Delete User"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </DashboardLayout>
  );
};

export default AdminUsers;
