// GymGrog exercise pool and session templates.
// Built around the machines and lifts the user actually likes (December 2026): barbell and dumbbell
// work, leg press, lat pulldown, cable row, shoulder press and an arm circuit to finish.
// Photos in img/<id>-0.jpg (start) and img/<id>-1.jpg (end) come from the public-domain
// free-exercise-db (https://github.com/yuhonas/free-exercise-db, Unlicense).
// Patterns are fixed; the exercise inside a pattern rotates every 4-week block.

export const PATTERNS = {
  vpull:    { name: 'Lat pulldown',   muscles: 'Lats, biceps' },
  hpull:    { name: 'Row',            muscles: 'Mid back, rear delts, biceps' },
  squat:    { name: 'Squat',          muscles: 'Quads, glutes, core' },
  legpress: { name: 'Leg press',      muscles: 'Quads, glutes' },
  lunge:    { name: 'Lunges',         muscles: 'Quads, glutes, heart rate up' },
  push:     { name: 'Bench press',    muscles: 'Chest, front delts, triceps' },
  shoulder: { name: 'Shoulder press', muscles: 'Delts, triceps' },
  lateral:  { name: 'Lateral raise',  muscles: 'Side delts' },
  triceps:  { name: 'Triceps',        muscles: 'Triceps' },
  biceps:   { name: 'Biceps',         muscles: 'Biceps' },
  core:     { name: 'Core',           muscles: 'Abs, obliques' },
  cardio:   { name: 'Cardio finish',  muscles: 'Heart and lungs, steady' },
  intervals:{ name: 'Intervals',      muscles: 'Heart and lungs, hard' },
};

