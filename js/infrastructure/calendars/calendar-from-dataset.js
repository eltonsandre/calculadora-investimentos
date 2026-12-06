/**
 * Creates a calendar adapter from a versioned calendar dataset.
 *
 * The dataset must explicitly describe its coverage. This adapter does not
 * infer holidays, add regional dates, or extrapolate to other years.
 *
 * @param {object} dataset
 * @returns {{ id: string, isBusinessDay: (isoDate: string) => boolean }}
 */
export function createCalendarFromDataset(dataset) {
  validateDataset(dataset);

  const weekendDays = new Set(dataset.weekendDays);
  const holidays = new Set(dataset.holidays.map(({ date }) => date));
  const unclassifiedDates = new Set(dataset.unclassifiedDates ?? []);

  return Object.freeze({
    id: dataset.id,
    isBusinessDay(isoDate) {
      validateIsoDate(isoDate);

      if (unclassifiedDates.has(isoDate)) {
        throw new RangeError('Date has no business-day classification in source: ' + isoDate);
      }

      const year = Number(isoDate.slice(0, 4));
      if (year !== dataset.year) {
        throw new RangeError(
          'Date is outside calendar coverage: ' + dataset.year
        );
      }

      const [yyyy, mm, dd] = isoDate.split('-').map(Number);
      const weekday = new Date(Date.UTC(yyyy, mm - 1, dd)).getUTCDay();

      return !weekendDays.has(weekday) && !holidays.has(isoDate);
    }
  });
}

function validateDataset(dataset) {
  if (
    dataset === null ||
    typeof dataset !== 'object' ||
    typeof dataset.id !== 'string' ||
    !Number.isInteger(dataset.year) ||
    !Array.isArray(dataset.weekendDays) ||
    !Array.isArray(dataset.holidays) ||
    (dataset.unclassifiedDates !== undefined && !Array.isArray(dataset.unclassifiedDates))
  ) {
    throw new TypeError('Invalid calendar dataset');
  }

  if (
    dataset.weekendDays.some(day =>
      !Number.isInteger(day) || day < 0 || day > 6
    )
  ) {
    throw new TypeError('weekendDays must contain weekday integers from 0 to 6');
  }

  for (const date of dataset.unclassifiedDates ?? []) {
    validateIsoDate(date);
    if (Number(date.slice(0, 4)) !== dataset.year) {
      throw new RangeError('Unclassified date is outside dataset year');
    }
  }

  for (const holiday of dataset.holidays) {
    if (
      holiday === null ||
      typeof holiday !== 'object' ||
      typeof holiday.name !== 'string'
    ) {
      throw new TypeError('Each holiday must contain a name and ISO date');
    }

    validateIsoDate(holiday.date);
    if (Number(holiday.date.slice(0, 4)) !== dataset.year) {
      throw new RangeError('Holiday date is outside dataset year');
    }
  }
}

function validateIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TypeError('Date must use ISO format YYYY-MM-DD');
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new RangeError('Invalid ISO calendar date: ' + value);
  }
}
