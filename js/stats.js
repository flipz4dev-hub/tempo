// Training calculations. Everything is derived from logged sets only.

import { REGIONS } from './library.js';
import { startOfWeek, startOfDay } from './util.js';

// Epley estimate. Only used for 1–12 reps, where it is reasonably sensible.
export function e1rm(weight, reps) {
  if (!weight || !reps || reps < 1 || reps > 12) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

export const doneSets = (we) => we.sets.filter((s) => s.done);

export const workoutDurationMs = (w) =>
  Math.max(0, (w.endedAt || Date.now()) - w.startedAt - (w.pausedMs || 0));

export function workoutTotals(w, getExercise) {
  let sets = 0;
  let volume = 0;
  let exercises = 0;
  for (const we of w.exercises) {
    const done = doneSets(we);
    if (done.length) exercises++;
    sets += done.length;
    const ex = getExercise(we.exerciseId);
    if (ex.metric === 'reps') for (const s of done) volume += (s.weight || 0) * (s.reps || 0);
  }
  return { sets, volume, exercises, durationMs: workoutDurationMs(w) };
}

// One summary row per workout in which the exercise was logged (oldest first).
export function exerciseSessions(exerciseId, workouts) {
  const out = [];
  for (const w of workouts) {
    const sets = w.exercises.filter((we) => we.exerciseId === exerciseId).flatMap(doneSets);
    if (!sets.length) continue;
    const s = {
      workoutId: w.id,
      date: w.startedAt,
      sets,
      topWeight: 0,
      topWeightReps: 0,
      bestE1rm: 0,
      bestReps: 0,
      totalReps: 0,
      volume: 0,
      maxDuration: 0,
      maxDistance: 0,
    };
    for (const set of sets) {
      const wt = set.weight || 0;
      const reps = set.reps || 0;
      if (wt > s.topWeight || (wt === s.topWeight && reps > s.topWeightReps)) {
        s.topWeight = wt;
        s.topWeightReps = reps;
      }
      s.bestE1rm = Math.max(s.bestE1rm, e1rm(wt, reps) || 0);
      s.bestReps = Math.max(s.bestReps, reps);
      s.totalReps += reps;
      s.volume += wt * reps;
      s.maxDuration = Math.max(s.maxDuration, set.duration || 0);
      s.maxDistance = Math.max(s.maxDistance, set.distance || 0);
    }
    out.push(s);
  }
  return out.sort((a, b) => a.date - b.date);
}

// Which numbers make sense for an exercise.
export function metricsFor(ex) {
  if (ex.metric === 'duration') return [{ key: 'maxDuration', label: 'Longest set' }];
  if (ex.metric === 'distance') return [{ key: 'maxDistance', label: 'Longest distance' }];
  if (!ex.weighted)
    return [
      { key: 'bestReps', label: 'Best set (reps)', short: 'Best set' },
      { key: 'totalReps', label: 'Total reps', short: 'Total reps' },
    ];
  return [
    { key: 'bestE1rm', label: 'Estimated 1RM', short: 'Est. 1RM' },
    { key: 'topWeight', label: 'Top weight', short: 'Weight' },
    { key: 'bestReps', label: 'Best set (reps)', short: 'Reps' },
    { key: 'volume', label: 'Volume', short: 'Volume' },
  ];
}

export function personalRecords(sessions, ex) {
  const best = (key) =>
    sessions.reduce((acc, s) => (s[key] > (acc?.[key] ?? 0) ? s : acc), null);
  const recs = [];
  const push = (key, label) => {
    const s = best(key);
    if (s && s[key] > 0) recs.push({ key, label, session: s, value: s[key] });
  };
  if (ex.metric === 'duration') push('maxDuration', 'Longest set');
  else if (ex.metric === 'distance') push('maxDistance', 'Longest distance');
  else {
    if (ex.weighted || sessions.some((s) => s.topWeight > 0)) {
      push('topWeight', 'Heaviest set');
      push('bestE1rm', 'Best estimated 1RM');
      push('volume', 'Most volume in a session');
    }
    push('bestReps', 'Most reps in a set');
  }
  return recs;
}

export function lastPerformance(exerciseId, workouts, excludeId = null) {
  let best = null;
  for (const w of workouts) {
    if (w.id === excludeId) continue;
    const sets = w.exercises.filter((we) => we.exerciseId === exerciseId).flatMap(doneSets);
    if (sets.length && (!best || w.startedAt > best.date)) best = { date: w.startedAt, sets, workoutId: w.id };
  }
  return best;
}

// Bests a workout achieved compared with all earlier sessions of each exercise.
// The first ever session of an exercise is not counted as a record.
export function workoutRecords(workout, workouts, getExercise) {
  const out = [];
  const earlier = workouts.filter((w) => w.startedAt < workout.startedAt && w.id !== workout.id);
  const ids = [...new Set(workout.exercises.map((e) => e.exerciseId))];
  for (const id of ids) {
    const ex = getExercise(id);
    const prev = exerciseSessions(id, earlier);
    if (!prev.length) continue;
    const [cur] = exerciseSessions(id, [workout]);
    if (!cur) continue;
    for (const m of recordKeys(ex)) {
      const prevBest = Math.max(...prev.map((s) => s[m.key]));
      if (cur[m.key] > prevBest && cur[m.key] > 0) out.push({ exerciseId: id, key: m.key, label: m.label, value: cur[m.key], session: cur });
    }
  }
  return out;
}

function recordKeys(ex) {
  if (ex.metric === 'duration') return [{ key: 'maxDuration', label: 'Longest set' }];
  if (ex.metric === 'distance') return [{ key: 'maxDistance', label: 'Longest distance' }];
  if (!ex.weighted) return [{ key: 'bestReps', label: 'Most reps' }];
  return [
    { key: 'topWeight', label: 'Heaviest set' },
    { key: 'bestE1rm', label: 'Estimated 1RM' },
  ];
}

// Most recent record from the last 30 days, for the Home highlight.
export function recentHighlight(workouts, getExercise, now = Date.now()) {
  const recent = [...workouts]
    .filter((w) => now - w.startedAt < 30 * 86400000)
    .sort((a, b) => b.startedAt - a.startedAt);
  for (const w of recent) {
    const recs = workoutRecords(w, workouts, getExercise);
    if (recs.length) {
      const pick = recs.find((r) => r.key === 'bestE1rm') || recs[0];
      return { ...pick, workout: w };
    }
  }
  return null;
}

export function weekSummary(workouts, getExercise, now = Date.now()) {
  const start = startOfWeek(now);
  const days = Array.from({ length: 7 }, (_, i) => ({ date: start + i * 86400000, count: 0 }));
  let count = 0;
  let durationMs = 0;
  let sets = 0;
  for (const w of workouts) {
    if (w.startedAt < start || w.startedAt >= start + 7 * 86400000) continue;
    count++;
    const t = workoutTotals(w, getExercise);
    durationMs += t.durationMs;
    sets += t.sets;
    const idx = Math.floor((startOfDay(w.startedAt) - start) / 86400000);
    if (days[idx]) days[idx].count++;
  }
  return { days, count, durationMs, sets, todayIdx: Math.floor((startOfDay(now) - start) / 86400000) };
}

// When each body region last appeared as a primary muscle in a logged set.
export function recovery(workouts, getExercise, now = Date.now()) {
  const last = {};
  for (const w of workouts) {
    if (now - w.startedAt > 7 * 86400000) continue;
    for (const we of w.exercises) {
      if (!doneSets(we).length) continue;
      const ex = getExercise(we.exerciseId);
      for (const m of ex.primary) {
        const region = REGIONS[m];
        if (region && (!last[region] || w.startedAt > last[region])) last[region] = w.startedAt;
      }
    }
  }
  const all = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];
  return all.map((region) => ({ region, lastAt: last[region] || null }));
}
