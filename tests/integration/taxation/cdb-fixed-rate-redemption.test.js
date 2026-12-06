import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { simulateCdbFixedRateRedemption } from '../../../js/application/use-cases/simulate-cdb-fixed-rate-redemption.js';
import { createTestCalendar } from '../../fixtures/financial-calendar.js';

const fixtureUrl = new URL('../../fixtures/tax-rules-synthetic.json', import.meta.url);
const taxRules = JSON.parse(await readFile(fixtureUrl, 'utf8'));

function simulate(overrides = {}) {
  return simulateCdbFixedRateRedemption({
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    lot: {
      id: 'cdb-lot-001',
      productId: 'CDB',
      appliedAt: '2026-01-05',
      principal: 10000
    },
    valuationDate: '2026-01-09',
    annualRate: 0.12,
    calendar: createTestCalendar(),
    taxRules,
    ...overrides
  });
}

test('INT-CDB-TAX-001: calculates business days, gross CDB return and taxes for one full lot', () => {
  const result = simulate();
  assert.equal(result.businessDays, 4);
  assert.ok(result.grossBalance > result.principal);
  assert.ok(result.grossIncome > 0);
  assert.equal(result.grossIncome, result.grossBalance - result.principal);
  assert.equal(result.elapsedDays, 4);
  assert.equal(result.principalRedeemed, 10000);
  assert.equal(result.netRedemptionAmount, result.principal + result.netIncome);
  assert.equal(result.taxProfile.productId, 'CDB');
  assert.equal(result.ruleSetVersion, taxRules.ruleSetId);
});

test('INT-CDB-TAX-002: same-day valuation has no accrued return or tax', () => {
  const result = simulate({ valuationDate: '2026-01-05' });
  assert.equal(result.businessDays, 0);
  assert.equal(result.grossBalance, 10000);
  assert.equal(result.grossIncome, 0);
  assert.equal(result.iof, 0);
  assert.equal(result.ir, 0);
  assert.equal(result.netRedemptionAmount, 10000);
});

test('INT-CDB-TAX-003: injected holiday is excluded from accrual business days', () => {
  const result = simulate({
    valuationDate: '2026-01-09',
    calendar: createTestCalendar({ holidays: ['2026-01-07'] })
  });
  assert.equal(result.businessDays, 3);
});

test('INT-CDB-TAX-004: event elapsed days use calendar days, not business days', () => {
  const result = simulate({ valuationDate: '2026-01-10' });
  assert.equal(result.businessDays, 4);
  assert.equal(result.elapsedDays, 5);
});

test('INT-CDB-TAX-005: unknown product is rejected', () => {
  assert.throws(
    () => simulate({
      lot: {
        id: 'lot-x',
        productId: 'LCA',
        appliedAt: '2026-01-05',
        principal: 10000
      }
    }),
    error => error.code === 'UNSUPPORTED_PRODUCT'
  );
});

test('INT-CDB-TAX-006: invalid tax rule set is rejected', () => {
  assert.throws(
    () => simulate({ taxRules: null }),
    error => error.code === 'INVALID_TAX_RULES'
  );
});

test('INT-CDB-TAX-007: valuation before application is rejected', () => {
  assert.throws(
    () => simulate({ valuationDate: '2026-01-04' }),
    RangeError
  );
});
