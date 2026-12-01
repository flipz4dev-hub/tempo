// Small, dependency-free helpers shared across the app.

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const deepClone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

/* ---------- Units ---------- */

const KG_PER_LB = 0.45359237;
const M_PER_MI = 1609.344;

export const toDisplayWeight = (kg, units) => {
  if (kg == null || Number.isNaN(kg)) return null;
  const v = units === 'lb' ? kg / KG_PER_LB : kg;
  return Math.round(v * 10) / 10;
};
export const fromDisplayWeight = (v, units) => (v == null ? null : units === 'lb' ? v * KG_PER_LB : v);
export const weightUnit = (units) => (units === 'lb' ? 'lb' : 'kg');
export const weightStep = (units) => (units === 'lb' ? 5 : 2.5);

export const toDisplayDistance = (m, units) => {
  if (m == null) return null;
  const v = units === 'lb' ? m / M_PER_MI : m / 1000;
  return Math.round(v * 100) / 100;
};
export const fromDisplayDistance = (v, units) => (v == null ? null : units === 'lb' ? v * M_PER_MI : v * 1000);
export const distanceUnit = (units) => (units === 'lb' ? 'mi' : 'km');

export const fmtNum = (n, maxDp = 1) => {
  if (n == null || Number.isNaN(n)) return '–';
  return Number(n).toLocaleString('en-GB', { maximumFractionDigits: maxDp });
};

export const fmtWeight = (kg, units, withUnit = true) => {
  const v = toDisplayWeight(kg, units);
  if (v == null) return '–';
  return withUnit ? `${fmtNum(v)} ${weightUnit(units)}` : fmtNum(v);
};

export const fmtDistance = (m, units) => {
  const v = toDisplayDistance(m, units);
  return v == null ? '–' : `${fmtNum(v, 2)} ${distanceUnit(units)}`;
};

export const fmtVolume = (kg, units) => {
  const v = toDisplayWeight(kg, units);
  if (!v) return `0 ${weightUnit(units)}`;
  return `${Math.round(v).toLocaleString('en-GB')} ${weightUnit(units)}`;
};

/* ---------- Time ---------- */

export function fmtClock(totalSec) {
  totalSec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function fmtDuration(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 1) return '<1 min';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export const fmtRest = (sec) => (sec % 60 === 0 ? `${sec / 60}:00` : fmtClock(sec));

// DD/MM/YY
export const fmtDate = (t) =>
  new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });

export const fmtDayLong = (t) =>
  new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export const fmtTime = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const fmtMonth = (t) => new Date(t).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export function startOfDay(t = Date.now()) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Weeks start on Monday.
export function startOfWeek(t = Date.now()) {
  const d = new Date(startOfDay(t));
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d.getTime();
}

export function relativeDay(t, now = Date.now()) {
  const days = Math.round((startOfDay(now) - startOfDay(t)) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 14) return '1 week ago';
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return fmtDate(t);
}

export function hoursAgoLabel(t, now = Date.now()) {
  const h = Math.max(0, Math.round((now - t) / 3600000));
  if (h < 1) return 'just now';
  if (h < 36) return `${h}h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/* ---------- Input parsing ---------- */

// Returns a finite number within range, or null if empty/invalid.
export function parseNum(raw, { min = 0, max = 100000, integer = false } = {}) {
  if (raw == null) return null;
  const s = String(raw).trim().replace(',', '.');
  if (s === '') return null;
  let n = Number(s);
  if (!Number.isFinite(n)) return null;
  if (integer) n = Math.round(n);
  return clamp(n, min, max);
}

export function debounce(fn, ms = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
