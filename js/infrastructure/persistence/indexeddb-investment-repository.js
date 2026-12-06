/**
 * Browser persistence adapter backed by IndexedDB.
 *
 * Portfolio creation and contribution/redemption operations are atomic.
 * Events are immutable; lot records are current balance snapshots.
 */
export class IndexedDbInvestmentRepositoryError extends Error {
  constructor(code, message, cause) {
    super(message, cause ? { cause } : undefined);
    this.name = 'IndexedDbInvestmentRepositoryError';
    this.code = code;
  }
}

export function createIndexedDbInvestmentRepository({
  indexedDB = globalThis.indexedDB,
  databaseName = 'investlab',
  databaseVersion = 1
} = {}) {
  if (!indexedDB || typeof indexedDB.open !== 'function') {
    throw new IndexedDbInvestmentRepositoryError('INDEXEDDB_UNAVAILABLE', 'IndexedDB is not available');
  }
  if (typeof databaseName !== 'string' || !databaseName.trim()) {
    throw new IndexedDbInvestmentRepositoryError('INVALID_DATABASE_NAME', 'databaseName is required');
  }
  if (!Number.isSafeInteger(databaseVersion) || databaseVersion < 1) {
    throw new IndexedDbInvestmentRepositoryError('INVALID_DATABASE_VERSION', 'databaseVersion must be positive');
  }

  let databasePromise;
  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, databaseVersion);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('portfolios')) db.createObjectStore('portfolios', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('lots')) {
            const lots = db.createObjectStore('lots', { keyPath: ['portfolioId', 'id'] });
            lots.createIndex('byPortfolio', 'portfolioId', { unique: false });
          }
          if (!db.objectStoreNames.contains('events')) {
            const events = db.createObjectStore('events', { keyPath: ['portfolioId', 'eventId'] });
            events.createIndex('byPortfolio', 'portfolioId', { unique: false });
            events.createIndex('byPortfolioAndDate', ['portfolioId', 'eventDate'], { unique: false });
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => db.close();
          resolve(db);
        };
        request.onerror = () => {
          databasePromise = undefined;
          reject(new IndexedDbInvestmentRepositoryError('DATABASE_OPEN_FAILED', 'Could not open InvestLab database', request.error));
        };
        request.onblocked = () => {
          databasePromise = undefined;
          reject(new IndexedDbInvestmentRepositoryError('DATABASE_BLOCKED', 'Database upgrade blocked by another tab'));
        };
      });
    }
    return databasePromise;
  }

  async function createPortfolio({ portfolio, lots = [] } = {}) {
    if (!portfolio || typeof portfolio !== 'object') throw new IndexedDbInvestmentRepositoryError('INVALID_PORTFOLIO', 'portfolio is required');
    assertPortfolioId(portfolio.id);
    if (!Array.isArray(lots)) throw new IndexedDbInvestmentRepositoryError('INVALID_LOTS', 'lots must be an array');
    assertUnique(lots, lot => lot?.id, 'DUPLICATE_LOT_ID');
    for (const lot of lots) {
      if (!lot || typeof lot.id !== 'string' || !lot.id.trim()) throw new IndexedDbInvestmentRepositoryError('INVALID_LOT', 'Every lot must have an id');
    }
    const db = await openDatabase();
    const tx = db.transaction(['portfolios', 'lots'], 'readwrite');
    const done = transactionToPromise(tx);
    tx.objectStore('portfolios').add(portfolio);
    for (const lot of lots) tx.objectStore('lots').add({ ...lot, portfolioId: portfolio.id });
    try { await done; } catch (error) {
      throw new IndexedDbInvestmentRepositoryError('PORTFOLIO_CREATE_FAILED', 'Portfolio could not be created atomically', error);
    }
    return Object.freeze({ portfolioId: portfolio.id, lotCount: lots.length });
  }

  async function listPortfolios() {
    const db = await openDatabase();
    const tx = db.transaction('portfolios', 'readonly');
    const done = transactionToPromise(tx);
    const request = tx.objectStore('portfolios').getAll();
    const [items] = await Promise.all([requestToPromise(request), done]);
    return Object.freeze(items.map(item => Object.freeze({ ...item })).sort((a, b) =>
      String(a.name).localeCompare(String(b.name), 'pt-BR')
    ));
  }

  async function getPortfolio(portfolioId) {
    assertPortfolioId(portfolioId);
    const db = await openDatabase();
    const tx = db.transaction('portfolios', 'readonly');
    const done = transactionToPromise(tx);
    const request = tx.objectStore('portfolios').get(portfolioId);
    const [portfolio] = await Promise.all([requestToPromise(request), done]);
    if (!portfolio) return null;
    const { id, ...value } = portfolio;
    return Object.freeze(value);
  }

  async function getPortfolioLots(portfolioId) {
    assertPortfolioId(portfolioId);
    const db = await openDatabase();
    const tx = db.transaction('lots', 'readonly');
    const done = transactionToPromise(tx);
    const request = tx.objectStore('lots').index('byPortfolio').getAll(portfolioId);
    const [lots] = await Promise.all([requestToPromise(request), done]);
    return Object.freeze(lots.map(({ portfolioId: ignored, ...lot }) => Object.freeze(lot)));
  }

  async function listRedemptionEvents(portfolioId) {
    return listEvents(portfolioId, event => event.eventType === 'REDEMPTION');
  }

  async function listEvents(portfolioId, predicate = () => true) {
    assertPortfolioId(portfolioId);
    const db = await openDatabase();
    const tx = db.transaction('events', 'readonly');
    const done = transactionToPromise(tx);
    const request = tx.objectStore('events').index('byPortfolio').getAll(portfolioId);
    const [events] = await Promise.all([requestToPromise(request), done]);
    return Object.freeze(events.filter(predicate).sort((a, b) =>
      String(a.eventDate).localeCompare(String(b.eventDate)) || a.eventId.localeCompare(b.eventId)
    ).map(({ portfolioId: ignored, ...event }) => Object.freeze(event)));
  }

  async function commitRedemption({ portfolioId, events, updatedLots } = {}) {
    assertPortfolioId(portfolioId);
    assertNonEmptyArray(events, 'events');
    assertNonEmptyArray(updatedLots, 'updatedLots');
    assertUnique(events, event => event?.eventId, 'DUPLICATE_EVENT_ID');
    assertUnique(updatedLots, lot => lot?.id, 'DUPLICATE_LOT_ID');
    validateEventLotReferences(events, updatedLots);
    return commitEventsAndLots({ portfolioId, events, updatedLots, operation: 'REDEMPTION' });
  }

  async function commitEventsAndLots({ portfolioId, events, updatedLots, operation }) {
    const db = await openDatabase();
    const tx = db.transaction(['portfolios', 'events', 'lots'], 'readwrite');
    const done = transactionToPromise(tx);
    let portfolioMissing = false;
    const portfolioRequest = tx.objectStore('portfolios').get(portfolioId);
    portfolioRequest.onsuccess = () => {
      if (!portfolioRequest.result) {
        portfolioMissing = true;
        tx.abort();
        return;
      }
      const eventStore = tx.objectStore('events');
      const lotStore = tx.objectStore('lots');
      for (const event of events) eventStore.add({ ...event, portfolioId });
      for (const lot of updatedLots) lotStore.put({ ...lot, portfolioId });
    };
    try {
      await done;
      return Object.freeze({ portfolioId, operation, insertedEventCount: events.length, updatedLotCount: updatedLots.length });
    } catch (error) {
      try { tx.abort(); } catch {}
      if (portfolioMissing) throw new IndexedDbInvestmentRepositoryError('PORTFOLIO_NOT_FOUND', 'Portfolio does not exist');
      throw new IndexedDbInvestmentRepositoryError(operation + '_COMMIT_FAILED', 'Events and lots could not be committed atomically', error);
    }
  }

  async function savePortfolio({ id, ...portfolio } = {}) {
    assertPortfolioId(id);
    const db = await openDatabase();
    const tx = db.transaction('portfolios', 'readwrite');
    const done = transactionToPromise(tx);
    tx.objectStore('portfolios').put({ ...portfolio, id });
    await done;
    return Object.freeze({ id });
  }

  async function close() {
    if (!databasePromise) return;
    const db = await databasePromise;
    db.close();
    databasePromise = undefined;
  }

  return Object.freeze({
    createPortfolio, listPortfolios, getPortfolio, getPortfolioLots,
    listRedemptionEvents, listEvents, commitRedemption, savePortfolio, close
  });
}

