import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const fixtureUrl = new URL('../fixtures/cdi-synthetic.json', import.meta.url);
const fixture = JSON.parse(await readFile(fixtureUrl, 'utf8'));

function dailyRate(annualRatePercent) {
  return Math.pow(1 + annualRatePercent / 100, 1 / 252) - 1;
}

function dailyFactor(annualRatePercent, cdiPercentage) {
  return 1 + dailyRate(annualRatePercent) * (cdiPercentage / 100);
}

function closeTo(actual, expected, tolerance = 1e-14) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${expected}, received ${actual}`
  );
}

test('CDI-FIXTURE-001: fixture is explicitly synthetic', () => {
  assert.equal(fixture.fixtureType, 'synthetic');
  assert.equal(fixture.seriesId, 'TEST_DI_SYNTHETIC');
  assert.equal(fixture.unit, 'PERCENT_PER_YEAR');
  assert.equal(fixture.dayCountBasis, 252);
});

test('CDI-FIXTURE-002: fixture observations are valid and strictly ordered', () => {
  assert.equal(fixture.observations.length, 3);

  const dates = fixture.observations.map(item => item.referenceDate);
  assert.deepEqual(dates, [...dates].sort());
  assert.equal(new Set(dates).size, dates.length);

  for (const item of fixture.observations) {
    assert.match(item.referenceDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(Number.isFinite(item.annualRatePercent), true);
    assert.equal(item.source, 'InvestLab synthetic test data');
  }
});

test('CDI-MATH-001: zero DI produces daily factor one', () => {
  assert.equal(dailyRate(0), 0);
  assert.equal(dailyFactor(0, 100), 1);
});

test('CDI-MATH-002: 100 percent CDI reference vector', () => {
  closeTo(dailyRate(12), 0.0004498181430394599);
  closeTo(dailyFactor(12, 100), 1.0004498181430395);
});

test('CDI-MATH-003: 90 percent CDI reference vector', () => {
  closeTo(dailyFactor(12, 90), 1.0004048363287354);
});

test('CDI-MATH-004: 110 percent CDI reference vector', () => {
  closeTo(dailyFactor(12, 110), 1.0004947999573435);
});

test('CDI-MATH-005: product of two equal daily factors', () => {
  const factor = dailyFactor(12, 100);
  closeTo(factor * factor, 1.0008998386224408);
});

test('CDI-MATH-006: product of two different daily factors', () => {
  const factor = dailyFactor(12, 100) * dailyFactor(10, 100);
  closeTo(factor, 1.0008282748347188);
});

test('CDI-MATH-007: gross balance is principal times accumulated factor', () => {
  const principal = 10_000;
  const accumulatedFactor = dailyFactor(12, 100);
  closeTo(principal * accumulatedFactor, 10_004.498181430394);
});

test('CDI-DATE-001: [startDate, endDate) includes start and excludes end', () => {
  const startDate = '2026-01-06';
  const endDate = '2026-01-07';

  const selected = fixture.observations.filter(
    item => item.referenceDate >= startDate && item.referenceDate < endDate
  );

  assert.deepEqual(
    selected.map(item => item.referenceDate),
    ['2026-01-06']
  );
});

test('CDI-DATE-002: empty interval selects no observations and has factor one', () => {
  const startDate = '2026-01-06';
  const endDate = '2026-01-06';

  const selected = fixture.observations.filter(
    item => item.referenceDate >= startDate && item.referenceDate < endDate
  );

  assert.equal(selected.length, 0);
  assert.equal(selected.reduce((factor, item) => (
    factor * dailyFactor(item.annualRatePercent, 100)
  ), 1), 1);
});

test('CDI-PARSER-001: documented B3 integer example converts to 23.20 percent', () => {
  const raw = '000002320';
  const normalizedPercent = Number(raw) / 100;

  assert.equal(normalizedPercent, 23.2);
});

test('CDI-PARSER-002: invalid raw rate text is not accepted as a numeric observation', () => {
  const raw = 'not-a-rate';
  assert.equal(Number.isFinite(Number(raw)), false);
});
