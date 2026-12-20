// The sceneries that replace the sunset in the war cry of a boss: a burning city, a foundry, New York, a battlefield, a stadium, a street, a stage, the bottom of the sea, a feast of lanterns, a meadow, the inside of a mind.
// Each one has: bands (colours of the sky, top to bottom), grid (the neon ground), make (what never moves, drawn once for each screen size),
// light: the colour that falls on the floor, behind (over the sky, before the floor), floor (on the floor, under the boss) and front (over the boss).
// The sky is counted in big pixels from the top left, with v.mid in the middle and v.horizon at the bottom. The floor is counted in boss pixels, from his feet.

export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const chance = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }; // always the same number for the same n
// A small picture made of letters. ink: colour of each letter, edge: colour of the outline.
export function stamped(rows, ink, edge) {
  const cv = canvas(rows[0].length + 2, rows.length + 1), c = cv.getContext('2d'), all = (f) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ink[ch]) f(x + 1, y + 1, ink[ch]); }));
  if (edge) { c.fillStyle = edge; all((x, y) => c.fillRect(x - 1, y - 1, 3, 3)); }
  all((x, y, color) => { c.fillStyle = color; c.fillRect(x, y, 1, 1); });
  return cv;
}

const clamp = (x) => Math.min(1, Math.max(0, x)), out = (x) => 1 - (1 - clamp(x)) ** 3, inout = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
// Sky: a rectangle, a round blob, a picture. x and y in big pixels.
const dot = (v, x, y, w, h, color) => { v.c.fillStyle = color; v.c.fillRect(Math.round(x) * v.q, v.top + Math.round(y) * v.q, Math.max(1, Math.round(w)) * v.q, Math.max(1, Math.round(h)) * v.q); };
const blob = (v, x, y, r, color) => { const R = Math.max(1, Math.round(r)); for (let d = -R; d <= R; d++) { const half = Math.round(Math.sqrt(R * R - d * d)); dot(v, Math.round(x) - half, Math.round(y) + d, half * 2 + 1, 1, color); } };
const image = (v, img, x, y, z = 1) => v.c.drawImage(img, Math.round(x) * v.q, v.top + Math.round(y) * v.q, img.width * v.q * z, img.height * v.q * z);
const glow = (v, x, y, r, color, a) => { const X = x * v.q, Y = v.top + y * v.q, R = r * v.q, g = v.c.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(1, `rgba(${color},0)`); v.c.fillStyle = g; v.c.fillRect(X - R, Y - R, R * 2, R * 2); };
// Floor: the same, in boss pixels.
const tile = (v, x, y, w, h, color) => { const g = v.px * 1.5; v.c.fillStyle = color; v.c.fillRect(Math.round((v.w / 2 + x * v.px) / g) * g, Math.round((v.ground + y * v.px) / g) * g, Math.max(1, Math.round(w / 1.5)) * g, Math.max(1, Math.round(h / 1.5)) * g); };
// A picture the size of the sky. box counts from the bottom.
const layer = (L, color, draw) => { const cv = canvas(L.wide, L.horizon), c = cv.getContext('2d'); c.fillStyle = color; draw((x, y, w, h, other) => { if (other) c.fillStyle = other; c.fillRect(Math.round(x), Math.round(L.horizon - y - h), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); if (other) c.fillStyle = color; }, c); return cv; };

function flame(v, x, y, wide, tall, seed) {
  for (let k = 0; k < wide; k++) {
    const h = tall * (0.5 + 0.5 * Math.sin(v.t / 95 + k * 1.9 + seed) * Math.sin(v.t / 61 + k * 0.8 + seed * 2)) * Math.sin((k + 0.5) / wide * Math.PI) + 1;
    dot(v, x + k, y - h, 1, h, '#e2431e'); if (h > 2) dot(v, x + k, y - h * 0.68, 1, h * 0.68, '#ff9a2e'); if (h > 4) dot(v, x + k, y - h * 0.32, 1, h * 0.32, '#ffe48a');
  }
}
// Small lights or leaves that move over everything. way: -1 up, 1 down.
function drift(v, n, way, colors, { slow = 3200, size = 1, tail = 0 } = {}) {
  for (let k = 0; k < n; k++) {
    const life = (v.now / (slow + k % 5 * 600) + k * 0.618) % 1, x = Math.sin(k * 2.4) * 128 + Math.sin(v.now / 520 + k) * 9 + life * 22, y = way < 0 ? 40 - life * 270 : -235 + life * 280;
    v.c.globalAlpha = v.show * Math.min(1, Math.sin(life * Math.PI) * 1.6);
    for (let j = 0; j <= tail; j++) tile(v, x - j * 1.5, y - way * j * 3, (k % 4 ? 1.5 : 3) * size, (k % 4 ? 1.5 : 3) * size, colors[(k + j) % colors.length]);
  }
  v.c.globalAlpha = v.show;
}

// ---- Squatzilla: the city burns. Buildings fall, helicopters turn around him, the floor cracks under his weight. ----
const COPTER = [['..ooooooooo......', '......o..........', '...ooooooo.....o.', '..oowwooooooooooo', '...ooooooo.....o.', '....o...o........', '..oooooooo.......'], ['.....ooo.........', '......o..........', '...ooooooo.....o.', '..oowwooooooooooo', '...ooooooo.....o.', '....o...o........', '..oooooooo.......']];
const city = {
  bands: ['#0a0a1e', '#12102c', '#1d1438', '#2e1840', '#471d42', '#6b2540', '#983638', '#c9552f', '#f0832f', '#ffb84a'], grid: '255,150,60', light: '255,110,40',
  make(L) {
    const { u, mid } = L, towers = [];
    for (let i = -Math.ceil(mid / (13 * u)) - 1; i * 13 * u < L.wide - mid; i++) {
      const w = Math.round((10 + chance(i + 40) * 6) * u), side = Math.min(1, Math.abs(i * 13 * u) / (60 * u)), h = Math.round((24 + side * 30 + chance(i + 3) * 18) * u), cv = canvas(w, h), c = cv.getContext('2d');
      c.fillStyle = '#1a0d22'; for (let x = 0; x < w; x++) { const bite = Math.round((chance(i * 9 + (x >> 1)) * 7 + (i % 2 ? x : w - x) * 0.5) * u * (i % 3 ? 1 : 0.15)); c.fillRect(x, bite, 1, h); } // the top is broken
      for (let y = Math.round(11 * u); y < h - 2; y += 4) for (let x = 2; x < w - 2; x += 3) if (chance(i * 50 + x * 7 + y) > 0.45) { c.fillStyle = chance(x + y + i) > 0.75 ? '#ffe08a' : '#ff7a30'; c.fillRect(x, y, 1, 2); }
      towers.push({ cv, x: mid + Math.round((i * 13 + 1) * u), h, w, seed: i + 20, sink: i % 2 === 0 ? (10 + chance(i + 8) * 16) * u : 0, burn: i % 3 !== 1 });
    }
    const far = layer(L, '#5a2038', (box) => { for (let i = 0, x = 0; x < L.wide; i++) { const w = (6 + chance(i) * 7) * u, h = (34 + chance(i + 70) * 34) * u; box(x, 0, w, h); if (i % 3 === 0) box(x + w / 2, h, 1, 7 * u); x += w + 1; } });
    const cracks = Array.from({ length: 10 }, (_, i) => { let a = i / 10 * Math.PI * 2 + 0.2, x = Math.cos(a) * 34, y = Math.sin(a) * 9; const way = []; for (let k = 0; k < 14 + chance(i) * 13; k++) { a += (chance(i * 30 + k) - 0.5) * 1.1; a += Math.sin(i / 10 * Math.PI * 2 + 0.2 - a) * 0.3; x += Math.cos(a) * 4; y += Math.sin(a) * 1.9; way.push([x, y]); } return way; });
    return { towers, far, cracks, copters: COPTER.map((r) => stamped(r, { o: '#0d0714', w: '#ffd27a' })) };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v;
    glow(v, mid, hz, 95 * u, '255,150,50', 0.5 + 0.08 * Math.sin(t / 210));
    image(v, L.far, 0, 0);
    for (let j = 0; j < 4; j++) for (let k = 0; k < 8; k++) { // columns of smoke
      const life = (t / 5200 + k / 8 + j * 0.3) % 1, x = mid + [-52, 34, -20, 60][j] * u + Math.sin(life * 5 + j) * 5 * u + life * 16 * u;
      blob(v, x, hz - (26 + life * 100) * u, (3 + life * 10) * u, `rgba(22,12,30,${0.55 * (1 - life)})`);
    }
    for (let i = 0; i < 2; i++) { // helicopters and their light on the monster
      const dir = i ? -1 : 1, come = out(t / 1800), x = mid + dir * (-42 - (1 - come) * 70 + Math.sin(t / 1500 + i * 2) * 8) * u, y = Math.max(9 * u, v.roof - (50 - i * 10) * u) + Math.sin(t / 900 + i) * 3 * u, img = L.copters[Math.floor(t / 60) % 2];
      const ex = mid + dir * -8 * u, ey = hz - 22 * u, n = Math.round(ey - y); for (let k = 5; k < n; k++) { const p = k / n, half = (1 + p * 9) * u; dot(v, x + (ex - x) * p - half, y + k, half * 2, 1, `rgba(255,244,190,${0.17 * (1 - p * 0.75)})`); }
      v.c.save(); v.c.translate(Math.round(x) * v.q, 0); v.c.scale(-dir, 1); v.c.drawImage(img, -8 * v.q, v.top + Math.round(y - 3) * v.q, img.width * v.q, img.height * v.q); v.c.restore();
      if (Math.floor(t / 350 + i) % 2) dot(v, x, y + 4, 1, 1, '#ff3040');
    }
    for (const b of L.towers) { // some of them sink into the ground
      const p = inout((t - 100 - chance(b.seed) * 700) / 1100), shake = p > 0 && p < 1 ? (Math.floor(t / 40) % 2 ? 1 : -1) : 0, y = hz - b.h + (b.sink ? p * b.sink : 0);
      if (b.burn) flame(v, b.x + 1, y + 8 * u, b.w - 2, 15 * u, b.seed);
      image(v, b.cv, b.x + (b.sink ? shake : 0), y);
      if (b.burn && b.seed % 2) flame(v, b.x + 2, hz - b.h * 0.3, b.w * 0.5, 8 * u, b.seed + 5);
      if (b.sink && p > 0) { const a = t < 2600 ? 0.8 * (1 - t / 2600) : 0; if (a) for (let k = 0; k < 4; k++) blob(v, b.x + (k / 3) * b.w, hz - 2 - k % 2 * 4 - p * 4, (4 + p * 5) * u, `rgba(120,72,66,${a})`); }
    }
    for (let x = 0, i = 0; x < v.w / v.q; x += 11 * u, i++) if (i % 3) flame(v, x, hz + 1, 7 * u, (5 + chance(i) * 5) * u, i);
  },
  floor(v) {
    const grow = out(v.t / 600), heat = 0.75 + 0.25 * Math.sin(v.now / 300);
    const edge = (v.front - v.ground) / v.px - 5; // the cracks stop at the edge of the floor
    for (const path of v.L.cracks) { const way = path.filter(([, y]) => y < edge), n = way.length * grow; for (let k = 0; k < n; k++) { const [x, y] = way[k], z = 1 - k / way.length; tile(v, x - 2, y - 1, 4 + z * 4, 2 + z * 2, '#140a12'); } for (let k = 0; k < n * 0.85; k++) { const [x, y] = way[k]; tile(v, x - 0.5, y, 3, 1.5, `rgba(255,${120 + (k * 37) % 90},40,${heat})`); } }
  },
  front(v) { drift(v, 26, -1, ['#ffb04a', '#ff6a2a', '#8a7a86'], { slow: 3000 }); },
};

// ---- Rust King: a foundry. Wheels turn, melted metal falls from a bucket and runs over the floor. ----
const wheel = (r, teeth, color, light) => Array.from({ length: 6 }, (_, f) => {
  const R = Math.round(r * 1.2), cv = canvas(R * 2 + 1, R * 2 + 1), c = cv.getContext('2d');
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x, y) / r, a = Math.atan2(y, x) + f / 6 * Math.PI * 2 / teeth, tooth = Math.cos(a * teeth) > 0.1;
    const spoke = Math.abs(Math.sin(a * 3 * (teeth % 3 ? 1 : 1))) < 0.3 / Math.max(d, 0.2) * 0.42;
    if (d > (tooth ? 1.18 : 1) || d < 0.1 || (d > 0.28 && d < 0.72 && !spoke)) continue;
    c.fillStyle = (x + y) / r < -0.9 * d && d > 0.8 ? light : color; c.fillRect(x + R, y + R, 1, 1);
  }
  return cv;
});
const METAL = ['#fff3b0', '#ffd257', '#ffa22e', '#ff7a1f', '#e2521a'];
const forge = {
  bands: ['#0b0708', '#130b0a', '#1c100c', '#28160f', '#371d11', '#4a2713', '#623315', '#7f4217', '#a0541a', '#c96f20'], grid: '255,140,50', light: '255,120,30',
  make(L) {
    const { u, mid } = L;
    const hall = layer(L, '#1b0f0c', (box, c) => {
      for (let i = -Math.ceil(mid / (34 * u)); i * 34 * u < L.wide - mid; i++) { // tall windows with bars, lit by the fire, then pillars
        const x = mid + (i * 34 - 17) * u;
        for (let y = 0; y < 34 * u; y++) { const half = y < 26 * u ? 8 * u : 8 * u * Math.sqrt(1 - ((y - 26 * u) / (8 * u)) ** 2 || 0); box(x + 17 * u - half, 22 * u + y, half * 2, 1, y % Math.round(8 * u) < 1 ? '#1b0f0c' : '#e07a26'); }
        box(x + 17 * u - 1, 22 * u, 1, 34 * u); box(x + 13 * u - 1, 22 * u, 1, 33 * u); box(x + 21 * u, 22 * u, 1, 33 * u);
        box(x - 4 * u, 0, 8 * u, L.horizon); for (let y = 4; y < L.horizon; y += Math.round(9 * u)) { box(x - 3 * u, y, 1, 1, '#4a2a18'); box(x + 2 * u, y, 1, 1, '#4a2a18'); } box(x - 4 * u, 0, 1, L.horizon, '#3a2014');
      }
      for (let k = 0; k < 2; k++) box(0, (62 + k * 11) * u, L.wide, 2 * u); // beams
      c.fillStyle = '#1b0f0c'; for (let x = 0; x < L.wide; x++) box(x, (64 + Math.abs((x / (11 * u)) % 2 - 1) * 9) * u, 1, 2);
    });
    const tub = layer({ ...L, wide: Math.round(30 * u), horizon: Math.round(24 * u) }, '#42271b', (box) => { for (let y = 0; y < 16 * u; y++) { const half = (8 + y / (16 * u) * 4) * u; box(15 * u - half, y, half * 2, 1); box(15 * u - half, y, 2, 1, '#8a5230'); box(15 * u + half - 2, y, 2, 1, '#ff9a3c'); } box(2 * u, 14 * u, 26 * u, 2 * u, '#6b4028'); box(2 * u, 5 * u, 26 * u, 1, '#2a1710'); });
    return { hall, tub, big: wheel(Math.round(21 * u), 12, '#3a2117', '#7a4526'), small: wheel(Math.round(11 * u), 7, '#4a2a1a', '#8f532b') };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v;
    image(v, L.hall, 0, 0);
    glow(v, mid, hz, 100 * u, '255,130,40', 0.5 + 0.07 * Math.sin(t / 260));
    const turn = Math.floor(t / 70), gy = Math.max(v.roof + 22 * u, hz - 68 * u), gear = (set, x, y, f) => { const img = set[(f % 6 + 6) % 6]; image(v, img, x - img.width / 2, y - img.height / 2); };
    gear(L.small, mid - 27 * u, gy + 23 * u, -turn); gear(L.big, mid - 50 * u, gy, turn); gear(L.small, mid - 62 * u, gy + 33 * u, -turn);
    for (let i = 0; i < 4; i++) { // chains with a hook
      const x0 = mid + [-34, 33, 41, -66][i] * u, len = v.roof + [10, 4, 22, 2][i] * u, sway = Math.sin(t / 1100 + i * 1.7) * 3 * u;
      for (let y = 0; y < len; y++) dot(v, x0 + sway * (y / len) ** 2, y, y % 5 < 3 ? 2 : 1, 1, y % 5 < 3 ? '#5a3320' : '#8a4f2a');
      dot(v, x0 + sway, len, 2, 4, '#5a3320'); dot(v, x0 + sway - 3, len + 4, 5, 2, '#5a3320'); dot(v, x0 + sway - 3, len + 2, 1, 2, '#5a3320');
    }
    const tx = mid + 46 * u, ty = v.roof + 21 * u, pour = clamp((t - 250) / 350); // the bucket and the falling metal
    for (const side of [-12, 11]) for (let y = 0; y < ty; y++) dot(v, tx + side * u, y, 1, 1, y % 4 < 2 ? '#5a3320' : '#3a2117');
    if (pour) {
      const x = tx + 11.5 * u, end = ty + (hz - ty) * pour * pour; glow(v, x, (ty + end) / 2, 34 * u, '255,150,40', 0.45);
      for (let y = Math.round(ty + 2 * u); y < end; y++) { const wob = Math.sin(y / 4 - t / 45) * 0.8, w = (4 + Math.sin(y / 7 - t / 70)) * u; dot(v, x + wob - w / 2 - 1, y, w + 2, 1, '#e2521a'); dot(v, x + wob - w / 2, y, w, 1, '#ffa22e'); dot(v, x + wob - w / 5, y, w * 0.45, 1, '#fff3b0'); }
      if (pour === 1) for (let k = 0; k < 18; k++) { const life = (t / 620 + k * 0.618) % 1, a = (chance(k) - 0.5) * 34 * u; dot(v, x + a * life, hz - 2 - Math.sin(life * Math.PI) * (8 + chance(k + 5) * 16) * u, 1 + k % 2, 1 + k % 2, METAL[Math.floor(life * 4.9)]); }
    }
    image(v, L.tub, tx - 15 * u, ty - 22 * u); dot(v, tx - 11 * u, ty - 15 * u, 22 * u, 2, '#ffb43c');
    for (let x = 0; x < v.w / v.q; x += 2) { const h = (4 + Math.sin(x / 6 + t / 420) * 1.2 + Math.sin(x / 2.3 - t / 300) * 0.8) * u; dot(v, x, hz - h, 2, h, '#ff8a24'); dot(v, x, hz - h, 2, 1, '#ffe48a'); } // the lake
  },
  floor(v) { // two streams, from the lake to the front of the floor
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, run = y0 + (y1 - y0) * out(v.t / 1500);
    for (const side of [-1, 1]) for (let y = y0; y < run - 1.5; y += 1.5) {
      const p = (y - y0) / (y1 - y0), x = side * (60 + p * 74 + Math.sin(p * 7 + side) * 4), w = 4 + p * 13, far = Math.floor(((p ** 0.6) * 26 - v.now / 260) % 5 + 5) % 5;
      tile(v, x - w / 2 - 2.5, y, w + 5, 1.5, '#1c0d0a'); tile(v, x - w / 2, y, w, 1.5, METAL[3]); tile(v, x - w / 2 + 1.5 + Math.sin(y / 5 + v.now / 400) * w * 0.14, y, w * 0.55, 1.5, METAL[far === 0 ? 0 : far < 3 ? 1 : 2]);
    }
  },
  front(v) { drift(v, 24, -1, ['#ffd257', '#ff8a24', '#e2521a'], { slow: 2400, tail: 1 }); },
};

