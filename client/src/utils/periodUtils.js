const periodRequestFields = ['startDate', 'endDate', 'flowIntensity', 'symptoms', 'symptomSeverity', 'symptomDate', 'notes'];

export function buildPeriodPayload(record = {}) {
  return Object.fromEntries(
    periodRequestFields
      .filter((field) => Object.hasOwn(record, field))
      .map((field) => [field, record[field]]),
  );
}
