// Settings & data, plus the exercise library page.

import {
  state, updateSettings, hasSampleData, removeSampleData, loadSampleData, resetAll, importBackup,
  allExercises, deleteCustomExercise, exerciseInUse, getExercise,
} from '../state.js';
import { buildBackup, parseBackup, storageAvailable } from '../storage.js';
import { esc, fmtRest, fmtDate, toDisplayWeight, toDisplayDistance, weightUnit, distanceUnit, plural } from '../util.js';
import { icon, segmented, confirmDialog, toast, emptyState } from '../ui.js';
import { pickRest } from './workout.js';
import { openExerciseDetail, openCreateExercise, describe } from './picker.js';
import { navigate } from '../app.js';

export const APP_VERSION = '1.0.1';

const toggle = (key, label, sub = '') => `<label class="switch-row is-toggle">
    <span class="grow"><strong>${label}</strong>${sub ? `<br><span class="small muted">${sub}</span>` : ''}</span>
    <span class="switch"><input type="checkbox" role="switch" ${state.settings[key] ? 'checked' : ''} data-change="s-toggle" data-key="${key}"><span class="track" aria-hidden="true"></span></span>
  </label>`;

export function render(params) {
  if (params.page === 'exercises') return renderLibrary();
  const s = state.settings;
  const offline = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const sample = hasSampleData();

  return {
    title: 'Settings',
    html: `
      <header class="topbar"><h1 class="topbar-title">Settings</h1></header>

      <section class="section card stack">
        <h2 class="section-title">Units</h2>
        ${segmented('s-units', [{ value: 'kg', label: 'Metric (kg, km)' }, { value: 'lb', label: 'Imperial (lb, mi)' }], s.units, 'Units')}
        <p class="tiny muted">Changes how numbers are shown. Your logged data is converted, not changed.</p>
      </section>

      <section class="section card stack">
        <h2 class="section-title">Theme</h2>
        ${segmented('s-theme', [{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], s.theme, 'Theme')}
      </section>

      <section class="section card">
        <h2 class="section-title">Rest timer</h2>
        <div class="switch-row">
          <span><strong>Default rest</strong><br><span class="small muted">Used for new exercises</span></span>
          <button class="btn btn-sm" data-action="s-rest" aria-label="Default rest: ${fmtRest(s.defaultRest)}. Change">${icon('timer')} ${fmtRest(s.defaultRest)}</button>
        </div>
        ${toggle('autoRest', 'Start automatically', 'After you complete a set')}
        ${toggle('restSound', 'Sound when rest ends', 'Plays only while Tempo is open on screen')}
      </section>

      <section class="section card">
        <h2 class="section-title">Home</h2>
        ${toggle('showRecovery', 'Show “recently worked” estimate', 'Muscle groups from your last 3 days of logged sets')}
      </section>

      <section class="section">
        <a class="list-row" href="#/exercises"><span class="grow"><span class="title">Exercise library</span><br><span class="sub">${allExercises().length} exercises · create or remove custom ones</span></span><span class="chev">${icon('chevron')}</span></a>
      </section>

      <section class="section card stack" aria-labelledby="data-h">
        <h2 class="section-title" id="data-h">Your data</h2>
        <p><strong>Everything is stored only on this device</strong>, inside Tempo’s local browser storage. It isn’t synced, uploaded or backed up anywhere.</p>
        <ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:4px">
          <li>Removing Tempo from your Home Screen or clearing Safari website data deletes it.</li>
          <li>Export a backup now and then (save it to Files or iCloud Drive) so you have a copy.</li>
          <li>You can restore a backup on this or another device with “Import backup”.</li>
        </ul>
        <div class="small">
          <div>${icon(storageAvailable() ? 'check' : 'x', 'tiny-icon')} ${storageAvailable() ? 'Saving to this device' : 'Storage is blocked — data will be lost when Tempo closes'}</div>
          <div>${icon(offline ? 'check' : 'info', 'tiny-icon')} ${offline ? 'Available offline' : 'Offline mode turns on after the first visit over HTTPS'}</div>
          <div>${icon(standalone ? 'check' : 'info', 'tiny-icon')} ${standalone ? 'Running from your Home Screen' : 'Tip: in Safari, Share → Add to Home Screen'}</div>
        </div>
        <button class="btn btn-block" data-action="s-export-json">${icon('download')} Export backup (JSON)</button>
        <button class="btn btn-block" data-action="s-export-csv">${icon('download')} Export sets for spreadsheets (CSV)</button>
        <label class="btn btn-block" style="position:relative">${icon('upload')} Import backup
          <input type="file" accept="application/json,.json" data-change="s-import" style="position:absolute;inset:0;opacity:0;cursor:pointer" aria-label="Import backup file"></label>
      </section>

      <section class="section card stack" aria-labelledby="sample-h">
        <h2 class="section-title" id="sample-h">Example data</h2>
        ${
          sample
            ? `<p class="small">Example routines and workouts are loaded and marked <span class="badge badge-sample">Example</span>. They aren’t your training.</p>
               <button class="btn" data-action="s-remove-sample">${icon('trash')} Remove example data</button>`
            : `<p class="small muted">No example data loaded.</p>
               <button class="btn" data-action="s-load-sample">${icon('sparkle')} Load example data</button>`
        }
      </section>

      <section class="section card stack">
        <h2 class="section-title">Reset</h2>
        <p class="small muted">Deletes every workout, routine, custom exercise, measurement and setting on this device.</p>
        <button class="btn btn-danger-text" style="justify-self:start;padding-left:0" data-action="s-reset">${icon('trash')} Erase all Tempo data</button>
      </section>

      <p class="tiny muted" style="text-align:center;margin:24px 0 8px">Tempo ${APP_VERSION} · No account, no tracking, no cloud.</p>`,
  };
}

