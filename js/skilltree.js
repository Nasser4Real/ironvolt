// The skill tree screen: one sky of stars for each group, the big map with everything.
// The data: TREE and SKY in config.js. A star is lit by real work: the best set of the workouts, or what Past lifts says.
import { TREE, LIKE, STAND_IN, SKY } from './config.js';
import { known, placeOf, isHold } from './tree.js';

const LB = 0.45359237, GROUPS = Object.keys(SKY.colors), LIFTS = SKY.lifts, STARS = LIFTS.bench.kg.m.length;
const title = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ').replace(/\b(Push|Pull|Muscle) Up\b/g, '$1-up').replace(/\b([VL]) Sit\b/, '$1-Sit').replace(/\b(One|Single|Close|Feet|Step) (Arm|Leg|Grip|Elevated|Up)\b(?=.)/g, '$1-$2').replace(/\b(To|The)\b/g, (x) => x.toLowerCase());

// E: the engine. Everything here is pure, so that the tests can use it.
export function createSky(E) {
  // The exercise of the app for a step: itself, or one that feels the same. None: the step is not in the app yet.
  const inApp = (id) => [id, STAND_IN[id], ...Object.keys(LIKE).filter((x) => LIKE[x] === id)].find((x) => x && E.getEx(x)) || null;
  const deep = {}, depth = (b) => (deep[b] ??= Math.max(1, ...[TREE[b].from, TREE[b].and].filter(Boolean).map(([x]) => depth(placeOf(x).b) + placeOf(x).i + 1)));
  const nodes = Object.entries(TREE).flatMap(([b, B]) => B.steps.map(([id, goal], i) => ({ id, ex: inApp(id), goal, b, i, g: B.group, d: depth(b) + i, col: SKY.columns[b], top: i === B.steps.length - 1 && SKY.big.includes(b), ult: !!B.ultimate, also: !i && B.and ? B.and[0] : null, up: i ? B.steps[i - 1][0] : B.from?.[0] || null })));
  for (const [b, L] of Object.entries(LIFTS)) for (let i = 0; i <= STARS; i++) nodes.push({ id: `${b}@${i}`, lift: b, ex: L.ex, b, i, g: 'Lifts', d: i + 1, col: L.col, top: i === STARS, up: i ? `${b}@${i - 1}` : null });
  SKY.clubs.forEach((C, i) => nodes.push({ id: `club@${i}`, club: C, ex: null, b: 'club', i, g: 'Lifts', d: C.at, col: SKY.totalColumn, top: true, up: i ? `club@${i - 1}` : null }));
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n])), at = (id) => byId[id];
  const name = (n) => (n.club ? n.club.name : n.lift ? E.getEx(n.ex).name : n.ex ? E.getEx(n.ex).name : title(n.id));

  // What the person did. Returns { st: { star: { s, n, p, goal } }, total, unit, reach }.
  // s: done, now (open, the one to train), next, far, soon (not in the app yet). n: the best, p: the progress (0 to 1).
  function read(state, { variants, sex, unit = 'kg' } = {}) {
    const u = unit === 'lb' ? 'lb' : 'kg', x = u === 'lb' ? LB : 1, who = sex === 'f' ? 'f' : 'm', skills = {}, st = {};
    const add = (v, n) => { const k = LIKE[v] || v; if (placeOf(v) && n > 0 && !(skills[k]?.n >= n)) skills[k] = { v: k, n }; };
    for (const [id, rec] of Object.entries(state.ex)) if (placeOf(id)) for (const h of rec.history) for (const set of h.sets || []) add(id, isHold(LIKE[id] || id) ? set.s : set.r);
    for (const m of Object.values(variants || {})) if (m?.v) add(m.v, m.n || 1);
    const reach = known(skills), done = (id, goal) => (reach(id) || 0) >= goal;
    for (const [b, B] of Object.entries(TREE)) {
      const open = !B.from || (done(...B.from) && (!B.and || done(...B.and))) || B.steps.some(([id]) => reach(id) > 0), todo = B.steps.map(([id, goal], i) => (at(id).ex && !done(id, goal) ? i : -1)).filter((i) => i >= 0);
      B.steps.forEach(([id, goal], i) => { const n = reach(id) || 0, s = !at(id).ex ? 'soon' : done(id, goal) ? 'done' : open && i === todo[0] ? 'now' : i === todo[open ? 1 : 0] ? 'next' : 'far'; st[id] = { s, n: n === Infinity ? goal : n, p: Math.min(1, n / goal), goal }; });
    }
    // The lifts: the heaviest weight really lifted, for at least one rep.
    const best = {}, tried = {};
    for (const [b, L] of Object.entries(LIFTS)) { best[b] = 0; for (const id of L.any) for (const h of state.ex[id]?.history || []) for (const set of h.sets || []) if (set.r > 0) { tried[b] = true; best[b] = Math.max(best[b], (set.w || 0) / x); }
      best[b] = Math.round(best[b] * 100) / 100; const goals = L[u][who], first = tried[b] ? 1 + goals.findIndex((g) => best[b] < g) : 0;
      for (let i = 0; i <= STARS; i++) { const goal = i ? goals[i - 1] : 0, ok = i ? best[b] >= goal : tried[b]; st[`${b}@${i}`] = { s: ok ? 'done' : i === first ? 'now' : i === first + 1 ? 'next' : 'far', n: best[b], p: i ? Math.min(1, best[b] / goal) : ok ? 1 : 0, goal }; } }
    const total = Math.round(SKY.total.reduce((a, b) => a + best[b], 0) * 100) / 100;
    SKY.clubs.forEach((C, i) => { const goal = C[u][who]; st[`club@${i}`] = { s: total >= goal ? 'done' : !i || st[`club@${i - 1}`].s === 'done' ? 'next' : 'far', n: total, p: Math.min(1, total / goal), goal }; });
    const count = (list) => { const l = list.filter((n) => st[n.id].s !== 'soon'); return [l.filter((n) => st[n.id].s === 'done').length, l.length]; };
    return { st, total, best, unit: u, reach, count };
  }
  return { nodes, at, name, read, groups: GROUPS };
}
// The place of a star on the big map, around the middle (0, 0): taller than wide, like a phone.
export const spot = (n) => { const a = (-90 + GROUPS.indexOf(n.g) * 72 + (n.col - .5) * 70) * Math.PI / 180, r = 210 + (n.d + (n.g === 'Lifts' ? 1.6 : 0)) * 128; // the lifts start further out: seven columns side by side
  return [Math.cos(a) * r, Math.sin(a) * r * 1.6]; };

