// App state: loaded once from storage, mutated through the functions here,
// persisted immediately, and broadcast to the UI.

import * as storage from './storage.js';
import { EXERCISES } from './library.js';
import { uid, deepClone } from './util.js';
import { buildSampleData } from './sample.js';

export const state = storage.loadAll();

const subs = new Set();
export const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn));
export const notify = () => subs.forEach((fn) => fn());

export function commit(...keys) {
  let ok = true;
  for (const k of keys) ok = storage.save(k, state[k]) && ok;
  notify();
  return ok;
}

/* ---------- First launch ---------- */

export function ensureSeeded() {
  if (state.meta.sampleSeeded) return;
  const hasOwnData = state.workouts.length || state.routines.length;
  if (!hasOwnData) {
    const sample = buildSampleData();
    state.routines = sample.routines;
    state.workouts = sample.workouts;
  }
  state.meta.sampleSeeded = true;
  storage.save('routines', state.routines);
  storage.save('workouts', state.workouts);
  storage.save('meta', state.meta);
}

export const hasSampleData = () =>
  state.workouts.some((w) => w.isSample) || state.routines.some((r) => r.isSample);

export function removeSampleData() {
  state.workouts = state.workouts.filter((w) => !w.isSample);
  state.routines = state.routines.filter((r) => !r.isSample);
  commit('workouts', 'routines');
}

export function loadSampleData() {
  removeSampleData();
  const sample = buildSampleData();
  state.routines = [...state.routines, ...sample.routines];
  state.workouts = [...state.workouts, ...sample.workouts];
  commit('workouts', 'routines');
}

export function resetAll() {
  storage.clearAll();
  Object.assign(state, storage.loadAll());
  state.meta.sampleSeeded = true; // don't re-seed after a deliberate reset
  storage.save('meta', state.meta);
  notify();
}

export function importBackup(data) {
  state.settings = data.settings;
  state.workouts = data.workouts;
  state.routines = data.routines;
  state.exercises = data.exercises;
  state.body = data.body;
  commit('settings', 'workouts', 'routines', 'exercises', 'body');
}

/* ---------- Exercises ---------- */

const builtInMap = new Map(EXERCISES.map((e) => [e.id, e]));

export function allExercises() {
  return [...EXERCISES, ...state.exercises].sort((a, b) => a.name.localeCompare(b.name));
}

export function getExercise(id) {
  return (
    builtInMap.get(id) ||
    state.exercises.find((e) => e.id === id) || {
      id,
      name: 'Deleted exercise',
      primary: [],
      secondary: [],
      equipment: 'other',
      movement: 'isolation',
      metric: 'reps',
      weighted: true,
      missing: true,
    }
  );
}

export function addCustomExercise(data) {
  const exercise = {
    id: uid('ex'),
    name: data.name.trim(),
    primary: data.primary ? [data.primary] : [],
    secondary: [],
    equipment: data.equipment || 'other',
    movement: data.movement || 'isolation',
    metric: data.metric || 'reps',
    weighted: data.metric === 'reps' ? data.equipment !== 'bodyweight' : false,
    custom: true,
    createdAt: Date.now(),
  };
  state.exercises.push(exercise);
  commit('exercises');
  return exercise;
}

export function deleteCustomExercise(id) {
  state.exercises = state.exercises.filter((e) => e.id !== id);
  commit('exercises');
}

export const exerciseInUse = (id) =>
  state.workouts.some((w) => w.exercises.some((e) => e.exerciseId === id)) ||
  state.routines.some((r) => r.exercises.some((e) => e.exerciseId === id)) ||
  !!state.active?.exercises.some((e) => e.exerciseId === id);

/* ---------- Settings ---------- */

// quiet: save without redrawing the screen (used by toggles so their
// animation isn't cut off and the tap feels instant).
export function updateSettings(patch, { quiet = false } = {}) {
  Object.assign(state.settings, patch);
  if (quiet) storage.save('settings', state.settings);
  else commit('settings');
}

/* ---------- Routines ---------- */

export const getRoutine = (id) => state.routines.find((r) => r.id === id);

export function createRoutine(name = 'New routine') {
  const r = {
    id: uid('rt'),
    name,
    notes: '',
    pinned: false,
    isSample: false,
    exercises: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    lastUsedAt: null,
  };
  state.routines.unshift(r);
  commit('routines');
  return r;
}

export function routineItem(exerciseId) {
  const ex = getExercise(exerciseId);
  return {
    id: uid('ri'),
    exerciseId,
    sets: 3,
    repMin: ex.metric === 'reps' ? 8 : null,
    repMax: ex.metric === 'reps' ? 12 : null,
    restSec: state.settings.defaultRest,
    notes: '',
  };
}

// Editing an example routine makes it the user's own, so removing
// example data later won't delete their changes.
export function updateRoutine(id, mutator, { quiet = false } = {}) {
  const r = getRoutine(id);
  if (!r) return;
  mutator(r);
  r.isSample = false;
  r.updatedAt = Date.now();
  if (quiet) storage.save('routines', state.routines);
  else commit('routines');
}

export function duplicateRoutine(id) {
  const r = getRoutine(id);
  if (!r) return null;
  const copy = deepClone(r);
  copy.id = uid('rt');
  copy.name = `${r.name} (copy)`;
  copy.isSample = false;
  copy.pinned = false;
  copy.createdAt = copy.updatedAt = Date.now();
  copy.lastUsedAt = null;
  copy.exercises.forEach((e) => (e.id = uid('ri')));
  const idx = state.routines.indexOf(r);
  state.routines.splice(idx + 1, 0, copy);
  commit('routines');
  return copy;
}

export function deleteRoutine(id) {
  state.routines = state.routines.filter((r) => r.id !== id);
  commit('routines');
}

export function togglePin(id) {
  const r = getRoutine(id);
  if (!r) return;
  r.pinned = !r.pinned;
  commit('routines');
}

export function routineFromWorkout(workout) {
  const r = createRoutine(workout.name);
  r.exercises = workout.exercises.map((we) => {
    const done = we.sets.filter((s) => s.done);
    const reps = done.map((s) => s.reps).filter((n) => n != null);
    return {
      id: uid('ri'),
      exerciseId: we.exerciseId,
      sets: Math.max(1, done.length || we.sets.length),
      repMin: reps.length ? Math.min(...reps) : null,
      repMax: reps.length ? Math.max(...reps) : null,
      restSec: we.restSec || state.settings.defaultRest,
      notes: we.notes || '',
    };
  });
  commit('routines');
  return r;
}

/* ---------- History ---------- */

export const getWorkout = (id) => state.workouts.find((w) => w.id === id);

export function deleteWorkout(id) {
  state.workouts = state.workouts.filter((w) => w.id !== id);
  commit('workouts');
}

export function updateWorkout(id, mutator) {
  const w = getWorkout(id);
  if (!w) return;
  mutator(w);
  commit('workouts');
}

export const sortedWorkouts = () => [...state.workouts].sort((a, b) => b.startedAt - a.startedAt);

/* ---------- Body measurements ---------- */

export function addBodyEntry(entry) {
  state.body.push({ id: uid('bm'), ...entry });
  state.body.sort((a, b) => b.date - a.date);
  commit('body');
}

export function deleteBodyEntry(id) {
  state.body = state.body.filter((b) => b.id !== id);
  commit('body');
}
