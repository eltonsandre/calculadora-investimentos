import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { simulateCdbFixedRatePartialPortfolioRedemption } from '../../../js/application/use-cases/simulate-cdb-fixed-rate-partial-portfolio-redemption.js';
import { simulateCdbFixedRatePartialRedemption } from '../../../js/application/use-cases/simulate-cdb-fixed-rate-partial-redemption.js';
import { createTestCalendar } from '../../fixtures/financial-calendar.js';

const fixtureUrl = new URL('../../fixtures/tax-rules-synthetic.json', import.meta.url);
const taxRules = JSON.parse(await readFile(fixtureUrl, 'utf8'));

const lots = Object.freeze([
  Object.freeze({ id: 'cdb-a', productId: 'CDB', appliedAt: '2026-01-05', principal: 10000, annualRate: 0.12 }),
  Object.freeze({ id: 'cdb-b', productId: 'CDB', appliedAt: '2025-01-05', principal: 5000, annualRate: 0.10 }),
  Object.freeze({ id: 'cdb-c', productId: 'CDB', appliedAt: '2026-01-06', principal: 2000, annualRate: 0.11 })
]);

function simulate(overrides = {}) {
  return simulateCdbFixedRatePartialPortfolioRedemption({
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    lots,
    redemptions: [
      { lotId: 'cdb-a', eventId: 'event-a', grossRedemptionAmount: 2500 },
      { lotId: 'cdb-b', eventId: 'event-b', grossRedemptionAmount: 1000 }
    ],
    valuationDate: '2026-01-09',
    calendar: createTestCalendar(),
    taxRules,
    ...overrides
  });
}

test('INT-CDB-PARTIAL-PORTFOLIO-001: processes selected lots independently and consolidates totals', () => {
  const result = simulate();
  assert.equal(result.portfolioLotCount, 3);
  assert.equal(result.redeemedLotCount, 2);
  assert.deepEqual(result.redemptions.map(x => x.lotId), ['cdb-a', 'cdb-b']);
  assert.equal(result.redemptions[0].businessDays, 4);
  assert.equal(result.redemptions[1].businessDays, 265);
  for (const key of Object.keys(result.totals)) {
    assert.equal(
      result.totals[key],
      result.redemptions.reduce((sum, redemption) => sum + redemption[key], 0),
      key + ' must equal the sum of selected-lot results'
    );
  }
});

test('INT-CDB-PARTIAL-PORTFOLIO-002: applies tax holding periods independently per selected lot', () => {
  const result = simulate();
  assert.equal(result.redemptions[0].elapsedDays, 4);
  assert.equal(result.redemptions[0].irRate, 0.225);
  assert.equal(result.redemptions[1].elapsedDays, 369);
  assert.equal(result.redemptions[1].irRate, 0.175);
});

test('INT-CDB-PARTIAL-PORTFOLIO-003: returns updated selected lots and preserves unselected lots unchanged', () => {
  const result = simulate();
  assert.equal(result.updatedLots.length, 3);
  assert.equal(result.updatedLots[0].principal, result.redemptions[0].remainingPrincipal);
  assert.equal(result.updatedLots[1].principal, result.redemptions[1].remainingPrincipal);
  assert.equal(result.updatedLots[2], lots[2]);
  assert.equal(result.updatedLots[2].principal, lots[2].principal);
  assert.equal(result.updatedLots[2].appliedAt, lots[2].appliedAt);
});

test('INT-CDB-PARTIAL-PORTFOLIO-004: matches independent single-lot calculations', () => {
  const result = simulate();
  for (const redemption of result.redemptions) {
    const expected = simulateCdbFixedRatePartialRedemption({
      taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
      lot: lots.find(lot => lot.id === redemption.lotId),
      eventId: redemption.eventId,
      grossRedemptionAmount: redemption.grossRedemptionAmount,
      valuationDate: '2026-01-09',
      calendar: createTestCalendar(),
      taxRules
    });
    assert.equal(redemption.grossBalance, expected.grossBalance);
    assert.equal(redemption.iof, expected.iof);
    assert.equal(redemption.ir, expected.ir);
    assert.equal(redemption.netRedemptionAmount, expected.netRedemptionAmount);
  }
});