// status: 'like' | 'ok' | 'never' | 'unknown'  (like = picked first, unknown = parked until you learn it)
// step: weight increment in kg when progressing. 0 = bodyweight / timed.
// unit: 'kg' | 'bw' (bodyweight, log reps only) | 'time' (seconds) | 'min' (cardio minutes)
export const EXERCISES = [
  // Lat pulldown
  { id: 'lat-pulldown-wide', name: 'Lat pulldown (wide grip)', pattern: 'vpull', equipment: 'Cable machine', step: 2.5, unit: 'kg', status: 'like',
    cues: 'Chest up, pull the bar to the upper chest, elbows down and back. Control the way up. Do not lean back more than a little.' },
  { id: 'lat-pulldown-neutral', name: 'Lat pulldown (neutral / close grip)', pattern: 'vpull', equipment: 'Cable machine, V-handle', step: 2.5, unit: 'kg', status: 'ok',
    cues: 'Same as wide, but the close handle lets you use more range. Think elbows to hips.' },

  // Row
  { id: 'seated-cable-row', name: 'Seated cable row', pattern: 'hpull', equipment: 'Cable row station', step: 2.5, unit: 'kg', status: 'like',
    cues: 'Sit tall, pull the handle to your belly button, squeeze shoulder blades together, let arms straighten fully each rep.' },
  { id: 'db-row', name: 'Single-arm dumbbell row', pattern: 'hpull', equipment: 'Dumbbell, bench', step: 2, unit: 'kg', status: 'like',
    cues: 'One hand and knee on the bench, flat back. Row the dumbbell to your hip, not your shoulder. Weight is per dumbbell.' },

  // Squat
  { id: 'barbell-squat', name: 'Barbell squat', pattern: 'squat', equipment: 'Barbell in the squat rack', step: 2.5, unit: 'kg', status: 'like',
    cues: 'Bar on the upper back, hands just outside the shoulders, feet shoulder width. Sit down between the knees until the thighs are at least parallel, chest up, drive the floor away. Log the total weight: the bar alone is 20 kg. Set the safety pins at the bottom of your squat.' },
  { id: 'db-squat', name: 'Dumbbell squat', pattern: 'squat', equipment: 'Two dumbbells', step: 2, unit: 'kg', status: 'ok',
    cues: 'A dumbbell in each hand by your sides, feet shoulder width. Sit down until the thighs are parallel, chest up, stand tall. Weight is per dumbbell.' },

  // Leg press
  { id: 'leg-press', name: 'Leg press', pattern: 'legpress', equipment: 'Leg press machine', step: 5, unit: 'kg', status: 'like',
    cues: 'Feet shoulder width, mid platform. Lower until knees are at 90 degrees, keep the lower back on the pad. Do not lock the knees.' },

  // Lunges
  { id: 'walking-lunge', name: 'Walking lunges', pattern: 'lunge', equipment: 'Dumbbells (or bodyweight)', step: 2, unit: 'kg', status: 'ok',
    cues: 'Long step, back knee kisses the floor, front shin vertical. Reps are per leg. Weight is per dumbbell. Keep moving: this is the cardio part of leg day.' },

  // Bench press
  { id: 'barbell-bench', name: 'Barbell bench press', pattern: 'push', equipment: 'Flat bench, barbell', step: 2.5, unit: 'kg', status: 'like',
    cues: 'Eyes under the bar, feet flat, shoulder blades pinched back. Lower to the lower chest with elbows at 45 degrees, press up and slightly back. Log the total weight: the bar alone is 20 kg. No collars if you train alone, so you can tip the plates off.' },
  { id: 'db-bench', name: 'Dumbbell bench press', pattern: 'push', equipment: 'Dumbbells, flat bench', step: 2, unit: 'kg', status: 'like',
    cues: 'Feet flat, slight arch, dumbbells over the chest. Lower to the sides of the chest, elbows at 45 degrees. Weight is per dumbbell.' },
  { id: 'incline-db-press', name: 'Incline dumbbell press', pattern: 'push', equipment: 'Incline bench, dumbbells', step: 2, unit: 'kg', status: 'ok',
    cues: 'Bench at 30 degrees. Press up and slightly back, lower until the elbows are just below the shoulders. Weight is per dumbbell.' },

  // Shoulder press
  { id: 'shoulder-press-machine', name: 'Shoulder press machine', pattern: 'shoulder', equipment: 'Shoulder press machine', step: 2.5, unit: 'kg', status: 'like',
    cues: 'Handles at ear height to start, press up without shrugging. Lower until elbows are just below shoulders.' },
  { id: 'db-shoulder-press', name: 'Dumbbell shoulder press', pattern: 'shoulder', equipment: 'Dumbbells, bench with back', step: 2, unit: 'kg', status: 'ok',
    cues: 'Start at ear height, press up until the arms are straight, lower under control. Ribs down, no arching. Weight is per dumbbell.' },

  // Lateral raise
  { id: 'lateral-raise', name: 'Lateral raise', pattern: 'lateral', equipment: 'Dumbbells', step: 1, unit: 'kg', status: 'like',
    cues: 'Slight bend in the elbows, raise to shoulder height, lead with the elbows. Light weight. Weight is per dumbbell.' },

  // Triceps (arm circuit)
  { id: 'triceps-pushdown', name: 'Triceps pushdown', pattern: 'triceps', equipment: 'Cable, high pulley, bar or rope', step: 2.5, unit: 'kg', status: 'like',
    cues: 'Elbows pinned to your sides, push the bar down until the arms are straight, control the way up. Only the forearms move.' },
  { id: 'db-overhead-triceps', name: 'Overhead dumbbell triceps extension', pattern: 'triceps', equipment: 'One dumbbell', step: 2, unit: 'kg', status: 'like',
    cues: 'Both hands under the top plate of one dumbbell, held overhead. Lower it behind the head by bending the elbows, keep them pointing forward, press back up.' },

  // Biceps (arm circuit)
  { id: 'barbell-curl', name: 'Barbell curl', pattern: 'biceps', equipment: 'Straight or EZ bar with plates', step: 2.5, unit: 'kg', status: 'like',
    cues: 'Elbows by your sides, curl the bar to the shoulders without swinging the body, lower slowly. Log the total weight, bar included.' },

  // Core
  { id: 'plank', name: 'Plank', pattern: 'core', equipment: 'Floor', step: 0, unit: 'time', status: 'like',
    cues: 'Forearms down, squeeze glutes, tuck the ribs. Hold. Log the seconds.' },
  { id: 'side-plank', name: 'Side plank', pattern: 'core', equipment: 'Floor', step: 0, unit: 'time', status: 'ok',
    cues: 'Elbow under shoulder, hips high and stacked. Seconds are per side.' },

  // Cardio
  { id: 'rower', name: 'Rower', pattern: 'cardio', equipment: 'Rowing machine', step: 0, unit: 'min', status: 'ok',
    cues: 'Legs, then back, then arms. Steady pace where you could still talk. Great for the back.' },
  { id: 'bike', name: 'Bike', pattern: 'cardio', equipment: 'Upright or recumbent bike', step: 0, unit: 'min', status: 'ok',
    cues: 'Steady pace, conversational. Easy on the joints after leg day.' },
  { id: 'incline-walk', name: 'Incline treadmill walk', pattern: 'cardio', equipment: 'Treadmill', step: 0, unit: 'min', status: 'ok',
    cues: 'Incline 8 to 12 percent, walking pace 5 to 6 km/h, no holding the rails.' },

  // Intervals (heavy phase cardio)
  { id: 'bike-intervals', name: 'Bike intervals', pattern: 'intervals', equipment: 'Stationary bike', step: 0, unit: 'min', status: 'ok',
    cues: '30 seconds hard, 90 seconds easy, repeat for the minutes shown. Hard means you could not talk. Two minutes easy to finish.' },
  { id: 'rower-intervals', name: 'Rower intervals', pattern: 'intervals', equipment: 'Rowing machine', step: 0, unit: 'min', status: 'ok',
    cues: '30 seconds hard, 90 seconds easy, repeat for the minutes shown. Legs first, then lean, then arms; reverse on the way back.' },
];

