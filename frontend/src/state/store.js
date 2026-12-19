// ChartSee src/state/store.js RW1-2026-12-12
// Owner: store. Single source of truth. Only holder of mutable app state.
// Others read via snapshot, write via setState / replaceState. No draw, no fetch, no DOM.
console.log('ChartSee src/state/store.js RW1-2026-12-12 LOADED');

export const STORE_VERSION = 'RW1-2026-12-12';

export const DEFAULT_SCALE = Object.freeze({
  priceW: 72, timeH: 28, priceZoom: 1, priceCenter: null, pricePan: 0, userZoomed: false, scaleMode: 'normal',
});

export const DEFAULT_STATE = Object.freeze({
  broker: 'XM',
  brokers: {},
  symbol: 'XAUUSD',
  timeframe: 'M15',
  scale: DEFAULT_SCALE,
  view: Object.freeze({ start: 0, end: 0 }),
  replay: Object.freeze({ mode: false, idx: 0, phase: 0, playing: false }),
  settings: Object.freeze({}),
  version: STORE_VERSION,
});

function cloneState(state) {
  if (!state || typeof state !== 'object') return { ...DEFAULT_STATE, brokers: {}, scale: { ...DEFAULT_SCALE } };
  return {
    ...state,
    brokers: state.brokers ? { ...state.brokers } : {},
    scale: state.scale ? { ...state.scale } : { ...DEFAULT_SCALE },
    view: state.view ? { ...state.view } : { start: 0, end: 0 },
    replay: state.replay ? { ...state.replay } : { mode: false, idx: 0, phase: 0, playing: false },
    settings: state.settings ? { ...state.settings } : {},
    version: STORE_VERSION,
  };
}

// Factory: createStore(initial) -> store. Tests use factory for isolation. App uses the singleton below.
export function createStore(initial) {
  let current = cloneState(initial ? { ...DEFAULT_STATE, ...initial } : { ...DEFAULT_STATE });
  const listeners = new Set();

  const getState = () => current;

  const getSnapshot = () => cloneState(current);

  const notify = () => {
    for (const fn of Array.from(listeners)) {
      try { fn(current); } catch (_) {}
    }
  };

  // Shallow merge. For per-broker changes, caller computes next state via broker.js then calls replaceState.
  const setState = (patch) => {
    if (typeof patch === 'function') {
      const next = patch(current);
      if (!next || typeof next !== 'object') return current;
      const prev = current;
      current = cloneState(next);
      if (current !== prev) notify();
      return current;
    }
    if (!patch || typeof patch !== 'object') return current;
    const prev = current;
    current = cloneState({ ...current, ...patch });
    if (current !== prev) notify();
    return current;
  };

  const replaceState = (next) => {
    if (!next || typeof next !== 'object') return current;
    const prev = current;
    current = cloneState(next);
    if (current !== prev) notify();
    return current;
  };

  const subscribe = (listener) => {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };

  const reset = () => {
    const prev = current;
    current = cloneState({ ...DEFAULT_STATE });
    if (current !== prev) notify();
    return current;
  };

  return { getState, getSnapshot, setState, replaceState, subscribe, reset };
}

// App singleton. Created once from defaults. Tests must use createStore, not this singleton.
export const store = createStore();

export default store;
