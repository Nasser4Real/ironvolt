// The sceneries that replace the sunset in the war cry of a boss: a burning city, a foundry, a jungle, a battlefield, a stadium.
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

// ---- Bench Kong: a jungle in the evening. A volcano wakes up, parrots fly away, leaves fall. ----
const PARROT = [['rr.....rr', '.rrr.rrr.', '..ybbby..', '....b....', '....y....'], ['.........', '....y....', '..rbbbr..', '.rr.b.rr.', 'rr..y..rr']];
const jungle = {
  bands: ['#04120f', '#071d19', '#0b2b24', '#113b2d', '#1d4f35', '#34673a', '#5b8241', '#8e9c4a', '#c6b255', '#f6cf6c'], grid: '110,230,110', light: '70,170,80',
  make(L) {
    const { u, mid } = L;
    const peak = { x: mid + 40 * u, h: Math.min(72 * u, L.horizon - L.roof - 4 * u) };
    const volcano = layer(L, '#33283c', (box) => { for (let y = 0; y < peak.h; y++) { const k = 1 - y / peak.h, half = (6 + k ** 1.5 * 54) * u, rough = Math.round(chance(y) * 2); box(peak.x - half - rough, y, half * 2 + rough, 1); box(peak.x - half * 0.95 - rough, y, half * 0.5, 1, '#4b3a50'); if (chance(y + 60) > 0.5) box(peak.x + half * (chance(y) - 0.3), y, 3 * u, 1, '#261d30'); } });
    const trees = layer(L, '#1d4a34', (box, c) => {
      const crowns = (color, low, size, n) => { c.fillStyle = color; for (let i = 0; i < n; i++) { const x = chance(i + size) * L.wide, r = (size + chance(i + 30) * size * 0.7) * u; for (let d = -r; d <= r; d++) { const half = Math.sqrt(r * r - d * d); box(x - half, low * u + d, half * 2, 1); } } box(0, 0, L.wide, low * u); };
      const n = Math.round(L.wide / u / 5); crowns('#2a6040', 14, 7, n); crowns('#174232', 8, 7, n);
      c.fillStyle = '#06170f';
      const palm = (x, h, lean) => { // a trunk that bends, then leaves that hang
        let px = x; for (let y = 0; y < h; y++) { px = x + lean * (y / h) ** 2 * u; box(px, y, (y % 4 ? 3 : 4) * u * (1 - y / h * 0.35), 1); }
        for (let i = 0; i < 9; i++) { const a = Math.PI * (0.02 + i / 8 * 0.96); let fx = px + u, fy = h, vy = Math.sin(a) * 1.1; for (let k = 0; k < 24 * u; k++) { fx += Math.cos(a) * 0.95; fy += vy; vy -= 0.075 / u; box(fx, fy - (k % 3) * u, 1, (1 + (k % 2) * Math.sin(k / (24 * u) * Math.PI) * 3.4) * u); } }
      };
      palm(mid - 64 * u, 46 * u, 9); palm(mid + 62 * u, 40 * u, -8);
      for (let x = mid - 110 * u, i = 0; x > -20; x -= 34 * u, i++) palm(x, (36 + chance(i) * 26) * u, 8); for (let x = mid + 100 * u, i = 0; x < L.wide + 20; x += 34 * u, i++) palm(x, (36 + chance(i + 5) * 26) * u, -8);
      for (let x = 0; x < L.wide; x++) box(x, 0, 1, (4 + chance(x) * 5 + Math.sin(x / 7) * 2) * u);
    });
    return { peak, volcano, trees, birds: ['r', 'y', 'b'].map((_, i) => PARROT.map((r) => stamped(r, [{ r: '#e8343c', y: '#ffd23f', b: '#2f7de0' }, { r: '#2fa8f0', y: '#ffe070', b: '#f0b429' }, { r: '#39c45a', y: '#ff5a4a', b: '#f2e14a' }][i]))) };
  },
  behind(v) {
    const { t, u, mid, horizon: hz, L } = v, { x: px, h: ph } = L.peak, top = hz - ph, blow = clamp(t / 250);
    const sy = Math.max(hz - 64 * u, v.roof + 17 * u); glow(v, mid - 38 * u, sy, 40 * u, '255,226,130', 0.5); blob(v, mid - 38 * u, sy, 15 * u, '#ffdf86'); blob(v, mid - 38 * u, sy, 13 * u, '#fff3bd');
    for (let k = 0; k < 13; k++) { const life = (t / 4200 + k / 13) % 1; if (t < life * 4200 * 0.5) continue; blob(v, px + Math.sin(life * 6 + k) * 3 * u - life * 26 * u, top - life * 62 * u, (5 + life * 15) * u, `rgba(${62 - life * 20 | 0},${44 - life * 8 | 0},58,${0.75 * (1 - life)})`); } // smoke
    glow(v, px, top, 46 * u, '255,110,40', (0.6 + 0.15 * Math.sin(t / 140)) * blow);
    image(v, L.volcano, 0, 0);
    for (let i = 0; i < 3; i++) { const len = ph * [0.75, 0.5, 0.9][i] * out((t - 200 - i * 250) / 1800); for (let y = 0; y < len; y++) { const x = px + ([-3, 1, 4][i] + [-0.42, 0.05, 0.5][i] * y * (0.5 + y / ph * 0.6) + Math.sin(y / 5 + i * 2) * 1.4) * 1; dot(v, x, top + y, 2 * u + 1, 1, ((y - Math.floor(t / 110) + i * 3) % 7 + 7) % 7 < 2 ? '#ffe48a' : '#ff7a24'); } } // lava on its sides
    for (let k = 0; k < 26; k++) { // what it throws in the air. Less when he waits.
      const life = (t / 1500 + k * 0.618) % 1, big = t < 2600; if (t < life * 1500 || (!big && k % 3)) continue;
      const dir = (chance(k) - 0.5) * 70 * u, up = (big ? 34 : 20) * (0.5 + chance(k + 9) * 0.7) * u, y = top - up * 4 * life * (1 - life) + life * life * 16 * u;
      dot(v, px + dir * life, y, k % 3 ? 1 : 2, k % 3 ? 1 : 2, life < 0.4 ? '#ffe48a' : life < 0.75 ? '#ff9a2e' : '#d9441c');
    }
    image(v, L.trees, 0, 0);
    for (let i = 0; i < 12; i++) { // parrots
      const stay = i < 2, p = t / 2600 - chance(i + 2) * 0.3; if (p < 0 || (!stay && p > 1)) continue;
      const a = -Math.PI * (0.08 + chance(i + 50) * 0.84), far = p * 105 * u, x = stay ? mid + Math.sin(t / 2600 + i * 3) * 58 * u : mid + Math.cos(a) * far, y = stay ? v.roof + (12 + i * 12 + Math.sin(t / 700 + i) * 4) * u : hz - 16 * u + Math.sin(a) * far; image(v, L.birds[i % 3][Math.floor(t / 110 + i) % 2], x - 5, y);
    }
    for (let i = 0; i < 8; i++) { // lianas
      const side = i % 2 ? 1 : -1, x0 = mid + side * (v.w / v.q / 2 - (2 + (i >> 1) * 5) * u), len = (v.roof + [34, 12, 22, 4][i >> 1] * u) * out(t / 900 - i * 0.04);
      for (let y = 0; y < len; y++) { const x = x0 + Math.sin(t / 1300 + i + y / 40) * 2 * u * y / len + Math.sin(y / 9 + i) * 1.5; dot(v, x, y, 1 + (i % 2), 1, '#0b2a18'); if (y % 7 === i % 7) dot(v, x + (y % 2 ? 1 : -3), y, 3, 2, '#2f7a3c'); }
    }
  },
  floor(v) { // plants push through the floor
    for (let i = 0; i < 22; i++) {
      const p = out((v.t - 150 - i * 45) / 700); if (!p) continue;
      const side = i % 2 ? 1 : -1, x = side * (94 + chance(i) * 36), y = -62 + (i / 22) * 100, n = 5 + i % 3;
      for (let k = 0; k < n; k++) { const a = (k / (n - 1) - 0.5) * 2, tall = (12 + chance(i * 7 + k) * 13) * p * (1 + i / 40), sway = Math.sin(v.now / 800 + i + k) * 1.5; for (let j = 0; j < tall; j += 1.5) { const f = j / tall; tile(v, x + a * 11 * f * f * 1.2 + a * 3 + sway * f, y - j * (1 - Math.abs(a) * f * 0.45), f < 0.6 ? 3 : 1.5, 1.5, k % 2 ? '#1f6b35' : f > 0.6 ? '#5fc24f' : '#2f8a3f'); } }
      if (i % 5 === 0) { tile(v, x - 3, y - 15 * p, 6, 6, '#ff4f8a'); tile(v, x - 1, y - 13.5 * p, 2, 2, '#ffe070'); }
    }
  },
  front(v) {
    drift(v, 18, 1, ['#4faa48', '#8cc24a', '#d8a83a'], { slow: 4600, size: 1.6, tail: 1 });
    for (let k = 0; k < 9; k++) { const a = Math.max(0, Math.sin(v.now / 600 + k * 1.9)); v.c.globalAlpha = v.show * a; tile(v, Math.sin(v.now / 2300 + k * 2) * 118, -30 - k * 14 + Math.sin(v.now / 900 + k) * 8, 2, 2, '#f4ff8a'); } v.c.globalAlpha = v.show; // fireflies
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

export const WORLDS = { city, forge, jungle, war, stadium };