// Session templates. Each slot names a pattern; the exercise comes from the pool.
// reps: [min, max]. For 'time' exercises reps are seconds, for 'min' they are minutes.
// rest: seconds. offset: shifts which exercise this slot gets so two slots of one pattern differ.
// Three 4-week phases that repeat. Main lifts take their reps and rest from the phase; lunges,
// lateral raises, the arm circuit and core keep their own.
export const PHASES = [
  { id: 'build', name: 'Build', tagline: 'Higher reps, short rests: muscle and conditioning base, easiest on the joints.', reps: [12, 15], rest: 60, cardio: { pattern: 'cardio', min: 15 } },
  { id: 'strength', name: 'Strength', tagline: 'Heavier, fewer reps, full rests: the weights go up.', reps: [8, 10], rest: 120, cardio: { pattern: 'cardio', min: 10 } },
  { id: 'heavy', name: 'Heavy', tagline: 'Heaviest block: 6 to 8 reps, long rests, intervals to finish.', reps: [6, 8], rest: 150, cardio: { pattern: 'intervals', min: 8 } },
];

// The arm circuit: these slots run as rounds with no rest between the exercises, then one rest after
// the last one. group names the circuit, groupRest is that rest.
const ARMS = [
  { pattern: 'triceps', sets: 3, reps: [12, 15], rest: 0,  offset: 0, group: 'arms', groupRest: 60 },
  { pattern: 'triceps', sets: 3, reps: [12, 15], rest: 0,  offset: 1, group: 'arms', groupRest: 60 },
  { pattern: 'biceps',  sets: 3, reps: [12, 15], rest: 0,  offset: 0, group: 'arms', groupRest: 60 },
];
export const GROUPS = { arms: { name: 'Arm circuit', note: 'Rounds, no rest between the exercises. Rest only after the last one, then start the next round.' } };

