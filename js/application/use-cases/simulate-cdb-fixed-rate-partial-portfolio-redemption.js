import { simulateCdbFixedRatePartialRedemption } from './simulate-cdb-fixed-rate-partial-redemption.js';

export class CdbPartialPortfolioRedemptionSimulationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CdbPartialPortfolioRedemptionSimulationError';
    this.code = code;
  }
}

/**
 * Simulates one partial-redemption event for each selected CDB fixed-rate lot.
 *
 * Lots not selected for redemption are returned unchanged. The operation is
 * pure: callers must persist all redemption events and updated lots atomically.
 */
export function simulateCdbFixedRatePartialPortfolioRedemption({
  taxpayerProfile,
  lots,
  redemptions,
  valuationDate,
  calendar,
  taxRules
} = {}) {
  if (!Array.isArray(lots) || lots.length === 0) {
    throw new CdbPartialPortfolioRedemptionSimulationError(
      'INVALID_LOTS',
      'A non-empty array of portfolio lots is required'
    );
  }
  if (!Array.isArray(redemptions) || redemptions.length === 0) {
    throw new CdbPartialPortfolioRedemptionSimulationError(
      'INVALID_REDEMPTIONS',
      'A non-empty array of partial redemptions is required'
    );
  }

  const lotsById = new Map();
  for (const lot of lots) {
    if (!lot || typeof lot !== 'object') {
      throw new CdbPartialPortfolioRedemptionSimulationError('INVALID_LOT', 'Every lot must be an object');
    }
    if (typeof lot.id !== 'string' || lot.id.trim() === '') {
      throw new CdbPartialPortfolioRedemptionSimulationError('INVALID_LOT_ID', 'Every lot must have an id');
    }
    if (lotsById.has(lot.id)) {
      throw new CdbPartialPortfolioRedemptionSimulationError(
        'DUPLICATE_LOT_ID',
        'Lot identifiers must be unique within the portfolio'
      );
    }
    lotsById.set(lot.id, lot);
  }

  const selectedLotIds = new Set();
  const eventIds = new Set();
  for (const redemption of redemptions) {
    if (!redemption || typeof redemption !== 'object') {
      throw new CdbPartialPortfolioRedemptionSimulationError(
        'INVALID_REDEMPTION',
        'Every redemption must be an object'
      );
    }
    if (typeof redemption.lotId !== 'string' || !lotsById.has(redemption.lotId)) {
      throw new CdbPartialPortfolioRedemptionSimulationError(
        'UNKNOWN_LOT',
        'Every redemption must reference an existing portfolio lot'
      );
    }
    if (selectedLotIds.has(redemption.lotId)) {
      throw new CdbPartialPortfolioRedemptionSimulationError(
        'DUPLICATE_LOT_REDEMPTION',
        'Only one redemption event per lot is allowed in a portfolio operation'
      );
    }
    selectedLotIds.add(redemption.lotId);

    if (typeof redemption.eventId !== 'string' || redemption.eventId.trim() === '') {
      throw new CdbPartialPortfolioRedemptionSimulationError(
        'INVALID_EVENT_ID',
        'Every redemption must have a non-empty eventId'
      );
    }
    if (eventIds.has(redemption.eventId)) {
      throw new CdbPartialPortfolioRedemptionSimulationError(
        'DUPLICATE_EVENT_ID',
        'Event identifiers must be unique within the portfolio operation'
      );
    }
    eventIds.add(redemption.eventId);
  }

  const results = redemptions.map(redemption =>
    simulateCdbFixedRatePartialRedemption({
      taxpayerProfile,
      lot: lotsById.get(redemption.lotId),
      eventId: redemption.eventId,
      grossRedemptionAmount: redemption.grossRedemptionAmount,
      valuationDate,
      calendar,
      taxRules
    })
  );

  const updatedById = new Map(results.map(result => [result.lotId, result.updatedLot]));
  const updatedLots = lots.map(lot => updatedById.get(lot.id) ?? lot);

  const totals = results.reduce((sum, result) => {
    sum.grossRedemptionAmount += result.grossRedemptionAmount;
    sum.principalRedeemed += result.principalRedeemed;
    sum.grossIncomeRedeemed += result.grossIncomeRedeemed;
    sum.iof += result.iof;
    sum.ir += result.ir;
    sum.netIncome += result.netIncome;
    sum.netRedemptionAmount += result.netRedemptionAmount;
    return sum;
  }, {
    grossRedemptionAmount: 0,
    principalRedeemed: 0,
    grossIncomeRedeemed: 0,
    iof: 0,
    ir: 0,
    netIncome: 0,
    netRedemptionAmount: 0
  });

  return Object.freeze({
    productId: 'CDB',
    valuationDate,
    portfolioLotCount: lots.length,
    redeemedLotCount: results.length,
    redemptions: Object.freeze(results),
    updatedLots: Object.freeze(updatedLots),
    totals: Object.freeze(totals),
    ruleSetVersion: taxRules?.ruleSetId ?? null
  });
}
