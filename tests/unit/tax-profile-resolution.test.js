import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import {
  resolveProductTaxProfile,
  TaxProfileResolutionError
} from '../../js/domain/taxation/resolve-product-tax-profile.js';

const fixtureUrl = new URL('../fixtures/tax-rules-synthetic.json', import.meta.url);
const rules = JSON.parse(await readFile(fixtureUrl, 'utf8'));

function resolve(productId, overrides = {}) {
  return resolveProductTaxProfile({
    productId,
    taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
    rules,
    ...overrides
  });
}

test('TAX-RESOLVER-001: CDB resolves to regressive IR and IOF', () => {
  assert.deepEqual(
    {
      incomeTaxProfile: resolve('CDB').incomeTaxProfile,
      iofProfile: resolve('CDB').iofProfile
    },
    {
      incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
      iofProfile: 'REGRESSIVE_FIXED_INCOME'
    }
  );
});

test('TAX-RESOLVER-002: Tesouro Direto resolves to regressive IR and IOF', () => {
  const result = resolve('tesouro_direto');
  assert.equal(result.incomeTaxProfile, 'REGRESSIVE_FIXED_INCOME');
  assert.equal(result.iofProfile, 'REGRESSIVE_FIXED_INCOME');
});

test('TAX-RESOLVER-003: LCA resolves to exempt IR and zero-rate IOF', () => {
  const result = resolve('LCA');
  assert.equal(result.incomeTaxProfile, 'EXEMPT');
  assert.equal(result.iofProfile, 'ZERO_RATE');
});

test('TAX-RESOLVER-004: standard savings resolves to exempt IR and non-applicable IOF', () => {
  const result = resolve('POUPANCA');
  assert.equal(result.incomeTaxProfile, 'EXEMPT');
  assert.equal(result.iofProfile, 'NOT_APPLICABLE');
});

test('TAX-RESOLVER-005: LCI unresolved IOF classification fails closed', () => {
  assert.throws(
    () => resolve('LCI'),
    error => error instanceof TaxProfileResolutionError &&
      error.code === 'UNRESOLVED_IOF_PROFILE'
  );
});

test('TAX-RESOLVER-006: unknown product is rejected', () => {
  assert.throws(
    () => resolve('CRI'),
    error => error instanceof TaxProfileResolutionError &&
      error.code === 'UNKNOWN_PRODUCT'
  );
});

test('TAX-RESOLVER-007: unsupported taxpayer profile is rejected', () => {
  assert.throws(
    () => resolve('CDB', { taxpayerProfile: 'LEGAL_ENTITY_BR' }),
    error => error instanceof TaxProfileResolutionError &&
      error.code === 'UNSUPPORTED_TAXPAYER_PROFILE'
  );
});

test('TAX-RESOLVER-008: mismatched or unversioned rules are rejected', () => {
  assert.throws(
    () => resolveProductTaxProfile({
      productId: 'CDB',
      taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
      rules: { ...rules, ruleSetId: undefined }
    }),
    error => error instanceof TaxProfileResolutionError &&
      error.code === 'INVALID_RULE_SET'
  );
});

test('TAX-RESOLVER-009: missing product IOF classification is rejected', () => {
  const incompleteRules = {
    ...rules,
    productTaxProfiles: {
      ...rules.productTaxProfiles,
      CDB: { incomeTax: 'REGRESSIVE_FIXED_INCOME' }
    }
  };
  assert.throws(
    () => resolveProductTaxProfile({
      productId: 'CDB',
      taxpayerProfile: 'INDIVIDUAL_RESIDENT_BR',
      rules: incompleteRules
    }),
    error => error instanceof TaxProfileResolutionError &&
      error.code === 'UNRESOLVED_IOF_PROFILE'
  );
});

test('TAX-RESOLVER-010: result carries rule-set identity and is immutable', () => {
  const result = resolve('LCA');
  assert.equal(result.ruleSetId, rules.ruleSetId);
  assert.equal(result.referenceDate, rules.referenceDate);
  assert.equal(Object.isFrozen(result), true);
});

test('TAX-RESOLVER-011: resolved profiles can be passed directly to event tax calculation', async () => {
  const { calculateEventTax } = await import('../../js/domain/taxation/calculate-event-tax.js');
  const profile = resolve('LCA');
  const result = calculateEventTax({
    principalRedeemed: 1000,
    grossIncomeRedeemed: 100,
    elapsedDays: 10,
    incomeTaxProfile: profile.incomeTaxProfile,
    iofProfile: profile.iofProfile,
    rules
  });
  assert.equal(result.iof, 0);
  assert.equal(result.ir, 0);
  assert.equal(result.netRedemptionAmount, 1100);
});
