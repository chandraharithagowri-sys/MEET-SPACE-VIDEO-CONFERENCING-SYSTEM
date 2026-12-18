import api from './api';

export const getMeetings = async (params = {}) => {
  const { data } = await api.get('/meetings', { params });
  return data;
};

export const getMeetingStats = async () => {
  const { data } = await api.get('/meetings/stats');
  return data;
};

export const getMeetingByCode = async (meetingCode) => {
  const { data } = await api.get(`/meetings/code/${encodeURIComponent(meetingCode)}`);
  return data;
};

export const getMeetingById = async (id) => {
  const { data } = await api.get(`/meetings/${id}`);
  return data;
};

export const createMeeting = async (payload) => {
  const { data } = await api.post('/meetings', payload);
  return data;
};

export const updateMeeting = async (id, payload) => {
  const { data } = await api.put(`/meetings/${id}`, payload);
  return data;
};

export const startMeeting = async (id) => {
  const { data } = await api.patch(`/meetings/${id}/start`);
  return data;
};

export const endMeeting = async (id) => {
  const { data } = await api.patch(`/meetings/${id}/end`);
  return data;
};

export const deleteMeeting = async (id) => {
  const { data } = await api.delete(`/meetings/${id}`);
  return data;
};
