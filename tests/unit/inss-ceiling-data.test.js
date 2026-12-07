import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOfficialInssTable } from '../../scripts/update-inss-ceiling.js';
import { createInssCeilingLoader } from '../../js/inss-data.js';

const officialPage = [
  '<html><body>',
  '<p>Publicado em 10/03/2023 10h44 Atualizado em 13/01/2026 13h50</p>',
  '<h2>TABELAS VÁLIDAS A PARTIR DA COMPETÊNCIA JANEIRO DE 2026</h2>',
  '<p>Até R$ 1.621,00 | 7,5%</p>',
  '<p>De R$ 1.621,01 a R$ 2.902,84 | 9%</p>',
  '<p>De R$ 2.902,85 até R$ 4.354,27 | 12%</p>',
  '<p>De R$ 4.354,28 até R$ 8.475,55 | 14%</p>',
  '<p>R$ 1.621,00 até R$ 8.475,55 | 20%</p>',
  '<p>Outras informações:</p>',
  '</body></html>'
].join(' ');

const currentData = {
  value: 8475.55,
  year: 2026,
  updatedAt: '13/01/2026',
  sourceUrl: 'https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal',
  verifiedAt: '2026-12-07T11:00:00.000Z'
};

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
}

test('extrai ano, data de atualização e maior limite da tabela oficial', () => {
  const result = parseOfficialInssTable(officialPage);
  assert.equal(result.value, 8475.55);
  assert.equal(result.year, 2026);
  assert.equal(result.updatedAt, '13/01/2026');
  assert.match(result.sourceUrl, /^https:\/\/www\.gov\.br\//);
});

test('não aceita página sem a seção vigente e data de atualização', () => {
  assert.throws(() => parseOfficialInssTable('<p>Sem tabela</p>'), /ano vigente/);
});

test('não aceita tabela sem valores monetários', () => {
  const html = '<p>Atualizado em 13/01/2026</p><h2>TABELAS VÁLIDAS A PARTIR DA COMPETÊNCIA JANEIRO DE 2026</h2><p>Sem valores</p><p>Outras informações:</p>';
  assert.throws(() => parseOfficialInssTable(html), /valores monetários/);
});

test('consulta arquivo de referência e grava cache por sete dias', async () => {
  const storage = memoryStorage();
  let calls = 0;
  const loader = createInssCeilingLoader({
    storage,
    now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    fetcher: async (url, options) => {
      calls += 1;
      assert.match(url, /inss-ceiling\.json\?v=/);
      assert.equal(options.cache, 'no-store');
      return { ok: true, json: async () => currentData };
    }
  });

  const first = await loader();
  const second = await loader();

  assert.equal(first.value, 8475.55);
  assert.equal(first.stale, false);
  assert.equal(first.sourceStatus, 'current');
  assert.equal(second.stale, false);
  assert.equal(calls, 1);
});

test('busca nova referência quando o cache de sete dias expira', async () => {
  const storage = memoryStorage();
  storage.setItem('investlab.inss-ceiling.v1', JSON.stringify({
    ...currentData,
    checkedAt: Date.parse('2026-11-20T12:00:00.000Z')
  }));
  let calls = 0;
  const loader = createInssCeilingLoader({
    storage,
    now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    fetcher: async () => {
      calls += 1;
      return { ok: true, json: async () => currentData };
    }
  });

  const result = await loader();
  assert.equal(calls, 1);
  assert.equal(result.stale, false);
});

test('mantém último valor válido e sinaliza desatualização se a consulta falhar', async () => {
  const storage = memoryStorage();
  storage.setItem('investlab.inss-ceiling.v1', JSON.stringify({
    ...currentData,
    checkedAt: Date.parse('2026-11-20T12:00:00.000Z')
  }));
  const loader = createInssCeilingLoader({
    storage,
    now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    fetcher: async () => { throw new Error('offline'); }
  });

  const result = await loader();
  assert.equal(result.value, 8475.55);
  assert.equal(result.stale, true);
  assert.equal(result.sourceStatus, 'cached-fallback');
});

test('usa snapshot versionado e sinaliza contingência sem cache local', async () => {
  const loader = createInssCeilingLoader({
    storage: memoryStorage(),
    now: () => Date.parse('2026-12-07T12:00:00.000Z'),
    fetcher: async () => { throw new Error('offline'); },
    fallback: currentData
  });

  const result = await loader();
  assert.equal(result.value, 8475.55);
  assert.equal(result.stale, true);
  assert.equal(result.sourceStatus, 'bundled-fallback');
});
