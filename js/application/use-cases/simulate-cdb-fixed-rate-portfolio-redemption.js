import { simulateCdbFixedRateRedemption } from './simulate-cdb-fixed-rate-redemption.js';

export class CdbPortfolioRedemptionSimulationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CdbPortfolioRedemptionSimulationError';
    this.code = code;
  }
}

/**
 * Simulates full redemption of multiple independent CDB fixed-rate lots.
 * Each lot supplies its own annualRate; no partial allocation is performed.
 */
export function simulateCdbFixedRatePortfolioRedemption({
  taxpayerProfile,
  lots,
  valuationDate,
  calendar,
  taxRules
} = {}) {
  if (!Array.isArray(lots) || lots.length === 0) {
    throw new CdbPortfolioRedemptionSimulationError(
      'INVALID_LOTS',
      'A non-empty array of CDB lots is required'
    );
  }

  const lotIds = new Set();
  for (const lot of lots) {
    if (!lot || typeof lot !== 'object') {
      throw new CdbPortfolioRedemptionSimulationError('INVALID_LOT', 'Every lot must be an object');
    }
    if (typeof lot.id !== 'string' || lot.id.trim() === '') {
      throw new CdbPortfolioRedemptionSimulationError('INVALID_LOT_ID', 'Every lot must have an id');
    }
    if (lotIds.has(lot.id)) {
      throw new CdbPortfolioRedemptionSimulationError(
        'DUPLICATE_LOT_ID',
        'Lot identifiers must be unique within the portfolio'
      );
    }
    lotIds.add(lot.id);
  }

  const lotResults = lots.map(lot => simulateCdbFixedRateRedemption({
    taxpayerProfile,
    lot,
    valuationDate,
    annualRate: lot.annualRate,
    calendar,
    taxRules
  }));

  const totals = lotResults.reduce((sum, result) => {
    sum.principal += result.principal;
    sum.grossBalance += result.grossBalance;
    sum.grossIncome += result.grossIncome;
    sum.iof += result.iof;
    sum.ir += result.ir;
    sum.netIncome += result.netIncome;
    sum.netRedemptionAmount += result.netRedemptionAmount;
    return sum;
  }, {
    principal: 0,
    grossBalance: 0,
    grossIncome: 0,
    iof: 0,
    ir: 0,
    netIncome: 0,
    netRedemptionAmount: 0
  });

  return Object.freeze({
    productId: 'CDB',
    valuationDate,
    lotCount: lotResults.length,
    lots: Object.freeze(lotResults),
    totals: Object.freeze(totals),
    ruleSetVersion: taxRules.ruleSetId
  });
}
