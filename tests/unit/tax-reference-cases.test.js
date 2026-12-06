import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const fixtureUrl = new URL('../fixtures/tax-rules-synthetic.json', import.meta.url);
const rules = JSON.parse(await readFile(fixtureUrl, 'utf8'));

function incomeTaxRate(days) {
  const band = rules.incomeTax.rates.find(({ minDays, maxDays }) =>
    days >= minDays && (maxDays === null || days <= maxDays)
  );
  if (!band) throw new RangeError('No income tax band for elapsed days');
  return band.rate;
}

function iofRate(days) {
  if (!Number.isInteger(days) || days < 0) throw new RangeError('Invalid elapsed days');
  return rules.financialOperationsIof.ratesByElapsedDay[days] ?? 0;
}

function calculateReferenceTax({ grossIncome, elapsedDays, incomeTaxProfile, iofProfile }) {
  if (!Number.isFinite(grossIncome)) {
    throw new RangeError('Invalid gross income');
  }
  const iof = iofProfile === 'REGRESSIVE_FIXED_INCOME'
    ? grossIncome * iofRate(elapsedDays)
    : iofProfile === 'ZERO_RATE' || iofProfile === 'NOT_APPLICABLE'
      ? 0
      : (() => { throw new Error('IOF profile requires explicit classification'); })();

  const irBase = Math.max(0, grossIncome - iof);
  const irRate = incomeTaxProfile === 'REGRESSIVE_FIXED_INCOME'
    ? incomeTaxRate(elapsedDays)
    : incomeTaxProfile === 'EXEMPT'
      ? 0
      : (() => { throw new Error('Unknown income tax profile'); })();

  const ir = irBase * irRate;
  return { iof, irBase, irRate, ir, netIncome: grossIncome - iof - ir };
}

function elapsedDays(appliedAt, eventDate) {
  const parse = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new RangeError('Invalid ISO civil date');
    }
    const date = new Date(value + 'T00:00:00.000Z');
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new RangeError('Invalid ISO civil date');
    }
    return date;
  };
  const start = parse(appliedAt);
  const end = parse(eventDate);
  const days = (end - start) / 86_400_000;
  if (days < 0) throw new RangeError('Event before application');
  return days;
}

test('TAX-FIXTURE-001: fixture is explicitly synthetic and scoped to PF resident', () => {
  assert.equal(rules.fixtureType, 'synthetic-rule-fixture');
  assert.equal(rules.taxpayerProfile, 'INDIVIDUAL_RESIDENT_BR');
  assert.equal(rules.currency, 'BRL');
});

test('TAX-IR-001..006: statutory IR band boundaries are correct', () => {
  const cases = [
    [180, 0.225], [181, 0.20], [360, 0.20],
    [361, 0.175], [720, 0.175], [721, 0.15]
  ];
  for (const [days, expected] of cases) assert.equal(incomeTaxRate(days), expected);
});

test('TAX-IR-007: negative elapsed days have no band', () => {
  assert.throws(() => incomeTaxRate(-1), RangeError);
});

test('TAX-IOF-001..006: key IOF days match the statutory table', () => {
  const cases = [[0,0],[1,.96],[15,.50],[29,.03],[30,0],[31,0]];
  for (const [days, expected] of cases) assert.equal(iofRate(days), expected);
});

test('TAX-IOF-007: every table entry is in [0, 1] and table ends at day 30', () => {
  assert.equal(rules.financialOperationsIof.ratesByElapsedDay.length, 31);
  for (const rate of rules.financialOperationsIof.ratesByElapsedDay) {
    assert.equal(Number.isFinite(rate) && rate >= 0 && rate <= 1, true);
  }
  assert.equal(iofRate(30), 0);
});

