/**
 * Minimal deterministic IndexedDB test double for the repository adapter.
 * It implements only the IndexedDB surface exercised by the tests.
 */
export function createFakeIndexedDB() {
  const databases = new Map();

  return {
    open(name, version = 1) {
      const request = {};
      queueMicrotask(() => {
        let database = databases.get(name);
        const isNew = !database;
        if (isNew) {
          database = new FakeDatabase(name, version);
          databases.set(name, database);
        }
        request.result = database;
        if (isNew || version > database.version) {
          database.version = version;
          request.onupgradeneeded?.({ target: request });
        }
        request.onsuccess?.({ target: request });
      });
      return request;
    }
  };
}

class FakeDatabase {
  constructor(name, version) {
    this.name = name;
    this.version = version;
    this.stores = new Map();
    this.objectStoreNames = {
      contains: name => this.stores.has(name)
    };
  }

  createObjectStore(name, { keyPath }) {
    if (this.stores.has(name)) throw new Error('Object store already exists');
    const store = { keyPath, records: new Map(), indexes: new Map() };
    this.stores.set(name, store);
    return new FakeObjectStoreDefinition(store);
  }

  transaction(names, mode) {
    return new FakeTransaction(this, Array.isArray(names) ? names : [names], mode);
  }

  close() {}
}

class FakeObjectStoreDefinition {
  constructor(store) {
    this.store = store;
  }

  createIndex(name, keyPath, options = {}) {
    this.store.indexes.set(name, { keyPath, unique: Boolean(options.unique) });
  }
}

class FakeTransaction {
  constructor(database, names, mode) {
    this.database = database;
    this.names = names;
    this.mode = mode;
    this.active = true;
    this.pending = 0;
    this.completionQueued = false;
    this.error = null;
    this.snapshot = new Map();
    if (mode === 'readwrite') {
      for (const name of names) {
        const store = database.stores.get(name);
        this.snapshot.set(name, new Map(
          [...store.records].map(([key, value]) => [key, structuredClone(value)])
        ));
      }
    }
  }

  objectStore(name) {
    if (!this.names.includes(name)) throw new Error('Store not in transaction');
    const definition = this.database.stores.get(name);
    if (!definition) throw new Error('Unknown object store');
    return new FakeObjectStore(this, definition);
  }

  schedule(operation) {
    const request = {};
    this.pending += 1;
    setTimeout(() => {
      if (!this.active) return;
      try {
        request.result = operation();
        request.onsuccess?.({ target: request });
      } catch (error) {
        request.error = error;
        request.onerror?.({ target: request });
        this.abort(error);
      } finally {
        this.pending -= 1;
        this.queueCompletion();
      }
    }, 0);
    return request;
  }

  queueCompletion() {
    if (!this.active || this.pending !== 0 || this.completionQueued) return;
    this.completionQueued = true;
    setTimeout(() => {
      this.completionQueued = false;
      if (this.active && this.pending === 0) {
        this.active = false;
        this.oncomplete?.({ target: this });
      }
    }, 0);
  }

  abort(error = new Error('Transaction aborted')) {
    if (!this.active) return;
    this.active = false;
    this.error = error;
    if (this.mode === 'readwrite') {
      for (const [name, records] of this.snapshot) {
        this.database.stores.get(name).records = records;
      }
    }
    setTimeout(() => this.onabort?.({ target: this }), 0);
  }
}

class FakeObjectStore {
  constructor(transaction, definition) {
    this.transaction = transaction;
    this.definition = definition;
  }

  add(value) {
    return this.transaction.schedule(() => {
      const key = encodeKey(readKey(value, this.definition.keyPath));
      if (this.definition.records.has(key)) {
        const error = new Error('Key already exists');
        error.name = 'ConstraintError';
        throw error;
      }
      this.definition.records.set(key, structuredClone(value));
      return key;
    });
  }

  put(value) {
    return this.transaction.schedule(() => {
      const key = encodeKey(readKey(value, this.definition.keyPath));
      this.definition.records.set(key, structuredClone(value));
      return key;
    });
  }

  get(key) {
    return this.transaction.schedule(() => {
      const value = this.definition.records.get(encodeKey(key));
      return value === undefined ? undefined : structuredClone(value);
    });
  }

  getAll() {
    return this.transaction.schedule(() =>
      [...this.definition.records.values()].map(value => structuredClone(value))
    );
  }

  index(name) {
    const index = this.definition.indexes.get(name);
    if (!index) throw new Error('Unknown index');
    return {
      getAll: query => this.transaction.schedule(() =>
        [...this.definition.records.values()]
          .filter(value => encodeKey(readKey(value, index.keyPath)) === encodeKey(query))
          .map(value => structuredClone(value))
      )
    };
  }
}

function readKey(value, keyPath) {
  if (Array.isArray(keyPath)) return keyPath.map(path => value[path]);
  return value[keyPath];
}

function encodeKey(key) {
  return JSON.stringify(key);
}
