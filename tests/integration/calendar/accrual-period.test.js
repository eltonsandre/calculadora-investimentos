/**
 * Testes de integração do período de rendimento com calendário financeiro.
 *
 * Contrato esperado:
 * countBusinessDays({ appliedAt, valuationDate, calendar }) -> inteiro
 *
 * calendar.isBusinessDay(isoDate) deve consultar o calendário selecionado.
 * O módulo de domínio será implementado em etapa própria; estes testes
 * especificam a integração entre período e calendário sem acoplar a biblioteca
 * date-holidays, ANBIMA ou B3 ao cálculo do intervalo.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { countBusinessDays } from '../../../js/domain/dates/accrual-period.js';

function createCalendar({ holidays = [], weekendDays = [0, 6] } = {}) {
  const holidaySet = new Set(holidays);

  return {
    id: 'test-calendar',
    isBusinessDay(isoDate) {
      const [year, month, day] = isoDate.split('-').map(Number);
      const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
      return !weekendDays.includes(weekday) && !holidaySet.has(isoDate);
    }
  };
}

const standardCalendar = createCalendar();
const calendarWithHoliday = createCalendar({
  holidays: ['2026-01-13']
});

test('CAL-001: sexta a segunda conta somente a segunda-feira', () => {
  assert.equal(
    countBusinessDays({
      appliedAt: '2026-01-09',
      valuationDate: '2026-01-12',
      calendar: standardCalendar
    }),
    1
  );
});

test('CAL-002: avaliação no domingo não acrescenta dia útil', () => {
  assert.equal(
    countBusinessDays({
      appliedAt: '2026-01-09',
      valuationDate: '2026-01-11',
      calendar: standardCalendar
    }),
    0
  );
});

test('CAL-003: aplicação e avaliação no mesmo dia resultam em zero', () => {
  assert.equal(
    countBusinessDays({
      appliedAt: '2026-01-12',
      valuationDate: '2026-01-12',
      calendar: standardCalendar
    }),
    0
  );
});

test('CAL-004: feriado configurado no calendário não é contado', () => {
  assert.equal(
    countBusinessDays({
      appliedAt: '2026-01-09',
      valuationDate: '2026-01-15',
      calendar: calendarWithHoliday
    }),
    3
  );
});

test('CAL-005: intervalo atravessando a mudança de mês conta o dia útil', () => {
  assert.equal(
    countBusinessDays({
      appliedAt: '2026-01-30',
      valuationDate: '2026-02-02',
      calendar: standardCalendar
    }),
    1
  );
});

test('CAL-006: intervalo em ano bissexto inclui 29 de fevereiro', () => {
  assert.equal(
    countBusinessDays({
      appliedAt: '2024-02-27',
      valuationDate: '2024-03-01',
      calendar: standardCalendar
    }),
    3
  );
});

test('CAL-007: datas invertidas são rejeitadas', () => {
  assert.throws(
    () => countBusinessDays({
      appliedAt: '2026-01-13',
      valuationDate: '2026-01-12',
      calendar: standardCalendar
    }),
    RangeError
  );
});

test('CAL-008: data civil inválida é rejeitada', () => {
  assert.throws(
    () => countBusinessDays({
      appliedAt: '2026-02-30',
      valuationDate: '2026-03-02',
      calendar: standardCalendar
    }),
    RangeError
  );
});

test('CAL-009: calendário ausente é rejeitado', () => {
  assert.throws(
    () => countBusinessDays({
      appliedAt: '2026-01-09',
      valuationDate: '2026-01-12'
    }),
    TypeError
  );
});

test('CAL-010: calendário sem isBusinessDay é rejeitado', () => {
  assert.throws(
    () => countBusinessDays({
      appliedAt: '2026-01-09',
      valuationDate: '2026-01-12',
      calendar: {}
    }),
    TypeError
  );
});