// ---------- drawing ----------
// X: { K: the sky, R: what K.read gave, pic(star, move): its picture, esc, w and h: the screen, top and bottom: the height of the bars over it }
const color = (n) => SKY.colors[n.g];
export const SAYS = { done: 'done', now: 'open now', next: 'next', far: 'locked', soon: 'coming soon' };
export const goalText = (n, goal, unit) => (n.lift ? (n.i ? `${LIFTS[n.lift].added ? '+' : ''}${goal} ${unit}` : 'Any weight') : n.club ? `${goal} ${unit}` : isHold(n.id) ? `${goal} seconds` : `${goal} ${goal === 1 ? 'rep' : 'reps'}`);
const button = ({ K, esc }, n, x, cls, px, py, inner, label) => `<button class="sk-n ${cls} ${n.top ? 'k-end' : ''} ${n.ult ? 'k-ult' : ''}" data-a="star" data-id="${n.id}" data-s="${x.s}" style="left:${px.toFixed(1)}px;top:${py.toFixed(1)}px;--c:${color(n)};--p:${x.p}" aria-label="${esc(K.name(n))}${n.lift && n.i ? ` ${x.goal}` : ''}, ${SAYS[x.s]}">${inner}${label ? `<span class="sk-tag">${label}</span>` : ''}</button>`;
const line = (d, s, n, thin) => `<path d="${d}" style="--c:${color(n)}" class="${{ done: 'lit', now: 'go' }[s] || ''}${thin ? ' thin' : ''}"/>`;
const whole = (name) => name.replace(/-(ups?|sit)\b/gi, '\u2011$1'); // "Push-up" stays on one line
const straight = ([a, b], [c, d]) => `M${a.toFixed(1)} ${b.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}`;
const crownNeeds = (n) => (n.i ? [`club@${n.i - 1}`] : SKY.total.map((b) => `${b}@1`));
const tall = (list) => Math.max(...list.map((n) => n.d));

