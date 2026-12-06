import { calculateFixedRate } from '../../domain/products/cdb-fixed-rate.js';
import { countBusinessDays } from '../../domain/dates/accrual-period.js';
import { calculateRedemptionTax } from './calculate-redemption-tax.js';

export class CdbPartialRedemptionSimulationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CdbPartialRedemptionSimulationError';
    this.code = code;
  }
}

/**
 * Simulates a gross-amount partial redemption from one CDB fixed-rate lot.
 *
 * The gross redemption amount is allocated pro rata between the lot's
 * principal and accrued gross income. The returned updatedLot preserves the
 * original application date and annual rate so later redemptions continue
 * using the original accrual period and tax holding period.
 */
export function simulateCdbFixedRatePartialRedemption({
  taxpayerProfile,
  lot,
  eventId,
  grossRedemptionAmount,
  valuationDate,
  calendar,
  taxRules
} = {}) {
  if (!lot || typeof lot !== 'object') {
    throw new CdbPartialRedemptionSimulationError('INVALID_LOT', 'A CDB lot is required');
  }
  if (typeof lot.id !== 'string' || lot.id.trim() === '') {
    throw new CdbPartialRedemptionSimulationError('INVALID_LOT_ID', 'lot.id is required');
  }
  if (String(lot.productId).toUpperCase() !== 'CDB') {
    throw new CdbPartialRedemptionSimulationError('UNSUPPORTED_PRODUCT', 'Only CDB lots are supported');
  }
  if (typeof eventId !== 'string' || eventId.trim() === '') {
    throw new CdbPartialRedemptionSimulationError('INVALID_EVENT_ID', 'A unique eventId is required');
  }
  if (
    typeof grossRedemptionAmount !== 'number' ||
    !Number.isFinite(grossRedemptionAmount) ||
    grossRedemptionAmount <= 0
  ) {
    throw new CdbPartialRedemptionSimulationError(
      'INVALID_REDEMPTION_AMOUNT',
      'grossRedemptionAmount must be a finite number greater than zero'
    );
  }
  if (typeof taxRules?.ruleSetId !== 'string' || taxRules.ruleSetId.trim() === '') {
    throw new CdbPartialRedemptionSimulationError('INVALID_TAX_RULES', 'Versioned tax rules are required');
  }

  const businessDays = countBusinessDays({
    appliedAt: lot.appliedAt,
    valuationDate,
    calendar
  });
  const grossBalance = calculateFixedRate({
    principal: lot.principal,
    annualRate: lot.annualRate,
    businessDays
  });

  if (grossRedemptionAmount > grossBalance) {
    throw new CdbPartialRedemptionSimulationError(
      'REDEMPTION_EXCEEDS_GROSS_BALANCE',
      'grossRedemptionAmount cannot exceed the lot gross balance'
    );
  }

  const redemptionFraction = grossRedemptionAmount / grossBalance;
  const isFullRedemption = grossRedemptionAmount === grossBalance;
  const principalRedeemed = isFullRedemption
    ? lot.principal
    : lot.principal * redemptionFraction;
  const grossIncome = grossBalance - lot.principal;
  const grossIncomeRedeemed = isFullRedemption
    ? grossIncome
    : grossIncome * redemptionFraction;

  const taxResult = calculateRedemptionTax({
    taxpayerProfile,
    rules: taxRules,
    event: {
      eventId,
      lotId: lot.id,
      productId: 'CDB',
      appliedAt: lot.appliedAt,
      eventDate: valuationDate,
      principalRedeemed,
      grossIncomeRedeemed,
      ruleSetVersion: taxRules.ruleSetId
    }
  });

  const remainingPrincipal = isFullRedemption
    ? 0
    : lot.principal - principalRedeemed;
  const remainingGrossBalance = isFullRedemption
    ? 0
    : grossBalance - grossRedemptionAmount;
  const remainingGrossIncome = isFullRedemption
    ? 0
    : grossIncome - grossIncomeRedeemed;

  const updatedLot = Object.freeze({
    ...lot,
    principal: remainingPrincipal
  });

  return Object.freeze({
    eventId,
    lotId: lot.id,
    productId: 'CDB',
    appliedAt: lot.appliedAt,
    valuationDate,
    annualRate: lot.annualRate,
    businessDays,
    grossBalance,
    grossIncome,
    grossRedemptionAmount,
    redemptionFraction,
    principalRedeemed,
    grossIncomeRedeemed,
    remainingPrincipal,
    remainingGrossIncome,
    remainingGrossBalance,
    isFullRedemption,
    updatedLot,
    ...taxResult
  });
}
