// Saves everything on the phone (IndexedDB) and handles backup files.
import { STARTER_WORKOUTS, STARTER_SPLITS, STARTER_PLAN, GOALS, SPLIT_GOALS, INSTEAD, EASIER } from './config.js';
import { dayKey, spread, canDo, weekKey } from './engine.js';
import { PW2 } from './programs.js';
import { LEVELS } from './levels.js';
export { canDo };

// 'ironvolt' is the first name of the app. It stays here and in the backup files: another name would lose the data already on the phones.
const DB = 'ironvolt', STORE = 'kv', KEY = 'data';
export const DATA_VERSION = 7;

const starterSplit = ({ id, name, workouts, days, fixed }) => ({ id, name, workouts: [...workouts], days: days.map((n) => workouts[n - 1] || null), fixed: !!fixed });
// The training days of a flexible split get its workouts in order, from Monday. Used as its normal week, and as the starting point when its days get locked.
export function refill(s, known = () => true) {
  const ids = s.workouts.filter(known); let k = 0;
  s.days = s.days.map((x) => (x && ids.length ? ids[k++ % ids.length] : null));
}

export function freshData(engine) {
  return {
    v: DATA_VERSION, onboarded: false,
    profile: { name: '', sex: 'm', goals: [], days: null, experience: null, gear: null },
    settings: { unit: 'kg', bodyweight: null, sound: true, steps: {}, lab: false, theme: null },
    workouts: STARTER_WORKOUTS.map((w) => ({
      id: w.id, name: w.name,
      items: w.items.map((i) => {
        const [ex, scheme, sets] = Array.isArray(i) ? i : [i];
        return { ex, scheme: scheme || engine.getEx(ex).scheme, sets: sets || null };
      }),
    })),
    routines: STARTER_SPLITS.map(starterSplit), // the splits: { id, name, workouts: [ids, in order], days: [id or null, 7 times], fixed: each workout stays on its day }
    plan: [...STARTER_PLAN],                    // ids of the splits followed now
    sessions: [], goals: [], pauses: [], friends: [], custom: [], programs: [], tuning: {},
    calendar: {}, // side quests and boss of each week, written by prepareWeek in engine.js
    active: null, sessionsAtBackup: 0,
  };
}

