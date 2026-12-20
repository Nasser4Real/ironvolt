// The entrance of a boss, like a classic monster battle: the gym slides away, a shadow comes in, then the boss roars.
// Pictures live in img/boss (made from the drawings in art/source by art/build.py).
import { sound as audio } from './cutscene.js';
import { stage } from './sfx.js';
import { WORLDS, canvas, chance, stamped } from './bossworlds.js';

// One entry per boss. Places are counted on a 256 x 256 grid, whatever the size of the picture.
// img: calm pose, and `-roar` for the war cry. feet: ground line. mid: centre. top: highest point, the title stays above it.
// shadow: half the width of the round shadow. fine: large drawing without a regular pixel grid, with its own `-shade` silhouette.
// fires: places that glow and throw sparks. fists: where the blows land in the war cry, one after the other. hits: their colours, centre and edge. eyes: places that glow, calm then war cry.
// title: the name on two lines, when it is long. march: number of steps when he comes in. grow: how much larger he gets in the big war cry. vents: places that blow smoke [x, y, direction x, y],
// the first two also when he waits. halo: ring of light in the war cry [x, y, half width, half height].
// hang: he hangs from chains, so he falls from above and swings. chains: [left, right, height of one link], repeated up to the top of the screen.
// drop: he falls from above and lands. hold: when he breathes, nothing moves under this line (the bars he holds). reps: ms between two repetitions in the big war cry.
// bursts: places that flash like gunfire in the war cry. cloud: a mushroom cloud rises behind him. glint: a light that runs over his glasses.
// eclipse: [x, y, radius] of the black sun of the war cry. It stays behind him, and the sky turns red. slash: a sword cuts the screen before the flash.
// night: the sky of the war cry, see NIGHTS. graves: a full moon rises over a graveyard, with lightning, bats, fog, and hands of bone that come out of the floor.
// flip: a somersault in the air brings the boss in.
// blink: he jumps through space, from place to place. rise: how far he goes up in the war cry. aura: colour of the light around him. orb: a ball of energy that grows there.
// flies: a thing that floats next to him and turns around him in the war cry: its picture, and its place [x, y, width, height].
// rubber: his body is elastic. He is pulled in, bounces, and stretches now and then while he waits.
// stand: he waits on his hands and roars on his feet. The number is the distance between the feet of the two poses: he falls from one to the other, then jumps back.
// world: a whole scenery for the war cry, see bossworlds.js.
// hover: it floats, this far up and down. dash: it comes in by jumps from side to side, with a trail of lightning. arcs: electricity between two places [x, y, x, y], calm then war cry.
// skulls: eyes that light up in turn when he waits. glow: colours of the eyes, centre and edge. ray: colour of the roar lines.
// mouth: where the lines of the roar start. paint: colours of the title, top to bottom. sound: see VOICES.
export const FIGHTERS = {
  squat: { name: 'SQUATZILLA', line: 'SQUATZILLA BLOCKS THE WAY!', img: 'squatzilla', feet: 214, mid: 125, top: 42, shadow: 86, sound: 'beast', world: 'city',
    paint: ['#fff6c2', '#ffe27a', '#ffc93d', '#ff9a4a', '#ff6b7d', '#ff3d8b', '#d42a86'] },
  deadlift: { name: 'RUST KING', line: 'RUST KING GRABS HIS CHAINS!', img: 'rustking', feet: 233, mid: 127, top: 4, shadow: 116, sound: 'king', world: 'forge', fine: true, fires: [[42, 222], [212, 222]],
    paint: ['#fff4d0', '#ffe08c', '#ffc04f', '#ff9430', '#e8662a', '#c24a22', '#93341c'] },
  bench: { name: 'BENCH KONG', line: 'BENCH KONG TAKES NEW YORK!', img: 'benchkong', feet: 240, mid: 130, top: 9, shadow: 106, sound: 'kong', world: 'newyork', fine: true, grow: 0.04, mouth: [118, 62],
    fists: [[103, 98], [140, 98]], eyes: [[[101, 67], [114.5, 66]], [[112, 41], [124, 40]]],
    paint: ['#fffbe0', '#ffe98a', '#ffcf3f', '#ffa02e', '#f2553a', '#cf2b2f', '#8f1626'] },
  press: { name: 'SERGEANT MAJOR BARBELL', title: ['SERGEANT MAJOR', 'BARBELL'], line: 'THE SERGEANT CALLS FOR WAR!', img: 'sergeant', feet: 247, mid: 127, top: 11, shadow: 84, sound: 'sergeant', world: 'war', fine: true, march: 4, grow: 0.05,
    mouth: [119, 116], eyes: [[[115, 107], [124, 107]], [[115, 107], [124, 107]]], halo: [126.5, 40, 65, 22],
    vents: [[104, 103, -0.35, -1], [147, 102, 0.35, -1], [111, 116, -1, 0.1], [127, 116, 1, 0.15]],
    paint: ['#fbffd6', '#eef08f', '#d8cf52', '#c2a63a', '#8f9a3c', '#5f7a34', '#3a5427'] },
  pull: { name: 'GRIP REAPER', line: 'GRIP REAPER NEVER LETS GO!', img: 'reaper', feet: 262, mid: 127, top: 10, shadow: 62, sound: 'reaper', fine: true, hang: true, grow: 0.05, night: 'grave', graves: true, mouth: [124, 36],
    chains: [[58, 67, 10.94], [190, 199.5, 11.78]], glow: ['90,235,255', '20,120,255'], ray: '150,240,255',
    eyes: [[[115.5, 73], [124, 72]], [[118, 28], [127, 27.5], [35, 157.5, 7], [42, 160.5, 7], [49, 199, 7], [58, 199, 7], [76, 193.7, 6], [83.5, 194, 6], [212.5, 162, 7], [219.5, 157.5, 7], [196.5, 199, 7], [205, 196, 7]]],
    skulls: [[[71.7, 210]], [[136, 229], [144.3, 228.3]], [[82.2, 224], [90, 225]], [[180, 206], [187, 204.7]]],
    paint: ['#f4ffff', '#c8fbff', '#82f0ff', '#3ccff2', '#2c90d2', '#3458a8', '#2e2f74'] },
  dip: { name: 'DIP NUKEM', line: 'DIP NUKEM LIGHTS THE FUSE!', img: 'nukem', feet: 240, mid: 127, top: 13, shadow: 100, sound: 'nukem', fine: true, drop: true, grow: 0.06, hold: 106, reps: 325, cloud: true, mouth: [113, 54],
    bursts: [[63.5, 49], [179, 43]], glint: [[99, 64], [118, 64]],
    paint: ['#fdffd8', '#f4ff7a', '#dfff2e', '#b4f01a', '#7fd01a', '#3f9a22', '#1d5a24'] },
  row: { name: 'BARSERKER', line: 'BARSERKER SEES ONLY RED!', img: 'barserker', feet: 238, mid: 129, top: 24, shadow: 96, sound: 'barserker', fine: true, march: 3, grow: 0.07, reps: 430, slash: true, night: 'red', eclipse: [138.5, 57, 26.5], mouth: [69, 94],
    eyes: [[[75, 83.5, 14], [60, 86, 7]], [[76, 72, 17], [59, 73, 9], [77, 94, 20]]], glow: ['255,70,40', '255,0,20'], ray: '255,130,90',
    paint: ['#fff4ee', '#ffc9b5', '#ff8467', '#f53f31', '#cf1a24', '#9c1022', '#6b0d1f'] },
  cardio: { name: 'REGIELEKI', line: 'REGIELEKI IS FULLY CHARGED!', img: 'regieleki', feet: 236, mid: 127, top: 36, shadow: 60, sound: 'eleki', world: 'stadium', fine: true, hover: 4, dash: true, grow: 0.05, mouth: [113, 112],
    halo: [127, 127, 103, 102], glow: ['255,120,90', '255,30,50'], ray: '255,246,150',
    eyes: [0, 1].map((hot) => [[98.5, 107], [103.5, 112], [99, 118.5], [111, 110.3], [120, 110.3], [128, 104.7], [128, 116]].map(([x, y]) => [x, y, hot ? 9 : 6])),
    arcs: [[[4, 174, 50, 113], [252, 178, 190, 106], [88, 108, 92, 146], [160, 100, 152, 140], [112, 138, 136, 155], [108, 164, 112, 186], [132, 160, 128, 188]],
      [[14, 58, 60, 88], [241, 50, 196, 84], [20, 70, 84, 120], [236, 62, 160, 112], [96, 82, 150, 78], [88, 108, 94, 146], [160, 100, 150, 142], [106, 140, 138, 156], [104, 160, 112, 186], [140, 160, 128, 188], [60, 124, 28, 160], [194, 120, 228, 162]]],
    paint: ['#fffff0', '#fff8ae', '#ffee4c', '#ffd21f', '#e0a21c', '#5573d8', '#2c3f9c'] },
  arms: { name: 'QUAGMIRE', line: 'HE ONLY TRAINED ONE ARM!', img: 'quagmire', feet: 241, mid: 112, top: 38, shadow: 82, sound: 'quagmire', world: 'street', fine: true, march: 3, grow: 0.06, reps: 330, mouth: [128, 84],
    halo: [76, 112, 42, 26], vents: [[149, 64, 0.7, -1], [112, 54, -0.7, -1]],
    paint: ['#fffdf2', '#ffe9c4', '#ffc98f', '#ff9a63', '#f2603f', '#5f93ab', '#33566f'] },
  bravo: { name: 'JOHNNY BRAVO', line: 'JOHNNY STRIKES A POSE!', img: 'bravo', feet: 247, mid: 128, top: 21, shadow: 92, sound: 'bravo', world: 'show', fine: true, march: 2, grow: 0.06, reps: 290, mouth: [113, 81],
    glint: [[101, 69], [119, 68]],
    paint: ['#fffbe0', '#ffec9a', '#ffd43c', '#f7a823', '#ff5fa8', '#cf2f8a', '#66206f'] },
  strongbob: { name: 'STRONGBOB', line: 'HE ALWAYS SKIPS LEG DAY!', img: 'strongbob', feet: 230, mid: 128, top: 33, shadow: 96, sound: 'strongbob', world: 'sea', fine: true, march: 3, grow: 0.06, stand: 79, mouth: [123, 160],
    glint: [[118, 80], [132, 80]],
    paint: ['#fffde0', '#fff59a', '#ffe52e', '#ffc21f', '#f26a5e', '#c93a48', '#7a1f38'] },
  legs: { name: 'CHUN-LEGS', line: 'SHE NEVER SKIPS LEG DAY!', img: 'chunlegs', feet: 231, mid: 126, top: 30, shadow: 66, sound: 'chun', world: 'lanterns', fine: true, flip: true, grow: 0.06, mouth: [189, 79],
    fists: [[36, 98], [22, 146], [34, 186]], hits: ['214,248,255', '70,165,255'], ray: '150,225,255',
    paint: ['#ffffff', '#dff6ff', '#9ee0ff', '#4fb3f5', '#2f7fdc', '#f0b93a', '#a8701c'] },
  stretch: { name: 'STRETCH THE DOG', title: ['STRETCH', 'THE DOG'], line: 'HE BENDS. HE NEVER BREAKS!', img: 'stretch', feet: 216, mid: 127, top: 20, shadow: 64, sound: 'rubber', world: 'meadow', fine: true, rubber: true, grow: 0.06, mouth: [120, 94],
    ray: '255,240,150',
    paint: ['#fffef0', '#fff3b0', '#ffe169', '#ffc62e', '#f7a01f', '#d9731a', '#8a3f14'] },
  mewtwo: { name: 'MEWTWO-PLATE', line: 'MIND-MUSCLE CONNECTION ON!', img: 'mewtwo', feet: 246, mid: 130, top: 4, shadow: 76, sound: 'mind', world: 'mind', fine: true, blink: true, rise: 9, grow: 0.03, mouth: [108, 70],
    aura: '#b46cff', orb: [44, 112], flies: ['mewtwo-bar', 145.92, 11.78, 104.19, 62.46], eyes: [[[94.5, 65.5, 5], [117, 62, 7]], [[94.5, 65.5, 6], [117, 62, 10]]], glow: ['235,170,255', '150,50,255'], ray: '214,160,255',
    paint: ['#ffffff', '#f3e6ff', '#ddc2ff', '#be93f5', '#9a62dd', '#6f3db5', '#3f2076'] },
};
// The skies that replace the sunset in the war cry. city: buildings and their windows, none over a graveyard. grid: the neon ground.
const NIGHTS = {
  red: { bands: ['#040106', '#0a030a', '#15040d', '#240610', '#380812', '#520b14', '#701015', '#931a17', '#b92c1a', '#dc4a22'], city: ['#120309', '#ff5a3c'], grid: '255,48,44' },
  grave: { bands: ['#02040d', '#040817', '#071022', '#0a1a32', '#0d2744', '#113757', '#164a69', '#1d607b', '#28798c', '#3b949d'], grid: '50,190,235' },
};
// Hands of bone, open and closed: o is bone, x is shade. [side, depth on the floor, size, mirrored]: places around him, the far ones first.
const FOREARM = ['....oo.ox....', '....ox.ox....', '.....o.x.....', '.....o.x.....', '.....o.x.....', '.....o.x.....', '....oo.ox....', '....ox.xx....'];
const HANDS = [['......o......', '...o..o..o...', '...o..x..o...', '.o.x..o..x...', '.o.o..o..o..o', '.x.o..x..o..o', '.o..o.o.o...x', '.o..x.o.x..o.', '..x.o.o.o..o.', '..o.o.x.o.ox.', '...oo.o.ooo..', '...ox.o.xo...', '....ooooo....', '....xoxox....', ...FOREARM],
  ['.............', '.............', '.............', '.............', '.............', '..oo.oo.oo...', '.ox.ox.ox.oo.', '.o..o..o..ox.', '.x.ox.ox.ox..', '.oo.oo.oo.oo.', '..o.o..o.oxo.', '...ox.o.xoo..', '....ooooo....', '....xoxox....', ...FOREARM]];