test('INT-CDB-PARTIAL-PORTFOLIO-005: supports a single selected lot', () => {
  const result = simulate({
    redemptions: [{ lotId: 'cdb-c', eventId: 'event-c', grossRedemptionAmount: 500 }]
  });
  assert.equal(result.redeemedLotCount, 1);
  assert.equal(result.updatedLots[0], lots[0]);
  assert.equal(result.updatedLots[1], lots[1]);
  assert.equal(result.updatedLots[2].principal, result.redemptions[0].remainingPrincipal);
});

test('INT-CDB-PARTIAL-PORTFOLIO-006: rejects missing or empty portfolio and redemption arrays', () => {
  assert.throws(() => simulate({ lots: [] }), error => error.code === 'INVALID_LOTS');
  assert.throws(() => simulate({ lots: undefined }), error => error.code === 'INVALID_LOTS');
  assert.throws(() => simulate({ redemptions: [] }), error => error.code === 'INVALID_REDEMPTIONS');
  assert.throws(() => simulate({ redemptions: undefined }), error => error.code === 'INVALID_REDEMPTIONS');
});

test('INT-CDB-PARTIAL-PORTFOLIO-007: rejects duplicate lot ids, duplicate lot redemptions and unknown lots', () => {
  assert.throws(
    () => simulate({ lots: [lots[0], { ...lots[0] }] }),
    error => error.code === 'DUPLICATE_LOT_ID'
  );
  assert.throws(
    () => simulate({ redemptions: [
      { lotId: 'cdb-a', eventId: 'one', grossRedemptionAmount: 100 },
      { lotId: 'cdb-a', eventId: 'two', grossRedemptionAmount: 100 }
    ] }),
    error => error.code === 'DUPLICATE_LOT_REDEMPTION'
  );
  assert.throws(
    () => simulate({ redemptions: [{ lotId: 'missing', eventId: 'x', grossRedemptionAmount: 100 }] }),
    error => error.code === 'UNKNOWN_LOT'
  );
});

test('INT-CDB-PARTIAL-PORTFOLIO-008: rejects missing or duplicate event identifiers', () => {
  assert.throws(
    () => simulate({ redemptions: [{ lotId: 'cdb-a', eventId: '', grossRedemptionAmount: 100 }] }),
    error => error.code === 'INVALID_EVENT_ID'
  );
  assert.throws(
    () => simulate({ redemptions: [
      { lotId: 'cdb-a', eventId: 'same', grossRedemptionAmount: 100 },
      { lotId: 'cdb-b', eventId: 'same', grossRedemptionAmount: 100 }
    ] }),
    error => error.code === 'DUPLICATE_EVENT_ID'
  );
});

test('INT-CDB-PARTIAL-PORTFOLIO-009: rejects invalid amounts and over-redemption without mutating input lots', () => {
  assert.throws(
    () => simulate({ redemptions: [{ lotId: 'cdb-a', eventId: 'bad', grossRedemptionAmount: -1 }] }),
    error => error.code === 'INVALID_REDEMPTION_AMOUNT'
  );
  assert.throws(
    () => simulate({ redemptions: [{ lotId: 'cdb-a', eventId: 'over', grossRedemptionAmount: 999999 }] }),
    error => error.code === 'REDEMPTION_EXCEEDS_GROSS_BALANCE'
  );
  assert.equal(lots[0].principal, 10000);
  assert.equal(lots[1].principal, 5000);
});

test('INT-CDB-PARTIAL-PORTFOLIO-010: freezes result collections and consolidated totals', () => {
  const result = simulate();
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.redemptions), true);
  assert.equal(Object.isFrozen(result.updatedLots), true);
  assert.equal(Object.isFrozen(result.totals), true);
});