// ---- Bench Kong: New York in the thirties. Biplanes turn around him and shoot, the towers shake at each blow on his chest, the taxis jump. ----
const BIPLANE = [['....lllllllllll......', '....sssssssssss......', '......x..h..x........', 'oo....x.hhh.x......p.', 'rro..lllllllllllo..p.', 'wwoollllllllllllooxp.', 'bbooooooowwoooooooxp.', '..oosssswrrwsssso..p.', '....sssllwwlllll...p.', '......sssssssss......', '........x...x........', '.......kkk.kkk.......', '........k...k........'],
  ['....lllllllllll......', '....sssssssssss......', '......x..h..x........', 'oo....x.hhh.x........', 'rro..lllllllllllo..p.', 'wwoollllllllllllooxp.', 'bbooooooowwoooooooxp.', '..oosssswrrwsssso..p.', '....sssllwwlllll.....', '......sssssssss......', '........x...x........', '.......kkk.kkk.......', '........k...k........']];
const TAXI = ['.........tt...........', '......oooooooo........', '.....owwwowwwwo.......', '....owwwwowwwwwo......', '.oooooooooooooooooooo.', 'oooooooooooooooooooool', 'okokokokokokokokokokol', 'oooooooooooooooooooooo', '.ookkkoooooooooookkko.', '...kxk...........kxk..', '....k.............k...'];
const NEON = ['.ooo.', 'o....', 'o.oo.', 'o..o.', '.ooo.', '.....', 'o...o', '.o.o.', '..o..', '..o..', '..o..', '.....', 'o...o', 'oo.oo', 'o.o.o', 'o...o', 'o...o']; // GYM, from top to bottom
const BLOW = 130, BLOWS = 1300; // ms between two blows on the chest (BEAT in bossfight.js), and when they stop
const blow = (t) => (t < BLOWS ? Math.sin((t % BLOW) / BLOW * Math.PI) : 0);
const orbit = (v, i, back = 0) => { const a = v.t / 1500 + i * 2.1 - back, cy = v.horizon - 40 * v.u, up = cy - v.roof - 7 * v.u; return { x: v.mid + Math.cos(a) * 60 * v.u, y: cy + Math.sin(a) * up + Math.sin(v.t / 260 + i * 2) * 1.5, near: Math.sin(a) > 0 }; };
function squadron(v, near) { // the planes far behind him, then the ones that pass in front
  const { t, u } = v, z = near ? 1.5 : 1;
  for (let i = 0; i < 3; i++) {
    if (i === 2 && t > 1100) for (let k = 10; k > 0; k--) { const o = orbit(v, i, k * 0.075); if (o.near === near) blob(v, o.x + (near ? 8 : -8) * u * z, o.y - k * 0.5, (1.4 + k * 0.45) * u * z, `rgba(40,38,50,${0.5 * (1 - k / 11)})`); } // this one was hit: it smokes
    const o = orbit(v, i); if (o.near !== near) continue;
    const img = v.L.planes[near ? 1 : 0][Math.floor(v.now / 45) % 2], way = near ? -1 : 1, fire = t < 2600 || Math.floor(t / 850 + i) % 4 === 0;
    if (fire && Math.floor(t / 420 + i) % 3) { // bullets that shine
      const x0 = o.x + way * 10 * u * z, tx = v.mid + (near ? -way * 4 : 0) * u, ty = v.horizon - 46 * u, n = 4, end = near ? 0.75 : 1;
      for (let k = 0; k < n; k++) { const p = ((t / 190 + k / n) % 1) * end; for (let j = 0; j < 4; j++) { const q = p + j * 0.012; dot(v, x0 + (tx - x0) * q, o.y + (ty - o.y) * q, 1 + (j > 1), 1, j > 1 ? '#fff6c8' : '#ffb03a'); } }
      if (Math.floor(t / 50) % 2) { glow(v, x0, o.y, 7 * u, '255,210,110', 0.8); dot(v, x0 - 1, o.y - 1, 3, 3, '#fff6c8'); }
      if (near && Math.floor(t / 60) % 2) { const x = x0 + (tx - x0) * end, y = o.y + (ty - o.y) * end; for (let j = -2; j <= 2; j++) { dot(v, x + j * 2, y, 1, 1, '#ffe48a'); dot(v, x, y + j * 2, 1, 1, '#ffe48a'); } }
    }
    image(v, img, o.x - img.width / 2 * z, o.y - img.height / 2 * z, z);
  }
}
const newyork = {
  bands: ['#060a1a', '#0a1126', '#101a33', '#1a2641', '#29334f', '#404158', '#63535f', '#8d6c60', '#bd8c5c', '#edbb68'], grid: '255,200,90', light: '255,205,120',
  make(L) {
    const { u, mid } = L, tall = L.horizon - L.roof;
    // A tower with steps, like in the thirties. box counts from the bottom.
    const tower = (box, x, w, h, seed, body, edge, lit) => {
      let y = 0; for (const [part, size] of [[0.56, 1], [0.22, 0.76], [0.14, 0.5], [0.08, 0.26]]) {
        const ph = h * part, pw = w * size; box(x - pw / 2, y, pw, ph + 1, body); box(x - pw / 2, y, 1, ph, edge); box(x - pw / 2, y + ph, pw, 1, edge);
        for (let a = 2; a < pw - 2; a += 3) for (let b = 2; b < ph - 2; b += 4) if (chance(seed * 31 + Math.round(a) * 7 + Math.round(y + b) * 3) > 0.52) box(x - pw / 2 + a, y + b, 1, 2, lit[Math.round(a + b + seed) % lit.length]);
        y += ph;
      }
    };
    const gold = ['#ffd98a', '#ffc25a', '#fff0c0'];
    const far = layer(L, '#4d4a60', (box) => { for (let i = 0, x = 0; x < L.wide; i++) { const w = (9 + chance(i) * 8) * u; tower(box, x + w / 2, w, tall * (0.34 + chance(i + 30) * 0.34), i, '#4d4a60', '#7a6a6c', ['#c99a62']); x += w * 0.86; } });
    const street = [0, 1].map((k) => layer(L, '#0f1528', (box) => { // twice, with other windows: the lights flicker at each blow
      const put = (x, w, h, n) => { tower(box, x, w, h, n + k * 100, '#121a30', '#3d4666', gold); if (n % 3 === 0) { box(x - w * 0.3, h * 0.56 + 1, 1, 3 * u, '#2a2433'); box(x - w * 0.3 - 2 * u, h * 0.56 + 3 * u, 5 * u, 4 * u, '#5a3d33'); box(x - w * 0.3 - u, h * 0.56 + 7 * u, 3 * u, 1.5 * u, '#3a2a2c'); } }; // and water tanks on the roofs
      for (let i = -Math.ceil(mid / (17 * u)) - 1; i * 17 * u < L.wide - mid; i++) if (Math.abs(i) !== 2 || i < 0) put(mid + i * 17 * u, (13 + chance(i + 9) * 5) * u, tall * (0.3 + chance(i + 4) * 0.2), i + 60);
      put(mid + 59 * u, 15 * u, tall * 0.62, 7);
      // left: the tower with the round crown
      const x = mid - 55 * u, h = tall * 0.6; box(x - 8 * u, 0, 16 * u, h, '#141c34'); box(x - 8 * u, 0, 1, h, '#4d5778'); for (let a = -6; a < 7; a += 3) for (let b = 2; b < h - 3; b += 4) if (chance(a * 5 + b + k * 50) > 0.4) box(x + a * u, b, 1, 2, gold[(b + a + 9) % 3]);
      for (let y = 0; y < 22 * u; y++) { const p = y / (22 * u), half = 7 * u * (1 - p ** 1.5) ; box(x - half, h + y, half * 2, 1, '#8d93ac'); box(x - half, h + y, 1, 1, '#e2e6f4'); box(x + half * 0.4, h + y, half * 0.6, 1, '#5d6482'); if (Math.round(y) % 4 === 1) for (let a = -2; a <= 2; a++) if (Math.abs(a) * 2.4 * u < half - 1) box(x + a * 2.4 * u, h + y, 1, 2, '#ffe9a0'); }
      box(x, h + 20 * u, 1, 9 * u, '#e2e6f4');
    }));
    // The great tower, with its light on the top.
    const EX = mid + 37 * u, great = layer(L, '#1c2542', (box) => {
      const H = tall - 4 * u; let y = 0; for (const [part, w] of [[0.3, 27], [0.34, 20], [0.1, 15.5], [0.05, 11], [0.045, 7]]) {
        const ph = H * part, W = w * u; for (let a = 0; a < W; a++) { const p = a / W, stone = Math.round(a) % 3 === 0; box(EX - W / 2 + a, y, 1, ph + 1, y > H * 0.6 ? (stone ? '#ffe6a6' : '#c98f4c') : p < 0.12 ? '#8a86a0' : stone ? '#3a4468' : '#1a2340'); if (!stone && Math.round(a) % 3 === 1 && y < H * 0.6) for (let b = 1; b < ph - 2; b += 3) if (chance(a * 3 + b + y) > 0.3) box(EX - W / 2 + a, y + b, 1, 2, gold[Math.round(b) % 3]); }
        box(EX - W / 2, y + ph, W, 1, '#fff3cc'); y += ph;
      }
      for (let k = 0; k < H * 0.085; k++) { const half = (2.6 - k / (H * 0.085)) * u; box(EX - half, y + k, half * 2, 1, k % 3 ? '#ffd98a' : '#fff6d8'); } y += H * 0.085; box(EX - 0.5, y, 1, H - y, '#f4ecd2');
    });
    const cracks = [[-78, -2], [30, 4]].flatMap(([x0, y0], s) => Array.from({ length: 8 }, (_, i) => { let a = i / 8 * Math.PI * 2 + s, x = x0 + Math.cos(a) * 12, y = y0 + Math.sin(a) * 4; const way = []; for (let k = 0; k < 5 + chance(i + s * 9) * 8; k++) { a += (chance(i * 20 + k + s * 70) - 0.5) * 1.2; x += Math.cos(a) * 3.4; y += Math.sin(a) * 1.5; way.push([x, y]); } return way; }));
    const flip = (rows) => rows.map((r) => [...r].reverse().join('')), ink = { o: '#c79a4a', l: '#f0cf82', s: '#8a6230', x: '#b9a888', h: '#5a3b30', p: '#fff6dc', k: '#4a4658', r: '#d8443c', w: '#f6efe0', b: '#3f6cc0' }, cab = { o: '#f7b81e', w: '#20283c', k: '#17131c', x: '#c9c2b4', l: '#fff6c8', t: '#fff0b0' };
    return { far, street, great, EX, cracks, top: L.horizon - tall + 4 * u, planes: [BIPLANE, BIPLANE.map(flip)].map((set) => set.map((r) => stamped(r, ink, '#14121e'))), taxis: [TAXI, flip(TAXI)].map((r) => stamped(r, cab, '#17131c')), neon: [['#ffe0ee', '#ff3f86'], ['#6b2c48', '#2a1424']].map(([o, edge]) => stamped(NEON, { o }, edge)) };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, hit = Math.floor(t / BLOW), jump = t < BLOWS ? (hit % 2 ? 1 : -1) : 0;
    const mx = mid - 25 * u, my = v.roof + 24 * u, r = 20 * u; // the moon
    glow(v, mx, my, 52 * u, '255,225,150', 0.42); blob(v, mx, my, r, '#f3d48c'); blob(v, mx - u, my - u, r - 2 * u, '#ffedbd'); for (const [x, y, s] of [[-8, 4, 4], [5, 9, 3], [-3, -10, 2.5], [9, -5, 3.5]]) blob(v, mx + x * u, my + y * u, s * u, '#f1d598');
    image(v, L.far, 0, 0); glow(v, mid, hz, 80 * u, '255,190,100', 0.35);
    for (const [x, turn, seed] of [[-66, 0.42, 0], [70, -0.5, 2], [14, 0.1, 4]]) { const a = turn + Math.sin(t / 1300 + seed) * 0.32, x0 = mid + x * u; for (let k = 0; k < hz; k += 2) { const half = (1.2 + k * 0.075) * u; dot(v, x0 + Math.tan(a) * k - half, hz - k, half * 2, 2, `rgba(255,240,190,${0.2 * (1 - k / hz * 0.7)})`); } } // searchlights
    squadron(v, false);
    glow(v, L.EX, L.top + 14 * u, 26 * u, '255,220,130', 0.5); image(v, L.great, jump, 0);
    if (Math.floor(t / 400) % 2) { dot(v, L.EX - 1 + jump, L.top - 1, 2, 2, '#ff3b3b'); glow(v, L.EX, L.top, 8 * u, '255,60,60', 0.7); }
    image(v, L.street[t < BLOWS ? hit % 2 : 0], -jump, Math.abs(jump));
    const on = t > 350 && !(t < 900 && Math.floor(t / 70) % 3 === 0) && Math.floor(t / 110) % 29 !== 0, nx = mid + 55 * u, ny = hz - Math.round((hz - v.roof) * 0.5); // the neon sign
    dot(v, nx - 1, ny - 1, 9, 21, '#0b0b18'); image(v, L.neon[on ? 0 : 1], nx, ny); if (on) glow(v, nx + 3, ny + 9, 19 * u, '255,60,140', 0.5);
  },
  taxi(v, [x, y, z, side], i) { // a taxi drives in, brakes, and jumps at each blow
    const p = out((v.t - 80 - i * 130) / 750), img = v.L.taxis[side > 0 ? 1 : 0], s = z * v.px, hop = blow(v.t) * (5 + i % 2 * 3) * (p > 0.95 ? 1 : 0.3), X = v.w / 2 + (x + side * (1 - p) * 130) * v.px, Y = v.ground + y * v.px;
    v.c.fillStyle = 'rgba(6,6,14,.5)'; v.c.fillRect(X - img.width * s * 0.46, Y - 2 * s, img.width * s * 0.92, 2.4 * s);
    v.c.drawImage(img, X - img.width / 2 * s, Y - (img.height - 1) * s - hop * v.px, img.width * s, img.height * s);
    const gx = X - side * 11 * s, gy = Y - 5 * s - hop * v.px, R = 15 * s, g = v.c.createRadialGradient(gx, gy, 0, gx, gy, R); g.addColorStop(0, 'rgba(255,240,180,.6)'); g.addColorStop(1, 'rgba(255,240,180,0)'); v.c.fillStyle = g; v.c.fillRect(gx - R, gy - R, R * 2, R * 2);
  },
  floor(v) { // an avenue with its crossings, steam from under the street, and cracks under his fists
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, len = y1 - y0, grow = y0 + len * out(v.t / 700), half = (y) => 62 + (y - y0) / len * 130;
    for (let y = y0; y < grow - 1.5; y += 1.5) {
      const p = (y - y0) / len, r = half(y), edge = v.w / v.px / 2 + 4; tile(v, -edge, y, edge * 2, 1.5, Math.floor(p ** 0.6 * 9) % 2 ? 'rgba(120,112,118,.6)' : 'rgba(104,98,108,.6)');
      tile(v, -r, y, r * 2, 1.5, 'rgba(30,32,46,.86)'); tile(v, -r - 3, y, 3, 1.5, '#b9ab94'); tile(v, r, y, 3, 1.5, '#b9ab94');
      if ((p > 0.05 && p < 0.15) || (p > 0.76 && p < 0.95)) { const n = 7; for (let i = -n; i < n; i++) tile(v, (i + 0.22) / n * r, y, r / n * 0.56, 1.5, 'rgba(238,228,204,.82)'); }
      else if (p > 0.2 && p < 0.72 && Math.floor(p ** 0.7 * 12) % 2) tile(v, -1.5 - p, y, 3 + p * 2, 1.5, 'rgba(255,206,90,.8)');
    }
    const open = out(v.t / 500); for (const way of v.L.cracks) { const n = way.length * open; for (let k = 0; k < n; k++) { const [x, y] = way[k], z = 1 - k / way.length; tile(v, x - 1.5, y, 3 + z * 3, 1.5 + z * 1.5, '#07070f'); tile(v, x - 1.5, y + 1.5 + z * 1.5, 3, 1.5, 'rgba(150,146,160,.5)'); } }
    for (const [i, [x, y]] of [[-56, -56], [64, -50], [-112, 8]].entries()) { // steam
      tile(v, x - 8, y, 16, 3, '#0a0a14'); tile(v, x - 6, y, 12, 1.5, '#8f8a90');
      for (let k = 0; k < 7; k++) { const life = (v.now / 2400 + k / 7 + i * 0.3) % 1, r = 3 + life * 11, cx = x + Math.sin(life * 5 + i * 2) * 5 + life * 9, cy = y - life * 62; for (let d = -r; d < r; d += 3) { const w = Math.sqrt(r * r - d * d); tile(v, cx - w, cy + d, w * 2, 3, `rgba(222,216,220,${0.2 * Math.sin(life * Math.PI)})`); } }
    }
    [[-100, -42, 1.7, -1], [104, -36, 1.8, 1]].forEach((x, i) => newyork.taxi(v, x, i + 1));
  },
  front(v) {
    squadron(v, true);
    [[-86, 38, 2.7, -1], [92, 42, 2.9, 1]].forEach((x, i) => newyork.taxi(v, x, i + 2));
    drift(v, 24, 1, ['#f6efd8', '#ffffff', '#d9c894'], { slow: 4300, size: 1.5 }); // paper thrown from the windows
  },
};

