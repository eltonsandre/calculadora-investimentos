import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { simulateCdbFixedRatePartialRedemption } from '../../../js/application/use-cases/simulate-cdb-fixed-rate-partial-redemption.js';
import { simulateCdbFixedRateRedemption } from '../../../js/application/use-cases/simulate-cdb-fixed-rate-redemption.js';
import { createTestCalendar } from '../../fixtures/financial-calendar.js';

const fixtureUrl = new URL('../../fixtures/tax-rules-synthetic.json', import.meta.url);
const taxRules = JSON.parse(await readFile(fixtureUrl, 'utf8'));

const originalLot = Object.freeze({
  id: 'cdb-partial-001',
  productId: 'CDB',
  appliedAt: '2026-01-05',
  principal: 10000,
  annualRate: 0.12
});

function simulate(overrides = {}) {
  return simulateCdbFixedRatePartialRedemption({
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    lot: originalLot,
    eventId: 'redemption-001',
    grossRedemptionAmount: 2500,
    valuationDate: '2026-01-09',
    calendar: createTestCalendar(),
    taxRules,
    ...overrides
  });
}

test('INT-CDB-PARTIAL-001: allocates a gross redemption pro rata between principal and gross income', () => {
  const full = simulateCdbFixedRateRedemption({
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    lot: originalLot,
    valuationDate: '2026-01-09',
    annualRate: originalLot.annualRate,
    calendar: createTestCalendar(),
    taxRules
  });
  const result = simulate();

  assert.equal(result.grossBalance, full.grossBalance);
  assert.equal(result.grossRedemptionAmount, 2500);
  assert.equal(result.redemptionFraction, 2500 / full.grossBalance);
  assert.equal(result.principalRedeemed, originalLot.principal * result.redemptionFraction);
  assert.equal(result.grossIncomeRedeemed, full.grossIncome * result.redemptionFraction);
  assert.ok(Math.abs(result.principalRedeemed + result.grossIncomeRedeemed - 2500) < 1e-10);
});

test('INT-CDB-PARTIAL-002: taxes only the gross income allocated to the redeemed portion', () => {
  const result = simulate();
  assert.equal(result.grossIncomeRedeemed, result.grossIncome * result.redemptionFraction);
  assert.ok(result.iof >= 0);
  assert.ok(result.ir >= 0);
  assert.equal(result.netRedemptionAmount, result.principalRedeemed + result.netIncome);
  assert.ok(result.netRedemptionAmount < result.grossRedemptionAmount);
});

test('INT-CDB-PARTIAL-003: preserves original application date and rate in the remaining lot', () => {
  const result = simulate();
  assert.equal(result.updatedLot.appliedAt, originalLot.appliedAt);
  assert.equal(result.updatedLot.annualRate, originalLot.annualRate);
  assert.equal(result.updatedLot.principal, result.remainingPrincipal);
  assert.ok(result.remainingPrincipal > 0);
  assert.ok(result.remainingGrossBalance > 0);
  assert.equal(Object.isFrozen(result.updatedLot), true);
});

test('INT-CDB-PARTIAL-004: successive partial redemptions preserve the original lot accrual and holding period', () => {
  const first = simulate({ eventId: 'redemption-first', grossRedemptionAmount: 2500 });
  const second = simulateCdbFixedRatePartialRedemption({
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    lot: first.updatedLot,
    eventId: 'redemption-second',
    grossRedemptionAmount: first.remainingGrossBalance / 2,
    valuationDate: '2026-01-09',
    calendar: createTestCalendar(),
    taxRules
  });

  assert.equal(second.appliedAt, originalLot.appliedAt);
  assert.equal(second.businessDays, first.businessDays);
  assert.equal(second.elapsedDays, first.elapsedDays);
  assert.equal(second.updatedLot.principal, first.remainingPrincipal - second.principalRedeemed);
  assert.ok(second.remainingGrossBalance > 0);
  assert.notEqual(first.eventId, second.eventId);
});

test('INT-CDB-PARTIAL-005: a full-balance amount is accepted and leaves an empty lot', () => {
  const full = simulateCdbFixedRateRedemption({
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    lot: originalLot,
    valuationDate: '2026-01-09',
    annualRate: originalLot.annualRate,
    calendar: createTestCalendar(),
    taxRules
  });
  const result = simulate({ grossRedemptionAmount: full.grossBalance });

  assert.equal(result.isFullRedemption, true);
  assert.equal(result.principalRedeemed, originalLot.principal);
  assert.equal(result.grossIncomeRedeemed, full.grossIncome);
  assert.equal(result.remainingPrincipal, 0);
  assert.equal(result.remainingGrossBalance, 0);
  assert.equal(result.updatedLot.principal, 0);
});

test('INT-CDB-PARTIAL-006: rejects zero, negative, non-finite and over-balance redemption amounts', () => {
  for (const amount of [0, -1, NaN, Infinity]) {
    assert.throws(
      () => simulate({ grossRedemptionAmount: amount }),
      error => error.code === 'INVALID_REDEMPTION_AMOUNT'
    );
  }
  assert.throws(
    () => simulate({ grossRedemptionAmount: 1000000 }),
    error => error.code === 'REDEMPTION_EXCEEDS_GROSS_BALANCE'
  );
});

test('INT-CDB-PARTIAL-007: requires a unique event identifier and versioned tax rules', () => {
  assert.throws(
    () => simulate({ eventId: '' }),
    error => error.code === 'INVALID_EVENT_ID'
  );
  assert.throws(
    () => simulate({ taxRules: null }),
    error => error.code === 'INVALID_TAX_RULES'
  );
});

test('INT-CDB-PARTIAL-008: rejects invalid lots and unsupported products', () => {
  assert.throws(
    () => simulate({ lot: null }),
    error => error.code === 'INVALID_LOT'
  );
  assert.throws(
    () => simulate({
      lot: { ...originalLot, productId: 'LCA' }
    }),
    error => error.code === 'UNSUPPORTED_PRODUCT'
  );
});

test('INT-CDB-PARTIAL-009: preserves the original lot and freezes the result', () => {
  const result = simulate();
  assert.equal(originalLot.principal, 10000);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.updatedLot), true);
});
