import api from './api.js';

export const getNotifications = async () => (await api.get('/notifications')).data.notifications;
export const markNotificationRead = (id) => api.put(`/notifications/${id}/read`);
export const deleteNotification = (id) => api.delete(`/notifications/${id}`);
export const getSettings = async () => (await api.get('/settings')).data.settings;
export const saveSettings = async (settings) => (await api.put('/settings', settings)).data.settings;
