/**
 * Browser persistence adapter backed by IndexedDB.
 *
 * Redemptions and updated lot snapshots are committed in one read-write
 * transaction. The compound event key (portfolioId, eventId) makes event
 * insertion idempotency-safe: a duplicate aborts the transaction before any
 * lot update can commit.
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
    throw new IndexedDbInvestmentRepositoryError(
      'INDEXEDDB_UNAVAILABLE',
      'IndexedDB is not available in this environment'
    );
  }
  if (typeof databaseName !== 'string' || databaseName.trim() === '') {
    throw new IndexedDbInvestmentRepositoryError('INVALID_DATABASE_NAME', 'databaseName is required');
  }
  if (!Number.isSafeInteger(databaseVersion) || databaseVersion < 1) {
    throw new IndexedDbInvestmentRepositoryError(
      'INVALID_DATABASE_VERSION',
      'databaseVersion must be a positive safe integer'
    );
  }

  let databasePromise;

  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, databaseVersion);

        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('portfolios')) {
            db.createObjectStore('portfolios', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('lots')) {
            const lots = db.createObjectStore('lots', { keyPath: ['portfolioId', 'id'] });
            lots.createIndex('byPortfolio', 'portfolioId', { unique: false });
          }
          if (!db.objectStoreNames.contains('events')) {
            const events = db.createObjectStore('events', {
              keyPath: ['portfolioId', 'eventId']
            });
            events.createIndex('byPortfolio', 'portfolioId', { unique: false });
            events.createIndex('byPortfolioAndDate', ['portfolioId', 'eventDate'], {
              unique: false
            });
          }
        };

        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => db.close();
          resolve(db);
        };
        request.onerror = () => {
          databasePromise = undefined;
          reject(new IndexedDbInvestmentRepositoryError(
            'DATABASE_OPEN_FAILED',
            'Could not open the InvestLab IndexedDB database',
            request.error
          ));
        };
        request.onblocked = () => {
          databasePromise = undefined;
          reject(new IndexedDbInvestmentRepositoryError(
            'DATABASE_BLOCKED',
            'The InvestLab database upgrade is blocked by another open tab'
          ));
        };
      });
    }
    return databasePromise;
  }

  async function commitRedemption({ portfolioId, events, updatedLots } = {}) {
    assertPortfolioId(portfolioId);
    assertNonEmptyArray(events, 'events');
    assertNonEmptyArray(updatedLots, 'updatedLots');
    assertUnique(events, event => event.eventId, 'DUPLICATE_EVENT_ID');
    assertUnique(updatedLots, lot => lot.id, 'DUPLICATE_LOT_ID');

    for (const event of events) {
      if (!event || typeof event !== 'object' ||
          typeof event.eventId !== 'string' || event.eventId.trim() === '' ||
          typeof event.lotId !== 'string' || event.lotId.trim() === '') {
        throw new IndexedDbInvestmentRepositoryError(
          'INVALID_EVENT',
          'Every event must have non-empty eventId and lotId'
        );
      }
    }
    for (const lot of updatedLots) {
      if (!lot || typeof lot !== 'object' ||
          typeof lot.id !== 'string' || lot.id.trim() === '') {
        throw new IndexedDbInvestmentRepositoryError('INVALID_LOT', 'Every updated lot must have an id');
      }
    }

    const updatedLotIds = new Set(updatedLots.map(lot => lot.id));
    for (const event of events) {
      if (!updatedLotIds.has(event.lotId)) {
        throw new IndexedDbInvestmentRepositoryError(
          'EVENT_LOT_NOT_UPDATED',
          'Every redemption event must reference a lot included in the atomic update'
        );
      }
    }

    const db = await openDatabase();
    const transaction = db.transaction(['portfolios', 'events', 'lots'], 'readwrite');
    const done = transactionToPromise(transaction);
    let portfolioMissing = false;

    try {
      const portfolioRequest = transaction.objectStore('portfolios').get(portfolioId);
      portfolioRequest.onsuccess = () => {
        if (!portfolioRequest.result) {
          portfolioMissing = true;
          transaction.abort();
          return;
        }

        const eventStore = transaction.objectStore('events');
        const lotStore = transaction.objectStore('lots');
        for (const event of events) {
          eventStore.add({ ...event, portfolioId });
        }
        for (const lot of updatedLots) {
          lotStore.put({ ...lot, portfolioId });
        }
      };

      await done;
      return Object.freeze({
        portfolioId,
        insertedEventCount: events.length,
        updatedLotCount: updatedLots.length
      });
    } catch (error) {
      try {
        transaction.abort();
      } catch {
        // The transaction may already have been aborted by IndexedDB.
      }
      if (portfolioMissing) {
        throw new IndexedDbInvestmentRepositoryError(
          'PORTFOLIO_NOT_FOUND',
          'The target portfolio does not exist'
        );
      }
      if (error instanceof IndexedDbInvestmentRepositoryError) throw error;
      throw new IndexedDbInvestmentRepositoryError(
        'REDEMPTION_COMMIT_FAILED',
        'The redemption events and lot updates could not be committed atomically',
        error
      );
    }
  }

  async function getPortfolioLots(portfolioId) {
    assertPortfolioId(portfolioId);
    const db = await openDatabase();
    const transaction = db.transaction('lots', 'readonly');
    const done = transactionToPromise(transaction);
    const request = transaction.objectStore('lots').index('byPortfolio').getAll(portfolioId);
    const [lots] = await Promise.all([requestToPromise(request), done]);
    return Object.freeze(lots.map(({ portfolioId: ignored, ...lot }) => Object.freeze(lot)));
  }

  async function listRedemptionEvents(portfolioId) {
    assertPortfolioId(portfolioId);
    const db = await openDatabase();
    const transaction = db.transaction('events', 'readonly');
    const done = transactionToPromise(transaction);
    const request = transaction.objectStore('events').index('byPortfolio').getAll(portfolioId);
    const [events] = await Promise.all([requestToPromise(request), done]);
    events.sort((a, b) =>
      a.eventDate.localeCompare(b.eventDate) || a.eventId.localeCompare(b.eventId)
    );
    return Object.freeze(events.map(({ portfolioId: ignored, ...event }) => Object.freeze(event)));
  }

  async function getPortfolio(portfolioId) {
    assertPortfolioId(portfolioId);
    const db = await openDatabase();
    const transaction = db.transaction('portfolios', 'readonly');
    const done = transactionToPromise(transaction);
    const request = transaction.objectStore('portfolios').get(portfolioId);
    const [portfolio] = await Promise.all([requestToPromise(request), done]);
    if (!portfolio) return null;
    const { id: ignored, ...value } = portfolio;
    return Object.freeze(value);
  }

  async function createPortfolio({ portfolio, lots } = {}) {
    if (!portfolio || typeof portfolio !== 'object') {
      throw new IndexedDbInvestmentRepositoryError('INVALID_PORTFOLIO', 'portfolio is required');
    }
    assertPortfolioId(portfolio.id);
    if (!Array.isArray(lots)) {
      throw new IndexedDbInvestmentRepositoryError('INVALID_LOTS', 'lots must be an array');
    }
    assertUnique(lots, lot => lot?.id, 'DUPLICATE_LOT_ID');
    for (const lot of lots) {
      if (!lot || typeof lot !== 'object' || typeof lot.id !== 'string' || lot.id.trim() === '') {
        throw new IndexedDbInvestmentRepositoryError('INVALID_LOT', 'Every initial lot must have an id');
      }
    }

    const db = await openDatabase();
    const transaction = db.transaction(['portfolios', 'lots'], 'readwrite');
    const done = transactionToPromise(transaction);
    const portfolioStore = transaction.objectStore('portfolios');
    const lotStore = transaction.objectStore('lots');
    portfolioStore.add(portfolio);
    for (const lot of lots) {
      lotStore.add({ ...lot, portfolioId: portfolio.id });
    }
    try {
      await done;
    } catch (error) {
      throw new IndexedDbInvestmentRepositoryError(
        'PORTFOLIO_CREATE_FAILED',
        'The portfolio and its initial lots could not be created atomically',
        error
      );
    }
    return Object.freeze({ portfolioId: portfolio.id, lotCount: lots.length });
  }

  async function savePortfolio({ id, ...portfolio } = {}) {
    assertPortfolioId(id);
    const db = await openDatabase();
    const transaction = db.transaction('portfolios', 'readwrite');
    const done = transactionToPromise(transaction);
    transaction.objectStore('portfolios').put({ ...portfolio, id });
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
    createPortfolio,
    savePortfolio,
    getPortfolio,
    getPortfolioLots,
    listRedemptionEvents,
    commitRedemption,
    close
  });
}

function assertPortfolioId(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new IndexedDbInvestmentRepositoryError('INVALID_PORTFOLIO_ID', 'portfolioId is required');
  }
}

function assertNonEmptyArray(value, name) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new IndexedDbInvestmentRepositoryError('INVALID_' + name.toUpperCase(), name + ' must be a non-empty array');
  }
}

function assertUnique(items, selector, code) {
  const values = new Set();
  for (const item of items) {
    const value = item && selector(item);
    if (typeof value !== 'string' || value.trim() === '' || values.has(value)) {
      throw new IndexedDbInvestmentRepositoryError(code, 'Identifiers must be non-empty and unique');
    }
    values.add(value);
  }
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionToPromise(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
  });
}
