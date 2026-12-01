// History: workouts list (search & filters), logged exercises, body measurements,
// and the workout detail view.

import {
  state, getExercise, sortedWorkouts, getWorkout, deleteWorkout, routineFromWorkout, updateWorkout,
  addBodyEntry, deleteBodyEntry, getRoutine,
} from '../state.js';
import { workoutTotals, workoutRecords, exerciseSessions, e1rm } from '../stats.js';
import * as W from '../workout.js';
import {
  esc, fmtDate, fmtDayLong, fmtTime, fmtDuration, fmtMonth, fmtVolume, fmtWeight, fmtClock, fmtDistance, plural,
  relativeDay, parseNum, fromDisplayWeight, toDisplayWeight, weightUnit, startOfDay,
} from '../util.js';
import { icon, emptyState, sampleBadge, segmented, confirmDialog, toast, lineChart, bindCharts, badge, promptDialog } from '../ui.js';
import { setSummary } from './workout.js';
import { startWorkoutFlow } from './routines.js';
import { navigate } from '../app.js';

const filters = { q: '', routine: '', range: 'all', exQ: '' };
const u = () => state.settings.units;

export function render(params) {
  if (params.logId) return renderLog(params.logId);
  const tab = params.query.tab || 'workouts';
  const body =
    tab === 'exercises' ? renderExercisesTab() : tab === 'body' ? renderBodyTab() : renderWorkoutsTab();
  return {
    title: 'History',
    html: `<header class="topbar"><h1 class="topbar-title">History</h1></header>
      ${segmented('h-tab', [
        { value: 'workouts', label: 'Workouts' },
        { value: 'exercises', label: 'Exercises' },
        { value: 'body', label: 'Body' },
      ], tab, 'History section')}
      ${body}`,
  };
}

/* ---------- Workouts ---------- */

function filteredWorkouts() {
  const q = filters.q.trim().toLowerCase();
  const now = Date.now();
  const since =
    filters.range === '30' ? now - 30 * 86400000 : filters.range === '90' ? now - 90 * 86400000 : filters.range === 'year' ? new Date(new Date().getFullYear(), 0, 1).getTime() : 0;
  return sortedWorkouts().filter((w) => {
    if (w.startedAt < since) return false;
    if (filters.routine === '__none' && w.routineId) return false;
    if (filters.routine && filters.routine !== '__none' && w.routineId !== filters.routine) return false;
    if (!q) return true;
    return (
      w.name.toLowerCase().includes(q) ||
      (w.notes || '').toLowerCase().includes(q) ||
      w.exercises.some((e) => getExercise(e.exerciseId).name.toLowerCase().includes(q))
    );
  });
}

function workoutCard(w) {
  const t = workoutTotals(w, getExercise);
  return `<a class="card wk-card" href="#/log/${w.id}" style="margin-bottom:8px">
    <div class="row"><div class="grow">
      <div class="title">${esc(w.name)} ${w.isSample ? sampleBadge() : ''}</div>
      <div class="meta">${fmtDayLong(w.startedAt)} · ${fmtDuration(t.durationMs)} · ${plural(t.sets, 'set')}${t.volume ? ` · ${fmtVolume(t.volume, u())}` : ''}</div>
    </div><span class="chev muted">${icon('chevron')}</span></div>
    <div class="exlist">${esc(w.exercises.map((e) => getExercise(e.exerciseId).name).join(', '))}</div>
  </a>`;
}

function workoutResults() {
  const list = filteredWorkouts();
  if (!state.workouts.length)
    return emptyState({
      iconName: 'history',
      title: 'No workouts yet',
      text: 'Finished workouts appear here with every set you logged.',
      action: `<button class="btn btn-primary" data-action="h-start">${icon('plus')} Start a workout</button>`,
    });
  if (!list.length)
    return emptyState({
      iconName: 'search',
      title: 'No workouts match',
      text: 'Try a different search or date range.',
      action: '<button class="btn" data-action="h-clear">Clear filters</button>',
    });
  let html = `<p class="sr-only" role="status">${plural(list.length, 'workout')}</p>`;
  let month = '';
  for (const w of list) {
    const m = fmtMonth(w.startedAt);
    if (m !== month) {
      month = m;
      html += `<h2 class="month-head">${m}</h2>`;
    }
    html += workoutCard(w);
  }
  return html;
}

