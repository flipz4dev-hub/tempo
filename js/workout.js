// Active workout logic. The in-progress workout lives in state.active and is
// written to storage on every change, so a refresh or closed app loses nothing.

import { state, commit, getExercise, getRoutine } from './state.js';
import * as storage from './storage.js';
import { lastPerformance } from './stats.js';
import { uid } from './util.js';

export const active = () => state.active;

const persist = () => commit('active');
// Save without re-rendering (used while typing in an input).
const persistQuiet = () => storage.save('active', state.active);

/* ---------- Creating ---------- */

function newSet(from = {}) {
  return {
    id: uid('s'),
    weight: from.weight ?? null,
    reps: from.reps ?? null,
    duration: from.duration ?? null,
    distance: from.distance ?? null,
    done: false,
    touched: false,
    doneAt: null,
  };
}

export function buildWorkoutExercise(exerciseId, target = {}) {
  const ex = getExercise(exerciseId);
  const last = lastPerformance(exerciseId, state.workouts);
  const count = Math.min(10, Math.max(1, target.sets ?? (last ? last.sets.length : 3)));
  const sets = [];
  for (let i = 0; i < count; i++) {
    const prev = last?.sets[Math.min(i, last.sets.length - 1)];
    if (prev) sets.push(newSet(prev));
    else
      sets.push(
        newSet({
          reps: ex.metric === 'reps' ? target.repMax ?? 10 : null,
          duration: ex.metric === 'duration' ? target.duration ?? 30 : null,
        }),
      );
  }
  return {
    id: uid('we'),
    exerciseId,
    notes: target.notes || '',
    restSec: target.restSec ?? state.settings.defaultRest,
    supersetId: null,
    target: { sets: target.sets ?? null, repMin: target.repMin ?? null, repMax: target.repMax ?? null },
    sets,
  };
}

export function startWorkout(routineId = null) {
  const routine = routineId ? getRoutine(routineId) : null;
  const now = Date.now();
  const hour = new Date(now).getHours();
  const defaultName = hour < 12 ? 'Morning workout' : hour < 17 ? 'Afternoon workout' : 'Evening workout';
  state.active = {
    id: uid('wk'),
    name: routine ? routine.name : defaultName,
    routineId: routine?.id ?? null,
    startedAt: now,
    pausedAt: null,
    pausedMs: 0,
    notes: '',
    isSample: false,
    exercises: routine
      ? routine.exercises.map((item) =>
          buildWorkoutExercise(item.exerciseId, { ...item, duration: item.target?.duration }),
        )
      : [],
    currentId: null,
    selectedSetId: null,
    rest: null,
  };
  state.active.currentId = state.active.exercises[0]?.id ?? null;
  if (routine) {
    routine.lastUsedAt = now;
    commit('routines');
  }
  persist();
  return state.active;
}

export function repeatWorkout(workout) {
  startWorkout(null);
  state.active.name = workout.name;
  state.active.routineId = workout.routineId ?? null;
  state.active.exercises = workout.exercises.map((we) =>
    buildWorkoutExercise(we.exerciseId, {
      sets: we.sets.length,
      restSec: we.restSec,
      notes: we.notes,
      repMin: we.target?.repMin,
      repMax: we.target?.repMax,
    }),
  );
  state.active.currentId = state.active.exercises[0]?.id ?? null;
  persist();
}

/* ---------- Lookup ---------- */

export const findWe = (weId) => state.active?.exercises.find((e) => e.id === weId);

export function currentWe() {
  const a = state.active;
  if (!a || !a.exercises.length) return null;
  return (
    findWe(a.currentId) ||
    a.exercises.find((e) => e.sets.some((s) => !s.done)) ||
    a.exercises[a.exercises.length - 1]
  );
}

export function selectedSet(we = currentWe()) {
  if (!we) return null;
  const a = state.active;
  return we.sets.find((s) => s.id === a.selectedSetId) || we.sets.find((s) => !s.done) || null;
}

export function nextIncompleteAfter(we) {
  const list = state.active.exercises;
  const idx = list.indexOf(we);
  for (let i = 1; i <= list.length; i++) {
    const cand = list[(idx + i) % list.length];
    if (cand !== we && cand.sets.some((s) => !s.done)) return cand;
  }
  return null;
}

export function elapsedMs(a = state.active) {
  if (!a) return 0;
  const end = a.pausedAt || Date.now();
  return Math.max(0, end - a.startedAt - (a.pausedMs || 0));
}

/* ---------- Navigation within the workout ---------- */

export function setCurrent(weId) {
  state.active.currentId = weId;
  state.active.selectedSetId = null;
  persist();
}

