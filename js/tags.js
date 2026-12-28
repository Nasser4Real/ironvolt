// Hidden tags of the exercises: they sort and filter the list where you choose exercises.
// Each exercise has a weight for each tag: 2 = this is what it is about, 1 = it fits, but less.
// Muscles and equipment come from the exercise table (main muscle 2, secondary muscle 1), the rest from RULES below.
// Exercises created by the user get their tags the same way, the finer ones from their name.

// ---- TAGS ---- id: [name on the button, group, other words for the search]
// Two tags of the same group: one of them is enough (Barbell or Dumbbell). Tags of different groups: all are needed.
export const TAGS = {
  // the big categories
  chest: ['Chest', 'c1', 'pecs'], back: ['Back', 'c2'], delts: ['Deltoids', 'c3', 'shoulders delts'], traps: ['Traps & neck', 'c4', 'trapezius'],
  biceps: ['Biceps', 'c5', 'arms'], triceps: ['Triceps', 'c6', 'arms'], forearms: ['Forearms', 'c7', 'arms grip'], abs: ['Abs', 'c8', 'core'],
  quads: ['Quads', 'c9', 'legs thighs'], hamstrings: ['Hamstrings', 'c10', 'legs'], glutes: ['Glutes', 'c11', 'legs'], adductors: ['Adductors', 'c12', 'legs inner thighs groin'], calves: ['Calves & shins', 'c13', 'legs'],
  powerlifting: ['Powerlifting', 'c14', 'strength'], cardio: ['Cardio', 'kind', 'endurance'], conditioning: ['Conditioning & cardio', 'c16', 'hiit endurance'], stretching: ['Stretching', 'c17', 'mobility stretch flexibility'],
  // parts of a muscle
  upperchest: ['Upper chest', 'area'], midchest: ['Middle/lower chest', 'area'],
  lats: ['Lats', 'area', 'latissimus dorsi'], midback: ['Middle back', 'area', 'rhomboids trapezius middle traps'], lowerback: ['Lower back', 'area', 'erector spinae'],
  uppertraps: ['Upper traps', 'area'], neck: ['Neck', 'area'],
  frontdelt: ['Front delts', 'area', 'anterior deltoid'], sidedelt: ['Side delts', 'area', 'lateral middle deltoid'], reardelt: ['Rear delts', 'area', 'posterior deltoid'], rotatorcuff: ['Rotator cuff', 'area', 'infraspinatus supraspinatus teres minor subscapularis'],
  bicepslong: ['Long head', 'area'], bicepsshort: ['Short head', 'area'], tricepslong: ['Long head', 'area'], tricepsside: ['Lateral head', 'area'],
  lowerabs: ['Lower abs', 'area'], obliques: ['Obliques', 'area', 'side abs'], calf: ['Calves', 'area'], shins: ['Shins', 'area', 'tibialis'],
  // movements
  bench: ['Bench', 'move', 'press'], fly: ['Fly', 'move'], pushup: ['Push-up', 'move', 'pushup'], dips: ['Dips', 'move'],
  overhead: ['Overhead press', 'move', 'military'], raise: ['Raise', 'move'], uprightrow: ['Upright row', 'move'],
  row: ['Row', 'move'], pullup: ['Pull-up', 'move', 'pullup chinup'], pulldown: ['Pulldown', 'move'], pullover: ['Pullover', 'move'], shrugs: ['Shrug', 'move'],
  squats: ['Squat', 'move'], lunge: ['Lunge', 'move'], legpress: ['Leg press', 'move'], deadlifts: ['Deadlift', 'move'], hinge: ['Hip hinge', 'move'], legcurl: ['Leg curl', 'move'],
  hipthrust: ['Hip thrust', 'move', 'bridge'], kickback: ['Kickback', 'move'], abduction: ['Side glutes', 'move', 'abduction abductors gluteus medius'], calfraise: ['Calf raise', 'move'],
  hammer: ['Hammer & reverse', 'move', 'brachialis brachioradialis'], pushdown: ['Pushdown', 'move'], extension: ['Extension', 'move'], wrists: ['Wrists', 'move'], grip: ['Grip', 'move', 'hang'], carry: ['Carry', 'move'],
  crunches: ['Crunch', 'move', 'situp'], legraise: ['Leg raise', 'move'], planks: ['Plank', 'move'], rotation: ['Rotation', 'move', 'twist'],
  // cardio and conditioning
  run: ['Running', 'move', 'jogging'], walk: ['Walking', 'move'], cycle: ['Cycling', 'move', 'bike'], stairs: ['Stairs', 'move'], rowerg: ['Rowing & ski', 'move', 'ergometer'], jumps: ['Jumps', 'move', 'plyometrics'], footwork: ['Footwork', 'move', 'agility'], sleds: ['Sled', 'move'],
  // parts to stretch
  stretchup: ['Upper body', 'area'], stretchback: ['Back & spine', 'area'], stretchhips: ['Hips', 'area'], stretchlegs: ['Legs', 'area'],
  // equipment
  barbell: ['Barbell', 'gear', 'bar'], dumbbell: ['Dumbbell', 'gear'], machine: ['Machine', 'gear'], smith: ['Smith machine', 'gear'], cable: ['Cable', 'gear'], kettlebell: ['Kettlebell', 'gear'], bodyweight: ['Bodyweight', 'gear', 'calisthenics'], band: ['Band', 'gear', 'elastic'], plate: ['Plate', 'gear'], home: ['At home', 'gear', 'house household'], treadmill: ['Treadmill', 'gear'], cardiomachine: ['Cardio machine', 'gear', 'gym'],
  // style
  compound: ['Compound', 'joint', 'multi joint'], isolation: ['Isolation', 'joint', 'single joint'], oneside: ['One side', 'side', 'unilateral single leg arm'],
  explosive: ['Explosive', 'power', 'plyometric'], lowimpact: ['Low impact', 'impact', 'easy joints'], fullbody: ['Full body', 'full'], hold: ['Hold', 'hold', 'isometric static'], moving: ['Dynamic', 'hold', 'active'],
};