function renderWorkoutsTab() {
  const routineIds = [...new Set(state.workouts.map((w) => w.routineId).filter(Boolean))];
  const names = routineIds.map((id) => {
    const w = state.workouts.find((x) => x.routineId === id);
    return [id, getRoutine(id)?.name || w.routineName || w.name];
  });
  return `<div style="margin-top:12px">
      <div class="searchbox">${icon('search')}<input class="input" type="search" placeholder="Search workouts or exercises" aria-label="Search workouts"
        value="${esc(filters.q)}" data-input="h-search" autocomplete="off"></div>
      <div class="filter-row">
        <select class="select" aria-label="Filter by routine" data-change="h-routine">
          <option value="">All routines</option>
          ${names.map(([id, n]) => `<option value="${id}" ${filters.routine === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}
          <option value="__none" ${filters.routine === '__none' ? 'selected' : ''}>No routine</option>
        </select>
        <select class="select" aria-label="Date range" data-change="h-range">
          ${[['all', 'All time'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['year', 'This year']]
            .map(([v, l]) => `<option value="${v}" ${filters.range === v ? 'selected' : ''}>${l}</option>`)
            .join('')}
        </select>
      </div>
    </div>
    <div id="h-results">${workoutResults()}</div>`;
}

/* ---------- Exercises ---------- */

function exerciseResults() {
  const byEx = new Map();
  for (const w of state.workouts)
    for (const we of w.exercises) {
      if (!we.sets.some((s) => s.done)) continue;
      const cur = byEx.get(we.exerciseId) || { count: 0, last: 0, seen: new Set() };
      if (!cur.seen.has(w.id)) cur.count++, cur.seen.add(w.id);
      cur.last = Math.max(cur.last, w.startedAt);
      byEx.set(we.exerciseId, cur);
    }
  const q = filters.exQ.trim().toLowerCase();
  const rows = [...byEx.entries()]
    .map(([id, v]) => ({ ex: getExercise(id), ...v }))
    .filter((r) => !q || r.ex.name.toLowerCase().includes(q))
    .sort((a, b) => b.last - a.last);
  if (!byEx.size) return emptyState({ iconName: 'chart', title: 'Nothing logged yet', text: 'Exercises you log will be listed here with their progress.' });
  if (!rows.length) return emptyState({ iconName: 'search', title: 'No logged exercises match', action: '<button class="btn" data-action="h-clear-ex">Clear search</button>' });
  return `<ul class="list">${rows
    .map(
      (r) => `<li><a class="list-row" href="#/progress/${encodeURIComponent(r.ex.id)}">
        <span class="grow"><span class="title">${esc(r.ex.name)}</span><br><span class="sub">${plural(r.count, 'session')} · last ${relativeDay(r.last).toLowerCase()}</span></span>
        <span class="chev">${icon('chevron')}</span></a></li>`,
    )
    .join('')}</ul>`;
}

function renderExercisesTab() {
  return `<div style="margin:12px 0">
      <div class="searchbox">${icon('search')}<input class="input" type="search" placeholder="Search logged exercises" aria-label="Search logged exercises"
        value="${esc(filters.exQ)}" data-input="h-ex-search" autocomplete="off"></div></div>
    <div id="h-ex-results">${exerciseResults()}</div>`;
}

/* ---------- Body ---------- */

const lenUnit = () => (u() === 'lb' ? 'in' : 'cm');
const toDisplayLen = (cm) => (cm == null ? null : Math.round((u() === 'lb' ? cm / 2.54 : cm) * 10) / 10);
const fromDisplayLen = (v) => (v == null ? null : u() === 'lb' ? v * 2.54 : v);

function renderBodyTab() {
  const entries = state.body;
  const weights = entries.filter((b) => b.weight != null).sort((a, b) => a.date - b.date);
  const today = new Date().toISOString().slice(0, 10);
  return `
    <p class="small muted" style="margin:14px 2px">Optional. Body measurements are kept separate from your training numbers and stored only on this device.</p>
    <form class="card stack" data-body-form onsubmit="return false">
      <h2 class="section-title">Add measurement</h2>
      <div class="filter-row" style="margin:0">
        <label class="field"><span class="field-label">Bodyweight (${weightUnit(u())})</span><input class="input num" name="weight" inputmode="decimal" autocomplete="off"></label>
        <label class="field"><span class="field-label">Waist (${lenUnit()})</span><input class="input num" name="waist" inputmode="decimal" autocomplete="off"></label>
      </div>
      <label class="field"><span class="field-label">Date</span><input class="input" type="date" name="date" value="${today}" max="${today}"></label>
      <label class="field"><span class="field-label">Note (optional)</span><input class="input" name="note" maxlength="120" autocomplete="off"></label>
      <p class="tiny muted" data-body-err role="alert" hidden></p>
      <button class="btn btn-primary" data-action="b-add" type="button">${icon('plus')} Save measurement</button>
    </form>
    ${
      weights.length >= 2
        ? `<section class="section card"><h2 class="section-title" style="margin-bottom:10px">Bodyweight</h2>
            ${lineChart({ points: weights.map((b) => ({ x: b.date, y: toDisplayWeight(b.weight, u()) })), format: (v) => `${Math.round(v * 10) / 10} ${weightUnit(u())}`, label: 'Bodyweight' })}</section>`
        : ''
    }
    <section class="section">
      <h2 class="section-title" style="margin-bottom:10px">Entries</h2>
      ${
        entries.length
          ? `<ul class="list">${entries
              .map(
                (b) => `<li class="list-row"><span class="grow"><span class="title">${fmtDate(b.date)}</span><br>
                  <span class="sub">${[b.weight != null ? fmtWeight(b.weight, u()) : null, b.waist != null ? `Waist ${toDisplayLen(b.waist)} ${lenUnit()}` : null, b.note ? esc(b.note) : null].filter(Boolean).join(' · ')}</span></span>
                  <button class="icon-btn" data-action="b-del" data-id="${b.id}" aria-label="Delete entry from ${fmtDate(b.date)}">${icon('trash')}</button></li>`,
              )
              .join('')}</ul>`
          : '<p class="small muted">No measurements yet.</p>'
      }
    </section>`;
}

/* ---------- Workout detail ---------- */

function renderLog(id) {
  const w = getWorkout(id);
  if (!w)
    return {
      title: 'Workout',
      html: `<header class="topbar"><a class="icon-btn" href="#/history" aria-label="Back">${icon('back')}</a><h1 class="topbar-title sm">Workout not found</h1></header>
      ${emptyState({ iconName: 'info', title: 'This workout no longer exists', action: '<a class="btn" href="#/history">Back to History</a>' })}`,
    };
  const t = workoutTotals(w, getExercise);
  const recs = workoutRecords(w, state.workouts, getExercise);
  const recLabel = (r) => {
    const ex = getExercise(r.exerciseId);
    const v =
      r.key === 'bestE1rm' ? fmtWeight(r.value, u()) :
      r.key === 'topWeight' ? `${fmtWeight(r.value, u())} × ${r.session.topWeightReps}` :
      r.key === 'maxDuration' ? fmtClock(r.value) :
      r.key === 'maxDistance' ? fmtDistance(r.value, u()) : `${r.value} reps`;
    return `<div class="pr-item">${icon('trophy')}<span><strong>${esc(ex.name)}</strong> — ${r.label}: ${esc(v)}</span></div>`;
  };

  return {
    title: w.name,
    html: `
      <header class="topbar">
        <a class="icon-btn" href="#/history" aria-label="Back to History">${icon('back')}</a>
        <h1 class="topbar-title sm">${esc(w.name)}</h1>
        <button class="icon-btn" data-action="log-rename" data-id="${w.id}" aria-label="Rename workout">${icon('edit')}</button>
      </header>
      ${w.isSample ? `<div class="notice" style="margin-bottom:12px">${icon('info')}<span>Example workout — not something you logged.</span></div>` : ''}
      <p class="muted">${fmtDayLong(w.startedAt)} ${new Date(w.startedAt).getFullYear()} · ${fmtTime(w.startedAt)}–${fmtTime(w.endedAt)}</p>
      <div class="card" style="margin-top:12px">
        <dl class="kv">
          <div><dt>Duration</dt><dd>${fmtDuration(t.durationMs)}</dd></div>
          <div><dt>Exercises</dt><dd>${t.exercises}</dd></div>
          <div><dt>Sets</dt><dd>${t.sets}</dd></div>
          ${t.volume ? `<div><dt>Volume</dt><dd>${fmtVolume(t.volume, u())}</dd></div>` : ''}
        </dl>
        ${t.volume ? '<p class="tiny muted" style="margin-top:8px">Volume = weight × reps, summed over weighted sets.</p>' : ''}
      </div>
      ${w.notes ? `<div class="card" style="margin-top:10px"><div class="section-title">Notes</div><p style="margin-top:4px">${esc(w.notes)}</p></div>` : ''}
      ${recs.length ? `<section class="section card"><h2 class="section-title" style="margin-bottom:10px">New personal bests</h2><div class="pr-list">${recs.map(recLabel).join('')}</div></section>` : ''}
      <section class="section">
        <h2 class="section-title">Exercises</h2>
        ${w.exercises
          .map((we) => {
            const ex = getExercise(we.exerciseId);
            const showE = ex.metric === 'reps' && ex.weighted;
            return `<div class="card log-ex">
              <div class="row"><h3 class="grow">${esc(ex.name)}</h3>
                <a class="btn btn-sm btn-ghost" href="#/progress/${encodeURIComponent(ex.id)}" aria-label="${esc(ex.name)} progress">${icon('chart')}</a></div>
              ${we.notes ? `<p class="small muted">${esc(we.notes)}</p>` : ''}
              <table class="log-sets"><thead><tr><th scope="col">Set</th><th scope="col">Logged</th>${showE ? '<th scope="col">Est. 1RM</th>' : ''}</tr></thead>
              <tbody>${we.sets
                .map((s, i) => {
                  const est = showE ? e1rm(s.weight, s.reps) : null;
                  return `<tr><td>${i + 1}</td><td>${esc(setSummary(s, ex))}</td>${showE ? `<td class="muted">${est ? fmtWeight(est, u()) : '–'}</td>` : ''}</tr>`;
                })
                .join('')}</tbody></table>
            </div>`;
          })
          .join('')}
      </section>
      <section class="section stack">
        <button class="btn btn-block" data-action="log-repeat" data-id="${w.id}">${icon('replay')} Repeat this workout</button>
        <button class="btn btn-block" data-action="log-routine" data-id="${w.id}">${icon('copy')} Save as routine</button>
        <button class="btn btn-block btn-danger-text" data-action="log-delete" data-id="${w.id}">${icon('trash')} Delete workout</button>
      </section>`,
  };
}

/* ---------- Handlers ---------- */

export const actions = {
  'h-tab'(el) {
    navigate(el.dataset.value === 'workouts' ? '/history' : `/history?tab=${el.dataset.value}`);
  },
  'h-start'() {
    startWorkoutFlow(null);
  },
  'h-clear'() {
    filters.q = '';
    filters.routine = '';
    filters.range = 'all';
    navigate('/history');
  },
  'h-clear-ex'() {
    filters.exQ = '';
    const input = document.querySelector('[data-input="h-ex-search"]');
    if (input) input.value = '';
    document.getElementById('h-ex-results').innerHTML = exerciseResults();
  },
  'b-add'() {
    const form = document.querySelector('[data-body-form]');
    const err = form.querySelector('[data-body-err]');
    const data = Object.fromEntries(new FormData(form));
    const weight = parseNum(data.weight, { min: 1, max: u() === 'lb' ? 1100 : 500 });
    const waist = parseNum(data.waist, { min: 1, max: 400 });
    if ((data.weight && weight == null) || (data.waist && waist == null)) {
      err.textContent = 'Please enter numbers only.';
      err.hidden = false;
      return;
    }
    if (weight == null && waist == null) {
      err.textContent = 'Enter a bodyweight or waist measurement.';
      err.hidden = false;
      return;
    }
    const date = data.date ? new Date(`${data.date}T12:00:00`).getTime() : Date.now();
    addBodyEntry({
      date: Number.isFinite(date) ? date : Date.now(),
      weight: weight == null ? null : fromDisplayWeight(weight, u()),
      waist: fromDisplayLen(waist),
      note: (data.note || '').trim(),
    });
    toast('Measurement saved');
  },
  async 'b-del'(el) {
    const ok = await confirmDialog({ title: 'Delete this measurement?', confirmLabel: 'Delete', destructive: true });
    if (ok) deleteBodyEntry(el.dataset.id);
  },
  async 'log-rename'(el) {
    const w = getWorkout(el.dataset.id);
    const v = await promptDialog({ title: 'Rename workout', label: 'Workout name', value: w.name });
    if (v) updateWorkout(w.id, (x) => (x.name = v));
  },
  async 'log-repeat'(el) {
    const w = getWorkout(el.dataset.id);
    if (state.active) return startWorkoutFlow(null); // asks resume/discard first
    W.repeatWorkout(w);
    navigate('/workout');
  },
  'log-routine'(el) {
    const r = routineFromWorkout(getWorkout(el.dataset.id));
    toast(`Saved as routine “${r.name}”`, { actionLabel: 'Edit', onAction: () => navigate(`/routine/${r.id}`) });
  },
  async 'log-delete'(el) {
    const ok = await confirmDialog({
      title: 'Delete this workout?',
      message: 'It will be removed from your history and progress. This can’t be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    deleteWorkout(el.dataset.id);
    toast('Workout deleted');
    navigate('/history');
  },
};

export const inputs = {
  'h-search'(el) {
    filters.q = el.value;
    document.getElementById('h-results').innerHTML = workoutResults();
  },
  'h-ex-search'(el) {
    filters.exQ = el.value;
    document.getElementById('h-ex-results').innerHTML = exerciseResults();
  },
};

export const changes = {
  'h-routine'(el) {
    filters.routine = el.value;
    document.getElementById('h-results').innerHTML = workoutResults();
  },
  'h-range'(el) {
    filters.range = el.value;
    document.getElementById('h-results').innerHTML = workoutResults();
  },
};

