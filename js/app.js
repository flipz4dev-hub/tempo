// Entry point: router, shell, global event delegation, theme, timers, offline support.

import { state, subscribe, ensureSeeded } from './state.js';
import { onStorageError, storageAvailable, requestPersistence } from './storage.js';
import { icon, toast, bindCharts } from './ui.js';
import * as home from './views/home.js';
import * as workoutView from './views/workout.js';
import * as routines from './views/routines.js';
import * as history from './views/history.js';
import * as progress from './views/progress.js';
import * as settings from './views/settings.js';

const ROUTES = [
  { re: /^\/?(home)?$/, view: home, tab: 'home' },
  { re: /^\/workout$/, view: workoutView, tab: 'workout' },
  { re: /^\/routine\/([^/]+)$/, view: routines, tab: 'workout', keys: ['id'] },
  { re: /^\/history$/, view: history, tab: 'history' },
  { re: /^\/log\/([^/]+)$/, view: history, tab: 'history', keys: ['logId'] },
  { re: /^\/progress\/([^/]+)$/, view: progress, tab: 'history', keys: ['exerciseId'] },
  { re: /^\/settings$/, view: settings, tab: 'settings' },
  { re: /^\/exercises$/, view: settings, tab: 'settings', keys: [], extra: { page: 'exercises' } },
];

// Every view contributes handlers for elements with data-action / data-input / data-change.
const registry = { click: {}, input: {}, change: {} };
for (const v of [home, workoutView, routines, history, progress, settings]) {
  Object.assign(registry.click, v.actions || {});
  Object.assign(registry.input, v.inputs || {});
  Object.assign(registry.change, v.changes || {});
}

export function navigate(path) {
  const target = `#${path}`;
  if (location.hash === target) render();
  else location.hash = target;
}
window.tempoNavigate = navigate;

function currentRoute() {
  const [path, query = ''] = location.hash.replace(/^#/, '').split('?');
  for (const r of ROUTES) {
    const m = path.match(r.re);
    if (m) {
      const params = { ...(r.extra || {}), query: Object.fromEntries(new URLSearchParams(query)) };
      (r.keys || []).forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      return { ...r, params, path };
    }
  }
  return { ...ROUTES[0], params: { query: {} }, path: '/home' };
}

/* ---------- Rendering ---------- */

const viewEl = document.getElementById('view');
const dockEl = document.getElementById('dock-root');
const tabbarEl = document.getElementById('tabbar');
let lastPath = null;
let scheduled = false;

export function render() {
  scheduled = false;
  const route = currentRoute();
  const samePage = route.path === lastPath;
  const scrollY = window.scrollY;

  // Remember focus so re-renders don't kick the user out of a field.
  const focused = document.activeElement;
  const fkey = focused?.dataset?.fkey;
  const sel = fkey && 'selectionStart' in focused ? [focused.selectionStart, focused.selectionEnd] : null;

  let out;
  try {
    out = route.view.render(route.params);
  } catch (err) {
    console.error(err);
    out = {
      html: `<div class="topbar"><h1 class="topbar-title">Something went wrong</h1></div>
        <div class="notice error">${icon('info')}<div>This screen hit an error: ${String(err.message || err)}. Your data is still saved on this device.
        <div style="margin-top:10px"><a class="btn btn-sm" href="#/home">Go to Home</a></div></div></div>`,
    };
  }
  viewEl.innerHTML = out.html;
  dockEl.innerHTML = out.dock || '';
  viewEl.classList.toggle('has-dock', !!out.dock);
  document.body.classList.toggle('dock-open', !!out.dock);
  document.title = out.title ? `${out.title} · Tempo` : 'Tempo';
  renderTabs(route.tab);
  bindCharts(viewEl);
  out.onMount?.(viewEl, dockEl);

  if (out.dock) {
    const h = dockEl.firstElementChild?.offsetHeight || 220;
    document.documentElement.style.setProperty('--dock-h', `${h}px`);
  }

  if (samePage) window.scrollTo(0, scrollY);
  else {
    window.scrollTo(0, 0);
    if (lastPath !== null) viewEl.focus({ preventScroll: true });
  }
  lastPath = route.path;

  if (fkey) {
    const again = document.querySelector(`[data-fkey="${CSS.escape(fkey)}"]`);
    if (again) {
      again.focus({ preventScroll: true });
      if (sel) try { again.setSelectionRange(sel[0], sel[1]); } catch {}
    }
  }
  updateTopbarShadow();
}

export function scheduleRender() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(render);
}

