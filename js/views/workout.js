// Workout tab: the active workout (logging dock, set list, rest timer) or,
// when nothing is in progress, the routines list.

import { state, getExercise, commit } from '../state.js';
import * as W from '../workout.js';
import { lastPerformance, workoutTotals } from '../stats.js';
import { MUSCLES, EQUIPMENT } from '../library.js';
import {
  esc, fmtClock, fmtRest, fmtDate, fmtWeight, fmtNum, fmtVolume, fmtDuration, plural,
  toDisplayWeight, fromDisplayWeight, toDisplayDistance, fromDisplayDistance,
  weightUnit, weightStep, distanceUnit, parseNum, relativeDay,
} from '../util.js';
import { icon, openSheet, confirmDialog, promptDialog, actionSheet, toast, emptyState } from '../ui.js';
import { openPicker } from './picker.js';
import { renderRoutineList, routineListActions } from './routines.js';
import { navigate, beep, announce } from '../app.js';

const units = () => state.settings.units;

/* ---------- Formatting ---------- */

export function setSummary(set, ex, u = units(), short = false) {
  if (ex.metric === 'duration') return set.duration != null ? fmtClock(set.duration) : '–';
  if (ex.metric === 'distance') {
    const d = set.distance != null ? `${fmtNum(toDisplayDistance(set.distance, u), 2)} ${distanceUnit(u)}` : '–';
    return set.duration ? `${d} · ${fmtClock(set.duration)}` : d;
  }
  const reps = set.reps ?? '–';
  let w;
  if (!ex.weighted && !set.weight) w = short ? 'BW' : 'BW';
  else if (!ex.weighted) w = `+${fmtNum(toDisplayWeight(set.weight, u))}`;
  else w = set.weight == null ? '–' : fmtNum(toDisplayWeight(set.weight, u));
  const unit = short || (!ex.weighted && !set.weight) ? '' : ` ${weightUnit(u)}`;
  return short ? `${w}×${reps}` : `${w}${unit} × ${reps}`;
}

const exMeta = (ex) =>
  [EQUIPMENT[ex.equipment], ex.primary.map((m) => MUSCLES[m]).join(', ')].filter(Boolean).join(' · ');

/* ---------- Render ---------- */

export function render() {
  const a = state.active;
  if (!a) return renderRoutineList();

  const labels = W.supersetLabels(a.exercises);
  const cur = W.currentWe();
  const paused = !!a.pausedAt;

  const html = `
    <header class="topbar">
      <div class="grow">
        <button class="workout-name" data-action="w-rename" aria-label="Workout name: ${esc(a.name)}. Tap to rename">${esc(a.name)}</button>
        <div class="workout-clock"><span class="num" data-tick="elapsed" aria-label="Elapsed time">${fmtClock(W.elapsedMs() / 1000)}</span>
          ${paused ? '<span class="paused-chip">Paused</span>' : ''}</div>
      </div>
      <button class="icon-btn filled" data-action="w-pause" aria-label="${paused ? 'Resume workout' : 'Pause workout'}">${icon(paused ? 'play' : 'pause')}</button>
      <button class="btn btn-sm btn-primary" data-action="w-finish">Finish</button>
      <button class="icon-btn" data-action="w-more" aria-label="More workout options">${icon('more')}</button>
    </header>

    ${paused ? `<div class="card paused-banner" role="status"><p><strong>Workout paused.</strong> The clock and rest timer are stopped.</p>
      <button class="btn btn-primary" style="margin-top:12px" data-action="w-pause">${icon('play')} Resume</button></div>` : ''}

    ${
      a.exercises.length
        ? a.exercises.map((we, i) => exerciseCard(we, we === cur, labels, i, a.exercises.length)).join('')
        : emptyState({
            iconName: 'dumbbell',
            title: 'Add your first exercise',
            text: 'Search the library or create your own. You can add more at any time.',
            action: `<button class="btn btn-primary btn-lg" data-action="w-add">${icon('plus')} Add exercise</button>`,
          })
    }
    ${
      a.exercises.length
        ? `<div class="row" style="margin:6px 0 8px">
            <button class="btn grow" data-action="w-add">${icon('plus')} Add exercise</button>
            ${a.exercises.length > 1 ? `<button class="btn" data-action="w-reorder">${icon('reorder')} Reorder</button>` : ''}
          </div>`
        : ''
    }`;

  return {
    title: 'Workout',
    html,
    dock: a.exercises.length ? renderDock(cur, paused) : '',
    onMount: mountDock,
  };
}

