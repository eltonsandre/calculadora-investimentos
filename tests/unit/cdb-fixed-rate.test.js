import test from 'node:test';
import assert from 'node:assert/strict';

// Contrato mínimo esperado para o módulo de domínio a ser implementado:
// calculateFixedRate({ principal, annualRate, businessDays }) -> number
// O módulo ainda não existe: estes testes são a especificação executável
// e devem ficar vermelhos até a implementação do motor.

import { calculateFixedRate } from '../../js/domain/products/cdb-fixed-rate.js';

const principal = 10_000;
const annualRate = 0.12;

function closeTo(actual, expected, tolerance = 1e-8) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `esperado ${expected}, recebido ${actual}`
  );
}

test('FIX-001: DU zero preserva o principal', () => {
  assert.equal(
    calculateFixedRate({ principal, annualRate, businessDays: 0 }),
    principal
  );
});

test('FIX-002: 126 DU aplica metade do expoente anual efetivo', () => {
  const actual = calculateFixedRate({
    principal,
    annualRate,
    businessDays: 126
  });
  closeTo(actual, 10_583.005244258364);
});

test('FIX-003: 252 DU aplica um ano efetivo', () => {
  assert.equal(
    calculateFixedRate({ principal, annualRate, businessDays: 252 }),
    11_200
  );
});

test('FIX-004: 504 DU aplica dois anos efetivos', () => {
  closeTo(
    calculateFixedRate({ principal, annualRate, businessDays: 504 }),
    12_544
  );
});

test('FIX-005: taxa zero preserva o principal', () => {
  assert.equal(
    calculateFixedRate({ principal, annualRate: 0, businessDays: 252 }),
    principal
  );
});

test('FIX-006: taxa negativa válida é aceita', () => {
  assert.equal(
    calculateFixedRate({ principal, annualRate: -0.1, businessDays: 252 }),
    9_000
  );
});

test('FIX-007: DU zero preserva principal mesmo com taxa negativa', () => {
  assert.equal(
    calculateFixedRate({ principal, annualRate: -0.5, businessDays: 0 }),
    principal
  );
});

test('VAL-001: principal zero resulta em saldo zero', () => {
  assert.equal(
    calculateFixedRate({ principal: 0, annualRate, businessDays: 252 }),
    0
  );
});

test('VAL-002: principal negativo é rejeitado', () => {
  assert.throws(
    () => calculateFixedRate({ principal: -1, annualRate, businessDays: 252 }),
    RangeError
  );
});

for (const invalidRate of [-1, -1.01, Number.NaN, Number.POSITIVE_INFINITY]) {
  test(`VAL-003/004/008: taxa inválida ${String(invalidRate)} é rejeitada`, () => {
    assert.throws(
      () => calculateFixedRate({
        principal,
        annualRate: invalidRate,
        businessDays: 252
      }),
      RangeError
    );
  });
}

test('VAL-005: taxa negativa maior que -100% é aceita', () => {
  assert.equal(
    calculateFixedRate({ principal, annualRate: -0.1, businessDays: 252 }),
    9_000
  );
});

for (const invalidDays of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
  test(`VAL-006/007/008: DU inválido ${String(invalidDays)} é rejeitado`, () => {
    assert.throws(
      () => calculateFixedRate({
        principal,
        annualRate,
        businessDays: invalidDays
      }),
      RangeError
    );
  });
}

test('VAL-008: argumentos ausentes são rejeitados', () => {
  assert.throws(() => calculateFixedRate({}), RangeError);
});

test('VAL-011: resultado não finito é rejeitado', () => {
  assert.throws(
    () => calculateFixedRate({
      principal: Number.MAX_VALUE,
      annualRate: 1,
      businessDays: 252
    }),
    RangeError
  );
});