// ---- Sergeant Major Barbell: a battlefield at night. Lights search the sky, planes pass, soldiers jump. ----
const PLANE = ['......oo...........', '.oo...ooo..........', '.ooo...ooo.........', 'oooooooooooooooooo.', '.oooowowowooooooooo', '.......ooooo..oo...', '......ooo..........', '.....oo............'];
const JUMPER = ['..ooo..', '.oxoxo.', 'oxoxoxo', 'o.o.o.o', '.o.o.o.', '..ooo..', '...s...', '..sss..', '...s...', '..s.s..'];
const TANK = ['........oooooo........', '.......oooooooo.......', 'oooooooooooooooo......', '.......oooooooooo.....', '..oooooooooooooooooo..', '.oooooooooooooooooooo.', 'oo.oo.oo.oo.oo.oo.oooo', '.oooooooooooooooooooo.'];
const war = {
  bands: ['#05080b', '#0a1014', '#10191d', '#182526', '#22332e', '#314236', '#48553b', '#676a41', '#8f8347', '#bd9d50'], grid: '200,215,95', light: '170,170,70',
  make(L) {
    const { u, mid } = L;
    const ruins = layer(L, '#2b3830', (box, c) => {
      for (let i = 0, x = 0; x < L.wide; i++) { const w = (9 + chance(i + 2) * 8) * u, h = (14 + chance(i + 11) * 22) * u; for (let k = 0; k < w; k++) box(x + k, 0, 1, h * (0.55 + 0.45 * Math.abs(Math.sin(k / 3 + i * 2)))); for (let k = 2; k < w - 3; k += 5) c.clearRect(Math.round(x + k), Math.round(L.horizon - h * 0.45), 2, 3); x += w + (3 + chance(i) * 8) * u; }
    });
    const line = layer(L, '#0c1311', (box) => {
      for (let x = 0; x < L.wide; x++) box(x, 0, 1, (6 + Math.sin((x - mid) / 11) * 3 + Math.sin(x / 3.7)) * u);
      for (let x = mid % (14 * u) - 14 * u, i = 0; x < L.wide; x += 14 * u, i++) if (i % 2) for (let k = 0; k < 13 * u; k++) { box(x + k * 0.6, 4 * u + k, 1.5, 1); box(x + 7.8 * u - k * 0.6, 4 * u + k, 1.5, 1); } // crosses of steel
    });
    const bags = canvas(34, 17), c = bags.getContext('2d');
    [[0, 11], [11, 11], [22, 11], [5, 6], [16, 6], [11, 1]].forEach(([x, y], i) => { c.fillStyle = '#1c1a12'; c.fillRect(x + 1, y - 1, 10, 7); c.fillRect(x, y, 12, 5); c.fillStyle = ['#8c7f52', '#978a5b', '#837649'][i % 3]; c.fillRect(x + 1, y, 10, 5); c.fillStyle = '#b3a570'; c.fillRect(x + 2, y, 7, 1); c.fillStyle = '#635938'; c.fillRect(x + 1, y + 4, 10, 1); c.fillRect(x + 8, y + 1, 1, 3); });
    return { ruins, line, bags, plane: stamped(PLANE, { o: '#0a100f', w: '#d8e07a' }), jumper: stamped(JUMPER, { o: '#c9c48a', x: '#8b8a5c', s: '#11180f' }), tank: stamped(TANK, { o: '#0c1311' }) };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v;
    for (let i = 0; i < 4; i++) { // lights that search the sky
      const x0 = mid + [-56, -22, 26, 60][i] * u, lean = Math.sin(t / (1900 + i * 260) + i * 1.9) * 0.55 - [-0.2, 0.1, -0.1, 0.25][i], n = hz * out(t / 700 - i * 0.12);
      for (let k = 0; k < n; k += 2) { const half = (1.5 + k * 0.075) * u; dot(v, x0 + lean * k - half, hz - k - 2, half * 2, 2, `rgba(226,240,170,${0.27 * (1 - k / hz * 0.75)})`); dot(v, x0 + lean * k - half * 0.4, hz - k - 2, half * 0.8, 2, `rgba(244,255,210,${0.16 * (1 - k / hz)})`); }
    }
    for (let k = 0; k < 9; k++) { // shells that burst in the sky
      const life = (t / 2100 + k * 0.618) % 1, n = Math.floor(t / 2100 + k * 0.618); if (t < life * 2100) continue;
      const x = mid + (chance(k * 7 + n) - 0.5) * 124 * u, y = v.roof + chance(k * 3 + n * 5) * (hz - v.roof - 34 * u);
      if (life < 0.07) { blob(v, x, y, 4 * u, '#ffb43c'); blob(v, x, y, 2 * u, '#fff6c8'); } else if (life < 0.75) for (const [dx, dy] of [[0, 0], [-3, 1], [3, -1], [1, 3]]) blob(v, x + dx * u, y + dy * u - life * 3, (2 + life * 3) * u, `rgba(16,20,20,${0.5 * (1 - life / 0.75)})`);
    }
    const pass = ((t + 200) / 7600) % 1; for (let i = 0; i < 3; i++) image(v, L.plane, (pass * 2.1 - 0.35) * v.w / v.q - [0, 24, 30][i], v.roof + [2, -8, 13][i] * u); // planes, then the soldiers
    for (let i = 0; i < 6; i++) { const life = ((t - 900) / 8200 + i * 0.167) % 1; if (t - 900 < 0 || (t - 900) / 8200 + i * 0.167 < 1 && i * 0.167 > 0.4 && t < 2500) continue; const y = v.roof + life * (hz - v.roof - 4); v.c.globalAlpha = v.show * clamp(life * 8); image(v, L.jumper, mid + [-60, 44, -42, 58, -52, 36][i] * u + Math.sin(t / 900 + i * 2) * 3 * u, y); } v.c.globalAlpha = v.show;
    image(v, L.ruins, 0, 0);
    for (let k = 0; k < 6; k++) { // explosions behind the line
      const life = (t / 1700 + k * 0.618) % 1, n = Math.floor(t / 1700 + k * 0.618); if (t < life * 1700 || life > 0.6) continue;
      const x = mid + (chance(k + n * 11) - 0.5) * 130 * u, r = (4 + out(life * 2) * 9) * u; if (life < 0.35) glow(v, x, hz - 4, 30 * u, '255,170,60', 0.55 * (1 - life / 0.35));
      const a = 1 - life / 0.6; blob(v, x, hz - 4 - life * 10, r, `rgba(150,54,24,${a})`); blob(v, x, hz - 5 - life * 10, r * 0.68, `rgba(255,140,40,${a})`); if (life < 0.3) blob(v, x, hz - 5, r * 0.4, '#fff0b0');
    }
    image(v, L.line, 0, 0);
    for (const [x, dir, late] of [[-47, 1, 0], [48, -1, 900]]) { // two tanks
      const X = mid + x * u - dir * (1 - out(t / 2600)) * 45 * u, y = hz - 17 * u, shot = (t + late) % 2300, kick = shot < 160 ? -dir : 0; v.c.save(); v.c.translate(Math.round(X + kick) * v.q, 0); v.c.scale(-dir, 1); v.c.drawImage(L.tank, -12 * v.q, v.top + Math.round(y + (Math.floor(t / 120) % 2 && t < 2600 ? 1 : 0)) * v.q, L.tank.width * v.q, L.tank.height * v.q); v.c.restore();
      if (shot < 130 && t > 600) { const fx = X + dir * 14; glow(v, fx, y + 3, 22 * u, '255,200,90', 0.7); blob(v, fx, y + 3, 3, '#ffd25a'); dot(v, fx - 1, y + 2, 3, 2, '#fffbe0'); }
    }
  },
  floor(v) { // bags of sand on both sides
    [[-112, -40, 1.1], [108, -44, 1.1], [-124, 2, 1.45], [122, 0, 1.45]].forEach(([x, y, z], i) => { const p = out((v.t - 200 - i * 130) / 350), img = v.L.bags, g = z * v.px * 1.1; if (!p) return; v.c.globalAlpha = v.show * p; v.c.drawImage(img, v.w / 2 + x * v.px - img.width / 2 * g, v.ground + (y - (1 - p) * 60) * v.px - img.height * g, img.width * g, img.height * g); }); v.c.globalAlpha = v.show;
  },
  front(v) {
    for (let i = 0; i < 8; i++) { // smoke close to the floor
      const len = (60 + chance(i + 20) * 60), x = ((v.now * 0.012 * (1 + chance(i)) + chance(i + 7) * 400) % 400) - 200, y = 8 + (i * 11) % 38;
      for (let j = -2; j <= 2; j++) { const half = len * (1 - Math.abs(j) * 0.24) / 2; tile(v, x - half, y + j * 3, half * 2, 3, 'rgba(150,155,120,.1)'); }
    }
    drift(v, 14, -1, ['#ffcf6a', '#ff8a3a', '#5e6350'], { slow: 3400 });
  },
};

