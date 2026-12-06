const ISO_CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

function parseCivilDate(value, fieldName) {
  if (typeof value !== 'string' || !ISO_CIVIL_DATE.test(value)) {
    throw new RangeError(`${fieldName} must be a valid ISO date (YYYY-MM-DD)`);
  }

  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new RangeError(`${fieldName} is not a real calendar date`);
  }

  return timestamp;
}

/**
 * Counts elapsed civil calendar days. The application date is excluded.
 * Dates are parsed in UTC so the result is independent of the host timezone.
 */
export function calculateElapsedCalendarDays({ appliedAt, eventDate }) {
  const start = parseCivilDate(appliedAt, 'appliedAt');
  const end = parseCivilDate(eventDate, 'eventDate');
  const elapsed = (end - start) / MS_PER_DAY;

  if (elapsed < 0) {
    throw new RangeError('eventDate cannot be before appliedAt');
  }

  return elapsed;
}
