import api from './api';

export const requestJoinMeeting = async (payload) => {
  const { data } = await api.post('/participants/join', payload);
  return data;
};

export const getParticipantStatus = async (participantId, guestToken = '') => {
  const { data } = await api.get(`/participants/status/${participantId}`, {
    params: guestToken ? { guestToken } : {}
  });
  return data;
};

export const getMeetingParticipants = async (meetingId) => {
  const { data } = await api.get(`/participants/meeting/${meetingId}`);
  return data;
};

export const approveParticipant = async (participantId) => {
  const { data } = await api.patch(`/participants/${participantId}/approve`);
  return data;
};

export const rejectParticipant = async (participantId) => {
  const { data } = await api.patch(`/participants/${participantId}/reject`);
  return data;
};

export const removeParticipant = async (participantId) => {
  const { data } = await api.patch(`/participants/${participantId}/remove`);
  return data;
};

export const leaveMeeting = async (participantId, guestToken = '') => {
  const { data } = await api.patch(`/participants/${participantId}/leave`, { guestToken });
  return data;
};