const GRABS = [[-72, -44, 1, 0], [62, -50, 0.9, 1], [103, -30, 1.15, 1], [-110, -20, 1.2, 0], [-50, 22, 1.5, 0], [84, 14, 1.4, 1], [26, 34, 1.65, 1], [-98, 38, 1.7, 0]];
const BATS = [['o.......o', 'oo.o.o.oo', '.ooooooo.', '...ooo...', '....o....'], ['.........', '...o.o...', '.ooooooo.', 'oo.ooo.oo', 'o...o...o']];
const BEAT = 130; // ms between two hits on the chest
// The way of the dash: [moment, place]. 0 is the middle, 1 the width of the screen. It stops for a blink between two jumps.
const DASH = [[0, 1.3], [0.14, -0.4], [0.28, -0.38], [0.4, 0.4], [0.54, 0.38], [0.66, -0.22], [0.8, -0.2], [0.94, 0], [1, 0]];
const dashAt = (p) => { p = Math.min(1, Math.max(0, p)); const i = Math.max(1, DASH.findIndex(([at]) => at >= p)), [a, x] = DASH[i - 1], [b, y] = DASH[i]; return x + (y - x) * (p - a) / (b - a); };
const STRIKES = [[0, 0.8], [520, 0.7], [1040, 0.9]], FAR = 1900; // lightning: [ms after the war cry starts, strength], then once after each breath
// The sounds that change from one boss to the other.
const VOICES = {
  beast: {
    enter: (play, len) => play('menace', 0, len), land: (play) => play('stomp', 0, 1.1), flash: (play) => play('impact'),
    cry: (play, len, big) => { play('roar', 0, len, big ? 1.1 : 0.8); if (big) { play('stomp', 0, 0.9); play('crumble', 0.1, 1.8, 1); play('crackle', 0.3, 2.2, 0.7); } },
    idle: (play) => { play('breath'); play('crackle', 0.3, 3, 0.6); play('rotor', 1.1, 1.9, 0.5); play('crumble', 2.9, 0.8, 0.35); },
  },
  king: {
    enter: (play, len) => { play('menace', 0, len); play('chain', 0, 0.8, 1); }, land: (play) => { play('stomp', 0, 1.1); play('clang', 0.02, 1); play('chain', 0.08, 0.3, 0.8); },
    flash: (play) => { play('impact'); play('zap', 0.05, 0.3, 0.8); },
    cry: (play, len, big) => { play('roar', 0, len, big ? 1.1 : 0.85, 'king'); play('chain', 0, big ? 0.5 : 0.25, 0.8); if (big) { play('clang', 0, 1.1); play('stomp', 0, 0.9); play('zap', 0.12, 1.05, 1); play('pour', 0.3, 2, 0.9); play('gears', 0.1, 7, 0.8); } },
    idle: (play) => { play('breath'); play('chain', 0.5, 0.35, 0.35); play('zap', 1.2, 0.16, 0.3); play('pour', 0.3, 3, 0.45); play('gears', 1.5, 6, 0.4); },
  },
  kong: { // he walks on his fists, lands on both, and drums on his chest. Planes, guns and taxis answer
    enter: (play, len) => { play('menace', 0, len); play('stomp', 0.2, 0.4); play('stomp', 0.5, 0.55); }, land: (play) => { play('stomp', 0, 1); play('stomp', 0.13, 0.5); },
    flash: (play) => { play('impact'); play('hoot', 0.02, 0.17, 0.9); },
    cry: (play, len, big) => { play('roar', 0, len, big ? 1.5 : 1.15, 'kong', BEAT / 1000); for (let i = 0; i < (big ? 10 : 4); i++) play('drum', i * BEAT / 1000, big ? 1.7 : 1.4, i % 2 ? 0.45 : -0.45); if (big) { play('stomp', 0, 0.9); play('planes', 0.2, 2.4, 1); play('gun', 0.5, 6, 0.5); play('gun', 1.35, 8, 0.6); play('horn', 0.95, 0.6, -0.6); play('horn', 1.5, 0.7, 0.6); } },
    idle: (play) => { play('breath'); play('planes', 0.2, 3.4, 0.45); play('gun', 2.5, 5, 0.16); play('horn', 0.7, 0.2, 0.7); play('horn', 3.2, 0.16, -0.7); play('hoot', 1.5, 0.16, 0.3); play('hoot', 1.75, 0.22, 0.4); },
  },
  reaper: { // chains that run through a ring, a death bell, a ghost that wails, skulls that clack their teeth
    enter: (play, len) => { play('menace', 0, len); play('chain', 0, 0.8, 1.4); play('wail', 0.1, 1, 0.45); },
    land: (play) => { play('clang', 0, 1); play('chain', 0.02, 0.55, 1.2); play('stomp', 0, 0.6); },
    flash: (play) => { play('impact'); play('bell', 0, 1); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.15 : 0.9, 'reaper'); play('wail', 0, len, big ? 1 : 0.7); play('chatter', big ? 0.35 : 0.15, big ? 0.85 : 0.4, 1);
      if (big) { play('bell', 0, 1.1); for (const [at, power] of STRIKES) play('thunder', at / 1000, power); play('chain', 0, 0.6, 0.8); }
    },
    idle: (play) => { play('breath'); play('chain', 0.9, 0.4, 0.3); play('wail', 0.6, 2.2, 0.1); play('bell', 1.3, 0.22); play('thunder', FAR / 1000 + 0.25, 0.4); play('chatter', 3.1, 0.3, 0.35); },
  },
  nukem: { // a falling bomb, dips in the rhythm of a machine gun, and the big explosion
    enter: (play, len) => { play('menace', 0, len); play('bombfall', 0, 0.8, 1); },
    land: (play) => { play('stomp', 0, 1.2); play('clang', 0.01, 1); play('rattle', 0.06, 1); },
    flash: (play) => { play('impact'); play('gun', 0.04, 2, 0.8); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.15 : 0.95, 'nukem');
      if (!big) { play('gun', 0.1, 5, 0.8); return; }
      play('nuke', 0, 2.2, 1); for (let i = 1; i < 4; i++) { play('gun', i * 0.325 + 0.1, 3, 0.9); play('clang', i * 0.325 + 0.1, 0.45); }
    },
    idle: (play) => { play('glint', 0, 1); play('breath', 0.3); play('geiger', 1.2, 1.6, 0.8); },
  },
  barserker: { // a blade dragged on the floor, one cut, a choir under the black sun, and a heart that beats while he waits
    enter: (play, len) => { play('menace', 0, len); play('scrape', 0, 0.8, 1); for (const at of [0.267, 0.533]) play('stomp', at, 0.75); },
    land: (play) => { play('stomp', 0, 1.2); play('clang', 0.04, 0.8); play('chain', 0.08, 0.35, 0.9); },
    cut: (play) => play('slash', 0, 1),
    flash: (play) => { play('impact'); play('clang', 0, 0.9); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.2 : 1, 'barserker');
      if (big) { play('choir', 0, 2.4, 1); play('stomp', 0, 0.9); for (let i = 1; i < 4; i++) { play('scrape', i * 0.43 + 0.08, 0.16, 0.7); play('chain', i * 0.43 + 0.1, 0.2, 0.8); } }
    },
    idle: (play) => { play('breath'); play('heart', 0.2, 1); play('heart', 1.4, 0.9); play('heart', 2.6, 0.8); play('chain', 1.9, 0.35, 0.3); },
  },
  eleki: { // jumps of lightning, a voice like a machine, and the beeps of a heart monitor
    enter: (play, len) => { play('menace', 0, len); [[0, -0.8], [0.22, 0.8], [0.43, -0.5], [0.64, 0]].forEach(([at, pan], i) => play('dash', at, 0.8 + i * 0.1, pan)); },
    land: (play) => { play('zap', 0, 0.3, 1); play('thunder', 0, 0.6); },
    flash: (play) => { play('impact'); play('zap', 0.03, 0.25, 1); },
    cry: (play, len, big) => {
      play('volt', 0, len, big ? 0.5 : 0.36, big); play('zap', 0, big ? 1.1 : 0.4, big ? 1 : 0.7);
      if (big) { play('thunder', 0, 0.9); play('charge', 0.05, 1.2, 1); play('thunder', 1.15, 0.6); }
    },
    idle: (play) => { for (let i = 0; i < 5; i++) play('beep', i * 0.912, 1); play('hum', 0, 4.2, 0.7); play('zap', 1.3, 0.14, 0.3); play('zap', 3.2, 0.2, 0.35); play('thunder', 2.5, 0.3); },
  },
  quagmire: { // bare feet on the floor, an arm that creaks like a balloon, a man who shouts, and neighbours who wake up
    enter: (play, len) => { play('menace', 0, len); for (const at of [0.267, 0.533]) play('stomp', at, 0.6); },
    land: (play) => { play('stomp', 0, 1.1); play('swell', 0.1, 0.4, 0.7); },
    flash: (play) => { play('impact'); play('swell', 0.02, 0.2, 0.8); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.15 : 0.95, 'quagmire'); play('swell', 0, big ? 0.5 : 0.35, 1);
      if (big) { play('stomp', 0, 0.9); for (let i = 1; i < 4; i++) { play('swell', i * 0.33 + 0.08, 0.2, 0.9); play('clang', i * 0.33 + 0.1, 0.5); } play('caralarm', 0.5, 1.7, 1); play('bark', 0.9, 1); play('bark', 1.15, 0.9); play('bark', 1.6, 0.8); }
    },
    idle: (play) => { play('breath'); play('crickets', 0.4, 3.6, 1); play('bark', 1.5, 0.4); play('bark', 1.72, 0.35); play('planes', 0.6, 3.2, 0.45); play('clang', 2.9, 0.22); },
  },
  bravo: { // arms that cut the air at each pose, a crowd that screams, and the band that keeps playing
    enter: (play, len) => { play('menace', 0, len); for (const at of [0.1, 0.4]) { play('whip', at, 0.7, at < 0.2 ? 0.5 : -0.3); play('stomp', at + 0.28, 0.6); } },
    land: (play) => { play('stomp', 0, 1.1); play('whip', 0.12, 0.8); play('snap', 0.3, 1); },
    flash: (play) => { play('impact'); play('whip', 0.02, 1); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.1 : 0.9, 'bravo'); play('whip', 0, 1, -0.4);
      if (big) { play('stomp', 0, 0.9); for (let i = 1; i < 5; i++) { play('whip', i * 0.29 + 0.05, 1, i % 2 ? 0.5 : -0.5); play('drum', i * 0.29 + 0.09, 0.7); } play('cheer', 0.3, 2.2, 1); }
    },
    idle: (play) => { play('glint', 0, 1); play('groove', 0, 8, 1); play('cheer', 1.2, 2, 0.28); play('whip', 2.85, 0.35, 0.4); },
  },
  strongbob: { // two heavy fists that walk, a nasal scream full of bubbles, and a tune of sailors
    enter: (play, len) => { play('menace', 0, len); for (const at of [0.267, 0.533]) { play('stomp', at, 0.8); play('bubbles', at, 0.3, 0.7); } },
    land: (play) => { play('stomp', 0, 1.2); play('bubbles', 0.05, 0.6, 1); },
    flash: (play) => { play('impact'); play('swell', 0.02, 0.2, 0.8); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.15 : 0.95, 'strongbob'); play('swell', 0, 0.3, 0.9); play('stomp', 0.17, 0.9); play('bubbles', 0.1, big ? 2.2 : 0.6, 1);
      if (big) for (let i = 1; i < 5; i++) play('swell', i * 0.27 + 0.06, 0.18, 0.8);
      play('stomp', len - (big ? 0.2 : 0.02), 0.7);
    },
    idle: (play) => { play('glint', 0, 1); play('shanty', 0.1, 1); play('bubbles', 0.6, 2.8, 0.5); },
  },
  chun: { // a jump that cuts the air, a storm of kicks, a gong, fireworks, and strings that are plucked
    enter: (play, len) => { play('menace', 0, len); for (const at of [0.08, 0.34, 0.56]) play('whip', at, 0.6, 0.5 - at); },
    land: (play) => { play('stomp', 0, 0.8); play('whip', 0.08, 0.7); },
    flash: (play) => { play('impact'); play('gong', 0, 1); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.1 : 0.9, 'chun', BEAT / 1000); for (let i = 0; i < (big ? 10 : 4); i++) { play('whip', i * BEAT / 1000, 0.6, -0.5); play('drum', i * BEAT / 1000 + 0.03, big ? 1.2 : 1, -0.4); }
      if (big) { play('gong', 0, 1); play('stomp', 0, 0.8); play('flak', 0.5, 6, 0.6); }
    },
    idle: (play) => { play('zither', 0.1, 1); play('flak', 0.9, 3, 0.3); play('flak', 2.7, 2, 0.25); play('gong', 3.2, 0.2); },
  },
  rubber: { // a band that is pulled and let go, a happy dog, and a small tune while he waits
    enter: (play, len) => { play('menace', 0, len); play('pull', 0, 0.75, 1); },
    land: (play) => { play('stomp', 0, 0.6); play('boing', 0.02, 1.1); },
    flash: (play) => { play('impact'); play('snap', 0, 1); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1.1 : 0.9, 'dog'); play('boing', 0, big ? 1.2 : 0.9, 1.3);
      if (big) { play('stomp', 0, 0.7); for (const [at, high] of [[0.34, 1], [0.62, 1.5], [0.9, 1.15]]) play('boing', at, 0.7, high); play('woof', 1.05, 1); play('woof', 1.24, 1); }
    },
    idle: (play) => { play('strum', 0.1, 1); play('pull', PULL[0] / 1000, (PULL[1] - PULL[0]) / 1000, 0.5); play('boing', PULL[1] / 1000, 0.6); play('woof', 3.3, 0.35); },
  },
  mind: { // jumps through space, a wave that bends the air, voices from nowhere, and iron that obeys
    enter: (play, len) => { play('menace', 0, len); for (const at of [0, 0.267, 0.533]) play('blink', at, 1, at === 0.267 ? 0.5 : at ? 0 : -0.5); },
    land: (play) => { play('stomp', 0, 0.5); play('clang', 0.05, 0.6); },
    flash: (play) => { play('impact'); play('pulse', 0, 1); },
    cry: (play, len, big) => {
      play('roar', 0, len, big ? 1 : 0.85, 'mind'); play('mind', 0, len + 0.2, big ? 1 : 0.7); play('pulse', 0, big ? 1.2 : 0.8);
      if (big) { play('choir', 0, 1.6, 0.8); play('stomp', 0, 0.8); for (const at of [0.3, 0.6, 0.9]) play('whip', at, 0.5, at === 0.6 ? -0.6 : 0.6); play('pulse', 1.2, 0.8); }
    },
    idle: (play) => { play('mind', 0.2, 2.4, 0.3); for (const at of [PULL[0], (PULL[0] + PULL[1]) / 2]) { play('pulse', at / 1000, 0.3); play('clang', at / 1000 + 0.62, 0.22); } },
  },
  sergeant: { // a war machine: boots in step, a drill whistle, a siren, and steam under pressure
    enter: (play, len) => { play('menace', 0, len); for (let i = 1; i < 4; i++) { play('stomp', i * 0.2, 0.6); play('servo', i * 0.2 - 0.12, 0.12, 0.6); } },
    land: (play) => { play('stomp', 0, 1.1); play('clang', 0.02, 0.8); play('chain', 0.08, 0.3, 0.7); play('snare', 0.16, 0.4, 0.7); },
    flash: (play) => { play('impact'); play('steam', 0.05, 0.3, 0.8); },
    cry: (play, len, big) => {
      play('servo', 0, 0.3, 1.2); // the bar goes up
      if (!big) { play('whistle', 0, 0.42, 1); play('steam', 0, 0.5, 0.7); play('roar', 0.08, len, 0.7, 'sergeant'); return; }
      play('stomp', 0, 0.9); play('clang', 0, 0.9); play('roar', 0, len, 1.15, 'sergeant'); play('siren', 0, len + 0.2, 1); play('steam', 0, 1.1, 1); play('snare', 0.1, 1.1, 0.8); play('chain', 0, 0.5, 0.7); play('planes', 0.3, 2.4, 0.8); play('flak', 0.35, 4, 0.8);
    },
    idle: (play) => { play('breath'); play('planes', 0.4, 3.4, 0.6); play('flak', 2.1, 4, 0.5); play('steam', 0.7, 0.5, 0.45); play('servo', 1.6, 0.2, 0.4); play('chain', 1.9, 0.3, 0.25); },
  },
};

