// The arrival: animated poster, the dive into the app, and the week being built. All drawn in code.
import { backdrop, glow, poly, BOLT, ease, rgba, tone } from './cutscene.js';
import { THEME } from './config.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function fit(cv) {
  const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, c = cv.getContext('2d');
  cv.width = w * dpr; cv.height = h * dpr;
  return { c, w, h, u: Math.min(w, h * 0.6) * 0.2, reset: () => c.setTransform(dpr, 0, 0, dpr, 0, 0) };
}
function bolt(c, size, color = THEME.accent, blur = 30) {
  glow(c, color, blur); c.fillStyle = color; poly(c, BOLT.map(([x, y]) => [x * size, y * size])); c.fill(); c.shadowBlur = 0;
}
// A crooked line of lightning between two points.
function lightning(c, x1, y1, x2, y2, color, width) {
  c.strokeStyle = color; c.lineWidth = width; glow(c, color, 16); c.beginPath(); c.moveTo(x1, y1);
  for (let i = 1; i < 9; i++) { const k = i / 9, j = (Math.random() - 0.5) * 46; c.lineTo(x1 + (x2 - x1) * k + j, y1 + (y2 - y1) * k + j * 0.4); }
  c.lineTo(x2, y2); c.stroke(); c.shadowBlur = 0;
}

