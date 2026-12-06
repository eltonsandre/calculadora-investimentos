import { calculateElapsedCalendarDays } from '../../domain/taxation/elapsed-days.js';
import { calculateEventTax } from '../../domain/taxation/calculate-event-tax.js';
import { resolveProductTaxProfile } from '../../domain/taxation/resolve-product-tax-profile.js';

export class RedemptionTaxCalculationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RedemptionTaxCalculationError';
    this.code = code;
  }
}

/**
 * Application use case for one already-allocated redemption sub-event.
 * The caller must provide principal and gross income belonging to the same lot.
 */
export function calculateRedemptionTax({ taxpayerProfile, event, rules }) {
  if (!event || typeof event !== 'object') {
    throw new RedemptionTaxCalculationError('INVALID_EVENT', 'A redemption event is required');
  }
  if (typeof event.ruleSetVersion !== 'string' || event.ruleSetVersion.trim() === '') {
    throw new RedemptionTaxCalculationError(
      'MISSING_RULE_SET_VERSION',
      'event.ruleSetVersion is required'
    );
  }
  if (!rules || event.ruleSetVersion !== rules.ruleSetId) {
    throw new RedemptionTaxCalculationError(
      'RULE_SET_VERSION_MISMATCH',
      'The event rule-set version must match the supplied rule set'
    );
  }

  const elapsedDays = calculateElapsedCalendarDays({
    appliedAt: event.appliedAt,
    eventDate: event.eventDate
  });

  const taxProfile = resolveProductTaxProfile({
    productId: event.productId,
    taxpayerProfile,
    rules
  });

  const calculation = calculateEventTax({
    principalRedeemed: event.principalRedeemed,
    grossIncomeRedeemed: event.grossIncomeRedeemed,
    elapsedDays,
    incomeTaxProfile: taxProfile.incomeTaxProfile,
    iofProfile: taxProfile.iofProfile,
    rules
  });

  return Object.freeze({
    eventId: event.eventId ?? null,
    lotId: event.lotId ?? null,
    appliedAt: event.appliedAt,
    eventDate: event.eventDate,
    ...calculation,
    taxProfile,
    ruleSetVersion: event.ruleSetVersion
  });
}
