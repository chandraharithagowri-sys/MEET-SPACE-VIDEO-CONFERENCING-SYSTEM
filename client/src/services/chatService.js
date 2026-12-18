import api from './api';

export const getMeetingChats = async (meetingId) => {
  const { data } = await api.get(`/chats/meeting/${meetingId}`);
  return data;
};

export const sendChatMessage = async (meetingId, message) => {
  const { data } = await api.post(`/chats/meeting/${meetingId}`, { message });
  return data;
};
