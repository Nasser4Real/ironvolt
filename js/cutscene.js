// Short animated scenes for milestones. Everything is drawn in code. Tap to skip.
import { THEME } from './config.js';
const DURATION = 4600, HIT = 1500; // HIT: moment of the big impact

let audio;
export function unlockAudio() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch { /* no sound */ }
}
export const sound = () => audio; // the audio context, once the player has touched the screen
export function tone(freq, at, len, type = 'sawtooth', vol = 0.08) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + len + 0.05);
}
export const beep = () => { tone(880, 0, 0.15, 'square', 0.06); tone(1320, 0.18, 0.25, 'square', 0.06); };
const TUNES = {
  level: [262, 330, 392, 523], rank: [196, 294, 392, 587], skill: [440, 554, 659, 880],
  boss: [110, 104, 98, 392], run: [330, 392, 494, 659], goal: [523, 659, 784, 1047],
};
function music(kind) {
  const n = TUNES[kind];
  n.forEach((f, i) => tone(f, i < 3 ? i * 0.45 : HIT / 1000, i < 3 ? 0.4 : 1.8));
  tone(n[3] / 4, HIT / 1000, 1.6, 'triangle', 0.2);
}

export const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

export function backdrop(c, w, h, t, color, sun = color) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#05060c'); g.addColorStop(0.55, THEME.sky); g.addColorStop(0.56, '#05060c');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const hy = h * 0.56, r = w * 0.34, cy = hy - r * 0.25 + (1 - ease(t / 1600)) * r;
  c.save();
  c.beginPath(); c.rect(0, 0, w, hy); c.clip();
  const s = c.createLinearGradient(0, cy - r, 0, cy + r);
  s.addColorStop(0, rgba(sun, 0.95)); s.addColorStop(1, 'rgba(255,79,154,.7)');
  c.fillStyle = s; c.beginPath(); c.arc(w / 2, cy, r, 0, 7); c.fill();
  c.fillStyle = '#130a24';
  for (let i = 0; i < 7; i++) c.fillRect(0, cy + i * r * 0.15, w, 2 + i * 1.6);
  c.restore();
  c.strokeStyle = rgba(color, 0.45); c.lineWidth = 1.5; c.beginPath();
  for (let i = -12; i <= 12; i++) { c.moveTo(w / 2 + i * 9, hy); c.lineTo(w / 2 + i * w * 0.28, h); }
  for (let i = 0; i < 12; i++) { const z = ((i + (t / 260) % 1) / 12) ** 2.4; const y = hy + z * (h - hy); c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
}
export function glow(c, color, blur) { c.shadowColor = color; c.shadowBlur = blur; }
export function poly(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
export const BOLT = [[0.1, -1], [-0.6, 0.12], [-0.08, 0.12], [-0.22, 1], [0.62, -0.2], [0.1, -0.2]];

// Each scene draws its subject around (0,0); k goes from 0 to 1 before the impact, p after it.
const SUBJECTS = {
  level(c, u, k, p, color) { // a barbell that is loaded plate by plate, then lifted
    c.translate(0, u * (0.35 - ease(p * 2) * 0.75));
    glow(c, color, 18); c.fillStyle = '#e9ecf5'; c.fillRect(-u * 1.25, -u * 0.035, u * 2.5, u * 0.07);
    c.fillStyle = color;
    for (let i = 0; i < 4; i++) {
      const a = ease(k * 4 - i); if (!a) continue;
      const size = u * (0.55 - i * 0.08), x = u * (0.62 + i * 0.13) + (1 - a) * u * 2;
      for (const s of [-1, 1]) { c.globalAlpha = a; c.fillRect(s * x - u * 0.045, -size, u * 0.09, size * 2); }
    }
    c.globalAlpha = 1;
  },
  rank(c, u, k, p, color, t) {
    c.rotate(p ? 0 : (1 - ease(k)) * 4); c.scale(0.4 + 0.6 * ease(k) + p * 0.06, 0.4 + 0.6 * ease(k) + p * 0.06);
    glow(c, color, 26); c.lineWidth = u * 0.07; c.strokeStyle = color; c.fillStyle = '#0b0d16';
    poly(c, Array.from({ length: 6 }, (_, i) => [Math.sin(i * 1.0472) * u * 0.85, -Math.cos(i * 1.0472) * u * 0.85])); c.fill(); c.stroke();
    c.fillStyle = p ? '#fff' : rgba(color, 0.3 + 0.3 * Math.sin(t / 60)); poly(c, BOLT.map(([x, y]) => [x * u * 0.5, y * u * 0.55])); c.fill();
  },
  skill(c, u, k, p, color, t) { // a padlock that shakes and bursts open
    const shake = p ? 0 : Math.sin(t / 22) * k * u * 0.05;
    glow(c, color, 22);
    for (const s of [-1, 1]) {
      c.save(); c.globalAlpha = 1 - ease(p * 1.6); c.translate(shake + s * p * u * 1.6, p * p * u * 1.2); c.rotate(s * p * 2.2);
      c.beginPath(); c.rect(s < 0 ? -u * 2 : 0, -u * 2, u * 2, u * 4); c.clip();
      c.strokeStyle = '#e9ecf5'; c.lineWidth = u * 0.13; c.beginPath(); c.arc(0, -u * 0.25, u * 0.34, Math.PI, 0); c.lineTo(u * 0.34, 0); c.moveTo(-u * 0.34, -u * 0.25); c.lineTo(-u * 0.34, 0); c.stroke();
      c.fillStyle = color; c.fillRect(-u * 0.55, -u * 0.05, u * 1.1, u * 0.8);
      c.restore();
    }
    if (p) { c.globalAlpha = ease(p * 2); c.fillStyle = '#fff'; const z = 0.5 + ease(p * 2) * 0.35; poly(c, BOLT.map(([x, y]) => [x * u * z, y * u * z])); c.fill(); }
  },
  boss(c, u, k, p, color, t) { // a stone giant that cracks and falls apart
    const R = [[-0.35, -0.95, 0.7, 0.5], [-0.7, -0.4, 1.4, 0.75], [-1.05, -0.35, 0.3, 0.95], [0.75, -0.35, 0.3, 0.95], [-0.5, 0.4, 0.4, 0.6], [0.1, 0.4, 0.4, 0.6]];
    const hit = !p && [0.35, 0.6, 0.85].some((x) => k > x && k < x + 0.06);
    c.translate(hit ? Math.sin(t / 12) * u * 0.08 : 0, 0);
    R.forEach(([x, y, w, h], i) => {
      c.save(); c.globalAlpha = 1 - ease(p * 1.2);
      c.translate((x + w / 2) * u * (1 + p * 2.2), (y + h / 2) * u + p * p * u * (1.5 + i * 0.4)); c.rotate(p * (i % 2 ? 3 : -3));
      glow(c, color, hit ? 40 : 10); c.fillStyle = hit ? '#fff' : '#2a2f45'; c.strokeStyle = color; c.lineWidth = 2.5;
      c.beginPath(); c.rect(-w * u / 2, -h * u / 2, w * u, h * u); c.fill(); c.stroke(); c.restore();
    });
    if (!p) { glow(c, '#ff5555', 20); c.fillStyle = '#ff5555'; c.fillRect(-u * 0.22, -u * 0.78, u * 0.14, u * 0.08); c.fillRect(u * 0.08, -u * 0.78, u * 0.14, u * 0.08); }
  },
  run(c, u, k, p, color, t) { // the road to the finish gate
    const z = ease(k) * 0.9 + p * 0.5;
    c.translate(0, u * 0.7); c.scale(0.25 + z, 0.25 + z);
    glow(c, color, 24); c.strokeStyle = color; c.lineWidth = u * 0.08; c.strokeRect(-u, -u * 1.3, u * 2, u * 1.5);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j + Math.floor(t / 200)) % 2 ? '#fff' : '#11131f'; c.fillRect(-u + i * u / 8, -u * 1.3 + j * u / 8, u / 8, u / 8); }
  },
  goal(c, u, k, p, color, t) { // a falling star that lands on the target
    glow(c, color, 18);
    for (let i = 3; i; i--) { c.strokeStyle = i % 2 ? color : '#fff'; c.lineWidth = u * 0.07; c.beginPath(); c.arc(0, 0, u * 0.28 * i * (1 + p * 0.1), 0, 7); c.stroke(); }
    const d = 1 - ease(k); c.translate(d * u * 3, -d * u * 4); c.rotate(t / 300 * d); c.fillStyle = '#fff'; glow(c, '#fff', 30);
    poly(c, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.14 : 0.34; return [Math.sin(i * 0.6283) * u * r, -Math.cos(i * 0.6283) * u * r]; })); c.fill();
  },
};