// The best n days among these: the smallest rest between two of them is as long as possible.
function bestDays(free, n) {
  const sets = (l, k) => (k === 0 ? [[]] : l.flatMap((x, i) => sets(l.slice(i + 1), k - 1).map((r) => [x, ...r]))), rest = (l) => l.map((x, i) => (l[(i + 1) % l.length] - x + 7) % 7 || 7).sort((a, b) => a - b);
  return sets(free, n).map((l) => [l, rest(l)]).reduce((a, b) => { const i = b[1].findIndex((x, k) => x !== a[1][k]); return i >= 0 && b[1][i] > a[1][i] ? b : a; })[0];
}
// The splits and days suggested for these goals: [{ split, days: [0 = rest, 1 = first workout..., 7 times] }]
// when: a number of days a week, or the days themselves (0 = Monday), which are then all used.
// level: the experience, it can change the split and its number of workouts.
export function suggestPlan(goals, when, level) {
  const free = Array.isArray(when) ? [...when].sort((a, b) => a - b) : null, total = free ? free.length : when;
  const list = goals.map((id) => GOALS[id]).filter(Boolean), part = (type, share) => ({ type, share, n: 0, at: [] });
  const lifts = list.filter((g) => g.type === 'lift'), parts = [];
  for (const g of list) {
    if (!parts.some((p) => p.type === g.type)) parts.push(part(g.type, ['lift', 'body'].includes(g.type) ? 2 : 1));
    if (g.runs && total >= g.runs && !parts.some((p) => p.type === 'cardio')) parts.push(part('cardio', g.half ? 2 : 1));
  }
  parts.length = Math.min(parts.length, total);
  // Every part gets a day, then the others go to the part that is furthest from its share.
  const sum = parts.reduce((a, p) => a + p.share, 0);
  parts.forEach((p) => { p.n = 1; });
  for (let i = parts.length; i < total; i++) parts.reduce((a, p) => (p.share * total / sum - p.n > a.share * total / sum - a.n + 1e-9 ? p : a)).n++;
  // The biggest part gets the best days. The others take the free days with the most rest around them.
  const busy = new Set(), gaps = (day) => [1, -1].map((dir) => { for (let k = 1; k < 7; k++) if (busy.has((day + dir * k + 7) % 7)) return k; return 7; });
  [...parts].sort((a, b) => b.n - a.n).forEach((p, i) => {
    const take = (day) => { p.at.push(day); busy.add(day); };
    if (!i) (free ? bestDays(free, p.n) : spread(p.n)).forEach(take);
    else for (let k = 0; k < p.n; k++) {
      const score = (day) => { const g = gaps(day); return Math.min(...g) * 10 + g[0] + g[1]; };
      take((free || [0, 1, 2, 3, 4, 5, 6]).filter((x) => !busy.has(x)).reduce((a, b) => (score(b) > score(a) ? b : a)));
    }
    p.at.sort((a, b) => a - b);
  });
  return parts.map((p) => {
    const g = p.type === 'lift' ? lifts.find((x) => x.first) || lifts.find((x) => !x.highrep) || lifts[0] : Object.values(GOALS).find((x) => x.type === p.type);
    const splits = g[level] || g.splits, split = splits[Math.min(splits.length, p.at.length) - 1], size = (LEVELS[split][level] || STARTER_SPLITS.find((s) => s.id === split)).workouts.length, days = Array(7).fill(0);
    p.at.forEach((day, i) => { days[day] = i % size + 1; });
    return { split, days, highrep: p.type === 'lift' && lifts.every((x) => x.highrep) };
  });
}
// Changes the ready-made workouts to fit the equipment, and gives a Noob easier exercises.
// variants: the body weight skills of Past lifts (TUNING.variants): the variant the person can do, whatever the level of the plan.
function fitWorkouts(workouts, engine, { gear, experience, variants }) {
  const skillOf = (id) => Object.entries(engine.T.variants).find(([k, L]) => variants?.[k] && !L.base?.includes(id) && L.steps.some(([x]) => x === id));
  for (const w of workouts) {
    const items = [];
    w.items.forEach((i, at) => {
      const free = (id) => engine.getEx(id) && canDo(engine.getEx(id), gear) && !items.some((y) => y.ex === id) && !w.items.some((y, k) => k > at && y.ex === id && canDo(engine.getEx(id), gear));
      const easy = (id) => (experience === 'noob' && EASIER[id]?.find(free)) || id;
      const skill = skillOf(i.ex), now = skill && engine.variantNow(skill[0], variants[skill[0]], (id) => id === i.ex ? canDo(engine.getEx(id), gear) : free(id));
      if (now) { items.push({ ...i, ex: now.ex, scheme: now.ex === i.ex ? i.scheme : engine.getEx(now.ex).scheme }); return; }
      const ex = canDo(engine.getEx(i.ex), gear) ? easy(i.ex) : [i.ex, ...(INSTEAD[i.ex] || [])].filter(free).map(easy).find(free);
      if (!ex) return;
      const e = engine.getEx(ex), keep = ex === i.ex || engine.T.schemes[i.scheme].fits.includes(e.type) && i.scheme === 'highrep';
      items.push({ ...i, ex, scheme: keep ? i.scheme : e.scheme });
    });
    w.items = items;
  }
}
// ---- LEVEL OF A READY-MADE SPLIT (levels.js) ------------------------------------------
export const hasLevels = (s) => !!LEVELS[s.id] && !(s.weeks?.length > 1);
export const levelDays = (id, level) => LEVELS[id][level].days;
const highrepOnly = (goals = []) => { const l = goals.map((g) => GOALS[g]).filter((g) => g?.type === 'lift'); return l.length > 0 && l.every((g) => g.highrep); };
const lighter = (list, scheme) => list.forEach((w) => w.items.forEach((i) => { if (i.scheme === 'heavy') i.scheme = scheme; }));
// The workouts of a split for this level, with the equipment and the goals of the profile.
export function versionOf(id, level, engine, profile) {
  const list = LEVELS[id][level].workouts.map((w) => ({ id: w.id, name: w.name, items: w.items.map(([ex, scheme, sets]) => ({ ex, scheme, sets })) }));
  fitWorkouts(list, engine, { gear: profile.gear || ['gym'], experience: level, variants: profile.variants });
  if (highrepOnly(profile.goals) && id !== 'r-pl') lighter(list, 'mid');
  return list;
}
const baseIds = (id) => new Set([...Object.values(LEVELS[id]).flatMap((v) => v.workouts.map((w) => w.id)), ...STARTER_SPLITS.find((s) => s.id === id).workouts]);
// Did the user change the workouts of this split since it got its level? Splits from before the levels count as changed.
export function changedByHand(data, s, engine) {
  const same = (a, b) => a && a.name === b.name && JSON.stringify(a.items.map((i) => [i.ex, i.scheme, i.sets])) === JSON.stringify(b.items.map((i) => [i.ex, i.scheme, i.sets]));
  return !s.level || versionOf(s.id, s.level, engine, data.profile).some((w) => !s.workouts.includes(w.id) || !same(data.workouts.find((x) => x.id === w.id), w));
}
// The body weight skills of Past lifts changed: the ready-made splits that nobody changed by hand get the right variants.
export function setVariants(data, variants, engine) {
  const auto = data.routines.filter((s) => hasLevels(s) && !changedByHand(data, s, engine));
  if (Object.keys(variants).length) data.profile.variants = variants; else delete data.profile.variants;
  for (const s of auto) if (changedByHand(data, s, engine)) setLevel(data, s, s.level, engine);
}
// Gives a ready-made split the version of this level. The user's own workouts in it stay, and so do its training days (a split not followed gets the days that suit the level).
export function setLevel(data, s, level, engine) {
  const list = versionOf(s.id, level, engine, data.profile), old = baseIds(s.id), others = data.routines.filter((r) => r !== s);
  // A workout also used in another split stays there as it is, as a copy.
  for (const id of old) {
    const w = data.workouts.find((x) => x.id === id), users = others.filter((r) => r.workouts.includes(id));
    if (!w || !users.length) continue;
    const copy = { ...JSON.parse(JSON.stringify(w)), id: `${id}-${Math.random().toString(36).slice(2, 8)}` }, swap = (l) => l.forEach((x, i) => { if (x === id) l[i] = copy.id; });
    data.workouts.push(copy);
    for (const r of users) [r.workouts, r.days, ...(r.weeks || [])].forEach(swap);
  }
  const at = data.workouts.findIndex((w) => old.has(w.id)), rest = data.workouts.filter((w) => !old.has(w.id));
  rest.splice(at < 0 ? rest.length : Math.min(at, rest.length), 0, ...list); data.workouts = rest;
  s.workouts = [...list.map((w) => w.id), ...s.workouts.filter((id) => !old.has(id))]; s.level = level;
  if (!data.plan.includes(s.id)) { const n = LEVELS[s.id][level].days, on = spread(n); s.days = [0, 1, 2, 3, 4, 5, 6].map((i) => on.includes(i)); delete s.want; }
  if (s.fixed && s.days.filter(Boolean).length < s.workouts.length) s.fixed = false; // not enough locked days for all the workouts: in order instead
  refill(s);
  return s;
}
// ---- FIND A PLAN ------------------------------------------------------------------------
// The ready-made splits (one version per level) and the programs of this level, for these goals (none: all of them).
// Best first: the most goals in common, then the number of days closest to what the user can train.
export function findPlans(level, goals = [], days = 0) {
  const all = [...STARTER_SPLITS.map((s) => ({ id: s.id, name: s.name, goals: SPLIT_GOALS[s.id], days: LEVELS[s.id][level].days, workouts: LEVELS[s.id][level].workouts.map((w) => w.name) })),
    ...PROGRAMS.filter((P) => P.level === level).map((P) => ({ id: P.id, name: P.name, goals: P.goals, days: Math.max(...P.weeks.map((w) => w.filter(Boolean).length)), weeks: P.weeks.length, program: P }))];
  const common = (x) => goals.filter((g) => x.goals.includes(g)).length, first = (x) => (goals.includes(x.goals[0]) ? 0 : 1), far = (x) => (days ? Math.abs(x.days - days) : 0);
  return all.filter((x) => !goals.length || common(x)).sort((a, b) => common(b) - common(a) || first(a) - first(b) || far(a) - far(b));
}
// A ready-made split of the user, or a new copy when it was deleted (its workouts come with setLevel).
export function starter(data, id) {
  const have = data.routines.find((r) => r.id === id); if (have) return have;
  const s = starterSplit(STARTER_SPLITS.find((x) => x.id === id)); s.workouts = []; s.days = Array(7).fill(null);
  return s;
}
// Gives a new user the ready-made splits, with the suggested ones planned on the right days.
// me: { gear, experience }
export function applyPlan(data, goals, when, engine, me = {}) {
  const fresh = freshData(engine), level = LEVELS['r-ppl'][me.experience] ? me.experience : null, plan = suggestPlan(goals, when, level);
  data.workouts = fresh.workouts; data.routines = fresh.routines; data.plan = plan.map((p) => p.split);
  data.profile.goals = [...goals]; data.profile.days = Array.isArray(when) ? when.length : when;
  data.profile.free = Array.isArray(when) ? [0, 1, 2, 3, 4, 5, 6].map((i) => when.includes(i)) : null; data.profile.byHand = false; // see week.js
  data.profile.gear = [...(me.gear || ['gym'])]; data.profile.experience = me.experience || null;
  if (level) data.routines.forEach((s) => setLevel(data, s, level, engine)); else fitWorkouts(data.workouts, engine, data.profile);
  for (const p of plan) {
    const s = data.routines.find((r) => r.id === p.split);
    s.days = p.days.map((n) => s.workouts[n - 1] || null);
    if (p.highrep && !level) lighter(data.workouts.filter((w) => s.workouts.includes(w.id)), 'highrep');
  }
  return data;
}

