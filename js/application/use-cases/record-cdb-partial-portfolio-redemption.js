export class RecordCdbPartialPortfolioRedemptionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RecordCdbPartialPortfolioRedemptionError';
    this.code = code;
  }
}

/**
 * Persists the immutable event snapshots and updated lots produced by the
 * partial CDB portfolio simulation. The repository must commit both atomically.
 */
export async function recordCdbPartialPortfolioRedemption({
  portfolioId,
  simulationResult,
  repository
} = {}) {
  if (typeof portfolioId !== 'string' || portfolioId.trim() === '') {
    throw new RecordCdbPartialPortfolioRedemptionError(
      'INVALID_PORTFOLIO_ID',
      'portfolioId is required'
    );
  }
  if (!simulationResult || simulationResult.productId !== 'CDB' ||
      !Array.isArray(simulationResult.redemptions) ||
      simulationResult.redemptions.length === 0 ||
      !Array.isArray(simulationResult.updatedLots)) {
    throw new RecordCdbPartialPortfolioRedemptionError(
      'INVALID_SIMULATION_RESULT',
      'A valid partial CDB portfolio simulation result is required'
    );
  }
  if (!repository || typeof repository.commitRedemption !== 'function') {
    throw new RecordCdbPartialPortfolioRedemptionError(
      'INVALID_REPOSITORY',
      'A repository implementing commitRedemption is required'
    );
  }

  const events = simulationResult.redemptions.map(result => {
    if (!result || typeof result.eventId !== 'string' || result.eventId.trim() === '' ||
        typeof result.lotId !== 'string' || result.lotId.trim() === '') {
      throw new RecordCdbPartialPortfolioRedemptionError(
        'INVALID_REDEMPTION_RESULT',
        'Every redemption result must identify its event and lot'
      );
    }

    return Object.freeze({
      eventId: result.eventId,
      eventType: 'REDEMPTION',
      productId: 'CDB',
      lotId: result.lotId,
      appliedAt: result.appliedAt,
      eventDate: result.valuationDate,
      grossRedemptionAmount: result.grossRedemptionAmount,
      principalRedeemed: result.principalRedeemed,
      grossIncomeRedeemed: result.grossIncomeRedeemed,
      iof: result.iof,
      ir: result.ir,
      netIncome: result.netIncome,
      netRedemptionAmount: result.netRedemptionAmount,
      elapsedDays: result.elapsedDays,
      businessDays: result.businessDays,
      annualRate: result.annualRate,
      taxProfile: result.taxProfile,
      ruleSetVersion: result.ruleSetVersion
    });
  });

  const result = await repository.commitRedemption({
    portfolioId,
    events,
    updatedLots: simulationResult.updatedLots
  });

  return Object.freeze({
    portfolioId,
    eventCount: events.length,
    updatedLotCount: simulationResult.updatedLots.length,
    persistence: result
  });
}