// ---- Regieleki: an athletics stadium in a storm. The power comes back, the lights go on one by one, and a heart beats on the big screen. ----
const PULSE = 912; // ms between two beats, the same as the beeps in bossfight.js
const ecg = (p) => (p < 0.08 ? Math.sin(p / 0.08 * Math.PI) * 0.16 : p < 0.13 ? 0 : p < 0.16 ? -(p - 0.13) / 0.03 * 0.2 : p < 0.2 ? -0.2 + (p - 0.16) / 0.04 * 1.2 : p < 0.25 ? 1 - (p - 0.2) / 0.05 * 1.45 : p < 0.29 ? -0.45 + (p - 0.25) / 0.04 * 0.45 : p > 0.4 && p < 0.56 ? Math.sin((p - 0.4) / 0.16 * Math.PI) * 0.28 : 0);
const stadium = {
  bands: ['#05061a', '#080a24', '#0d1134', '#141a46', '#1d265a', '#29366f', '#394a86', '#50639c', '#7482ad', '#b9b78f'], grid: '255,232,80', light: '255,232,110',
  make(L) {
    const { u, mid } = L, side = (x) => Math.min(1, Math.abs(x - mid) / (65 * u));
    const top = (x) => Math.min((47 + side(x) ** 2 * 9) * u, L.horizon - L.roof - 3 * u); // the roof rises towards us on both sides
    const stand = layer(L, '#0b0f2a', (box) => {
      for (let x = 0; x < L.wide; x++) { box(x, 0, 1, top(x)); box(x, top(x), 1, 2, '#2a3570'); }
      for (let y = 2; y < 29 * u; y += 3) for (let x = y % 2; x < L.wide; x += 2) { const n = chance(x * 3.1 + y * 17); if (n > 0.3) box(x, y, 1, 1, ['#1c2454', '#2b3570', '#43508e', '#6a5a78', '#8a7a52'][Math.floor(n * 4.99)]); } // people
      for (let x = mid % (26 * u) - 26 * u; x < L.wide; x += 26 * u) box(x, 0, 2 * u, 29 * u, '#070a1e'); // stairs
      box(0, 0, L.wide, 2 * u, '#151b40');
    });
    const tower = layer({ ...L, wide: Math.round(26 * u), horizon: Math.round(74 * u) }, '#070a1c', (box) => { // a pylon
      const c0 = 13 * u, h = 74 * u; for (let y = 0; y < h; y++) { const half = (1 - y / h) ** 1.3 * 8 * u + 1; box(c0 - half, y, 1.4, 1); box(c0 + half, y, 1.4, 1); const k = (y / (9 * u)) % 1; box(c0 - half + half * 2 * k, y, 1, 1); box(c0 + half - half * 2 * k, y, 1, 1); }
      for (const [y, half] of [[50, 11], [61, 8]]) { box(c0 - half * u, y * u, half * 2 * u, 1.5); for (const s of [-1, 1]) box(c0 + s * half * u - 0.5, (y - 4) * u, 1, 4 * u); }
    });
    return { stand, tower, top };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, wide = v.w / v.q;
    const strike = (seed, age, x) => { // a bolt that falls on the stadium
      if (age < 0 || age > 320) return;
      const a = age > 70 && age < 120 ? 0.35 : 1 - age / 320; let turn = 0, fork = x; glow(v, x, 0, 70 * u, '190,205,255', 0.6 * a);
      for (let y = 0; y < hz - 46 * u; y++) { if (y % 5 === 0) turn = (chance(seed * 31 + y) - 0.5) * 3.2; x += turn; if (y < hz * 0.35) fork = x; else { fork += seed % 2 ? 1 : -1; dot(v, fork, y, 1, 1, `rgba(255,240,140,${a * 0.6})`); } dot(v, x - 1, y, 4, 1, `rgba(255,220,60,${a * 0.5})`); dot(v, x, y, 2, 1, `rgba(255,255,236,${a})`); }
    };
    for (let i = 0; i < 3; i++) strike(i + 1, t - [0, 430, 1150][i], mid + [-46, 50, -30][i] * u);
    const n = Math.floor((t - 1400) / 2600); if (n >= 0) strike(n + 5, (t - 1400) % 2600 - 1100, mid + (n % 2 ? 1 : -1) * (34 + chance(n) * 26) * u);
    for (let i = 0; i < 16; i++) { const x = ((i * 0.618 + t / (52000 + i * 2600)) % 1.3 - 0.15) * wide, y = (4 + chance(i) * 16) * u, r = (9 + chance(i + 9) * 9) * u; blob(v, x, y, r, 'rgba(9,10,32,.72)'); blob(v, x + r * 0.7, y + 2 * u, r * 0.7, 'rgba(17,20,54,.6)'); } // clouds
    const posts = [-58, 58].map((x) => mid + x * u), base = hz - L.tower.height - 12 * u;
    for (const x of posts) image(v, L.tower, x - L.tower.width / 2, base);
    for (const [h, half] of [[54, 11], [65, 8]]) for (const s of [-1, 1]) { // cables between the pylons, with the current that runs along them
      const a = posts[0] + s * half * u, b = posts[1] + s * half * u, y0 = base + (74 - h + 9) * u, at = (p) => [a + (b - a) * p, y0 + Math.sin(p * Math.PI) * 9 * u];
      for (let x = a; x < b; x++) dot(v, ...at((x - a) / (b - a)), 1, 1, '#05071a');
      const run = (t / 620 + h * 0.13 + s * 0.2) % 1; for (let k = 0; k < 9; k++) if (run - k * 0.012 > 0) dot(v, ...at(run - k * 0.012), k < 2 ? 2 : 1, k < 2 ? 2 : 1, `rgba(255,${246 - k * 10},${170 - k * 14},${1 - k / 9})`);
    }
    image(v, L.stand, 0, 0);
    for (let k = 0; k < 14; k++) { const n2 = Math.floor(t / 190 + k * 0.618), age = (t / 190 + k * 0.618) % 1; if (age < 0.5) { const x = chance(k * 5 + n2) * wide, y = hz - (4 + chance(k + n2 * 3) * 23) * u; dot(v, x, y, 2, 1, '#ffffff'); if (k % 3 === 0) glow(v, x, y, 5 * u, '220,230,255', 0.6); } } // flashes in the crowd
    const h = 13 * u, y0 = hz - 43 * u, on = clamp((t - 250) / 200) * (t < 620 && Math.floor(t / 60) % 2 ? 0.4 : 1); // the screen around the stadium
    dot(v, 0, y0 - 1, wide, h + 2, '#03040f'); dot(v, 0, y0, wide, h, `rgba(24,40,96,${0.8 * on})`);
    for (let x = 0; x < wide; x += 6) dot(v, x, y0, 1, h, `rgba(90,120,220,${0.16 * on})`);
    const span = PULSE * 3, head = (t / span % 1) * wide; let last = null;
    for (let x = 0; x < wide; x++) {
      const age = ((head - x + wide) % wide) / wide, p = (((t - age * span - 1400) / PULSE) % 1 + 1) % 1, y = y0 + h * 0.66 - ecg(p) * h * 0.56;
      if (age < 0.9) { const from = last === null ? y : last, lo = Math.min(from, y), a = (1 - age * 0.75) * on; dot(v, x, lo - 1, 1, Math.abs(from - y) + 3, `rgba(255,214,40,${a * 0.35})`); dot(v, x, lo, 1, Math.abs(from - y) + 1, age < 0.02 ? '#ffffff' : `rgba(255,240,90,${a})`); last = y; } else last = null;
    }
    for (let i = 0; i < 6; i++) { // floodlights: they go on one after the other, from the outside to the middle
      const s = i % 2 ? 1 : -1, x = mid + s * [60, 42, 24][i >> 1] * u, y = hz - L.top(Math.round(x)) - 5 * u, age = t - 150 - i * 130, lit = age < 0 ? 0 : age < 260 && Math.floor(age / 45) % 2 ? 0.3 : 1;
      dot(v, x - 0.5, y, 1.5, 6 * u, '#0b0f2a'); dot(v, x - 6 * u, y - 2 * u, 12 * u, 5 * u, '#0b0f2a');
      for (let k = 0; k < 8; k++) dot(v, x + (-5 + (k % 4) * 2.8) * u, y + (-1.2 + (k >> 2) * 2.2) * u, 1.6 * u, 1.2 * u, lit ? `rgba(255,252,220,${lit})` : '#1d2450');
      if (lit) { glow(v, x, y, 21 * u, '255,246,180', 0.55 * lit); for (let k = 3; k < 40 * u; k += 2) { const half = (4 + k * 0.28) * u; dot(v, x - s * k * 0.5 - half, y + k, half * 2, 2, `rgba(255,248,190,${0.1 * lit * (1 - k / (40 * u))})`); } }
    }
    const flash = Math.max(0, 1 - t / 260); if (flash) dot(v, 0, 0, wide, hz, `rgba(255,250,200,${flash * 0.5})`);
  },
  floor(v) { // a running track. Light runs along the lanes, faster during the war cry.
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, grow = y0 + (y1 - y0) * out(v.t / 700), lanes = 8, half = (y) => 26 + (y - y0) / (y1 - y0) * 150;
    for (let y = y0; y < grow - 1.5; y += 1.5) { const r = half(y); tile(v, -r, y, r * 2, 1.5, Math.floor((y - y0) / 12) % 2 ? 'rgba(176,58,52,.62)' : 'rgba(160,48,50,.62)'); }
    for (let y = y0; y < grow - 1.5; y += 1.5) for (let i = 0; i <= lanes; i++) tile(v, (i / lanes * 2 - 1) * half(y) - 0.7, y, 1.5, 1.5, 'rgba(255,244,226,.8)');
    for (let i = 0; i < lanes; i++) for (let r = 0; r < 2; r++) {
      const p = (v.now / (760 + chance(i + r * 9) * 620) + chance(i * 3 + r)) % 1, k = p * p; // it speeds up as it comes closer
      for (let j = 0; j < 12; j++) { const y = y0 + (y1 - y0) * k - j * (0.8 + k * 4); if (y < y0 || y > grow - 2) continue; const z = 1.5 + (y - y0) / (y1 - y0) * 4; tile(v, ((i + 0.5) / lanes * 2 - 1) * half(y) - z / 2, y, z, 1.5 + k * 3, `rgba(255,${250 - j * 6},${190 - j * 14},${0.95 * (1 - j / 12)})`); }
    }
  },
  front(v) { drift(v, 24, -1, ['#fffbd0', '#ffe84a', '#8fb0ff'], { slow: 1700, tail: 1 }); },
};

// ---- Quagmire: a quiet street at night. His shout wakes up the neighbours, a car alarm starts, and it rains dumbbells. ----
const LINER = ['oo..............................', 'ooo.............................', 'oooo............................', '.ooooooooooooooooooooooooooo....', '..rrrrrrrrrrrrrrrrrrrrrrrrrrrrr.', '...owowowowowowowowowowowowwooo.', '....ooooooooooooooooooooooooo...', '............xxxxxx..............', '...........xxxxxx...............', '..........xxxxx.................'];
const CAR = ['.......oooooooo.........', '......owwwowwwwo........', '.....owwwwowwwwwo.......', '.ooooooooooooooooooooo..', 'oooooooooooooooooooooooo', 'oxoooooooooooooooooooxoo', '...kkk............kkk...', '....k..............k....'];
const WEIGHT = ['.oo....oo.', 'oxo....oxo', 'oxobbbboxo', 'oxo....oxo', '.oo....oo.'];
const street = {
  bands: ['#070a22', '#0c1030', '#141640', '#201d50', '#33265f', '#4d2f6d', '#6f3b78', '#984c7e', '#c4657f', '#ec8f7c'], grid: '255,170,90', light: '255,180,110',
  make(L) {
    const { u, mid } = L, homes = [];
    for (let i = -Math.ceil(mid / (38 * u)) - 1; (i - 0.5) * 38 * u < L.wide - mid; i++) {
      const w = Math.round(33 * u), wall = (25 + (chance(i + 12) > 0.5 ? 6 : 0)) * u, roof = (13 + chance(i + 3) * 6) * u, h = Math.round(wall + roof), cv = canvas(w, h), c = cv.getContext('2d'), body = ['#2b2350', '#33284f', '#232a55', '#3a2748'][((i % 4) + 4) % 4];
      c.fillStyle = body; c.fillRect(Math.round(2 * u), Math.round(roof), w - Math.round(4 * u), h);
      c.fillStyle = 'rgba(8,6,30,.28)'; for (let y = Math.round(roof) + 2; y < h; y += 3) c.fillRect(Math.round(2 * u), y, w - Math.round(4 * u), 1); // boards
      for (let y = 0; y < roof; y++) { const half = (y / roof) * w / 2; c.fillStyle = '#150f30'; c.fillRect(Math.round(w / 2 - half), y, Math.round(half * 2), 1); c.fillStyle = '#4b3a72'; c.fillRect(Math.round(w / 2 - half), y, 1, 1); }
      c.fillStyle = '#150f30'; c.fillRect(Math.round(w * 0.72), Math.round(roof * 0.1), Math.round(3 * u), Math.round(roof * 0.6)); // chimney
      c.fillStyle = '#120c28'; c.fillRect(Math.round(w / 2 - 3 * u), Math.round(h - 11 * u), Math.round(6 * u), Math.round(11 * u)); // door
      const x = Math.round(mid + (i - 0.5) * 38 * u + 2 * u), y = L.horizon - h;
      homes.push({ cv, x, y, i, panes: [[6, wall - 8 * u], [21, wall - 8 * u], [5, wall - 21 * u], [22, wall - 21 * u]].map(([px, up], k) => ({ x: x + px * u, y: L.horizon - wall + (wall - up) - 9 * u, at: 180 + chance(i * 7 + k) * 1100, who: chance(i * 3 + k * 5) > 0.45 })) });
    }
    const stars = Array.from({ length: 60 }, (_, i) => [chance(i) * L.wide, chance(i + 80) * L.horizon * 0.62, i]);
    const hedge = layer(L, '#0d1a2c', (box) => { for (let x = 0; x < L.wide; x++) box(x, 0, 1, (4 + Math.sin(x / 5) * 1 + chance(x) * 1.4) * u); for (let x = 1; x < L.wide; x += 5) { box(x, 0, 2, 6.5 * u, '#8f87a8'); box(x - 1, 4 * u, 5, 1, '#8f87a8'); } }); // a white fence
    return { homes, stars, hedge, liner: stamped(LINER, { o: '#c9cde6', r: '#d8505f', w: '#ffe9a0', x: '#7d84aa' }, '#0b0d28'), car: stamped(CAR, { o: '#b23a4c', w: '#86b7d8', x: '#ffd27a', k: '#0b0b18' }, '#12091f'), weight: stamped(WEIGHT, { o: '#4c5270', x: '#8990b4', b: '#d4d9ee' }, '#0b0a1c') };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, wide = v.w / v.q;
    for (const [x, y, i] of L.stars) if ((Math.floor(t / 420) + i) % 7) dot(v, x, y, 1, 1, i % 5 ? 'rgba(220,225,255,.55)' : '#ffffff');
    const p = ((t + 900) / 9000) % 1, px = -40 + p * (wide + 80), py = v.roof + (12 - p * 8) * u; // an airliner, very low
    for (let k = 0; k < 24; k++) dot(v, px - 4 - k * 3, py + 5, 3, 1, `rgba(230,230,255,${0.3 * (1 - k / 24)})`);
    image(v, L.liner, px, py); if (Math.floor(t / 300) % 3 === 0) { dot(v, px + 12, py + 10, 2, 1, '#ff3040'); glow(v, px + 13, py + 10, 9 * u, '255,60,70', 0.5); }
    for (const h of L.homes) {
      image(v, h.cv, h.x, h.y);
      h.panes.forEach((w, k) => { // the lights go on one after the other, and people look out
        const on = t > w.at && !(t < w.at + 160 && Math.floor(t / 50) % 2), W = 6 * u, H = 8 * u; dot(v, w.x - 1, w.y - 1, W + 2, H + 2, '#0e0a24'); dot(v, w.x, w.y, W, H, on ? '#ffd98a' : '#1b1a3e'); if (!on) return;
        glow(v, w.x + W / 2, w.y + H / 2, 11 * u, '255,205,120', 0.3);
        if (w.who) { const up = out((t - w.at - 250) / 300) * 5.5 * u, sway = Math.sin(t / 500 + k + h.i) * 0.8; for (let y = 0; y < up; y++) { const r = y > up - 3.4 * u ? 1.6 * u : 2.4 * u; dot(v, w.x + W / 2 - r + sway, w.y + H - up + (up - y) - 1, r * 2, 1, '#2a1638'); } }
        dot(v, w.x + W / 2 - 0.5, w.y, 1, H, 'rgba(14,10,36,.75)');
      });
    }
    for (const s of [-1, 1]) { // two lamps
      const x = mid + s * 59 * u, y = hz - 45 * u, lit = !(t > 200 && t < 900 && Math.floor(t / 70) % 3 === 0); dot(v, x, y, 1.5, 45 * u, '#0a0a1e'); dot(v, x - (s > 0 ? 8 * u : 0), y, 9 * u, 1.5, '#0a0a1e'); const lx = x - s * 7 * u;
      dot(v, lx - 2 * u, y + 1, 4 * u, 2 * u, lit ? '#fff2b8' : '#4b4560'); if (lit) { glow(v, lx, y + 2, 20 * u, '255,225,140', 0.6); for (let k = 2; k < 43 * u; k += 2) { const half = (2 + k * 0.2) * u; dot(v, lx - half, y + k, half * 2, 2, `rgba(255,228,150,${0.13 * (1 - k / (43 * u))})`); } }
    }
    image(v, L.hedge, 0, 0);
    const alarm = t > 500, beat = alarm && Math.floor(t / 340) % 2 === 0, cx = mid + 34 * u, cy = hz - L.car.height + (alarm && t < 2600 ? Math.floor(t / 60) % 2 : 0); image(v, L.car, cx, cy); // the car and its alarm
    if (beat) for (const x of [cx + 2, cx + 22]) { dot(v, x - 1, cy + 5, 3, 2, '#ffe08a'); glow(v, x, cy + 6, 16 * u, '255,170,50', 0.75); }
  },
  floor(v) { // the road, with its yellow line
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, grow = y0 + (y1 - y0) * out(v.t / 600);
    for (let y = y0; y < grow - 1.5; y += 1.5) {
      const p = (y - y0) / (y1 - y0), r = 62 + p * 120; tile(v, -r, y, r * 2, 1.5, 'rgba(34,33,52,.72)');
      for (const s of [-1, 1]) { const k = 5 + p * 9; tile(v, s > 0 ? r : -r - k, y, k, 1.5, Math.floor(p ** 0.6 * 22) % 4 ? 'rgba(176,172,196,.8)' : 'rgba(126,122,150,.8)'); } // kerb
      if (Math.floor(p ** 0.65 * 13) % 2 === 0) { const k = 2 + p * 5; tile(v, -k / 2, y, k, 1.5, 'rgba(255,206,74,.9)'); }
    }
  },
  front(v) { // dumbbells that fall, bounce and roll away
    const img = v.L.weight;
    for (let k = 0; k < 11; k++) {
      const pace = 2300 + (k % 4) * 420, round = v.t / pace - k * 0.13, life = round % 1, n = Math.floor(round); if (round < 0 || (v.t > 3200 && k % 3)) continue;
      const side = (k + n) % 2 ? 1 : -1, x0 = side * (56 + chance(k * 5 + n) * 66), yG = -44 + chance(k + n * 7) * 84, z = (1 + (yG + 44) / 110) * 1.15 * v.px, hit = 0.34;
      const high = life < hit ? (1 - (life / hit) ** 2) * 290 : life < 0.56 ? Math.sin((life - hit) / 0.22 * Math.PI) * 34 : life < 0.7 ? Math.sin((life - 0.56) / 0.14 * Math.PI) * 10 : 0, x = x0 + side * Math.max(0, life - hit) * 34, turn = life < 0.7 ? Math.floor(life * 22) * Math.PI / 4 : 0;
      v.c.globalAlpha = v.show * (life > 0.85 ? (1 - life) / 0.15 : 1);
      v.c.fillStyle = `rgba(6,4,16,${0.5 * (1 - high / 320)})`; v.c.fillRect(v.w / 2 + x * v.px - 6 * z, v.ground + yG * v.px + 2 * z, 12 * z, 2 * z);
      v.c.save(); v.c.translate(v.w / 2 + x * v.px, v.ground + (yG - high) * v.px); v.c.rotate(turn * side); v.c.drawImage(img, -img.width / 2 * z, -img.height / 2 * z, img.width * z, img.height * z); v.c.restore();
      if (life > hit && life < hit + 0.07) for (let j = 0; j < 7; j++) { const a = Math.PI * (1 + j / 6), r = 8 + (life - hit) * 220; tile(v, x + Math.cos(a) * r, yG + Math.sin(a) * r * 0.5, 3, 3, '#ffe9a8'); } // the hit
    }
    v.c.globalAlpha = v.show;
  },
};