// When things happen, in ms.
const T = { open: 450, jolt: [900, 1250], go: 1500, gone: 2750, shade: 2350, land: 3150, flash: 3750, roar1: 3950, calm1: 4550, roar2: 4850, calm2: 6150, talk: 6250 };
const LETTER = { gap: (name) => Math.min(55, 720 / name.length), fall: 220 }, TYPE = 32, BREATH = 4560, PULL = [900, 2300]; // title, text box, time between two heavy breaths
const ROOM = { // where each cut-out sits in the drawing (2000 x 1000), and how far the room had already moved in it
  room0l: [6, 71, 0], room0r: [1229, 86, 0], room1l: [0, 53, 0], room1r: [1240, 69, 0],
  room2l: [0, 52, -161], room2r: [1270, 69, 164], room3l: [0, 90, -356], room3r: [1443, 70, 361],
};
const FLOOR = { back: 503, feet: 800, front: 983 };

// A 5 x 7 pixel alphabet, drawn for this app. Each row is 5 bits.
const FONT = Object.fromEntries(`A 0E11111F111111|B 1E11111E11111E|C 0E11101010110E|D 1E11111111111E|E 1F10101E10101F|F 1F10101E101010|G 0E11101711110F|H 1111111F111111|I 0E04040404040E|J 0702020202120C|K 11121418141211|L 1010101010101F|M 111B1515111111|N 11191513111111|O 0E11111111110E|P 1E11111E101010|Q 0E11111115120D|R 1E11111E141211|S 0F10100E01011E|T 1F040404040404|U 1111111111110E|V 11111111110A04|W 11111115151B11|X 11110A040A1111|Y 11110A04040404|Z 1F01020408101F|0 0E11131519110E|1 040C040404040E|2 0E11010204081F|3 1F02040201110E|4 02060A121F0202|5 1F101E0101110E|6 0608101E11110E|7 1F010204080808|8 0E11110E11110E|9 0E11110F01020C|! 04040404040004|? 0E110102040004|. 00000000000C0C|, 0000000C0C0408|' 0C040800000000|- 0000000E000000|+ 0004041F040400|: 000C0C000C0C00`
  .split('|').map((s) => [s[0], s.slice(2).match(/../g).map((x) => parseInt(x, 16))]));
function letter(c, ch, x, y, s, paint) {
  const g = FONT[ch];
  if (g) for (let r = 0; r < 7; r++) { if (typeof paint === 'function') c.fillStyle = paint(r); for (let k = 0; k < 5; k++) if (g[r] >> (4 - k) & 1) c.fillRect(x + k * s, y + r * s, s, s); }
}
const write = (c, text, x, y, s, color) => { c.fillStyle = color; [...text].forEach((ch, i) => letter(c, ch, x + i * 6 * s, y, s)); };

const clamp = (x) => Math.min(1, Math.max(0, x)), out = (x) => 1 - (1 - clamp(x)) ** 3, inout = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const pics = new Map();
const load = (n) => {
  if (!pics.has(n)) { const i = new Image(); i.src = `img/boss/${n}.webp`; const p = i.decode().then(() => i); p.catch(() => pics.delete(n)); pics.set(n, p); }
  return pics.get(n);
};

// Breathing: the same sprite with its upper rows moved by 0 to 3 pixels, while the feet never move.
function breaths(img, feet, lifts, color, hold) {
  const n = img.width, k = n / 256, tall = Math.round(n + 6 * k);
  return lifts.map((lift) => {
    const cv = canvas(n, tall), c = cv.getContext('2d');
    for (let y = 0; y < tall; y++) {
      const row = y - 6 * k, src = Math.round(row + (k === 1 ? Math.round : Number)(lift * k * (hold ? clamp((hold - row / k) / 45) : clamp((feet - 18 - row / k) / 110))));
      if (src >= 0 && src < n) c.drawImage(img, 0, src, n, 1, 0, y, n, 1);
    }
    if (color) { c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, n, tall); }
    return cv;
  });
}

// The sky, in big pixels: sunset bands, a striped sun and a skyline.
// night: one of NIGHTS, without the sun.
function sky(w, h, horizon, r, night) {
  const cv = canvas(w, h), c = cv.getContext('2d');
  const bands = night ? night.bands : ['#160b2e', '#23103f', '#3a1557', '#5b1c6b', '#86267a', '#b83384', '#e04a86', '#f56d7c', '#ff9470', '#ffb765'];
  const n = bands.length;
  for (let y = 0; y < horizon; y++) {
    const f = (y / horizon) ** 1.25 * n, b = Math.min(n - 1, f | 0), part = f - b;
    c.fillStyle = bands[b]; c.fillRect(0, y, w, 1);
    if (part > 0.6 && b < n - 1) { c.fillStyle = bands[b + 1]; for (let x = y % 2; x < w; x += part > 0.8 ? 2 : 4) c.fillRect(x, y, 1, 1); }
  }
  const cy = horizon - Math.round(r * 0.62), cx = w >> 1;
  for (let y = -r; y <= r; y++) {
    if (night || cy + y >= horizon) break;
    const k = (y + r) / (2 * r);
    if (k > 0.42 && (y + r) % 7 < (k - 0.35) * 7) continue;
    const half = Math.round(Math.sqrt(r * r - y * y));
    c.fillStyle = k < 0.3 ? '#fff0a8' : k < 0.5 ? '#ffd76a' : k < 0.68 ? '#ffae5c' : '#ff7d7a';
    c.fillRect(cx - half, cy + y, half * 2, 1);
  }
  let x = 0, i = 0; // skyline, always the same
  while (x < w && (!night || night.city)) {
    const bw = 5 + (i * 7) % 9, side = Math.abs(x + bw / 2 - cx) / cx, bh = Math.round((6 + (i * 13) % 17) * (0.4 + side));
    c.fillStyle = night ? night.city[0] : '#2a1148'; c.fillRect(x, horizon - bh, bw, bh);
    c.fillStyle = night ? night.city[1] : '#ff8fb0'; for (let k = 2; k < bh - 1; k += 3) if ((i * 5 + k) % 4 < 2) c.fillRect(x + 1 + (i + k) % Math.max(1, bw - 2), horizon - bh + k, 1, 1);
    x += bw + (i % 3 === 0 ? 2 : 0); i++;
  }
  c.fillStyle = '#0c0618'; c.fillRect(0, horizon, w, h - horizon);
  const dot = (px, py, a) => { c.fillStyle = `rgba(${night ? night.grid : '255,61,139'},${a})`; c.fillRect(Math.round(px), py, 1, 1); }; // neon ground
  for (let y = horizon; y < h; y++) { const k = (y - horizon) / (h - horizon); for (let j = -30; j <= 30; j++) dot(cx + j * (3 + k * r * 0.8), y, 0.15 + k * 0.4); }
  for (let j = 1; j < 14; j++) { const y = Math.round(horizon + (h - horizon) * (j / 13) ** 2); for (let px = 0; px < w; px++) dot(px, y, 0.15 + (j / 13) * 0.35); }
  return cv;
}