test('TAX-IOF-008: IOF cannot exceed positive gross income', () => {
  const result = calculateReferenceTax({
    grossIncome: 100,
    elapsedDays: 1,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(result.iof, 96);
  assert.equal(result.iof <= 100, true);
});

test('TAX-CALC-001: IOF is deducted before calculating IR', () => {
  const result = calculateReferenceTax({
    grossIncome: 100,
    elapsedDays: 1,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(result.iof, 96);
  assert.equal(result.irBase, 4);
  assert.equal(result.irRate, 0.225);
  assert.equal(result.ir, 0.9);
  assert.equal(result.netIncome, 3.1);
});

test('TAX-CALC-002: day 15 applies 50 percent IOF before IR', () => {
  const result = calculateReferenceTax({
    grossIncome: 100,
    elapsedDays: 15,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(result.iof, 50);
  assert.equal(result.irBase, 50);
  assert.equal(result.ir, 11.25);
  assert.equal(result.netIncome, 38.75);
});

test('TAX-CALC-003: day 30 has no IOF and IR applies to full income', () => {
  const result = calculateReferenceTax({
    grossIncome: 100,
    elapsedDays: 30,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(result.iof, 0);
  assert.equal(result.irBase, 100);
  assert.equal(result.ir, 22.5);
  assert.equal(result.netIncome, 77.5);
});

test('TAX-CALC-004: exempt income tax does not automatically exempt IOF', () => {
  const result = calculateReferenceTax({
    grossIncome: 100,
    elapsedDays: 1,
    incomeTaxProfile: 'EXEMPT',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(result.iof, 96);
  assert.equal(result.ir, 0);
  assert.equal(result.netIncome, 4);
});

test('TAX-CALC-005: both taxes zero leaves gross income unchanged', () => {
  const result = calculateReferenceTax({
    grossIncome: 100,
    elapsedDays: 1,
    incomeTaxProfile: 'EXEMPT',
    iofProfile: 'ZERO_RATE'
  });
  assert.equal(result.iof, 0);
  assert.equal(result.ir, 0);
  assert.equal(result.netIncome, 100);
});

test('TAX-CALC-006: zero income has no positive tax base', () => {
  const result = calculateReferenceTax({
    grossIncome: 0,
    elapsedDays: 1,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(result.iof, 0);
  assert.equal(result.irBase, 0);
  assert.equal(result.ir, 0);
});

test('TAX-CALC-007: negative income produces no positive IOF or IR', () => {
  const result = calculateReferenceTax({
    grossIncome: -10,
    elapsedDays: 1,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(result.iof, 0);
  assert.equal(result.irBase, 0);
  assert.equal(result.ir, 0);
  assert.equal(result.netIncome, -10);
});

test('TAX-PROFILE-001: CDB and Tesouro use the regressive reference profiles', () => {
  for (const product of ['CDB', 'TESOURO_DIRETO']) {
    assert.equal(rules.productTaxProfiles[product].incomeTax, 'REGRESSIVE_FIXED_INCOME');
    assert.equal(rules.productTaxProfiles[product].iof, 'REGRESSIVE_FIXED_INCOME');
  }
});

test('TAX-PROFILE-002: LCI and LCA are IR-exempt for the scoped PF profile', () => {
  for (const product of ['LCI', 'LCA']) {
    assert.equal(rules.productTaxProfiles[product].incomeTax, 'EXEMPT_INDIVIDUAL_RESIDENT_BR');
  }
});

test('TAX-PROFILE-003: LCA IOF profile is explicitly zero-rated', () => {
  assert.equal(
    rules.productTaxProfiles.LCA.iof,
    'ZERO_RATE_ART_32_PARAGRAPH_2_ITEM_V'
  );
});

test('TAX-PROFILE-004: LCI IOF is not silently classified', () => {
  assert.equal(
    rules.productTaxProfiles.LCI.iof,
    'CONTRACT_AND_LEGAL_CLASSIFICATION_REQUIRED'
  );
});

test('TAX-PROFILE-005: savings is exempt and has its own IOF profile', () => {
  assert.equal(rules.productTaxProfiles.POUPANCA.incomeTax, 'EXEMPT_INDIVIDUAL_RESIDENT_BR');
  assert.equal(rules.productTaxProfiles.POUPANCA.iof, 'NOT_APPLICABLE_TO_STANDARD_SAVINGS_DEPOSIT');
});

test('TAX-DATE-001: elapsed days use civil calendar days across leap day', () => {
  assert.equal(elapsedDays('2024-02-28', '2024-03-01'), 2);
});

test('TAX-DATE-002: same application and event date is day zero', () => {
  assert.equal(elapsedDays('2026-01-01', '2026-01-01'), 0);
});

test('TAX-DATE-003: event before application is rejected', () => {
  assert.throws(() => elapsedDays('2026-01-02', '2026-01-01'), RangeError);
});

test('TAX-DATE-004: impossible civil date is rejected', () => {
  assert.throws(() => elapsedDays('2026-02-30', '2026-03-01'), RangeError);
});

test('TAX-LOT-001: two lots use independent elapsed terms and IR rates', () => {
  const shortLot = calculateReferenceTax({
    grossIncome: 100, elapsedDays: 181,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  const longLot = calculateReferenceTax({
    grossIncome: 100, elapsedDays: 721,
    incomeTaxProfile: 'REGRESSIVE_FIXED_INCOME',
    iofProfile: 'REGRESSIVE_FIXED_INCOME'
  });
  assert.equal(shortLot.irRate, 0.20);
  assert.equal(longLot.irRate, 0.15);
  assert.equal(shortLot.ir, 20);
  assert.equal(longLot.ir, 15);
});

test('TAX-INPUT-001: unknown LCI IOF classification fails closed', () => {
  assert.throws(() => calculateReferenceTax({
    grossIncome: 100,
    elapsedDays: 1,
    incomeTaxProfile: 'EXEMPT',
    iofProfile: 'CONTRACT_AND_LEGAL_CLASSIFICATION_REQUIRED'
  }), /requires explicit classification/);
});
