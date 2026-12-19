// The entrance of a boss, like a classic monster battle: the gym slides away, a shadow comes in, then the boss roars.
// Pictures live in img/boss (made from the drawings in art/source by art/build.py).
import { sound as audio } from './cutscene.js';
import { stage } from './sfx.js';

// One entry per boss. Places are counted on a 256 x 256 grid, whatever the size of the picture.
// img: calm pose, and `-roar` for the war cry. feet: ground line. mid: centre. top: highest point, the title stays above it.
// shadow: half the width of the round shadow. fine: large drawing without a regular pixel grid, with its own `-shade` silhouette.
// fires: places that glow and throw sparks. fists: where the hands hit the chest in the war cry. eyes: places that glow, calm then war cry.
// mouth: where the lines of the roar start. paint: colours of the title, top to bottom. sound: see VOICES.
export const FIGHTERS = {
  squat: { name: 'SQUATZILLA', line: 'SQUATZILLA BLOCKS THE WAY!', img: 'squatzilla', feet: 214, mid: 125, top: 42, shadow: 86, sound: 'beast',
    paint: ['#fff6c2', '#ffe27a', '#ffc93d', '#ff9a4a', '#ff6b7d', '#ff3d8b', '#d42a86'] },
  deadlift: { name: 'RUST KING', line: 'RUST KING GRABS HIS CHAINS!', img: 'rustking', feet: 233, mid: 127, top: 4, shadow: 116, sound: 'king', fine: true, fires: [[42, 222], [212, 222]],
    paint: ['#fff4d0', '#ffe08c', '#ffc04f', '#ff9430', '#e8662a', '#c24a22', '#93341c'] },
  bench: { name: 'BENCH KONG', line: 'BENCH KONG BEATS HIS CHEST!', img: 'benchkong', feet: 234, mid: 130, top: 11, shadow: 112, sound: 'kong', fine: true, mouth: [121, 66],
    fists: [[101, 101], [142, 101]], eyes: [[[82, 64], [97, 63]], [[114, 39], [128, 39]]],
    paint: ['#fffbe0', '#ffe98a', '#ffcf3f', '#ffa02e', '#f2553a', '#cf2b2f', '#8f1626'] },
};
const BEAT = 130; // ms between two hits on the chest
// The sounds that change from one boss to the other.
const VOICES = {
  beast: {
    enter: (play, len) => play('menace', 0, len), land: (play) => play('stomp', 0, 1.1), flash: (play) => play('impact'),
    cry: (play, len, big) => { play('roar', 0, len, big ? 1.1 : 0.8); if (big) play('stomp', 0, 0.9); }, idle: (play) => play('breath'),
  },
  king: {
    enter: (play, len) => { play('menace', 0, len); play('chain', 0, 0.8, 1); }, land: (play) => { play('stomp', 0, 1.1); play('clang', 0.02, 1); play('chain', 0.08, 0.3, 0.8); },
    flash: (play) => { play('impact'); play('zap', 0.05, 0.3, 0.8); },
    cry: (play, len, big) => { play('roar', 0, len, big ? 1.1 : 0.85, 'king'); play('chain', 0, big ? 0.5 : 0.25, 0.8); if (big) { play('clang', 0, 1.1); play('stomp', 0, 0.9); play('zap', 0.12, 1.05, 1); } },
    idle: (play) => { play('breath'); play('chain', 0.5, 0.35, 0.35); play('zap', 1.2, 0.16, 0.3); },
  },
  kong: { // he walks on his fists, lands on both, and drums on his chest
    enter: (play, len) => { play('menace', 0, len); play('stomp', 0.2, 0.4); play('stomp', 0.5, 0.55); }, land: (play) => { play('stomp', 0, 1); play('stomp', 0.13, 0.5); },
    flash: (play) => { play('impact'); play('hoot', 0.02, 0.17, 0.9); },
    cry: (play, len, big) => { play('roar', 0, len, big ? 1.5 : 1.15, 'kong', BEAT / 1000); for (let i = 0; i < (big ? 10 : 4); i++) play('drum', i * BEAT / 1000, big ? 1.7 : 1.4, i % 2 ? 0.45 : -0.45); if (big) play('stomp', 0, 0.9); },
    idle: (play) => { play('breath'); play('hoot', 1.5, 0.16, 0.3); play('hoot', 1.75, 0.22, 0.4); },
  },
};

