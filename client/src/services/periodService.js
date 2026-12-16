import api from './api.js';

export const getPeriods = async () => (await api.get('/periods')).data.records;
export const savePeriod = async (record) => (await api.request({ method: record._id ? 'put' : 'post', url: record._id ? `/periods/${record._id}` : '/periods', data: record })).data.record;
export const deletePeriod = async (id) => api.delete(`/periods/${id}`);
export const getCycleSummary = async () => (await api.get('/predictions/cycle-summary')).data.summary;
export const getPrediction = async () => (await api.get('/predictions/next-period')).data.prediction;