// One sky: the first steps at the bottom, the hardest skills at the top.
export function starsHtml(X, g) {
  const { K, R, w, esc } = X, L = K.nodes.filter((n) => n.g === g), max = tall(L), lifts = g === 'Lifts', room = X.top + X.bottom + 58, H = Math.max(X.h, room + max * (lifts ? 56 : 46)), step = Math.min(92, (H - room) / max), floor = H - X.bottom - 12, side = lifts ? 21 : 24;
  const at = (n) => [side + n.col * (w - side * 2) + (lifts ? 0 : Math.sin(n.d * 2.3 + n.b.length) * 5), floor - n.d * step + (lifts ? 0 : Math.cos(n.d * 1.7 + n.b.length * 2) * 6)], s = (id) => R.st[id].s, from = (id, n) => (s(id) === 'done' && (n.ult || n.club) ? 'done' : s(n.id));
  const lines = L.map((n) => { const p = at(n); if (n.club) return crownNeeds(n).map((id) => line(straight(at(K.at(id)), p), from(id, n), n, true)).join('');
    const up = n.up ? K.at(n.up) : null, two = n.also && K.at(n.also);
    return line(straight(up ? at(up) : [p[0], floor], p), up ? from(up.id, n) : s(n.id), n) + (!two ? '' : two.g === g ? line(straight(at(two), p), from(two.id, n), n) : line(straight([p[0], p[1] + 34], p), from(two.id, n), two)); }).join('');
  const boss = L.filter((n) => n.top && !n.club && n.ex).sort((a, b) => b.d - a.d)[0], tag = (n) => (n.club ? `${n.club.name.split(' ')[0]}<br>${R.st[n.id].goal}` : n.lift ? (n.i ? R.st[n.id].goal : whole(SKY.lifts[n.lift].short) + (SKY.lifts[n.lift].added ? `<br>+${R.unit}` : '')) : n.top ? whole(esc(K.name(n))) : '');
  return `<div class="sk-stage" style="height:${H}px;--c:${SKY.colors[g]}">${boss ? `<span class="sk-ghost" style="top:${X.top + 60}px">${X.pic(boss)}</span>` : ''}<svg class="sk-links" width="${w}" height="${H}" aria-hidden="true">${lines}</svg><i class="sk-floor" style="top:${floor}px"></i>
    ${L.map((n) => button(X, n, R.st[n.id], `sk-star ${n.lift ? (n.i ? 'k-side' : 'k-low') : n.club ? 'k-crown' : ''}`, ...at(n), '<i></i>', tag(n))).join('')}
    ${L.filter((n) => n.also && K.at(n.also).g !== g).map((n) => { const o = K.at(n.also), [x, y] = at(n); return `<button class="sk-gate" data-a="star" data-id="${o.id}" data-s="${s(o.id)}" style="left:${Math.min(w - 104, Math.max(70, x)).toFixed(1)}px;top:${(y + 34).toFixed(1)}px;--c:${color(o)}">${o.g}: ${esc(K.name(o))}</button>`; }).join('')}</div>`;
}
// Everything at once, around YOU. The size of the map and its middle: `box` (the camera uses it).
export function mapBox(K) {
  const P = K.nodes.map(spot), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), pad = 110;
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}
export const inner = (n, X, x, move) => `<span class="sk-f">${n.club ? '<i class="sk-crown"></i>' : x.s === 'soon' ? '<i class="sk-soon">?</i>' : X.pic(n, move)}</span>`;
export function mapHtml(X) {
  const { K, R, esc } = X, B = mapBox(K), at = (n) => { const [x, y] = spot(n); return [x - B.x, y - B.y]; }, me = [-B.x, -B.y], s = (id) => R.st[id].s, from = (id, n) => (s(id) === 'done' && (n.ult || n.club) ? 'done' : s(n.id));
  const lines = K.nodes.map((n) => { const p = at(n), up = n.up && K.at(n.up); return n.club ? crownNeeds(n).map((id) => line(straight(at(K.at(id)), p), from(id, n), n, true)).join('') : line(straight(up ? at(up) : me, p), up ? from(up.id, n) : s(n.id), n) + (n.also ? line(straight(at(K.at(n.also)), p), from(n.also, n), n) : ''); }).join('');
  return `<div class="sk-stage" style="width:${B.w.toFixed(0)}px;height:${B.h.toFixed(0)}px"><svg class="sk-links" width="${B.w.toFixed(0)}" height="${B.h.toFixed(0)}" aria-hidden="true">${lines}</svg><span class="sk-you" style="left:${me[0]}px;top:${me[1]}px">YOU</span>
    ${K.nodes.map((n) => button(X, n, R.st[n.id], 'sk-orb', ...at(n), inner(n, X, R.st[n.id]), whole(n.lift && n.i ? `${SKY.lifts[n.lift].short} ${goalText(n, R.st[n.id].goal, R.unit)}` : esc(K.name(n))))).join('')}</div>`;
}
// The small map of the Body page: only its lights.
export function mapDots(K, R) {
  const B = mapBox(K), f = (v) => v.toFixed(0);
  return `<svg class="sk-dots" viewBox="${f(B.x)} ${f(B.y)} ${f(B.w)} ${f(B.h)}" aria-hidden="true">${K.nodes.map((n) => { const [x, y] = spot(n), up = n.up && K.at(n.up), [a, b] = up ? spot(up) : [0, 0], lit = R.st[n.id].s === 'done'; return n.club ? '' : `<path d="M${f(a)} ${f(b)}L${f(x)} ${f(y)}" stroke="${lit ? color(n) : '#3a4061'}" stroke-width="${lit ? 16 : 9}"/>`; }).join('')}${K.nodes.map((n) => { const [x, y] = spot(n), s = R.st[n.id].s; return `<circle cx="${f(x)}" cy="${f(y)}" r="${s === 'done' ? 38 : s === 'now' ? 34 : 20}" fill="${s === 'done' ? color(n) : s === 'now' ? '#07080d' : '#4b5175'}"${s === 'now' ? ` stroke="${color(n)}" stroke-width="14"` : ''}/>`; }).join('')}<circle r="70" fill="#fff"/></svg>`;
}
// The night sky behind.
export function night(c) {
  const w = c.clientWidth, h = c.clientHeight; c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const g = x.createRadialGradient(w, h * 1.7, 40, w, h * 1.4, h * 1.4); g.addColorStop(0, '#33103f'); g.addColorStop(1, '#0a0716'); x.fillStyle = g; x.fillRect(0, 0, w * 2, h * 2);
  for (let i = 0; i < 150; i++) { x.fillStyle = `rgba(210,215,255,${.12 + R() * .4})`; const z = R() > .9 ? 4 : 2; x.fillRect(Math.round(R() * w) * 2, Math.round(R() * h) * 2, z, z); }
}