// ---- CATEGORIES ---- in the order of the buttons, each with the tags that open under it.
const GENERAL = 'barbell dumbbell machine cable bodyweight kettlebell band home | compound isolation | oneside';
const CATS = {
  chest: 'upperchest midchest | bench fly pushup dips | barbell dumbbell machine smith cable bodyweight band home | compound isolation | triceps',
  back: 'lats midback lowerback | row pullup pulldown pullover deadlifts | barbell dumbbell machine cable bodyweight band home | oneside | biceps',
  delts: 'frontdelt sidedelt reardelt rotatorcuff | overhead raise uprightrow pushup | barbell dumbbell machine cable bodyweight band home | compound isolation',
  biceps: 'bicepslong bicepsshort | hammer pullup row | barbell dumbbell machine cable bodyweight band home | isolation compound',
  triceps: 'tricepslong tricepsside | pushdown extension dips bench pushup | barbell dumbbell machine cable bodyweight band home | isolation compound',
  quads: 'squats lunge legpress | barbell dumbbell machine smith bodyweight band home | compound isolation | oneside | explosive | glutes',
  hamstrings: 'hinge deadlifts legcurl | barbell dumbbell machine kettlebell bodyweight band home | compound isolation | oneside | stretching',
  glutes: 'hipthrust abduction kickback squats lunge hinge | barbell dumbbell machine cable bodyweight band home | compound isolation | oneside',
  calves: 'calf shins | calfraise jumps | machine bodyweight',
  abs: 'lowerabs obliques | crunches legraise planks rotation | cable bodyweight band | hold',
  forearms: 'grip wrists hammer row pullup | barbell dumbbell cable bodyweight | hold',
  traps: 'uppertraps neck | shrugs uprightrow | barbell dumbbell cable plate band home',
  adductors: 'squats lunge | machine cable bodyweight | isolation compound | oneside',
  powerlifting: 'bench squats deadlifts',
  conditioning: 'run walk cycle stairs rowerg jumps footwork sleds carry | treadmill cardiomachine bodyweight dumbbell kettlebell | lowimpact | explosive | fullbody',
  stretching: 'stretchup stretchback stretchhips stretchlegs | hold moving',
};
export const CATEGORIES = Object.keys(CATS);
// The tags to show under a category, in blocks. No category: the general ones.
export const under = (cat) => (CATS[cat] || GENERAL).split('|').map((b) => b.trim().split(' '));

// Choosing what to train in a new workout uses the broad groups of the app: what they are here.
export const AREA_CATS = { chest: ['chest'], back: ['back', 'traps'], shoulders: ['delts'], arms: ['biceps', 'triceps', 'forearms'], legs: ['quads', 'hamstrings', 'glutes', 'adductors', 'calves'], core: ['abs'], cardio: ['conditioning'], mobility: ['stretching'] };

// ---- RULES ---- [tag, weight, exercises (a pattern on their id)]. A later rule replaces an earlier one. 0 takes the tag off.
const PART_TAGS = { chest: 'chest', frontdelt: 'delts frontdelt', sidedelt: 'delts sidedelt', reardelt: 'delts reardelt', rotatorcuff: 'delts rotatorcuff', uppertraps: 'traps uppertraps', lowertraps: 'back midback', lats: 'back lats', teresmajor: 'back lats', lowerback: 'back lowerback',
  biceps: 'biceps', triceps: 'triceps', brachioradialis: 'forearms', forearms: 'forearms', abs: 'abs', obliques: 'abs obliques', glutes: 'glutes', quads: 'quads', hamstrings: 'hamstrings', adductors: 'adductors', calves: 'calves calf' };