function moon(r) {
  const cv = canvas(r * 2 + 1, r * 2 + 1), c = cv.getContext('2d');
  const disc = (x0, y0, r1, color) => { c.fillStyle = color; for (let y = -Math.floor(r1); y <= r1; y++) { const half = Math.round(Math.sqrt(r1 * r1 - y * y)); c.fillRect(Math.round(x0 - half), Math.round(y0 + y), half * 2 + 1, 1); } };
  disc(r, r, r, '#7fc4d6'); c.globalCompositeOperation = 'source-atop';
  disc(r * 0.93, r * 0.92, r * 0.95, '#a9e0ea'); disc(r * 0.84, r * 0.82, r * 0.82, '#cdf2f6'); disc(r * 0.74, r * 0.7, r * 0.56, '#e8fcfd');
  for (const [x, y, k] of [[0.42, 0.5, 0.15], [0.72, 0.24, 0.1], [1.42, 0.36, 0.17], [1.7, 0.86, 0.12], [0.24, 1.02, 0.12], [1.16, 0.16, 0.06], [1.5, 1.38, 0.2], [0.5, 1.5, 0.14]]) { disc(x * r, y * r, k * r, '#86c6d6'); disc((x + 0.03) * r, (y + 0.035) * r, k * r * 0.8, '#a4d9e4'); }
  return cv;
}
// What stands on the horizon of the graveyard: hills, a chapel, a dead tree, stones and crosses. cx: middle of the stage, u: size.
function graveyard(w, h, cx, u) {
  const cv = canvas(w, h), c = cv.getContext('2d'), box = (x, y, bw, bh) => c.fillRect(Math.round(x), Math.round(h - y - bh), Math.max(1, Math.round(bw)), Math.max(1, Math.round(bh) + 1));
  c.fillStyle = '#0c2438'; for (let x = 0; x < w; x++) box(x, 0, 1, (9 + Math.sin((x - cx) / 13) * 4 + Math.sin((x - cx) / 5.3) * 1.5) * u); // far hills
  c.fillStyle = '#071527';
  const tx = cx - 46 * u; // the chapel: a nave, a tower, a spire and its cross
  box(tx, 5 * u, 22 * u, 15 * u); for (let k = 0; k < 8 * u; k++) box(tx + k, 20 * u + k, 22 * u - k * 2 * 1.3, 1);
  box(tx - 8 * u, 5 * u, 11 * u, 27 * u); for (let k = 0; k < 17 * u; k++) box(tx - 8 * u + k * 0.32, 32 * u + k, 11 * u - k * 0.64, 1);
  box(tx - 3 * u, 48 * u, 1, 8 * u); box(tx - 3 * u - 2, 53 * u, 5, 1);
  const branch = (x, y, a, len, thick) => { // the tree
    for (let k = 0; k < len; k++) { x += Math.cos(a); y += Math.sin(a); a += Math.sin(k * 0.9 + len) * 0.07; box(x - thick / 2, y, thick, 1); }
    if (len > 4 * u) for (const [turn, part] of [[0.62, 0.68], [-0.5, 0.74], [0.08, 0.5]]) branch(x, y, a + turn, len * part, Math.max(1, thick * 0.6));
  };
  branch(cx + 47 * u, 4 * u, 1.75, 17 * u, 4 * u);
  for (let i = -Math.ceil(cx / (11 * u)); i * 11 * u < w - cx; i++) { // stones and crosses, all along
    const x = cx + (i * 11 + chance(i) * 5) * u, tall = (7 + chance(i + 9) * 6) * u, wide = (5 + chance(i + 4) * 2) * u;
    if (i % 3 === 0) { box(x + wide / 2 - 1, 2 * u, 2, tall + 3 * u); box(x + wide / 2 - 3 * u, tall - u, 6 * u + 1, 2); } else { box(x, 2 * u, wide, tall); box(x + 1, tall + 2 * u, wide - 2, 1); }
  }
  for (let x = 0; x < w; x++) box(x, 0, 1, (4 + Math.sin((x - cx) / 9) * 1.5) * u); // near ground
  c.fillStyle = '#5fe6ff'; box(tx - 4 * u, 22 * u, 3 * u, 5 * u); box(tx + 8 * u, 10 * u, 2, 5 * u); box(tx + 14 * u, 10 * u, 2, 5 * u); // light in the chapel
  return cv;
}

// What is heard (and the dust), in order: [ms, action].
export function soundtrack(who, goal, play, puff = () => {}) {
  const { name } = who, voice = VOICES[who.sound];
  const list = [
    [0, () => play('alarm')],
    ...T.jolt.map((at, i) => [at, () => { play('stomp', 0, 0.75 + i * 0.25); play('rattle', 0.03, 1 + i * 0.4); }]),
    [T.go, () => play('drag', 0, (T.gone - T.go) / 1000)],
    [T.shade, () => voice.enter(play, (T.flash - T.shade) / 1000 - 0.1)],
    [T.land, () => { voice.land(play); if (!who.hang && !who.hover) puff(14, 0.1); }],
    [T.flash - 480, () => play('riser', 0, 0.48)],
    [T.flash - 260, () => voice.cut?.(play)],
    [T.flash, () => voice.flash(play)],
    [T.roar1, () => voice.cry(play, 0.65, false)],
    [T.roar2, () => { voice.cry(play, (T.calm2 - T.roar2) / 1000 + 0.25, true); puff(22, 0.16); }],
    ...[...name].map((_, i) => [T.roar2 + LETTER.gap(name) * i + LETTER.fall, () => { if (name[i] !== ' ') play('letter', 0, i / (name.length - 1)); }]),
    [T.roar2 + LETTER.gap(name) * name.length + LETTER.fall + 40, () => play('stamp')],
  ];
  const typed = who.line + (goal || '');
  for (let i = 0; i < typed.length; i += 2) if (typed[i] !== ' ') list.push([T.talk + i * TYPE, () => play('type', 0, i >= who.line.length)]);
  return list.map(([at, run]) => ({ at, run })).sort((a, b) => a.at - b.at);
}