function validateEventLotReferences(events, lots) {
  const ids = new Set(lots.map(lot => lot.id));
  for (const event of events) {
    if (!event || typeof event.eventId !== 'string' || !event.eventId.trim() ||
        typeof event.lotId !== 'string' || !event.lotId.trim() || !ids.has(event.lotId)) {
      throw new IndexedDbInvestmentRepositoryError('EVENT_LOT_NOT_UPDATED', 'Every event must reference a lot included in the atomic update');
    }
  }
}
function assertPortfolioId(value) {
  if (typeof value !== 'string' || !value.trim()) throw new IndexedDbInvestmentRepositoryError('INVALID_PORTFOLIO_ID', 'portfolioId is required');
}
function assertNonEmptyArray(value, name) {
  if (!Array.isArray(value) || !value.length) throw new IndexedDbInvestmentRepositoryError('INVALID_' + name.toUpperCase(), name + ' must be non-empty');
}
function assertUnique(items, selector, code) {
  const values = new Set();
  for (const item of items) {
    const value = item && selector(item);
    if (typeof value !== 'string' || !value.trim() || values.has(value)) throw new IndexedDbInvestmentRepositoryError(code, 'Identifiers must be non-empty and unique');
    values.add(value);
  }
}
function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function transactionToPromise(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
  });
}