export function selectSet(weId, setId) {
  state.active.currentId = weId;
  state.active.selectedSetId = state.active.selectedSetId === setId ? null : setId;
  persist();
}

export function clearSelection() {
  state.active.selectedSetId = null;
  persist();
}

/* ---------- Sets ---------- */

export function updateSet(weId, setId, patch, { quiet = false } = {}) {
  const set = findWe(weId)?.sets.find((s) => s.id === setId);
  if (!set) return;
  Object.assign(set, patch, { touched: true });
  quiet ? persistQuiet() : persist();
}

export function completeSet(weId, setId) {
  const a = state.active;
  const we = findWe(weId);
  const set = we?.sets.find((s) => s.id === setId);
  if (!set) return { rest: false };
  set.done = true;
  set.doneAt = Date.now();
  if (set.weight == null && getExercise(we.exerciseId).metric === 'reps') set.weight = 0;

  // Carry the values forward to the remaining untouched sets.
  const idx = we.sets.indexOf(set);
  for (const s of we.sets.slice(idx + 1)) {
    if (s.done || s.touched) continue;
    s.weight = set.weight;
    if (set.reps != null) s.reps = set.reps;
    if (set.duration != null) s.duration = set.duration;
    if (set.distance != null) s.distance = set.distance;
  }
  a.selectedSetId = null;
  a.currentId = we.id;

  let startRest = true;
  if (we.supersetId) {
    const group = a.exercises.filter((e) => e.supersetId === we.supersetId);
    const round = we.sets.filter((s) => s.done).length;
    const pos = group.indexOf(we);
    const next = group
      .slice(pos + 1)
      .find((e) => e.sets.some((s) => !s.done) && e.sets.filter((s) => s.done).length < round);
    if (next) {
      a.currentId = next.id;
      startRest = false; // move straight to the next exercise in the superset
    } else {
      const first = group.find((e) => e.sets.some((s) => !s.done));
      if (first) a.currentId = first.id;
    }
  }

  const allDone = a.exercises.every((e) => e.sets.every((s) => s.done));
  const sec = we.restSec ?? state.settings.defaultRest;
  const rest = startRest && state.settings.autoRest && !allDone && sec > 0;
  if (rest) beginRest(sec, we.id, false);
  persist();
  return { rest, sec };
}

export function uncompleteSet(weId, setId) {
  const set = findWe(weId)?.sets.find((s) => s.id === setId);
  if (!set) return;
  set.done = false;
  set.doneAt = null;
  persist();
}

export function addSet(weId) {
  const we = findWe(weId);
  if (!we) return;
  const last = we.sets[we.sets.length - 1];
  const s = newSet(last || {});
  we.sets.push(s);
  state.active.currentId = we.id;
  state.active.selectedSetId = s.id;
  persist();
  return s;
}

export function removeSet(weId, setId) {
  const we = findWe(weId);
  if (!we) return;
  we.sets = we.sets.filter((s) => s.id !== setId);
  if (state.active.selectedSetId === setId) state.active.selectedSetId = null;
  persist();
}

/* ---------- Exercises ---------- */

export function addExercises(ids) {
  const a = state.active;
  const added = ids.map((id) => buildWorkoutExercise(id));
  a.exercises.push(...added);
  if (added.length) {
    a.currentId = added[0].id;
    a.selectedSetId = null;
  }
  persist();
}

export function removeExercise(weId) {
  const a = state.active;
  const idx = a.exercises.findIndex((e) => e.id === weId);
  if (idx < 0) return;
  const [removed] = a.exercises.splice(idx, 1);
  cleanSupersets(a.exercises);
  if (a.currentId === removed.id) {
    a.currentId = (a.exercises[idx] || a.exercises[idx - 1])?.id ?? null;
    a.selectedSetId = null;
  }
  if (a.rest?.weId === weId) a.rest.weId = null;
  persist();
}

export function moveExercise(weId, dir) {
  const list = state.active.exercises;
  const i = list.findIndex((e) => e.id === weId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  cleanSupersets(list);
  persist();
}

export function setExerciseNotes(weId, notes) {
  const we = findWe(weId);
  if (we) (we.notes = notes), persist();
}

export function setExerciseRest(weId, sec) {
  const we = findWe(weId);
  if (we) (we.restSec = sec), persist();
}

// Superset members must be adjacent; groups of one are dissolved.
function cleanSupersets(list) {
  let prev = null;
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!e.supersetId) {
      prev = null;
      continue;
    }
    if (seen.has(e.supersetId) && prev !== e.supersetId) e.supersetId = uid('ss'); // split non-adjacent
    seen.add(e.supersetId);
    prev = e.supersetId;
  }
  const counts = {};
  list.forEach((e) => e.supersetId && (counts[e.supersetId] = (counts[e.supersetId] || 0) + 1));
  list.forEach((e) => {
    if (e.supersetId && counts[e.supersetId] < 2) e.supersetId = null;
  });
}