const GEAR_TAGS = { Barbell: 'barbell', Dumbbell: 'dumbbell', Machine: 'machine', Cable: 'cable', Kettlebell: 'kettlebell', 'Resistance Band': 'band', 'Pull-up Bar + Band': 'band', 'Home Weight': 'home', Plate: 'plate', Cardio: 'cardiomachine' };
const FREE = ['Bodyweight', 'Wall', 'Doorway', 'Towel', 'Chair', 'Box', 'Bench', 'Pull-up Bar', 'Stability Ball']; // equipment that still means body weight
const RULES = [
  // equipment
  ['smith', 2, /smith-machine/], ['machine', 1, /smith-machine/], ['barbell', 1, /landmine|trap-bar|^t-bar|^preacher|smith-machine-(bench|squat)/],
  ['cardiomachine', 0, /^(running|jogging|walking|hiking|swimming|jump-rope|battle-ropes)$/], ['bodyweight', 2, /^(running|jogging|walking|hiking|swimming)$/], ['treadmill', 2, /treadmill/],
  ['machine', 2, /^sled-(push|pull)/], ['machine', 0, /^sled-/],
  // chest
  ['upperchest', 2, /^incline-(?!dumbbell-(curl|shrug)|hammer|push)|low-to-high|^decline-push-up/], ['upperchest', 1, /^(bench-press|dumbbell-bench-press|push-up|landmine-press|pseudo-planche-push-up|close-grip-bench-press|low-to-high-cable-crossover|smith-machine-bench-press)$/],
  ['chest', 1, /^landmine-press$/], ['midchest', 1, /^incline-(?!dumbbell-(curl|shrug)|hammer|push)|low-to-high|^decline-push-up/],
  ['bench', 2, /bench-press$|^(incline|decline)-dumbbell-press/], ['bench', 1, /floor-press|squeeze-press|machine-chest-press/],
  ['fly', 2, /(^|-)fly$|pec-deck|crossover/], ['fly', 1, /svend/],
  ['pushup', 2, /push-up$/], ['pushup', 1, /scapular-push-up|push-up-shoulder-tap|wall-walk|burpee|sprawl/],
  ['dips', 2, /(^|-)dip$/], ['dips', 0, /plank/],
  // shoulders and traps
  ['overhead', 2, /overhead-press|shoulder-press|^(seated|standing)-dumbbell-press|arnold|push-press|pike|handstand/], ['overhead', 1, /landmine-press|wall-walk/],
  ['raise', 2, /lateral-raise|front-raise|rear-delt|reverse-pec|prone-/], ['raise', 1, /pull-apart|face-pull|snow-angel/], ['uprightrow', 2, /upright-row/],
  ['shrugs', 2, /shrug/], ['neck', 2, /^neck/], ['uppertraps', 0, /^neck/], ['back', 1, /face-pull|pull-apart/], ['delts', 1, /^incline-dumbbell-fly/], ['frontdelt', 1, /^incline-dumbbell-fly/],
  // back
  ['row', 2, /(^|-)row$/], ['row', 0, /upright/], ['row', 1, /^rowing$|arm-over-arm/], ['pullup', 2, /(pull|chin)-up$/], ['pullup', 1, /scapular-pull|active-hang/], ['dips', 0, /hip-dip/],
  ['pulldown', 2, /pulldown/], ['pulldown', 1, /straight-arm|lat-prayer/], ['pullover', 2, /pullover|straight-arm|lat-prayer/], ['back', 1, /bird-dog/], ['back lowerback', 0, /squat|dragon|ab-wheel/], ['biceps', 1, /chin-up/], ['biceps', 0, /zercher/],
  // arms
  ['bicepslong', 2, /^(incline-dumbbell-curl|drag-curl|hammer-curl|rope-hammer-curl|incline-hammer-curl)$/], ['bicepsshort', 2, /^(preacher|concentration|spider)-curl/], ['bicepslong bicepsshort', 1, /^(bicep|ez-bar|cable|zottman)-curl/],
  ['hammer', 2, /hammer-curl|reverse-curl/], ['hammer', 1, /zottman/], ['forearms', 1, /hammer-curl/], ['tricepslong', 2, /overhead-tricep(?!s-stretch)|single-arm-dumbbell-tricep/], ['tricepslong', 1, /skull|kickback$/], ['tricepsside', 2, /pushdown$|close-grip-bench|diamond|(^|-)dip$/], ['tricepsside', 1, /skull|triceps?-kickback/], ['tricepsside', 0, /chest-dip|hip-dip|lat-pulldown|straight-arm/],
  ['pushdown', 2, /tricep-pushdown/], ['extension', 2, /tricep-extension|skull/], ['extension', 1, /triceps?-kickback/], ['wrists', 2, /^wrist/], ['grip', 2, /dead-hang|farmer|suitcase|towel-(pull-up|row)/], ['grip', 1, /active-hang|wrist-curl/], ['carry', 2, /farmer|suitcase/],
  // legs
  ['squats', 2, /squat/], ['squats', 1, /split-squat|wall-sit|leg-press/], ['squats', 0, /thrust|calf/], ['lunge', 2, /lunge|split-squat|step-up/], ['lunge', 1, /step-down|skater-squat/], ['legpress', 2, /leg-press$/],
  ['deadlifts', 2, /deadlift|rack-pull/], ['deadlifts', 1, /romanian|stiff/], ['hinge', 2, /deadlift|rack-pull|good-morning|pull-through|kettlebell-swing/], ['hinge', 1, /back-extension|reverse-hyper|jefferson|sumo|trap-bar/],
  ['legcurl', 2, /leg-curl|hamstring-curl|nordic-ham|glute-ham|walkout/], ['hipthrust', 2, /hip-thrust|glute-bridge|frog-pump/], ['kickback', 2, /kickback|donkey-kick/], ['kickback', 0, /tricep/], ['kickback', 1, /stair-climber-kick/],
  ['abduction', 2, /hip-abduction|clamshell|fire-hydrant|lateral-walk|monster-walk|side-lying-leg/], ['abduction', 1, /lateral-shuffle|side-step|curtsy|hip-airplane|frog/], ['calfraise', 2, /calf-raise/], ['shins calves', 2, /tibialis/], ['calf calfraise', 0, /tibialis/],
  ['glutes', 1, /^(deadlift|snatch-grip-deadlift|deficit-deadlift|trap-bar-deadlift|rack-pull)$|squat|^box-jump/], ['glutes', 2, /bulgarian|dumbbell-sumo-squat|kettlebell-swing/], ['glutes', 0, /sissy|spanish/], ['quads', 1, /dumbbell-sumo-squat|curtsy/], ['adductors', 2, /cossack/], ['adductors', 1, /sumo|lateral-lunge|frog-pump/],
  // core
  ['crunches', 2, /crunch|sit-up/], ['crunches', 1, /heel-tap|toe-touch|v-up|knee-tuck/], ['legraise', 2, /hanging-|knee-raise|lying-leg-raise|flutter|v-up/], ['legraise', 0, /side-lying/], ['legraise', 1, /reverse-crunch|knee-tuck|dragon|l-sit-(knee-)?kicks/], ['lowerabs', 2, /hanging-|knee-raise|lying-leg-raise|reverse-crunch|flutter|knee-tuck|dragon/], ['lowerabs', 1, /v-up|hollow|dead-bug|ab-wheel|mountain|l-sit-hold/], ['lowerabs', 2, /l-sit-(knee-)?kicks/], ['lowerabs legraise', 0, /side-lying/],
  ['planks', 2, /plank/], ['planks', 1, /hollow|dead-bug|mountain|ab-wheel|shoulder-tap|bird-dog|inchworm|bear/], ['planks', 0, /planche/], ['planks', 2, /^(side-|bear-)?plank|copenhagen|plank-/], ['rotation', 2, /twist|woodchop/], ['rotation', 1, /pallof|bicycle|heel-tap/], ['rotation stretching', 0, /tibialis/],
  // powerlifting: the three lifts, then what trains them
  ['powerlifting', 2, /^(bench-press|squat|deadlift|sumo-deadlift|squat-low-bar|pause-squat)$/], ['powerlifting', 1, /^(close-grip-bench-press|incline-bench-press|front-squat|box-squat|rack-pull|deficit-deadlift|romanian-deadlift|good-morning|barbell-floor-press|stiff-leg-deadlift|snatch-grip-deadlift|overhead-press|barbell-row)$/],
  // cardio and conditioning
  ['conditioning', 2, /^(rowing|skierg|assault-bike|battle-ropes|jump-rope|sled-)/], ['conditioning', 1, /^(farmer|suitcase|mountain|jump-squat|wall-walk|renegade|inchworm|crab-walk)/], ['cardio', 2, /^(burpee|jumping-jack|high-knees)$/], ['cardio', 1, /^mountain-climber/],
  ['run', 2, /^running|jog$|jogging|treadmill-run/], ['run', 1, /high-knees/], ['walk', 2, /^walking$|hiking|incline-walk/], ['cycle', 2, /cycling|assault-bike/], ['cycle', 1, /elliptical/], ['stairs', 2, /stair/], ['rowerg', 2, /^(rowing|skierg)$/],
  ['jumps', 2, /jump|jack|skater-hop/], ['jumps', 1, /burpee|squat-thrust|explosive/], ['footwork', 2, /fast-feet|shuffle|high-knees/], ['footwork', 1, /skater-hop|jump-rope|jack$|side-step/], ['sleds', 2, /^sled/], ['calves', 1, /jump-rope|jack$/],
  ['lowimpact', 2, /^(walking|cycling|elliptical|rowing|skierg|swimming|assault-bike|treadmill-incline-walk|hiking|sled-)/], ['lowimpact', 1, /^(stair|battle|bear-crawl|kettlebell-swing)/],
  ['fullbody', 2, /burpee|sprawl|^(rowing|skierg|swimming|assault-bike|elliptical|bear-crawl|sled-|battle)/], ['fullbody', 1, /jack$|squat-thrust|kettlebell-swing|mountain/],
  ['explosive', 2, /jump-squat|box-jump|explosive|kettlebell-swing|skater-hop|push-press|burpee/], ['explosive', 1, /jump-rope|sprawl|battle|sled-push|hip-drive|assault|treadmill-run|jack/],
  // stretching
  ['stretching', 1, /jefferson|inchworm|wall-slide|dead-hang|cossack|hip-airplane|scapular-push/], ['stretchup', 2, /doorway-chest|cross-body|arm-circles|triceps-stretch/], ['stretchup', 1, /wall-slide|dead-hang|worlds-greatest|childs|torso-twist|scapular-push/], ['stretchback', 2, /cat-cow|childs|torso-twist|jefferson/], ['stretchback', 1, /forward-fold|worlds-greatest|dead-hang|inchworm/],
  ['stretchhips', 2, /hip-flexor|worlds-greatest|leg-swings|butterfly|cossack|hip-airplane/], ['stretchlegs', 2, /hamstring-stretch|quad-stretch|forward-fold|calf-stretch|leg-swings/], ['stretchlegs', 1, /butterfly|hip-flexor|jefferson|inchworm|cossack|worlds/], ['moving', 2, /cat-cow|arm-circles|worlds-greatest|leg-swings|torso-twist|jefferson|inchworm|wall-slide|cossack|hip-airplane|scapular-push/],
  // one joint, whatever the table says; exercises done for time that still move
  ['compound', 0, /sissy|nordic|hamstring-curl|walkout|calf-raise|tibialis|clamshell|hydrant|donkey-kick|kickback|hip-abduction|side-lying|(lateral|monster)-walk|external-rotation|pull-apart|^prone|^neck/],
  ['isolation', 2, /sissy|nordic|hamstring-curl|walkout|calf-raise|tibialis|clamshell|hydrant|donkey-kick|kickback|hip-abduction|side-lying|(lateral|monster)-walk|external-rotation|pull-apart|^prone|^neck/], ['isolation', 0, /^stair/],
  ['hold', 0, /mountain|flutter|crab-walk/],
  // one arm or one leg at a time
  ['oneside', 2, /single-(leg|arm)|one-arm|lunge|split-squat|step-up|step-down|pistol|shrimp|skater-squat|concentration|meadows|copenhagen|kickback|donkey-kick|hydrant|clamshell|side-lying|airplane|standing-hip|cossack|side-plank/], ['oneside', 0, /stair|^tricep-kickback/], ['oneside', 2, /^suitcase/],
  // calisthenics skills, bands and home gear (after the general rules: they correct them)
  ['bodyweight', 2, /^banded-assisted/], ['home', 2, /^(couch|chair|table|towel|doorway|bottle-pack|backpack)-|towel-hamstring/], ['home', 0, /towel-pull-up/],
  ['bench', 2, /^(larsen|spoto)-press$/], ['powerlifting', 1, /^(paused-bench|larsen|spoto)/], ['upperchest', 1, /^(paused-bench|larsen|spoto)/],
  ['pullup', 2, /muscle-up$/], ['pullup', 1, /hefesto|front-lever-row/], ['dips', 1, /muscle-up$/], ['jumps', 0, /muscle-up/], ['pushdown tricepsside', 2, /^banded-(neutral-)?pushdown$/], ['extension tricepslong', 2, /overhead-extension$/],
  ['legcurl', 2, /nordic-curl/], ['rotation legraise lowerabs', 2, /windshield/], ['grip', 1, /german-hang/], ['stretching stretchup', 1, /german-hang|skin-the-cat/], ['oneside', 2, /suitcase|side-bend|human-flag/],
  ['compound', 0, /^banded-(fly|low-to|lateral-raise|front-raise|rear-delt|straight|lat-prayer|shrug|curl|hammer|pushdown|neutral|overhead|triceps|crunch|pallof|half|standing-hip)/],
  ['isolation', 2, /^banded-(fly|low-to|lateral-raise|front-raise|rear-delt|straight|lat-prayer|shrug|curl|hammer|pushdown|neutral|overhead|triceps|crunch|pallof|half|standing-hip)/],
];

