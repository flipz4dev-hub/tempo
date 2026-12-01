// Routines: list (Workout tab when idle), editor, and starting workouts.

import {
  state, getRoutine, createRoutine, updateRoutine, duplicateRoutine, deleteRoutine, togglePin,
  routineItem, getExercise,
} from '../state.js';
import * as W from '../workout.js';
import { esc, fmtRest, plural, relativeDay, parseNum } from '../util.js';
import { icon, emptyState, sampleBadge, actionSheet, confirmDialog, promptDialog, toast } from '../ui.js';
import { openPicker, describe } from './picker.js';
import { navigate } from '../app.js';

export function sortedRoutines() {
  return [...state.routines].sort(
    (a, b) => (b.pinned - a.pinned) || ((b.lastUsedAt || 0) - (a.lastUsedAt || 0)) || (b.createdAt - a.createdAt),
  );
}

export async function startWorkoutFlow(routineId = null) {
  if (state.active) {
    const key = await actionSheet({
      title: `“${state.active.name}” is still in progress`,
      actions: [
        { key: 'resume', label: 'Resume current workout', icon: 'play' },
        { key: 'discard', label: 'Discard it and start new', icon: 'trash', destructive: true },
      ],
    });
    if (key === 'resume') return navigate('/workout');
    if (key !== 'discard') return;
    const ok = await confirmDialog({
      title: 'Discard current workout?',
      message: 'Sets logged in the current session will be deleted.',
      confirmLabel: 'Discard and start',
      destructive: true,
    });
    if (!ok) return;
  }
  W.startWorkout(routineId);
  navigate('/workout');
}

export const routineSubline = (r) =>
  [plural(r.exercises.length, 'exercise'), r.lastUsedAt ? `Last done ${relativeDay(r.lastUsedAt).toLowerCase()}` : 'Not done yet']
    .join(' · ');

export function routineRow(r) {
  return `<li class="list-row">
    <a class="grow" href="#/routine/${r.id}" style="color:inherit;text-decoration:none;min-height:44px;display:block" aria-label="Edit ${esc(r.name)}">
      <div class="title">${r.pinned ? `<span aria-label="Pinned">${icon('pin', 'tiny-icon')}</span> ` : ''}${esc(r.name)} ${r.isSample ? sampleBadge() : ''}</div>
      <div class="sub">${esc(routineSubline(r))}</div>
    </a>
    <button class="btn btn-sm btn-primary" data-action="r-start" data-id="${r.id}" aria-label="Start ${esc(r.name)}">${icon('play')} Start</button>
    <button class="icon-btn" data-action="r-menu" data-id="${r.id}" aria-label="More options for ${esc(r.name)}">${icon('more')}</button>
  </li>`;
}

export function renderRoutineList() {
  const list = sortedRoutines();
  return {
    title: 'Workout',
    html: `
      <header class="topbar"><h1 class="topbar-title">Workout</h1></header>
      <div class="hero-start">
        <button class="btn btn-primary btn-lg btn-block" data-action="r-start-empty">${icon('plus')} Start empty workout</button>
      </div>
      <section class="section" aria-labelledby="routines-h">
        <div class="section-head"><h2 class="section-title" id="routines-h">Routines</h2>
          <button class="btn btn-sm" data-action="r-new">${icon('plus')} New routine</button></div>
        ${
          list.length
            ? `<ul class="list">${list.map(routineRow).join('')}</ul>`
            : emptyState({
                iconName: 'dumbbell',
                title: 'No routines yet',
                text: 'Save the workouts you repeat so you can start them in one tap.',
                action: `<button class="btn btn-primary" data-action="r-new">${icon('plus')} Create a routine</button>`,
              })
        }
      </section>
      <section class="section">
        <a class="list-row" href="#/exercises"><span class="grow"><span class="title">Exercise library</span><br><span class="sub">Browse exercises or add your own</span></span><span class="chev">${icon('chevron')}</span></a>
      </section>`,
  };
}

