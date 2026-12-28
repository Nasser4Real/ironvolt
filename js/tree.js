// The logic of the skill tree (its data: TREE in config.js): one step easier, one step harder, what the person can do now.
import { TUNING, TREE, LIKE, HOLDS, STAND_IN } from './config.js';

const PLACE = {}; for (const [b, B] of Object.entries(TREE)) B.steps.forEach(([id, goal], i) => { PLACE[id] = { b, i, goal }; });
const real = (id) => LIKE[id] || id;
export const placeOf = (id) => PLACE[real(id)] || null;
// The way to a branch: the steps of the branches before it, up to where it starts, then its own. [exercise, goal, branch]
export function pathOf(b) { const B = TREE[b], up = B.from && PLACE[B.from[0]]; return [...(up ? pathOf(up.b).slice(0, pathOf(up.b).findIndex(([x]) => x === B.from[0]) + 1).map(([x, g, p]) => [x, x === B.from[0] ? Math.min(g, B.from[1]) : g, p]) : []), ...B.steps.map(([x, g]) => [x, g, b])]; }

// The second road of an ultimate skill (`and`), up to the step that it asks.
function otherRoad(b) { const A = TREE[b].and, p = A && PLACE[A[0]]; if (!p) return []; const way = pathOf(p.b); return way.slice(0, way.findIndex(([x]) => x === A[0]) + 1).map(([x, g, q]) => [x, x === A[0] ? A[1] : g, q]); }

// What the person can do. skills: { anything: { v: exercise, n: best reps or seconds } }, one per branch.
// Returns the reps or seconds of an exercise: a number (Infinity: far behind them), 0 not yet, undefined: nothing known.
export function known(skills) {
  const best = {}; for (const m of Object.values(skills || {})) { const p = m?.v && placeOf(m.v); if (p && !(best[p.b]?.i >= p.i)) best[p.b] = { i: p.i, n: m.n || 1 }; }
  const behind = {}; for (const b of Object.keys(best)) for (const [x, g, p] of [...pathOf(b), ...otherRoad(b)]) if (p !== b && !(behind[p]?.i > PLACE[x].i)) behind[p] = { i: PLACE[x].i, n: Math.max(behind[p]?.i === PLACE[x].i ? behind[p].n : 0, g) }; // a branch is open: at least what opens it is done
  return (id) => { const p = placeOf(id); if (!p) return undefined; const m = best[p.b]; const h = behind[p.b]; return !m ? (!h || h.i < p.i ? undefined : h.i > p.i ? Infinity : h.n) : p.i < m.i ? Infinity : p.i === m.i ? m.n : 0; };
}

// The step to train now in a branch: the hardest one that is open, among the ones that are possible (can: equipment).
// Nothing known: the start of the branch. Same answer as E.variantNow, so that a skill of the plans can use it.
export function stepNow(b, skills, can = () => true) {
  const B = TREE[b], V = TUNING.variants[b], k = known(skills), own = new Set(B.steps.map(([x]) => x)), way = pathOf(b).flatMap(([x, ...r]) => (can(x) ? [[x, ...r]] : can(STAND_IN[x]) ? [[STAND_IN[x], ...r]] : [])); if (!way.some(([x]) => own.has(real(x)))) return null;
  const first = B.start || (V ? V.steps.find(([x]) => can(x))?.[0] : null), begin = Math.max(0, way.findIndex(([x]) => (first ? x === first : own.has(x))));
  let i = way.findLastIndex(([x]) => k(x) > 0), fresh = true; // the hardest one done
  if (i < 0) { i = way.some(([x]) => k(x) === 0) ? 0 : begin; } else if (k(way[i][0]) >= way[i][1] && way[i + 1]) { i = k(way[i][0]) >= way[i][1] * 1.5 && !own.has(way[i][0]) ? Math.max(begin, i + 1) : i + 1; } else fresh = false;
  if (B.and && own.has(real(way[i][0])) && !k(way[i][0])) for (const [x, g] of [B.from, B.and]) if (!(k(x) >= g)) { const road = stepNow(PLACE[x].b, skills, can); if (road) return road; } // an ultimate skill: both roads first
  const [ex, goal] = way[i], hold = isHold(ex), most = hold ? 60 : 30, done = Math.min(k(ex) || 0, most);
  return { ex, goal, unit: hold ? 'sec' : 'reps', work: fresh ? Math.min(hold ? 6 : V?.start || 5, goal) : Math.max(1, Math.min(goal, Math.round(done * TUNING.variantShare))), next: way[i + 1] || null, easier: way[i - 1] || null, step: i };
}
export const isHold = (id) => HOLDS.has(id) || (/^(front-lever|back-lever|planche|human-flag)/.test(id) && !/-(row|push-up|to-muscle-up|negative)$/.test(id));

const opensAt = (B, id) => B.from?.[0] === id || B.and?.[0] === id;
// The neighbours of an exercise: easier (the closest first), harder (its next step, then the branches that open from it).
export function around(id) {
  const p = placeOf(id); if (!p) return null;
  const way = pathOf(p.b), at = way.findIndex(([x]) => x === real(id)), own = TREE[p.b].steps;
  return { branch: p.b, goal: p.goal, easier: way.slice(0, at).reverse().map(([x]) => x), harder: [...own.slice(p.i + 1).map(([x]) => x), ...Object.values(TREE).filter((B) => opensAt(B, real(id))).map((B) => B.steps[0][0])], next: own[p.i + 1]?.[0] || null, opens: Object.entries(TREE).filter(([, B]) => opensAt(B, real(id))).map(([b]) => b), same: Object.keys(LIKE).filter((x) => LIKE[x] === real(id) && x !== id) };
}

// An exercise of a plan, fitted to what the person can do: too hard, the hardest step that is open; too easy (under the start of the
// branch, or the plan of a beginner), the step to train now (beginner null: never harder). Nothing known: it stays.
export function fitted(id, skills, can, beginner) {
  const p = placeOf(id); if (!p) return id;
  const k = known(skills), n = k(id); if (n === undefined && !TREE[p.b].from) return id;
  const start = PLACE[TREE[p.b].start]?.i ?? 0, now = stepNow(p.b, skills, can); if (!now) return id;
  const q = placeOf(now.ex), under = q.b !== p.b || q.i < p.i;
  if (n === undefined) return q.b !== p.b && pathOf(p.b).some(([x, , b]) => b !== p.b && k(x) !== undefined) ? now.ex : id; // the branch is not open yet
  if (under) return now.ex;
  return n >= p.goal && q.i > p.i && beginner !== null && (beginner || p.i < start) ? now.ex : id;
}

// The step after this exercise, for the app: the next one that is possible (can: in the app, with this equipment), then the branch that follows.
// A step that is not possible gives its place to one that feels the same (LIKE).
export function nextStep(id, can) {
  const p = placeOf(id); if (!p) return null;
  const B = TREE[p.b], like = (x) => [x, STAND_IN[x], ...Object.keys(LIKE).filter((y) => LIKE[y] === x)].find((y) => y && y !== id && can(y));
  for (const [x] of [...B.steps.slice(p.i + 1), ...(B.then ? TREE[B.then].steps : [])]) { const y = like(x); if (y) return y; }
  return null;
}