export function linkWithNext(weId) {
  const list = state.active.exercises;
  const i = list.findIndex((e) => e.id === weId);
  const next = list[i + 1];
  if (!next) return false;
  const id = list[i].supersetId || next.supersetId || uid('ss');
  const old = next.supersetId;
  list.forEach((e) => {
    if (old && e.supersetId === old) e.supersetId = id;
  });
  list[i].supersetId = id;
  next.supersetId = id;
  cleanSupersets(list);
  persist();
  return true;
}

export function unlinkSuperset(weId) {
  const we = findWe(weId);
  if (!we) return;
  we.supersetId = null;
  cleanSupersets(state.active.exercises);
  persist();
}

// Letter labels (A, B, …) for superset groups in display order.
export function supersetLabels(list) {
  const map = {};
  let n = 0;
  for (const e of list) if (e.supersetId && !map[e.supersetId]) map[e.supersetId] = String.fromCharCode(65 + n++);
  return map;
}

/* ---------- Workout ---------- */

export function rename(name) {
  state.active.name = name.trim() || state.active.name;
  persist();
}

export function pause() {
  const a = state.active;
  if (a.pausedAt) return;
  a.pausedAt = Date.now();
  if (a.rest && !a.rest.pausedLeft) a.rest.pausedLeft = Math.max(0, a.rest.endsAt - Date.now());
  persist();
}

export function resume() {
  const a = state.active;
  if (!a.pausedAt) return;
  a.pausedMs += Date.now() - a.pausedAt;
  a.pausedAt = null;
  if (a.rest?.pausedLeft != null) {
    a.rest.endsAt = Date.now() + a.rest.pausedLeft;
    a.rest.pausedLeft = null;
  }
  persist();
}

export function discard() {
  state.active = null;
  persist();
}

export function pendingSetCount() {
  return state.active?.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0) ?? 0;
}

export function finish(notes = '') {
  const a = state.active;
  const end = a.pausedAt || Date.now();
  const exercises = a.exercises
    .map((we) => ({
      id: we.id,
      exerciseId: we.exerciseId,
      notes: we.notes,
      restSec: we.restSec,
      supersetId: we.supersetId,
      target: we.target,
      sets: we.sets
        .filter((s) => s.done)
        .map(({ id, weight, reps, duration, distance, doneAt }) => ({ id, weight, reps, duration, distance, done: true, doneAt })),
    }))
    .filter((we) => we.sets.length);
  if (!exercises.length) return null;
  cleanSupersets(exercises);
  const routine = a.routineId ? getRoutine(a.routineId) : null;
  const saved = {
    id: a.id,
    name: a.name,
    routineId: a.routineId,
    routineName: routine?.name ?? null,
    startedAt: a.startedAt,
    endedAt: end,
    pausedMs: a.pausedMs || 0,
    notes: notes.trim(),
    isSample: false,
    exercises,
  };
  state.workouts.push(saved);
  state.active = null;
  commit('workouts', 'active');
  return saved;
}

/* ---------- Rest timer ---------- */

export function beginRest(sec, weId = null, save = true) {
  state.active.rest = { endsAt: Date.now() + sec * 1000, total: sec, pausedLeft: null, weId };
  if (save) persist();
}

export function restRemainingMs() {
  const r = state.active?.rest;
  if (!r) return 0;
  if (r.pausedLeft != null) return r.pausedLeft;
  return Math.max(0, r.endsAt - Date.now());
}

export function addRest(deltaSec) {
  const r = state.active?.rest;
  if (!r) return;
  if (r.pausedLeft != null) r.pausedLeft = Math.max(0, r.pausedLeft + deltaSec * 1000);
  else r.endsAt = Math.max(Date.now(), r.endsAt + deltaSec * 1000);
  r.total = Math.max(r.total + deltaSec, 1);
  persist();
}

export function toggleRestPause() {
  const r = state.active?.rest;
  if (!r) return;
  if (r.pausedLeft != null) {
    r.endsAt = Date.now() + r.pausedLeft;
    r.pausedLeft = null;
  } else r.pausedLeft = Math.max(0, r.endsAt - Date.now());
  persist();
}

export function clearRest() {
  if (!state.active) return;
  state.active.rest = null;
  persist();
}
