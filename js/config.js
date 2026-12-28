// ============================================================================
//  BEHIND THE SCENES: every number and rule of the game lives in this file.
//  Levels, decay, quests, perks and skills are recalculated from the raw workout
//  log each time, so changing a value here also corrects all past progress.
//  The same values can be tried live in Settings > Tuning lab.
// ============================================================================

export const APP = { noName: 'No name', name: 'VOLTT', version: '0.1.0',
  dev: true, // the Dev tab, with every animation and simulation. Put false before sharing the app.
};

// The live 3D demonstration on the page of an exercise (js/live3d.js). on: false brings back the pixel pictures.
export const LIVE = { on: true,
  pixels: 1300,  // sharpness: the side, in pixels, of the square it is drawn in before it is fitted to the screen
  look: 4,       // how pixelated the figure is for everyone, 0 (smooth) to 10. Chosen in the lab.
  grain: [0, 0.67, 1, 1.33, 1.67, 2, 2.5, 3, 3.5, 4.25, 5], // for each look: size of a pixel in points of the screen. 0: smooth; 2 (step 5): as in the pixel pictures
  melt: 0.034,   // m: how far the shading of the muscles melts together
  line: 0.0065,  // m: width of the contour
  margin: 1.12,  // air around the body in the card
  gear: 1.2,     // the gear moves the camera back by this much at most
  shadow: 2048,  // sharpness of the shadow on the floor
  ahead: 1200,   // ms after the app opens: the 3D is prepared, so the first exercise shows at once
  wait: 400,     // ms the phone gets to prepare the drawing in the background
  near: 12,      // how many of the exercises on the screen are fetched before you tap one
};

// Illustrations are loaded from this pinned address and kept on the phone for offline use.
export const IMAGE_BASE =
  'https://cdn.jsdelivr.net/gh/bryllim/workout-guide@aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/';

// The bars with a level.
export const MUSCLES = {
  chest:     { name: 'Chest',     color: '#ff4f9a' },
  back:      { name: 'Back',      color: '#9d7bff' },
  shoulders: { name: 'Shoulders', color: '#ffc233' },
  arms:      { name: 'Arms',      color: '#2fe0ff' },
  legs:      { name: 'Legs',      color: '#3dff9a' },
  core:      { name: 'Core',      color: '#ff8a3d' },
  cardio:    { name: 'Cardio',    color: '#1fe0c8' },
};

// The 21 muscles of the drawing (js/body.js), used by the exercise table. Each one has its own level.
// bar: its group above, used for the plan of the day, quests and player XP. also: other words for the search.
// helper: few or no exercises have it as main muscle, so helping is enough to count as planned and trained.
export const PARTS = {
  chest: { name: 'Chest', bar: 'chest', also: 'pecs' },
  frontdelt: { name: 'Front delts', bar: 'shoulders', also: 'shoulder anterior deltoid' }, sidedelt: { name: 'Side delts', bar: 'shoulders', also: 'shoulder middle lateral deltoid' },
  reardelt: { name: 'Rear delts', bar: 'shoulders', also: 'shoulder posterior deltoid' }, rotatorcuff: { name: 'Rotator cuff', bar: 'shoulders', also: 'infraspinatus supraspinatus teres minor subscapularis', helper: true },
  uppertraps: { name: 'Upper traps', bar: 'back', also: 'trapezius' }, lowertraps: { name: 'Mid-lower traps', bar: 'back', also: 'trapezius middle rhomboids upper' },
  lats: { name: 'Lats', bar: 'back', also: 'latissimus dorsi' }, teresmajor: { name: 'Teres major', bar: 'back', helper: true }, lowerback: { name: 'Lower back', bar: 'back', also: 'erector spinae' },
  biceps: { name: 'Biceps', bar: 'arms' }, triceps: { name: 'Triceps', bar: 'arms' }, brachioradialis: { name: 'Brachioradialis', bar: 'arms', also: 'forearm' }, forearms: { name: 'Forearms', bar: 'arms', also: 'grip' },
  abs: { name: 'Abs', bar: 'core' }, obliques: { name: 'Obliques', bar: 'core' },
  glutes: { name: 'Glutes', bar: 'legs' }, quads: { name: 'Quads', bar: 'legs' }, hamstrings: { name: 'Hamstrings', bar: 'legs' }, adductors: { name: 'Adductors', bar: 'legs', also: 'groin' }, calves: { name: 'Calves', bar: 'legs' },
};
export const PART_GROUPS = [
  ['Chest and shoulders', ['chest', 'frontdelt', 'sidedelt', 'reardelt', 'rotatorcuff']], ['Back', ['uppertraps', 'lowertraps', 'lats', 'teresmajor', 'lowerback']],
  ['Arms', ['biceps', 'triceps', 'brachioradialis', 'forearms']], ['Core', ['abs', 'obliques']], ['Legs', ['quads', 'hamstrings', 'glutes', 'adductors', 'calves']],
];
// Exercises created by the user in an older version have one broad word instead of these muscles.
export const BROAD = { Back: ['lats', 'lowertraps'], Shoulders: ['frontdelt', 'sidedelt'], Core: ['abs', 'obliques'], Cardio: ['cardio'] };
// The shared color scale: [from this level, color, name]. Every muscle climbs the same one.
export const TIERS = [
  [1, '#8b95ae', 'grey'], [3, '#4a8dff', 'blue'], [6, '#1fe0c8', 'turquoise'], [10, '#a06bff', 'violet'], [15, '#ff3d8b', 'pink'], [22, '#ffc93d', 'gold'],
];
export const tierOf = (level) => TIERS.filter(([from]) => level >= from).pop();

