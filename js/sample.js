// Example routines and ~5 weeks of example workouts so the app is useful on
// first launch. Everything here is flagged isSample and can be removed in Settings.

import { uid, startOfDay } from './util.js';

const R = (exerciseId, sets, repMin, repMax, restSec, notes = '') => ({
  id: uid('ri'),
  exerciseId,
  sets,
  repMin,
  repMax,
  restSec,
  notes,
});

function routines() {
  const now = Date.now();
  return [
    {
      id: 'sample-push',
      name: 'Push',
      notes: 'Chest, shoulders and triceps.',
      pinned: true,
      isSample: true,
      exercises: [
        R('bench-press', 4, 6, 8, 150, 'Pause briefly on the chest.'),
        R('overhead-press', 3, 8, 10, 120),
        R('incline-db-press', 3, 10, 12, 90),
        R('lateral-raise', 3, 12, 15, 60),
        R('triceps-pushdown', 3, 10, 12, 60),
      ],
    },
    {
      id: 'sample-pull',
      name: 'Pull',
      notes: 'Back and biceps.',
      pinned: false,
      isSample: true,
      exercises: [
        R('barbell-row', 4, 6, 8, 150),
        R('pull-up', 3, 6, 10, 120),
        R('seated-cable-row', 3, 10, 12, 90),
        R('face-pull', 3, 12, 15, 60),
        R('db-curl', 3, 10, 12, 60),
      ],
    },
    {
      id: 'sample-legs',
      name: 'Legs',
      notes: 'Squat-focused lower body day.',
      pinned: true,
      isSample: true,
      exercises: [
        R('back-squat', 4, 5, 8, 180),
        R('romanian-deadlift', 3, 8, 10, 120),
        R('leg-press', 3, 10, 12, 90),
        R('leg-curl', 3, 10, 12, 60),
        R('calf-raise', 3, 12, 15, 60),
        { ...R('plank', 3, null, null, 60), target: { duration: 45 } },
      ],
    },
  ].map((r) => ({ ...r, createdAt: now, updatedAt: now, lastUsedAt: null }));
}

// Per-exercise starting point and weekly progression (kg).
const PLAN = {
  'bench-press': { w: 57.5, inc: 2.5, reps: [8, 8, 7, 6] },
  'overhead-press': { w: 35, inc: 1.25, reps: [10, 9, 8] },
  'incline-db-press': { w: 18, inc: 1, reps: [12, 11, 10] },
  'lateral-raise': { w: 7, inc: 0.5, reps: [15, 14, 12] },
  'triceps-pushdown': { w: 22.5, inc: 1.25, reps: [12, 11, 10] },
  'barbell-row': { w: 52.5, inc: 2.5, reps: [8, 8, 7, 7] },
  'pull-up': { w: 0, inc: 0, reps: [7, 6, 6], repInc: 0.5 },
  'seated-cable-row': { w: 45, inc: 2.5, reps: [12, 11, 10] },
  'face-pull': { w: 17.5, inc: 1.25, reps: [15, 14, 13] },
  'db-curl': { w: 11, inc: 0.5, reps: [12, 11, 10] },
  'back-squat': { w: 75, inc: 2.5, reps: [8, 7, 6, 6] },
  'romanian-deadlift': { w: 65, inc: 2.5, reps: [10, 9, 8] },
  'leg-press': { w: 130, inc: 5, reps: [12, 12, 10] },
  'leg-curl': { w: 37.5, inc: 1.25, reps: [12, 11, 10] },
  'calf-raise': { w: 55, inc: 2.5, reps: [15, 14, 12] },
  plank: { duration: 40, durInc: 5 },
};

const roundTo = (v, step) => Math.round(v / step) * step;

export function buildSampleData() {
  const rts = routines();
  const workouts = [];
  // Mon / Wed / Fri over the last 5 weeks, ending yesterday at the latest.
  const today = startOfDay();
  const dayOffsets = [];
  for (let d = 35; d >= 1; d--) {
    const dow = new Date(today - d * 86400000).getDay();
    if (dow === 1 || dow === 3 || dow === 5) dayOffsets.push(d);
  }
  const sessionCount = {};
  dayOffsets.forEach((d, i) => {
    const routine = rts[i % 3];
    const n = (sessionCount[routine.id] = (sessionCount[routine.id] || 0) + 1) - 1;
    const start = today - d * 86400000 + (17.5 + (i % 3) * 0.5) * 3600000;
    let t = start + 5 * 60000;
    const exercises = routine.exercises.map((item) => {
      const p = PLAN[item.exerciseId];
      const sets = [];
      for (let s = 0; s < item.sets; s++) {
        t += (item.restSec + 40) * 1000;
        if (p.duration != null) {
          sets.push({ id: uid('s'), weight: null, reps: null, duration: p.duration + n * p.durInc, distance: null, done: true, doneAt: t });
        } else {
          const reps = Math.round((p.reps[s] ?? p.reps[p.reps.length - 1]) + (p.repInc || 0) * n);
          const weight = p.w ? roundTo(p.w + p.inc * n, p.inc >= 2.5 ? 2.5 : 0.5) : null;
          sets.push({ id: uid('s'), weight, reps, duration: null, distance: null, done: true, doneAt: t });
        }
      }
      return {
        id: uid('we'),
        exerciseId: item.exerciseId,
        notes: '',
        restSec: item.restSec,
        supersetId: null,
        target: { sets: item.sets, repMin: item.repMin, repMax: item.repMax },
        sets,
      };
    });
    workouts.push({
      id: uid('wk'),
      name: routine.name,
      routineId: routine.id,
      startedAt: start,
      endedAt: t + 3 * 60000,
      pausedMs: 0,
      notes: '',
      isSample: true,
      exercises,
    });
    routine.lastUsedAt = start;
  });
  return { routines: rts, workouts };
}
