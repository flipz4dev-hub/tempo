// Built-in exercise library. To add an exercise, append an object to EXERCISES.
// metric: 'reps' (weight × reps), 'duration' (seconds) or 'distance' (metres + time).
// weighted: false means bodyweight by default (weight field becomes "added weight").

export const MUSCLES = {
  chest: 'Chest',
  back: 'Back',
  lats: 'Lats',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
  cardio: 'Cardio',
};

// Broad regions used for the recovery estimate on Home.
export const REGIONS = {
  chest: 'Chest',
  back: 'Back',
  lats: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Arms',
  triceps: 'Arms',
  forearms: 'Arms',
  quads: 'Legs',
  hamstrings: 'Legs',
  glutes: 'Legs',
  calves: 'Legs',
  core: 'Core',
};

export const EQUIPMENT = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  band: 'Band',
  other: 'Other',
};

export const MOVEMENTS = {
  push: 'Push',
  pull: 'Pull',
  squat: 'Squat',
  hinge: 'Hinge',
  lunge: 'Lunge',
  isolation: 'Isolation',
  core: 'Core',
  carry: 'Carry',
  cardio: 'Cardio',
};

export const METRICS = {
  reps: 'Reps',
  duration: 'Duration',
  distance: 'Distance',
};

const ex = (id, name, primary, secondary, equipment, movement, metric = 'reps', weighted = true) => ({
  id,
  name,
  primary,
  secondary,
  equipment,
  movement,
  metric,
  weighted,
  builtIn: true,
});

export const EXERCISES = [
  ex('bench-press', 'Bench Press', ['chest'], ['triceps', 'shoulders'], 'barbell', 'push'),
  ex('incline-db-press', 'Incline Dumbbell Press', ['chest'], ['shoulders', 'triceps'], 'dumbbell', 'push'),
  ex('db-bench-press', 'Dumbbell Bench Press', ['chest'], ['triceps', 'shoulders'], 'dumbbell', 'push'),
  ex('chest-fly-cable', 'Cable Fly', ['chest'], [], 'cable', 'isolation'),
  ex('push-up', 'Push-up', ['chest'], ['triceps', 'shoulders', 'core'], 'bodyweight', 'push', 'reps', false),
  ex('dip', 'Dip', ['triceps'], ['chest', 'shoulders'], 'bodyweight', 'push', 'reps', false),
  ex('overhead-press', 'Overhead Press', ['shoulders'], ['triceps'], 'barbell', 'push'),
  ex('db-shoulder-press', 'Seated Dumbbell Shoulder Press', ['shoulders'], ['triceps'], 'dumbbell', 'push'),
  ex('lateral-raise', 'Lateral Raise', ['shoulders'], [], 'dumbbell', 'isolation'),
  ex('face-pull', 'Face Pull', ['shoulders'], ['back'], 'cable', 'pull'),
  ex('triceps-pushdown', 'Triceps Pushdown', ['triceps'], [], 'cable', 'isolation'),
  ex('skull-crusher', 'EZ-bar Skull Crusher', ['triceps'], [], 'barbell', 'isolation'),
  ex('pull-up', 'Pull-up', ['lats'], ['biceps', 'back'], 'bodyweight', 'pull', 'reps', false),
  ex('chin-up', 'Chin-up', ['lats'], ['biceps'], 'bodyweight', 'pull', 'reps', false),
  ex('lat-pulldown', 'Lat Pulldown', ['lats'], ['biceps'], 'cable', 'pull'),
  ex('barbell-row', 'Barbell Row', ['back'], ['lats', 'biceps'], 'barbell', 'pull'),
  ex('db-row', 'One-arm Dumbbell Row', ['back'], ['lats', 'biceps'], 'dumbbell', 'pull'),
  ex('seated-cable-row', 'Seated Cable Row', ['back'], ['lats', 'biceps'], 'cable', 'pull'),
  ex('barbell-curl', 'Barbell Curl', ['biceps'], ['forearms'], 'barbell', 'isolation'),
  ex('db-curl', 'Dumbbell Curl', ['biceps'], ['forearms'], 'dumbbell', 'isolation'),
  ex('hammer-curl', 'Hammer Curl', ['biceps'], ['forearms'], 'dumbbell', 'isolation'),
  ex('back-squat', 'Back Squat', ['quads'], ['glutes', 'core'], 'barbell', 'squat'),
  ex('front-squat', 'Front Squat', ['quads'], ['glutes', 'core'], 'barbell', 'squat'),
  ex('goblet-squat', 'Goblet Squat', ['quads'], ['glutes'], 'kettlebell', 'squat'),
  ex('leg-press', 'Leg Press', ['quads'], ['glutes'], 'machine', 'squat'),
  ex('leg-extension', 'Leg Extension', ['quads'], [], 'machine', 'isolation'),
  ex('deadlift', 'Deadlift', ['hamstrings', 'glutes'], ['back', 'forearms'], 'barbell', 'hinge'),
  ex('romanian-deadlift', 'Romanian Deadlift', ['hamstrings'], ['glutes', 'back'], 'barbell', 'hinge'),
  ex('hip-thrust', 'Hip Thrust', ['glutes'], ['hamstrings'], 'barbell', 'hinge'),
  ex('kb-swing', 'Kettlebell Swing', ['glutes'], ['hamstrings', 'core'], 'kettlebell', 'hinge'),
  ex('leg-curl', 'Seated Leg Curl', ['hamstrings'], [], 'machine', 'isolation'),
  ex('walking-lunge', 'Walking Lunge', ['quads'], ['glutes'], 'dumbbell', 'lunge'),
  ex('bulgarian-split-squat', 'Bulgarian Split Squat', ['quads'], ['glutes'], 'dumbbell', 'lunge'),
  ex('calf-raise', 'Standing Calf Raise', ['calves'], [], 'machine', 'isolation'),
  ex('plank', 'Plank', ['core'], [], 'bodyweight', 'core', 'duration', false),
  ex('hanging-leg-raise', 'Hanging Leg Raise', ['core'], [], 'bodyweight', 'core', 'reps', false),
  ex('cable-crunch', 'Cable Crunch', ['core'], [], 'cable', 'core'),
  ex('farmers-carry', "Farmer's Carry", ['forearms'], ['core', 'back'], 'dumbbell', 'carry', 'distance'),
  ex('run', 'Run', ['cardio'], [], 'other', 'cardio', 'distance', false),
  ex('rowing-machine', 'Rowing Machine', ['cardio'], ['back'], 'machine', 'cardio', 'distance', false),
  ex('cycling', 'Cycling (stationary)', ['cardio'], ['quads'], 'machine', 'cardio', 'duration', false),
];