// ---- Johnny Bravo: a stage. The curtain opens on turning rays and a wall of bulbs, the floor lights up with the music, and the fans take pictures. ----
const BEAT = 570; // ms, the same as `groove` in sfx.js
const FAN = ['..ooo...', '.ooooo..', '.ooooo..', '..ooo...', '.ooooooo', 'oooooooo', 'oooooooo', 'oooooooo', 'oooooooo'], ARMS = ['o......o', 'o..oo..o', 'oooooooo', 'o.oooo.o', '..oooo..', '.oooooo.', 'oooooooo', 'oooooooo', 'oooooooo'];
const show = {
  bands: ['#12031c', '#1c0528', '#290733', '#390a3e', '#4b0d48', '#601152', '#78185b', '#932463', '#b0366c', '#cc5078'], grid: '255,80,170', light: '255,90,190',
  make(L) {
    const { u, mid } = L, cy = Math.round(L.horizon - 34 * u), tall = L.horizon;
    const rays = Array.from({ length: 6 }, (_, f) => { // turning rays, drawn once for each step
      const cv = canvas(L.wide, tall), c = cv.getContext('2d'); let run = null;
      for (let y = 0; y < tall; y++) for (let x = 0, from = 0, was = null; x <= L.wide; x++) {
        const d = Math.hypot(x - mid, y - cy), a = (Math.atan2(y - cy, x - mid) / (Math.PI * 2) * 14 + f / 6 + 14) % 1; run = x === L.wide ? 'end' : a < 0.5 ? (d < 26 * u ? '#ffcf5a' : d < 52 * u ? '#ff9a4e' : d < 80 * u ? '#f2607a' : '#b83a86') : d < 26 * u ? '#ff9a4e' : d < 52 * u ? '#e04a7e' : d < 80 * u ? '#8f2a80' : '#541a66';
        if (run !== was) { if (was) { c.fillStyle = was; c.fillRect(from, y, x - from, 1); } was = run; from = x; }
      }
      return cv;
    });
    const half = Math.ceil(Math.max(mid, L.wide - mid)) + 2, cloth = canvas(half, tall), k = cloth.getContext('2d'); // one half of the curtain: its inner edge is on the left
    for (let x = 0; x < half; x++) { const f = Math.sin(x / (3.1 * u)) + Math.sin(x / (7.3 * u)) * 0.5; k.fillStyle = f > 0.9 ? '#e23a5c' : f > 0.2 ? '#b3203f' : f > -0.7 ? '#85142f' : '#560b22'; k.fillRect(x, 0, 1, tall - Math.round(Math.abs(Math.sin(x / (6 * u))) * 2)); }
    k.fillStyle = '#ffcf5a'; k.fillRect(0, 0, Math.max(1, Math.round(1.2 * u)), tall); for (let x = 0; x < half; x += 2) k.fillRect(x, tall - 4, 1, 3);
    const top = canvas(L.wide, Math.round(15 * u)), g = top.getContext('2d'); // the valance
    for (let x = 0; x < L.wide; x++) { const p = (((x - mid) / (17 * u)) % 1 + 1) % 1, h = (8 + Math.sin(p * Math.PI) * 6) * u, f = Math.sin(p * Math.PI * 5); g.fillStyle = f > 0.3 ? '#c92a4a' : f > -0.4 ? '#98193a' : '#66102a'; g.fillRect(x, 0, 1, h); g.fillStyle = '#ffcf5a'; g.fillRect(x, Math.round(h) - 1, 1, 2); }
    const ball = canvas(21, 21), b = ball.getContext('2d'); for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y <= 106) { b.fillStyle = ['#5a5f8a', '#8f97c4', '#c6cdf0', '#ffffff'][Math.min(3, Math.floor(chance((x >> 1) * 7 + (y >> 1) * 13) * 2.6 + (x + y < -4 ? 1.3 : 0)))]; b.fillRect(x + 10, y + 10, 1, 1); }
    return { rays, cloth, top, ball, cy, fans: [FAN, ARMS].map((r) => stamped(r, { o: '#16061f' }, '#8c2c78')) };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, wide = v.w / v.q, beat = (t - 1400) / BEAT, kick = 1 - ((beat % 1) + 1) % 1, open = inout((t - 60) / 750);
    image(v, L.rays[Math.floor(t / 85) % 6], 0, 0); glow(v, mid, L.cy, 46 * u, '255,240,190', 0.35 + 0.3 * kick);
    for (const s of [-1, 1]) { // two neon stars beside him
      const x = mid + s * 50 * u, y = Math.max(v.roof + 22 * u, hz - 62 * u), on = (Math.floor(beat) + (s > 0 ? 1 : 0)) % 2 === 0, color = on ? '#fff6c8' : '#ff5fb4'; glow(v, x, y, 20 * u, on ? '255,220,120' : '255,80,180', 0.6);
      for (let j = 0; j < 10; j++) { const A = (i) => [-Math.PI / 2 + i / 10 * Math.PI * 2, (i % 2 ? 4.6 : 11) * u], [a, r] = A(j), [b, q] = A(j + 1), x0 = x + Math.cos(a) * r, y0 = y + Math.sin(a) * r, x1 = x + Math.cos(b) * q, y1 = y + Math.sin(b) * q, n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let k = 0; k < n; k++) dot(v, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 2, 2, color); }
    }
    const wall = L.cloth.width, shift = open * 56 * u; // the curtain
    image(v, L.cloth, mid + shift, 0); v.c.save(); v.c.translate(Math.round(mid - shift) * v.q, 0); v.c.scale(-1, 1); v.c.drawImage(L.cloth, 0, v.top, wall * v.q, L.cloth.height * v.q); v.c.restore();
    for (const s of [-1, 1]) for (let y = v.roof + 2 * u, i = 0; y < hz - 4; y += 5.5 * u, i++) { const x = mid + s * (shift + 3.4 * u), on = ((i - Math.floor(t / 110)) % 3 + 3) % 3 === 0; if (open < 0.3) continue; dot(v, x - 1, y - 1, 3, 3, on ? '#fff6c8' : '#8a4a2a'); if (on) glow(v, x, y, 6 * u, '255,220,120', 0.55); } // bulbs that run
    image(v, L.top, 0, Math.max(0, v.roof - 44 * u));
    const bx = mid + 42 * u, by = v.roof + 11 * u; for (let y = 0; y < by - 8; y++) dot(v, bx, y, 1, 1, '#2a1038'); image(v, L.ball, bx - 10, by - 10); for (let k = 0; k < 3; k++) { const a = Math.max(0, Math.sin(t / 190 + k * 2.1)); dot(v, bx - 5 + k * 5, by - 4 + (k * 7) % 9, 1, 1, `rgba(255,255,255,${a})`); } glow(v, bx, by, 18 * u, '225,225,255', 0.35); // mirror ball
    for (const s of [-1, 1]) { const sway = Math.sin(t / 900 + (s > 0 ? 1 : 0)) * 9 * u, x0 = mid + s * 64 * u; for (let k = 0; k < hz; k += 2) { const p = k / hz, half = (1.5 + p * 11) * u; dot(v, x0 + (mid + sway - x0) * p - half, k, half * 2, 2, `rgba(255,246,210,${0.17 * (1 - p * 0.5)})`); } } // two spotlights
  },
  floor(v) { // squares of light that change on each beat
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, grow = y0 + (y1 - y0) * out(v.t / 700), step = Math.floor((v.t - 1400) / BEAT), kick = 1 - (((v.t - 1400) / BEAT) % 1 + 1) % 1, colors = ['255,70,160', '90,220,255', '255,205,80', '170,90,255'], side = (y) => 15 + (y - y0) / (y1 - y0) * 21;
    for (let y = y0; y < grow - 1.5; y += 1.5) {
      const row = Math.floor(((y - y0) / (y1 - y0)) ** 0.62 * 8), next = Math.floor(((y + 1.5 - y0) / (y1 - y0)) ** 0.62 * 8), n = side(y), cols = Math.ceil((v.w / v.px / 2 + 4) / n);
      for (let i = -cols; i < cols; i++) { const lit = chance(i * 5 + row * 11 + step * 3) > 0.5; tile(v, i * n, y, n + 0.5, 1.5, row !== next ? 'rgba(18,4,30,.85)' : `rgba(${lit ? colors[(i * 3 + row + step + 400) % 4] : '40,12,60'},${lit ? 0.45 + 0.35 * kick : 0.7})`); if (row === next) tile(v, i * n, y, 1.5, 1.5, 'rgba(18,4,30,.85)'); }
    }
  },
  front(v) {
    for (let k = 0; k < 20; k++) { const a = v.now / 2600 + k * 0.83, x = Math.sin(a) * (30 + k * 6), y = 20 - ((k * 37 + v.now / 45) % 250); v.c.globalAlpha = v.show * 0.5 * Math.abs(Math.cos(a)); tile(v, x, y, 4, 3, k % 3 ? '#ffffff' : '#ffc4e8'); } // dots of the mirror ball
    v.c.globalAlpha = v.show;
    const y1 = (v.front - v.ground) / v.px, hop = Math.abs(Math.sin((v.t - 1400) / BEAT * Math.PI)), z = 2.5 * v.px, n = Math.ceil(v.w / v.px / 2 / 21) + 1; // the fans
    for (let i = -n; i <= n; i++) {
      const p = out((v.t - 250 - Math.abs(i) * 60) / 450), img = v.L.fans[(i + Math.floor((v.t - 1400) / BEAT / 2) + 99) % 3 ? 1 : 0], x = v.w / 2 + (i * 21 + (chance(i + 60) - 0.5) * 8) * v.px, y = v.ground + (y1 + 14 - chance(i + 20) * 5) * v.px - (hop * (2 + chance(i + 5) * 4)) * v.px + (1 - p) * 40 * v.px;
      v.c.globalAlpha = v.show * p; v.c.drawImage(img, x - img.width / 2 * z, y - img.height * z + 6 * v.px, img.width * z, img.height * z);
      const every = 1500 + chance(i + 33) * 2200, age = (v.t + chance(i + 70) * every) % every; // a picture is taken
      if (v.t > 300 && age < 130) { const X = (x - v.w / 2) / v.px, Y = (y - v.ground) / v.px - 22, a = 1 - age / 130, g = v.c.createRadialGradient(x, v.ground + Y * v.px, 0, x, v.ground + Y * v.px, 34 * v.px); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,220,255,0)'); v.c.fillStyle = g; v.c.fillRect(x - 34 * v.px, v.ground + (Y - 34) * v.px, 68 * v.px, 68 * v.px); for (let j = -4; j <= 4; j++) { tile(v, X + j * 2.5, Y, 2, 2, '#ffffff'); tile(v, X, Y + j * 2.5, 2, 2, '#ffffff'); } }
    }
    v.c.globalAlpha = v.show;
  },
};

// ---- StrongBob: the bottom of the sea. A sunken ship, a whale that passes, jellyfish that light up, a crab that trains, and bubbles everywhere. ----
const FISH = ['o..ooo..', 'oo.oooo.', 'oooolowo', 'oo.oooo.', 'o..ooo..'];
const CRAB = [['kk...............kk', 'kkbbbbbbbbbbbbbbbkk', 'kk.r...........r.kk', '...rr.........rr...', '....r..w...w..r....', '....rr.x...x.rr....', '.....rrrrrrrrr.....', '....rrrrrrrrrrr....', '....rddrrrrrddr....', '.....rrrrrrrrr.....', '....r.r.r.r.r.r....', '...r..r.....r..r...'],
  ['...................', '...................', '.......w...w.......', 'kk.....x...x.....kk', 'kkbbbbbbbbbbbbbbbkk', 'kk.rrrrrrrrrrrrr.kk', '....rrrrrrrrrrr....', '....rrrrrrrrrrr....', '....rddrrrrrddr....', '.....rrrrrrrrr.....', '....r.r.r.r.r.r....', '...r..r.....r..r...']];
const CHEST = [['..................', '..................', '.nnnnnnnnnnnnnnnn.', 'nmmmmmmmggmmmmmmmn', 'nmmmmmmmggmmmmmmmn', 'nnnnnnnnggnnnnnnnn', 'nnnnnnnnggnnnnnnnn', 'nmmmmmmmggmmmmmmmn', 'nmmmmmmmggmmmmmmmn', 'nmmmmmmmmmmmmmmmmn', 'nnnnnnnnnnnnnnnnnn'],
  ['..nnnnnnnnnnnnnn..', '.nmmmmmmggmmmmmmn.', '.nmmmmmmggmmmmmmn.', '.nnnnnnnnnnnnnnnn.', '.n.yyyywyyyyywy.n.', 'nyyywyyyyyywyyyyyn', 'nnnnnnnnggnnnnnnnn', 'nmmmmmmmggmmmmmmmn', 'nmmmmmmmggmmmmmmmn', 'nmmmmmmmmmmmmmmmmn', 'nnnnnnnnnnnnnnnnnn']];
