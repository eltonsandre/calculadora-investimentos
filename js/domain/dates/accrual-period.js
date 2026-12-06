/**
 * Counts accrual business days in the interval (appliedAt, valuationDate].
 *
 * The calendar is injected so this domain function does not own or assume
 * any national, banking, indexer, or exchange holiday rules.
 *
 * @param {{
 *   appliedAt: string,
 *   valuationDate: string,
 *   calendar: { isBusinessDay: (isoDate: string) => boolean }
 * }} input
 * @returns {number}
 */
export function countBusinessDays({ appliedAt, valuationDate, calendar } = {}) {
  const applied = parseIsoCivilDate(appliedAt, 'appliedAt');
  const valuation = parseIsoCivilDate(valuationDate, 'valuationDate');

  if (
    calendar === null ||
    typeof calendar !== 'object' ||
    typeof calendar.isBusinessDay !== 'function'
  ) {
    throw new TypeError('calendar must provide an isBusinessDay(isoDate) function');
  }

  if (valuation.getTime() < applied.getTime()) {
    throw new RangeError('valuationDate must be on or after appliedAt');
  }

  let businessDays = 0;
  const cursor = new Date(applied.getTime());

  // Start on the day after application; include valuationDate if it is a
  // business day. UTC arithmetic keeps this calculation independent of
  // the machine's local timezone and daylight-saving transitions.
  while (cursor.getTime() < valuation.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const isoDate = formatIsoCivilDate(cursor);

    if (calendar.isBusinessDay(isoDate)) {
      businessDays += 1;
    }
  }

  return businessDays;
}

function parseIsoCivilDate(value, fieldName) {
  if (typeof value !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) {
    throw new TypeError(`${fieldName} must be a valid ISO date (YYYY-MM-DD)`);
  }

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));

  // setUTCFullYear avoids Date.UTC's special handling of years 0 through 99.
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new TypeError(`${fieldName} must be a valid ISO calendar date`);
  }

  return date;
}

function formatIsoCivilDate(date) {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