function exerciseCard(we, isCurrent, labels, index, total) {
  const ex = getExercise(we.exerciseId);
  const done = we.sets.filter((s) => s.done).length;
  const ss = we.supersetId ? `<span class="superset-tag">${icon('link')} Superset ${labels[we.supersetId]}</span>` : '';
  const cls = `ex-card ${isCurrent ? 'is-current' : ''} ${we.supersetId ? 'in-superset' : ''}`;

  if (!isCurrent) {
    const complete = done === we.sets.length && done > 0;
    return `<section class="${cls}" id="we-${we.id}" aria-label="${esc(ex.name)}">
      <button class="ex-collapsed" data-action="w-current" data-we="${we.id}">
        <div class="grow"><div class="title">${esc(ex.name)}</div>
          <div class="ex-progress ${complete ? 'complete' : ''}">${complete ? `${icon('check')} ` : ''}${done} of ${plural(we.sets.length, 'set')} done ${ss ? ' · ' + ss : ''}</div></div>
        <span class="chev">${icon('chevron')}</span>
      </button>
    </section>`;
  }

  const last = lastPerformance(we.exerciseId, state.workouts);
  const sel = W.selectedSet(we);
  const rows = we.sets
    .map((s, i) => {
      const prev = last?.sets[i];
      return `<div class="set-row ${s.done ? 'is-done' : ''} ${sel?.id === s.id ? 'is-selected' : ''}" data-row="${s.id}">
        <button class="set-btn" data-action="w-select" data-we="${we.id}" data-set="${s.id}"
          aria-label="Set ${i + 1}: ${esc(setSummary(s, ex))}${s.done ? ', done' : ''}. ${sel?.id === s.id ? 'Selected for editing' : 'Tap to edit'}">
          <span class="set-num">${i + 1}</span>
          <span class="set-prev">${prev ? esc(setSummary(prev, ex, units(), true)) : '–'}</span>
          <span class="set-val" data-setval="${s.id}">${esc(setSummary(s, ex))}</span>
        </button>
        <button class="set-check" data-action="w-toggle" data-we="${we.id}" data-set="${s.id}" aria-pressed="${s.done}"
          aria-label="${s.done ? `Mark set ${i + 1} not done` : `Complete set ${i + 1}`}"><span class="box">${icon('check')}</span></button>
      </div>`;
    })
    .join('');

  const restSec = we.restSec ?? state.settings.defaultRest;
  return `<section class="${cls}" id="we-${we.id}" aria-label="${esc(ex.name)}, current exercise">
    <div class="ex-head">
      <div class="grow">
        <h2 class="ex-name">${esc(ex.name)}</h2>
        <div class="ex-meta">${esc(exMeta(ex))}${ss ? ' · ' + ss : ''}</div>
      </div>
      <button class="icon-btn" data-action="w-ex-menu" data-we="${we.id}" aria-label="Options for ${esc(ex.name)}">${icon('more')}</button>
    </div>
    ${we.notes ? `<p class="ex-note">${icon('note')} ${esc(we.notes)}</p>` : ''}
    <p class="last-time">${
      last
        ? `Last time (${fmtDate(last.date)}): <strong>${esc(last.sets.map((s) => setSummary(s, ex, units(), true)).join(', '))}</strong>`
        : 'First time logging this exercise.'
    }${we.target?.repMin ? ` · Target ${we.target.repMin}${we.target.repMax && we.target.repMax !== we.target.repMin ? `–${we.target.repMax}` : ''} reps` : ''}</p>
    <div class="set-head" aria-hidden="true"><span>Set</span><span>Prev</span><span>${ex.metric === 'reps' ? (ex.weighted ? weightUnit(units()) + ' × reps' : 'Reps') : ex.metric === 'duration' ? 'Time' : 'Distance'}</span><span style="text-align:center">Done</span></div>
    <div role="list">${rows}</div>
    <div class="ex-foot">
      <button class="btn btn-sm btn-ghost" data-action="w-add-set" data-we="${we.id}">${icon('plus')} Add set</button>
      <span class="grow"></span>
      <button class="btn btn-sm btn-ghost" data-action="w-rest-time" data-we="${we.id}" aria-label="Rest between sets: ${restSec ? fmtRest(restSec) : 'off'}. Change">${icon('timer')} ${restSec ? fmtRest(restSec) : 'Off'}</button>
    </div>
  </section>`;
}

