import { calculateFixedRate } from '../../domain/products/cdb-fixed-rate.js';
import { countBusinessDays } from '../../domain/dates/accrual-period.js';
import { calculateRedemptionTax } from './calculate-redemption-tax.js';

export class CdbRedemptionSimulationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CdbRedemptionSimulationError';
    this.code = code;
  }
}

/**
 * Simulates full redemption of one CDB fixed-rate lot.
 * Partial redemption and multi-lot allocation are intentionally not handled here.
 */
export function simulateCdbFixedRateRedemption({
  taxpayerProfile,
  lot,
  valuationDate,
  annualRate,
  calendar,
  taxRules
}) {
  if (!lot || typeof lot !== 'object') {
    throw new CdbRedemptionSimulationError('INVALID_LOT', 'A CDB lot is required');
  }
  if (typeof lot.id !== 'string' || lot.id.trim() === '') {
    throw new CdbRedemptionSimulationError('INVALID_LOT_ID', 'lot.id is required');
  }
  if (String(lot.productId).toUpperCase() !== 'CDB') {
    throw new CdbRedemptionSimulationError('UNSUPPORTED_PRODUCT', 'Only CDB lots are supported');
  }
  if (typeof taxRules?.ruleSetId !== 'string' || taxRules.ruleSetId.trim() === '') {
    throw new CdbRedemptionSimulationError('INVALID_TAX_RULES', 'Versioned tax rules are required');
  }

  const businessDays = countBusinessDays({
    appliedAt: lot.appliedAt,
    valuationDate,
    calendar
  });

  const grossBalance = calculateFixedRate({
    principal: lot.principal,
    annualRate,
    businessDays
  });

  const grossIncomeRedeemed = grossBalance - lot.principal;

  const taxResult = calculateRedemptionTax({
    taxpayerProfile,
    rules: taxRules,
    event: {
      eventId: `redemption-${lot.id}-${valuationDate}`,
      lotId: lot.id,
      productId: 'CDB',
      appliedAt: lot.appliedAt,
      eventDate: valuationDate,
      principalRedeemed: lot.principal,
      grossIncomeRedeemed,
      ruleSetVersion: taxRules.ruleSetId
    }
  });

  return Object.freeze({
    lotId: lot.id,
    productId: 'CDB',
    appliedAt: lot.appliedAt,
    valuationDate,
    businessDays,
    annualRate,
    principal: lot.principal,
    grossBalance,
    grossIncome: grossIncomeRedeemed,
    ...taxResult
  });
}
