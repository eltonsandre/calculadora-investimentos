import snapshot from '../data/inss-ceiling.json' with { type: 'json' };

const CACHE_KEY = 'investlab.inss-ceiling.v1';
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
const DATA_URL = new URL('../data/inss-ceiling.json', import.meta.url);
const OFFICIAL_SOURCE =
  'https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal';

function isValid(data) {
  return Number.isFinite(data?.value)
    && data.value > 0
    && Number.isInteger(data.year)
    && typeof data.updatedAt === 'string'
    && typeof data.verifiedAt === 'string'
    && Number.isFinite(Date.parse(data.verifiedAt));
}

function sourceIsFresh(data, now, ttl) {
  const age = now - Date.parse(data.verifiedAt);
  return age >= 0 && age < ttl;
}

export function createInssCeilingLoader({
  storage = globalThis.localStorage,
  fetcher = globalThis.fetch?.bind(globalThis),
  now = Date.now,
  dataUrl = DATA_URL.href,
  fallback = snapshot,
  cacheTtl = CACHE_TTL
} = {}) {
  function readCache() {
    try {
      const raw = storage?.getItem(CACHE_KEY);
      if (!raw) return null;
      const cached = JSON.parse(raw);
      return isValid(cached) && Number.isFinite(cached.checkedAt) ? cached : null;
    } catch {
      return null;
    }
  }

  function writeCache(data) {
    try {
      storage?.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      // Storage may be disabled or full; the current page can still use the data.
    }
  }

  return async function loadInssCeiling() {
    const currentTime = now();
    const cached = readCache();

    if (cached
      && currentTime - cached.checkedAt >= 0
      && currentTime - cached.checkedAt < cacheTtl
      && sourceIsFresh(cached, currentTime, cacheTtl)) {
      return { ...cached, stale: false, sourceStatus: 'current' };
    }

    try {
      if (typeof fetcher !== 'function') throw new Error('Fetch indisponível');
      const response = await fetcher(dataUrl + '?v=' + currentTime, { cache: 'no-store' });
      if (!response.ok) throw new Error('Arquivo de referência indisponível');

      const data = await response.json();
      if (!isValid(data)) throw new Error('Dados oficiais do teto inválidos');

      const fresh = {
        ...data,
        sourceUrl: data.sourceUrl || OFFICIAL_SOURCE,
        checkedAt: currentTime
      };

      if (sourceIsFresh(fresh, currentTime, cacheTtl)) {
        writeCache(fresh);
        return { ...fresh, stale: false, sourceStatus: 'current' };
      }

      return { ...fresh, stale: true, sourceStatus: 'source-outdated' };
    } catch (error) {
      console.warn('Não foi possível atualizar o teto do INSS:', error);
      if (cached) return { ...cached, stale: true, sourceStatus: 'cached-fallback' };
      if (isValid(fallback)) {
        return { ...fallback, stale: true, sourceStatus: 'bundled-fallback' };
      }
      return null;
    }
  };
}

const defaultLoader = createInssCeilingLoader();
export const loadInssCeiling = defaultLoader;
