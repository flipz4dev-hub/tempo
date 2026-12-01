// Reusable UI: icons, sheets & dialogs, toasts, steppers and charts.

import { esc, fmtDate } from './util.js';

/* ---------- Icons ---------- */

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4.5h4.5"/><path d="M12 7.5V12l3 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  skip: '<path d="M5 5l10 7-10 7z"/><path d="M19 5v14"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  pin: '<path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  reorder: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  note: '<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="m7 15 4-4 3 3 5-6"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4v3h-4z"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9a4 4 0 0 1 6 0l-2 3"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  replay: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4h4"/>',
};

export const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;

/* ---------- Overlay stack (sheets & dialogs) ---------- */

const stack = [];

function overlayRoot() {
  return document.getElementById('overlays');
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapKeys(e) {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    top.close(null);
    return;
  }
  if (e.key !== 'Tab') return;
  const items = [...top.panel.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}
document.addEventListener('keydown', trapKeys);

/**
 * Open a sheet (bottom sheet on phones, centred panel on larger screens).
 * Returns { el, close, done } where `done` is a promise resolving with the close value.
 */
export function openSheet({ title, body, footer = '', kind = 'sheet', className = '', onMount, labelledBy, initialFocus } = {}) {
  const returnFocus = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = `overlay overlay-${kind}`;
  const titleId = labelledBy || `t_${Math.random().toString(36).slice(2, 8)}`;
  wrap.innerHTML = `
    <div class="scrim" data-close></div>
    <div class="panel panel-${kind} ${className}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      ${
        title != null
          ? `<div class="panel-head"><h2 id="${titleId}" class="panel-title">${esc(title)}</h2>
             ${kind === 'sheet' ? `<button class="icon-btn" data-close aria-label="Close">${icon('x')}</button>` : ''}</div>`
          : ''
      }
      <div class="panel-body">${body}</div>
      ${footer ? `<div class="panel-foot">${footer}</div>` : ''}
    </div>`;
  overlayRoot().appendChild(wrap);
  document.body.classList.add('has-overlay');
  const panel = wrap.querySelector('.panel');

  let resolve;
  const done = new Promise((r) => (resolve = r));
  const entry = {
    el: panel,
    panel,
    done,
    close(value) {
      const i = stack.indexOf(entry);
      if (i < 0) return;
      stack.splice(i, 1);
      wrap.classList.add('closing');
      const remove = () => wrap.remove();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) remove();
      else setTimeout(remove, 160);
      if (!stack.length) document.body.classList.remove('has-overlay');
      if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
      resolve(value);
    },
  };
  stack.push(entry);
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) entry.close(null);
  });
  onMount?.(panel, entry);
  requestAnimationFrame(() => {
    const target = (initialFocus && panel.querySelector(initialFocus)) || panel.querySelector('[autofocus]') || panel;
    if (target === panel) panel.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });
  return entry;
}

export const closeAllOverlays = () => [...stack].reverse().forEach((s) => s.close(null));

