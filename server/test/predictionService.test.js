import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCycleSummary } from '../services/predictionService.js';
import { addDays, dateKey, daysBetween, parseDateOnly } from '../utils/dateUtils.js';

const record = (startDate, duration = 5, ongoing = false) => ({
  startDate: new Date(`${startDate}T00:00:00.000Z`),
  endDate: ongoing ? null : addDays(new Date(`${startDate}T00:00:00.000Z`), duration - 1),
  duration: ongoing ? null : duration,
});

test('no records produce no cycle statistics or prediction', () => {
  const summary = buildCycleSummary([], new Date('2026-01-01T00:00:00.000Z'));
  assert.equal(summary.nextPeriodDate, null);
  assert.equal(summary.averageCycleLength, null);
  assert.equal(summary.confidence, 'none');
});

test('one period record asks for more history', () => {
  const summary = buildCycleSummary([record('2026-01-01')]);
  assert.equal(summary.nextPeriodDate, null);
  assert.match(summary.confidenceNote, /another period start/i);
});

test('an ongoing latest period does not show a new-cycle estimate', () => {
  const summary = buildCycleSummary([record('2026-01-01'), record('2026-01-29', 5, true)]);
  assert.equal(summary.nextPeriodDate, null);
  assert.match(summary.confidenceNote, /still marked as ongoing/i);
});

test('two period records produce an initial low-confidence estimate', () => {
  const summary = buildCycleSummary([record('2026-01-01'), record('2026-01-29')], new Date('2026-02-01T00:00:00.000Z'));
  assert.equal(summary.averageCycleLength, 28);
  assert.equal(summary.nextPeriodDate, '2026-02-26');
  assert.equal(summary.confidence, 'low');
});

test('recent valid cycles determine average and confidence', () => {
  const records = ['2026-01-01', '2026-01-29', '2026-02-26', '2026-03-26'].map((date) => record(date, 5));
  const summary = buildCycleSummary(records, new Date('2026-03-01T00:00:00.000Z'));
  assert.equal(summary.averageCycleLength, 28);
  assert.equal(summary.averagePeriodDuration, 5);
  assert.equal(summary.confidence, 'moderate');
  assert.equal(summary.nextPeriodDate, '2026-04-23');
});

test('latest start is compared with a prior estimate without a diagnosis', () => {
  const early = buildCycleSummary([record('2026-01-01'), record('2026-01-29'), record('2026-02-24')]);
  const around = buildCycleSummary([record('2026-01-01'), record('2026-01-29'), record('2026-02-26')]);
  const later = buildCycleSummary([record('2026-01-01'), record('2026-01-29'), record('2026-02-28')]);
  assert.equal(early.latestStartTiming.status, 'early');
  assert.equal(around.latestStartTiming.status, 'around');
  assert.equal(later.latestStartTiming.status, 'later');
});

test('highly variable valid cycles lower estimate confidence', () => {
  const records = ['2026-01-01', '2026-01-25', '2026-03-08', '2026-04-01'].map((date) => record(date));
  const summary = buildCycleSummary(records, parseDateOnly('2026-04-02'));
  assert.equal(summary.averageCycleLength, 30);
  assert.ok(summary.variability > 7);
  assert.equal(summary.confidence, 'low');
  assert.match(summary.confidenceNote, /variable history/i);
});

test('cycle dates use UTC calendar days across leap years', () => {
  assert.equal(daysBetween(parseDateOnly('2024-02-28'), parseDateOnly('2024-03-01')), 2);
  assert.equal(addDays(parseDateOnly('2024-02-28'), 2).toISOString().slice(0, 10), '2024-03-01');
  assert.equal(dateKey(addDays(parseDateOnly('2026-12-31'), 1)), '2027-01-01');
  assert.equal(daysBetween(parseDateOnly('2026-12-31'), parseDateOnly('2027-01-01')), 1);
  assert.throws(() => parseDateOnly('2025-02-29'), /valid calendar date/);
});

test('date-only calculations stay stable across UTC, DST, and positive-offset timezones', () => {
  const originalTimezone = process.env.TZ;
  try {
    for (const timezone of ['UTC', 'America/Los_Angeles', 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland']) {
      process.env.TZ = timezone;
      const start = parseDateOnly('2024-02-28');
      const next = addDays(start, 2);
      assert.equal(dateKey(next), '2024-03-01', `timezone ${timezone}`);
      assert.equal(daysBetween(start, next), 2, `timezone ${timezone}`);
      const summary = buildCycleSummary([record('2024-01-31'), record('2024-02-28')], parseDateOnly('2024-03-01'));
      assert.equal(summary.nextPeriodDate, '2024-03-27', `timezone ${timezone}`);
    }
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test('dates outside the supported cycle range do not distort averages', () => {
  const summary = buildCycleSummary([record('2026-01-01'), record('2026-01-05'), record('2026-01-29')]);
  assert.equal(summary.averageCycleLength, 24);
  assert.equal(summary.cycleCount, 1);
});