// ---- POPULARITY ---- 0 to 100, to order the exercises that fit equally well.
// From the number of lifts logged for each exercise on strengthlevel.com (December 2026): 20 × log10(thousands of lifts).
const LOGGED = `
  bench-press 94, squat 88, deadlift 87, overhead-press 75, pull-up 74, dumbbell-bench-press 74, bicep-curl 71, push-up 69, leg-press 69, incline-dumbbell-press 67,
  incline-bench-press 67, dip 67, barbell-row 67, seated-dumbbell-press 66, lat-pulldown 66, front-squat 64, trap-bar-deadlift 63, chin-up 62, hip-thrust 62,
  lateral-raise 62, leg-extension 61, romanian-deadlift 61, one-arm-dumbbell-row 59, sumo-deadlift 59, machine-chest-press 58, tricep-pushdown 58, hammer-curl 58,
  seated-row 57, crunch 56, hack-squat 55, bodyweight-squat 55, machine-shoulder-press 54, pec-deck 54, bulgarian-split-squat 54, seated-leg-curl 53, ez-bar-curl 53,
  skull-crusher 53, close-grip-bench-press 53, preacher-curl 53, goblet-squat 52, shrug 51, t-bar-row 51, lying-leg-curl 51, neutral-grip-pull-up 51, standing-calf-raise
  51, dumbbell-fly 51, push-press 51, hip-adduction-machine 51, diamond-push-up 51, smith-machine-bench-press 51, dumbbell-shrug 51, decline-bench-press 50, walking-lunge
  50, pistol-squat 50, hanging-leg-raise 50, machine-row 50, rope-tricep-pushdown 49, chest-supported-row 49, dumbbell-romanian-deadlift 49, smith-machine-squat 49,
  rack-pull 49, dumbbell-overhead-tricep-extension 49, box-squat 48, pendlay-row 48, incline-dumbbell-curl 48, cable-curl 48, seated-calf-raise 48,
  close-grip-lat-pulldown 48, upright-row 48, cable-fly 47, zercher-squat 47, cable-lateral-raise 47, stiff-leg-deadlift 47, jumping-jack 47, arnold-press 47,
  incline-dumbbell-fly 47, rear-delt-fly 47, concentration-curl 47, decline-push-up 47, back-extension 47, cable-crunch 47, front-raise 46, good-morning 46,
  barbell-floor-press 46, hip-abduction-machine 46, dumbbell-lat-pullover 46, dumbbell-floor-press 46, forward-lunge 46, handstand-push-up 45, burpee 45, face-pull 45,
  wrist-curl 45, calf-raise 45, reverse-curl 45, decline-sit-up 44, russian-twist 44, dumbbell-skull-crusher 44, lying-leg-raise 44, glute-bridge 44,
  overhead-tricep-extension 44, bench-dip 44, reverse-pec-deck 44, split-squat 44, cable-rear-delt-fly 44, jump-squat 44, sissy-squat 43, tricep-kickback 43,
  decline-dumbbell-press 43, leg-press-calf-raise 43, single-leg-leg-press 43, belt-squat 43, incline-push-up 43, snatch-grip-deadlift 43, barbell-glute-bridge 42,
  reverse-lunge 42, cable-pull-through 42, landmine-squat 42, straight-arm-pulldown 42, dumbbell-upright-row 42, deficit-deadlift 42, dumbbell-sumo-squat 41,
  single-leg-romanian-deadlift 41, barbell-seal-row 41, lateral-lunge 41, bicycle-crunch 41, yates-row 40, inverted-row 40, pause-squat 40, machine-lateral-raise 40,
  trap-bar-shrug 40, dumbbell-side-bend 40, neck-flexion 39, ab-wheel 39, hanging-knee-raise 39, donkey-kick 39, dumbbell-bent-over-row 39, ring-dip 39, squat-thrust 38,
  pike-push-up 38, archer-push-up 38, glute-ham-raise 37, reverse-crunch 37, reverse-hyperextension 37, side-lying-leg-raise 37, nordic-hamstring-curl 37,
  cable-upright-row 37, landmine-press 36, cable-kickback 36, neck-extension 36, meadows-row 36, cable-shrug 36, cable-woodchop 36, spider-curl 35, wrist-extension 35,
  renegade-row 35, dumbbell-seal-row 34, single-arm-cable-row 34, rope-hammer-curl 34, side-lying-hip-abduction 32, side-lying-external-rotation 30,
  cable-external-rotation 29`;