export function confirmDialog({ title, message = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', destructive = false }) {
  const s = openSheet({
    kind: 'dialog',
    title,
    body: message ? `<p class="dialog-msg">${esc(message)}</p>` : '',
    footer: `<button class="btn btn-ghost" data-close>${esc(cancelLabel)}</button>
             <button class="btn ${destructive ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(confirmLabel)}</button>`,
    initialFocus: '[data-close].btn',
    onMount(panel, entry) {
      panel.querySelector('[data-ok]').addEventListener('click', () => entry.close(true));
    },
  });
  return s.done.then((v) => v === true);
}

export function promptDialog({ title, label = '', value = '', placeholder = '', confirmLabel = 'Save', maxLength = 60 }) {
  const s = openSheet({
    kind: 'dialog',
    title,
    body: `<form class="stack" data-form>
        <label class="field"><span class="field-label">${esc(label || title)}</span>
        <input class="input" name="v" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="${maxLength}" autocomplete="off" required autofocus></label>
      </form>`,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" data-ok>${esc(confirmLabel)}</button>`,
    onMount(panel, entry) {
      const input = panel.querySelector('input');
      const submit = () => {
        const v = input.value.trim();
        if (!v) {
          input.setAttribute('aria-invalid', 'true');
          input.focus();
          return;
        }
        entry.close(v);
      };
      panel.querySelector('[data-ok]').addEventListener('click', submit);
      panel.querySelector('form').addEventListener('submit', (e) => (e.preventDefault(), submit()));
      setTimeout(() => input.select(), 50);
    },
  });
  return s.done;
}

/** actions: [{ key, label, icon?, destructive?, disabled? }] → resolves with key or null */
export function actionSheet({ title, actions }) {
  const s = openSheet({
    title,
    className: 'action-sheet',
    body: `<ul class="action-list" role="list">${actions
      .map(
        (a) => `<li><button class="action-item ${a.destructive ? 'is-danger' : ''}" data-key="${esc(a.key)}" ${a.disabled ? 'disabled' : ''}>
          ${a.icon ? icon(a.icon) : ''}<span>${esc(a.label)}</span>${a.hint ? `<span class="action-hint">${esc(a.hint)}</span>` : ''}</button></li>`,
      )
      .join('')}</ul>`,
    onMount(panel, entry) {
      panel.addEventListener('click', (e) => {
        const b = e.target.closest('[data-key]');
        if (b) entry.close(b.dataset.key);
      });
    },
  });
  return s.done;
}

/* ---------- Toasts ---------- */

let toastTimer;
export function toast(message, { type = 'info', actionLabel, onAction, duration = 3500 } = {}) {
  const el = document.getElementById('toast');
  clearTimeout(toastTimer);
  el.className = `toast toast-${type} show`;
  el.innerHTML = `${icon(type === 'error' ? 'info' : 'check')}<span>${esc(message)}</span>${
    actionLabel ? `<button class="toast-action">${esc(actionLabel)}</button>` : ''
  }`;
  if (actionLabel) {
    el.querySelector('.toast-action').addEventListener('click', () => {
      el.classList.remove('show');
      onAction?.();
    });
  }
  toastTimer = setTimeout(() => el.classList.remove('show'), actionLabel ? Math.max(duration, 6000) : duration);
}

/* ---------- Bits ---------- */

export const badge = (text, cls = '') => `<span class="badge ${cls}">${esc(text)}</span>`;
export const sampleBadge = () => badge('Example', 'badge-sample');

export function emptyState({ iconName = 'sparkle', title, text = '', action = '' }) {
  return `<div class="empty">
    <div class="empty-icon">${icon(iconName)}</div>
    <h3 class="empty-title">${esc(title)}</h3>
    ${text ? `<p class="empty-text">${esc(text)}</p>` : ''}
    ${action}
  </div>`;
}

export function segmented(name, options, value, label) {
  return `<div class="segmented" role="radiogroup" aria-label="${esc(label)}">
    ${options
      .map(
        (o) => `<button type="button" role="radio" aria-checked="${o.value === value}" class="seg ${o.value === value ? 'is-on' : ''}"
          data-action="${esc(name)}" data-value="${esc(o.value)}">${esc(o.label)}</button>`,
      )
      .join('')}
  </div>`;
}

/* ---------- Line chart ---------- */

/**
 * points: [{ x: timestamp, y: number }], at least 2.
 * Returns HTML; call bindCharts(root) after inserting to enable the hover/tap readout.
 */
export function lineChart({ points, format = String, label }) {
  const W = 340;
  const H = 180;
  const pad = { l: 44, r: 14, t: 14, b: 26 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  // "Nice" y-axis: round tick steps (1, 2, 2.5, 5 × 10^n) that bracket the data.
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  if (lo === hi) {
    const pad0 = Math.max(1, Math.abs(lo) * 0.1);
    lo -= pad0;
    hi += pad0;
  }
  const raw = (hi - lo) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  let yMin = Math.floor(lo / step) * step;
  let yMax = Math.ceil(hi / step) * step;
  if (Math.min(...ys) >= 0 && yMin < 0) yMin = 0;
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs) === xMin ? xMin + 1 : Math.max(...xs);
  const sx = (x) => pad.l + ((x - xMin) / (xMax - xMin)) * (W - pad.l - pad.r);
  const sy = (y) => pad.t + (1 - (y - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);

  const grid = [];
  for (let g = yMin; g <= yMax + step / 2; g += step) grid.push(Math.round(g * 1000) / 1000);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
  const data = esc(JSON.stringify(points.map((p) => [sx(p.x), sy(p.y), fmtDate(p.x), format(p.y)])));
  const lastP = points[points.length - 1];

  return `<figure class="chart" data-chart="${data}">
    <div class="chart-area">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}: ${points.length} sessions from ${fmtDate(points[0].x)} to ${fmtDate(lastP.x)}, latest ${esc(format(lastP.y))}">
        ${grid
          .map(
            (g) => `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${sy(g).toFixed(1)}" y2="${sy(g).toFixed(1)}"/>
            <text class="axis" x="${pad.l - 8}" y="${(sy(g) + 4).toFixed(1)}" text-anchor="end">${esc(format(g, true))}</text>`,
          )
          .join('')}
        <text class="axis" x="${pad.l}" y="${H - 6}" text-anchor="start">${fmtDate(points[0].x)}</text>
        <text class="axis" x="${W - pad.r}" y="${H - 6}" text-anchor="end">${fmtDate(lastP.x)}</text>
        <path class="line" d="${path}"/>
        ${points.map((p) => `<circle class="dot" cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="4"/>`).join('')}
        <line class="crosshair" y1="${pad.t}" y2="${H - pad.b}" x1="0" x2="0"/>
        <circle class="dot-hover" r="6" cx="-20" cy="-20"/>
      </svg>
      <div class="chart-tip" aria-hidden="true"></div>
    </div>
    <details class="chart-table">
      <summary>Show data table</summary>
      <table><thead><tr><th scope="col">Date</th><th scope="col">${esc(label)}</th></tr></thead>
      <tbody>${[...points]
        .reverse()
        .map((p) => `<tr><td>${fmtDate(p.x)}</td><td>${esc(format(p.y))}</td></tr>`)
        .join('')}</tbody></table>
    </details>
  </figure>`;
}

export function bindCharts(root) {
  root.querySelectorAll('[data-chart]').forEach((fig) => {
    if (fig.dataset.bound) return;
    fig.dataset.bound = '1';
    const pts = JSON.parse(fig.dataset.chart);
    const svg = fig.querySelector('svg');
    const tip = fig.querySelector('.chart-tip');
    const cross = fig.querySelector('.crosshair');
    const dot = fig.querySelector('.dot-hover');
    const show = (clientX) => {
      const box = svg.getBoundingClientRect();
      const vx = ((clientX - box.left) / box.width) * svg.viewBox.baseVal.width;
      let best = pts[0];
      for (const p of pts) if (Math.abs(p[0] - vx) < Math.abs(best[0] - vx)) best = p;
      cross.setAttribute('x1', best[0]);
      cross.setAttribute('x2', best[0]);
      dot.setAttribute('cx', best[0]);
      dot.setAttribute('cy', best[1]);
      fig.classList.add('is-hover');
      tip.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = best[3];
      const span = document.createElement('span');
      span.textContent = best[2];
      tip.append(strong, span);
      const px = (best[0] / svg.viewBox.baseVal.width) * box.width;
      tip.style.left = `${Math.min(Math.max(px, 50), box.width - 50)}px`;
    };
    const hide = () => fig.classList.remove('is-hover');
    svg.addEventListener('pointermove', (e) => show(e.clientX));
    svg.addEventListener('pointerdown', (e) => show(e.clientX));
    svg.addEventListener('pointerleave', hide);
  });
}
