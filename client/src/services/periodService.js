import api from './api.js';
import { buildPeriodPayload } from '../utils/periodUtils.js';

export const getPeriods = async () => (await api.get('/periods')).data.records;
export const savePeriod = async (record) => {
  const { _id } = record;
  const response = await api.request({
    method: _id ? 'put' : 'post',
    url: _id ? `/periods/${_id}` : '/periods',
    data: buildPeriodPayload(record),
  });
  return response.data.record;
};
export const deletePeriod = async (id) => api.delete(`/periods/${id}`);
export const getCycleSummary = async () => (await api.get('/predictions/cycle-summary')).data.summary;
export const getPrediction = async () => (await api.get('/predictions/next-period')).data.prediction;