// ---- READY-MADE PROGRAMS (programs.js) ----------------------------------------------
export const PROGRAMS = [PW2];
const LIFTS = { SQ: 'squat', BP: 'bench', DL: 'deadlift', OHP: 'ohp', SELF: 'self' };
// "3-4 min" -> [180, 240] seconds. "0min" -> [0, 0]. "N/A" -> null.
const restOf = (t) => { const m = String(t).match(/(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*min/); return m ? [m[1] * 60, (m[2] ?? m[1]) * 60] : null; };
// One line of a program as an exercise of a workout: { ex, scheme, sets, rx }. rx keeps what the sheet says.
export function rxItem(line, P, T) {
  const [ex, shown, warm, setsText, repsText, share, rpe, rest] = line.split('|').map((x) => x.trim());
  let name = shown, group, m;
  if ((m = name.match(/^([A-Z]\d): (.*)$/))) [, group, name] = m;
  const optional = /\(optional\)/i.test(name), each = /each/.test(setsText + repsText), r = repsText.replace(/\s*each$/, '');
  name = name.replace(/\s*\(optional\)/i, '');
  const rx = { name, text: r, warm: +warm || 0, rest: restOf(rest), ...(rpe ? { rpe } : {}), ...(each ? { each } : {}), ...(group ? { group } : {}), ...(optional ? { optional } : {}) };
  const range = (a, b = a) => { rx.min = +a; rx.max = +b; };
  let scheme = null;
  if ((m = r.match(/^(\d+)(?:-(\d+))?\s*sec$/))) { scheme = 'hold'; range(m[1], m[2]); }
  else if (/^AMRAP$/i.test(r)) { scheme = 'amrap'; range(1); }
  else if ((m = r.match(/^(\d+)\+$/))) { scheme = 'amrap'; range(m[1]); }
  else if ((m = r.match(/^(\d+)(?:-(\d+))?\(\+([\d+]+)\)$/))) { range(m[1], m[2]); rx.tech = { kind: 'myo', mini: m[3].split('+').map(Number), ...(P.myoLast?.includes(r) ? { last: true } : {}) }; }
  else if ((m = r.match(/^(\d+)\/(\d+)\/(\d+)$/))) { range(+m[1] + +m[2] + +m[3]); rx.tech = { kind: 'partials', parts: m.slice(1).map(Number) }; }
  else if ((m = r.match(/^(\d+)\/(\d+)$/))) {
    const d = P.drops?.[r];
    if (d) { range(m[1]); rx.tech = { kind: 'drop', reps: +m[2], cut: [d[0], d[1]], ...(d[2] === 'last' ? { last: true } : {}) }; } else { range(+m[1] + +m[2]); rx.tech = { kind: 'pair', parts: [+m[1], +m[2]] }; }
  } else if ((m = r.match(/^(\d+)(?:-(\d+))?(\s*DS)?$/))) { range(m[1], m[2]); if (m[3]) rx.tech = { kind: 'drop', cut: [...T.rx.drop], last: true }; }
  else throw new Error(`Unknown reps in the program: ${r}`);
  if ((m = share.match(/^([A-Z]+)\s+([\d.]+)(?:-([\d.]+))?$/))) { rx.of = LIFTS[m[1]]; rx.pct = [m[2] / 100, (m[3] ?? m[2]) / 100]; }
  // The rule: one of the named ranges when it is the same (Heavy, Pump...), else its own range or exact reps.
  const named = Object.entries(T.schemes).find(([, x]) => x.unit === 'reps' && !x.own && !x.program && x.min === rx.min && x.max === rx.max && x.fits.includes('weight'));
  scheme ||= rx.pct ? 'percent' : named ? named[0] : rx.min === rx.max ? 'exact' : 'range';
  return { ex, scheme, sets: parseInt(setsText, 10) || 1, rx };
}
// Adds a program: its workouts, and one locked split of several weeks that starts this week.
export function addProgram(data, P, engine, now = Date.now()) {
  const id = `${P.id}-${now.toString(36)}`, workouts = [];
  const weeks = P.weeks.map((week, k) => week.map((day, i) => {
    if (!day) return null;
    const w = { id: `${id}-${k + 1}-${i + 1}`, name: `W${k + 1} ${day.name}`, items: day.items.map((line) => rxItem(line, P, engine.T)).filter((x) => engine.getEx(x.ex)) };
    workouts.push(w); return w.id;
  }));
  const split = { id, name: P.name, program: P.id, workouts: workouts.map((w) => w.id), weeks, days: weeks[0], at: 0, fixed: true, start: weekKey(now) };
  data.workouts.push(...workouts); data.routines.push(split);
  return split;
}

// Version 3 added these.
const NEW_IN_3 = { splits: ['r-pl', 'r-bb', 'r-cali'], workouts: ['w-pls', 'w-plb', 'w-pld', 'w-bbc', 'w-bbb', 'w-bbl', 'w-bbs', 'w-cap', 'w-cau'] };
export function migrate(d, engine) {
  if (d.v < 2) d = toVersion2(d, engine);
  if (d.v < 3) d = toVersion3(d, engine);
  if (d.v < 4) d = toVersion4(d, engine);
  if (d.v < 5) d = toVersion5(d);
  if (d.v < 6) d = toVersion6(d);
  return d.v < 7 ? toVersion7(d) : d;
}
// Version 7: four levels instead of three. The old Pro ("Trains often") is the new Intermediate: same workouts, same first weights.
const toVersion7 = (d) => ({ ...d, v: 7, profile: d.profile?.experience === 'pro' ? { ...d.profile, experience: 'inter' } : d.profile });
// Version 6: the cable triceps kickback has its own exercise. Programs already started pointed to the dumbbell one. Logged workouts stay as they are.
function toVersion6(d) {
  const old = (i) => i.ex === 'tricep-kickback' && /cable triceps kickback/i.test(i.rx?.name || '');
  return { ...d, v: 6, workouts: d.workouts.map((w) => (w.items?.some(old) ? { ...w, items: w.items.map((i) => (old(i) ? { ...i, ex: 'cable-triceps-kickback' } : i)) } : w)) };
}
function toVersion3(d, engine) {
  const base = freshData(engine), missing = (ids, list, have) => list.filter((x) => ids.includes(x.id) && !have.some((y) => y.id === x.id));
  return { ...d, v: 3, workouts: [...d.workouts, ...missing(NEW_IN_3.workouts, base.workouts, d.workouts)], routines: [...d.routines, ...missing(NEW_IN_3.splits, base.routines, d.routines)] };
}
// Version 5: splits are flexible or fixed. A week that follows the order of its workouts becomes flexible, any other one keeps its days.
function toVersion5(d) {
  const inOrder = (s) => { const list = s.workouts.filter((id) => d.workouts.some((w) => w.id === id)), days = s.days.filter((id) => list.includes(id)), at = list.indexOf(days[0]); return days.every((id, i) => id === list[(at + i) % list.length]); };
  return { ...d, v: 5, routines: d.routines.map((s) => ('fixed' in s ? s : { ...s, fixed: s.id.startsWith('p-') || !inOrder(s) })) };
}
// Version 4 added one exercise at the end of these ready-made workouts (abs or calves). A workout whose exercises were changed is left as it is.
const LONGER_IN_4 = ['w-legs', 'w-fulla', 'w-pls', 'w-cap', 'w-home'];
function toVersion4(d, engine) {
  const ids = (w) => w.items.map((i) => i.ex).join();
  const starters = (fit, cut) => {
    const list = freshData(engine).workouts.filter((w) => LONGER_IN_4.includes(w.id)).map((w) => ({ ...w, items: cut ? w.items.slice(0, -1) : w.items }));
    if (fit) fitWorkouts(list, engine, d.profile);
    return list;
  };
  const ways = (d.profile?.gear ? [false, true] : [false]).map((fit) => [starters(fit, true), starters(fit, false)]);
  return { ...d, v: 4, workouts: d.workouts.map((w) => {
    const way = ways.find(([before]) => before.some((b) => b.id === w.id && ids(b) === ids(w))), last = way?.[1].find((x) => x.id === w.id).items.at(-1);
    return last && !w.items.some((i) => i.ex === last.ex) ? { ...w, items: [...w.items, last] } : w;
  }) };
}
// Version 1 had one list of workouts per week, without days.
const OLD_STARTERS = {
  'r-ppl': 'Push Pull Legs + Cardio: w-push,w-pull,w-cardio,w-legs', 'r-full': 'Full Body: w-fulla,w-fullb,w-cardio',
  'r-ul': 'Upper / Lower: w-upper,w-lower,w-upper,w-lower', 'r-home': 'Home, No Gear: w-home,w-mob,w-home',
};
function toVersion2(d, engine) {
  const base = freshData(engine), { activeRoutine, ...rest } = d;
  const out = { ...rest, v: 2, workouts: [...d.workouts, ...base.workouts.filter((w) => w.id === 'w-run' && !d.workouts.some((x) => x.id === w.id))] };
  const known = (id) => out.workouts.some((w) => w.id === id);
  const kept = d.routines.filter((r) => `${r.name}: ${r.workouts.join()}` !== OLD_STARTERS[r.id]).map((r) => {
    const list = r.workouts.filter(known), days = Array(7).fill(null);
    spread(list.length).forEach((day, i) => { days[day] = list[i]; });
    return { id: r.id, name: r.name, workouts: [...new Set(list)], days };
  });
  const added = base.routines.filter((r) => !NEW_IN_3.splits.includes(r.id) && !kept.some((k) => k.id === r.id)).map((r) => ({ ...r, workouts: r.workouts.filter(known), days: r.days.map((id) => (known(id) ? id : null)) }));
  out.routines = [...kept, ...added];
  out.plan = out.routines.some((r) => r.id === activeRoutine) ? [activeRoutine] : [];
  if (activeRoutine === 'r-ppl' && added.some((r) => r.id === 'r-ppl')) out.plan.push('r-run'); // its cardio day is now a split of its own
  if (out.active?.slot != null) out.active.due = dayKey(out.active.start);
  return out;
}

let db;
function open() {
  return (db ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
async function tx(mode, fn) {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => res(req.result);
    t.onerror = t.onabort = () => rej(t.error);
  });
}
export const load = () => tx('readonly', (s) => s.get(KEY));
// The safety copy: the data of this phone just before it was replaced. { at, data }
export const safeStore = { get: () => tx('readonly', (s) => s.get('before')), set: (x) => tx('readwrite', (s) => s.put(x && JSON.parse(JSON.stringify(x)), 'before')) };
// The account of this phone. Kept apart, so it is never in a backup file.
export const accountStore = { get: () => tx('readonly', (s) => s.get('account')), set: (me) => tx('readwrite', (s) => s.put(me && JSON.parse(JSON.stringify(me)), 'account')) };

// Writes run one after the other so an older save can never land after a newer one.
let queue = Promise.resolve();
export function save(data) {
  const copy = JSON.parse(JSON.stringify(data));
  const job = queue.then(() => tx('readwrite', (s) => s.put(copy, KEY)));
  queue = job.catch(() => {});
  return job;
}

export async function protectStorage() {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) || false;
  } catch { return false; }
}