/* ---------- Dock ---------- */

function renderRest() {
  const r = state.active.rest;
  if (!r) return '';
  if (r.finished) {
    return `<div class="rest-bar done" role="status">
      <span class="rest-time">${icon('check')} Rest done</span>
      <span class="rest-label">Ready when you are.</span>
      <button class="icon-btn" data-action="rest-skip" aria-label="Dismiss">${icon('x')}</button>
    </div>`;
  }
  const left = W.restRemainingMs();
  const paused = r.pausedLeft != null;
  const pct = r.total ? Math.min(100, (left / (r.total * 1000)) * 100) : 0;
  return `<div class="rest-bar ${paused ? 'paused' : ''}" role="timer" aria-label="Rest timer">
    <span class="rest-time" data-tick="rest">${fmtClock(Math.ceil(left / 1000))}</span>
    <span class="rest-label">${paused ? 'Rest paused' : 'Resting'}</span>
    <button class="btn btn-sm btn-ghost" data-action="rest-add" data-delta="-15" aria-label="Remove 15 seconds">−15</button>
    <button class="btn btn-sm btn-ghost" data-action="rest-add" data-delta="15" aria-label="Add 15 seconds">+15</button>
    <button class="icon-btn" data-action="rest-pause" aria-label="${paused ? 'Resume rest timer' : 'Pause rest timer'}">${icon(paused ? 'play' : 'pause')}</button>
    <button class="btn btn-sm" data-action="rest-skip">Skip</button>
    <span class="progress" data-tick="rest-bar" style="width:${pct}%"></span>
  </div>`;
}

function stepper({ field, label, unit, value, mode = 'decimal', placeholder = '0' }) {
  return `<div class="stepper">
    <button type="button" data-action="w-adj" data-field="${field}" data-dir="-1" aria-label="Decrease ${esc(label)}">${icon('minus')}</button>
    <label><span class="unit">${esc(unit)}</span>
      <input data-fkey="dock-${field}" data-input="w-field" data-change="w-field-done" data-field="${field}" id="dock-${field}"
        inputmode="${mode}" enterkeyhint="${field === 'weight' || (field === 'distance') ? 'next' : 'done'}" autocomplete="off"
        value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="${esc(label)}"></label>
    <button type="button" data-action="w-adj" data-field="${field}" data-dir="1" aria-label="Increase ${esc(label)}">${icon('plus')}</button>
  </div>`;
}

const fieldValue = (set, field) => {
  const u = units();
  if (!set) return '';
  if (field === 'weight') return set.weight == null ? '' : String(toDisplayWeight(set.weight, u));
  if (field === 'reps') return set.reps == null ? '' : String(set.reps);
  if (field === 'duration') return set.duration == null ? '' : fmtClock(set.duration);
  if (field === 'distance') return set.distance == null ? '' : String(toDisplayDistance(set.distance, u));
  return '';
};

