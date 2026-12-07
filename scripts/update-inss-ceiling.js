import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const OFFICIAL_INSS_TABLE_URL =
  'https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal';

function toPlainText(html) {
  return html
    .replace(/<script[\\s\\S]*?<\\/script>/gi, ' ')
    .replace(/<style[\\s\\S]*?<\\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\\s+/g, ' ');
}

function parseBrazilianCurrency(value) {
  return Number(value.replace(/\\./g, '').replace(',', '.'));
}

export function parseOfficialInssTable(html) {
  const text = toPlainText(html);
  const sectionMarker = /TABELAS VÁLIDAS A PARTIR DA COMPETÊNCIA JANEIRO DE (20\\d{2})/i;
  const sectionMatch = sectionMarker.exec(text);
  const updatedMatch = text.match(/Atualizado em (\\d{2}\\/\\d{2}\\/\\d{4})/i);

  if (!sectionMatch || !updatedMatch) {
    throw new Error('Não foi possível identificar o ano vigente e a data de atualização da tabela oficial do INSS.');
  }

  const sectionStart = sectionMatch.index + sectionMatch[0].length;
  const followingText = text.slice(sectionStart);
  const sectionEnd = followingText.search(/Outras informações:/i);
  const tableText = sectionEnd >= 0 ? followingText.slice(0, sectionEnd) : followingText;
  const amounts = [...tableText.matchAll(/R\\$\\s*([\\d.]+,\\d{2})/g)]
    .map(match => parseBrazilianCurrency(match[1]))
    .filter(value => Number.isFinite(value) && value >= 1000);

  if (amounts.length === 0) {
    throw new Error('Não foi possível extrair valores monetários da tabela oficial do INSS.');
  }

  const value = Math.max(...amounts);
  if (value < 1000) {
    throw new Error('O teto identificado é inválido; arquivo anterior será preservado.');
  }

  return {
    value,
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

  if (previous.value === next.value && previous.year === next.year && previous.updatedAt === next.updatedAt) {
    console.log('Teto do INSS sem alteração:', next.year, next.value);
    return { changed: false, data: previous };
  }

  await writeFile(filePath, JSON.stringify(next, null, 2) + '\\n');
  console.log('Teto do INSS atualizado:', next);
  return { changed: true, data: next };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  updateInssCeiling().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