// ---- COLORS OF THE APP -------------------------------------------------------------
// accent: main neon. second, sun, sky: animations. link: small text buttons. glow: top of every page.
export const THEMES = {
  lime:    { name: 'Lime',        accent: '#c6ff3d', second: '#ff4f9a', link: '#2fe0ff', sun: '#ff9a3d', sky: '#190b2e', glow: '#1d1440' },
  vice:    { name: 'Vice',        accent: '#ff3d8b', second: '#ff9a3d', link: '#2fe0ff', sun: '#ffb13d', sky: '#260b36', glow: '#33103f' },
  voltage: { name: 'Voltage',     accent: '#1fe4ff', second: '#b14cff', link: '#c79bff', sun: '#8a5bff', sky: '#0b1238', glow: '#0b2848' },
  violet:  { name: 'Ultraviolet', accent: '#b07bff', second: '#ff5fa8', link: '#6fd8ff', sun: '#ff6fb5', sky: '#1b0b3a', glow: '#271258' },
  magma:   { name: 'Magma',       accent: '#ff7a1f', second: '#ff3d5a', link: '#ffc933', sun: '#ffd23d', sky: '#2b0d12', glow: '#3a160e' },
  cobalt:  { name: 'Cobalt',      accent: '#5b95ff', second: '#3dffc8', link: '#5ff0d0', sun: '#49e6ff', sky: '#0a1140', glow: '#0f2058' },
};
export const DEFAULT_THEME = 'vice';
export const THEME = { ...THEMES[DEFAULT_THEME] }; // the colors in use now, see setTheme in art.js

// Life skills: what training gives you outside the app.
export const TRAITS = {
  strength:  { name: 'Strength',    get color() { return THEME.accent; } },
  endurance: { name: 'Endurance',   color: '#1fe0c8' },
  mobility:  { name: 'Flexibility', color: '#ffb13d' },
  balance:   { name: 'Balance',     color: '#9d7bff' },
};

// Types of workout, each with its own color and look in the week circles.
// The type comes from the exercises, unless it is chosen by hand in the workout.
// look: solid | outline | glow | dashed
export const KINDS = {
  strength: { name: 'Strength',   get color() { return THEME.accent; }, look: 'solid' },
  cardio:   { name: 'Cardio',     color: '#1fe0c8', look: 'outline' },
  core:     { name: 'Core',       color: '#a98bff', look: 'glow' },
  stretch:  { name: 'Stretching', color: '#ffb13d', look: 'dashed' },
};

