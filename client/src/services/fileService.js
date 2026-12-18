import api from './api';

export const getMeetingFiles = async (meetingId) => {
  const { data } = await api.get(`/files/meeting/${meetingId}`);
  return data;
};

export const uploadMeetingFile = async (meetingId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post(`/files/meeting/${meetingId}`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return data;
};

export const deleteMeetingFile = async (fileId) => {
  const { data } = await api.delete(`/files/${fileId}`);
  return data;
};