function playOne({ kind, title, text, sub, color = THEME.accent }, sound) {
  return new Promise((done) => {
    const el = document.createElement('div');
    el.className = 'cutscene';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', `${title}. ${text}`);
    el.style.setProperty('--c', color);
    el.innerHTML = '<canvas></canvas><div class="cut-text"><small></small><h2></h2><p></p></div><span class="cut-skip">Tap to continue</span>';
    el.querySelector('small').textContent = title;
    el.querySelector('h2').textContent = text;
    el.querySelector('p').textContent = sub || '';
    document.body.append(el);
    const cv = el.querySelector('canvas'), c = cv.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(2, devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight, u = Math.min(w, h * 0.6) * 0.27;
    cv.width = w * dpr; cv.height = h * dpr;
    const bits = Array.from({ length: calm ? 0 : 80 }, () => ({ a: Math.random() * 6.283, v: 0.3 + Math.random(), s: 2 + Math.random() * 5, w: Math.random() < 0.4 }));
    const start = performance.now();
    let raf, over = false;
    const end = () => {
      if (over) return;
      over = true; cancelAnimationFrame(raf); clearTimeout(timer); removeEventListener('keydown', end);
      el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 220);
    };
    const timer = setTimeout(end, DURATION + 1500);
    function frame(now) {
      const t = calm ? HIT + 700 : now - start, k = Math.min(1, t / HIT), p = Math.max(0, Math.min(1, (t - HIT) / 1600));
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const boom = t > HIT && t < HIT + 350 && !calm ? (1 - (t - HIT) / 350) * 12 : 0;
      c.translate(Math.sin(t / 9) * boom, Math.cos(t / 7) * boom);
      backdrop(c, w, h, calm ? 2000 : t, color);
      c.save(); c.translate(w / 2, h * 0.36); SUBJECTS[kind](c, u, k, p, color, t); c.restore();
      if (p > 0 && p < 1 && !calm) {
        c.strokeStyle = rgba(color, 1 - p); c.lineWidth = 10 * (1 - p) + 1; c.beginPath(); c.arc(w / 2, h * 0.36, ease(p) * h * 0.6, 0, 7); c.stroke();
        for (const b of bits) { const d = ease(p) * b.v * h * 0.45; c.globalAlpha = 1 - p; c.fillStyle = b.w ? '#fff' : color; c.fillRect(w / 2 + Math.cos(b.a) * d, h * 0.36 + Math.sin(b.a) * d + p * p * 120, b.s, b.s); }
        c.globalAlpha = 1;
      }
      if (boom) { c.fillStyle = `rgba(255,255,255,${boom / 16})`; c.fillRect(-20, -20, w + 40, h + 40); }
      if (!calm) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    el.addEventListener('click', end);
    addEventListener('keydown', end);
    if (sound) music(kind);
  });
}
export async function playScenes(scenes, sound) { for (const s of scenes) await playOne(s, sound); }