// The studies behind the numbers marked [1] to [9] are in RESEARCH.md.
export const TUNING = {
  splitBars: ['back', 'shoulders', 'arms', 'legs'], // groups shown as their own muscles in the plan of the day. Muscles marked `helper` only when they are the main one
  // ---- XP ------------------------------------------------------------------
  xp: {
    perSet: 10,            // one good set on the main muscle
    perCardioMinute: 2.5,  // one minute of cardio
    maxCardioMinutes: 120, // per exercise, so a typo cannot give 50 levels
    primaryShare: 1,       // share of set XP for the main muscle
    secondaryShare: 0.5,   // share for each secondary muscle (helps) [1]
    accessoryShare: 0.25,  // share for each accessory muscle (minor): it only holds still. A choice, not from a study. Never in the plan of the day
    minEffort: 0.25,       // a set far below the target reps still gives this share
    softCapSets: 11,       // sets per muscle in one session before XP slows down [2]
    softCapMult: 0.5,
    prBonus: 25,           // bonus for each personal record
  },

  // ---- MUSCLE AND CARDIO LEVELS (not the player level, which counts all the work) ----
  growth: {
    // Each extra weekly set gives a bit less [1]. A muscle gets full XP per set at `sets` a week, more per set below, less above.
    // The week is the last `days` days, so the way the sets are spread over the week does not matter. power: 1 = no slowdown.
    weekly: { sets: 10, power: 0.6, maxBonus: 1.5, days: 6.5 },
    // Cardio: the same idea with minutes [3]. perMinute: XP at `minutes` a week.
    cardio: { minutes: 150, power: 0.65, maxBonus: 1.5, perMinute: 0.67 },
    // Value of one rep: the heavier the weight, the more it counts [6] [11] [12]. possible = reps you could do with this weight, from your one-rep max.
    // A set gives reps / (possible - spare), never more than 1. Below `floor` reps a set cannot be full. Holds: seconds, with share of your record.
    // The one-rep max is the best of the last `sessions` sessions and of today.
    // Above `most` possible reps (or `mostSec` seconds for a hold) the weight is too light to build much muscle: the value drops.
    reps: { floor: 6, spare: 2, sessions: 5, holdShare: 0.8, most: 35, mostSec: 120 },
    // A lost level comes back faster [5]: this many times, or best XP ever / regainPer if that is more (about 10% of the best XP comes back each week).
    regain: 2, regainPer: 1000,
    // The four life skills have the same weekly slowdown. dose: raw XP of a normal week, which gives `gives` XP (level 15 after 1 year).
    skills: { gives: 80, dose: { strength: 140, endurance: 375, mobility: 100, balance: 50 } },
    // Minutes of these count double for the cardio level. The Easy / Hard button of a workout decides for one day.
    hardCardio: { mult: 2, list: ['running', 'jogging', 'treadmill-jog', 'treadmill-run', 'jump-rope', 'rowing', 'skierg', 'stair-climber', 'stair-climber-skip-step', 'stair-climber-side-step', 'stair-climber-kickback', 'assault-bike', 'battle-ropes'] },
  },
  // ---- STRENGTH (life skill and exercise levels) ----
  strength: {
    fullSets: 2,           // sets per exercise and session with full XP... [2]
    extraSet: 0.5,         // ...then this share for the next ones
    load: { at: 0.6, value: 0.4, slope: 2 }, // strength of a set: 0.4 at 60% of the one-rep max, full from 90%. Heavy weights build more strength [6] [13]
    skillRate: 0.5,        // life skill XP for each strength XP
    // Color of the three big lifts: one-rep max / body weight. gold: an elite lifter. shares: blue, turquoise, violet, pink, gold
    // Close to the usual strength standards (StrengthLevel, ExRx). Weighted pull-up and dip: body weight + extra weight.
    gold: { squat: { m: 2.83, f: 2.26 }, 'bench-press': { m: 1.95, f: 1.35 }, deadlift: { m: 3.25, f: 2.66 },
      'overhead-press': { m: 1.35, f: 0.95 }, 'barbell-row': { m: 1.75, f: 1.25 }, 'weighted-pull-up': { m: 1.85, f: 1.45 }, 'weighted-dip': { m: 2.15, f: 1.6 } },
    shares: [0.35, 0.5, 0.65, 0.8, 1],
  },

  // ---- PAST LIFTS: a new user who trained before logs a one-rep max (or weight x reps) of the big lifts, and gets back part of the levels ----
  // Each lift gets a color from its share of gold (strength.shares), and a level from that share: the same colors as the muscle levels (TIERS).
  // [share of gold, level]: 0 grey 1, 0.35 blue 3, 0.5 turquoise 6, 0.65 violet 10, 0.8 pink 15, 1 gold 22. Above gold it keeps climbing a little.
  past: {
    lifts: ['bench-press', 'squat', 'deadlift', 'overhead-press', 'barbell-row', 'weighted-pull-up', 'weighted-dip'],
    levels: [[0, 1], [0.35, 3], [0.5, 6], [0.65, 10], [0.8, 15], [1, 22], [1.25, 26]],
    // A muscle gets the average level of the lifts that train it (main 1, helping 0.5, holding still 0.25),
    // times its share of training (sum of those shares, at most 1): the calves only hold the deadlift, so they get a quarter.
    share: 0.8,   // the levels come back at this share of their XP. The rest comes back fast with training (growth.regain): the best XP ever is the full level
    player: 1,    // player XP: the XP of the muscle groups, times this
  },

  // ---- LEVEL CURVES: total XP for level n = base * (n - 1) ^ power ------------
  curves: {
    muscle:   { base: 26,  power: 2 }, // fast at first, then slower, as in long studies [7]. 100 XP a week = level 15 after 1 year, 22 after 2
    trait:    { base: 60,  power: 1.6 },
    exercise: { base: 40,  power: 1.5 },
    player:   { base: 174, power: 2 }, // counts all the work and never drops. 5 workouts a week: Storm Bringer after 2 years
  },
  exerciseGainXp: 12,      // exercise XP for each 1% of strength gained since day one

  // ---- DECAY: levels drop when a planned muscle is not trained -----------
  decay: {
    holdDays: 7,           // a planned muscle keeps its level this many whole days. One session a week is enough [9]. Stricter than the studies [8], for the game
    minSets: 2,            // sets (helping muscles count half) needed to count as trained
    perDay: 0.015,         // then it loses 1.5% of its XP per day
    floor: 0.4,            // never below this share of its best ever XP (about 60% of the level)
    cardio: { holdDays: 7, perDay: 0.02 }, // fitness fades sooner than muscle [8]
    unplannedDays: null,   // muscles absent from your splits: null = never drop, or a number of days
  },

  // ---- HIDDEN CATEGORIES (last column of exercises.js) ---------------------------
  // xp: multiplier | size: multiplier for the muscle levels (xp if absent; heavy and light sets build the same muscle [6]) | scheme: default scheme | step: weight step multiplier | traits: life skill shares
  categories: {
    power_lower:  { xp: 1.4, size: 1, scheme: 'heavy',      step: 2, traits: { strength: 1 } },
    power_upper:  { xp: 1.2, size: 1, scheme: 'heavy',      step: 1, traits: { strength: 1 } },
    accessory:    { xp: 1.0, scheme: 'highrep',    step: 1, traits: { strength: 0.7, endurance: 0.2 } },
    isolation:    { xp: 0.8, size: 1, scheme: 'highrep',    step: 1, traits: { strength: 0.5, endurance: 0.2 } },
    bodyweight:   { xp: 1.0, scheme: 'bodyweight', step: 1, traits: { strength: 0.6, endurance: 0.4 } },
    balance:      { xp: 1.1, scheme: 'bodyweight', step: 1, traits: { balance: 1, strength: 0.4 } },
    hold:         { xp: 0.9, scheme: 'hold',       step: 1, traits: { endurance: 0.4, balance: 0.4, strength: 0.3 } },
    conditioning: { xp: 1.0, scheme: 'bodyweight', step: 1, traits: { endurance: 1 } },
    mobility:     { xp: 0.5, size: 0, scheme: 'stretch',    step: 1, traits: { mobility: 2 } },
    cardio:       { xp: 1.0, scheme: 'steady',     step: 1, traits: { endurance: 1 }, cardio: true, otherShare: 0.02 },
  },

  // ---- FINE-TUNING OF SINGLE EXERCISES ---------------------------------------------
  // Any of: category, xp (extra multiplier), scheme, stepKg, stepLb, muscles, traits, curve
  exercises: {
    // Example: 'bench-press': { xp: 1.1, muscles: { chest: 1, arms: 0.4, shoulders: 0.4 } },
    'side-plank':            { scheme: 'hold' },
    'bulgarian-split-squat': { scheme: 'highrep' },
    'step-up':               { scheme: 'highrep' },
    'single-leg-romanian-deadlift': { scheme: 'highrep' },
    'deadlift':              { muscles: { legs: 1, back: 0.8, arms: 0.3, core: 0.5 } },
    'sumo-deadlift':         { muscles: { legs: 1, back: 0.6, arms: 0.3, core: 0.5 } },
    'trap-bar-deadlift':     { muscles: { legs: 1, back: 0.6, arms: 0.3, core: 0.5 } },
  },

  // ---- PROGRESSION SCHEMES -----------------------------------------------------------
  // All work the same way: stay in the min-max range, and when every set reaches max,
  // move up. unit: reps | sec | min. fits: exercise types that can use the scheme.
  schemes: {
    heavy:      { name: 'Heavy',      unit: 'reps', sets: 4, min: 4,  max: 6,  rest: 180, fits: ['weight', 'assist'] },
    highrep:    { name: 'High-rep',   unit: 'reps', sets: 3, min: 10, max: 15, rest: 90,  fits: ['weight', 'assist'] },
    bodyweight: { name: 'Bodyweight', unit: 'reps', sets: 3, min: 6,  max: 15, rest: 90,  fits: ['body', 'weight', 'assist'] },
    hold:       { name: 'Hold',       unit: 'sec',  sets: 3, min: 20, max: 60, rest: 60,  add: 5, fits: ['hold', 'carry'] },
    stretch:    { name: 'Stretch',    unit: 'sec',  sets: 2, min: 30, max: 60, rest: 15,  add: 5, fits: ['hold'] },
    steady:     { name: 'Steady',     unit: 'min',  sets: 1, min: 15, max: 45, rest: 0,   add: 2, fits: ['cardio'] },
    // More rep ranges, used by the ready-made programs (programs.js). Same rule as Heavy and High-rep.
    low:        { name: 'Low-rep',    unit: 'reps', sets: 3, min: 6,  max: 8,  rest: 150, fits: ['weight', 'assist', 'body'], more: true },
    mid:        { name: 'Mid-rep',    unit: 'reps', sets: 3, min: 8,  max: 10, rest: 120, fits: ['weight', 'assist', 'body'], more: true },
    moderate:   { name: 'Moderate',   unit: 'reps', sets: 3, min: 10, max: 12, rest: 90,  fits: ['weight', 'assist', 'body'], more: true },
    pump:       { name: 'Pump',       unit: 'reps', sets: 3, min: 12, max: 15, rest: 75,  fits: ['weight', 'assist', 'body'], more: true },
    burn:       { name: 'Burn',       unit: 'reps', sets: 3, min: 15, max: 20, rest: 60,  fits: ['weight', 'assist', 'body'], more: true },
    endurance:  { name: 'Endurance',  unit: 'reps', sets: 2, min: 20, max: 30, rest: 60,  fits: ['weight', 'assist', 'body'], more: true },
    // Set by a program for one exercise (its own min and max): any other range, or one exact number of reps (min = max).
    // Exact: when every set gets all its reps, the weight goes up. AMRAP: as many reps as you can, at least min (open: no top).
    range:      { name: 'Range',      unit: 'reps', sets: 3, min: 8,  max: 12, rest: 90,  fits: ['weight', 'assist', 'body'], own: true },
    exact:      { name: 'Exact reps', unit: 'reps', sets: 3, min: 8,  max: 8,  rest: 120, fits: ['weight', 'assist', 'body'], own: true },
    amrap:      { name: 'AMRAP',      unit: 'reps', sets: 1, min: 1,  max: 1,  rest: 180, fits: ['weight', 'assist', 'body'], own: true, open: true },
    // The weight is a share of a one-rep max (programs.js), the reps are exact. No double progression: the program goes up by itself.
    percent:    { name: 'Share of max', unit: 'reps', sets: 3, min: 5, max: 5, rest: 180, fits: ['weight'], own: true, program: true },
    // The programs below. Never proposed as a normal scheme.
    smolovjr:   { name: 'Smolov Jr',  unit: 'reps', sets: 6, min: 3,  max: 6,  rest: 180, program: true, fits: ['weight'] },
    five31:     { name: '5/3/1',      unit: 'reps', sets: 3, min: 1,  max: 5,  rest: 180, program: true, fits: ['weight'] },
  },
  // ---- PROGRAMS ------------------------------------------------------------------------
  // Weights are shares of the training max = `of` x one-rep max. Upper and lower body lifts do not grow at the same speed.
  programs: {
    smolovjr: { of: 0.9, perWeek: 4, weeks: 3, lifts: ['squat', 'bench-press'], text: '3 hard weeks, 4 times a week. Only for this lift.',
      days: [[6, 6, 0.7], [7, 5, 0.75], [8, 4, 0.8], [10, 3, 0.85]],      // sets, reps, share
      add: { kg: { upper: 2.5, lower: 5 }, lb: { upper: 5, lower: 10 } }, // more weight each week
      least: { squat: { m: 1.5, f: 0.75 }, 'bench-press': { m: 1.25, f: 0.5 } } }, // a warning below this one-rep max / body weight
    five31: { of: 0.9, perWeek: 1, weeks: 3, lifts: ['squat', 'bench-press', 'deadlift', 'overhead-press'], text: 'Once a week, in cycles of 3 weeks. Slow and steady, for months.',
      days: [[[5, 0.65], [5, 0.75], [5, 0.85]], [[3, 0.7], [3, 0.8], [3, 0.9]], [[5, 0.75], [3, 0.85], [1, 0.95]]], // [reps, share] of each set. The last one: as many as you can
      add: { kg: { upper: 2.5, lower: 5 }, lb: { upper: 5, lower: 10 } } }, // more weight each cycle
  },
  // ---- HARDER VERSIONS of body weight exercises, offered at the top of the rep range ------------
  ladders: [
    ['wall-push-up', 'knee-push-up', 'incline-push-up', 'push-up', 'decline-push-up', 'archer-push-up', 'weighted-push-up'],
    ['negative-pull-up', 'assisted-pull-up', 'pull-up', 'weighted-pull-up'],
    ['assisted-chin-up', 'chin-up', 'weighted-chin-up'],
    ['bodyweight-squat', 'forward-lunge', 'assisted-pistol-squat', 'pistol-squat'],
    ['pike-push-up', 'feet-elevated-pike-push-up', 'wall-handstand-push-up', 'handstand-push-up'],
    ['bench-dip', 'assisted-dip', 'dip', 'weighted-dip'],
  ],
  // The ready-made programs (programs.js): parts of a set, warm-ups and rounding.
  rx: {
    round: { kg: 2.5, lb: 5 },          // weights from a share of a one-rep max, rounded like the sheet (MROUND)
    amrapUp: 5,                         // AMRAP with a weight: this many reps over the minimum, and the weight goes up
    drop: [0.25, 0.35],                 // "DS" without a number: the drop takes this share off (the middle is suggested)
    warmup: { from: 0.4, to: 0.85, one: 0.6, reps: [8, 5, 3, 2, 1] }, // warm-up sets: share of the work weight, from light to heavy
    maxes: { squat: 'squat', bench: 'bench-press', deadlift: 'deadlift', ohp: 'overhead-press' }, // the lifts of the one-rep maxes
  },
  progression: {
    missesBeforeDrop: 2,   // sessions in a row below the minimum before going lighter
    dropTo: 0.9,           // ...to 90% of the weight
    layoffDays: 28,        // after a break this long, restart lighter
    layoffTo: 0.9,
    moreReps: 20,          // when the next weight is too big a jump: one more rep each time, up to this
    repsInReserve: 2,      // safety margin when estimating a first weight from another scheme
    e1rmMaxReps: 20,       // sets above this count as this many reps in the one-rep-max estimate
    familyMargin: [1, 0.9, 0.85], // first weight taken from another exercise (families.js): 0, 1, 2+ rough steps
  },
  // First weight of an exercise, as a share of body weight, for a man of level Pro. Careful on purpose: the app adds weight quickly.
  // lifts: one exercise (dumbbells: weight of one hand). categories: all the others.
  start: {
    level: { noob: 0.6, pro: 1, hacker: 1.6 },
    woman: { chest: 0.6, back: 0.65, shoulders: 0.6, arms: 0.6, legs: 0.75, core: 0.75 },
    highrep: 0.75, oneDumbbell: 0.4, bar: { kg: 20, lb: 45 },
    categories: { power_lower: 0.5, power_upper: 0.35, accessory: 0.2, isolation: 0.1, balance: 0.2 },
    lifts: {
      squat: 0.5, 'front-squat': 0.4, deadlift: 0.6, 'romanian-deadlift': 0.45, 'hip-thrust': 0.6, 'leg-press': 0.9, 'leg-extension': 0.3, 'leg-curl': 0.25, 'standing-calf-raise': 0.4,
      'bench-press': 0.45, 'close-grip-bench-press': 0.35, 'incline-bench-press': 0.38, 'overhead-press': 0.28, 'barbell-row': 0.38, 'lat-pulldown': 0.45, 'seated-row': 0.4, 'face-pull': 0.12, 'cable-external-rotation': 0.04, 'side-lying-external-rotation': 0.025,
      'tricep-pushdown': 0.18, 'lateral-raise': 0.05, 'rear-delt-fly': 0.05, 'bicep-curl': 0.09, 'hammer-curl': 0.1,
    },
  },
  // Smallest weight step by equipment. Can be changed in Settings.
  steps: {
    kg: { Barbell: 2.5, Dumbbell: 2, Machine: 5, Cable: 2.5, Kettlebell: 4, other: 2.5 },
    lb: { Barbell: 5,   Dumbbell: 5, Machine: 10, Cable: 5,  Kettlebell: 10, other: 5 },
  },

  // ---- RANKS (player level) --------------------------------------------------------------
  ranks: [
    [1, 'Rookie'], [4, 'Spark'], [8, 'Live Wire'], [13, 'Powerhouse'],
    [19, 'High Voltage'], [26, 'Titan'], [34, 'Storm Bringer'], [45, 'Legend'],
  ],

  // ---- QUESTS ------------------------------------------------------------------------------
  // The main quest each week is to do every planned workout. The five side quests are written on Monday for this user (weekQuests in engine.js).
  mainQuestXp: 120,
  quests: {
    plan:     { xp: 50, share: 0.9 },            // this share of the planned sets
    progress: { xp: 60, most: 5, first: 2 },     // beat your last result on 1 to `most` exercises, from your recent weeks
    muscle:   { xp: 40, more: 4 },               // a bit more: sets for one of the muscles your plan forgets
    cardio:   { xp: 40, more: 15, least: 20 },   // a bit more: minutes over your usual week
    stretch:  { xp: 40, more: 3, least: 4 },     // a bit more: stretching sets over your plan
  },
  goalXp: 200,             // reaching one of your own main goals

  // ---- RUNS (rogue-like) ----------------------------------------------------------------------
  // The workouts planned in a week make a run. After each workout you pick 1 of 3 cards, for the next one. Too slow and the run is lost.
  run: { maxDays: 9, choices: 3, completeXp: 60 },
  // Cards: fixed XP for one small job in the next workout. They never change the levels of the muscles. kind: one of each is offered.
  // boss: only before a boss (true) or never before one (false).
  perks: [
    { id: 'surge',    kind: 'safe', xp: 15, icon: 'bolt',   name: 'Surge',          text: 'Finish your next workout', boss: false },
    { id: 'cooldown', kind: 'safe', xp: 15, icon: 'body',   name: 'Cooldown',       text: 'Do 2 stretching sets', sets: 2 },
    { id: 'battery',  kind: 'safe', xp: 0,  icon: 'shield', name: 'Backup Battery', text: 'Levels hold 2 more days', days: 2 },
    { id: 'net',      kind: 'safe', xp: 40, icon: 'shield', name: 'Safety Net',     text: 'XP even if the boss wins', boss: true },
    { id: 'full',     kind: 'work', xp: 20, icon: 'check',  name: 'Full Charge',    text: 'Do every planned set' },
    { id: 'ontime',   kind: 'work', xp: 20, icon: 'timer',  name: 'On Schedule',    text: 'Train on the planned day', boss: false },
    { id: 'turbine',  kind: 'work', xp: 20, icon: 'run',    name: 'Heart Turbine',  text: 'Add 10 minutes of cardio', minutes: 10 },
    { id: 'beat',     kind: 'hard', xp: 30, icon: 'flame',  name: 'Beat yourself',  text: 'Beat your last time: {exercise}',
      names: { chest: 'Chest Current', back: 'Wing Span', shoulders: 'Boulder Coils', arms: 'Live Cables', legs: 'Pistons', core: 'Core Reactor' } },
    { id: 'records',  kind: 'hard', xp: 30, icon: 'trophy', name: 'Record Hunter',  text: 'Break a personal record', boss: false },
    { id: 'bet',      kind: 'hard', xp: 20, icon: 'skull',  name: 'Boss Bet',       text: 'Beat the boss', boss: true },
  ],

  // ---- BOSSES ---------------------------------------------------------------------------------
  // One a week: a precise goal on an exercise of your plan, chosen by the app on Monday. All types: see bossTypes in engine.js.
  boss: {
    xp: 80, tries: 2,
    weights: { comeback: 12, test: 5, volume: 3, harder: 4, revanche: 3, endurance: 2, reps: 2 }, // how often each type is drawn
    classic: 3,            // the big exercises of the list below are drawn this many times more often
    testReps: 5, testEvery: 28, testStep: 0.015, // a test: 5 reps, not more than once in 28 days per exercise, 1.5% heavier per notch
    stale: 21,             // days without a record before a volume boss
    volume: 1, volumeStep: 0.04, // volume: one more set, with this share of your usual reps in each
    long: 1.1, longStep: 0.05, // endurance: share of your last time
    harderAt: 15, harderReps: 3, harderSafe: 0.9, // a harder version, from 15 reps: 3 reps the first time, then one more than last time. First extra weight: from this share of the one-rep max
    away: 21,              // days without an exercise before a revanche
    notch: { win: 1, loss: -2, most: 6 }, // the difficulty follows your results
    classics: ['bench-press', 'squat', 'deadlift', 'overhead-press', 'barbell-row', 'pull-up', 'dip', 'push-up', 'chin-up', 'lat-pulldown', 'running', 'weighted-pull-up', 'weighted-dip'],
  },
  // Who guards what. The first line that fits wins. Several bosses with the same rule: one is drawn at random each week. ids: words in the name of the exercise, main: main muscle, first: where the first main muscle is, category, type: type of boss.
  bosses: [
    { id: 'couch', name: 'Captain Couch', type: 'comeback' }, { id: 'row', name: 'Barserker', ids: 'row$|^rowing$' }, { id: 'cardio', name: 'Regieleki', category: 'cardio' }, { id: 'stretch', name: 'Stretch the Dog', category: 'mobility' },
    { id: 'deadlift', name: 'Rust King', ids: 'deadlift' }, { id: 'squat', name: 'Squatzilla', ids: 'squat|leg-press|lunge' },
    { id: 'press', name: 'Sergeant Major Barbell', ids: 'pike|handstand|shoulder-press|overhead-press|(seated|standing)-dumbbell-press|push-press|landmine-press|wall-walk|arnold' }, { id: 'crab', name: 'Sergeant Crab', ids: 'push-up' },
    { id: 'pull', name: 'Grip Reaper', ids: 'pull-up|chin-up|pulldown|^(dead|active)-hang$' }, { id: 'dip', name: 'Dip Nukem', ids: '^(weighted-|chest-|assisted-|bench-|chair-)?dip$' },
    { id: 'bench', name: 'Bench Kong', main: 'chest' }, { id: 'plateau', name: 'Lady Plateau', group: 'core' },
    { id: 'legs', name: 'Chun-Legs', first: 'legs' }, { id: 'mewtwo', name: 'Mewtwo-Plate', first: 'legs' }, // glutes, hamstrings, calves and what is left for the legs
    { id: 'arms', name: 'Quagmire' }, { id: 'bravo', name: 'Johnny Bravo' }, { id: 'strongbob', name: 'StrongBob' }, // no rule: the arms and everything else of the upper body
  ],

  // ---- SKILLS TO UNLOCK ---------------------------------------------------------------------------
  // Each line is a ladder: one exercise (or several that count the same) and its goals, from the easiest to the hardest.
  // Goals: kg and lb (weight lifted once), bodyweight (times your weight, placed between the others), reps, sec, min, km, or the level of a life skill.
  // more: what comes after. names: a nickname for some goals.
  skills: {
    strength: [
      { id: 'bench',  name: 'Bench Press',    any: ['bench-press'], kg: [40, 60, 80, 100, 120, 140, 160], lb: [95, 135, 185, 225, 275, 315, 365], bodyweight: [1, 1.5], names: { bodyweight1: 'Own Weight' } },
      { id: 'squat',  name: 'Squat',          any: ['squat'], kg: [40, 60, 80, 100, 120, 140, 160, 180, 200], lb: [95, 135, 185, 225, 275, 315, 365, 405, 455], bodyweight: [1, 1.5, 2], names: { 'bodyweight1.5': 'Pillar' } },
      { id: 'dead',   name: 'Deadlift',       any: ['deadlift', 'sumo-deadlift', 'trap-bar-deadlift'], kg: [60, 80, 100, 120, 140, 160, 180, 200, 220], lb: [135, 185, 225, 275, 315, 365, 405, 455, 495], bodyweight: [1, 1.5, 2, 2.5], names: { bodyweight2: 'Earth Mover' } },
      { id: 'press',  name: 'Overhead Press', any: ['overhead-press'], kg: [30, 40, 50, 60, 70, 80, 100], lb: [65, 95, 115, 135, 155, 185, 225], bodyweight: [0.5, 0.75, 1] },
      { id: 'row',    name: 'Barbell Row',    any: ['barbell-row'], kg: [40, 60, 80, 100, 120, 140], lb: [95, 135, 185, 225, 275, 315], bodyweight: [1] },
      { id: 'pullup', name: 'Pull-up',        any: ['pull-up', 'chin-up', 'neutral-grip-pull-up', 'weighted-pull-up', 'weighted-chin-up'], reps: [1, 3, 5, 8, 10, 12, 15, 20], names: { reps1: 'Above the Bar', reps10: 'Gravity Rebel' },
        more: { name: 'Weighted', any: ['weighted-pull-up', 'weighted-chin-up'], kg: [10, 20, 30, 40], lb: [25, 45, 70, 90] } },
      { id: 'dip',    name: 'Dip',            any: ['dip', 'chest-dip', 'weighted-dip'], reps: [1, 5, 10, 15, 20, 30], more: { name: 'Weighted', any: ['weighted-dip'], kg: [10, 20, 40, 60], lb: [25, 45, 90, 135] } },
      { id: 'pushup', name: 'Push-up',        any: ['push-up'], reps: [5, 10, 20, 30, 40, 50, 75, 100], names: { reps20: 'Solid Base' } },
      { id: 'abs',    name: 'Hanging Leg Raise', any: ['hanging-leg-raise'], reps: [5, 10, 15, 20], more: { name: 'Dragon flag', any: ['dragon-flag'], reps: [1, 5], names: { reps5: 'Dragon Flag' } } },
    ],
    endurance: [
      { id: 'run',    name: 'Running',        any: ['running', 'jogging', 'treadmill-jog', 'treadmill-run'], km: [1, 3, 5, 10, 15, 21.1, 42.2], names: { km5: 'Five Alive', km10: 'Night Runner' } },
      { id: 'cardio', name: 'Cardio without stopping', any: ['running', 'jogging', 'treadmill-jog', 'treadmill-run', 'cycling', 'rowing', 'swimming', 'elliptical', 'stair-climber', 'stair-climber-skip-step', 'stair-climber-side-step', 'stair-climber-kickback', 'assault-bike', 'skierg', 'jump-rope'], min: [10, 20, 30, 45, 60, 90], names: { min30: 'Second Wind' } },
      { id: 'plank',  name: 'Plank',          any: ['plank'], sec: [30, 60, 90, 120, 180, 300], names: { sec60: 'Still as Steel', sec180: 'Monument' } },
      { id: 'engine', name: 'Endurance level', trait: 'endurance', level: [3, 6, 10, 15], names: { level6: 'Big Engine' } },
    ],
    mobility: [
      { id: 'fold',   name: 'Forward fold',   any: ['seated-forward-fold-stretch', 'hamstring-stretch'], sec: [30, 60, 90, 120], names: { sec60: 'Folding Knife' } },
      { id: 'cossack', name: 'Cossack Squat', any: ['cossack-squat'], reps: [3, 5, 8, 12], names: { reps8: 'Side Winder' } },
      { id: 'supple', name: 'Flexibility level', trait: 'mobility', level: [2, 5, 10, 15], names: { level2: 'Loosened Up', level5: 'Elastic' } },
    ],
    balance: [
      { id: 'side',   name: 'Side Plank',     any: ['side-plank'], sec: [20, 45, 60, 90], names: { sec45: 'Tightrope' } },
      { id: 'sldl',   name: 'Single-Leg Deadlift', any: ['single-leg-romanian-deadlift'], reps: [5, 10, 15], names: { reps10: 'Flamingo' } },
      { id: 'pistol', name: 'Pistol Squat',   any: ['pistol-squat'], reps: [1, 3, 5, 10], names: { reps1: 'One-Leg Wonder' } },
      { id: 'lsit',   name: 'L-sit',          any: ['l-sit-hold'], sec: [5, 10, 15, 30], names: { sec15: 'Levitation' } },
      { id: 'hspu',   name: 'Handstand Push-up', any: ['wall-handstand-push-up', 'handstand-push-up'], reps: [1, 3, 5, 10], names: { reps1: 'Upside Down' } },
    ],
  },

  streakMinSessions: 2,    // sessions a week to keep the weekly streak
  backupReminderSessions: 5,
};

