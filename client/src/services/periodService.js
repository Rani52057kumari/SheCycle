import api from './api.js';

export const getPeriods = async () => (await api.get('/periods')).data.records;
export const savePeriod = async (record) => {
	const { _id, ...payload } = record;
	const response = await api.request({
		method: _id ? 'put' : 'post',
		url: _id ? `/periods/${_id}` : '/periods',
		data: payload,
	});
	return response.data.record;
};
export const deletePeriod = async (id) => api.delete(`/periods/${id}`);
export const getCycleSummary = async () => (await api.get('/predictions/cycle-summary')).data.summary;
export const getPrediction = async () => (await api.get('/predictions/next-period')).data.prediction;