export const TEMPLATES = [
  // Slot flags: phased = reps and rest come from the current PHASE; phasedCardio = pattern and minutes
  // come from the phase.
  {
    id: 'A', name: 'A: Legs + core', tagline: 'Squat, leg press, lunges to get the heart going, then planks.',
    slots: [
      { pattern: 'squat',    sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'legpress', sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'lunge',    sets: 2, reps: [12, 12], rest: 45, offset: 0 },
      { pattern: 'core',     sets: 2, reps: [30, 60], rest: 45, offset: 0 },
      { pattern: 'core',     sets: 2, reps: [30, 45], rest: 45, offset: 1 },
      { pattern: 'cardio',   sets: 1, reps: [15, 15], rest: 0,  offset: 0, phasedCardio: true },
    ],
  },
  {
    id: 'B', name: 'B: Push + arms', tagline: 'Bench, shoulders, then the arm circuit.',
    slots: [
      { pattern: 'push',     sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'shoulder', sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'push',     sets: 2, reps: [12, 15], rest: 60, offset: 1, phased: true },
      { pattern: 'lateral',  sets: 3, reps: [12, 15], rest: 45, offset: 0 },
      ...ARMS,
      { pattern: 'cardio',   sets: 1, reps: [15, 15], rest: 0,  offset: 1, phasedCardio: true },
    ],
  },
  {
    id: 'C', name: 'C: Pull + arms', tagline: 'Back day: pulldown and rows, core, then the arm circuit.',
    slots: [
      { pattern: 'vpull',    sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'hpull',    sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'hpull',    sets: 3, reps: [12, 15], rest: 60, offset: 1, phased: true },
      { pattern: 'vpull',    sets: 2, reps: [12, 15], rest: 60, offset: 1, phased: true },
      { pattern: 'core',     sets: 2, reps: [30, 60], rest: 45, offset: 0 },
      ...ARMS,
      { pattern: 'cardio',   sets: 1, reps: [15, 15], rest: 0,  offset: 2, phasedCardio: true },
    ],
  },
  // Extra sessions. Not in the default rotation (A, B, C); pick them from "Other session"
  // or add them to the rotation in Settings.
  {
    id: 'F', name: 'F: Full body', tagline: 'Everything once. For a week with only one gym day.',
    slots: [
      { pattern: 'squat',    sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'hpull',    sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'push',     sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'vpull',    sets: 2, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'shoulder', sets: 2, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'core',     sets: 2, reps: [30, 60], rest: 45, offset: 0 },
      { pattern: 'cardio',   sets: 1, reps: [15, 15], rest: 0,  offset: 1, phasedCardio: true },
    ],
  },
  {
    id: 'U', name: 'U: Upper body', tagline: 'Back, chest, shoulders and the arm circuit. Legs get the day off.',
    slots: [
      { pattern: 'vpull',    sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'push',     sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'hpull',    sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'shoulder', sets: 3, reps: [12, 15], rest: 60, offset: 0, phased: true },
      { pattern: 'lateral',  sets: 2, reps: [12, 15], rest: 45, offset: 0 },
      ...ARMS,
      { pattern: 'cardio',   sets: 1, reps: [15, 15], rest: 0,  offset: 0, phasedCardio: true },
    ],
  },
];

// Short session for a day you surfed but still want to tick the box.
export const SHORT_TEMPLATE = {
  id: 'S', name: 'S: Short (surfed today)', tagline: '20 minutes. Back, shoulders and core only.',
  slots: [
    { pattern: 'hpull',   sets: 2, reps: [12, 15], rest: 60, offset: 0 },
    { pattern: 'vpull',   sets: 2, reps: [12, 15], rest: 60, offset: 0 },
    { pattern: 'lateral', sets: 2, reps: [12, 15], rest: 45, offset: 0 },
    { pattern: 'core',    sets: 2, reps: [30, 45], rest: 45, offset: 0 },
  ],
};

export const DEFAULT_SETTINGS = {
  programStart: null,      // ISO date, set on first run
  rotation: ['A', 'B', 'C'], // which sessions cycle as "next up"; others are picked by hand
  blockDays: 28,           // exercise rotation period
  targetPer14: 4,          // minimum sessions per rolling 14 days (2/week)
  goalPer14: 6,            // goal (3/week)
  targetWeight: null,      // kg
  defaultRest: 90,
  notify: true,            // silent system notification when rest is over
  vibrate: true,
};