// ---- READY-MADE WORKOUTS ---------------------------------------------------------
// Items: 'exercise' (default scheme) or ['exercise', 'scheme', sets]
export const STARTER_WORKOUTS = [
  { id: 'w-push',  name: 'Push',           items: ['bench-press', 'overhead-press', ['incline-dumbbell-press', 'highrep'], 'lateral-raise', 'tricep-pushdown'] },
  { id: 'w-pull',  name: 'Pull',           items: ['barbell-row', 'lat-pulldown', 'seated-row', 'face-pull', 'bicep-curl'] },
  { id: 'w-legs',  name: 'Legs',           items: ['squat', ['romanian-deadlift', 'highrep'], 'leg-press', 'leg-curl', 'standing-calf-raise', 'plank'] },
  { id: 'w-cardio',name: 'Cardio + Core',  items: ['running', 'plank', 'dead-bug', 'side-plank', 'hamstring-stretch'] },
  { id: 'w-run',   name: 'Easy Run',       items: ['running', 'kneeling-hip-flexor-stretch', 'hamstring-stretch'] },
  { id: 'w-upper', name: 'Upper Body',     items: ['bench-press', 'barbell-row', ['seated-dumbbell-press', 'highrep'], 'lat-pulldown', 'bicep-curl', 'tricep-pushdown'] },
  { id: 'w-lower', name: 'Lower Body',     items: ['squat', ['hip-thrust', 'highrep'], 'bulgarian-split-squat', 'leg-curl', 'standing-calf-raise', 'plank'] },
  { id: 'w-fulla', name: 'Full Body A',    items: ['squat', 'bench-press', 'seated-row', 'lateral-raise', 'plank', 'standing-calf-raise'] },
  { id: 'w-fullb', name: 'Full Body B',    items: ['deadlift', 'overhead-press', 'lat-pulldown', 'walking-lunge', 'dead-bug'] },
  { id: 'w-home',  name: 'Home, No Gear',  items: ['push-up', 'bodyweight-squat', 'reverse-snow-angel', 'glute-bridge', 'pike-push-up', 'plank', 'calf-raise'] },
  { id: 'w-pls',   name: 'Squat Day',       items: ['squat', ['leg-press', 'highrep'], 'leg-curl', 'hanging-leg-raise', 'standing-calf-raise'] },
  { id: 'w-plb',   name: 'Bench Day',       items: ['bench-press', 'close-grip-bench-press', 'barbell-row', 'tricep-pushdown', 'face-pull'] },
  { id: 'w-pld',   name: 'Deadlift Day',    items: ['deadlift', ['romanian-deadlift', 'highrep'], 'lat-pulldown', 'plank'] },
  { id: 'w-bbc',   name: 'Chest + Triceps', items: [['bench-press', 'highrep'], ['incline-dumbbell-press', 'highrep'], 'cable-fly', 'tricep-pushdown', 'overhead-tricep-extension'] },
  { id: 'w-bbb',   name: 'Back + Biceps',   items: ['lat-pulldown', ['barbell-row', 'highrep'], 'seated-row', 'bicep-curl', 'hammer-curl'] },
  { id: 'w-bbl',   name: 'Leg Day',         items: [['squat', 'highrep'], ['leg-press', 'highrep'], 'leg-extension', 'leg-curl', 'standing-calf-raise'] },
  { id: 'w-bbs',   name: 'Shoulders + Abs', items: ['seated-dumbbell-press', 'lateral-raise', 'rear-delt-fly', 'cable-crunch', 'hanging-leg-raise'] },
  { id: 'w-cap',   name: 'Push + Legs',     items: ['push-up', 'dip', 'pike-push-up', 'bodyweight-squat', 'forward-lunge', 'calf-raise'] },
  { id: 'w-cau',   name: 'Pull + Core',     items: ['pull-up', 'chin-up', 'inverted-row', 'hanging-leg-raise', 'plank'] },
  { id: 'w-mob',   name: 'Mobility',       items: ['worlds-greatest-stretch', 'cat-cow-stretch', 'kneeling-hip-flexor-stretch', 'hamstring-stretch', 'childs-pose', 'bird-dog'] },
];
// A split is a folder of workouts, with the workout of each day from Monday to Sunday (0 = rest, 1 = first workout...).
// Splits are flexible: the workouts follow their order on the days the user trains. With fixed: true, each workout stays on its day.
export const STARTER_SPLITS = [
  { id: 'r-ppl',  name: 'Push Pull Legs',   workouts: ['w-push', 'w-pull', 'w-legs'], days: [1, 0, 2, 0, 3, 0, 0] },
  { id: 'r-ul',   name: 'Upper / Lower',    workouts: ['w-upper', 'w-lower'],         days: [1, 2, 0, 1, 2, 0, 0] },
  { id: 'r-full', name: 'Full Body',        workouts: ['w-fulla', 'w-fullb'],         days: [1, 0, 2, 0, 1, 0, 0] },
  { id: 'r-pl',   name: 'Powerlifting',     workouts: ['w-pls', 'w-plb', 'w-pld'],    days: [1, 0, 2, 0, 3, 0, 0] },
  { id: 'r-bb',   name: 'Bodybuilding',     workouts: ['w-bbc', 'w-bbb', 'w-bbl', 'w-bbs'], days: [1, 2, 0, 3, 4, 0, 0] },
  { id: 'r-cali', name: 'Calisthenics',     workouts: ['w-cap', 'w-cau'],             days: [1, 2, 0, 1, 2, 0, 0] },
  { id: 'r-home', name: 'Home, No Gear',    workouts: ['w-home'],                     days: [1, 0, 1, 0, 1, 0, 0] },
  { id: 'r-run',  name: 'Running',          workouts: ['w-run', 'w-cardio'],          days: [0, 1, 0, 0, 0, 2, 0] },
  { id: 'r-mob',  name: 'Mobility',         workouts: ['w-mob'],                      days: [0, 0, 0, 1, 0, 0, 1] },
];
export const STARTER_PLAN = ['r-ppl', 'r-run']; // splits followed on the first day