// Checks a backup before it replaces anything. Throws a readable message if it is not usable.
export function readBackup(text, engine) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('This file is not a backup.'); }
  if (d?.app !== 'ironvolt' || !d.data) throw new Error('This file is not a backup of this app.');
  d = d.data;
  if (!(d.v <= DATA_VERSION)) throw new Error('This backup comes from a newer version of the app.');
  const base = freshData(engine);
  for (const k of ['sessions', 'workouts', 'routines', 'goals', 'pauses', 'friends', 'custom', 'programs']) {
    if (d[k] === undefined) d[k] = k === 'routines' && d.v < 2 ? [] : base[k];
    if (!Array.isArray(d[k])) throw new Error('This backup is damaged.');
  }
  if (d.sessions.some((s) => !s.id || !Number.isFinite(s.end) || !Array.isArray(s.items) || s.items.some((i) => !Array.isArray(i.sets)))) {
    throw new Error('This backup is damaged.');
  }
  try { d = migrate(d, engine); } catch { throw new Error('This backup is damaged.'); }
  if (d.past != null && !(d.past.at > 0 && d.past.bw > 0 && d.past.lifts && typeof d.past.lifts === 'object')) d.past = null; // past lifts (TUNING.past): dropped if damaged
  if (d.profile?.variants) d.profile.variants = Object.fromEntries(Object.entries(Object(d.profile.variants)).filter(([k, x]) => engine.T.variants[k]?.steps.some(([v]) => v === x?.v) && (x.n == null || x.n > 0)));
  if (!Array.isArray(d.plan) || d.routines.some((r) => !Array.isArray(r.workouts) || !Array.isArray(r.days))) throw new Error('This backup is damaged.');
  return { ...base, ...d, settings: { ...base.settings, ...d.settings }, profile: { ...base.profile, ...d.profile } };
}

export async function exportBackup(data) {
  const body = JSON.stringify({ app: 'ironvolt', exported: new Date().toISOString(), data });
  const name = `voltt-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([body], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ files: [file], title: name }); // throws if cancelled
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