function renderDock(we, paused) {
  if (paused) {
    return `<div class="dock"><div class="dock-inner">
      <button class="btn btn-primary btn-lg btn-block" data-action="w-pause">${icon('play')} Resume workout</button>
    </div></div>`;
  }
  const ex = getExercise(we.exerciseId);
  const set = W.selectedSet(we);
  const u = units();
  const rest = renderRest();

  if (!set) {
    const next = W.nextIncompleteAfter(we);
    return `<div class="dock"><div class="dock-inner">
      ${rest}
      <div class="dock-label"><span class="what">${icon('check')} <strong>${esc(ex.name)}</strong> · all ${plural(we.sets.length, 'set')} done</span></div>
      <div class="dock-actions">
        <button class="btn btn-lg" data-action="w-add-set" data-we="${we.id}">${icon('plus')} Add set</button>
        ${
          next
            ? `<button class="btn btn-lg btn-primary" data-action="w-current" data-we="${next.id}">Next: ${esc(getExercise(next.exerciseId).name)}</button>`
            : `<button class="btn btn-lg btn-primary" data-action="w-finish">Finish workout</button>`
        }
      </div>
    </div></div>`;
  }

  const idx = we.sets.indexOf(set) + 1;
  let steppers;
  if (ex.metric === 'duration') {
    steppers = `<div class="steppers single">${stepper({ field: 'duration', label: 'Time', unit: 'Time (m:ss)', value: fieldValue(set, 'duration'), mode: 'numeric', placeholder: '0:30' })}</div>`;
  } else if (ex.metric === 'distance') {
    steppers = `<div class="steppers">
      ${stepper({ field: 'distance', label: `Distance in ${distanceUnit(u)}`, unit: distanceUnit(u), value: fieldValue(set, 'distance') })}
      ${stepper({ field: 'duration', label: 'Time', unit: 'Time (m:ss)', value: fieldValue(set, 'duration'), mode: 'numeric', placeholder: '0:00' })}
    </div>`;
  } else {
    steppers = `<div class="steppers">
      ${stepper({ field: 'weight', label: ex.weighted ? `Weight in ${weightUnit(u)}` : `Added weight in ${weightUnit(u)}`, unit: ex.weighted ? weightUnit(u) : `+${weightUnit(u)}`, value: fieldValue(set, 'weight'), placeholder: ex.weighted ? '0' : 'BW' })}
      ${stepper({ field: 'reps', label: 'Reps', unit: 'Reps', value: fieldValue(set, 'reps'), mode: 'numeric' })}
    </div>`;
  }

  return `<div class="dock" data-we="${we.id}" data-set="${set.id}"><div class="dock-inner">
    ${rest}
    <div class="dock-label">
      <span class="what"><strong>${esc(ex.name)}</strong> · ${set.done ? `Editing set ${idx}` : `Set ${idx} of ${we.sets.length}`}</span>
      ${!state.active.rest ? `<button class="icon-btn" data-action="rest-start" data-we="${we.id}" aria-label="Start rest timer now">${icon('timer')}</button>` : ''}
      <button class="icon-btn" data-action="w-remove-set" aria-label="Remove set ${idx}">${icon('trash')}</button>
    </div>
    ${steppers}
    <div class="dock-actions">
      ${
        set.done
          ? `<button class="btn btn-lg" data-action="w-uncomplete">Mark not done</button>
             <button class="btn btn-lg btn-primary" data-action="w-deselect">${icon('check')} Done editing</button>`
          : `<button class="btn btn-lg btn-primary" data-action="w-complete">${icon('check')} Complete set ${idx}</button>`
      }
    </div>
  </div></div>`;
}

let revealSelected = false;

// Keep the set being logged visible above the dock after it changes.
function revealRow() {
  const row = document.querySelector('.set-row.is-selected') || document.querySelector('.ex-card.is-current');
  if (!row) return;
  const dockH = document.querySelector('.dock')?.offsetHeight || 0;
  const nav = window.innerWidth >= 900 ? 0 : document.getElementById('tabbar').offsetHeight;
  const limit = window.innerHeight - dockH - nav - 12;
  const r = row.getBoundingClientRect();
  if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit, behavior: 'smooth' });
  else if (r.top < 72) window.scrollBy({ top: r.top - 72, behavior: 'smooth' });
}

function mountDock(viewEl, dockEl) {
  if (revealSelected) {
    revealSelected = false;
    requestAnimationFrame(revealRow);
  }
  dockEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('input[data-field]')) return;
    e.preventDefault();
    commitField(e.target);
    const inputs = [...dockEl.querySelectorAll('input[data-field]')];
    const i = inputs.indexOf(e.target);
    if (i < inputs.length - 1) inputs[i + 1].focus();
    else {
      e.target.blur();
      dockEl.querySelector('[data-action="w-complete"], [data-action="w-deselect"]')?.click();
    }
  });
}