// No useful count there (cardio, stretching, bands, new entries): estimates, on the same scale.
const GUESSED = `
  running 68, walking 65, cycling 64, jogging 62, rowing 59, swimming 59, treadmill-run 59, plank 59, squat-low-bar 57, treadmill-jog 57, weighted-pull-up 56,
  stair-climber 56, elliptical 56, treadmill-incline-walk 54, hiking 54, jump-rope 54, weighted-dip 54, leg-curl 52, assisted-pull-up 52, kettlebell-swing 51,
  wide-grip-lat-pulldown 51, chest-dip 50, standing-dumbbell-press 50, machine-lat-pulldown 48, farmer-carry 48, assisted-dip 48, mountain-climber 47, side-plank 47,
  incline-smith-machine-bench-press 46, weighted-chin-up 46, assault-bike 46, weighted-push-up 44, knee-push-up 44, smith-machine-shoulder-press 44,
  smith-machine-hip-thrust 44, box-jump 44, wide-push-up 43, doorway-chest-stretch 42, bent-over-rear-delt-raise 42, dumbbell-hip-thrust 42, hamstring-stretch 42, skierg
  42, childs-pose 42, dead-hang 42, step-up 41, smith-machine-bulgarian-split-squat 41, kneeling-hip-flexor-stretch 41, standing-quad-stretch 41, sled-push 41,
  cat-cow-stretch 41, battle-ropes 40, assisted-chin-up 40, incline-cable-fly 39, low-to-high-cable-crossover 39, wall-handstand-push-up 39, cross-body-shoulder-stretch
  39, machine-glute-kickback 39, smith-machine-romanian-deadlift 39, seated-forward-fold-stretch 39, wall-sit 39, high-knees 39, dead-bug 39, captains-chair-knee-raise
  39, weighted-crunch 39, flutter-kick 39, weighted-russian-twist 39, butterfly-stretch 39, worlds-greatest-stretch 39, wall-calf-stretch 38,
  single-arm-dumbbell-tricep-extension 38, pallof-press 38, band-pull-apart 37, bird-dog 37, hollow-body-hold 37, superman 37, arm-circles 36, single-leg-glute-bridge 36,
  dumbbell-sumo-deadlift 36, stair-climber-skip-step 36, kettlebell-romanian-deadlift 36, negative-pull-up 36, cable-lat-prayer 36, machine-lat-pullover 36,
  single-leg-calf-raise 36, l-sit-hold 36, squeeze-press 34, cable-front-raise 34, plate-front-raise 34, dumbbell-glute-bridge 34, glute-focused-back-extension 34,
  clamshell 34, banded-lateral-walk 34, smith-machine-split-squat 34, dumbbell-lateral-lunge 34, sled-pull 34, v-up 34, bear-crawl 34, leg-swings-stretch 34, fire-hydrant
  33, cossack-squat 33, tibialis-raise 33, heel-tap 33, torso-twist-stretch 33, explosive-push-up 32, wall-push-up 32, decline-smith-machine-bench-press 32,
  deficit-push-up 32, banded-face-pull 32, deficit-reverse-lunge 32, dumbbell-curtsy-lunge 32, curtsy-lunge 32, banded-glute-bridge 32, stair-climber-side-step 32,
  stair-climber-kickback 32, banded-row 32, smith-machine-reverse-lunge 32, heel-elevated-goblet-squat 32, single-dumbbell-skullcrusher 32, chair-dip 32, toe-touch 32,
  plank-shoulder-tap 32, dragon-flag 32, banded-external-rotation 31, cable-standing-hip-abduction 31, banded-hip-thrust 31, banded-clamshell 31, banded-squat 31,
  copenhagen-plank 31, frog-pump 30, banded-monster-walk 30, skater-hop 30, stability-ball-hamstring-curl 30, banded-lat-pulldown 30, assisted-pistol-squat 30, drag-curl
  30, inchworm 30, seated-knee-tuck 30, superman-hold 30, cable-standing-hip-adduction 30, pseudo-planche-push-up 28, feet-elevated-pike-push-up 28, wall-walk 28,
  banded-kickback 28, banded-seated-hip-abduction 28, sprawl 28, donkey-calf-raise 28, fast-feet 28, hollow-rock 28, plank-jack 28, banded-pallof-press 28,
  side-plank-hip-dip 28, prone-y-raise 28, scapular-pull-up 28, hindu-push-up 26, banded-donkey-kick 26, banded-fire-hydrant 26, lateral-shuffle 26,
  landmine-romanian-deadlift 26, jefferson-curl 26, neck-flexion-extension 26, incline-dumbbell-shrug 26, front-foot-elevated-split-squat 26, reverse-nordic 26,
  push-up-shoulder-tap 26, half-kneeling-pallof-press 26, scapular-push-up 26, wall-slide 26, typewriter-push-up 24, svend-press 24, glute-bridge-march 24,
  banded-standing-hip-abduction 24, commando-pull-up 24, l-sit-pull-up 24, sled-pull-arm-over-arm 24, shrimp-squat 24, single-leg-box-squat 24, step-down 24,
  spanish-squat 24, bear-plank 24, half-burpee 24, prone-t-raise 24, active-hang 24, skater-squat 22, banded-woodchop 22, reverse-snow-angel 22, lateral-raise-hold 20,
  hip-airplane 20, banded-frog-pump 20, lying-hamstring-walkout 20, towel-hamstring-curl 20, jefferson-curl-dumbbell 20, jefferson-curl-kettlebell 20, doorway-row 20,
  towel-pull-up 20, sled-pull-hip-drive 20, seal-jack 20, crab-walk 20, cable-pallof-hold 20, towel-row 18, banded-dead-bug 18, cable-triceps-kickback 40, overhead-triceps-stretch 39, wrist-curl-barbell 38, incline-hammer-curl 37,
  farmer-carry-kettlebell 36, zottman-curl 34, suitcase-carry 34, farmer-carry-trap-bar 30, wrist-extension-barbell 28, suitcase-carry-kettlebell 28, l-sit-hold-hanging 28,
  dumbbell-face-pull 26, dragon-flag-tuck 26, bent-over-dumbbell-face-pull 24, dragon-flag-negative 24, wrist-curl-kettlebell 22, l-sit-kicks 22, dragon-flag-advanced-tuck 22,
  wrist-extension-kettlebell 20, l-sit-kicks-hanging 20, l-sit-knee-kicks 20, l-sit-knee-kicks-hanging 20, dragon-flag-one-leg 20, dragon-flag-straddle 20, wall-handstand 34, negative-dip 30, bottle-pack-rear-delt-raise 22,
  muscle-up 49, paused-bench-press 44, larsen-press 34, spoto-press 34, chest-to-bar-pull-up 36, negative-muscle-up 26, one-arm-push-up 42,
  front-lever-tuck 32, front-lever-advanced-tuck 28, front-lever-one-leg 24, front-lever-straddle 24, front-lever 38, front-lever-negative 26, front-lever-row 24, planche-lean 32, planche-tuck 30, planche-advanced-tuck 26, planche-straddle 24, planche 38, planche-push-up 24,
  back-lever-tuck 26, back-lever-advanced-tuck 24, back-lever-one-leg 21, back-lever-straddle 21, back-lever 30, back-lever-negative 22, german-hang 24, skin-the-cat 28, human-flag-tuck 24, human-flag-advanced-tuck 22, human-flag-one-leg 20, human-flag-straddle 20, human-flag 32,
  ring-support-hold 28, iron-cross 26, v-sit 24, elbow-lever 24, handstand-hold 38, weighted-pistol-squat 28, explosive-muscle-up 24, front-lever-to-muscle-up 20, korean-dip 22, hefesto 20, archer-pull-up 34, typewriter-pull-up 26, one-arm-pull-up 34, windshield-wiper 30,
  banded-fly 30, banded-low-to-high-fly 24, banded-lateral-raise 36, banded-front-raise 28, banded-rear-delt-fly 30, banded-upright-row 26, banded-close-grip-lat-pulldown 26, banded-wide-grip-lat-pulldown 26, banded-straight-arm-pulldown 30, banded-lat-prayer 24, banded-single-arm-row 30,
  banded-shrug 24, banded-curl 38, banded-hammer-curl 32, banded-pushdown 36, banded-neutral-pushdown 28, banded-overhead-extension 30, banded-triceps-kickback 26, banded-crunch 26, banded-half-kneeling-pallof-press 24, banded-pull-through 28, banded-standing-hip-adduction 24, banded-pallof-hold 20,
  banded-assisted-pull-up 42, banded-assisted-chin-up 36, banded-assisted-dip 34, weighted-single-leg-calf-raise 36, close-grip-inverted-row 32, feet-elevated-inverted-row 32, table-row 28,
  couch-bulgarian-split-squat 36, chair-step-up 32, couch-hip-thrust 32, bodyweight-split-squat 38, bodyweight-reverse-lunge 38, bodyweight-walking-lunge 38, single-leg-towel-hamstring-curl 22, partial-nordic-curl 22, nordic-curl-negative 28, banded-nordic-curl 24,
  bottle-pack-lateral-raise 26, bottle-pack-front-raise 22, bottle-pack-upright-row 20, bottle-pack-bent-over-row 24, bottle-pack-one-arm-row 26, bottle-pack-shrug 22, bottle-pack-side-bend 20, bottle-pack-farmer-carry 24, bottle-pack-suitcase-carry 22,
  backpack-goblet-squat 32, backpack-sumo-squat 24, backpack-romanian-deadlift 28, backpack-pullover 22, backpack-floor-press 26, backpack-overhead-press 26, backpack-curl 28, backpack-hammer-curl 24, backpack-overhead-extension 24`;
