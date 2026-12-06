import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { simulateCdbFixedRatePortfolioRedemption } from '../../../js/application/use-cases/simulate-cdb-fixed-rate-portfolio-redemption.js';
import { createTestCalendar } from '../../fixtures/financial-calendar.js';

const fixtureUrl = new URL('../../fixtures/tax-rules-synthetic.json', import.meta.url);
const taxRules = JSON.parse(await readFile(fixtureUrl, 'utf8'));

function simulate(overrides = {}) {
  return simulateCdbFixedRatePortfolioRedemption({
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    lots: [
      {
        id: 'cdb-lot-001',
        productId: 'CDB',
        appliedAt: '2026-01-05',
        principal: 10000,
        annualRate: 0.12
      },
      {
        id: 'cdb-lot-002',
        productId: 'CDB',
        appliedAt: '2025-01-05',
        principal: 5000,
        annualRate: 0.10
      }
    ],
    valuationDate: '2026-01-09',
    calendar: createTestCalendar(),
    taxRules,
    ...overrides
  });
}

test('INT-CDB-PORTFOLIO-001: calculates each CDB lot independently and consolidates totals', () => {
  const result = simulate();

  assert.equal(result.lotCount, 2);
  assert.equal(result.lots[0].lotId, 'cdb-lot-001');
  assert.equal(result.lots[0].businessDays, 4);
  assert.equal(result.lots[0].elapsedDays, 4);
  assert.equal(result.lots[1].lotId, 'cdb-lot-002');
  assert.equal(result.lots[1].businessDays, 265);
  assert.equal(result.lots[1].elapsedDays, 369);

  for (const key of [
    'principal',
    'grossBalance',
    'grossIncome',
    'iof',
    'ir',
    'netIncome',
    'netRedemptionAmount'
  ]) {
    assert.equal(
      result.totals[key],
      result.lots.reduce((sum, lot) => sum + lot[key], 0),
      key + ' total must equal the sum of lot results'
    );
  }
});

test('INT-CDB-PORTFOLIO-002: uses the annual rate configured on each lot', () => {
  const result = simulate();
  assert.equal(result.lots[0].annualRate, 0.12);
  assert.equal(result.lots[1].annualRate, 0.10);
  assert.notEqual(result.lots[0].grossBalance, result.lots[1].grossBalance);
});

test('INT-CDB-PORTFOLIO-003: applies tax deadlines independently to each lot', () => {
  const result = simulate();
  assert.equal(result.lots[0].irRate, 0.225);
  assert.equal(result.lots[1].irRate, 0.175);
  assert.notEqual(result.lots[0].elapsedDays, result.lots[1].elapsedDays);
});

test('INT-CDB-PORTFOLIO-004: injected calendar is used for every lot', () => {
  const result = simulate({
    calendar: createTestCalendar({ holidays: ['2026-01-07'] })
  });
  assert.equal(result.lots[0].businessDays, 3);
  assert.equal(result.lots[1].businessDays, 264);
});

test('INT-CDB-PORTFOLIO-005: rejects an empty or missing lots collection', () => {
  assert.throws(
    () => simulate({ lots: [] }),
    error => error.code === 'INVALID_LOTS'
  );
  assert.throws(
    () => simulate({ lots: undefined }),
    error => error.code === 'INVALID_LOTS'
  );
});

test('INT-CDB-PORTFOLIO-006: rejects duplicate lot identifiers', () => {
  assert.throws(
    () => simulate({
      lots: [
        { id: 'same', productId: 'CDB', appliedAt: '2026-01-05', principal: 100, annualRate: 0.1 },
        { id: 'same', productId: 'CDB', appliedAt: '2026-01-06', principal: 200, annualRate: 0.1 }
      ]
    }),
    error => error.code === 'DUPLICATE_LOT_ID'
  );
});

test('INT-CDB-PORTFOLIO-007: rejects a non-CDB lot instead of silently including it', () => {
  assert.throws(
    () => simulate({
      lots: [
        { id: 'cdb', productId: 'CDB', appliedAt: '2026-01-05', principal: 100, annualRate: 0.1 },
        { id: 'lca', productId: 'LCA', appliedAt: '2026-01-05', principal: 200, annualRate: 0.1 }
      ]
    }),
    error => error.code === 'UNSUPPORTED_PRODUCT'
  );
});

test('INT-CDB-PORTFOLIO-008: freezes the consolidated result and lot collection', () => {
  const result = simulate();
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.lots), true);
  assert.equal(Object.isFrozen(result.totals), true);
});