/* ---------- Field editing (no re-render while typing) ---------- */

function dockTarget() {
  const dock = document.querySelector('.dock[data-we]');
  if (!dock) return null;
  const we = W.findWe(dock.dataset.we);
  const set = we?.sets.find((s) => s.id === dock.dataset.set);
  return set ? { we, set, ex: getExercise(we.exerciseId) } : null;
}

function parseDuration(raw) {
  const s = String(raw).trim();
  if (!s) return null;
  if (s.includes(':')) {
    const parts = s.split(':').map((p) => Number(p || 0));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
    const sec = parts.reduce((acc, n) => acc * 60 + n, 0);
    return Math.min(86400, Math.round(sec));
  }
  return parseNum(s, { min: 0, max: 86400, integer: true }) ?? undefined;
}

function parseField(field, raw) {
  const u = units();
  if (field === 'duration') return parseDuration(raw);
  if (String(raw).trim() === '') return null;
  if (field === 'reps') return parseNum(raw, { min: 0, max: 999, integer: true }) ?? undefined;
  if (field === 'weight') {
    const v = parseNum(raw, { min: 0, max: u === 'lb' ? 2200 : 1000 });
    return v == null ? undefined : fromDisplayWeight(v, u);
  }
  if (field === 'distance') {
    const v = parseNum(raw, { min: 0, max: 1000 });
    return v == null ? undefined : fromDisplayDistance(v, u);
  }
}

function refreshRowText(t) {
  const el = document.querySelector(`[data-setval="${t.set.id}"]`);
  if (el) el.textContent = setSummary(t.set, t.ex);
}

function commitField(input) {
  const t = dockTarget();
  if (!t) return;
  const field = input.dataset.field;
  const v = parseField(field, input.value);
  if (v === undefined) {
    input.value = fieldValue(t.set, field); // reject malformed input, restore last good value
    input.setAttribute('aria-invalid', 'true');
    setTimeout(() => input.removeAttribute('aria-invalid'), 1200);
    return;
  }
  W.updateSet(t.we.id, t.set.id, { [field]: v }, { quiet: true });
  input.value = fieldValue(t.set, field);
  refreshRowText(t);
}

export const inputs = {
  'w-field'(input) {
    const t = dockTarget();
    if (!t) return;
    const field = input.dataset.field;
    const v = parseField(field, input.value);
    if (v === undefined) return; // wait for something valid
    W.updateSet(t.we.id, t.set.id, { [field]: v }, { quiet: true });
    refreshRowText(t);
  },
};

export const changes = {
  'w-field-done': commitField,
};

/* ---------- Ticking (clock & rest timer) ---------- */

export function tick() {
  const a = state.active;
  if (!a) return;
  const el = document.querySelector('[data-tick="elapsed"]');
  if (el) el.textContent = fmtClock(W.elapsedMs() / 1000);

  const r = a.rest;
  if (!r) return;
  if (r.finished) {
    if (Date.now() - r.finishedAt > 8000) W.clearRest();
    return;
  }
  if (r.pausedLeft != null || a.pausedAt) return;
  const left = W.restRemainingMs();
  const t = document.querySelector('[data-tick="rest"]');
  if (t) t.textContent = fmtClock(Math.ceil(left / 1000));
  const bar = document.querySelector('[data-tick="rest-bar"]');
  if (bar) bar.style.width = `${Math.min(100, (left / (r.total * 1000)) * 100)}%`;
  if (left <= 0) {
    const overdue = Date.now() - r.endsAt;
    r.finished = true;
    r.finishedAt = Date.now();
    commit('active');
    if (overdue < 3000) {
      beep();
      announce('Rest finished.');
    }
  }
}

/* ---------- Actions ---------- */