// One bubble on the floor side of the screen: a ring and a point of light.
const bubble = (v, x, y, r, a) => { const n = Math.max(6, Math.round(r * 2.4)); for (let i = 0; i < n; i++) { const k = i / n * Math.PI * 2; tile(v, x + Math.cos(k) * r, y + Math.sin(k) * r, 1.5, 1.5, `rgba(205,244,255,${a})`); } tile(v, x - r * 0.45, y - r * 0.5, r > 5 ? 3 : 1.5, r > 5 ? 3 : 1.5, `rgba(255,255,255,${a})`); };
const sea = {
  bands: ['#1c6f9e', '#1b6897', '#19608f', '#175786', '#154e7c', '#144571', '#133d66', '#12365c', '#113052', '#102a49'], grid: '70,200,235', light: '90,200,230',
  make(L) {
    const { u, mid } = L, tall = L.horizon - L.roof, rise = tall / (86 * u);
    const rocks = layer(L, '#1a5c84', (box) => { for (let x = 0; x < L.wide; x++) { const d = (x - mid) / u; box(x, 0, 1, (26 + Math.sin(d / 13) * 9 + Math.sin(d / 5.1 + 1) * 4 + Math.abs(Math.sin(d / 31)) * 22 + chance(x >> 1) * 2) * u * rise); } });
    // The ship lies on its side. Each point of the picture is turned back to the axes of the ship: X along the hull, Y up the masts.
    const ship = layer(L, '#0e2f4c', (box) => {
      const A = 0.12, cos = Math.cos(A), sin = Math.sin(A);
      for (let sy = 0; sy < tall; sy++) for (let sx = -82 * u; sx < 82 * u; sx++) {
        const dx = sx / u, dy = sy / u / rise + 4, X = dx * cos + dy * sin, Y = -dx * sin + dy * cos, deck = X < -34 ? 38 : X > 50 ? 27 : 20 + Math.abs(X) * 0.05; let color = null;
        if (Y < deck && X > -62 + Y * -0.12 && X < 46 + Y * 0.75) { // the hull, with planks, a hole, windows with light and round holes for the guns
          color = Math.abs(Y - deck) < 1.6 ? '#7a6a58' : Math.floor(Y) % 4 === 0 ? '#1f2c3c' : chance(Math.floor(X / 9) + Math.floor(Y / 4) * 7) > 0.75 ? '#3a3f4a' : '#46454a';
          if (Math.hypot(X - 22, (Y - 9) * 1.2) < 7 + chance(Math.floor(X) + Math.floor(Y) * 3) * 2) color = '#081a2c';
          if (X < -38 && Y > 27 && Y < 34 && ((X % 7) + 7) % 7 < 4) color = '#ffd873';
          if (X > -30 && X < 12 && Math.hypot(((X + 30) % 10) - 5, Y - 13) < 2.2) color = '#ffc85a';
        }
        for (const [at, top] of [[-25, 88], [8, 74], [42, 80]]) { // masts, yards and what is left of the sails
          if (Math.abs(X - at) < 1.1 && Y >= deck && Y < top) color = '#5b4a40';
          for (const yard of [top - 14, top - 36]) { if (Math.abs(Y - yard) < 0.9 && Math.abs(X - at) < 13) color = '#6b574a'; else if (!color && Y < yard && Y > yard - 15 - Math.sin(X * 0.9) * 3 && Math.abs(X - at) < 11.5 && chance(Math.floor(X / 3) * 3 + Math.floor(Y / 4) * 11 + at) > 0.34) color = Math.floor(X) % 5 ? '#8fb1b8' : '#739aa6'; }
        }
        if (color) box(mid + sx, sy, 1, 1, color);
      }
    });
    const W = Math.round(58 * u), H = Math.round(22 * u), whale = canvas(W, H), g = whale.getContext('2d'); // it looks to the right
    for (let x = 0; x < W; x++) { const p = x / W, mh = H * 0.52, half = p < 0.2 ? 0.07 + p * 0.5 : 0.17 + Math.sin(Math.min(1, (p - 0.2) / 0.8) * Math.PI * 0.82) * 0.3, up = mh - half * H * (p < 0.2 ? 1 : 0.86), down = mh + half * H; if (p > 0.985) continue; g.fillStyle = '#0f3f63'; g.fillRect(x, Math.round(up), 1, Math.round(down - up)); g.fillStyle = '#5fa6c2'; const b = mh + half * H * 0.42; if (p > 0.45) { g.fillRect(x, Math.round(b), 1, Math.round(down - b)); if (x % 3 === 0) { g.fillStyle = '#2f7698'; g.fillRect(x, Math.round(b) + 1, 1, Math.round(down - b)); } } }
    g.fillStyle = '#0f3f63'; for (let k = 0; k < 11 * u; k++) { g.fillRect(Math.round(k * 0.55), Math.round(H * 0.5 - (11 * u - k) * 0.85), Math.round(4 * u), 2); g.fillRect(Math.round(k * 0.55), Math.round(H * 0.5 + (11 * u - k) * 0.5), Math.round(4 * u), 2); } for (let k = 0; k < 9 * u; k++) g.fillRect(Math.round(W * 0.62 - k * 0.8), Math.round(H * 0.72 + k * 0.6), Math.round(4 * u), 2);
    g.fillStyle = '#eafcff'; g.fillRect(Math.round(W * 0.86), Math.round(H * 0.5), 2, 1); g.fillStyle = '#04121f'; g.fillRect(Math.round(W * 0.86) + 1, Math.round(H * 0.5), 1, 1);
    const flip = (r) => [...r].reverse().join(''), tints = [{ o: '#ff9d2e', l: '#ffffff', w: '#1a1420' }, { o: '#ffe04a', l: '#3a6fd8', w: '#1a1420' }, { o: '#ff6fa8', l: '#ffd0e2', w: '#1a1420' }];
    return { rocks, ship, whale, fish: tints.map((ink) => [FISH, FISH.map(flip)].map((r) => stamped(r, ink, '#0c2740'))), crab: CRAB.map((r) => stamped(r, { r: '#ef4b3c', d: '#a82c2c', w: '#ffffff', x: '#1a1420', b: '#d4dbe6', k: '#39415a' }, '#170f1e')), chest: CHEST.map((r) => stamped(r, { n: '#5a3018', m: '#9a5a2a', g: '#ffd24a', y: '#ffc62e', w: '#fff6c0' }, '#1a0f14')) };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, wide = v.w / v.q, hot = clamp(1 - (t - 1400) / 900);
    for (let x = 0; x < wide; x += 2) { const y = 3 * u + Math.sin(x / 7 + t / 500) * 1.6 + Math.sin(x / 3.1 - t / 330); dot(v, x, 0, 2, y, 'rgba(170,236,250,.5)'); dot(v, x, y, 2, 1, '#e6fdff'); } // the surface
    image(v, L.rocks, 0, 0);
    const p = ((t + 2600) / 13000) % 1, wx = -62 * u + p * (wide + 66 * u), wy = v.roof + (9 + Math.sin(t / 1400) * 2) * u; image(v, L.whale, wx, wy); // the whale
    glow(v, mid, hz - 20 * u, 80 * u, '110,220,240', 0.28);
    image(v, L.ship, 0, 0);
    for (let i = -3; i < 5; i++) { const a = 0.06 + 0.05 * Math.sin(t / 900 + i * 2), x0 = mid + (i * 24 + Math.sin(t / 2600 + i) * 7) * u; for (let k = 0; k < hz; k += 2) dot(v, x0 - k * 0.32 - 4 * u, k, (6 + k * 0.07) * u, 2, `rgba(200,250,255,${a * (1 - k / hz * 0.8) * 1.6})`); } // light from above
    for (let i = 0; i < 18; i++) { // fish: the scream chases them away, then they come back
      const way = i % 2 ? 1 : -1, img = L.fish[i % 3][way > 0 ? 1 : 0], flee = t < 2200, q = flee ? t / 900 : ((t - 2200) / (5200 + i * 260) + i * 0.13) % 1; if (flee && q > 1.4) continue;
      const x = flee ? mid + way * (14 + chance(i) * 30 + q * 95) * u : way > 0 ? -10 + q * (wide + 20) : wide + 10 - q * (wide + 20), y = v.roof + (6 + chance(i + 30) * 66 * rise_(v) + Math.sin(t / 240 + i) * 1.5) * u; if (!flee && i > 8) continue; image(v, img, x - 5, y);
    }
    for (let i = 0; i < 6; i++) { // jellyfish
      const beat = Math.sin(t / 380 + i * 1.7), x = mid + ([-50, 47, -27, 30, -60, 58][i] + Math.sin(t / 1900 + i * 2) * 4) * u, y = v.roof + ([10, 8, 2, 20, 36, 34][i] * rise_(v) + Math.sin(t / 1100 + i) * 4) * u, r = (4.6 + (i % 3) * 1.1 + beat * 0.5) * u, tint = i % 2 ? '255,130,200' : '190,140,255';
      glow(v, x, y, r * 3.4, tint, 0.3 + 0.5 * hot); for (let j = -2; j <= 2; j++) for (let k = 0; k < 10 * u; k++) dot(v, x + j * r * 0.36 + Math.sin(k / 2.6 - t / 190 + j) * 1.3, y + k, 1, 1, `rgba(${tint},${0.85 * (1 - k / (10 * u))})`);
      for (let d = 0; d <= r; d++) { const half = Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) * (1 + beat * 0.07); dot(v, x - half, y - r + d, half * 2, 1, `rgba(${tint},.9)`); if (d < r * 0.6 && d > 1) dot(v, x - half * 0.55, y - r + d, half * 0.4, 1, 'rgba(255,255,255,.75)'); }
      if (hot && Math.floor(t / 80 + i) % 3 === 0) for (let k = 0; k < 6; k++) dot(v, x + (chance(k + Math.floor(t / 80) * 7) - 0.5) * r * 3.4, y + (chance(k * 3 + Math.floor(t / 80)) - 0.5) * r * 3, 1, 1, '#ffffff');
    }
    for (let i = -Math.ceil(mid / (7 * u)); i * 7 * u < wide - mid; i++) { // weed
      const far = Math.abs(i * 7), h = (far < 44 ? 7 : 20 + chance(i + 5) * 26) * u * out((t + 400) / 900), x0 = mid + (i * 7 + chance(i) * 4) * u; for (let k = 0; k < h; k++) { const x = x0 + Math.sin(k / (8 * u) - t / 520 + i) * 3 * u * (k / h); dot(v, x, hz - k, (2.4 - k / h * 1.4) * u, 1, i % 3 ? '#1f8a5c' : '#2fae62'); if (k % 5 === 2) dot(v, x + (k % 2 ? 2 : -2) * u, hz - k, 2 * u, 1, '#47c973'); }
    }
  },
  floor(v) { // sand, with the moving net of light of the water, corals, and a ring of sand when he lands on his feet
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, len = y1 - y0, grow = y0 + len * out(v.t / 700), edge = v.w / v.px / 2 + 4;
    for (let y = y0; y < grow - 1.5; y += 1.5) { const p = (y - y0) / len; tile(v, -edge, y, edge * 2, 1.5, `rgba(${128 + p * 70 | 0},${146 + p * 34 | 0},${132 - p * 14 | 0},.88)`); }
    for (let i = 0; i < 9; i++) { const y = y0 + len * ((i + 0.5) / 9) ** 1.4; if (y > grow - 3) break; for (let x = -edge; x < edge; x += 3) { const z = 1 + i * 0.25, a = y + Math.sin(x / (9 * z) + i * 2.4) * 1.8 * z; tile(v, x, a, 3, 1.5, 'rgba(96,98,96,.32)'); const b = y + 3 + (Math.sin(x / (13 * z) + v.now / 700 + i) + Math.sin(x / (7 * z) - v.now / 520 + i * 3)) * 2.6 * z; if (b < grow - 2) tile(v, x, b, 3, 1.5, 'rgba(226,255,250,.28)'); } }
    for (const [x0, y, z, color, light] of [[-98, -44, 1, '#ff5f7e', '#ffa9b8'], [-120, -34, 1.2, '#ff9a3c', '#ffd08a'], [102, -46, 1, '#b86cff', '#e0bcff'], [122, -34, 1.3, '#ff5f7e', '#ffa9b8']]) { // corals
      const up = out((v.t - 100) / 600); for (let b = -2; b <= 2; b++) for (let k = 0; k < (24 - Math.abs(b) * 4) * z * up; k += 1.5) { const x = x0 + b * z * (2 + k * 0.28) + Math.sin(k / 4 + b) * 1.5; tile(v, x, y - k, 4.5 * z, 1.5, color); tile(v, x, y - k, 1.5, 1.5, light); }
    }
    for (const [x0, y, c] of [[-62, -52, '#ff8a4a'], [66, 20, '#ff6f61'], [-34, 34, '#ffb24a']]) for (let a = 0; a < 5; a++) for (let k = 0; k < 7; k += 1.5) tile(v, x0 + Math.cos(a * 1.257 - 1.57) * k * 1.3, y + Math.sin(a * 1.257 - 1.57) * k * 0.7, 4 - k * 0.4, 2, c); // starfish
    const ring = (v.t - 170) / 650; if (ring > 0 && ring < 1) for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2, r = 26 + out(ring) * 100, j = chance(i) * 8; tile(v, Math.cos(a) * (r + j), Math.sin(a) * (r + j) * 0.22 - Math.sin(ring * Math.PI) * 7 * chance(i + 9), 4.5, 3, `rgba(244,232,196,${0.85 * (1 - ring)})`); }
  },
  front(v) {
    const put = (img, x, y, z, hop = 0) => { const s = z * v.px, p = out((v.t - 150) / 600), X = v.w / 2 + (x + Math.sign(x) * (1 - p) * 110) * v.px, Y = v.ground + y * v.px; v.c.fillStyle = 'rgba(8,24,40,.45)'; v.c.fillRect(X - img.width * s * 0.4, Y - 1.5 * s, img.width * s * 0.8, 2 * s); v.c.drawImage(img, X - img.width / 2 * s, Y - (img.height - 1) * s - hop * v.px, img.width * s, img.height * s); return [X, Y]; };
    const busy = v.t < 1400, beat = v.t / (busy ? 200 : 620); put(v.L.crab[Math.floor(beat) % 2], -90, 37, 2.1, busy ? Math.abs(Math.sin(beat * Math.PI)) * 4 : 0); // a crab does its presses, faster during the scream
    const open = v.t > 900, [X, Y] = put(v.L.chest[open ? 1 : 0], 92, 40, 2.1, open && v.t < 1060 ? 4 : 0); // a treasure
    if (open) { const R = 44 * v.px, cy = Y - 16 * v.px, g = v.c.createRadialGradient(X, cy, 0, X, cy, R); g.addColorStop(0, `rgba(255,220,90,${0.45 + 0.12 * Math.sin(v.now / 240)})`); g.addColorStop(1, 'rgba(255,220,90,0)'); v.c.fillStyle = g; v.c.fillRect(X - R, cy - R, R * 2, R * 2); for (let k = 0; k < 5; k++) { const a = Math.max(0, Math.sin(v.now / 210 + k * 2.3)); tile(v, 78 + k * 7, 14 - (k * 5) % 9, 3, 3, `rgba(255,255,230,${a})`); } }
    for (let k = 0; k < 20; k++) { // bubbles that rise
      const life = (v.now / (3600 + k % 5 * 700) + k * 0.618) % 1, x = Math.sin(k * 2.4) * 124 + Math.sin(v.now / 430 + k) * 4; bubble(v, x, 44 - life * 300, 1.5 + (k % 5) * 1.3, 0.75 * Math.min(1, Math.sin(life * Math.PI) * 2));
    }
    for (let k = 0; k < 34; k++) { const t = v.t - 200 - k * 36, p = t / 1100; if (p < 0 || p > 1) continue; const a = -Math.PI / 2 + (chance(k) - 0.5) * 2.6, far = out(p) * (50 + chance(k + 7) * 70); bubble(v, -5 + Math.cos(a) * far + Math.sin(t / 130 + k) * 3, -70 + Math.sin(a) * far * 0.8 - p * 50, 2 + chance(k + 3) * 7, 1 - p); } // and all those of the scream
  },
};
const rise_ = (v) => (v.horizon - v.roof) / (86 * v.u); // how much room there is under the title, 1 on a tall phone