export const routineListActions = {
  'r-start'(el) {
    startWorkoutFlow(el.dataset.id);
  },
  'r-start-empty'() {
    startWorkoutFlow(null);
  },
  async 'r-new'() {
    const name = await promptDialog({ title: 'New routine', label: 'Routine name', placeholder: 'e.g. Upper body', confirmLabel: 'Create' });
    if (!name) return;
    const r = createRoutine(name);
    navigate(`/routine/${r.id}`);
  },
  async 'r-menu'(el) {
    const r = getRoutine(el.dataset.id);
    if (!r) return;
    const key = await actionSheet({
      title: r.name,
      actions: [
        { key: 'start', label: 'Start workout', icon: 'play' },
        { key: 'edit', label: 'Edit', icon: 'edit' },
        { key: 'rename', label: 'Rename', icon: 'edit' },
        { key: 'pin', label: r.pinned ? 'Unpin' : 'Pin to Home', icon: 'pin' },
        { key: 'dup', label: 'Duplicate', icon: 'copy' },
        { key: 'delete', label: 'Delete', icon: 'trash', destructive: true },
      ],
    });
    routineMenu(key, r);
  },
};

async function routineMenu(key, r) {
  if (key === 'start') startWorkoutFlow(r.id);
  if (key === 'edit') navigate(`/routine/${r.id}`);
  if (key === 'rename') {
    const v = await promptDialog({ title: 'Rename routine', label: 'Routine name', value: r.name });
    if (v) updateRoutine(r.id, (x) => (x.name = v));
  }
  if (key === 'pin') togglePin(r.id);
  if (key === 'dup') {
    const c = duplicateRoutine(r.id);
    toast(`Created “${c.name}”`);
  }
  if (key === 'delete') {
    const ok = await confirmDialog({
      title: `Delete “${r.name}”?`,
      message: 'Workouts you logged with it stay in your history.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) {
      deleteRoutine(r.id);
      toast('Routine deleted');
      if (location.hash.startsWith('#/routine/')) navigate('/workout');
    }
  }
}

/* ---------- Editor ---------- */

const restOptions = (cur) =>
  [30, 45, 60, 90, 120, 150, 180, 240, 300, 0]
    .map((s) => `<option value="${s}" ${s === cur ? 'selected' : ''}>${s ? fmtRest(s) : 'Off'}</option>`)
    .join('');

function itemCard(r, item, i) {
  const ex = getExercise(item.exerciseId);
  const n = r.exercises.length;
  const repsField =
    ex.metric === 'reps'
      ? `<div class="field"><span class="field-label">Reps</span>
          <div class="range-inputs">
            <input class="input num" inputmode="numeric" aria-label="Minimum reps" value="${item.repMin ?? ''}" data-change="ri-field" data-field="repMin" data-id="${item.id}" data-fkey="rmin-${item.id}">
            <span class="muted">–</span>
            <input class="input num" inputmode="numeric" aria-label="Maximum reps" value="${item.repMax ?? ''}" data-change="ri-field" data-field="repMax" data-id="${item.id}" data-fkey="rmax-${item.id}">
          </div></div>`
      : ex.metric === 'duration'
        ? `<label class="field"><span class="field-label">Target (sec)</span>
            <input class="input num" inputmode="numeric" value="${item.target?.duration ?? ''}" data-change="ri-field" data-field="duration" data-id="${item.id}" data-fkey="dur-${item.id}"></label>`
        : `<div class="field"><span class="field-label">Target</span><span class="muted small" style="padding-top:12px">Log distance & time</span></div>`;
  return `<li class="ri-card">
    <div class="ri-head">
      <div class="title">${esc(ex.name)}<div class="tiny muted" style="font-weight:500">${esc(describe(ex))}</div></div>
      <button class="icon-btn" data-action="ri-move" data-id="${item.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(ex.name)} up">${icon('up')}</button>
      <button class="icon-btn" data-action="ri-move" data-id="${item.id}" data-dir="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Move ${esc(ex.name)} down">${icon('down')}</button>
      <button class="icon-btn" data-action="ri-remove" data-id="${item.id}" aria-label="Remove ${esc(ex.name)}">${icon('trash')}</button>
    </div>
    <div class="ri-grid">
      <div class="field"><span class="field-label">Sets</span>
        <div class="mini-stepper">
          <button data-action="ri-sets" data-id="${item.id}" data-dir="-1" aria-label="Fewer sets" ${item.sets <= 1 ? 'disabled' : ''}>${icon('minus')}</button>
          <span aria-live="polite">${item.sets}</span>
          <button data-action="ri-sets" data-id="${item.id}" data-dir="1" aria-label="More sets" ${item.sets >= 10 ? 'disabled' : ''}>${icon('plus')}</button>
        </div></div>
      ${repsField}
      <label class="field"><span class="field-label">Rest</span>
        <select class="select" data-change="ri-field" data-field="restSec" data-id="${item.id}">${restOptions(item.restSec)}</select></label>
    </div>
    <input class="input" placeholder="Note (optional), e.g. seat height 4" maxlength="200" aria-label="Note for ${esc(ex.name)}"
      value="${esc(item.notes)}" data-change="ri-field" data-field="notes" data-id="${item.id}" data-fkey="note-${item.id}">
  </li>`;
}

export function render({ id }) {
  const r = getRoutine(id);
  if (!r) {
    return {
      title: 'Routine',
      html: `<header class="topbar"><a class="icon-btn" href="#/workout" aria-label="Back">${icon('back')}</a><h1 class="topbar-title sm">Routine not found</h1></header>
        ${emptyState({ iconName: 'info', title: 'This routine no longer exists', text: 'It may have been deleted.', action: '<a class="btn" href="#/workout">Back to routines</a>' })}`,
    };
  }
  return {
    title: r.name,
    html: `
      <header class="topbar">
        <a class="icon-btn" href="#/workout" aria-label="Back to routines">${icon('back')}</a>
        <h1 class="topbar-title sm">Edit routine</h1>
        <button class="icon-btn" data-action="r-edit-menu" data-id="${r.id}" aria-label="More options">${icon('more')}</button>
      </header>
      ${r.isSample ? `<div class="notice" style="margin-bottom:14px">${icon('info')}<span>This is an <strong>example routine</strong>. Any change makes it yours, so removing example data won’t delete it.</span></div>` : ''}
      <div class="stack">
        <label class="field"><span class="field-label">Name</span>
          <input class="input" value="${esc(r.name)}" maxlength="60" data-change="r-name" data-id="${r.id}" data-fkey="r-name" autocomplete="off"></label>
        <label class="field"><span class="field-label">Notes</span>
          <textarea class="textarea" maxlength="400" data-change="r-notes" data-id="${r.id}" data-fkey="r-notes" placeholder="Optional">${esc(r.notes || '')}</textarea></label>
        <label class="switch-row is-toggle card tight">
          <span class="grow"><strong>Pin to Home</strong><br><span class="small muted">Quick-start it from the Home screen</span></span>
          <span class="switch"><input type="checkbox" role="switch" ${r.pinned ? 'checked' : ''} data-change="r-pin" data-id="${r.id}"><span class="track" aria-hidden="true"></span></span>
        </label>
      </div>
      <section class="section">
        <div class="section-head"><h2 class="section-title">Exercises</h2></div>
        ${
          r.exercises.length
            ? `<ul class="list">${r.exercises.map((it, i) => itemCard(r, it, i)).join('')}</ul>`
            : emptyState({ iconName: 'dumbbell', title: 'No exercises yet', text: 'Add exercises and set targets for sets, reps and rest.' })
        }
        <button class="btn btn-block" style="margin-top:12px" data-action="r-add-ex" data-id="${r.id}">${icon('plus')} Add exercises</button>
      </section>
      <div class="section">
        <button class="btn btn-primary btn-lg btn-block" data-action="r-start" data-id="${r.id}" ${r.exercises.length ? '' : 'disabled'}>${icon('play')} Start this routine</button>
        <p class="tiny muted" style="text-align:center;margin-top:8px">Changes save automatically.</p>
      </div>`,
  };
}

const findItem = (r, id) => r.exercises.find((e) => e.id === id);
const routineIdFromHash = () => decodeURIComponent(location.hash.split('/')[2] || '');

export const actions = {
  ...routineListActions,
  async 'r-edit-menu'(el) {
    const r = getRoutine(el.dataset.id);
    const key = await actionSheet({
      title: r.name,
      actions: [
        { key: 'start', label: 'Start workout', icon: 'play', disabled: !r.exercises.length },
        { key: 'dup', label: 'Duplicate', icon: 'copy' },
        { key: 'delete', label: 'Delete routine', icon: 'trash', destructive: true },
      ],
    });
    routineMenu(key, r);
  },
  'r-add-ex'(el) {
    const id = el.dataset.id;
    openPicker({
      title: 'Add to routine',
      onConfirm(ids) {
        updateRoutine(id, (r) => r.exercises.push(...ids.map(routineItem)));
      },
    });
  },
  'ri-move'(el) {
    updateRoutine(routineIdFromHash(), (r) => {
      const i = r.exercises.findIndex((e) => e.id === el.dataset.id);
      const j = i + Number(el.dataset.dir);
      if (i < 0 || j < 0 || j >= r.exercises.length) return;
      [r.exercises[i], r.exercises[j]] = [r.exercises[j], r.exercises[i]];
    });
  },
  'ri-remove'(el) {
    const rid = routineIdFromHash();
    const r = getRoutine(rid);
    const idx = r.exercises.findIndex((e) => e.id === el.dataset.id);
    const removed = r.exercises[idx];
    updateRoutine(rid, (x) => x.exercises.splice(idx, 1));
    toast(`Removed ${getExercise(removed.exerciseId).name}`, {
      actionLabel: 'Undo',
      onAction: () => updateRoutine(rid, (x) => x.exercises.splice(idx, 0, removed)),
    });
  },
  'ri-sets'(el) {
    updateRoutine(routineIdFromHash(), (r) => {
      const it = findItem(r, el.dataset.id);
      if (it) it.sets = Math.min(10, Math.max(1, it.sets + Number(el.dataset.dir)));
    });
  },
};

export const changes = {
  'r-name'(el) {
    const v = el.value.trim();
    if (!v) {
      el.value = getRoutine(el.dataset.id)?.name || '';
      return;
    }
    updateRoutine(el.dataset.id, (r) => (r.name = v));
  },
  'r-notes'(el) {
    updateRoutine(el.dataset.id, (r) => (r.notes = el.value.trim()));
  },
  'r-pin'(el) {
    updateRoutine(el.dataset.id, (r) => (r.pinned = el.checked), { quiet: true });
  },
  'ri-field'(el) {
    const field = el.dataset.field;
    updateRoutine(routineIdFromHash(), (r) => {
      const it = findItem(r, el.dataset.id);
      if (!it) return;
      if (field === 'notes') it.notes = el.value.trim();
      else if (field === 'restSec') it.restSec = Number(el.value);
      else if (field === 'duration') it.target = { ...(it.target || {}), duration: parseNum(el.value, { min: 1, max: 3600, integer: true }) };
      else {
        const v = parseNum(el.value, { min: 1, max: 100, integer: true });
        it[field] = v;
        if (it.repMin != null && it.repMax != null && it.repMin > it.repMax) {
          if (field === 'repMin') it.repMax = it.repMin;
          else it.repMin = it.repMax;
        }
      }
    });
  },
};
