/**
 * Tax tables are injected as versioned data. No statutory table is embedded
 * in this module; callers must provide the applicable rule set.
 */
export function getIncomeTaxRate({ elapsedDays, rates }) {
  validateElapsedDays(elapsedDays);
  if (!Array.isArray(rates) || rates.length === 0) {
    throw new TypeError('Income tax rates must be a non-empty array');
  }

  const matches = rates.filter(({ minDays, maxDays, rate }) =>
    Number.isInteger(minDays) &&
    (maxDays === null || Number.isInteger(maxDays)) &&
    Number.isFinite(rate) && rate >= 0 && rate <= 1 &&
    elapsedDays >= minDays &&
    (maxDays === null || elapsedDays <= maxDays)
  );

  if (matches.length !== 1) {
    throw new RangeError('No unique income tax rate for elapsed days');
  }
  return matches[0].rate;
}

export function getIofRate({ elapsedDays, ratesByElapsedDay }) {
  validateElapsedDays(elapsedDays);
  if (!Array.isArray(ratesByElapsedDay) || ratesByElapsedDay.length < 31) {
    throw new TypeError('IOF rates must define days 0 through 30');
  }

  const rate = elapsedDays >= 30 ? 0 : ratesByElapsedDay[elapsedDays];
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
    throw new RangeError('Invalid IOF rate for elapsed days');
  }
  return rate;
}

function validateElapsedDays(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError('elapsedDays must be a non-negative safe integer');
  }
}
