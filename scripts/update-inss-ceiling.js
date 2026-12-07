import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const OFFICIAL_INSS_TABLE_URL =
  'https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal';

function toPlainText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ');
}

function parseBrazilianCurrency(value) {
  return Number(value.replace(/\./g, '').replace(',', '.'));
}

export function parseOfficialInssTable(html) {
  const text = toPlainText(html);
  const sectionMarker = /TABELAS VÁLIDAS A PARTIR DA COMPETÊNCIA JANEIRO DE (20\d{2})/i;
  const sectionMatch = sectionMarker.exec(text);
  const updatedMatch = text.match(/Atualizado em (\d{2}\/\d{2}\/\d{4})/i);

  if (!sectionMatch || !updatedMatch) {
    throw new Error('Não foi possível identificar o ano vigente e a data de atualização da tabela oficial do INSS.');
  }

  const sectionStart = sectionMatch.index + sectionMatch[0].length;
  const followingText = text.slice(sectionStart);
  const sectionEnd = followingText.search(/Outras informações:/i);
  const tableText = sectionEnd >= 0 ? followingText.slice(0, sectionEnd) : followingText;
  const amounts = [...tableText.matchAll(/R\$\s*([\d.]+,\d{2})/g)]
    .map(match => parseBrazilianCurrency(match[1]))
    .filter(value => Number.isFinite(value) && value >= 1000);

  if (amounts.length === 0) {
    throw new Error('Não foi possível extrair valores monetários da tabela oficial do INSS.');
  }

  return {
    value: Math.max(...amounts),
    year: Number(sectionMatch[1]),
    updatedAt: updatedMatch[1],
    sourceUrl: OFFICIAL_INSS_TABLE_URL,
    verifiedAt: new Date().toISOString()
  };
}

export async function updateInssCeiling({ fetcher = fetch, filePath = new URL('../data/inss-ceiling.json', import.meta.url) } = {}) {
  const response = await fetcher(OFFICIAL_INSS_TABLE_URL, {
    headers: { 'user-agent': 'InvestLab-INSS-ceiling-updater/1.0' }
  });
  if (!response.ok) throw new Error('INSS source returned HTTP ' + response.status);

  const html = await response.text();
  const next = parseOfficialInssTable(html);
  let previous = {};
  try {
    previous = JSON.parse(await readFile(filePath, 'utf8'));
  } catch {}

  const changed = previous.value !== next.value
    || previous.year !== next.year
    || previous.updatedAt !== next.updatedAt;

  // Refresh verifiedAt even when the ceiling is unchanged. The weekly workflow
  // commits this timestamp so clients can distinguish a checked source from an old snapshot.
  await writeFile(filePath, JSON.stringify(next, null, 2) + '\n');
  console.log(
    changed ? 'Teto do INSS alterado:' : 'Teto do INSS confirmado sem alteração:',
    next.year,
    next.value,
    'verificado em',
    next.verifiedAt
  );
  return { changed, data: next };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  updateInssCeiling().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