// Plays the entrance and waits in the calm pose. Resolves when the player taps to fight.
// opt: { goal: 'SQUAT 95 KG X 5', sound: true }
export async function bossIntro(id, opt = {}) {
  const who = FIGHTERS[id], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = 'cutscene bossfight';
  el.setAttribute('role', 'button'); el.tabIndex = 0;
  el.setAttribute('aria-label', `Boss fight. ${who.name}. ${opt.goal || ''}. Tap to fight.`);
  el.innerHTML = '<canvas></canvas>';
  document.body.append(el); el.focus({ preventScroll: true });
  const thing = who.flies?.[0], shade = who.fine ? `${who.img}-shade` : who.img, names = [...new Set([who.img, `${who.img}-roar`, shade, 'floor', ...(thing ? [thing] : []), ...Object.keys(ROOM)])];
  let list;
  try { list = await Promise.all(names.map(load)); } catch (err) { el.remove(); throw err; }
  const pic = Object.fromEntries(names.map((n, i) => [n, list[i]]));
  const calm = breaths(pic[who.img], who.feet, who.hang || who.hover ? [0] : [0, 1, 2, 3], null, who.hold), loud = breaths(pic[`${who.img}-roar`], who.feet, who.hang || who.hover ? [0] : [0, 1], null, who.hold);
  const dark = breaths(pic[shade], who.feet, [0], '#0b0418'), white = breaths(pic[shade], who.feet, [0], '#ffffff');
  const light = who.aura && breaths(pic[shade], who.feet, [0], who.aura), night = thing && Object.assign(canvas(pic[thing].width, pic[thing].height), { tint: '#0b0418' });
  if (night) { const g = night.getContext('2d'); g.drawImage(pic[thing], 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = night.tint; g.fillRect(0, 0, night.width, night.height); }
  const cv = el.firstChild, c = cv.getContext('2d');
  let smoke = null, w, h, dpr, back, m; // m: measures that depend on the screen
  function fit() {
    dpr = Math.min(3, devicePixelRatio || 1); w = el.clientWidth; h = el.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const wide = Math.min(w, h * 0.62);                        // the stage keeps phone proportions on a wide screen
    const ground = Math.round(h * 0.6), near = wide / 1000;
    let tall = 0; // the lines of the title: size of one pixel, and distance from the top
    const rows = (who.title || [who.name]).map((text) => { const cell = Math.min(who.title ? Math.round(wide / 56) : 99, Math.max(2, Math.floor((wide - 24) / (text.length * 6 - 1)))), y = tall; tall += 7 * cell + 10; return { text, cell, y }; });
    tall -= 10;
    // Size of one sprite pixel: a whole number of screen pixels, except for the fine drawings.
    const px = who.fine ? Math.min(wide * 1.02 / 256, (ground - 68 - tall) / (who.feet - who.top)) : // on a short screen: leave room for the title
       Math.max(1, Math.floor(wide * 0.95 / 196 * dpr)) / dpr;
    m = { wide, px, ground, near, tall, far: Math.max(w / 1900, near * 0.62), rows, titleY: Math.max(58, ground - (who.feet - who.top) * px - tall - 34) };
    const q = 3, horizon = Math.round((ground - (FLOOR.feet - FLOOR.back) * near) / q);
    const paint = (night) => sky(Math.ceil(w / q), Math.ceil(h / q), horizon, Math.round(wide / q * 0.4), night);
    back = { q, cv: paint(), night: (who.night || who.world) && paint(NIGHTS[who.night] || WORLDS[who.world]) };
    if (who.world) back.world = WORLDS[who.world].make({ wide: Math.ceil(w / q), horizon, mid: Math.round(w / q / 2), u: wide / 390, roof: Math.round((m.titleY + tall + 6) / q) });
    back.horizon = horizon;
    if (who.graves) {
      const r = Math.round(wide / q * 0.33), low = (m.titleY + tall + 12) / q + r; // the moon stays under the title
      Object.assign(back, { horizon, moon: moon(r), top: Math.round(Math.max(low, horizon - r * 1.06)), graves: graveyard(Math.ceil(w / q), horizon, Math.round(w / q / 2), wide / 390),
        hands: HANDS.map((rows) => stamped(rows, { o: '#d8cfb0', x: '#8f8069' }, '#0a1420')), bats: BATS.map((rows) => stamped(rows, { o: '#050b18' })) });
    }
  }
  fit();

  // Sounds go through `play`, which does nothing when the sound is off.
  const studio = () => (opt.sound && !still && audio() ? stage(audio()) : null);
  let fx = studio();
  let over = false;
  const play = (name, ...a) => { if (!over) fx?.[name](...a); };
  const dust = [], puff = (n, power) => { for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, k = (i * 7 % 11) / 11; dust.push({ x: side * (38 + k * 34) * m.px, y: (k - 0.3) * 8 * m.px, vx: side * power * (0.4 + k), vy: -0.015 - (i * 5 % 7) * 0.008, s: 2 + (i * 3) % 4, t: 0 }); } };
  const cues = soundtrack(who, opt.goal, play, puff);

  return new Promise((done) => {
    let start = performance.now(), prev = 0, breaths = 0;
    const end = () => { if (over) return; over = true; removeEventListener('resize', redo); removeEventListener('keydown', key); el.classList.add('out'); fx?.stop(1.6); setTimeout(() => { el.remove(); done(); }, 220); };
    const press = () => { // first tap: jump to the calm pose. Second tap: fight.
      const t = performance.now() - start;
      if (!still && t < T.talk) { start -= T.talk + 4000 - t; cues.length = 0; dust.length = 0; fx?.stop(); fx = studio(); play('stamp'); } else { play('fight'); end(); }
    };
    const key = (e) => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); press(); } };
    const redo = () => { fit(); if (still) draw(T.talk + 4000, 0); };
    addEventListener('resize', redo);
    el.addEventListener('click', press); addEventListener('keydown', key);

    function frame(now) {
      if (over) return;
      const t = still ? T.talk + 4000 : Math.max(0, now - start), dt = Math.min(50, t - prev); prev = t;
      while (!still && cues.length && cues[0].at <= t) cues.shift().run();
      if (!cues.length && Math.floor((t - T.talk) / BREATH) > breaths) { breaths = Math.floor((t - T.talk) / BREATH); VOICES[who.sound].idle(play); }
      draw(t, dt);
      if (!still) requestAnimationFrame(frame);
    }
    function draw(t, dt) {
      const roaring = (t >= T.roar1 && t < T.calm1) || (t >= T.roar2 && t < T.calm2), big = t >= T.roar2 && t < T.calm2;
      let kick = 0;
      for (const at of T.jolt) if (t >= at) kick = Math.max(kick, 7 * (1 - (t - at) / 260));
      if (t >= T.go && t < T.gone) kick = Math.max(kick, 2.5);
      if (t >= T.land) kick = Math.max(kick, 9 * (1 - (t - T.land) / 300));
      if (roaring) kick = Math.max(kick, big ? 6 * (1 - (t - T.roar2) / 1500) : 3);
      const beat = Math.floor(t / 33), sx = kick ? Math.round((beat % 2 ? 1 : -1) * kick * 0.6) : 0, sy = kick ? Math.round((beat % 4 < 2 ? 1 : -1) * kick) : 0;

      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingEnabled = false;
      c.fillStyle = '#0c0618'; c.fillRect(0, 0, w, h);
      c.drawImage(back.cv, 0, 0, back.cv.width * back.q, back.cv.height * back.q);
      if (back.night && t >= T.roar2) { c.globalAlpha = clamp((t - T.roar2) / 600); c.drawImage(back.night, 0, 0, back.night.width * back.q, back.night.height * back.q); c.globalAlpha = 1; }

      // The gym. The camera moves closer while everything slides away.
      c.save(); c.translate(sx, sy);
      const zoom = m.far + (m.near - m.far) * inout((t - T.go + 100) / (T.gone - T.go)), hz = m.ground - (FLOOR.feet - FLOOR.back) * m.near;
      const X = (x) => w / 2 + (x - 1000) * zoom, Y = (y) => hz + (y - FLOOR.back) * zoom;
      if (who.cloud && t >= T.roar2) cloud(t - T.roar2, hz);
      if (who.graves && t >= T.roar2) moonlight(t, hz);
      world('behind', t, hz);
      const put = (n, dx, a = 1) => { const i = pic[n], [x, y] = ROOM[n]; if (a <= 0) return; c.globalAlpha = a; c.drawImage(i, X(x + dx), Y(y), i.width * zoom, i.height * zoom); c.globalAlpha = 1; };
      c.imageSmoothingEnabled = true;
      if (X(0) > -20) for (const [sx0, x] of [[0, -20], [1990, X(2000) - 1]]) c.drawImage(pic.floor, sx0, 0, 8, 1000, x, Y(0), X(0) + 21, 1000 * zoom);
      c.drawImage(pic.floor, X(0), Y(0), 2000 * zoom, 1000 * zoom);
      if (t < T.gone + 300) {
        const p = (t - T.go) / (T.gone - T.go), move = p <= 0 ? 0 : 720 * p ** 1.6;
        for (const [side, dir] of [['l', -1], ['r', 1]]) {
          const d = dir * move, hop = p <= 0 && kick ? -Math.abs(sy) * 2 : 0;
          c.save(); c.translate(0, hop * zoom);
          if (p <= 0) put(`room0${side}`, 0);
          else {
            const a2 = clamp((move - 90) / 90), a3 = clamp((move - 290) / 90);
            if (a2 < 1) put(`room1${side}`, d);
            if (a3 < 1) put(`room2${side}`, d - ROOM[`room2${side}`][2], a2);
            put(`room3${side}`, d - ROOM[`room3${side}`][2], a3);
          }
          c.restore();
        }
      }
      c.imageSmoothingEnabled = false;

      // The boss.
      if (t >= T.shade) {
        const near = clamp((t - T.shade) / (T.land - T.shade)), come = out(near), falls = who.hang || who.drop, part = Math.min(2, Math.floor(near * 3)), x0 = w / 2 + (falls ? 0 : who.blink ? [-0.27, 0.25, 0][part] * m.wide : who.dash ? dashAt(near) * w : (1 - come) * (w / 2 + 130 * m.px));
        const rest = Math.max(0, t - T.land); // hanging: the chains stop the fall, then he swings
        const fall = !falls ? 0 : -(1 - near * near) * m.ground * 1.05 + (!who.hang ? 0 : Math.exp(-rest / 300) * Math.sin(rest / 60) * 9 * m.px);
        const swing = who.hang ? (0.02 * Math.sin(t / 820) + 0.05 * Math.sin(rest / 260) * Math.exp(-rest / 700)) * (rest ? 1 : 0.3) : 0;
        let size = 1;
        if (t >= T.roar1 && t < T.roar1 + 260) size = 1 + 0.16 * Math.sin((t - T.roar1) / 260 * Math.PI);
        if (big) size = 1 + (who.grow || 0.12) * out((t - T.roar2) / 160) * (1 - inout((t - T.calm2 + 350) / 350));
        const s = m.px * size, hit = roaring && who.fists ? Math.floor((t - (big ? T.roar2 : T.roar1)) / BEAT) : -1; // which blow on the chest
        const shiver = hit >= 0 ? (hit % 2 ? 2.2 : -2.2) : roaring ? (beat % 2 ? 1 : -1) : 0;
        world('floor', t, hz);
        const [wide, high] = who.rubber ? rubber(t, near, roaring, big) : [1, 1];
        // Round black shadow on the floor, in the same big pixels.
        c.fillStyle = 'rgba(4,2,10,.62)';
        const turn = who.stand && roaring ? who.stand * Math.max(1 - clamp((t - (big ? T.roar2 : T.roar1)) / 170) ** 2, 1 - clamp(((big ? T.calm2 : T.calm1) - t) / 150) ** 2) : 0; // from his hands to his feet, and back
        const rose = who.rise && roaring ? who.rise * out((t - (big ? T.roar2 : T.roar1)) / 220) * (1 - inout((t - (big ? T.calm2 : T.calm1) + 220) / 220)) : 0, thin = who.blink && t < T.land ? Math.min(1, (near * 3 - part) / 0.3, part < 2 ? (1 - near * 3 + part) / 0.25 : 1) : 1;
        const rx = who.shadow * wide * (1 - rose / 60) * Math.max(0.1, thin) * (falls ? near : who.stand && roaring ? 0.55 + 0.45 * turn / who.stand : 1), ry = 12, under = x0 - swing * m.ground;
        for (let y = -ry; y <= ry; y++) { const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2)); c.fillRect(under - half * s, m.ground + (y - 2) * s, half * 2 * s, s + 0.4); }
        if (who.graves && t >= T.roar2) { fog(t, s, false); hands(t, s, false); }
        if (big) rays(t);
        if (thing) flying(t, near, big, s, false);
        c.save(); if (falls) { c.translate(x0, 0); c.rotate(swing); c.translate(-x0, fall); }
        if (who.flip && t < T.land) { const cy = m.ground - 100 * m.px; c.translate(x0, cy - Math.sin(near * Math.PI) * 70 * m.px); c.rotate((1 - near) * Math.PI * 2); c.translate(-x0, -cy); }
        if (rose) c.translate(0, -rose * m.px);
        if (thin < 1) { c.translate(x0, m.ground - 110 * m.px); c.scale(Math.max(0.02, thin), 1 + (1 - thin) * 0.5); c.translate(-x0, 110 * m.px - m.ground); }
        if (who.rubber) { c.translate(x0, m.ground); c.scale(wide, high); c.translate(-x0, -m.ground); }
        if (who.hover) c.translate(0, Math.sin((t - T.land) / 520) * who.hover * m.px);
        const lift = who.hang || who.hover || t < T.roar1 ? 0 : roaring ? (beat % 3 === 0 ? 1 : 0) : [0, 0, 1, 2, 3, 3, 2, 1][Math.floor(t / 190) % 8];
        const since = t - T.roar2, up = roaring && !(who.reps && big && since > who.reps && since % who.reps < who.reps * 0.3); // top or bottom of a repetition
        if (who.eclipse && t >= T.roar1 && !up) eclipse(t, s);
        const hop = who.hang || who.hover ? 0 : t >= T.land && t < T.land + 200 ? Math.sin((t - T.land) / 200 * Math.PI) * 5 * m.px : who.march && t < T.land ? Math.abs(Math.sin((t - T.shade) / (T.land - T.shade) * who.march * Math.PI)) * 7 * m.px : 0;
        const body = (set, a = 1, off = 0) => { c.globalAlpha = a; c.imageSmoothingEnabled = !!who.fine; c.drawImage(set[lift], x0 + (off - who.mid + shiver) * s, m.ground - (who.feet + 6 + turn) * s - hop, 256 * s, 262 * s); if (who.chains) chains(set[0], x0 + (off - who.mid + shiver) * s, m.ground - who.feet * s, s, fall); c.imageSmoothingEnabled = false; c.globalAlpha = 1; };
        if (t < T.flash) {
          if (who.dash) { if (near < 0.97) { for (let k = 3; k; k--) body(dark, 0.3 - k * 0.07, (dashAt(near - k * 0.03) - dashAt(near)) * w / s); trail(near, s); } }
          else if (come < 0.97 && !falls && !who.blink) { body(dark, 0.16, 46 * (1 - come) + 14); body(dark, 0.3, 24 * (1 - come) + 7); }
          body(dark); if (light && thin < 1) body(light, 1 - thin);
        } else if (t < T.roar1) { body(calm); body(white, 1 - clamp((t - T.flash) / (T.roar1 - T.flash))); }
        else { if (light) aura(t, s, shiver, roaring); body(up ? loud : calm); }
        if (who.fires && t >= T.flash) fires(t, s, roaring);
        if (who.vents && t >= T.roar1) vents(t, s, shiver, roaring);
        if (who.orb && roaring) orb((t - (big ? T.roar2 : T.roar1)) / (big ? T.calm2 - T.roar2 : T.calm1 - T.roar1), t, s, shiver);
        if (who.halo && roaring) halo(t - (big ? T.roar2 : T.roar1), s, shiver);
        if (who.eyes && t >= T.flash) eyes(t, s, shiver, lift, roaring);
        if (who.arcs && t >= T.flash) arcs(t, s, shiver, roaring);
        if (hit >= 0) fists((t - (big ? T.roar2 : T.roar1)) / BEAT, s, shiver);
        if (who.bursts && up) bursts(t, s, shiver);
        if (who.eclipse && t >= T.roar2) embers(t, s);
        if (who.glint && t >= T.talk) glint((t - T.talk) % BREATH, s, lift);
        if (who.skulls && t >= T.roar1) { spirits(t, s, roaring); if (!roaring) skulls(t, s); }
        c.restore();
        if (thing) flying(t, near, big, s, true);
        if (who.graves && t >= T.roar2) { hands(t, s, true); fog(t, s, true); }
        world('front', t, hz);
      }
      for (const d of dust) { d.t += dt; d.x += d.vx * dt * (1 - d.t / 700); d.y += d.vy * dt; }
      while (dust.length && dust[0].t > 600) dust.shift();
      for (const d of dust) { const z = d.s * m.px * (1 - d.t / 700), g = m.px; c.fillStyle = `rgba(176,166,160,${0.8 * (1 - d.t / 600)})`; c.fillRect(Math.round((w / 2 + d.x) / g) * g - z, Math.round((m.ground + d.y) / g) * g - z, z * 2, z * 2); }
      c.restore();

      if (who.slash && !still && t >= T.flash - 260 && t < T.flash + 60) slash((t - T.flash + 260) / 320);
      if (t >= T.roar2) title(t);
      if (t >= T.talk) talk(t - T.talk);
      if (!still && t >= T.flash - 60 && t < T.roar1) { c.fillStyle = `rgba(255,255,255,${0.9 * (1 - Math.abs(t - T.flash) / 200)})`; if (Math.abs(t - T.flash) < 200) c.fillRect(0, 0, w, h); }
      // Opening: black bars slide apart, one to the left, the next to the right.
      if (t < T.open) { const n = 12, bh = Math.ceil(h / n), k = inout(t / T.open); c.fillStyle = '#000'; for (let i = 0; i < n; i++) c.fillRect(i % 2 ? k * w : -k * w, i * bh, w, bh + 1); }
    }
    // The thing that obeys him: it floats, is lifted twice while he waits, and flies around him in the war cry. front: is it before him or behind him now?
    function flying(t, near, big, s, front) {
      const [, fx, fy, fw, fh] = who.flies, p = big ? (t - T.roar2) / (T.calm2 - T.roar2) : 0, far = big ? inout(p / 0.18) * (1 - inout((p - 0.78) / 0.22)) : 0, a = -0.7 + inout(p) * Math.PI * 4, depth = Math.sin(a) * far;
      if (front !== depth >= 0) return;
      const idle = (t - T.talk) % BREATH, rep = t >= T.talk && idle > PULL[0] && idle < PULL[1] ? Math.sin((idle - PULL[0]) / (PULL[1] - PULL[0]) * Math.PI * 2) ** 2 : 0, home = [fx + fw / 2, fy + fh / 2 + Math.sin(t / 520) * 3 - rep * 11];
      const x = home[0] + (who.mid + Math.cos(a) * 98 - home[0]) * far, y = home[1] + (112 + Math.sin(a) * 34 - home[1]) * far - (t < T.land ? (1 - out(near)) * 230 : 0), z = s * (1 + depth * 0.3);
      c.save(); c.translate(w / 2 + (x - who.mid) * s, m.ground + (y - who.feet) * s); c.rotate(Math.sin(t / 900) * 0.07 + (big ? inout(p) * Math.PI * 4 : 0)); c.imageSmoothingEnabled = true;
      c.drawImage(t < T.flash ? night : pic[thing], -fw / 2 * z, -fh / 2 * z, fw * z, fh * z); c.restore();
    }
    // Light that burns around his body.
    function aura(t, s, lean, hot) {
      const cx = w / 2 + lean * s, cy = m.ground - 105 * s;
      for (let k = hot ? 3 : 1; k; k--) { const z = 1 + (hot ? 0.022 : 0.012) * k + 0.01 * Math.sin(t / (hot ? 45 : 300) + k * 2); c.save(); c.translate(cx, cy); c.scale(z * (hot ? 1.01 : 1), z); c.translate(-cx, -cy); c.globalAlpha = hot ? 0.5 / k : 0.22 + 0.1 * Math.sin(t / 420); c.drawImage(light[0], cx - who.mid * s, m.ground - (who.feet + 6) * s, 256 * s, 262 * s); c.restore(); }
    }
    // A ball of energy that grows in his hand, with sparks that fall into it.
    function orb(p, t, s, lean) {
      const q = 1.5 * s, x = w / 2 + (who.orb[0] - who.mid + lean) * s, y = m.ground + (who.orb[1] - who.feet) * s, R = (4 + 13 * out(p * 1.4) + Math.sin(t / 40)) * Math.min(1, (1 - p) * 8) * s;
      if (R <= 0) return;
      const g = c.createRadialGradient(x, y, 0, x, y, R * 3); g.addColorStop(0, 'rgba(200,120,255,.75)'); g.addColorStop(1, 'rgba(120,40,255,0)'); c.fillStyle = g; c.fillRect(x - R * 3, y - R * 3, R * 6, R * 6);
      for (const [r, color] of [[R, '#b05cff'], [R * 0.8, '#3a0f78'], [R * 0.5, '#8a3cf0'], [R * 0.26, '#f4e6ff']]) { c.fillStyle = color; for (let d = -Math.floor(r / q); d <= r / q; d++) { const half = Math.round(Math.sqrt(Math.max(0, r * r - d * d * q * q)) / q) * q; c.fillRect(x - half, y + d * q, half * 2 + q, q + 0.4); } }
      for (let i = 0; i < 22; i++) { const go = 1 - (t / 420 + i * 0.618) % 1, a = i * 2.4 + go, r = R + go * 46 * s; c.fillStyle = i % 3 ? `rgba(205,140,255,${1 - go * 0.7})` : `rgba(150,240,255,${1 - go * 0.7})`; c.fillRect(Math.round((x + Math.cos(a) * r) / q) * q, Math.round((y + Math.sin(a) * r) / q) * q, q, q); }
    }
    // How wide and how high a rubber body is. What it gains on one side it loses on the other.
    function rubber(t, near, roaring, big) {
      const spring = (age, size, speed, calm) => (age < 0 ? 0 : size * Math.exp(-age / calm) * Math.cos(age / speed)), idle = (t - T.talk) % BREATH;
      let high = t < T.land ? -0.5 * Math.sin(Math.min(1, near * 1.15) * Math.PI) : -spring(t - T.land, 0.34, 62, 190); // pulled flat on his way in, squashed when he lands
      if (roaring) { const age = t - (big ? T.roar2 : T.roar1); high += -spring(age, 0.2, 48, 210) + (big ? 0.035 * Math.sin(age / 75) : 0); }
      if (t >= T.calm2 && t < T.calm2 + 900) high += spring(t - T.calm2, 0.14, 52, 180);
      if (t >= T.talk) high += idle < PULL[0] ? 0 : idle < PULL[1] ? 0.13 * inout((idle - PULL[0]) / (PULL[1] - PULL[0])) : spring(idle - PULL[1], 0.13, 50, 230); // a long stretch, then he snaps back
      return [1 / (1 + high) ** 0.8, 1 + high];
    }
    // The black sun of the war cry, at the same place as in the drawing, with a ring of fire that moves.
    function eclipse(t, s) {
      const [ex, ey, er] = who.eclipse, q = 1.5 * s, x = w / 2 + (ex - who.mid) * s, y = m.ground + (ey - who.feet) * s, R = er * s, wide = R * 2.5;
      const g = c.createRadialGradient(x, y, R * 0.8, x, y, wide); g.addColorStop(0, `rgba(255,50,40,${0.7 + 0.12 * Math.sin(t / 500)})`); g.addColorStop(1, 'rgba(160,0,20,0)'); c.fillStyle = g; c.fillRect(x - wide, y - wide, wide * 2, wide * 2);
      const disc = (r, color) => { c.fillStyle = color; for (let d = -Math.floor(r / q); d <= r / q; d++) { const half = Math.round(Math.sqrt(Math.max(0, r * r - d * d * q * q)) / q) * q; c.fillRect(x - half, y + d * q, half * 2, q + 0.4); } };
      for (let i = 0; i < 44; i++) { // flames
        const a = i / 44 * Math.PI * 2, len = 2 + (i * 7 % 5) + (i % 11 === 0 ? 5 : 0) + Math.sin(t / 170 + i * 2.1) * 1.6;
        for (let k = 0; k < len; k++) { c.fillStyle = k < 2 ? '#ff7a35' : '#d3222a'; const r = R + (2 + k) * q; c.fillRect(Math.round((x + Math.cos(a) * r) / q) * q, Math.round((y + Math.sin(a) * r) / q) * q, q, q); }
      }
      disc(R + 2.4 * q, '#ff8a3d'); disc(R + q, '#ffd08a'); disc(R, '#050106');
    }
    // Embers that fly up through the red night.
    function embers(t, s) {
      for (let k = 0; k < 26; k++) {
        const life = (t / (2600 + k % 5 * 500) + k * 0.618) % 1, q = (k % 4 ? 1.5 : 2.5) * s, x = w / 2 + (Math.sin(k * 2.4) * 125 + life * 26 + Math.sin(t / 420 + k) * 5) * s, y = m.ground + (8 - life * 250) * s, a = Math.sin(life * Math.PI);
        c.fillStyle = `rgba(255,${60 + k % 4 * 35},40,${a * 0.28})`; c.fillRect(x - q, y - q, q * 3, q * 3); c.fillStyle = `rgba(255,${110 + k % 4 * 35},70,${a})`; c.fillRect(x, y, q, q);
      }
    }
    // One part of the scenery. Everything fades in with the war cry.
    function world(part, now, hz) {
      if (!who.world || now < T.roar2) return;
      const t = now - T.roar2, q = back.q, show = clamp(t / 600);
      if (part === 'behind') { // drawn small, one point for each big pixel, 20 times a second, then enlarged: much less work for the phone
        const cw = Math.ceil(w / q), step = Math.floor(t / 50), far = back.far ||= canvas(cw, back.horizon);
        if (far.step !== step) {
          const g = far.getContext('2d'); far.step = step; g.clearRect(0, 0, cw, back.horizon); g.imageSmoothingEnabled = false;
          WORLDS[who.world].behind({ c: g, t: step * 50, now: T.roar2 + step * 50, show: 1, q: 1, w: cw, top: 0, horizon: back.horizon, mid: Math.round(w / q / 2), u: m.wide / 390, roof: Math.round((m.titleY + m.tall + 6) / q), L: back.world });
        }
        c.globalAlpha = show; c.drawImage(far, 0, hz - back.horizon * q, cw * q, back.horizon * q); c.globalAlpha = 1; return;
      }
      c.save(); c.globalAlpha = show; c.imageSmoothingEnabled = false;
      const front = m.ground + (FLOOR.front - FLOOR.feet) * m.near;
      if (part === 'floor') { const g = c.createLinearGradient(0, hz, 0, front), l = WORLDS[who.world].light; g.addColorStop(0, `rgba(${l},.34)`); g.addColorStop(1, `rgba(${l},.06)`); c.fillStyle = g; c.fillRect(-20, hz, w + 40, front - hz); }
      WORLDS[who.world][part]({ c, t, now, show, q, w, hz, top: hz - back.horizon * q, horizon: back.horizon, mid: Math.round(w / q / 2), u: m.wide / 390, roof: Math.round((m.titleY + m.tall + 6) / q), px: m.px, ground: m.ground, front, L: back.world });
      c.restore();
    }
    // The graveyard behind him: lightning, the moon that rises where the sun was, bats, and the stones in front.
    function moonlight(now, hz) {
      const t = now - T.roar2, q = back.q, top = hz - back.horizon * q, show = clamp(t / 600), r = back.moon.width / 2, mid = w / 2 / q;
      const since = now - T.talk, far = since > 0 ? since % BREATH - FAR : -1, strikes = [...STRIKES.map(([at, power], i) => [t - at, power, i]), [far, 0.45, 5 + Math.floor(since / BREATH) % 4]];
      for (const [age, power, seed] of strikes) if (age >= 0 && age < 300) bolt(mid + (seed % 2 ? 1 : -1) * (0.2 + chance(seed) * 0.22) * m.wide / q, top, seed, age > 70 && age < 120 ? 0.3 : 1 - age / 300, power);
      const rise = out(t / 1600), y = Math.round((back.horizon + r * 0.2) * (1 - rise) + back.top * rise), my = top + y * q, wide = r * q * 1.9;
      c.globalAlpha = show;
      const g = c.createRadialGradient(w / 2, my, r * q * 0.8, w / 2, my, wide); g.addColorStop(0, 'rgba(120,225,245,.5)'); g.addColorStop(1, 'rgba(60,160,220,0)'); c.fillStyle = g; c.fillRect(w / 2 - wide, my - wide, wide * 2, wide * 2);
      c.drawImage(back.moon, (Math.round(mid) - Math.floor(r)) * q, my - Math.floor(r) * q, back.moon.width * q, back.moon.height * q);
      for (let i = 0; i < 5; i++) { // thin clouds over the moon
        const len = (26 + i * 9) * m.wide / 390, x = ((t / (170 + i * 45) + i * 47) % (w / q + len * 2)) - len;
        c.fillStyle = 'rgba(13,39,68,.55)'; for (let j = 0; j < 3; j++) c.fillRect(Math.round(x + j * 5 - (j === 1 ? 8 : 0)) * q, top + (back.top + Math.round((i - 2.2) * r * 0.36) + j) * q, Math.round(len - j * 6) * q, q);
      }
      for (let i = 0; i < 16; i++) { // bats: a cloud of them leaves at the cry, a few stay around the moon
        const stay = i < 4, p = t / 2100 - chance(i) * 0.25, a = i * 2.4, z = stay || i % 3 ? 1 : 2; if (p < 0 || (!stay && p > 1)) continue;
        const go = stay ? out(p) : p, bx = stay ? Math.cos(t / (1500 + i * 260) + a) * r * (0.8 + i * 0.14) * go : Math.cos(a) * go * m.wide / q * 0.75, by = stay ? Math.sin(t / (1100 + i * 190) + a) * r * 0.5 * go - r * 0.35 : Math.sin(a) * go * 46 - go * 40;
        const b = back.bats[Math.floor(t / 90 + i) % 2]; c.drawImage(b, Math.round(mid + bx) * q, top + Math.round(back.top + by) * q, b.width * q * z, b.height * q * z);
      }
      c.drawImage(back.graves, 0, top, back.graves.width * q, back.graves.height * q);
      c.globalAlpha = 1;
      for (const [age, power] of strikes) if (age >= 0 && age < 240) { c.fillStyle = `rgba(190,240,255,${0.34 * power * (1 - age / 240)})`; c.fillRect(-20, -20, w + 40, hz + 20); }
    }
    // Lightning in the sky, in the same big pixels, with one branch.
    function bolt(x, top, seed, a, power) {
      const q = back.q; let turn = 0, fork = null;
      for (let y = 0; y < back.horizon - 4; y++) {
        if (y % 5 === 0) turn = (chance(seed * 31 + y) - 0.5) * 3;
        x += turn; if (y === Math.round(back.horizon * 0.45)) fork = x;
        if (fork !== null && y < back.horizon * 0.75) { fork += (seed % 2 ? 1 : -1) * (0.7 + chance(seed + y) * 0.8); c.fillStyle = `rgba(110,225,255,${a * power * 0.8})`; c.fillRect(Math.round(fork) * q, top + y * q, q, q); }
        c.fillStyle = `rgba(60,170,255,${a * power * 0.6})`; c.fillRect((Math.round(x) - 1) * q, top + y * q, q * 4, q); c.fillStyle = `rgba(235,253,255,${a * Math.min(1, power + 0.2)})`; c.fillRect(Math.round(x) * q, top + y * q, q * (power > 0.6 ? 2 : 1), q);
      }
    }
    // Fog that crawls over the floor, behind him and in front of him.
    function fog(t, s, front) {
      const show = clamp((t - T.roar2) / 1200), g = 2 * s, span = w + 160 * s;
      for (let i = 0; i < 9; i++) {
        const len = (46 + chance(i + (front ? 20 : 0)) * 50) * s, x = ((t * (0.008 + chance(i + 3) * 0.012) * (i % 2 ? 1 : -1) * s + chance(i + 7) * span) % span + span) % span - 80 * s, y = m.ground + (front ? 12 + (i * 11) % 36 : -62 + (i * 7) % 40) * s;
        c.fillStyle = `rgba(150,225,240,${(front ? 0.1 : 0.13) * show})`;
        for (let j = -2; j <= 2; j++) { const half = len * (1 - Math.abs(j) * 0.24) / 2; c.fillRect(Math.round((x - half) / g) * g, Math.round((y + j * 2 * s) / g) * g, half * 2, g); }
      }
    }
    // Hands of bone that come out of the floor, open, and close on nothing.
    function hands(t, s, front) {
      GRABS.forEach(([hx, hy, size, flip], i) => {
        if (front !== hy > 0) return;
        const p = clamp((t - T.roar2 - 250 - i * 110) / 420); if (!p) return;
        const z = 1.35 * s * size, pace = t / (1500 + i * 170) + i * 0.37, shut = pace % 1 > 0.62, img = back.hands[shut ? 1 : 0], up = Math.round(img.height * (0.86 + 0.08 * Math.sin(t / 700 + i * 2)) * out(p));
        const x = w / 2 + hx * s + Math.round(Math.sin(t / 560 + i * 1.7)) * z, y = m.ground + hy * s, r = 15 * z;
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(70,210,255,.5)'); g.addColorStop(1, 'rgba(30,130,255,0)');
        c.save(); c.translate(x, y); c.scale(1, 0.35); c.translate(-x, -y); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); // light in the crack
        c.fillStyle = '#050b14'; c.fillRect(x - 6 * z, y - z, 12 * z, 2 * z); c.fillRect(x - 4 * z, y - 2 * z, 8 * z, 4 * z);
        c.save(); c.translate(x, 0); if (flip) c.scale(-1, 1); c.drawImage(img, 0, 0, img.width, up, -img.width / 2 * z, y - up * z, img.width * z, up * z); c.restore();
      });
    }
    // One cut of the sword, from the top right to the bottom left. p goes from 0 to 1.
    function slash(p) {
      const q = 3, n = Math.ceil(h / q), head = out(p * 1.6), tail = clamp((p - 0.45) / 0.55);
      for (let i = Math.floor(tail * n); i < head * n; i++) {
        const k = i / n, half = Math.sin(k * Math.PI) * 13 * (1 - tail) + 1, x = w * (1.08 - k * 1.16) + Math.sin(k * Math.PI) * 34;
        c.fillStyle = '#ff2a30'; c.fillRect(Math.round((x - half - 5) / q) * q, i * q, Math.round((half * 2 + 10) / q) * q, q); c.fillStyle = '#ffffff'; c.fillRect(Math.round((x - half) / q) * q, i * q, Math.max(q, Math.round(half * 2 / q) * q), q);
      }
    }
    // A mushroom cloud on the horizon, in the same big pixels as the sky. Drawn again 11 times a second only.
    function cloud(t, hz) {
      const q = back.q, cw = Math.ceil(w / q), ch = Math.ceil(hz / q), step = Math.floor(t / 90);
      if (!smoke || smoke.width !== cw || smoke.height !== ch || smoke.step !== step) {
        smoke = smoke && smoke.width === cw && smoke.height === ch ? smoke : canvas(cw, ch); smoke.step = step;
        const g = smoke.getContext('2d'), u = m.wide / 390 / q, p = out(t / 1300), cx = cw / 2, top = ch - (30 + 190 * p) * u, size = (0.3 + 0.7 * p) * u, list = [];
        g.clearRect(0, 0, cw, ch);
        const roll = (i) => Math.sin(step / 5 + i * 1.9) * 2.5;
        for (let j = 0; j < 8; j++) list.push([cx + (j - 3.5) * 40 * size, ch - 2 * u, (17 + (j * 5 % 4) * 4 + roll(j)) * size]);                                 // dust on the ground
        for (let j = 0; j < 10; j++) { const k = j / 9; list.push([cx + Math.sin(j * 2 + step / 6) * 5 * size, ch + (top - ch) * k, (25 + 16 * (k - 0.45) ** 2 * 4 + roll(j)) * size]); } // stem
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; list.push([cx + Math.cos(a) * 92 * size, top + (30 + Math.sin(a) * 10) * size, (19 + roll(i)) * size]); } // skirt
        for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + step / 90; list.push([cx + Math.cos(a) * 128 * size, top + Math.sin(a) * 32 * size, (31 + (i * 7 % 5) * 3 + roll(i)) * size]); } // hat
        for (let i = 0; i < 5; i++) list.push([cx + (i - 2) * 44 * size, top - 12 * size, (47 - Math.abs(i - 2) * 4 + roll(i)) * size]);
        const disc = (x, y, r) => { for (let d = -Math.floor(r); d <= r; d++) { const half = Math.sqrt(r * r - d * d); g.fillRect(Math.round(x - half), Math.round(y + d), Math.round(half * 2), 1); } };
        for (const [color, share, plus, up] of [['#2a0d2e', 1, 1.5, 0], ['#8f2440', 1, 0, 0], ['#dc4f30', 0.8, 0, 0.16], ['#ffa23c', 0.52, 0, 0.34], ['#ffe68a', 0.22, 0, 0.5]]) { g.fillStyle = color; for (const [x, y, r] of list) disc(x - r * up * 0.4, y - r * up, r * share + plus); }
      }
      c.drawImage(smoke, 0, hz - ch * q, cw * q, ch * q);
      const light = Math.max(0, 1 - t / 900); if (light) { c.fillStyle = `rgba(255,214,120,${light * 0.5})`; c.fillRect(-20, -20, w + 40, hz + 20); }
    }
    // Gunfire: a star of big pixels that changes all the time.
    function bursts(t, s, lean) {
      c.save(); c.globalCompositeOperation = 'lighter';
      who.bursts.forEach(([bx, by], i) => {
        const beat = Math.floor(t / 75) + i, x = w / 2 + (bx - who.mid + lean) * s, y = m.ground + (by - who.feet) * s, q = 2 * s, r = (beat % 2 ? 34 : 22) * s;
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,220,120,.75)'); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + beat * 0.7, len = 4 + (k * 7 + beat * 5) % 11; c.fillStyle = k % 2 ? 'rgba(255,240,170,.9)' : 'rgba(255,150,50,.8)'; for (let j = 3; j < len; j++) c.fillRect(Math.round((x + Math.cos(a) * j * 3 * s) / q) * q, Math.round((y + Math.sin(a) * j * 3 * s) / q) * q, q, q); }
      });
      c.restore();
    }
    // A star that runs over the glasses, at each breath.
    function glint(t, s, lift) {
      const p = t / 520; if (p >= 1) return;
      const [[ax, ay], [bx, by]] = who.glint, q = s * 1.5, x = w / 2 + (ax + (bx - ax) * p - who.mid) * s, y = m.ground + (ay + (by - ay) * p - who.feet - lift) * s, len = Math.round(Math.sin(p * Math.PI) * 7);
      c.fillStyle = '#ffffff'; for (let i = -len; i <= len; i++) { c.fillRect(x + i * q, y, q, q); c.fillRect(x, y + i * q, q, q); }
      if (len > 3) c.fillRect(x - q, y - q, q * 3, q * 3);
    }
    // The chains go on above the picture, link after link, until they leave the screen.
    function chains(img, x, y, s, fall) {
      const k = img.width / 256;
      for (const [l, r, link] of who.chains) for (let end = y; end + fall > -20; end -= link * s) c.drawImage(img, l * k, 6 * k, (r - l) * k, link * k, x + l * s, end - link * s, (r - l) * s, link * s + 0.5);
    }
    // Blue flames that rise around him, each with a small tail.
    function spirits(t, s, hot) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < (hot ? 36 : 13); k++) {
        const life = (t / (hot ? 900 : 2800) + k * 0.618) % 1, q = (k % 3 ? 2 : 3) * s, up = life * (hot ? 210 : 140);
        for (let j = 0; j < 4; j++) {
          const x = w / 2 + (Math.sin(k * 2.4) * (hot ? 104 : 78) + Math.sin(t / 380 + k - j * 0.35) * 7 * life) * s, y = m.ground - (who.feet - 238 + up + (k % 5) * 9 - j * 3) * s;
          c.fillStyle = `rgba(${40 + k % 3 * 40},${200 - j * 25},255,${Math.sin(life * Math.PI) * (hot ? 0.75 : 0.5) * (1 - j / 4)})`; c.fillRect(Math.round(x / q) * q, Math.round(y / q) * q, q, q);
        }
      }
      c.restore();
    }
    // The skulls on his belt wake up one after the other.
    function skulls(t, s) {
      const n = who.skulls.length, at = t / 1300 % n;
      const i = Math.floor(at), a = Math.sin((at - i) * Math.PI);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const [ex, ey] of who.skulls[i]) {
        const x = w / 2 + (ex - who.mid) * s, y = m.ground + (ey - who.feet) * s, r = 8 * s, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(170,250,255,${a})`); g.addColorStop(0.3, `rgba(40,190,255,${a * 0.8})`); g.addColorStop(1, 'rgba(20,120,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      c.restore();
    }
    // Light and sparks over the places that burn. Stronger during the war cry.
    function fires(t, s, hot) {
      c.save(); c.globalCompositeOperation = 'lighter';
      who.fires.forEach(([fx, fy], i) => {
        const x = w / 2 + (fx - who.mid) * s, y = m.ground + (fy - who.feet) * s, r = (hot ? 62 : 40) * s, beat = 0.75 + 0.25 * Math.sin(t / 130 + i * 2) * Math.sin(t / 57 + i);
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,150,50,${(hot ? 0.5 : 0.26) * beat})`); g.addColorStop(1, 'rgba(255,90,20,0)');
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        for (let k = 0; k < (hot ? 22 : 11); k++) { // sparks that rise, swing and fade
          const life = (t / (hot ? 700 : 1500) + k * 0.381 + i * 0.2) % 1, a = k * 2.4, q = (k % 3 ? 1.5 : 2.5) * s;
          const sx = x + (Math.sin(a) * 30 + Math.sin(t / 300 + k) * 5 * life) * s, sy = y - (life * (hot ? 130 : 75) + Math.cos(a) * 6) * s;
          c.fillStyle = `rgba(255,${190 - life * 110 | 0},${90 - life * 70 | 0},${(1 - life) * 0.95})`; c.fillRect(Math.round(sx / q) * q, Math.round(sy / q) * q, q, q);
        }
      });
      c.restore();
    }
    // Smoke under pressure: orange where it leaves the machine, then dark.
    function vents(t, s, lean, hot) {
      who.vents.slice(0, hot ? 9 : 2).forEach(([vx, vy, dx, dy], i) => {
        for (let k = 0; k < (hot ? 12 : 7); k++) {
          const life = (t / (hot ? 480 : 1900) + k * 0.381 + i * 0.27) % 1, far = life * (hot ? 46 : 26), q = (1.5 + life * (hot ? 5 : 3.5)) * s, g = 1.5 * s, wave = Math.sin(k * 2.4 + t / 260) * life * 7;
          const x = w / 2 + (vx - who.mid + lean + dx * far - dy * wave) * s, y = m.ground + (vy - who.feet + dy * far + dx * wave - life * life * 12) * s;
          c.fillStyle = life < 0.22 ? `rgba(255,${190 - life * 400 | 0},80,${hot ? 0.95 : 0.6})` : `rgba(${72 - life * 20 | 0},62,66,${(1 - life) * (hot ? 0.8 : 0.5)})`;
          c.fillRect(Math.round(x / g) * g - q / 2, Math.round(y / g) * g - q / 2, q, q);
        }
      });
    }
    // The ring of light around the bar: sparks that run along it, and waves that leave it.
    function halo(t, s, lean) {
      const [hx, hy, rx, ry] = who.halo, x0 = w / 2 + (hx - who.mid + lean) * s, y0 = m.ground + (hy - who.feet) * s, q = 2 * s;
      const dot = (a, k, z) => c.fillRect(Math.round((x0 + Math.cos(a) * rx * k * s) / q) * q, Math.round((y0 + Math.sin(a) * ry * k * s) / q) * q, q * z, q * z);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const p = t / 520 - i * 0.8; if (p < 0 || p > 1) continue; c.fillStyle = `rgba(255,190,80,${0.75 * (1 - p)})`; for (let j = 0; j < 110; j++) dot(j / 110 * Math.PI * 2, 1 + out(p) * 1.5, p < 0.4 ? 1.5 : 1); }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { c.fillStyle = `rgba(255,240,170,${0.9 - j * 0.12})`; dot(t / 110 + i * Math.PI * 0.4 - j * 0.06, 1 + Math.sin(t / 30 + i * 2 + j) * 0.04, j < 2 ? 1.5 : 1); }
      c.restore();
    }
    // Electricity from one point to another, in big pixels: a broken line that is never twice the same.
    function spark(x0, y0, x1, y1, seed, q, wild, a) {
      const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / q)), len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len, line = [];
      for (let k = 0; k <= n; k++) { const p = k / n, j = k / 5, i = Math.floor(j), off = ((chance(seed + i) - 0.5) * (1 - j + i) + (chance(seed + i + 1) - 0.5) * (j - i)) * 2 * wild * Math.min(1, Math.sin(p * Math.PI) * 2); line.push([x0 + (x1 - x0) * p + nx * off, y0 + (y1 - y0) * p + ny * off]); }
      c.fillStyle = `rgba(255,214,40,${a * 0.4})`; for (const [x, y] of line) c.fillRect(Math.round(x / q - 1) * q, Math.round(y / q - 1) * q, q * 3, q * 3);
      c.fillStyle = `rgba(255,253,214,${a})`; for (const [x, y] of line) c.fillRect(Math.round(x / q) * q, Math.round(y / q) * q, q, q);
    }
    // Electricity around the body. Only now and then when it waits.
    function arcs(t, s, lean, hot) {
      const step = Math.floor(t / 70), slow = Math.floor(t / 350);
      c.save(); c.globalCompositeOperation = 'lighter';
      who.arcs[hot ? 1 : 0].forEach(([ax, ay, bx, by], i) => {
        if (chance(i * 13 + (hot ? step : slow) * 7) > (hot ? 0.7 : 0.3)) return;
        const X = (x) => w / 2 + (x - who.mid + lean) * s, Y = (y) => m.ground + (y - who.feet) * s;
        spark(X(ax), Y(ay), X(bx), Y(by), i * 31 + step * 17, 1.5 * s, (hot ? 11 : 8) * s, hot ? 0.95 : 0.8);
      });
      c.restore();
    }
    // The lightning that the dash leaves behind.
    function trail(near, s) {
      const y = m.ground - (who.feet - 118) * s, from = DASH.filter(([at]) => at <= near).slice(-3);
      c.save(); c.globalCompositeOperation = 'lighter';
      from.forEach(([at, x], i) => { const [end, to] = DASH.find(([a]) => a > at) || [1, 0]; if (Math.abs(to - x) < 0.1) return; const a = Math.max(0, 1 - (near - at) / 0.26); for (let k = 0; k < 2; k++) spark(w / 2 + x * w, y + (k * 26 - 13) * s, w / 2 + (near >= end ? to : dashAt(near)) * w, y + (k * 12 - 6) * s, i * 40 + k * 90 + Math.floor(near * 16), 2 * s, 16 * s, a); });
      c.restore();
    }
    // Eyes that glow, slowly when he waits.
    function eyes(t, s, lean, lift, hot) {
      c.save(); c.globalCompositeOperation = 'lighter';
      const [core, edge] = who.glow || ['255,140,40', '255,60,0'];
      for (const [ex, ey, size = hot ? 11 : 10] of who.eyes[hot ? 1 : 0]) {
        const x = w / 2 + (ex - who.mid + lean) * s, y = m.ground + (ey - who.feet - lift) * s, r = size * s, a = hot ? 0.6 : 0.35 + 0.3 * Math.sin(t / 420);
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${core},${a})`); g.addColorStop(1, `rgba(${edge},0)`);
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      c.restore();
    }
    // Each blow on the chest: a burst of big pixels and a ring that grows. The last three blows stay visible.
    function fists(n, s, lean) {
      for (let b = Math.max(0, Math.floor(n) - 2); b <= n; b++) {
        const [fx, fy] = who.fists[b % who.fists.length], p = (n - b) / 3, q = 2 * s, x = w / 2 + (fx - who.mid + lean) * s, y = m.ground + (fy - who.feet) * s;
        const dot = (a, r, z) => c.fillRect(Math.round((x + Math.cos(a) * r) / q) * q, Math.round((y + Math.sin(a) * r * 0.9) / q) * q, q * z, q * z);
        c.fillStyle = `rgba(${who.hits?.[0] || '255,236,150'},${0.95 * (1 - p)})`;
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + b, len = 3 + (i % 3) * 2; for (let k = 0; k < len; k++) dot(a, (16 + p * 62) * s + k * q, k < 2 && p < 0.4 ? 2 : 1); }
        c.fillStyle = `rgba(${who.hits?.[1] || '255,176,60'},${0.7 * (1 - p)})`;
        for (let i = 0; i < 56; i++) dot(i / 56 * Math.PI * 2, (12 + p * 95) * s, 1);
      }
    }
    // Lines of sound around the head, during the big roar.
    function rays(t) {
      const p = (t - T.roar2) / (T.calm2 - T.roar2), [mx, my] = who.mouth || [who.mid - 35, who.top + 42], cx = w / 2 + (mx - who.mid) * m.px, cy = m.ground - (who.feet - my) * m.px, g = m.px * 2;
      c.fillStyle = `rgba(${who.ray || '255,244,214'},${0.85 * (1 - p)})`;
      for (let i = 0; i < 24; i++) {
        const a = Math.PI * 0.92 + i / 23 * Math.PI * 1.16 + (i % 3) * 0.03, go = ((t / 420 + i * 0.37) % 1), r0 = 70 * m.px + go * h * 0.5, len = 10 + (i % 4) * 5;
        for (let k = 0; k < len; k++) { const r = r0 + k * g; c.fillRect(Math.round((cx + Math.cos(a) * r) / g) * g, Math.round((cy + Math.sin(a) * r) / g) * g, g, g); }
      }
    }
    // The name falls letter by letter.
    function title(t) {
      const n = who.name.length, gap = LETTER.gap(who.name), place = []; // one entry per letter of the name, spaces between two lines included
      for (const r of m.rows) { if (place.length) place.push(null); [...r.text].forEach((_, i) => place.push([Math.round((w - (r.text.length * 6 - 1) * r.cell) / 2) + i * 6 * r.cell, m.titleY + r.y, r.cell])); }
      const y = m.titleY, paint = (r) => who.paint[r];
      const shine = Math.floor(((t - T.roar2) % 3200) / 70) - 8;
      [...who.name].forEach((ch, i) => {
        const p = clamp((t - T.roar2 - i * gap) / LETTER.fall); if (!p || !place[i] || i >= n) return;
        const [lx, y1, s] = place[i];
        const drop = p < 1 ? -(1 - p) * (1 - p) * 160 : 0, bump = p >= 1 ? -Math.max(0, 1 - (t - T.roar2 - i * gap - LETTER.fall) / 120) * s : 0, ly = y1 + drop + bump;
        for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2], [1, 2], [-1, 2]]) letter(c, ch, lx + dx * s * 0.6, ly + dy * s * 0.6, s, (c.fillStyle = '#1a0630'));
        letter(c, ch, lx, ly, s, i === shine ? () => '#ffffff' : paint);
      });
      if (t > T.roar2 + 700) { const tag = 'BOSS FIGHT', z = 2; const tx = Math.round((w - (tag.length * 6 - 1) * z) / 2); c.fillStyle = '#1a0630'; c.fillRect(tx - 8, y - 32, (tag.length * 6 - 1) * z + 16, 24); write(c, tag, tx, y - 27, z, '#2fe0ff'); }
    }
    // The text box, typed letter by letter.
    function talk(t) {
      const bw = Math.min(w - 24, 420), bh = 108, x = Math.round((w - bw) / 2), y = Math.round(Math.min(h - bh - 34, m.ground + (FLOOR.front - FLOOR.feet) * m.near + 44));
      const box = (i, color) => { c.fillStyle = color; c.fillRect(x + i + 4, y + i, bw - 2 * i - 8, bh - 2 * i); c.fillRect(x + i, y + i + 4, bw - 2 * i, bh - 2 * i - 8); };
      box(0, '#1a0630'); box(3, '#ff3d8b'); box(6, '#1a0630'); box(8, '#fdf6ff');
      const lines = [who.line, opt.goal || ''], z = Math.min(2, Math.floor((bw - 36) / (Math.max(...lines.map((l) => l.length)) * 6) * dpr) / dpr);
      let left = Math.floor(t / TYPE);
      lines.forEach((l, i) => { const part = l.slice(0, Math.max(0, left)); left -= l.length; write(c, part, x + 20, y + 22 + i * 28, z, i ? '#d42a86' : '#1a0630'); });
      if (left > 4 && (still || Math.floor(t / 450) % 2 === 0)) { const s = 'TAP TO FIGHT'; write(c, s, x + bw - 20 - (s.length * 6 - 1) * 1.5, y + bh - 28, 1.5, '#5b1c6b'); }
    }
    requestAnimationFrame(frame);
  });
}