/* ---------- Library ---------- */

let libQuery = '';
function libraryList() {
  const q = libQuery.trim().toLowerCase();
  const list = allExercises().filter((e) => !q || e.name.toLowerCase().includes(q));
  if (!list.length)
    return emptyState({
      iconName: 'search',
      title: 'No exercises match',
      action: `<button class="btn btn-primary" data-action="lib-create">${icon('plus')} Create “${esc(libQuery)}”</button>`,
    });
  return `<ul class="list">${list
    .map(
      (e) => `<li class="list-row">
        <button class="grow" style="background:none;border:0;text-align:left;padding:0;min-height:44px" data-action="lib-info" data-id="${e.id}">
          <span class="title">${esc(e.name)}</span>${e.custom ? ' <span class="badge">Custom</span>' : ''}<br><span class="sub">${esc(describe(e))}</span></button>
        ${e.custom ? `<button class="icon-btn" data-action="lib-delete" data-id="${e.id}" aria-label="Delete ${esc(e.name)}">${icon('trash')}</button>` : ''}
      </li>`,
    )
    .join('')}</ul>`;
}

function renderLibrary() {
  return {
    title: 'Exercise library',
    html: `<header class="topbar">
        <a class="icon-btn" href="#/settings" aria-label="Back to Settings">${icon('back')}</a>
        <h1 class="topbar-title sm">Exercise library</h1>
        <button class="btn btn-sm" data-action="lib-create">${icon('plus')} New</button>
      </header>
      <div class="searchbox" style="margin-bottom:12px">${icon('search')}<input class="input" type="search" placeholder="Search exercises" aria-label="Search exercises" value="${esc(libQuery)}" data-input="lib-search" autocomplete="off"></div>
      <div id="lib-results">${libraryList()}</div>`,
  };
}

/* ---------- Export ---------- */