function renderTabs(active) {
  const tabs = [
    { id: 'home', label: 'Home', icon: 'home', href: '#/home' },
    { id: 'workout', label: 'Workout', icon: 'dumbbell', href: '#/workout' },
    { id: 'history', label: 'History', icon: 'history', href: '#/history' },
    { id: 'settings', label: 'Settings', icon: 'settings', href: '#/settings' },
  ];
  tabbarEl.innerHTML = tabs
    .map(
      (t) => `<a class="tab" href="${t.href}" ${t.id === active ? 'aria-current="page"' : ''}>
        ${icon(t.icon)}<span>${t.label}</span>
        ${t.id === 'workout' && state.active ? '<span class="live-dot" aria-hidden="true"></span><span class="sr-only">(in progress)</span>' : ''}
      </a>`,
    )
    .join('');
}

function updateTopbarShadow() {
  document.querySelector('.topbar')?.classList.toggle('scrolled', window.scrollY > 4);
}

/* ---------- Event delegation ---------- */

function delegate(type, attr) {
  document.addEventListener(type, (e) => {
    const el = e.target.closest(`[${attr}]`);
    if (!el || el.closest('.overlay')) return;
    const fn = registry[type][el.getAttribute(attr)];
    if (fn) fn(el, e);
  });
}
delegate('click', 'data-action');
delegate('input', 'data-input');
delegate('change', 'data-change');

window.addEventListener('hashchange', render);
window.addEventListener('scroll', updateTopbarShadow, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') scheduleRender();
});

/* ---------- Theme ---------- */

const mq = matchMedia('(prefers-color-scheme: light)');
export function applyTheme() {
  let t = state.settings.theme;
  if (t === 'system') t = mq.matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', t === 'light' ? '#f3f4ef' : '#0e0f0c');
}
mq.addEventListener?.('change', applyTheme);

/* ---------- Sound (rest timer) ---------- */

let audioCtx = null;
function unlockAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {}
}
document.addEventListener('pointerdown', unlockAudio, { passive: true });

export function beep() {
  if (!state.settings.restSound || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    [0, 0.22].forEach((offset) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.exponentialRampToValueAtTime(0.25, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      o.connect(g).connect(audioCtx.destination);
      o.start(now + offset);
      o.stop(now + offset + 0.2);
    });
  } catch {}
}

export function announce(text) {
  const el = document.getElementById('announcer');
  el.textContent = '';
  setTimeout(() => (el.textContent = text), 50);
}

/* ---------- Boot ---------- */

onStorageError((e) => {
  if (e.type === 'write') toast("Couldn't save to this device's storage. It may be full.", { type: 'error', duration: 6000 });
  if (e.type === 'corrupt') toast(`Some saved data (${e.key}) was unreadable and has been set aside.`, { type: 'error', duration: 6000 });
});

ensureSeeded();
applyTheme();
subscribe(() => {
  applyTheme();
  scheduleRender();
});
render();
setInterval(() => workoutView.tick(), 500);

if (!storageAvailable()) {
  toast('Storage is blocked, so nothing will be kept after you close Tempo.', { type: 'error', duration: 8000 });
}
requestPersistence();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast('A new version of Tempo is ready.', { actionLabel: 'Reload', onAction: () => nw.postMessage('skipWaiting') });
          }
        });
      });
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!reloaded) (reloaded = true), location.reload();
      });
    } catch (err) {
      console.warn('Service worker registration failed', err);
    }
  });
}
