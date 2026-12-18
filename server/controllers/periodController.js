import { randomUUID } from 'node:crypto';
import PeriodRecord from '../models/PeriodRecord.js';
import User from '../models/User.js';
import { parseDateOnly, daysBetween, dateKey } from '../utils/dateUtils.js';
import { createNotification } from '../services/notificationService.js';
import { buildCycleSummary } from '../services/predictionService.js';
import UserSettings from '../models/UserSettings.js';

const allowedSymptoms = new Set(['Cramps', 'Headache', 'Fatigue', 'Bloating', 'Mood changes', 'Back pain', 'Breast tenderness', 'Acne', 'Nausea', 'Other']);

function serializePeriod(record) {
  const plain = typeof record.toObject === 'function' ? record.toObject() : { ...record };
  return {
    ...plain,
    startDate: dateKey(plain.startDate),
    endDate: plain.endDate ? dateKey(plain.endDate) : null,
    symptomDate: plain.symptomDate ? dateKey(plain.symptomDate) : null,
  };
}

function validatePayload(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Object.assign(new Error('Request body must be an object.'), { status: 400 });
  const allowedFields = new Set(['startDate', 'endDate', 'flowIntensity', 'symptoms', 'symptomSeverity', 'symptomDate', 'notes']);
  if (Object.keys(body).some((key) => !allowedFields.has(key))) throw Object.assign(new Error('Request contains unsupported fields.'), { status: 400 });
  const startDate = parseDateOnly(body.startDate, 'startDate');
  const endDate = body.endDate ? parseDateOnly(body.endDate, 'endDate') : null;
  const today = parseDateOnly(dateKey(new Date()), 'today');
  if (startDate > today || (endDate && endDate > today)) throw Object.assign(new Error('Period dates cannot be in the future.'), { status: 400 });
  if (endDate && endDate < startDate) throw Object.assign(new Error('End date cannot be before start date.'), { status: 400 });
  const duration = endDate ? daysBetween(startDate, endDate) + 1 : null;
  if (duration && duration > 100) throw Object.assign(new Error('Please check the period end date.'), { status: 400 });
  const symptoms = body.symptoms === undefined ? [] : body.symptoms;
  if (!Array.isArray(symptoms) || symptoms.length > allowedSymptoms.size || new Set(symptoms).size !== symptoms.length || symptoms.some((item) => !allowedSymptoms.has(item))) {
    throw Object.assign(new Error('Choose symptoms from the available list.'), { status: 400 });
  }
  const flowIntensity = body.flowIntensity || null;
  if (flowIntensity && !['light', 'medium', 'heavy'].includes(flowIntensity)) throw Object.assign(new Error('Flow intensity is invalid.'), { status: 400 });
  if (body.notes !== undefined && typeof body.notes !== 'string') throw Object.assign(new Error('Notes must be text.'), { status: 400 });
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (notes.length > 1000) throw Object.assign(new Error('Notes must be 1000 characters or fewer.'), { status: 400 });
  const symptomSeverity = body.symptomSeverity || null;
  if (symptomSeverity && !['mild', 'moderate', 'severe'].includes(symptomSeverity)) throw Object.assign(new Error('Symptom severity is invalid.'), { status: 400 });
  const symptomDate = body.symptomDate ? parseDateOnly(body.symptomDate, 'symptomDate') : null;
  if (symptomDate && symptomDate > today) throw Object.assign(new Error('Symptom date cannot be in the future.'), { status: 400 });
  return { startDate, endDate, duration, flowIntensity, symptoms, symptomSeverity, symptomDate, notes };
}

async function assertNoOverlap(userId, candidate, excludedId) {
  const query = { userId };
  if (excludedId) query._id = { $ne: excludedId };
  if (candidate.endDate) query.startDate = { $lte: candidate.endDate };
  query.$or = [{ endDate: null }, { endDate: { $gte: candidate.startDate } }];
  if (await PeriodRecord.exists(query)) throw Object.assign(new Error('This period overlaps another saved record. Edit or remove the other record first.'), { status: 409 });
}

