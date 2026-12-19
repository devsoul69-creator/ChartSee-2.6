// ChartSee src/state/persist.js RW1-2026-12-12
// Owner: persist. Local persistence for tabs / workspaces / settings only. No business logic.
// Storage is injected. No global storage access here. In-memory fallback when none is given.
console.log('ChartSee src/state/persist.js RW1-2026-12-12 LOADED');

function toStorageAdapter(storage) {
  if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
    return {
      getItem: (k) => storage.getItem(k),
      setItem: (k, v) => storage.setItem(k, v),
      removeItem: (k) => {
        if (typeof storage.removeItem === 'function') storage.removeItem(k);
      },
    };
  }
  // In-memory fallback: Map-like object with getItem / setItem / removeItem.
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

export function createPersist(storage) {
  const adapter = toStorageAdapter(storage);

  const load = (key, fallback) => {
    try {
      if (typeof key !== 'string' || !key) return fallback ?? null;
      const raw = adapter.getItem(key);
      if (raw === null || raw === undefined) return fallback ?? null;
      return JSON.parse(raw);
    } catch (_) {
      return fallback ?? null;
    }
  };

  const save = (key, value) => {
    try {
      if (typeof key !== 'string' || !key) return false;
      adapter.setItem(key, JSON.stringify(value ?? null));
      return true;
    } catch (_) {
      return false;
    }
  };

  const remove = (key) => {
    try {
      if (typeof key !== 'string' || !key) return false;
      adapter.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  };

  const has = (key) => {
    try {
      if (typeof key !== 'string' || !key) return false;
      return adapter.getItem(key) !== null;
    } catch (_) {
      return false;
    }
  };

  return { load, save, remove, has, adapter };
}

// Persistable slice: only broker + brokers + symbol + timeframe + scale + settings.
// Live candles, view live range, replay live tick are NOT persisted here.
export function persistableSlice(state) {
  if (!state || typeof state !== 'object') return null;
  return {
    broker: state.broker ?? 'XM',
    brokers: state.brokers ?? {},
    symbol: state.symbol ?? 'XAUUSD',
    timeframe: state.timeframe ?? 'M15',
    scale: state.scale ?? null,
    settings: state.settings ?? {},
    version: 'RW1-2026-12-12',
  };
}

// Wire a store to persist: load once on start, save on every change.
// store must expose getState() + subscribe(listener). No import of store here.
export function connectPersist(store, persist, key) {
  const storageKey = typeof key === 'string' && key ? key : 'chartsee:state:RW1';
  if (!store || typeof store.getState !== 'function' || typeof store.subscribe !== 'function') return () => {};
  if (!persist || typeof persist.load !== 'function' || typeof persist.save !== 'function') return () => {};
  try {
    const saved = persist.load(storageKey, null);
    if (saved && typeof saved === 'object' && typeof store.replaceState === 'function') {
      const current = store.getState();
      const merged = { ...current, ...saved, version: 'RW1-2026-12-12' };
      // Brokers merge: saved brokers win per broker, missing brokers keep current.
      if (saved.brokers && typeof saved.brokers === 'object') {
        merged.brokers = { ...(current.brokers || {}), ...saved.brokers };
      }
      store.replaceState(merged);
    }
  } catch (_) {}
  const unsubscribe = store.subscribe(() => {
    try {
      const slice = persistableSlice(store.getState());
      if (slice) persist.save(storageKey, slice);
    } catch (_) {}
  });
  return unsubscribe;
}

export default createPersist;