function scrollToCurrent() {
  requestAnimationFrame(() => {
    const cur = W.currentWe();
    const el = cur && document.getElementById(`we-${cur.id}`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dockH = document.querySelector('.dock')?.offsetHeight || 0;
    const nav = document.getElementById('tabbar').offsetHeight;
    if (r.top < 70 || r.bottom > window.innerHeight - dockH - nav) {
      el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  });
}

function doComplete(weId, setId) {
  const before = W.currentWe()?.id;
  const we = W.findWe(weId);
  const idx = we.sets.findIndex((s) => s.id === setId) + 1;
  const res = W.completeSet(weId, setId);
  revealSelected = true;
  announce(`Set ${idx} complete.${res.rest ? ` Rest ${fmtRest(res.sec)} started.` : ''}`);
  requestAnimationFrame(() => {
    document.querySelector(`[data-row="${setId}"]`)?.classList.add('just-done');
  });
  if (W.currentWe()?.id !== before) scrollToCurrent();
}

async function finishFlow() {
  const a = state.active;
  if (a.pausedAt) W.resume();
  const pending = W.pendingSetCount();
  const draft = { ...a, endedAt: Date.now(), exercises: a.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })) };
  const t = workoutTotals(draft, getExercise);
  const sheet = openSheet({
    title: 'Finish workout?',
    body: `<div class="stack">
      <dl class="kv">
        <div><dt>Duration</dt><dd>${fmtDuration(W.elapsedMs())}</dd></div>
        <div><dt>Sets</dt><dd>${t.sets}</dd></div>
        <div><dt>Volume</dt><dd>${fmtVolume(t.volume, units())}</dd></div>
      </dl>
      ${pending ? `<div class="notice">${icon('info')}<span>${plural(pending, 'unfinished set')} won't be saved. Only completed sets go into your history.</span></div>` : ''}
      ${!t.sets ? `<div class="notice">${icon('info')}<span>You haven't completed any sets yet, so there's nothing to save.</span></div>` : ''}
      <label class="field"><span class="field-label">Notes (optional)</span>
        <textarea class="textarea" id="finish-notes" maxlength="500" placeholder="How did it go?"></textarea></label>
      <button class="btn btn-danger-text" data-discard>${icon('trash')} Discard workout</button>
    </div>`,
    footer: `<button class="btn" data-close>Keep going</button>
      <button class="btn btn-primary" data-save ${t.sets ? '' : 'disabled'}>Save workout</button>`,
    onMount(panel, entry) {
      panel.querySelector('[data-save]').addEventListener('click', () => {
        const saved = W.finish(panel.querySelector('#finish-notes').value);
        entry.close(true);
        if (saved) {
          navigate(`/log/${saved.id}`);
          toast('Workout saved to History');
        }
      });
      panel.querySelector('[data-discard]').addEventListener('click', async () => {
        entry.close(null);
        discardFlow();
      });
    },
  });
  return sheet.done;
}

async function discardFlow() {
  const ok = await confirmDialog({
    title: 'Discard this workout?',
    message: 'All sets logged in this session will be deleted. This can’t be undone.',
    confirmLabel: 'Discard',
    destructive: true,
  });
  if (ok) {
    W.discard();
    toast('Workout discarded');
    navigate('/home');
  }
}

function openNotes(we) {
  const ex = getExercise(we.exerciseId);
  openSheet({
    title: `Notes · ${ex.name}`,
    body: `<label class="field"><span class="field-label">Notes for this session</span>
      <textarea class="textarea" id="ex-notes" maxlength="300" placeholder="e.g. seat height 4, narrow grip" autofocus>${esc(we.notes)}</textarea></label>`,
    footer: `<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Save</button>`,
    onMount(panel, entry) {
      panel.querySelector('[data-save]').addEventListener('click', () => {
        W.setExerciseNotes(we.id, panel.querySelector('#ex-notes').value.trim());
        entry.close(true);
      });
    },
  });
}

export const REST_OPTIONS = [30, 45, 60, 90, 120, 150, 180, 240, 300];

export async function pickRest(current, title = 'Rest between sets') {
  const key = await actionSheet({
    title,
    actions: [
      ...REST_OPTIONS.map((s) => ({ key: String(s), label: fmtRest(s), hint: s === current ? 'Current' : '' })),
      { key: '0', label: 'No rest timer', hint: current === 0 ? 'Current' : '' },
    ],
  });
  return key == null ? null : Number(key);
}

function openReorder() {
  const draw = (panel) => {
    const list = state.active.exercises;
    panel.querySelector('.panel-body').innerHTML = `<div role="list">${list
      .map(
        (we, i) => `<div class="reorder-row" role="listitem">
          <span class="title">${i + 1}. ${esc(getExercise(we.exerciseId).name)}</span>
          <button class="icon-btn" data-move="${we.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(getExercise(we.exerciseId).name)} up">${icon('up')}</button>
          <button class="icon-btn" data-move="${we.id}" data-dir="1" ${i === list.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(getExercise(we.exerciseId).name)} down">${icon('down')}</button>
        </div>`,
      )
      .join('')}</div>`;
  };
  openSheet({
    title: 'Reorder exercises',
    body: '',
    footer: '<button class="btn btn-primary" data-close>Done</button>',
    onMount(panel) {
      draw(panel);
      panel.addEventListener('click', (e) => {
        const b = e.target.closest('[data-move]');
        if (!b) return;
        W.moveExercise(b.dataset.move, Number(b.dataset.dir));
        draw(panel);
        panel.querySelector(`[data-move="${b.dataset.move}"][data-dir="${b.dataset.dir}"]:not([disabled])`)?.focus() ||
          panel.querySelector(`[data-move="${b.dataset.move}"]:not([disabled])`)?.focus();
      });
    },
  });
}

export function addExercisesFlow() {
  openPicker({
    title: 'Add exercises',
    onConfirm(ids) {
      W.addExercises(ids);
      scrollToCurrent();
    },
  });
}

export const actions = {
  ...routineListActions,

  async 'w-rename'() {
    const v = await promptDialog({ title: 'Rename workout', label: 'Workout name', value: state.active.name });
    if (v) W.rename(v);
  },
  'w-pause'() {
    if (state.active.pausedAt) W.resume();
    else W.pause();
  },
  'w-finish': finishFlow,
  async 'w-more'() {
    const key = await actionSheet({
      title: state.active.name,
      actions: [
        { key: 'add', label: 'Add exercise', icon: 'plus' },
        { key: 'reorder', label: 'Reorder exercises', icon: 'reorder', disabled: state.active.exercises.length < 2 },
        { key: 'rename', label: 'Rename workout', icon: 'edit' },
        { key: 'discard', label: 'Discard workout', icon: 'trash', destructive: true },
      ],
    });
    if (key === 'add') addExercisesFlow();
    if (key === 'reorder') openReorder();
    if (key === 'rename') actions['w-rename']();
    if (key === 'discard') discardFlow();
  },
  'w-add': addExercisesFlow,
  'w-reorder': openReorder,
  'w-current'(el) {
    W.setCurrent(el.dataset.we);
    scrollToCurrent();
  },
  'w-select'(el) {
    revealSelected = true;
    W.selectSet(el.dataset.we, el.dataset.set);
  },
  'w-toggle'(el) {
    const we = W.findWe(el.dataset.we);
    const set = we?.sets.find((s) => s.id === el.dataset.set);
    if (!set) return;
    if (set.done) W.uncompleteSet(we.id, set.id);
    else doComplete(we.id, set.id);
  },
  'w-complete'() {
    const active = document.activeElement;
    if (active?.matches?.('.dock input')) commitField(active);
    const t = dockTarget();
    if (t) doComplete(t.we.id, t.set.id);
  },
  'w-uncomplete'() {
    const t = dockTarget();
    if (t) W.uncompleteSet(t.we.id, t.set.id);
  },
  'w-deselect'() {
    const active = document.activeElement;
    if (active?.matches?.('.dock input')) commitField(active);
    W.clearSelection();
  },
  'w-adj'(el) {
    const t = dockTarget();
    if (!t) return;
    const field = el.dataset.field;
    const dir = Number(el.dataset.dir);
    const u = units();
    const s = t.set;
    let patch;
    if (field === 'weight') {
      const step = weightStep(u);
      const cur = toDisplayWeight(s.weight ?? 0, u);
      const next = Math.max(0, Math.round((cur + dir * step) / step) * step);
      patch = { weight: fromDisplayWeight(next, u) };
    } else if (field === 'reps') patch = { reps: Math.max(0, (s.reps ?? 0) + dir) };
    else if (field === 'duration') patch = { duration: Math.max(0, (s.duration ?? 0) + dir * (t.ex.metric === 'distance' ? 30 : 5)) };
    else if (field === 'distance') {
      const step = 0.1;
      const cur = toDisplayDistance(s.distance ?? 0, u);
      patch = { distance: fromDisplayDistance(Math.max(0, Math.round((cur + dir * step) * 10) / 10), u) };
    }
    W.updateSet(t.we.id, s.id, patch, { quiet: true });
    const input = document.getElementById(`dock-${field}`);
    if (input) input.value = fieldValue(s, field);
    refreshRowText(t);
  },
  'w-add-set'(el) {
    revealSelected = true;
    W.addSet(el.dataset.we);
  },
  'w-remove-set'() {
    const t = dockTarget();
    if (!t) return;
    const backup = { ...t.set };
    const pos = t.we.sets.indexOf(t.set);
    W.removeSet(t.we.id, t.set.id);
    toast(`Set ${pos + 1} removed`, {
      actionLabel: 'Undo',
      onAction() {
        const we = W.findWe(t.we.id);
        if (!we) return;
        we.sets.splice(pos, 0, backup);
        commit('active');
      },
    });
  },
  async 'w-rest-time'(el) {
    const we = W.findWe(el.dataset.we);
    const v = await pickRest(we.restSec ?? state.settings.defaultRest);
    if (v != null) W.setExerciseRest(we.id, v);
  },
  async 'w-ex-menu'(el) {
    const we = W.findWe(el.dataset.we);
    if (!we) return;
    const list = state.active.exercises;
    const i = list.indexOf(we);
    const ex = getExercise(we.exerciseId);
    const key = await actionSheet({
      title: ex.name,
      actions: [
        { key: 'notes', label: we.notes ? 'Edit note' : 'Add note', icon: 'note' },
        { key: 'rest', label: 'Rest time', icon: 'timer', hint: we.restSec === 0 ? 'Off' : fmtRest(we.restSec ?? state.settings.defaultRest) },
        we.supersetId
          ? { key: 'unlink', label: 'Remove from superset', icon: 'link' }
          : { key: 'link', label: 'Superset with next exercise', icon: 'link', disabled: i === list.length - 1 },
        { key: 'up', label: 'Move up', icon: 'up', disabled: i === 0 },
        { key: 'down', label: 'Move down', icon: 'down', disabled: i === list.length - 1 },
        { key: 'progress', label: 'View progress', icon: 'chart' },
        { key: 'remove', label: 'Remove exercise', icon: 'trash', destructive: true },
      ],
    });
    if (key === 'notes') openNotes(we);
    if (key === 'rest') actions['w-rest-time'](el);
    if (key === 'link') W.linkWithNext(we.id) && toast('Superset created — sets alternate, rest comes after each round');
    if (key === 'unlink') W.unlinkSuperset(we.id);
    if (key === 'up') W.moveExercise(we.id, -1);
    if (key === 'down') W.moveExercise(we.id, 1);
    if (key === 'progress') navigate(`/progress/${we.exerciseId}`);
    if (key === 'remove') {
      const logged = we.sets.some((s) => s.done);
      if (logged) {
        const ok = await confirmDialog({
          title: `Remove ${ex.name}?`,
          message: 'Its completed sets will be removed from this workout.',
          confirmLabel: 'Remove',
          destructive: true,
        });
        if (!ok) return;
      }
      W.removeExercise(we.id);
    }
  },
  'rest-start'(el) {
    const we = W.findWe(el.dataset.we);
    W.beginRest((we?.restSec || state.settings.defaultRest), we?.id);
  },
  'rest-add'(el) {
    W.addRest(Number(el.dataset.delta));
  },
  'rest-pause'() {
    W.toggleRestPause();
  },
  'rest-skip'() {
    W.clearRest();
  },
};

