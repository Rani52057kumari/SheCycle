import { addDays, daysBetween, dateKey } from '../utils/dateUtils.js';

const HISTORY_LIMIT = 7;
const MIN_CYCLE = 15;
const MAX_CYCLE = 60;

export function buildCycleSummary(records, today = new Date()) {
  const sorted = [...records].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
  const cycleLengths = [];
  const startTimings = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const length = daysBetween(new Date(sorted[index - 1].startDate), new Date(sorted[index].startDate));
    if (length >= MIN_CYCLE && length <= MAX_CYCLE) {
      const priorLengths = cycleLengths.slice(-HISTORY_LIMIT);
      if (priorLengths.length) {
        const priorAverage = Math.round(priorLengths.reduce((total, item) => total + item.length, 0) / priorLengths.length);
        const expected = addDays(new Date(sorted[index - 1].startDate), priorAverage);
        const daysFromEstimate = daysBetween(expected, new Date(sorted[index].startDate));
        startTimings.push({
          startDate: dateKey(sorted[index].startDate),
          daysFromEstimate,
          status: daysFromEstimate < -1 ? 'early' : daysFromEstimate > 1 ? 'later' : 'around',
        });
      }
      cycleLengths.push({ startDate: dateKey(sorted[index].startDate), length });
    }
  }
  const recentCycles = cycleLengths.slice(-HISTORY_LIMIT);
  const durationHistory = sorted.filter((record) => Number.isInteger(record.duration) && record.duration > 0).slice(-HISTORY_LIMIT).map((record) => ({ startDate: dateKey(record.startDate), duration: record.duration }));
  const durations = durationHistory.map((record) => record.duration);
  const averageCycleLength = recentCycles.length ? Math.round(recentCycles.reduce((total, item) => total + item.length, 0) / recentCycles.length) : null;
  const averagePeriodDuration = durations.length ? Math.round((durations.reduce((total, value) => total + value, 0) / durations.length) * 10) / 10 : null;
  const variability = recentCycles.length > 1 ? Math.round(Math.sqrt(recentCycles.reduce((total, item) => total + (item.length - averageCycleLength) ** 2, 0) / recentCycles.length) * 10) / 10 : null;
  const latest = sorted.at(-1) || null;
  const latestStartTiming = startTimings.at(-1)?.startDate === (latest && dateKey(latest.startDate)) ? startTimings.at(-1) : null;
  let nextPeriodDate = null;
  let confidence = 'none';
  let confidenceNote = 'Add a period record to begin. Estimates are not guaranteed dates.';
  if (latest && !latest.endDate) {
    confidenceNote = 'Your latest period is still marked as ongoing. Add its end date before viewing a new estimate.';
  } else if (latest && sorted.length >= 2 && averageCycleLength) {
    nextPeriodDate = addDays(new Date(latest.startDate), averageCycleLength);
    confidence = recentCycles.length >= 3 ? (variability !== null && variability > 7 ? 'low' : 'moderate') : 'low';
    confidenceNote = confidence === 'moderate' ? 'Based on recent records; cycle dates can vary.' : 'An early estimate based on limited or variable history.';
  } else if (latest) {
    confidenceNote = 'Add another period start date to create an initial estimate.';
  }
  const daysUntilExpected = nextPeriodDate ? daysBetween(today, nextPeriodDate) : null;
  let status = 'not-enough-data';
  if (nextPeriodDate) status = daysUntilExpected < 0 ? 'estimate-passed' : daysUntilExpected === 0 ? 'expected-today' : 'estimated';
  return {
    recordCount: sorted.length,
    cycleCount: recentCycles.length,
    cycleLengths: recentCycles,
    latestStartTiming,
    durationHistory,
    averageCycleLength,
    averagePeriodDuration,
    variability,
    latestPeriodStart: latest ? dateKey(latest.startDate) : null,
    nextPeriodDate: nextPeriodDate ? dateKey(nextPeriodDate) : null,
    daysUntilExpected,
    confidence,
    confidenceNote,
    status,
  };
}
