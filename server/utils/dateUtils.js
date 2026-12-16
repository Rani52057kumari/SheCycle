const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function parseDateOnly(value, fieldName = 'date') {
  if (typeof value !== 'string' || !DATE_ONLY.test(value)) {
    const error = new Error(`${fieldName} must use YYYY-MM-DD format`);
    error.status = 400;
    throw error;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    const error = new Error(`${fieldName} is not a valid calendar date`);
    error.status = 400;
    throw error;
  }
  return date;
}

export function dateKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

export function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function daysBetween(from, to) {
  return Math.round((Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()) - Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())) / 86400000);
}