// First page: runs until the canvas leaves the screen.
export function poster(cv) {
  let v = fit(cv), strike = 2200, sparks = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() }));
  const still = calm(), start = performance.now();
  function frame(now) {
    if (!cv.isConnected) return;
    if (cv.clientWidth !== v.w || cv.clientHeight !== v.h) v = fit(cv);
    const { c, w, h, u } = v, t = still ? 4000 : now - start;
    v.reset(); backdrop(c, w, h, t, THEME.accent, THEME.sun);
    for (const p of sparks) { const y = (p.y - t * p.s / 9000) % 1; c.fillStyle = rgba(THEME.accent, 0.5 * p.s); c.fillRect(p.x * w, (y < 0 ? y + 1 : y) * h, 2, 2); }
    if (!still && t > strike && t < strike + 170) lightning(c, w * (0.2 + (strike % 7) / 12), 0, w / 2, h * 0.36 - u, '#ffffff', 2.5);
    if (t > strike + 170) strike = t + 1800 + Math.random() * 2600;
    c.save(); c.translate(w / 2, h * 0.36 + Math.sin(t / 900) * 5); const z = ease((t - 300) / 900); c.scale(z, z);
    bolt(c, u, THEME.accent, 34 + Math.sin(t / 240) * 12); c.restore();
    if (!still) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// A full-screen scene with a flash in the middle: `swap` changes the page behind it at that moment. Tap to skip.
function scene(hit, length, draw, swap, label, chord) {
  if (calm()) { swap(); return Promise.resolve(); }
  return new Promise((done) => {
    const el = document.createElement('div');
    el.className = 'cutscene'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', label);
    el.innerHTML = '<canvas></canvas>'; document.body.append(el);
    const v = fit(el.firstChild), start = performance.now();
    let shift = 0, swapped = false, over = false;
    const turn = () => { if (!swapped) { swapped = true; swap(); el.style.background = 'none'; el.style.pointerEvents = 'none'; } };
    const end = () => { if (over) return; over = true; clearTimeout(guard); turn(); el.remove(); done(); };
    const guard = setTimeout(end, length + 1500); // frames stop when the app is in the background
    function frame(now) {
      if (over) return;
      const t = now - start + shift, p = (t - hit) / (length - hit);
      if (t >= hit) turn();
      if (p >= 1) return end();
      v.reset(); v.c.clearRect(0, 0, v.w, v.h);
      if (p < 0) draw(v, t, t / hit); else burst(v, p);
      requestAnimationFrame(frame);
    }
    el.onclick = () => { shift += Math.max(0, hit - (performance.now() - start + shift)); };
    requestAnimationFrame(frame);
    chord?.();
  });
}
// After the flash: light fades, a ring and shards fly away over the new page.
const shards = Array.from({ length: 70 }, () => ({ a: Math.random() * 6.283, v: 0.35 + Math.random(), s: 2 + Math.random() * 6, c: Math.floor(Math.random() * 3) }));
function burst({ c, w, h }, p) {
  c.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - p * 2.6)})`; c.fillRect(0, 0, w, h);
  c.strokeStyle = rgba(THEME.accent, 1 - p); c.lineWidth = 14 * (1 - p) + 1; c.beginPath(); c.arc(w / 2, h * 0.36, ease(p) * h * 0.75, 0, 7); c.stroke();
  c.globalAlpha = 1 - p;
  for (const b of shards) { const d = ease(p) * b.v * h * 0.6; c.fillStyle = [THEME.accent, THEME.second, '#ffffff'][b.c]; c.fillRect(w / 2 + Math.cos(b.a) * d, h * 0.36 + Math.sin(b.a) * d + p * p * 160, b.s, b.s * 2); }
  c.globalAlpha = 1;
}

// From the poster into the app: the camera flies through the bolt.
export const dive = (swap, sound) => scene(1500, 2500, ({ c, w, h, u }, t, k) => {
  const rush = k * k * k, shake = rush * 9;
  c.translate(Math.sin(t / 13) * shake, Math.cos(t / 11) * shake);
  c.save(); c.translate(w / 2, h * 0.5); c.scale(1 + rush * 1.6, 1 + rush * 1.6); c.rotate(rush * 0.12); c.translate(-w / 2, -h * 0.5);
  backdrop(c, w, h, 4000 + t + rush * 5200, THEME.accent, THEME.sun); c.restore();
  c.save(); c.translate(w / 2, h * 0.36);
  for (let i = 0; i < 60; i++) { // speed lines
    const a = i * 2.399, r = ((i * 37) % 100) / 100, d = (0.12 + ((r + k * k * 2.4) % 1)) * h * 0.8;
    c.strokeStyle = rgba(i % 3 ? '#ffffff' : THEME.accent, Math.min(0.9, k * 1.1) * 0.7); c.lineWidth = 1 + rush * 3; c.beginPath();
    c.moveTo(Math.cos(a) * d, Math.sin(a) * d); c.lineTo(Math.cos(a) * d * (1 + 0.5 * rush + 0.04), Math.sin(a) * d * (1 + 0.5 * rush + 0.04)); c.stroke();
  }
  if (k > 0.45 && Math.floor(t / 70) % 3 === 0) lightning(c, (Math.random() - 0.5) * w * 1.4, -h * 0.4, 0, 0, '#ffffff', 2 + rush * 4);
  const back = k < 0.22 ? 1 - Math.sin(k / 0.22 * Math.PI) * 0.18 : 1; // a small step back before the jump
  bolt(c, u * back * Math.pow(26, Math.max(0, k - 0.3) / 0.7), k > 0.85 ? '#ffffff' : THEME.accent, 30 + rush * 60);
  c.restore();
}, swap, 'Flying into the app', sound && (() => {
  for (let i = 0; i < 9; i++) tone(90 * Math.pow(1.24, i), i * 0.15, 0.22, 'sawtooth', 0.03 + i * 0.006);
  tone(784, 1.5, 1.2, 'sawtooth', 0.08); tone(98, 1.5, 1.4, 'triangle', 0.22);
}));

// The suggested week: seven sparks circle the bolt, then take their place. days: 7 colors, null for rest.
export const buildWeek = (days, swap, sound) => scene(2500, 3500, ({ c, w, h, u }, t, k) => {
  c.fillStyle = '#05060c'; c.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.36, spin = ease(k / 0.5), land = ease((k - 0.5) / 0.3), row = h * 0.6, gap = Math.min(w, 520) / 8;
  c.strokeStyle = rgba(THEME.accent, 0.14); c.lineWidth = 1; for (let i = 1; i < 5; i++) { c.beginPath(); c.arc(cx, cy, u * i * 0.75 * (0.8 + 0.2 * Math.sin(t / 300 + i)), 0, 7); c.stroke(); }
  c.save(); c.translate(cx, cy); c.scale(1 + 0.08 * Math.sin(t / 60) * k, 1 + 0.08 * Math.sin(t / 60) * k); bolt(c, u * (0.5 + 0.5 * spin), THEME.accent, 20 + 50 * k); c.restore();
  if (land > 0) { c.strokeStyle = rgba(THEME.accent, land); glow(c, THEME.accent, 10); c.lineWidth = 2; c.beginPath(); c.moveTo(cx - gap * 3 * land, row); c.lineTo(cx + gap * 3 * land, row); c.stroke(); c.shadowBlur = 0; }
  days.forEach((color, i) => {
    const a = i * 0.8976 + t / 340, r = u * (3.4 - spin * 1.5), own = ease((k - 0.5 - i * 0.035) / 0.22);
    const x = (cx + Math.cos(a) * r) * (1 - own) + (cx + (i - 3) * gap) * own, y = (cy + Math.sin(a) * r * 0.85) * (1 - own) + row * own;
    const col = color || '#4a5170', size = (color ? 15 : 5) * (0.5 + 0.5 * spin);
    if (color && own > 0.98) { lightning(c, cx, cy + u * 0.6, x, y - 16, rgba(color, 0.5), 1.5); }
    for (let j = 1; j < 6 && own < 0.9; j++) { c.fillStyle = rgba(col, 0.25 - j * 0.04); c.beginPath(); c.arc(cx + Math.cos(a - j * 0.09) * r + (x - cx - Math.cos(a) * r), cy + Math.sin(a - j * 0.09) * r * 0.85 + (y - cy - Math.sin(a) * r * 0.85), size, 0, 7); c.fill(); }
    glow(c, col, color ? 24 : 0); c.fillStyle = col; c.beginPath(); c.arc(x, y, size, 0, 7); c.fill(); c.shadowBlur = 0;
  });
  c.fillStyle = '#f1f3fa'; c.textAlign = 'center'; c.font = '800 22px -apple-system, system-ui, sans-serif'; c.fillText('Building your week', cx, h * 0.74);
}, swap, 'Building your week', sound && (() => {
  days.forEach((x, i) => tone(x ? 440 * Math.pow(1.122, i) : 196, 1.3 + i * 0.1, 0.16, 'square', x ? 0.05 : 0.02));
  [523, 659, 784].forEach((f) => tone(f, 2.5, 1.3, 'sawtooth', 0.05)); tone(131, 2.5, 1.4, 'triangle', 0.2);
}));
