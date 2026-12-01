// Local persistence. All reads/writes go through here so the UI never touches
// localStorage directly; swapping this for IndexedDB or a sync backend later
// only means replacing this module.

const PREFIX = 'tempo.v1.';
export const SCHEMA_VERSION = 1;

export const KEYS = ['meta', 'settings', 'workouts', 'routines', 'exercises', 'body', 'active'];

export const DEFAULT_SETTINGS = {
  units: 'kg', // 'kg' (metric) | 'lb' (imperial)
  theme: 'system', // 'system' | 'light' | 'dark'
  defaultRest: 90, // seconds
  autoRest: true,
  restSound: true,
  showRecovery: true,
};

const DEFAULTS = {
  meta: () => ({ schema: SCHEMA_VERSION, createdAt: Date.now(), sampleSeeded: false }),
  settings: () => ({ ...DEFAULT_SETTINGS }),
  workouts: () => [],
  routines: () => [],
  exercises: () => [],
  body: () => [],
  active: () => null,
};

const listeners = new Set();
export const onStorageError = (fn) => listeners.add(fn);
const emitError = (err) => listeners.forEach((fn) => fn(err));

let available = true;
try {
  const k = PREFIX + '__test';
  localStorage.setItem(k, '1');
  localStorage.removeItem(k);
} catch {
  available = false;
}
export const storageAvailable = () => available;

// In-memory fallback so the app still works for the session if storage is blocked.
const memory = new Map();

function rawGet(key) {
  return available ? localStorage.getItem(PREFIX + key) : memory.get(key) ?? null;
}
function rawSet(key, value) {
  if (available) localStorage.setItem(PREFIX + key, value);
  else memory.set(key, value);
}

const validators = {
  meta: (v) => v && typeof v === 'object' && !Array.isArray(v),
  settings: (v) => v && typeof v === 'object' && !Array.isArray(v),
  workouts: Array.isArray,
  routines: Array.isArray,
  exercises: Array.isArray,
  body: Array.isArray,
  active: (v) => v === null || (typeof v === 'object' && Array.isArray(v.exercises)),
};

export function load(key) {
  const raw = rawGet(key);
  if (raw == null) return DEFAULTS[key]();
  try {
    const parsed = JSON.parse(raw);
    if (!validators[key](parsed)) throw new Error('Unexpected shape');
    if (key === 'settings') return { ...DEFAULT_SETTINGS, ...parsed };
    if (Array.isArray(parsed)) return parsed.filter((x) => x && typeof x === 'object' && x.id);
    return parsed;
  } catch (err) {
    // Keep the damaged copy rather than silently destroying it.
    try {
      rawSet(`corrupt.${key}.${Date.now()}`, raw);
    } catch {}
    emitError({ type: 'corrupt', key, err });
    return DEFAULTS[key]();
  }
}

export function save(key, value) {
  try {
    rawSet(key, JSON.stringify(value));
    return true;
  } catch (err) {
    emitError({ type: 'write', key, err });
    return false;
  }
}

export function loadAll() {
  const out = {};
  for (const k of KEYS) out[k] = load(k);
  return out;
}

export function clearAll() {
  if (available) {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } else memory.clear();
}

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {}
  return false;
}

/* ---------- Backup ---------- */

export function buildBackup(data) {
  return {
    app: 'Tempo',
    schema: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: data.settings,
    workouts: data.workouts,
    routines: data.routines,
    exercises: data.exercises,
    body: data.body,
  };
}

export function parseBackup(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  if (!obj || obj.app !== 'Tempo') throw new Error("That file isn't a Tempo backup.");
  for (const k of ['workouts', 'routines', 'exercises', 'body']) {
    if (obj[k] != null && !Array.isArray(obj[k])) throw new Error(`The backup's ${k} section is damaged.`);
  }
  return {
    settings: { ...DEFAULT_SETTINGS, ...(obj.settings || {}) },
    workouts: (obj.workouts || []).filter((w) => w?.id && Array.isArray(w.exercises)),
    routines: (obj.routines || []).filter((r) => r?.id && Array.isArray(r.exercises)),
    exercises: (obj.exercises || []).filter((e) => e?.id && e.name),
    body: (obj.body || []).filter((b) => b?.id),
  };
}
