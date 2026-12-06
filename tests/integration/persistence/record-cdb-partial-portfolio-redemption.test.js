import test from 'node:test';
import assert from 'node:assert/strict';

import { recordCdbPartialPortfolioRedemption } from '../../../js/application/use-cases/record-cdb-partial-portfolio-redemption.js';

const simulationResult = Object.freeze({
  productId: 'CDB',
  valuationDate: '2026-01-09',
  redemptions: Object.freeze([
    Object.freeze({
      eventId: 'event-a',
      lotId: 'lot-a',
      appliedAt: '2026-01-05',
      valuationDate: '2026-01-09',
      grossRedemptionAmount: 2500,
      principalRedeemed: 2499,
      grossIncomeRedeemed: 1,
      iof: 0.96,
      ir: 0.009,
      netIncome: 0.031,
      netRedemptionAmount: 2499.031,
      elapsedDays: 4,
      businessDays: 4,
      annualRate: 0.12,
      taxProfile: { productId: 'CDB' },
      ruleSetVersion: 'SYNTHETIC-1',
      updatedLot: { id: 'lot-a', principal: 7501 }
    })
  ]),
  updatedLots: Object.freeze([
    Object.freeze({ id: 'lot-a', productId: 'CDB', principal: 7501 })
  ])
});

function createRepository() {
  const calls = [];
  return {
    calls,
    async commitRedemption(args) {
      calls.push(args);
      return Object.freeze({
        portfolioId: args.portfolioId,
        insertedEventCount: args.events.length,
        updatedLotCount: args.updatedLots.length
      });
    }
  };
}

test('APP-CDB-HISTORY-001: maps each simulation result to an immutable redemption event', async () => {
  const repository = createRepository();
  const result = await recordCdbPartialPortfolioRedemption({
    portfolioId: 'portfolio-1',
    simulationResult,
    repository
  });

  assert.equal(result.eventCount, 1);
  assert.equal(result.updatedLotCount, 1);
  const event = repository.calls[0].events[0];
  assert.equal(event.eventId, 'event-a');
  assert.equal(event.eventType, 'REDEMPTION');
  assert.equal(event.eventDate, '2026-01-09');
  assert.equal(event.grossRedemptionAmount, 2500);
  assert.equal(event.grossIncomeRedeemed, 1);
  assert.equal(event.ruleSetVersion, 'SYNTHETIC-1');
  assert.equal(Object.isFrozen(event), true);
});

test('APP-CDB-HISTORY-002: passes events and updated lots together in one atomic repository command', async () => {
  const repository = createRepository();
  await recordCdbPartialPortfolioRedemption({
    portfolioId: 'portfolio-1',
    simulationResult,
    repository
  });
  assert.equal(repository.calls.length, 1);
  assert.equal(repository.calls[0].events.length, 1);
  assert.equal(repository.calls[0].updatedLots, simulationResult.updatedLots);
});

test('APP-CDB-HISTORY-003: propagates repository duplicate-event failures without claiming success', async () => {
  const repository = {
    async commitRedemption() {
      throw Object.assign(new Error('duplicate key'), { code: 'REDEMPTION_COMMIT_FAILED' });
    }
  };
  await assert.rejects(
    recordCdbPartialPortfolioRedemption({
      portfolioId: 'portfolio-1',
      simulationResult,
      repository
    }),
    error => error.code === 'REDEMPTION_COMMIT_FAILED'
  );
});

test('APP-CDB-HISTORY-004: rejects missing portfolio, result and repository', async () => {
  const repository = createRepository();
  await assert.rejects(
    recordCdbPartialPortfolioRedemption({ simulationResult, repository }),
    error => error.code === 'INVALID_PORTFOLIO_ID'
  );
  await assert.rejects(
    recordCdbPartialPortfolioRedemption({ portfolioId: 'portfolio-1', repository }),
    error => error.code === 'INVALID_SIMULATION_RESULT'
  );
  await assert.rejects(
    recordCdbPartialPortfolioRedemption({
      portfolioId: 'portfolio-1',
      simulationResult
    }),
    error => error.code === 'INVALID_REPOSITORY'
  );
});

test('APP-CDB-HISTORY-005: rejects malformed redemption entries before persistence', async () => {
  const repository = createRepository();
  await assert.rejects(
    recordCdbPartialPortfolioRedemption({
      portfolioId: 'portfolio-1',
      simulationResult: {
        ...simulationResult,
        redemptions: [{ ...simulationResult.redemptions[0], eventId: '' }]
      },
      repository
    }),
    error => error.code === 'INVALID_REDEMPTION_RESULT'
  );
  assert.equal(repository.calls.length, 0);
});