// ---------- the big map under the fingers ----------
// One finger moves, two fingers zoom, the wheel zooms. Far away a tap comes closer: the stars are too small for a finger.
const NEAR = .42, CLOSE = .85;
export function mapHands(v, box, cam, still) {
  const stage = v.querySelector('.sk-stage'), P = new Map(); let way = 0, moved = false, timer;
  const size = () => [v.clientWidth, v.clientHeight - (+v.dataset.bottom || 0), +v.dataset.top || 0], all = () => { const [w, h, t] = size(); return Math.min(w / box.w, (h - t) / box.h); };
  const place = (soft) => { clearTimeout(timer); stage.style.transition = soft && !still ? 'transform .35s ease-out' : ''; if (soft) timer = setTimeout(() => { stage.style.transition = ''; }, 400);
    const [w, h, t] = size(), keep = (at, len, lo, hi) => (len <= hi - lo ? (lo + hi - len) / 2 : Math.min(lo + (hi - lo) / 2, Math.max(hi - len - (hi - lo) / 2, at))); // never lose the map
    cam.x = keep(cam.x, box.w * cam.z, 0, w); cam.y = keep(cam.y, box.h * cam.z, t, h);
    stage.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`; v.dataset.zoom = cam.z < NEAR ? 'far' : cam.z < .62 ? 'mid' : 'near'; };
  const look = (x, y, z, soft) => { const [w, h, t] = size(); Object.assign(cam, { z, x: w / 2 - x * z, y: (h + t) / 2 - y * z, set: true }); place(soft); };
  const zoomAt = (px, py, f, soft) => { const z = Math.min(1.6, Math.max(all(), cam.z * f)), k = z / cam.z; Object.assign(cam, { x: px - (px - cam.x) * k, y: py - (py - cam.y) * k, z }); place(soft); };
  const pos = (e) => { const r = v.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const whole = (soft) => look(box.w / 2, box.h / 2, all(), soft);
  v.onpointerdown = (e) => { if (!P.size) { moved = false; way = 0; } P.set(e.pointerId, pos(e)); };
  v.onpointermove = (e) => {
    const a = P.get(e.pointerId); if (!a) return; const b = pos(e); way += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (way > 8 && !moved) { moved = true; for (const id of P.keys()) try { v.setPointerCapture(id); } catch { /* the finger is gone */ } }
    const other = [...P].find(([id]) => id !== e.pointerId)?.[1]; P.set(e.pointerId, b);
    if (!other) { cam.x += b[0] - a[0]; cam.y += b[1] - a[1]; place(); } else zoomAt(other[0], other[1], Math.hypot(b[0] - other[0], b[1] - other[1]) / (Math.hypot(a[0] - other[0], a[1] - other[1]) || 1));
  };
  v.onpointerup = v.onpointercancel = v.onpointerleave = (e) => { P.delete(e.pointerId); };
  v.onwheel = (e) => { e.preventDefault(); zoomAt(...pos(e), Math.exp(-e.deltaY * .002)); };
  v.addEventListener('click', (e) => { // before the buttons of the map
    if (!e.detail) return; // from the keyboard: the button itself
    if (moved) return e.stopPropagation();
    if (cam.z < NEAR) { e.stopPropagation(); const [x, y] = pos(e); look((x - cam.x) / cam.z, (y - cam.y) / cam.z, CLOSE, true); }
  }, true);
  if (cam.set) place(); else whole();
  return { whole: () => whole(true), zoom: (f) => { const [w, h, t] = size(); zoomAt(w / 2, (h + t) / 2, f, true); }, look: (x, y, z = CLOSE) => look(x - box.x, y - box.y, z, true) };
}