// ---- Chun-Legs: a feast of lanterns at dusk. A dragon turns between the pagodas, fireworks burst, and the wooden dummies shake at each kick. ----
const DUMMY = ['.....bbbb.....', '.....lood.....', '.....lood.....', 'aaaa.lood.aaaa', 'cccccloodccccc', '.....lood.....', '.....lood.....', '..aaaloodaaa..', '..cccloodccc..', '.....lood.....', '.....rrrr.....', '.....lood.....', '.....loodaaaa.', '.....loodcccaa', '.....lood..acc', '.....lood...cc', '.....lood.....', '...kkkkkkkk...', '..kkkkkkkkkk..'];
const DRAGON = ['..y......y...', '...yy..yy....', '..yrrrrrr....', '.yrrrrwkrrr..', 'yyrrrrrrrrrrr', '.yrrrrrrrrrkr', '..rrrrrwwwww.', '.yrrrr.......', '..yrrrrrwrr..', '....rrrrrrr..'];
const lanterns = {
  bands: ['#04141c', '#071f2a', '#0a2c39', '#0e3b48', '#164c55', '#2a5f5f', '#527365', '#8b8662', '#cb9c58', '#f5bd66'], grid: '70,225,190', light: '255,150,90',
  make(L) {
    const { u, mid } = L, tall = L.horizon - L.roof;
    const hills = ['#3d6b69', '#22505a'].map((color, n) => layer(L, color, (box) => { // rocks that stand like fingers in the mist
      for (let x = 0; x < L.wide; x++) { const d = (x - mid) / u; let h = 8 - n * 2; for (let i = -22; i < 23; i++) { const c = i * (19 - n * 3) + chance(i + n * 40 + 60) * 11, r = 6 + chance(i + 90 + n * 7) * 6, p = Math.abs(d - c) / r; if (p < 1) h = Math.max(h, (0.3 + chance(i + n * 23 + 130) * 0.42 - n * 0.1) * tall / u * (1 - p ** 3) ** 0.5); } box(x, 0, 1, (h + chance(x >> 1) * 1.2) * u); }
    }));
    const pagoda = (box, x, tiers, w, h) => {
      const step = h * 0.88 / tiers; for (let i = 0; i < tiers; i++) {
        const W = w * (1 - i * 0.6 / tiers), y = i * step, wall = step * 0.58, roof = step * 0.42 + 1;
        box(x - W / 2, y, W, wall, '#6d1d2b'); for (let a = 0; a <= 4; a++) box(x - W / 2 + a / 4 * (W - 1.5), y, 1.5, wall, '#a8323a'); for (let a = 0; a < 4; a++) box(x - W / 2 + (a + 0.3) / 4 * W, y + wall * 0.2, W * 0.11, wall * 0.55, '#ffd27a');
        for (let k = 0; k < roof; k++) { const p = k / roof, half = W / 2 * 0.86 + (W * 0.1 + 4.5 * u) * (1 - p) ** 1.5; box(x - half, y + wall + k, half * 2, 1, k % 3 === 2 ? '#1d5a5c' : '#123c45'); box(x - half, y + wall + k, 1.5, 1, '#e0a93e'); box(x + half - 1.5, y + wall + k, 1.5, 1, '#e0a93e'); }
        const tip = W / 2 * 0.86 + W * 0.1 + 4.5 * u; for (const s of [-1, 1]) for (let k = 0; k < 3.5 * u; k++) box(x + s * (tip + k * 0.5) - 1, y + wall + k * 0.9, 2, 1, '#e0a93e'); // the corners look up
      }
      const top = tiers * step; box(x - u, top, 2 * u, h * 0.06, '#e0a93e'); box(x - 0.5, top, 1, h * 0.12, '#ffe39a');
    };
    const town = layer(L, '#123c45', (box) => {
      for (let i = -Math.ceil(mid / (27 * u)) - 1; i * 27 * u < L.wide - mid + 20 * u; i++) if (Math.abs(i) !== 1 || L.wide > 200 * u) pagoda(box, mid + (i * 27 + 13) * u, 1 + (chance(i + 8) > 0.6 ? 1 : 0), 20 * u, (17 + chance(i + 31) * 10) * u * Math.min(1, tall / (70 * u)));
      pagoda(box, mid - 45 * u, 5, 25 * u, tall * 0.93); pagoda(box, mid + 47 * u, 3, 27 * u, tall * 0.6);
    });
    const lamp = (z) => { const cv = canvas(7 * z, 11 * z), c = cv.getContext('2d'); [['#e0a93e', 2, 0, 3, 1], ['#c22a34', 1, 1, 5, 1], ['#e8403c', 0, 2, 7, 4], ['#ff8a4e', 2, 2, 3, 4], ['#ffd98a', 3, 3, 1, 2], ['#c22a34', 1, 6, 5, 1], ['#e0a93e', 2, 7, 3, 1], ['#e0a93e', 3, 8, 1, 3]].forEach(([k, ...r]) => { c.fillStyle = k; c.fillRect(...r.map((n) => n * z)); }); return cv; };
    return { hills, town, lamp: lamp(1), dummy: stamped(DUMMY, { b: '#5a3a26', l: '#e0ac6c', o: '#bd8246', d: '#85542c', a: '#e0ac6c', c: '#95602f', r: '#d83a3a', k: '#4a3226' }, '#150d14'), head: stamped(DRAGON, { r: '#e2382f', y: '#ffce4a', w: '#fff6dc', k: '#1a0d14' }, '#2a0a16') };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, wide = v.w / v.q, tall = hz - v.roof;
    image(v, L.hills[0], 0, 0); glow(v, mid, hz, 85 * u, '255,190,100', 0.4);
    for (let i = 0; i < 4; i++) { const y = hz - (12 + i * 11) * u, x = mid + (Math.sin(t / 5200 + i * 2) * 26 + (i % 2 ? 24 : -30)) * u; for (let j = 0; j < 3; j++) dot(v, x - (34 - j * 8) * u, y + j, (68 - j * 16) * u, 1, 'rgba(236,226,196,.2)'); } // mist
    image(v, L.hills[1], 0, 0);
    for (let i = 0; i < 5; i++) { // fireworks: many during the kicks, then a few
      const every = t < 2600 ? 900 : 2900, n = Math.floor(t / every + i * 0.2), age = ((t / every + i * 0.2) % 1) * every; if (n < 1 && t < 300 || age > 900) continue;
      const x = mid + (i % 2 ? 1 : -1) * (14 + chance(n * 5 + i) * 48) * u, y = v.roof + (6 + chance(n * 3 + i * 7) * 0.42 * tall / u) * u, p = out(age / 600), a = 1 - age / 900, color = ['255,210,90', '255,110,130', '120,235,255', '170,255,150'][(n + i) % 4]; glow(v, x, y, 20 * u, color, 0.5 * a);
      for (let k = 0; k < 18; k++) { const b = k / 18 * Math.PI * 2, r = (k % 2 ? 15 : 9) * u * p; for (let j = 0; j < 3; j++) dot(v, x + Math.cos(b) * (r - j * 1.6), y + Math.sin(b) * (r - j * 1.6) + p * p * 3 * u, 1, 1, `rgba(${j ? color : '255,255,240'},${a * (1 - j * 0.3)})`); }
    }
    const len = 46, lap = wide + len * 2.1 * u + 30 * u, head = -12 * u + ((t * 0.034 * u + 46 * u) % lap), at = (x) => v.roof + tall * (0.33 + 0.16 * Math.sin(x / (15 * u) - t / 900)); // the dragon
    for (let k = len; k > 0; k--) { const x = head - k * 2.1 * u, y = at(x), r = (k > len - 12 ? 0.9 + (len - k) * 0.2 : 3.2) * u; if (x < -6 || x > wide + 6) continue; blob(v, x, y, r + 1, '#2a0a16'); blob(v, x, y, r, k % 4 < 2 ? '#e2382f' : '#c22a30'); dot(v, x - 1, y + r * 0.3, 2 * u, r * 0.6, '#ffce4a'); if (k % 2) dot(v, x, y - r - 2, 1, 2, '#ffce4a'); if (k % 15 === 6) for (let j = 0; j < 4 * u; j++) dot(v, x + j * 0.5, y + r + j, 2, 1, '#c22a30'); }
    if (head < wide + 16) image(v, L.head, head - 6 * u, at(head) - 6);
    image(v, L.town, 0, 0);
    for (let i = 0; i < 9; i++) { const life = (t / (7200 + i * 500) + i * 0.37) % 1, x = mid + ((i - 4) * 14 + Math.sin(t / 1500 + i) * 3) * u, y = hz - life * (tall + 20 * u); glow(v, x, y, 6 * u, '255,180,90', 0.6 * (1 - life * 0.5)); dot(v, x - 1, y - 2, 3, 3, '#ffc067'); dot(v, x, y, 1, 1, '#fff3c4'); } // lights that fly away
    for (const [x0, x1, y, sag, n] of [[-70, 70, 1, 15, 8], [-74, 74, 12, 24, 9]]) { // strings of lanterns: they light up one after the other
      const X = (p) => mid + (x0 + (x1 - x0) * p) * u, Y = (p) => v.roof + (y + Math.sin(p * Math.PI) * sag * Math.min(1, tall / (70 * u))) * u - 4 * u; for (let k = 0; k <= 140 * u; k++) dot(v, X(k / (140 * u)), Y(k / (140 * u)), 1, 1, '#1a0d18');
      for (let i = 0; i < n; i++) { const p = (i + 0.5) / n, sway = Math.sin(t / 480 + i * 1.3) * 1.2, lit = t > 150 + i * 90; if (lit) glow(v, X(p) + sway, Y(p) + 5, 10 * u, '255,110,60', 0.5); image(v, L.lamp, X(p) - 3 + sway, Y(p) + 1); }
    }
  },
  floor(v) { // a court of stone with a golden ring, and the wind of the kicks
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, len = y1 - y0, grow = y0 + len * out(v.t / 700), edge = v.w / v.px / 2 + 4;
    for (let y = y0; y < grow - 1.5; y += 1.5) {
      const p = (y - y0) / len, row = Math.floor(p ** 0.62 * 8), joint = row !== Math.floor(((y + 1.5 - y0) / len) ** 0.62 * 8), n = 20 + p * 26, k = Math.ceil(edge / n) + 1;
      for (let i = -k; i < k; i++) { const x = (i + (row % 2) / 2) * n; tile(v, x, y, n + 0.5, 1.5, joint ? 'rgba(14,26,34,.85)' : `rgba(${[[70, 92, 98], [82, 104, 106], [62, 84, 92]][Math.floor(chance(i * 7 + row * 13) * 3)].join()},.82)`); if (!joint) tile(v, x, y, 1.5, 1.5, 'rgba(14,26,34,.85)'); }
    }
    if (v.t > 300) for (const [r, color, a] of [[104, '224,169,62', 0.75], [98, '224,169,62', 0.4], [66, '224,60,60', 0.55]]) for (let i = 0; i < 150; i++) { const b = i / 150 * Math.PI * 2, y = Math.sin(b) * r * 0.27 - 4; if (i / 150 < (v.t - 300) / 700 && y < y1 - 2) tile(v, Math.cos(b) * r, y, r > 70 ? 4.5 : 3, 1.5, `rgba(${color},${a})`); }
    for (let i = 0; i < 8; i++) { const b = i / 8 * Math.PI * 2 + 0.39, y = Math.sin(b) * 22 - 4; if (v.t > 700) { tile(v, Math.cos(b) * 82 - 3, y - 1, 7, 3, 'rgba(224,169,62,.65)'); } }
    for (let k = 0; k < 10; k++) { const p = (v.t - k * BLOW) / 520; if (p < 0 || p > 1) continue; for (let i = 0; i < 44; i++) { const b = i / 44 * Math.PI * 2, r = 30 + out(p) * 110; tile(v, Math.cos(b) * r, Math.sin(b) * r * 0.24, 4.5, 1.5, `rgba(170,232,255,${0.5 * (1 - p)})`); } }
  },
  front(v) {
    [[-99, 36, 2.9], [101, 40, 3.1]].forEach(([x, y, z], i) => { // the wooden dummies
      const s = z * v.px, img = v.L.dummy, p = out((v.t - 100 - i * 120) / 500), hit = v.t < BLOWS + 500 ? Math.max(0, 1 - Math.max(0, v.t - BLOWS) / 500) : 0, lean = Math.sin(v.t / 26 + i) * 0.07 * hit, X = v.w / 2 + x * v.px, Y = v.ground + y * v.px;
      v.c.save(); v.c.globalAlpha = v.show * p; v.c.fillStyle = 'rgba(6,14,20,.5)'; v.c.fillRect(X - img.width * s * 0.4, Y - 1.5 * s, img.width * s * 0.8, 2 * s); v.c.translate(X, Y); v.c.rotate(lean); if (i) v.c.scale(-1, 1); v.c.drawImage(img, -img.width / 2 * s, -(img.height - 1) * s, img.width * s, img.height * s); v.c.restore();
      if (hit === 1) for (let k = 0; k < 9; k++) { const q = ((v.t + k * 57) % 460) / 460, dir = (chance(k + Math.floor((v.t + k * 57) / 460) * 9 + i * 50) - 0.5) * 70; tile(v, x + dir * q, y - 34 - Math.sin(q * Math.PI) * 24 + q * 22, 4.5, 1.5, k % 2 ? '#e0ac6c' : '#95602f'); } // splinters
    });
    drift(v, 24, 1, ['#ffb7cf', '#ff8fb4', '#ffe6ee'], { slow: 4400, size: 1.6 }); // petals
  },
};