// Goals on the first launch, and the split suggested for 1 to 6 days a week.
// type: lift | body | cardio | stretch. Two goals of different types share the days.
// runs: adds running, from this number of days. half: running takes half of the days instead of a third.
const SPLIT_FOR = { strength: ['r-full', 'r-full', 'r-full', 'r-ul', 'r-ppl', 'r-ppl'] };
export const GOALS = {
  strength:     { name: 'Strength',     icon: 'weight', type: 'lift', splits: SPLIT_FOR.strength },
  bodybuilding: { name: 'Bodybuilding', icon: 'arm',    type: 'lift', splits: ['r-full', 'r-full', 'r-ppl', 'r-bb', 'r-bb', 'r-bb'], highrep: true },
  powerlifting: { name: 'Powerlifting', icon: 'trophy', type: 'lift', splits: ['r-full', 'r-full', 'r-pl', 'r-pl', 'r-pl', 'r-pl'], first: true },
  calisthenics: { name: 'Calisthenics', icon: 'ring',   type: 'body', splits: ['r-cali'] },
  cardio:       { name: 'Cardio',       icon: 'run',    type: 'cardio', splits: ['r-run'] },
  flexibility:  { name: 'Flexibility',  icon: 'body',   type: 'stretch', splits: ['r-mob'] },
  weight:       { name: 'Lose weight',  icon: 'flame',  type: 'lift', splits: SPLIT_FOR.strength, runs: 2, half: true },
  fitness:      { name: 'Stay fit',     icon: 'shield', type: 'lift', splits: SPLIT_FOR.strength, runs: 3 },
};
export const MAX_GOALS = 2;

