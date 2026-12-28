// The ready-made splits, one version for each experience (EXPERIENCE in config.js): not only more sets, but other exercises, rep ranges and workouts.
//   noob:   few exercises, the same ones for months, 2 or 3 sets. The weight goes up almost every time. The whole body, or each muscle twice a week.
//   inter:  progress is slower, so a lift gets a heavy day and a lighter day, and each muscle gets more sets.
//   pro:    more sets, more exercises for one muscle, very heavy sets on the main lifts.
//   hacker: the most sets, and harder versions of the lifts to work on the weak points.
// Sources: Jeff Nippard, "How Strong Should You Be? (Noob To Freak)"; RP Strength, "How beginners, intermediates and advanced lifters should train differently".
// days: training days a week that suit this version. Each workout: 'exercise scheme sets', in order. The schemes are in TUNING.schemes.
const W = (id, name, ...lines) => ({ id, name, items: lines.map((l) => { const [ex, scheme, sets] = l.split(' '); return [ex, scheme, +sets]; }) });
export const LEVELS = {
  'r-ppl': {
    noob: { days: 3, workouts: [
      W('w-push', 'Push', 'bench-press mid 3', 'seated-dumbbell-press moderate 2', 'lateral-raise highrep 2', 'tricep-pushdown highrep 2'),
      W('w-pull', 'Pull', 'lat-pulldown mid 3', 'seated-row moderate 3', 'face-pull highrep 2', 'bicep-curl highrep 2'),
      W('w-legs', 'Legs', 'squat mid 3', 'romanian-deadlift moderate 2', 'leg-curl highrep 2', 'standing-calf-raise highrep 2', 'plank hold 2')] },
    inter: { days: 4, workouts: [
      W('w-push', 'Push', 'bench-press heavy 4', 'overhead-press low 3', 'incline-dumbbell-press moderate 3', 'lateral-raise highrep 3', 'tricep-pushdown highrep 3'),
      W('w-pull', 'Pull', 'barbell-row heavy 4', 'lat-pulldown mid 3', 'seated-row moderate 3', 'face-pull highrep 3', 'bicep-curl highrep 3'),
      W('w-legs', 'Legs', 'squat heavy 4', 'romanian-deadlift mid 3', 'leg-press highrep 3', 'leg-curl highrep 3', 'standing-calf-raise highrep 3', 'plank hold 2')] },
    pro: { days: 6, workouts: [
      W('w-push', 'Push', 'bench-press heavy 4', 'incline-dumbbell-press mid 4', 'overhead-press low 3', 'cable-fly pump 3', 'lateral-raise pump 4', 'overhead-tricep-extension moderate 3'),
      W('w-pull', 'Pull', 'barbell-row heavy 4', 'pull-up bodyweight 3', 'seated-row mid 3', 'straight-arm-pulldown pump 3', 'face-pull highrep 3', 'bicep-curl moderate 3', 'hammer-curl moderate 2'),
      W('w-legs', 'Legs', 'squat heavy 4', 'romanian-deadlift low 4', 'leg-press moderate 3', 'leg-curl moderate 3', 'leg-extension pump 3', 'standing-calf-raise highrep 4', 'hanging-leg-raise bodyweight 3')] },
    hacker: { days: 6, workouts: [
      W('w-push', 'Push', 'bench-press heavy 5', 'incline-dumbbell-press mid 4', 'overhead-press low 3', 'weighted-dip low 3', 'cable-fly pump 3', 'lateral-raise pump 4', 'overhead-tricep-extension moderate 4'),
      W('w-pull', 'Pull', 'barbell-row heavy 5', 'weighted-pull-up low 4', 'chest-supported-row mid 3', 'straight-arm-pulldown pump 3', 'rear-delt-fly pump 4', 'incline-dumbbell-curl moderate 4', 'hammer-curl moderate 3'),
      W('w-legs', 'Legs', 'squat heavy 5', 'romanian-deadlift low 4', 'hack-squat mid 3', 'leg-curl moderate 4', 'leg-extension burn 3', 'standing-calf-raise highrep 4', 'cable-crunch highrep 3')] },
  },
  'r-ul': {
    noob: { days: 4, workouts: [
      W('w-upper', 'Upper Body', 'bench-press mid 3', 'seated-row mid 3', 'seated-dumbbell-press moderate 2', 'lat-pulldown moderate 2', 'bicep-curl highrep 2', 'tricep-pushdown highrep 2'),
      W('w-lower', 'Lower Body', 'squat mid 3', 'romanian-deadlift moderate 2', 'leg-press highrep 2', 'leg-curl highrep 2', 'standing-calf-raise highrep 2', 'plank hold 2')] },
    inter: { days: 4, workouts: [
      W('w-upper', 'Upper Heavy', 'bench-press heavy 4', 'barbell-row heavy 4', 'overhead-press low 3', 'lat-pulldown mid 3', 'bicep-curl moderate 2', 'tricep-pushdown moderate 2'),
      W('w-lower', 'Lower Heavy', 'squat heavy 4', 'romanian-deadlift low 3', 'leg-press moderate 3', 'leg-curl moderate 2', 'standing-calf-raise highrep 3', 'plank hold 2'),
      W('w-upper2', 'Upper Volume', 'incline-dumbbell-press moderate 3', 'seated-row moderate 3', 'seated-dumbbell-press moderate 3', 'lat-pulldown highrep 2', 'lateral-raise pump 3', 'bicep-curl pump 2', 'tricep-pushdown pump 2'),
      W('w-lower2', 'Lower Volume', 'hip-thrust moderate 3', 'bulgarian-split-squat highrep 3', 'leg-extension pump 3', 'leg-curl pump 3', 'standing-calf-raise highrep 3', 'hanging-leg-raise bodyweight 3')] },
    pro: { days: 4, workouts: [
      W('w-upper', 'Upper Heavy', 'bench-press heavy 5', 'barbell-row heavy 4', 'overhead-press low 3', 'pull-up bodyweight 3', 'lateral-raise pump 3', 'bicep-curl moderate 2', 'tricep-pushdown moderate 2'),
      W('w-lower', 'Lower Heavy', 'squat heavy 5', 'romanian-deadlift low 4', 'leg-press mid 3', 'leg-curl moderate 3', 'standing-calf-raise highrep 4', 'hanging-leg-raise bodyweight 3'),
      W('w-upper2', 'Upper Volume', 'incline-dumbbell-press mid 4', 'seated-row mid 4', 'cable-fly pump 3', 'lat-pulldown moderate 3', 'lateral-raise pump 3', 'hammer-curl pump 3', 'overhead-tricep-extension pump 3'),
      W('w-lower2', 'Lower Volume', 'front-squat low 3', 'hip-thrust mid 4', 'bulgarian-split-squat moderate 3', 'leg-extension pump 3', 'leg-curl pump 3', 'standing-calf-raise highrep 4', 'cable-crunch highrep 3')] },
    hacker: { days: 5, workouts: [
      W('w-upper', 'Upper Heavy', 'bench-press heavy 5', 'barbell-row heavy 4', 'overhead-press low 4', 'weighted-pull-up low 4', 'lateral-raise pump 3', 'bicep-curl moderate 3', 'overhead-tricep-extension moderate 3'),
      W('w-lower', 'Lower Heavy', 'squat heavy 5', 'romanian-deadlift low 4', 'hack-squat mid 3', 'leg-curl moderate 4', 'standing-calf-raise highrep 5', 'hanging-leg-raise bodyweight 4'),
      W('w-upper2', 'Upper Volume', 'incline-dumbbell-press mid 5', 'chest-supported-row mid 4', 'cable-fly pump 3', 'lat-pulldown moderate 4', 'lateral-raise burn 4', 'hammer-curl pump 3', 'skull-crusher moderate 3'),
      W('w-lower2', 'Lower Volume', 'front-squat low 4', 'hip-thrust mid 4', 'bulgarian-split-squat moderate 3', 'leg-extension burn 4', 'leg-curl pump 4', 'standing-calf-raise highrep 4', 'cable-crunch highrep 3')] },
  },
  'r-full': {
    noob: { days: 3, workouts: [
      W('w-fulla', 'Full Body A', 'squat mid 3', 'bench-press mid 3', 'seated-row mid 3', 'lateral-raise highrep 2', 'standing-calf-raise highrep 2', 'plank hold 2'),
      W('w-fullb', 'Full Body B', 'deadlift low 2', 'overhead-press mid 3', 'lat-pulldown mid 3', 'walking-lunge moderate 2', 'dead-bug bodyweight 2')] },
    inter: { days: 3, workouts: [
      W('w-fulla', 'Full Body A', 'squat heavy 4', 'bench-press heavy 4', 'seated-row mid 3', 'lateral-raise highrep 3', 'standing-calf-raise highrep 3', 'plank hold 2'),
      W('w-fullb', 'Full Body B', 'deadlift heavy 3', 'overhead-press low 3', 'lat-pulldown mid 3', 'walking-lunge moderate 3', 'tricep-pushdown pump 2', 'dead-bug bodyweight 3'),
      W('w-fullc', 'Full Body C', 'leg-press moderate 3', 'incline-dumbbell-press moderate 3', 'barbell-row mid 3', 'leg-curl moderate 3', 'bicep-curl pump 3', 'standing-calf-raise highrep 2')] },
    pro: { days: 3, workouts: [
      W('w-fulla', 'Full Body A', 'squat heavy 5', 'bench-press heavy 4', 'barbell-row low 4', 'lateral-raise pump 4', 'standing-calf-raise highrep 3', 'cable-crunch highrep 3'),
      W('w-fullb', 'Full Body B', 'deadlift heavy 4', 'overhead-press low 4', 'pull-up bodyweight 4', 'walking-lunge moderate 3', 'overhead-tricep-extension pump 3', 'hanging-leg-raise bodyweight 3'),
      W('w-fullc', 'Full Body C', 'front-squat low 4', 'incline-dumbbell-press mid 4', 'seated-row mid 4', 'leg-curl moderate 3', 'rear-delt-fly pump 3', 'bicep-curl pump 3')] },
    hacker: { days: 4, workouts: [
      W('w-fulla', 'Full Body A', 'squat heavy 5', 'bench-press heavy 5', 'barbell-row heavy 4', 'leg-curl moderate 3', 'lateral-raise pump 4', 'standing-calf-raise highrep 4'),
      W('w-fullb', 'Full Body B', 'deadlift heavy 4', 'overhead-press heavy 4', 'weighted-pull-up low 4', 'bulgarian-split-squat moderate 4', 'overhead-tricep-extension pump 3', 'bicep-curl moderate 3', 'hanging-leg-raise bodyweight 3'),
      W('w-fullc', 'Full Body C', 'front-squat low 4', 'incline-dumbbell-press mid 4', 'chest-supported-row mid 4', 'hip-thrust mid 4', 'cable-fly pump 3', 'rear-delt-fly pump 3', 'cable-crunch highrep 3')] },
  },
  'r-pl': { // every lift twice a week. From Pro on, the main lift is very heavy (Max strength)
    noob: { days: 3, workouts: [
      W('w-pls', 'Squat Day', 'squat heavy 3', 'bench-press low 2', 'seated-row mid 3', 'leg-curl moderate 2', 'standing-calf-raise highrep 2', 'plank hold 2'),
      W('w-plb', 'Bench Day', 'bench-press heavy 3', 'overhead-press mid 2', 'lat-pulldown mid 3', 'tricep-pushdown moderate 2', 'face-pull highrep 2'),
      W('w-pld', 'Deadlift Day', 'deadlift heavy 3', 'squat low 2', 'barbell-row mid 2', 'leg-press moderate 2', 'dead-bug bodyweight 2')] },
    inter: { days: 4, workouts: [
      W('w-pls', 'Squat Day', 'squat heavy 4', 'leg-press moderate 3', 'leg-curl moderate 3', 'standing-calf-raise highrep 3', 'hanging-leg-raise bodyweight 3'),
      W('w-plb', 'Bench Day', 'bench-press heavy 4', 'close-grip-bench-press low 3', 'barbell-row low 3', 'tricep-pushdown pump 3', 'face-pull highrep 3'),
      W('w-pld', 'Deadlift Day', 'deadlift heavy 3', 'squat low 3', 'romanian-deadlift mid 3', 'lat-pulldown mid 3', 'plank hold 3'),
      W('w-plv', 'Bench Volume', 'bench-press mid 4', 'seated-dumbbell-press moderate 3', 'seated-row moderate 3', 'lateral-raise highrep 3', 'bicep-curl highrep 3')] },
    pro: { days: 4, workouts: [
      W('w-pls', 'Squat Day', 'squat maxstrength 5', 'front-squat low 3', 'leg-press mid 3', 'leg-curl moderate 3', 'standing-calf-raise highrep 3', 'hanging-leg-raise bodyweight 3'),
      W('w-plb', 'Bench Day', 'bench-press maxstrength 5', 'close-grip-bench-press low 4', 'barbell-row low 4', 'tricep-pushdown pump 3', 'face-pull highrep 3'),
      W('w-pld', 'Deadlift Day', 'deadlift maxstrength 4', 'pause-squat low 4', 'romanian-deadlift low 3', 'lat-pulldown mid 4', 'plank hold 3'),
      W('w-plv', 'Bench Volume', 'bench-press mid 5', 'incline-dumbbell-press mid 3', 'seated-row moderate 4', 'lateral-raise pump 3', 'bicep-curl moderate 3')] },
    hacker: { days: 5, workouts: [
      W('w-pls', 'Squat Day', 'squat maxstrength 6', 'pause-squat heavy 3', 'leg-press mid 4', 'leg-curl moderate 4', 'standing-calf-raise highrep 3', 'hanging-leg-raise bodyweight 3'),
      W('w-plb', 'Bench Day', 'bench-press maxstrength 6', 'close-grip-bench-press heavy 4', 'overhead-press low 3', 'barbell-row low 4', 'overhead-tricep-extension moderate 3', 'face-pull highrep 3'),
      W('w-pld', 'Deadlift Day', 'deadlift maxstrength 5', 'deficit-deadlift heavy 3', 'squat low 4', 'weighted-pull-up low 4', 'cable-crunch highrep 4'),
      W('w-plv', 'Bench Volume', 'bench-press mid 5', 'incline-dumbbell-press mid 4', 'chest-supported-row moderate 5', 'lateral-raise pump 4', 'hammer-curl moderate 3')] },
  },
  'r-bb': { // Noob: two workouts, so each muscle comes back twice a week. Then one or two muscles a day, and from Pro on a fifth day for the weak points
    noob: { days: 4, workouts: [
      W('w-bbc', 'Upper Muscles', 'bench-press mid 3', 'lat-pulldown mid 3', 'seated-dumbbell-press moderate 2', 'seated-row moderate 2', 'bicep-curl highrep 2', 'tricep-pushdown highrep 2'),
      W('w-bbl', 'Legs + Abs', 'squat mid 3', 'romanian-deadlift moderate 2', 'leg-extension highrep 2', 'leg-curl highrep 2', 'standing-calf-raise highrep 2', 'crunch bodyweight 2')] },
    inter: { days: 4, workouts: [
      W('w-bbc', 'Chest + Triceps', 'bench-press mid 4', 'incline-dumbbell-press moderate 3', 'cable-fly pump 3', 'tricep-pushdown moderate 3', 'overhead-tricep-extension pump 3'),
      W('w-bbb', 'Back + Biceps', 'lat-pulldown mid 4', 'barbell-row mid 3', 'seated-row moderate 3', 'bicep-curl moderate 3', 'hammer-curl pump 3'),
      W('w-bbl', 'Leg Day', 'squat mid 4', 'romanian-deadlift moderate 3', 'leg-press moderate 3', 'leg-extension pump 3', 'leg-curl pump 3', 'standing-calf-raise highrep 3'),
      W('w-bbs', 'Shoulders + Abs', 'seated-dumbbell-press mid 4', 'lateral-raise pump 4', 'rear-delt-fly pump 3', 'cable-crunch highrep 3', 'hanging-leg-raise bodyweight 3')] },
    pro: { days: 5, workouts: [
      W('w-bbc', 'Chest + Triceps', 'bench-press low 4', 'incline-dumbbell-press mid 4', 'machine-chest-press moderate 3', 'cable-fly pump 3', 'tricep-pushdown moderate 3', 'overhead-tricep-extension pump 3'),
      W('w-bbb', 'Back + Biceps', 'barbell-row low 4', 'lat-pulldown mid 4', 'seated-row moderate 3', 'straight-arm-pulldown pump 3', 'bicep-curl moderate 3', 'hammer-curl pump 3'),
      W('w-bbl', 'Leg Day', 'squat low 4', 'romanian-deadlift mid 4', 'leg-press moderate 4', 'leg-extension pump 3', 'leg-curl moderate 4', 'standing-calf-raise highrep 4'),
      W('w-bbs', 'Shoulders + Abs', 'seated-dumbbell-press mid 4', 'lateral-raise pump 5', 'rear-delt-fly pump 4', 'shrug moderate 3', 'cable-crunch highrep 3', 'hanging-leg-raise bodyweight 3'),
      W('w-bba', 'Arms + Upper Body', 'incline-dumbbell-press moderate 3', 'lat-pulldown pump 3', 'preacher-curl moderate 3', 'skull-crusher moderate 3', 'lateral-raise burn 3')] },
    hacker: { days: 5, workouts: [
      W('w-bbc', 'Chest + Triceps', 'bench-press low 5', 'incline-dumbbell-press mid 4', 'weighted-dip mid 3', 'cable-fly pump 4', 'tricep-pushdown moderate 4', 'overhead-tricep-extension pump 4'),
      W('w-bbb', 'Back + Biceps', 'barbell-row low 4', 'weighted-pull-up low 4', 'chest-supported-row moderate 4', 'straight-arm-pulldown pump 3', 'incline-dumbbell-curl moderate 4', 'hammer-curl pump 4'),
      W('w-bbl', 'Leg Day', 'squat low 5', 'romanian-deadlift mid 4', 'hack-squat moderate 4', 'leg-extension burn 4', 'leg-curl moderate 4', 'standing-calf-raise highrep 5'),
      W('w-bbs', 'Shoulders + Abs', 'seated-dumbbell-press mid 5', 'lateral-raise pump 5', 'rear-delt-fly pump 4', 'shrug moderate 4', 'cable-crunch highrep 4', 'hanging-leg-raise bodyweight 4'),
      W('w-bba', 'Arms + Upper Body', 'incline-dumbbell-press moderate 4', 'lat-pulldown pump 4', 'preacher-curl moderate 4', 'skull-crusher moderate 4', 'lateral-raise burn 4')] },
  },
  'r-cali': { // harder versions of the same movements, from the floor to the bar
    noob: { days: 3, workouts: [
      W('w-cap', 'Push + Legs', 'incline-push-up bodyweight 3', 'dip bodyweight 2', 'bodyweight-squat bodyweight 3', 'glute-bridge bodyweight 2', 'calf-raise bodyweight 2'),
      W('w-cau', 'Pull + Core', 'pull-up bodyweight 3', 'inverted-row bodyweight 3', 'dead-bug bodyweight 2', 'plank hold 2')] },
    inter: { days: 4, workouts: [
      W('w-cap', 'Push + Legs', 'push-up bodyweight 3', 'dip bodyweight 3', 'pike-push-up bodyweight 3', 'forward-lunge bodyweight 3', 'single-leg-glute-bridge bodyweight 3', 'calf-raise bodyweight 3'),
      W('w-cau', 'Pull + Core', 'pull-up bodyweight 4', 'chin-up bodyweight 3', 'inverted-row bodyweight 3', 'hanging-leg-raise bodyweight 3', 'plank hold 3')] },
    pro: { days: 4, workouts: [
      W('w-cap', 'Push + Legs', 'archer-push-up low 4', 'dip bodyweight 4', 'feet-elevated-pike-push-up bodyweight 4', 'assisted-pistol-squat mid 3', 'lying-hamstring-walkout bodyweight 3', 'single-leg-calf-raise bodyweight 3'),
      W('w-cau', 'Pull + Core', 'pull-up bodyweight 5', 'chin-up bodyweight 4', 'inverted-row bodyweight 3', 'hanging-leg-raise bodyweight 4', 'hollow-body-hold hold 3')] },
    hacker: { days: 5, workouts: [
      W('w-cap', 'Push + Legs', 'wall-handstand-push-up low 4', 'typewriter-push-up low 4', 'dip pump 4', 'pistol-squat low 4', 'nordic-hamstring-curl low 3', 'single-leg-calf-raise pump 4'),
      W('w-cau', 'Pull + Core', 'l-sit-pull-up low 4', 'commando-pull-up mid 4', 'pull-up bodyweight 4', 'inverted-row pump 3', 'dragon-flag-advanced-tuck low 4', 'l-sit-hold hold 3')] },
  },
  'r-home': {
    noob: { days: 3, workouts: [
      W('w-home', 'Home, No Gear', 'knee-push-up bodyweight 3', 'bodyweight-squat bodyweight 3', 'doorway-row bodyweight 3', 'glute-bridge bodyweight 2', 'calf-raise bodyweight 2', 'plank hold 2')] },
    inter: { days: 3, workouts: [
      W('w-home', 'Home, No Gear', 'push-up bodyweight 3', 'forward-lunge bodyweight 3', 'doorway-row bodyweight 3', 'single-leg-glute-bridge bodyweight 3', 'pike-push-up bodyweight 3', 'calf-raise bodyweight 3', 'plank hold 3')] },
    pro: { days: 4, workouts: [
      W('w-home', 'Home A', 'decline-push-up bodyweight 4', 'assisted-pistol-squat mid 3', 'doorway-row bodyweight 4', 'pike-push-up bodyweight 3', 'single-leg-glute-bridge bodyweight 3', 'single-leg-calf-raise bodyweight 3', 'hollow-body-hold hold 3'),
      W('w-homeb', 'Home B', 'diamond-push-up bodyweight 4', 'lateral-lunge bodyweight 3', 'towel-row bodyweight 4', 'lying-hamstring-walkout bodyweight 3', 'bottle-pack-rear-delt-raise highrep 3', 'calf-raise bodyweight 3', 'side-plank hold 3')] },
    hacker: { days: 5, workouts: [
      W('w-home', 'Home A', 'archer-push-up low 4', 'pistol-squat low 4', 'doorway-row pump 4', 'feet-elevated-pike-push-up bodyweight 4', 'lying-hamstring-walkout bodyweight 3', 'single-leg-calf-raise pump 4', 'v-up pump 3'),
      W('w-homeb', 'Home B', 'pseudo-planche-push-up low 4', 'skater-squat mid 4', 'towel-row pump 4', 'diamond-push-up pump 4', 'single-leg-glute-bridge pump 3', 'calf-raise burn 3', 'hollow-rock pump 4')] },
  },
  'r-run': { // from Pro on, a day of strength for the legs of a runner
    noob: { days: 2, workouts: [
      W('w-run', 'Walk + Jog', 'walking steady 1', 'jogging steady 1', 'kneeling-hip-flexor-stretch stretch 1', 'hamstring-stretch stretch 1'),
      W('w-cardio', 'Cardio + Core', 'walking steady 1', 'plank hold 2', 'dead-bug bodyweight 2', 'hamstring-stretch stretch 1')] },
    inter: { days: 2, workouts: [
      W('w-run', 'Easy Run', 'running steady 1', 'kneeling-hip-flexor-stretch stretch 2', 'hamstring-stretch stretch 2'),
      W('w-cardio', 'Cardio + Core', 'running steady 1', 'plank hold 3', 'dead-bug bodyweight 3', 'side-plank hold 3', 'hamstring-stretch stretch 2')] },
    pro: { days: 3, workouts: [
      W('w-run', 'Easy Run', 'running steady 1', 'high-knees hold 3', 'kneeling-hip-flexor-stretch stretch 2', 'hamstring-stretch stretch 2'),
      W('w-runs', 'Runner Strength', 'forward-lunge bodyweight 3', 'single-leg-glute-bridge bodyweight 3', 'single-leg-calf-raise bodyweight 4', 'side-plank hold 3'),
      W('w-cardio', 'Cardio + Core', 'running steady 1', 'plank hold 3', 'dead-bug bodyweight 3', 'side-plank hold 3', 'hamstring-stretch stretch 2')] },
    hacker: { days: 4, workouts: [
      W('w-run', 'Easy Run', 'running steady 1', 'high-knees hold 4', 'kneeling-hip-flexor-stretch stretch 2', 'hamstring-stretch stretch 2'),
      W('w-runs', 'Runner Strength', 'jump-squat bodyweight 3', 'forward-lunge bodyweight 4', 'single-leg-glute-bridge bodyweight 4', 'single-leg-calf-raise bodyweight 4', 'side-plank hold 3'),
      W('w-cardio', 'Cardio + Core', 'running steady 1', 'burpee bodyweight 3', 'hollow-body-hold hold 4', 'dead-bug bodyweight 4', 'side-plank hold 3', 'hamstring-stretch stretch 2')] },
  },
  'r-mob': {
    noob: { days: 2, workouts: [W('w-mob', 'Mobility', 'cat-cow-stretch stretch 1', 'kneeling-hip-flexor-stretch stretch 2', 'hamstring-stretch stretch 2', 'childs-pose stretch 1', 'butterfly-stretch stretch 1')] },
    inter: { days: 2, workouts: [W('w-mob', 'Mobility', 'worlds-greatest-stretch stretch 2', 'cat-cow-stretch stretch 2', 'kneeling-hip-flexor-stretch stretch 2', 'hamstring-stretch stretch 2', 'childs-pose stretch 2', 'bird-dog bodyweight 2')] },
    pro: { days: 3, workouts: [W('w-mob', 'Mobility', 'worlds-greatest-stretch stretch 2', 'cossack-squat bodyweight 2', 'kneeling-hip-flexor-stretch stretch 3', 'seated-forward-fold-stretch stretch 3', 'butterfly-stretch stretch 2', 'torso-twist-stretch stretch 2', 'bird-dog bodyweight 2')] },
    hacker: { days: 3, workouts: [W('w-mob', 'Mobility', 'worlds-greatest-stretch stretch 2', 'cossack-squat bodyweight 3', 'hip-airplane bodyweight 2', 'kneeling-hip-flexor-stretch stretch 3', 'seated-forward-fold-stretch stretch 3', 'butterfly-stretch stretch 3', 'torso-twist-stretch stretch 2', 'scapular-push-up bodyweight 2')] },
  },
};
