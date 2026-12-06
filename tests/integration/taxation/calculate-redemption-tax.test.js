import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import {
  calculateRedemptionTax,
  RedemptionTaxCalculationError
} from '../../../js/application/use-cases/calculate-redemption-tax.js';

const fixtureUrl = new URL('../../fixtures/tax-rules-synthetic.json', import.meta.url);
const rules = JSON.parse(await readFile(fixtureUrl, 'utf8'));

function request(overrides = {}) {
  return {
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    rules,
    event: {
      eventId: 'event-001',
      lotId: 'lot-001',
      productId: 'CDB',
      appliedAt: '2026-01-01',
      eventDate: '2026-01-20',
      principalRedeemed: 1000,
      grossIncomeRedeemed: 100,
      ruleSetVersion: rules.ruleSetId,
      ...overrides
    }
  };
}

test('TAX-APP-001: use case calculates elapsed days and taxes for CDB', () => {
  const result = calculateRedemptionTax(request());
  assert.equal(result.elapsedDays, 19);
  assert.equal(result.iofRate, rules.financialOperationsIof.ratesByElapsedDay[19]);
  assert.equal(result.incomeTaxProfile, undefined);
  assert.equal(result.taxProfile.incomeTaxProfile, 'REGRESSIVE_FIXED_INCOME');
  assert.equal(result.taxProfile.iofProfile, 'REGRESSIVE_FIXED_INCOME');
  assert.equal(result.principalRedeemed, 1000);
  assert.equal(result.ruleSetVersion, rules.ruleSetId);
});

test('TAX-APP-002: LCA uses its own exempt and zero-IOF profiles', () => {
  const result = calculateRedemptionTax(request({ productId: 'LCA' }));
  assert.equal(result.taxProfile.incomeTaxProfile, 'EXEMPT');
  assert.equal(result.taxProfile.iofProfile, 'ZERO_RATE');
  assert.equal(result.iof, 0);
  assert.equal(result.ir, 0);
});

test('TAX-APP-003: LCI remains blocked by unresolved IOF classification', () => {
  assert.throws(
    () => calculateRedemptionTax(request({ productId: 'LCI' })),
    error => error.code === 'UNRESOLVED_IOF_PROFILE'
  );
});

test('TAX-APP-004: event without rule-set version is rejected', () => {
  const input = request();
  delete input.event.ruleSetVersion;
  assert.throws(
    () => calculateRedemptionTax(input),
    error => error instanceof RedemptionTaxCalculationError &&
      error.code === 'MISSING_RULE_SET_VERSION'
  );
});

test('TAX-APP-005: mismatched rule-set version is rejected', () => {
  assert.throws(
    () => calculateRedemptionTax(request({ ruleSetVersion: 'OTHER_RULESET' })),
    error => error instanceof RedemptionTaxCalculationError &&
      error.code === 'RULE_SET_VERSION_MISMATCH'
  );
});

test('TAX-APP-006: invalid event date is rejected before tax calculation', () => {
  assert.throws(
    () => calculateRedemptionTax(request({ eventDate: '2026-02-30' })),
    RangeError
  );
});

test('TAX-APP-007: event before application is rejected', () => {
  assert.throws(
    () => calculateRedemptionTax(request({
      appliedAt: '2026-01-21',
      eventDate: '2026-01-20'
    })),
    RangeError
  );
});

test('TAX-APP-008: unsupported taxpayer is rejected by profile resolution', () => {
  const input = request();
  input.taxpayerProfile = 'LEGAL_ENTITY_BR';
  assert.throws(
    () => calculateRedemptionTax(input),
    error => error.code === 'UNSUPPORTED_TAXPAYER_PROFILE'
  );
});

test('TAX-APP-009: result contains event identity and is immutable', () => {
  const result = calculateRedemptionTax(request());
  assert.equal(result.eventId, 'event-001');
  assert.equal(result.lotId, 'lot-001');
  assert.equal(Object.isFrozen(result), true);
});

test('TAX-APP-010: date difference is calculated as civil calendar days', () => {
  const result = calculateRedemptionTax(request({
    appliedAt: '2024-02-28',
    eventDate: '2024-03-01'
  }));
  assert.equal(result.elapsedDays, 2);
});
