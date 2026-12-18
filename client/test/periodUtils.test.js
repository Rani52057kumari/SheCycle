import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPeriodPayload } from '../src/utils/periodUtils.js';

test('period update payload excludes database and response metadata', () => {
  const payload = buildPeriodPayload({
    _id: 'period-id',
    userId: 'private-user-id',
    startDate: '2026-01-01',
    endDate: '2026-01-05',
    duration: 5,
    flowIntensity: 'medium',
    symptoms: ['Cramps'],
    symptomSeverity: 'moderate',
    symptomDate: '2026-01-03',
    notes: 'Saved from an existing record',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    __v: 0,
  });

  assert.deepEqual(payload, {
    startDate: '2026-01-01',
    endDate: '2026-01-05',
    flowIntensity: 'medium',
    symptoms: ['Cramps'],
    symptomSeverity: 'moderate',
    symptomDate: '2026-01-03',
    notes: 'Saved from an existing record',
  });
});