export async function acquirePeriodMutationLock(userId) {
  const token = randomUUID();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const now = new Date();
    const lock = await User.findOneAndUpdate(
      { _id: userId, $or: [{ periodMutationExpiresAt: null }, { periodMutationExpiresAt: { $lte: now } }] },
      { $set: { periodMutationToken: token, periodMutationExpiresAt: new Date(now.getTime() + 30_000) } },
      { returnDocument: 'after', projection: { _id: 1 } },
    );
    if (lock) return async () => {
      await User.updateOne({ _id: userId, periodMutationToken: token }, { $set: { periodMutationToken: null, periodMutationExpiresAt: null } });
    };
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw Object.assign(new Error('Another period update is in progress. Please retry shortly.'), { status: 409 });
}

export async function listPeriods(req, res) {
  const records = await PeriodRecord.find({ userId: req.user.id }).sort({ startDate: -1 }).lean();
  res.json({ success: true, records: records.map(serializePeriod) });
}

export async function getPeriod(req, res) {
  const record = await PeriodRecord.findOne({ _id: req.params.id, userId: req.user.id });
  if (!record) return res.status(404).json({ success: false, message: 'Period record not found.' });
  res.json({ success: true, record: serializePeriod(record) });
}

export async function createPeriod(req, res) {
  const payload = validatePayload(req.body || {});
  const releaseLock = await acquirePeriodMutationLock(req.user.id);
  let record;
  let created = false;
  try {
    record = await PeriodRecord.findOne({
      userId: req.user.id,
      startDate: payload.startDate,
      endDate: payload.endDate,
      duration: payload.duration,
      flowIntensity: payload.flowIntensity,
      symptoms: payload.symptoms,
      symptomSeverity: payload.symptomSeverity,
      symptomDate: payload.symptomDate,
      notes: payload.notes,
    });
    if (!record) {
      await assertNoOverlap(req.user.id, payload);
      const previousRecords = await PeriodRecord.find({ userId: req.user.id }).sort({ startDate: 1 });
      const previousPrediction = buildCycleSummary(previousRecords);
      record = await PeriodRecord.create({ ...payload, userId: req.user.id });
      created = true;
      const settings = await UserSettings.findOne({ userId: req.user.id });
      if (settings?.reminderEnabled && previousPrediction.nextPeriodDate) {
        const difference = daysBetween(new Date(`${previousPrediction.nextPeriodDate}T00:00:00.000Z`), payload.startDate);
        if (difference < -1) await createNotification({ userId: req.user.id, title: 'Period started earlier than estimated', message: 'Your latest period began earlier than your estimate. Cycle dates can naturally vary.', notificationType: 'period-started', uniqueNotificationKey: `early:${record.id}` });
        else if (Math.abs(difference) <= 1) await createNotification({ userId: req.user.id, title: 'Period started around its estimate', message: 'Your latest period began close to its estimated date. Estimates can vary from cycle to cycle.', notificationType: 'period-started', uniqueNotificationKey: `around:${record.id}` });
        else await createNotification({ userId: req.user.id, title: 'Period started later than estimated', message: 'Your latest period began later than its estimate. Timing can vary and this is not a diagnosis.', notificationType: 'period-started', uniqueNotificationKey: `later:${record.id}` });
      }
    }
  } finally {
    await releaseLock();
  }
  res.status(created ? 201 : 200).json({ success: true, record: serializePeriod(record) });
}

export async function updatePeriod(req, res) {
  const payload = validatePayload(req.body || {});
  const releaseLock = await acquirePeriodMutationLock(req.user.id);
  let record;
  try {
    record = await PeriodRecord.findOne({ _id: req.params.id, userId: req.user.id });
    if (!record) return res.status(404).json({ success: false, message: 'Period record not found.' });
    await assertNoOverlap(req.user.id, payload, record._id);
    Object.assign(record, payload);
    await record.save();
  } finally {
    await releaseLock();
  }
  res.json({ success: true, record: serializePeriod(record) });
}

export async function deletePeriod(req, res) {
  const releaseLock = await acquirePeriodMutationLock(req.user.id);
  try {
    const record = await PeriodRecord.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!record) return res.status(404).json({ success: false, message: 'Period record not found.' });
    res.json({ success: true });
  } finally {
    await releaseLock();
  }
}