async function deliverFile(name, text, type) {
  const blob = new Blob([text], { type });
  try {
    const file = new File([blob], name, { type });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(`Exported ${name}`);
}

const stamp = () => new Date().toISOString().slice(0, 10);

function buildCsv() {
  const u = state.settings.units;
  const cell = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['date', 'start_time', 'workout', 'example_data', 'exercise', 'set', `weight_${weightUnit(u)}`, 'reps', 'duration_sec', `distance_${distanceUnit(u)}`, 'exercise_notes', 'workout_notes']];
  const ws = [...state.workouts].sort((a, b) => a.startedAt - b.startedAt);
  for (const w of ws)
    for (const we of w.exercises)
      we.sets.forEach((s, i) => {
        const d = new Date(w.startedAt);
        rows.push([
          d.toISOString().slice(0, 10), d.toTimeString().slice(0, 5), w.name, w.isSample ? 'yes' : 'no', getExercise(we.exerciseId).name, i + 1,
          s.weight == null ? '' : toDisplayWeight(s.weight, u), s.reps ?? '', s.duration ?? '', s.distance == null ? '' : toDisplayDistance(s.distance, u),
          we.notes || '', w.notes || '',
        ]);
      });
  return rows.map((r) => r.map(cell).join(',')).join('\n');
}

/* ---------- Handlers ---------- */

export const actions = {
  's-units'(el) {
    updateSettings({ units: el.dataset.value });
  },
  's-theme'(el) {
    updateSettings({ theme: el.dataset.value });
  },
  async 's-rest'() {
    const v = await pickRest(state.settings.defaultRest, 'Default rest');
    if (v != null) updateSettings({ defaultRest: v });
  },
  's-export-json'() {
    deliverFile(`tempo-backup-${stamp()}.json`, JSON.stringify(buildBackup(state), null, 2), 'application/json');
  },
  's-export-csv'() {
    if (!state.workouts.length) return toast('No workouts to export yet');
    deliverFile(`tempo-sets-${stamp()}.csv`, buildCsv(), 'text/csv');
  },
  async 's-remove-sample'() {
    const ok = await confirmDialog({
      title: 'Remove example data?',
      message: 'Example routines and workouts will be deleted. Anything you logged or edited yourself stays.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (ok) {
      removeSampleData();
      toast('Example data removed');
    }
  },
  's-load-sample'() {
    loadSampleData();
    toast('Example data loaded');
  },
  async 's-reset'() {
    const ok = await confirmDialog({
      title: 'Erase all Tempo data?',
      message: 'Every workout, routine, measurement and setting on this device will be permanently deleted. Export a backup first if you might want it.',
      confirmLabel: 'Erase everything',
      destructive: true,
    });
    if (!ok) return;
    resetAll();
    toast('All data erased');
    navigate('/home');
  },
  'lib-info'(el) {
    openExerciseDetail(el.dataset.id);
  },
  'lib-create'() {
    openCreateExercise({ name: libQuery }).then((ex) => {
      if (ex) {
        libQuery = '';
        navigate('/exercises');
      }
    });
  },
  async 'lib-delete'(el) {
    const ex = getExercise(el.dataset.id);
    if (exerciseInUse(ex.id)) {
      toast(`“${ex.name}” is used in your workouts or routines, so it can’t be deleted.`, { type: 'error', duration: 5000 });
      return;
    }
    const ok = await confirmDialog({ title: `Delete “${ex.name}”?`, confirmLabel: 'Delete', destructive: true });
    if (ok) deleteCustomExercise(ex.id);
  },
};

export const inputs = {
  'lib-search'(el) {
    libQuery = el.value;
    document.getElementById('lib-results').innerHTML = libraryList();
  },
};

export const changes = {
  's-toggle'(el) {
    updateSettings({ [el.dataset.key]: el.checked }, { quiet: true });
  },
  async 's-import'(el) {
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return toast('That file is too large to be a Tempo backup.', { type: 'error' });
    let data;
    try {
      data = parseBackup(await file.text());
    } catch (err) {
      toast(err.message, { type: 'error', duration: 5000 });
      return;
    }
    const ok = await confirmDialog({
      title: 'Replace data with this backup?',
      message: `The backup has ${plural(data.workouts.length, 'workout')} and ${plural(data.routines.length, 'routine')}. Everything currently on this device will be replaced.`,
      confirmLabel: 'Replace',
      destructive: true,
    });
    if (!ok) return;
    importBackup(data);
    toast('Backup restored');
  },
};