const read = (s) => s.trim().split(/,\s*/).map((x) => x.split(/\s+/)).map(([id, n]) => [id, +n]);
export const POPULAR = Object.fromEntries([...read(LOGGED), ...read(GUESSED)]);
// The user's own exercises come first among those that fit equally well.
export const popularity = (e) => (e.custom ? 101 : POPULAR[e.id] ?? 0);

const cache = new WeakMap();
// The tags of an exercise: { chest: 2, triceps: 1, barbell: 2, ... }
export function tagsOf(e) {
  if (cache.has(e)) return cache.get(e);
  const tags = {}, up = (names, n) => { for (const t of names.split(' ')) if (n > (tags[t] || 0)) tags[t] = n; };
  const moving = ['cardio', 'conditioning', 'mobility'].includes(e.category);
  for (const p of e.main) up(PART_TAGS[p] || (TAGS[p] ? p : ''), moving ? 1 : 2);
  if (!moving) for (const p of e.helps) up(PART_TAGS[p] || '', 1);
  if (tags.chest) up('midchest', tags.chest);
  up(GEAR_TAGS[e.equipment] || (FREE.includes(e.equipment) ? 'bodyweight' : ''), 2);
  if (e.category === 'isolation') up('isolation', 2); else if (!moving && e.main.length + e.helps.length > 1 && !e.main.every((p) => p === 'abs' || p === 'obliques')) up('compound', 2);
  if (e.category === 'hold' || e.type === 'hold' || e.category === 'mobility') up('hold', 2);
  if (e.category === 'cardio') up('cardio conditioning', 2);
  if (e.category === 'conditioning') { up('conditioning', 2); up('cardio', 1); }
  if (e.category === 'mobility') up('stretching', 2);
  const id = e.custom ? e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : e.id;
  for (const [names, n, which] of RULES) if (which.test(id)) for (const t of names.split(' ')) { if (n) tags[t] = n; else delete tags[t]; }
  if (tags.moving) delete tags.hold;
  delete tags[''];
  cache.set(e, tags);
  return tags;
}

