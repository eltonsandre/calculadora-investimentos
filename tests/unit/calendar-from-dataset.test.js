import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { createCalendarFromDataset } from '../../../js/infrastructure/calendars/calendar-from-dataset.js';

const datasetUrl = new URL(
  '../../../js/infrastructure/calendars/data/anbima-national-holidays-br-2026.json',
  import.meta.url
);
const dataset = JSON.parse(await readFile(datasetUrl, 'utf8'));
const calendar = createCalendarFromDataset(dataset);

test('ANBIMA-001: identifica feriado nacional publicado pela ANBIMA', () => {
  assert.equal(calendar.isBusinessDay('2026-01-01'), false);
});

test('ANBIMA-002: identifica dia útil sem feriado', () => {
  assert.equal(calendar.isBusinessDay('2026-01-05'), true);
});

test('ANBIMA-003: finais de semana não são dias úteis', () => {
  assert.equal(calendar.isBusinessDay('2026-01-03'), false);
  assert.equal(calendar.isBusinessDay('2026-01-04'), false);
});

test('ANBIMA-004: a cobertura não é extrapolada para outro ano', () => {
  assert.throws(() => calendar.isBusinessDay('2027-01-04'), RangeError);
});

test('ANBIMA-005: data civil inválida é rejeitada', () => {
  assert.throws(() => calendar.isBusinessDay('2026-02-30'), RangeError);
});

test('ANBIMA-006: calendário mantém identificador da fonte/dataset', () => {
  assert.equal(calendar.id, 'ANBIMA_NATIONAL_HOLIDAYS_BR_2026');
});

test('ANBIMA-007: data excluída do escopo da fonte não é presumida como dia útil', () => {
  assert.throws(() => calendar.isBusinessDay('2026-12-31'), RangeError);
});