// When things happen, in ms.
const T = { open: 450, jolt: [900, 1250], go: 1500, gone: 2750, shade: 2350, land: 3150, flash: 3750, roar1: 3950, calm1: 4550, roar2: 4850, calm2: 6150, talk: 6250 };
const LETTER = { gap: 55, fall: 220 }, TYPE = 32, BREATH = 4560; // title, text box, time between two heavy breaths
const ROOM = { // where each cut-out sits in the drawing (2000 x 1000), and how far the room had already moved in it
  room0l: [6, 71, 0], room0r: [1229, 86, 0], room1l: [0, 53, 0], room1r: [1240, 69, 0],
  room2l: [0, 52, -161], room2r: [1270, 69, 164], room3l: [0, 90, -356], room3r: [1443, 70, 361],
};
const FLOOR = { back: 503, feet: 800, front: 983 };

// A 5 x 7 pixel alphabet, drawn for this app. Each row is 5 bits.
const FONT = Object.fromEntries(`A 0E11111F111111|B 1E11111E11111E|C 0E11101010110E|D 1E11111111111E|E 1F10101E10101F|F 1F10101E101010|G 0E11101711110F|H 1111111F111111|I 0E04040404040E|J 0702020202120C|K 11121418141211|L 1010101010101F|M 111B1515111111|N 11191513111111|O 0E11111111110E|P 1E11111E101010|Q 0E11111115120D|R 1E11111E141211|S 0F10100E01011E|T 1F040404040404|U 1111111111110E|V 11111111110A04|W 11111115151B11|X 11110A040A1111|Y 11110A04040404|Z 1F01020408101F|0 0E11131519110E|1 040C040404040E|2 0E11010204081F|3 1F02040201110E|4 02060A121F0202|5 1F101E0101110E|6 0608101E11110E|7 1F010204080808|8 0E11110E11110E|9 0E11110F01020C|! 04040404040004|? 0E110102040004|. 00000000000C0C|, 0000000C0C0408|' 0C040800000000|- 0000001F000000|+ 0004041F040400|: 000C0C000C0C00`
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
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Breathing: the same sprite with its upper rows moved by 0 to 3 pixels, while the feet never move.
function breaths(img, feet, lifts, color) {
  const n = img.width, k = n / 256, tall = Math.round(n + 6 * k);
  return lifts.map((lift) => {
    const cv = canvas(n, tall), c = cv.getContext('2d');
    for (let y = 0; y < tall; y++) {
      const row = y - 6 * k, src = Math.round(row + (k === 1 ? Math.round : Number)(lift * k * clamp((feet - 18 - row / k) / 110)));
      if (src >= 0 && src < n) c.drawImage(img, 0, src, n, 1, 0, y, n, 1);
    }
    if (color) { c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, n, tall); }
    return cv;
  });
}