// ---- Stretch the Dog: a fine morning. The sun, the clouds and the trees all stretch with him, and he stands on his yoga mat. ----
const BONE = ['.ww......ww.', 'wwww....wwww', 'wwwwwwwwwwww', '.wwwwwwwwwww', '.ssssssssss.', 'wwss....ssww', '.ss......ss.'];
const BALL = ['..ggggg..', '.ggggwwg.', 'gggwwgggg', 'ggwggggwg', 'gwggggwgg', 'gwgggwggg', 'dgwggwggd', '.dgwggwd.', '..ddddd..'];
const KENNEL = ['.......rr.......', '......rrrr......', '.....rrRRrr.....', '....rrRRRRrr....', '...rrRRRRRRrr...', '..rrRRRRRRRRrr..', '.rrwwwwwwwwwwrr.', 'rrwwwwkkkkwwwwrr', '..wWWkkkkkkWWw..', '..wwwkkkkkkwww..', '..wWWkkkkkkWWw..', '..wwwkkkkkkwww..', '..wWWkkkkkkWWw..'];
const meadow = {
  bands: ['#1c4a78', '#235f90', '#2f78a6', '#4591b5', '#66abc0', '#8ec3c4', '#b9d8bf', '#dfe6b0', '#f9e49a', '#ffd27a'], grid: '130,230,120', light: '255,235,130',
  make(L) {
    const { u, mid } = L, top = (n, x) => { const d = (x - mid) / u; return [30 + 9 * Math.sin(d / 19 + 0.6) + 5 * Math.sin(d / 8.5), 20 + 8 * Math.sin(d / 25 + 2.6) + 3 * Math.sin(d / 11 + 1), 9 + 5 * Math.sin(d / 31 + 4.4) + 1.5 * Math.sin(d / 9)][n] * u; }; // three rows of hills
    const hills = [['#6fae8d', '#8cc79b', '#62a084'], ['#4b9960', '#78c26b', '#418a57'], ['#3a8448', '#86d05a', '#2f7440']].map(([color, light, dark], n) => layer(L, color, (box) => {
      for (let x = 0; x < L.wide; x++) { const h = top(n, x); box(x, 0, 1, h); if ((x >> 2) % 5 < 2) box(x, 0, 1, h * 0.96, dark); box(x, h - 1.5, 1, 1.5, light); }
      for (let i = 0; i < L.wide / 3; i++) { const x = chance(i + n * 60) * L.wide, y = chance(i + 300 + n * 70) * (top(n, x) - 4); box(x, y, n + 1, 1, i % 6 ? light : n ? ['#ffffff', '#ffe25a', '#ff9ac0'][i % 3] : light); }
    }));
    const trees = [[-58, 1, 22], [-40, 2, 17], [43, 1, 19], [60, 2, 25], [-82, 1, 20], [82, 1, 23], [-105, 2, 19], [104, 1, 18], [-130, 1, 23], [128, 2, 21]].map(([d, n, h], i) => ({ x: mid + d * u, n, y: top(n, mid + d * u), h: h * u, i }));
    return { hills, trees, home: mid + 25 * u, homeY: top(1, mid + 25 * u), kennel: stamped(KENNEL, { r: '#b8342f', R: '#e0574a', w: '#e9c48a', W: '#cfa263', k: '#3a2030' }, '#26401f'), bone: stamped(BONE, { w: '#fffaf0', s: '#d5c7b0' }, '#1f3018'), ball: stamped(BALL, { g: '#d8f03a', w: '#fbffe0', d: '#9cbb1e' }, '#1f3018') };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, tall = hz - v.roof, pull = (s = 0) => Math.sin(t / 620 + s), burst = Math.exp(-t / 420) * Math.sin(t / 70);
    const sx = mid, sy = hz - tall * 0.6, R = (17 + pull() + burst * 5) * u; glow(v, sx, sy, 62 * u, '255,244,170', 0.75);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + t / 9000, n = (i % 2 ? 13 : 20) * u * (1 + 0.35 * pull(i * 1.6)) * out(t / 500); for (let k = 0; k < n; k++) { const z = k < n * 0.5 ? 2 : 1; dot(v, sx + Math.cos(a) * (R + 4 * u + k), sy + Math.sin(a) * (R + 4 * u + k), z, z, '#fff0a0'); } } // the sun
    blob(v, sx, sy, R + 1.5, '#ffc84a'); blob(v, sx, sy, R, '#fff0a8');
    [['#ff8f7a', 66], ['#ffd05e', 63.5], ['#a9e08a', 61], ['#7fc4ee', 58.5]].forEach(([color, r]) => { // a rainbow of rubber: it springs up and wobbles
      const up = out(t / 800), w = Math.exp(-Math.max(0, t - 350) / 520) * Math.sin(t / 62) * 0.16; v.c.globalAlpha = 0.75; for (let i = 0; i < 150; i++) { const a = Math.PI * i / 149; dot(v, sx - Math.cos(a) * r * u * (1 - w * 0.6), hz - Math.sin(a) * Math.min(r * u * 1.5, tall * 0.95 * r / 66) * up * (1 + w), 2 * u, 2.6 * u, color); } v.c.globalAlpha = 1;
    });
    for (let i = 0; i < 7; i++) { // clouds that stretch themselves
      const d = ((i * 47 + t / 260) % 300) - 150, x = mid + d * u, y = v.roof + (2 + (i * 29 % 4) * 8) * u, n = (11 + (i % 3) * 3) * (1 + 0.42 * pull(i * 1.9)) * u, h = 1 - 0.2 * pull(i * 1.9);
      dot(v, x - n, y, n * 2, 4 * u * h, '#ffffff'); dot(v, x - n * 0.62, y - 3 * u * h, n * 0.9, 3 * u * h, '#ffffff'); dot(v, x + n * 0.05, y - 5 * u * h, n * 0.55, 5 * u * h, '#ffffff'); dot(v, x - n * 0.9, y + 4 * u * h, n * 1.7, 1.5 * u, '#cfe6ee');
    }
    const tree = (b) => { // the trunk bends, the top comes after it
      const bend = (0.22 * pull(b.i * 0.2) + burst * 0.5 * (b.i % 2 ? 1 : -1)) * b.h, h = b.h * (1 + 0.16 * pull(b.i * 0.2 + 1.6) + burst * 0.3) * out(t / 400), y0 = hz - b.y + 2; let x = b.x;
      for (let k = 0; k < h; k++) { x = b.x + bend * (k / h) ** 2; dot(v, x, y0 - k, 2 * u, 1, k % 4 ? '#7a4a2c' : '#95603a'); }
      const r = (5 + b.i % 3) * u; for (const [dx, dy, z] of [[-0.7, 0.25, 0.75], [0.75, 0.2, 0.75], [0, -0.35, 1]]) blob(v, x + u + dx * r, y0 - h + dy * r, r * z + 1, '#1f5a35'); for (const [dx, dy, z] of [[-0.7, 0.25, 0.75], [0.75, 0.2, 0.75], [0, -0.35, 1]]) blob(v, x + u + dx * r, y0 - h + dy * r, r * z, '#48ad4e'); blob(v, x + u - r * 0.3, y0 - h - r * 0.6, r * 0.4, '#8fdc62');
    };
    image(v, L.hills[0], 0, 0); L.trees.filter((b) => b.n === 1).forEach(tree);
    image(v, L.hills[1], 0, 0); image(v, L.kennel, L.home, hz - L.homeY - 11); L.trees.filter((b) => b.n === 2).forEach(tree);
    image(v, L.hills[2], 0, 0);
    for (let i = 0; i < 5; i++) { const x = mid + (((i * 61 + t / 45) % 260) - 130) * u, y = v.roof + (12 + i * 7) * u + Math.sin(t / 400 + i) * 2 * u, f = Math.floor(t / 130 + i) % 2; for (const s of [-1, 1]) { dot(v, x + s, y - f, 1, 1, '#22445f'); dot(v, x + s * 2, y - f * 2 + (f ? 0 : 1), 1, 1, '#22445f'); } dot(v, x, y, 1, 1, '#22445f'); } // birds
  },
  floor(v) { // a lawn in stripes, and a yoga mat that rolls out
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, len = y1 - y0, edge = v.w / v.px / 2 + 4, grow = y0 + len * out(v.t / 700);
    for (let y = y0; y < grow - 1.5; y += 1.5) { const p = (y - y0) / len, n = 26 + p * 40, k = Math.ceil(edge / n) + 1, row = Math.floor(p ** 0.6 * 6); for (let i = -k; i < k; i++) tile(v, i * n, y, n + 0.5, 1.5, (i + row) % 2 ? 'rgba(92,178,74,.93)' : 'rgba(74,156,66,.93)'); }
    for (let i = 0; i < 90; i++) { const p = chance(i + 7), y = y0 + p * len, x = (chance(i + 120) - 0.5) * edge * 2, s = Math.sin(v.t / 480 + x / 30) * 1.5; if (y > grow - 4) continue; const flower = i % 5 === 0; tile(v, x, y, 1.5, 3, '#2f7a3a'); tile(v, x + s, y - 3, 1.5, 3, '#a5e36a'); if (flower) { const color = ['#ffffff', '#ffe25a', '#ff8fb8'][i % 3]; tile(v, x - 1.5 + s, y - 4.5, 4.5, 1.5, color); tile(v, x + s, y - 6, 1.5, 4.5, color); tile(v, x + s, y - 4.5, 1.5, 1.5, '#f0902a'); } }
    const far = -19, near = Math.min(20, y1 - 5), roll = out((v.t - 150) / 800); if (v.t < 150) return;
    for (let y = far; y < near + 4; y += 1.5) { const p = (y - far) / (near - far), half = 92 + p * 14, w = half * 2 * roll, rim = p < 0.06 || p > 0.93; tile(v, -half, y, w, 1.5, y > near ? '#3f2566' : rim ? '#a97be0' : (Math.floor(y / 1.5) % 4 ? '#7a4fc0' : '#7148b4')); if (!rim && y <= near) { tile(v, -half + 4, y, 2, 1.5, '#c9a5f2'); if (roll > 0.97) tile(v, half - 6, y, 2, 1.5, '#c9a5f2'); } if (roll < 1) tile(v, -half + w - 4, y - 5 * (1 - roll), 9 * (1 - roll) + 3, 4, '#9268d4'); }
  },
  front(v) {
    const put = (img, x, y, z, kx = 1, ky = 1) => { const s = z * v.px; v.c.drawImage(img, v.w / 2 + x * v.px - img.width / 2 * s * kx, v.ground + y * v.px - img.height * s * ky, img.width * s * kx, img.height * s * ky); }, p = out((v.t - 250) / 450); v.c.globalAlpha = v.show * p;
    tile(v, -113, 37, 34, 4, 'rgba(20,50,24,.45)'); put(v.L.bone, -97, 40, 2.9);
    const b = (v.t / 760) % 1, jump = 4 * b * (1 - b), flat = Math.max(0, 1 - jump * 7); tile(v, 97 - 13 * (1 - jump * 0.4), 37, 26 * (1 - jump * 0.4), 4, 'rgba(20,50,24,.45)'); put(v.L.ball, 97, 40 - jump * 46, 2.7, 1 + flat * 0.25, 1 - flat * 0.25); // the ball never stops
    v.c.globalAlpha = v.show; drift(v, 18, -1, ['#ffffff', '#fffbe0', '#ffffff'], { slow: 5200, size: 1.2 }); // seeds in the wind
  },
};

// ---- Mewtwo-Plate: the inside of his mind. Two giant plates turn in the sky, rocks with weights on them float, and the stones of the floor rise. ----
const DUMBBELL = ['.ooo........ooo.', 'oOOOo......oOOOo', 'oOOOo......oOOOo', 'oOOOossssssoOOOo', 'oOOOoSSSSSSoOOOo', 'oOOOo......oOOOo', 'odddo......odddo', '.ooo........ooo.'];
const KETTLE = ['...ssss...', '..s....s..', '..s....s..', '..S....S..', '..oOOOOo..', '.oOWOOOOo.', 'oOWOOOOOOo', 'oOOOOOOOOo', 'oOOOOOOOdo', '.odOOOOdo.', '..dddddd..'];
const mind = {
  bands: ['#05030f', '#0a0620', '#110a33', '#1b0f4a', '#291462', '#3d1c7d', '#57289a', '#7a38b6', '#a455d2', '#d58cee'], grid: '190,110,255', light: '180,110,255',
  make(L) {
    const { u } = L, tall = L.horizon - L.roof, R = Math.round(Math.min(37 * u, tall * 0.42)), disc = canvas(R * 2 + 1, R * 2 + 1), c = disc.getContext('2d');
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y) / R; if (d > 1) continue; c.fillStyle = d > 0.95 ? '#c58cff' : d > 0.88 ? '#54407f' : d > 0.84 ? '#150e28' : d > 0.42 ? (x + y < -R * 0.7 ? '#3d2f60' : '#2c2248') : d > 0.38 ? '#150e28' : d > 0.16 ? '#443568' : d > 0.1 ? '#a99cc8' : '#0c0718'; c.fillRect(x + R, y + R, 1, 1); }
    const spikes = [['#341a66', '#5a33a0', 34, 1], ['#180c38', '#3c2174', 20, 2]].map(([color, edge, high, n]) => layer(L, color, (box) => { for (let i = 0; i * 7 * u < L.wide + 10; i++) { const x = (i + chance(i + n * 50) * 0.7) * 7 * u, h = (0.35 + chance(i + n * 90) * 0.65) * high * u, half = (3 + chance(i + n * 20) * 3) * u, lean = (chance(i + n * 33) - 0.5) * 0.5; for (let k = 0; k < h; k++) { const w = half * (1 - k / h); box(x + k * lean - w, k, w * 2, 1); box(x + k * lean - w, k, 1, 1, edge); } } }));
    const rock = (w, h, seed) => { const cv = canvas(w, h), g = cv.getContext('2d'); for (let x = 0; x < w; x++) { const p = Math.abs(x / w - 0.5) * 2, d = Math.max(2, h * (1 - p ** 1.6) * (0.7 + chance(seed + (x >> 1)) * 0.3)); g.fillStyle = chance(seed + x) > 0.5 ? '#2b1b52' : '#35226a'; g.fillRect(x, 0, 1, d); g.fillStyle = '#1b1038'; g.fillRect(x, Math.round(d * 0.6), 1, Math.ceil(d * 0.4)); g.fillStyle = '#9d72e6'; g.fillRect(x, 0, 1, 1); } return cv; };
    const ink = { o: '#15101f', O: '#4b4660', d: '#2c2739', s: '#c9c6d8', S: '#86829a', W: '#8e88a8' };
    return { R, disc, spikes, rocks: [0, 1, 2, 3].map((i) => rock(Math.round((16 + i * 3) * u), Math.round((8 + i * 2) * u), i * 31 + 5)), bell: stamped(DUMBBELL, ink, '#c07aff'), kettle: stamped(KETTLE, ink, '#c07aff') };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, tall = hz - v.roof, wide = v.w / v.q, cy = v.roof + tall * 0.44;
    for (let i = 0; i < 70; i++) { const a = 0.3 + 0.7 * Math.abs(Math.sin(t / 700 + i * 1.7)); dot(v, chance(i) * wide, chance(i + 200) * hz * 0.85, 1, 1, `rgba(${i % 4 ? '226,204,255' : '140,240,255'},${a})`); }
    glow(v, mid, cy, 88 * u, '180,80,255', 0.5 + 0.12 * Math.sin(t / 260));
    for (let i = 0; i < 5; i++) { const p = (t / 2600 + i / 5) % 1, r = p * 98 * u, n = Math.round(30 + r * 2.2); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + i, z = r * (1 + 0.05 * Math.sin(a * 6 + t / 300)); dot(v, mid + Math.cos(a) * z, cy + Math.sin(a) * z * 0.8, 1, 1, `rgba(${i % 2 ? '150,235,255' : '226,160,255'},${0.85 * (1 - p) * Math.min(1, p * 5)})`); } } // waves
    for (const s of [-1, 1]) { // the two plates
      const come = out(t / 900), x = mid + s * (44 * u + (1 - come) * 60 * u), y = cy + Math.sin(t / 900 + s) * 2 * u, spin = s * t / (t < 1500 ? 520 : 2600); glow(v, x, y, L.R * 1.5, '190,100,255', 0.45); image(v, L.disc, x - L.R, y - L.R);
      for (let i = 0; i < 3; i++) { const a = spin + i * Math.PI * 2 / 3; blob(v, x + Math.cos(a) * L.R * 0.63, y + Math.sin(a) * L.R * 0.63, L.R * 0.13, '#c58cff'); blob(v, x + Math.cos(a) * L.R * 0.63, y + Math.sin(a) * L.R * 0.63, L.R * 0.13 - 1, '#0c0718'); }
      const strike = Math.floor(t / 130 + s), on = t < 1400 || chance(strike >> 2) > 0.86; if (on) { let bx = x, by = y - s * 4; const a = chance(strike) * Math.PI * 2; bx += Math.cos(a) * L.R; by += Math.sin(a) * L.R; for (let k = 0; k < 16 * u; k++) { bx += Math.cos(a) + (chance(strike + k * 3) - 0.5) * 2.6; by += Math.sin(a) + (chance(strike + k * 7) - 0.5) * 2.6; dot(v, bx, by, k % 3 ? 1 : 2, 1, k % 4 ? '#d9a6ff' : '#ffffff'); } }
    }
    image(v, L.spikes[0], 0, 0);
    [[-72, 0.2, 0], [68, 0.12, 1], [-50, 0.72, 2], [58, 0.7, 3], [-104, 0.5, 1], [102, 0.45, 2], [-140, 0.25, 3], [138, 0.65, 0]].forEach(([d, h, n], i) => { // rocks that float
      const img = L.rocks[n], x = mid + d * u + Math.sin(t / 1700 + i) * 2 * u, y = v.roof + tall * h + Math.sin(t / 800 + i * 1.7) * 2.5 * u + (1 - out((t - i * 60) / 900)) * tall, top = i % 2 ? L.kettle : L.bell; image(v, top, x - top.width / 2, y - top.height + 1); image(v, img, x - img.width / 2, y);
    });
    image(v, L.spikes[1], 0, 0);
  },
  floor(v) { // dark slabs with light between them, waves under him, and stones that rise
    const y0 = (v.hz - v.ground) / v.px, y1 = (v.front - v.ground) / v.px, len = y1 - y0, grow = y0 + len * out(v.t / 700), edge = v.w / v.px / 2 + 4, beat = 0.55 + 0.25 * Math.sin(v.t / 300);
    for (let y = y0; y < grow - 1.5; y += 1.5) {
      const p = (y - y0) / len, row = Math.floor(p ** 0.62 * 6), joint = row !== Math.floor(((y + 1.5 - y0) / len) ** 0.62 * 6), n = 30 + p * 34, k = Math.ceil(edge / n) + 1;
      for (let i = -k; i < k; i++) { const x = (i + (row % 2) / 2) * n; tile(v, x, y, n + 0.5, 1.5, joint ? `rgba(176,96,255,${beat})` : ['rgba(28,18,58,.94)', 'rgba(36,23,72,.94)', 'rgba(31,20,64,.94)'][Math.floor(chance(i * 5 + row * 11) * 3)]); if (!joint) tile(v, x, y, 1.5, 1.5, `rgba(176,96,255,${beat})`); }
    }
    for (let k = 0; k < 4; k++) { const p = (v.t / 1900 + k / 4) % 1; for (let i = 0; i < 84; i++) { const a = i / 84 * Math.PI * 2, y = Math.sin(a) * p * 34 - 4; if (y < y1 - 2) tile(v, Math.cos(a) * p * 138, y, 3, 1.5, `rgba(220,165,255,${0.6 * (1 - p)})`); } }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.25, x = Math.cos(a) * (92 + chance(i) * 26), y = Math.sin(a) * 26 - 2, up = (12 + chance(i + 9) * 24) * out((v.t - i * 30) / 700) + Math.sin(v.t / 500 + i * 2) * 3, z = 8 + chance(i + 40) * 9; tile(v, x - z / 2, y, z, 3, 'rgba(6,3,16,.6)'); tile(v, x - z / 2, y - up - 5, z, 5, '#3a2670'); tile(v, x - z / 2, y - up - 6.5, z, 1.5, '#a67bf0'); tile(v, x - z / 2 + 1.5, y - up, z - 3, 3, '#1b1038'); }
  },
  front(v) {
    [[v.L.bell, -98, 2.6, 0], [v.L.kettle, 103, 2.7, 2]].forEach(([img, x, z, seed]) => { // weights that obey him too
      const s = z * v.px, up = 12 * out(v.t / 700) + Math.sin(v.t / 600 + seed) * 4; tile(v, x - 14, 37, 28, 3, 'rgba(6,3,16,.6)'); v.c.save(); v.c.translate(v.w / 2 + x * v.px, v.ground + (26 - up) * v.px); v.c.rotate(Math.sin(v.t / 800 + seed) * 0.16 + (v.t < 1300 ? Math.sin(v.t / 40) * 0.06 : 0)); v.c.drawImage(img, -img.width / 2 * s, -img.height / 2 * s, img.width * s, img.height * s); v.c.restore();
    });
    drift(v, 26, -1, ['#d9a6ff', '#a56bff', '#9cf0ff'], { slow: 3000, size: 1.2, tail: 1 });
  },
};

export const WORLDS = { city, forge, newyork, war, stadium, street, show, sea, lanterns, meadow, mind };
