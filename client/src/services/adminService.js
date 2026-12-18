import api from './api';

export const getAdminOverview = async () => {
  const { data } = await api.get('/admin/overview');
  return data;
};

export const getAllUsers = async (params = {}) => {
  const { data } = await api.get('/admin/users', { params });
  return data;
};

export const toggleUserStatus = async (userId) => {
  const { data } = await api.patch(`/admin/users/${userId}/status`);
  return data;
};

export const deleteUser = async (userId) => {
  const { data } = await api.delete(`/admin/users/${userId}`);
  return data;
};