// The sky, in big pixels: sunset bands, a striped sun and a skyline.
function sky(w, h, horizon, r) {
  const cv = canvas(w, h), c = cv.getContext('2d');
  const bands = ['#160b2e', '#23103f', '#3a1557', '#5b1c6b', '#86267a', '#b83384', '#e04a86', '#f56d7c', '#ff9470', '#ffb765'];
  const n = bands.length;
  for (let y = 0; y < horizon; y++) {
    const f = (y / horizon) ** 1.25 * n, b = Math.min(n - 1, f | 0), part = f - b;
    c.fillStyle = bands[b]; c.fillRect(0, y, w, 1);
    if (part > 0.6 && b < n - 1) { c.fillStyle = bands[b + 1]; for (let x = y % 2; x < w; x += part > 0.8 ? 2 : 4) c.fillRect(x, y, 1, 1); }
  }
  const cy = horizon - Math.round(r * 0.62), cx = w >> 1;
  for (let y = -r; y <= r; y++) {
    if (cy + y >= horizon) break;
    const k = (y + r) / (2 * r);
    if (k > 0.42 && (y + r) % 7 < (k - 0.35) * 7) continue;
    const half = Math.round(Math.sqrt(r * r - y * y));
    c.fillStyle = k < 0.3 ? '#fff0a8' : k < 0.5 ? '#ffd76a' : k < 0.68 ? '#ffae5c' : '#ff7d7a';
    c.fillRect(cx - half, cy + y, half * 2, 1);
  }
  let x = 0, i = 0; // skyline, always the same
  while (x < w) {
    const bw = 5 + (i * 7) % 9, side = Math.abs(x + bw / 2 - cx) / cx, bh = Math.round((6 + (i * 13) % 17) * (0.4 + side));
    c.fillStyle = '#2a1148'; c.fillRect(x, horizon - bh, bw, bh);
    c.fillStyle = '#ff8fb0'; for (let k = 2; k < bh - 1; k += 3) if ((i * 5 + k) % 4 < 2) c.fillRect(x + 1 + (i + k) % Math.max(1, bw - 2), horizon - bh + k, 1, 1);
    x += bw + (i % 3 === 0 ? 2 : 0); i++;
  }
  c.fillStyle = '#0c0618'; c.fillRect(0, horizon, w, h - horizon);
  const dot = (px, py, a) => { c.fillStyle = `rgba(255,61,139,${a})`; c.fillRect(Math.round(px), py, 1, 1); }; // neon ground
  for (let y = horizon; y < h; y++) { const k = (y - horizon) / (h - horizon); for (let j = -30; j <= 30; j++) dot(cx + j * (3 + k * r * 0.8), y, 0.15 + k * 0.4); }
  for (let j = 1; j < 14; j++) { const y = Math.round(horizon + (h - horizon) * (j / 13) ** 2); for (let px = 0; px < w; px++) dot(px, y, 0.15 + (j / 13) * 0.35); }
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
    [T.land, () => { voice.land(play); puff(14, 0.1); }],
    [T.flash - 480, () => play('riser', 0, 0.48)],
    [T.flash, () => voice.flash(play)],
    [T.roar1, () => voice.cry(play, 0.65, false)],
    [T.roar2, () => { voice.cry(play, (T.calm2 - T.roar2) / 1000 + 0.25, true); puff(22, 0.16); }],
    ...[...name].map((_, i) => [T.roar2 + LETTER.gap * i + LETTER.fall, () => { if (name[i] !== ' ') play('letter', 0, i / (name.length - 1)); }]),
    [T.roar2 + LETTER.gap * name.length + LETTER.fall + 40, () => play('stamp')],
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
  const shade = who.fine ? `${who.img}-shade` : who.img, names = [...new Set([who.img, `${who.img}-roar`, shade, 'floor', ...Object.keys(ROOM)])];
  let list;
  try { list = await Promise.all(names.map(load)); } catch (err) { el.remove(); throw err; }
  const pic = Object.fromEntries(names.map((n, i) => [n, list[i]]));
  const calm = breaths(pic[who.img], who.feet, [0, 1, 2, 3]), loud = breaths(pic[`${who.img}-roar`], who.feet, [0, 1]);
  const dark = breaths(pic[shade], who.feet, [0], '#0b0418'), white = breaths(pic[shade], who.feet, [0], '#ffffff');
  const cv = el.firstChild, c = cv.getContext('2d');
  let w, h, dpr, back, m; // m: measures that depend on the screen
  function fit() {
    dpr = Math.min(3, devicePixelRatio || 1); w = el.clientWidth; h = el.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const wide = Math.min(w, h * 0.62);                        // the stage keeps phone proportions on a wide screen
    const ground = Math.round(h * 0.6), near = wide / 1000;
    const cell = Math.max(2, Math.floor((wide - 24) / (who.name.length * 6 - 1)));
    // Size of one sprite pixel: a whole number of screen pixels, except for the fine drawings.
    const px = who.fine ? Math.min(wide * 1.02 / 256, (ground - 68 - 7 * cell) / (who.feet - who.top)) : // on a short screen: leave room for the title
       Math.max(1, Math.floor(wide * 0.95 / 196 * dpr)) / dpr;
    m = { wide, px, ground, near, far: Math.max(w / 1900, near * 0.62), cell, titleY: Math.max(58, ground - (who.feet - who.top) * px - 7 * cell - 34) };
    const q = 3, horizon = Math.round((ground - (FLOOR.feet - FLOOR.back) * near) / q);
    back = { q, cv: sky(Math.ceil(w / q), Math.ceil(h / q), horizon, Math.round(wide / q * 0.4)) };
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

      // The gym. The camera moves closer while everything slides away.
      c.save(); c.translate(sx, sy);
      const zoom = m.far + (m.near - m.far) * inout((t - T.go + 100) / (T.gone - T.go)), hz = m.ground - (FLOOR.feet - FLOOR.back) * m.near;
      const X = (x) => w / 2 + (x - 1000) * zoom, Y = (y) => hz + (y - FLOOR.back) * zoom;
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
        const come = out((t - T.shade) / (T.land - T.shade)), x0 = w / 2 + (1 - come) * (w / 2 + 130 * m.px);
        let size = 1;
        if (t >= T.roar1 && t < T.roar1 + 260) size = 1 + 0.16 * Math.sin((t - T.roar1) / 260 * Math.PI);
        if (big) size = 1 + 0.12 * out((t - T.roar2) / 160) * (1 - inout((t - T.calm2 + 350) / 350));
        const s = m.px * size, hit = roaring && who.fists ? Math.floor((t - (big ? T.roar2 : T.roar1)) / BEAT) : -1; // which blow on the chest
        const shiver = hit >= 0 ? (hit % 2 ? 2.2 : -2.2) : roaring ? (beat % 2 ? 1 : -1) : 0;
        // Round black shadow on the floor, in the same big pixels.
        c.fillStyle = 'rgba(4,2,10,.62)';
        const rx = who.shadow, ry = 12;
        for (let y = -ry; y <= ry; y++) { const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2)); c.fillRect(x0 - half * s, m.ground + (y - 2) * s, half * 2 * s, s + 0.4); }
        if (big) rays(t);
        const lift = t < T.roar1 ? 0 : roaring ? (beat % 3 === 0 ? 1 : 0) : [0, 0, 1, 2, 3, 3, 2, 1][Math.floor(t / 190) % 8];
        const hop = t >= T.land && t < T.land + 200 ? Math.sin((t - T.land) / 200 * Math.PI) * 5 * m.px : 0;
        const body = (set, a = 1, off = 0) => { c.globalAlpha = a; c.imageSmoothingEnabled = !!who.fine; c.drawImage(set[lift], x0 + (off - who.mid + shiver) * s, m.ground - (who.feet + 6) * s - hop, 256 * s, 262 * s); c.imageSmoothingEnabled = false; c.globalAlpha = 1; };
        if (t < T.flash) {
          if (come < 0.97) { body(dark, 0.16, 46 * (1 - come) + 14); body(dark, 0.3, 24 * (1 - come) + 7); }
          body(dark);
        } else if (t < T.roar1) { body(calm); body(white, 1 - clamp((t - T.flash) / (T.roar1 - T.flash))); }
        else body(roaring ? loud : calm);
        if (who.fires && t >= T.flash) fires(t, s, roaring);
        if (who.eyes && t >= T.flash) eyes(t, s, shiver, lift, roaring);
        if (hit >= 0) fists((t - (big ? T.roar2 : T.roar1)) / BEAT, s, shiver);
      }
      for (const d of dust) { d.t += dt; d.x += d.vx * dt * (1 - d.t / 700); d.y += d.vy * dt; }
      while (dust.length && dust[0].t > 600) dust.shift();
      for (const d of dust) { const z = d.s * m.px * (1 - d.t / 700), g = m.px; c.fillStyle = `rgba(176,166,160,${0.8 * (1 - d.t / 600)})`; c.fillRect(Math.round((w / 2 + d.x) / g) * g - z, Math.round((m.ground + d.y) / g) * g - z, z * 2, z * 2); }
      c.restore();

      if (t >= T.roar2) title(t);
      if (t >= T.talk) talk(t - T.talk);
      if (!still && t >= T.flash - 60 && t < T.roar1) { c.fillStyle = `rgba(255,255,255,${0.9 * (1 - Math.abs(t - T.flash) / 200)})`; if (Math.abs(t - T.flash) < 200) c.fillRect(0, 0, w, h); }
      // Opening: black bars slide apart, one to the left, the next to the right.
      if (t < T.open) { const n = 12, bh = Math.ceil(h / n), k = inout(t / T.open); c.fillStyle = '#000'; for (let i = 0; i < n; i++) c.fillRect(i % 2 ? k * w : -k * w, i * bh, w, bh + 1); }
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
    // Eyes that glow, slowly when he waits.
    function eyes(t, s, lean, lift, hot) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const [ex, ey] of who.eyes[hot ? 1 : 0]) {
        const x = w / 2 + (ex - who.mid + lean) * s, y = m.ground + (ey - who.feet - lift) * s, r = (hot ? 11 : 10) * s, a = hot ? 0.6 : 0.35 + 0.3 * Math.sin(t / 420);
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,140,40,${a})`); g.addColorStop(1, 'rgba(255,60,0,0)');
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      c.restore();
    }
    // Each blow on the chest: a burst of big pixels and a ring that grows. The last three blows stay visible.
    function fists(n, s, lean) {
      for (let b = Math.max(0, Math.floor(n) - 2); b <= n; b++) {
        const [fx, fy] = who.fists[b % 2], p = (n - b) / 3, q = 2 * s, x = w / 2 + (fx - who.mid + lean) * s, y = m.ground + (fy - who.feet) * s;
        const dot = (a, r, z) => c.fillRect(Math.round((x + Math.cos(a) * r) / q) * q, Math.round((y + Math.sin(a) * r * 0.9) / q) * q, q * z, q * z);
        c.fillStyle = `rgba(255,236,150,${0.95 * (1 - p)})`;
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + b, len = 3 + (i % 3) * 2; for (let k = 0; k < len; k++) dot(a, (16 + p * 62) * s + k * q, k < 2 && p < 0.4 ? 2 : 1); }
        c.fillStyle = `rgba(255,176,60,${0.7 * (1 - p)})`;
        for (let i = 0; i < 56; i++) dot(i / 56 * Math.PI * 2, (12 + p * 95) * s, 1);
      }
    }
    // Lines of sound around the head, during the big roar.
    function rays(t) {
      const p = (t - T.roar2) / (T.calm2 - T.roar2), [mx, my] = who.mouth || [who.mid - 35, who.top + 42], cx = w / 2 + (mx - who.mid) * m.px, cy = m.ground - (who.feet - my) * m.px, g = m.px * 2;
      c.fillStyle = `rgba(255,244,214,${0.85 * (1 - p)})`;
      for (let i = 0; i < 24; i++) {
        const a = Math.PI * 0.92 + i / 23 * Math.PI * 1.16 + (i % 3) * 0.03, go = ((t / 420 + i * 0.37) % 1), r0 = 70 * m.px + go * h * 0.5, len = 10 + (i % 4) * 5;
        for (let k = 0; k < len; k++) { const r = r0 + k * g; c.fillRect(Math.round((cx + Math.cos(a) * r) / g) * g, Math.round((cy + Math.sin(a) * r) / g) * g, g, g); }
      }
    }
    // The name falls letter by letter.
    function title(t) {
      const s = m.cell, n = who.name.length, x = Math.round((w - (n * 6 - 1) * s) / 2), y = m.titleY;
      const paint = (r) => who.paint[r];
      const shine = Math.floor(((t - T.roar2) % 3200) / 70) - 8;
      [...who.name].forEach((ch, i) => {
        const p = clamp((t - T.roar2 - i * LETTER.gap) / LETTER.fall); if (!p) return;
        const drop = p < 1 ? -(1 - p) * (1 - p) * 160 : 0, bump = p >= 1 ? -Math.max(0, 1 - (t - T.roar2 - i * LETTER.gap - LETTER.fall) / 120) * s : 0, lx = x + i * 6 * s, ly = y + drop + bump;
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
