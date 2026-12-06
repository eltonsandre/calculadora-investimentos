import { getIncomeTaxRate, getIofRate } from './tax-rates.js';

const INCOME_TAX_REGRESSIVE = 'REGRESSIVE_FIXED_INCOME';
const INCOME_TAX_EXEMPT = 'EXEMPT';
const IOF_REGRESSIVE = 'REGRESSIVE_FIXED_INCOME';
const IOF_ZERO = 'ZERO_RATE';
const IOF_NOT_APPLICABLE = 'NOT_APPLICABLE';

/**
 * Calculates taxes for an already allocated redemption sub-event.
 * grossIncomeRedeemed must belong only to the redeemed portion of one lot.
 */
export function calculateEventTax({
  principalRedeemed,
  grossIncomeRedeemed,
  elapsedDays,
  incomeTaxProfile,
  iofProfile,
  rules
}) {
  if (!Number.isFinite(principalRedeemed) || principalRedeemed < 0) {
    throw new RangeError('principalRedeemed must be a finite non-negative number');
  }
  if (!Number.isFinite(grossIncomeRedeemed)) {
    throw new RangeError('grossIncomeRedeemed must be a finite number');
  }
  if (!Number.isSafeInteger(elapsedDays) || elapsedDays < 0) {
    throw new RangeError('elapsedDays must be a non-negative safe integer');
  }
  if (!rules || typeof rules !== 'object') {
    throw new TypeError('Versioned tax rules are required');
  }

  const positiveGrossIncome = Math.max(0, grossIncomeRedeemed);

  let iofRate;
  switch (iofProfile) {
    case IOF_REGRESSIVE:
      iofRate = getIofRate({
        elapsedDays,
        ratesByElapsedDay: rules.financialOperationsIof?.ratesByElapsedDay
      });
      break;
    case IOF_ZERO:
    case IOF_NOT_APPLICABLE:
      iofRate = 0;
      break;
    default:
      throw new Error('IOF profile requires explicit classification');
  }

  let irRate;
  switch (incomeTaxProfile) {
    case INCOME_TAX_REGRESSIVE:
      irRate = getIncomeTaxRate({
        elapsedDays,
        rates: rules.incomeTax?.rates
      });
      break;
    case INCOME_TAX_EXEMPT:
      irRate = 0;
      break;
    default:
      throw new Error('Unknown income tax profile');
  }

  const iof = positiveGrossIncome * iofRate;
  const irBase = Math.max(0, positiveGrossIncome - iof);
  const ir = irBase * irRate;
  const netIncome = grossIncomeRedeemed - iof - ir;

  return {
    principalRedeemed,
    grossIncomeRedeemed,
    elapsedDays,
    iofRate,
    iof,
    irBase,
    irRate,
    ir,
    netIncome,
    netRedemptionAmount: principalRedeemed + netIncome
  };
}
