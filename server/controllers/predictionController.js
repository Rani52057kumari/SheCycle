import PeriodRecord from '../models/PeriodRecord.js';
import { buildCycleSummary } from '../services/predictionService.js';

export async function getNextPeriod(req, res) {
  const records = await PeriodRecord.find({ userId: req.user.id }).sort({ startDate: 1 }).lean();
  const summary = buildCycleSummary(records);
  res.json({ success: true, prediction: { nextPeriodDate: summary.nextPeriodDate, daysUntilExpected: summary.daysUntilExpected, confidence: summary.confidence, confidenceNote: summary.confidenceNote, status: summary.status } });
}

export async function getCycleSummary(req, res) {
  const records = await PeriodRecord.find({ userId: req.user.id }).sort({ startDate: 1 }).lean();
  res.json({ success: true, summary: buildCycleSummary(records) });
}