// Experience: changes the number of sets and the first weights (TUNING.start).
export const EXPERIENCE = {
  noob:   { name: 'Noob',   text: 'New to this',    sets: -1 },
  pro:    { name: 'Pro',    text: 'Trains often',   sets: 0 },
  hacker: { name: 'Hacker', text: 'Years of it',    sets: 1, firstOnly: 2 }, // one more set on the first 2 exercises
};
// Equipment. A full gym includes the two others. Nothing selected = body weight only.
export const GEAR = {
  gym:       { name: 'Full gym',           text: 'Barbells, machines, cables', icon: 'gym' },
  dumbbells: { name: 'Dumbbells',          text: 'At home or anywhere',        icon: 'weight' },
  bars:      { name: 'Calisthenics park',  text: 'Pull-up and dip bars',       icon: 'bars' },
};
// Exercises that need a pull-up or dip bar. The rest follows the equipment column of the exercise table.
export const NEEDS_BARS = ['pull-up', 'weighted-pull-up', 'chin-up', 'weighted-chin-up', 'neutral-grip-pull-up', 'dip', 'chest-dip', 'weighted-dip', 'hanging-leg-raise', 'inverted-row', 'towel-pull-up', 'ring-dip'];
// Without the right equipment, an exercise becomes the first one of its list that is possible and not in the workout yet.
export const INSTEAD = {
  'bench-press': ['dumbbell-bench-press', 'push-up', 'wide-push-up'], 'close-grip-bench-press': ['dumbbell-skull-crusher', 'dip', 'diamond-push-up'], 'incline-dumbbell-press': ['decline-push-up', 'push-up'],
  'cable-fly': ['dumbbell-fly', 'wide-push-up'], 'overhead-press': ['standing-dumbbell-press', 'pike-push-up'], 'seated-dumbbell-press': ['pike-push-up'], 'lateral-raise': ['prone-t-raise'],
  'rear-delt-fly': ['prone-t-raise', 'prone-y-raise'], 'face-pull': ['rear-delt-fly', 'prone-y-raise'], 'barbell-row': ['dumbbell-bent-over-row', 'inverted-row', 'reverse-snow-angel'],
  'seated-row': ['one-arm-dumbbell-row', 'inverted-row', 'doorway-row'], 'lat-pulldown': ['pull-up', 'one-arm-dumbbell-row', 'dumbbell-bent-over-row', 'towel-row'],
  'pull-up': ['dumbbell-bent-over-row', 'towel-row'], 'inverted-row': ['one-arm-dumbbell-row', 'reverse-snow-angel'], 'chin-up': ['bicep-curl', 'doorway-row'],
  'bicep-curl': ['chin-up', 'doorway-row', 'superman'], 'hammer-curl': ['commando-pull-up', 'superman', 'prone-y-raise'], 'tricep-pushdown': ['dumbbell-overhead-tricep-extension', 'dip', 'diamond-push-up', 'bench-dip'],
  'overhead-tricep-extension': ['tricep-kickback', 'bench-dip', 'diamond-push-up'], dip: ['dumbbell-skull-crusher', 'diamond-push-up'], squat: ['goblet-squat', 'bodyweight-squat'], deadlift: ['dumbbell-sumo-deadlift', 'single-leg-glute-bridge'],
  'romanian-deadlift': ['dumbbell-romanian-deadlift', 'lying-hamstring-walkout'], 'hip-thrust': ['dumbbell-hip-thrust', 'single-leg-glute-bridge'], 'leg-press': ['bulgarian-split-squat', 'forward-lunge'],
  'leg-curl': ['lying-hamstring-walkout', 'glute-bridge'], 'leg-extension': ['step-up', 'wall-sit'], 'standing-calf-raise': ['single-leg-calf-raise'], 'bulgarian-split-squat': ['lateral-lunge'], 'walking-lunge': ['forward-lunge'],
  'cable-crunch': ['crunch'], 'hanging-leg-raise': ['lying-leg-raise'],
};
// Easier versions for a Noob.
export const EASIER = { 'pull-up': ['assisted-pull-up', 'negative-pull-up'], 'chin-up': ['assisted-chin-up', 'scapular-pull-up'], dip: ['assisted-dip', 'bench-dip'] };