// How well an exercise fits: 0 = not at all. cats: one or more categories, one is enough. picked: the tags chosen under them.
export function fit(e, cats, picked = []) {
  const tags = tagsOf(e), groups = {};
  let sum = 0;
  if (cats.length) { sum = Math.max(...cats.map((c) => tags[c] || 0)); if (!sum) return 0; }
  for (const t of picked) (groups[TAGS[t][1]] ||= []).push(t);
  for (const g of Object.values(groups)) { const n = Math.max(...g.map((t) => tags[t] || 0)); if (!n) return 0; sum += n; }
  return sum || 1;
}

// How well an exercise answers the words typed: 0 = not at all. Its name counts more than its tags.
export function match(e, words) {
  const name = ' ' + e.name.toLowerCase().replace(/-/g, ' '), tags = tagsOf(e);
  const parts = name.trim().split(/\s+/), glued = (w) => parts.some((_, i) => [1, 2, 3].some((k) => parts.slice(i, i + k).join('') === w)); // pullup, situp, lowbar
  let sum = 0;
  for (const w0 of words) {
    const w = w0.replace(/-/g, ' ').trim(); if (!w) continue;
    const inTags = Object.entries(tags).reduce((m, [t, n]) => (n > m && ` ${TAGS[t][0]} ${TAGS[t][2] || ''}`.toLowerCase().replace(/-/g, ' ').includes(' ' + w) ? n : m), 0);
    const n = name.includes(' ' + w) ? 6 : glued(w) ? 4 : inTags || (`${name.replace(/ /g, '')} ${e.equipment.toLowerCase()}`.includes(w.replace(/ /g, '')) ? 1 : 0);
    if (!n) return 0;
    sum += n + (n > 3 ? inTags : 0);
  }
  return sum || 1;
}
// The category that describes an exercise best, for Swap.
export const mainCategory = (e) => { const tags = tagsOf(e), best = CATEGORIES.filter((c) => c !== 'powerlifting').sort((a, b) => (tags[b] || 0) - (tags[a] || 0))[0]; return tags[best] ? best : ''; };
