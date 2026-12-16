import api from './api.js';

export const getChatHistory = async () => (await api.get('/chatbot/history')).data.messages;
export const sendChatMessage = async (message) => (await api.post('/chatbot/message', { message })).data;
export const clearChatHistory = () => api.delete('/chatbot/history');
