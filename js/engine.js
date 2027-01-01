// Game engine: pure calculations, no screen code. Everything is derived from the raw log.
import { EXERCISES } from './exercises.js';
import { FAMILIES, LINKS } from './families.js';
import { nextStep, placeOf } from './tree.js';
import { MUSCLES, TRAITS, TUNING, PARTS, BROAD, NEEDS_BARS, NEEDS_GYM } from './config.js';

export const DAY = 864e5;
export const LB = 0.45359237;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function merge(base, over) {
  if (!isObj(over)) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (k === '__proto__') continue;
    out[k] = isObj(v) && isObj(base?.[k]) ? merge(base[k], v) : v;
  }
  return out;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const zero = (keys) => Object.fromEntries(Object.keys(keys).map((k) => [k, 0]));
const add = (obj, k, v) => { obj[k] = (obj[k] || 0) + v; };

export function weekStart(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
export function dayKey(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const dayOf = (t) => (new Date(t).getDay() + 6) % 7; // 0 = Monday
export const shiftDay = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
// Days of the week for n workouts, with rest in between when possible.
const dayStart = (t) => new Date(t).setHours(0, 0, 0, 0);
export const spread = (n) => [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]][Math.min(7, n)];
// Midnight after t. The hold of a level counts whole days: training later in the day than last week costs nothing.
const dayEnd = (t) => { const d = new Date(t); d.setHours(24, 0, 0, 0); return d.getTime(); };
export const weekKey = (t) => dayKey(weekStart(t));
const shiftWeek = (t, n) => { const d = new Date(weekStart(t)); d.setDate(d.getDate() + 7 * n); return d.getTime(); };

// Same seed, same draw: quests and perk cards do not change when the app restarts.
export function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function draw(list, n, seed) {
  const rnd = seeded(seed), pool = [...list], out = [];
  while (pool.length && out.length < n) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}

// Can this exercise be done with this equipment? gear: list of keys of GEAR.
export function canDo(e, gear) {
  if (gear.includes('gym')) return true;
  if (NEEDS_GYM.includes(e.id)) return false;
  if (NEEDS_BARS.includes(e.id) || e.equipment === 'Pull-up Bar') return gear.includes('bars');
  if (e.equipment === 'Pull-up Bar + Band') return gear.includes('bars') && gear.includes('band');
  if (e.equipment === 'Dumbbell') return gear.includes('dumbbells');
  if (e.equipment === 'Resistance Band') return gear.includes('band');
  return !['Barbell', 'Machine', 'Cable', 'Plate', 'Kettlebell', 'Bench', 'Stability Ball', 'Sled'].includes(e.equipment);
}
const gearOf = (data) => data.profile?.gear || ['gym']; // no answer: everything is possible

// Time between two moments, without the breaks the user declared (holiday, injury).
export function activeDays(from, to, pauses = []) {
  let ms = Math.max(0, to - from);
  for (const p of pauses) ms -= Math.max(0, Math.min(to, p.to ?? to) - Math.max(from, p.from));
  return Math.max(0, ms) / DAY;
}

export function createEngine(overrides = {}, custom = []) {
  const T = merge(TUNING, overrides);

  // ---------- exercises ----------
  const exercises = new Map();
  for (const row of [...EXERCISES, ...custom]) {
    const { main = BROAD[row.primary] || [String(row.primary).toLowerCase()], helps = [], minor = [] } = row, raw = { ...row, main, helps, minor };
    const o = T.exercises[raw.id] || {};
    const category = T.categories[o.category || raw.category] ? o.category || raw.category : 'accessory';
    const cat = T.categories[category];
    // parts: share of each muscle of the drawing. muscles: the same for their groups.
    const parts = {}, groups = {};
    for (const [names, share] of [[main, cat.cardio ? cat.otherShare : T.xp.primaryShare], [helps, cat.cardio ? cat.otherShare : T.xp.secondaryShare], [minor, cat.cardio ? 0 : T.xp.accessoryShare]]) if (share > 0) for (const p of names) {
      const bar = PARTS[p]?.bar || p;
      if (PARTS[p]) parts[p] = Math.max(parts[p] || 0, share);
      if (MUSCLES[bar]) groups[bar] = Math.max(groups[bar] || 0, share);
    }
    if (cat.cardio) groups.cardio = 1;
    const muscles = o.muscles || groups;
    let scheme = o.scheme || cat.scheme;
    if (!T.schemes[scheme]?.fits.includes(raw.type)) {
      scheme = Object.keys(T.schemes).find((s) => T.schemes[s].fits.includes(raw.type));
    }
    exercises.set(raw.id, {
      ...raw, category, muscles, parts, scheme, hard: T.growth.hardCardio.list.includes(raw.id),
      xp: cat.xp * (o.xp ?? 1), size: (cat.size ?? cat.xp) * (o.xp ?? 1),
      traits: o.traits || cat.traits,
      stepMult: cat.step || 1, stepKg: o.stepKg, stepLb: o.stepLb,
      curve: merge(T.curves.exercise, o.curve),
    });
  }
  const getEx = (id) => exercises.get(id);

  // ---------- families (families.js) ----------
  // in: exercise -> its families with its ratio. '~1' is a rough ratio.
  const ratioOf = (r) => (r == null ? null : +String(r).replace('~', '')), rough = (r) => (typeof r === 'string' ? 1 : 0);
  const famIn = new Map();
  for (const f of FAMILIES) for (const [id, r] of f.of) if (exercises.has(id)) famIn.set(id, [...(famIn.get(id) || []), { f, r }]);
  // Exercises that can replace this one.
  const family = (id) => [...new Set((famIn.get(id) || []).flatMap(({ f }) => f.of.map(([x]) => x)))].filter((x) => x !== id && exercises.has(x));

  // ---------- levels ----------
  const xpFor = (curve, level) => curve.base * Math.pow(level - 1, curve.power);
  function level(xp, curve) {
    const n = Math.floor(Math.pow(Math.max(0, xp) / curve.base, 1 / curve.power) + 1e-9) + 1;
    const from = xpFor(curve, n), to = xpFor(curve, n + 1);
    return { level: n, progress: clamp((xp - from) / (to - from), 0, 1), left: Math.ceil(to - xp), xp };
  }
  const rank = (lvl) => T.ranks.filter(([n]) => lvl >= n).pop()[1];

  // ---------- strength estimate ----------
  // Weighted bodyweight moves count body weight when it is known.
  const bodyLoad = (e, bw) => (e.type === 'weight' && e.equipment === 'Bodyweight' && bw ? bw : 0);
  function e1rm(w, r, e, bw) {
    if (!(r > 0) || w == null) return 0;
    return (w + bodyLoad(e, bw)) * (r === 1 ? 1 : 1 + Math.min(r, T.progression.e1rmMaxReps) / 30);
  }
  // One number to compare performances on the same exercise.
  function performance(e, s, bw) {
    switch (e.type) {
      case 'weight': return e1rm(s.w, s.r, e, bw);
      case 'carry': return (s.w || 0) * (1 + (s.s || 0) / 60);
      case 'body': return s.r || 0;
      case 'assist': return (s.r || 0) / (1 + (s.w || 0) / 20);
      case 'hold': return s.s || 0;
      default: return s.s || 0;
    }
  }
  // Reps (or seconds) possible with the weight of this set. ref: best recent performance, for weights the one-rep max.
  function possible(e, set, ref, bw) {
    const load = (set.w || 0) + bodyLoad(e, bw);
    if (e.type === 'weight') return load > 0 && ref > 0 ? Math.max(1, Math.round(30 * (ref / load - 1))) : 0;
    if (e.type === 'assist') return ref * (1 + load / 20);
    if (e.type === 'carry') return load > 0 ? 60 * Math.max(0, ref / load - 1) : set.s || 0;
    return ref;
  }
  // What a set is worth, 0 to 1. muscle: reps x value of a rep. force: share of the one-rep max.
  function quality(e, set, ref, bw) {
    const R = T.growth.reps, L = T.strength.load, can = possible(e, set, ref, bw);
    if (e.type === 'cardio') return { muscle: 1, force: 1 };
    const light = (n, most) => (n > most ? most / n : 1); // too easy to build much muscle
    if (e.type === 'hold' || e.type === 'carry') return { muscle: clamp((set.s || 0) / Math.max(Math.min(T.schemes.hold.min, T.schemes[e.scheme]?.min || Infinity), can * R.holdShare), 0, 1) * light(can, R.mostSec), force: 1 };
    const load = (set.w || 0) + bodyLoad(e, bw), part = e.type === 'weight' && load > 0 && ref > 0 ? load / ref : 1 / (1 + can / 30);
    return { muscle: clamp((set.r || 0) / Math.max(R.floor, can - R.spare), 0, 1) * light(can, R.most), force: set.r > 0 ? clamp(L.value + (part - L.at) * L.slope, 0, 1) : 0 };
  }
  // Best recent performance, today included. For weights: the one-rep max, in kg. A lost test corrects it (h.ref).
  const known = (h) => h.ref ?? h.best;
  const reference = (e, history, sets, bw) => Math.max(0, ...(history || []).slice(-T.growth.reps.sessions).map(known), ...sets.map((x) => performance(e, x, bw)));
  // XP of some sets of one exercise, before the bonus of the week. muscle: for its main muscle.
  function worth(e, sets, ref, bw) {
    const out = { muscle: 0, force: 0 };
    sets.forEach((s, i) => {
      const q = quality(e, s, ref, bw);
      out.muscle += T.xp.perSet * e.size * q.muscle;
      out.force += T.xp.perSet * e.xp * q.force * (i < T.strength.fullSets ? 1 : T.strength.extraSet);
    });
    return out;
  }
  // ---------- past lifts (T.past) ----------
  // From one-rep maxes (or weight x reps) of the big lifts, the levels of someone who trained before. Pure: the app shows it before saving.
  // lifts: { id: { w, r } } in kg, w = extra weight for weighted pull-ups and dips. Returns null without body weight.
  function pastLevels(lifts, bw, sex) {
    if (!(bw > 0)) return null;
    const P = T.past, at = (share) => { const L = P.levels, i = L.findIndex(([x]) => x > share); if (i < 0) return L.at(-1)[1]; const [a, la] = L[i - 1], [b, lb] = L[i]; return la + (lb - la) * (share - a) / (b - a); };
    const out = { lifts: {}, parts: {}, groups: {}, strength: 0, player: 0 }, sum = {};
    for (const [id, x] of Object.entries(lifts || {})) {
      const e = getEx(id), gold = T.strength.gold[id]?.[sex === 'f' ? 'f' : 'm'], max = e && gold ? e1rm(x?.w ?? 0, x?.r, e, bw) : 0;
      if (!(max > 0) || (e.equipment !== 'Bodyweight' && !(x.w > 0))) continue;
      const share = max / bw / gold, lv = at(share);
      out.lifts[id] = { max, ratio: max / bw, share, tier: T.strength.shares.filter((s) => share >= s - 1e-9).length, level: lv };
      for (const [p, k] of Object.entries(e.parts)) { const m = (sum[p] ||= { k: 0, l: 0 }); m.k += k; m.l += k * lv; }
    }
    const list = Object.values(out.lifts);
    if (!list.length) return null;
    for (const [p, m] of Object.entries(sum)) out.parts[p] = Math.max(1, (m.l / m.k) * Math.min(1, m.k));
    for (const [p, lv] of Object.entries(out.parts)) { const g = PARTS[p].bar; out.groups[g] = Math.max(out.groups[g] || 0, xpFor(T.curves.muscle, lv)); }
    out.strength = list.reduce((a, x) => a + x.level, 0) / list.length;
    out.player = Object.values(out.groups).reduce((a, b) => a + b, 0) * P.player;
    return out;
  }

  // Color of a big lift from the one-rep max and the body weight: 0 (grey) to 5 (gold). null if it is not one of the three.
  function strengthTier(exId, state, settings, sex) {
    const gold = T.strength.gold[exId]?.[sex === 'f' ? 'f' : 'm'], bw = settings.bodyweight, max = gold && bw ? reference(getEx(exId), state.ex[exId]?.history, [], bw) : 0;
    if (!gold) return null;
    const share = bw ? max / bw / gold : 0, tier = T.strength.shares.filter((x) => share >= x - 1e-9).length, next = T.strength.shares[tier];
    return { max, ratio: bw ? max / bw : 0, share, tier: max ? tier : 0, next: next && bw ? next * gold * bw : null };
  }
  const work = (item) => item.sets.filter((s) => !s.warm && !s.part); // parts: the drop or the mini-sets after a set (programs.js)
  // The scheme of an exercise in a workout. A program sets its own range (rx.min, rx.max) on top of it.
  const schemeOf = (item, e) => {
    const s = T.schemes[item.scheme];
    if (!(s && s.fits.includes(e.type))) return { id: e.scheme, ...T.schemes[e.scheme] };
    const rx = item.rx;
    return { id: item.scheme, ...s, ...(rx?.min != null ? { min: rx.min, max: rx.max ?? rx.min } : {}) };
  };
  const amount = (s, unit) => (unit === 'reps' ? s.r : unit === 'sec' ? s.s : (s.s || 0) / 60) || 0;

  // ---------- schedule ----------
  // Type of a workout: strength, cardio, core or stretch. One cardio exercise takes as long as several others.
  function kind(w) {
    const n = { cardio: 0, strength: 0, core: 0, stretch: 0 };
    for (const i of w.items) {
      const e = getEx(i.ex);
      if (!e) continue;
      if (T.categories[e.category].cardio) n.cardio += 3;
      else if (e.category === 'conditioning') n.cardio++;
      else if (e.category === 'mobility') n.stretch++;
      else if (e.category === 'balance' || e.muscles.core >= 1) n.core++;
      else n.strength++;
    }
    const best = Object.keys(n).reduce((a, b) => (n[b] > n[a] ? b : a));
    return w.kind in n ? w.kind : n[best] ? best : 'strength';
  }
  // A split of several weeks: s.weeks holds the days of each week, s.start is the Monday it starts (dayKey). After the last week it starts again.
  // The weeks follow the workouts done, not the calendar: week 2 comes when week 1 is done. A day without training moves the workouts, it never skips one.
  // s.days is always the week the user is in, s.at its number (syncWeeks), so everything that reads s.days sees the current week.
  const many = (s) => s.weeks?.length > 1;
  const moves = (s) => !s.fixed || many(s); // the workouts follow their order, whatever the day
  const firstDay = (s) => (s.start ? weekStart(new Date(`${s.start}T12:00`).getTime()) : 0);
  const waiting = (s, t = Date.now()) => many(s) && weekStart(t) < firstDay(s);
  const weekNo = (s) => (many(s) ? Math.min(s.at || 0, s.weeks.length - 1) : 0);
  // Reads the workouts done one by one, to find the place in the weeks. week: the one to do now. queue: what is left, in order. from: when this run began.
  // A workout of a later week moves the user to that week. One of an earlier week only ticks it. s.set: a week chosen by hand, { k, t }.
  function spot(data, s, now = Date.now()) {
    const known = new Set(data.workouts.map((w) => w.id)), n = s.weeks.length, slots = s.weeks.map((w, week) => w.flatMap((id, day) => (id && known.has(id) ? [{ id, day, week, done: false }] : []))), all = slots.flat(), ids = new Set(all.map((x) => x.id));
    if (!all.length) return null;
    const began = s.began || 0, mine = data.sessions.filter((x) => x.start >= began && x.end < dayEnd(now) && (x.routineId ? x.routineId === s.id : ids.has(x.workoutId))).sort((a, b) => a.end - b.end);
    let k = 0, last = null, from = began, hand = s.set && s.set.k < n && s.set.t >= began && s.set.t < dayEnd(now) ? s.set : null;
    const moveOn = (t) => { while (slots[k].every((x) => x.done)) if (++k === n) { k = 0; from = t; all.forEach((x) => { x.done = false; }); } };
    const choose = () => { k = hand.k; if (slots[k].every((x) => x.done)) slots.slice(k).flat().forEach((x) => { x.done = false; }); last = hand = null; moveOn(from); };
    moveOn(from);
    for (const x of mine) {
      if (hand && hand.t <= x.end) choose();
      const open = (l) => l.find((y) => y.id === x.workoutId && !y.done), here = open(slots[k]), again = slots[k].some((y) => y.id === x.workoutId), hit = here || (again ? null : open(slots.slice(k + 1).flat()) || open(slots.slice(0, k).flat()));
      if (!hit) continue;
      hit.done = true;
      if (hit.week >= k) { k = hit.week; last = { ...hit, end: x.end }; moveOn(x.end); }
    }
    if (hand) choose();
    const left = slots[k].filter((x) => !x.done), after = last?.week === k ? left.filter((x) => x.day > last.day) : left;
    return { week: k, last, from, mine, all, slots, queue: [...after, ...left.filter((x) => !after.includes(x)), ...slots.slice(k + 1).flat().filter((x) => !x.done)] };
  }
  // The workouts of a split of several weeks on the day of t: the ones done that day, or the one that comes up. The days of the week say when the user trains.
  function inWeeks(data, split, t, now) {
    const P = spot(data, split, now), day = dayOf(t), due = dayKey(t), from = dayStart(t), today = dayStart(now), monday = weekStart(now), make = (id, session) => { const workout = data.workouts.find((w) => w.id === id); return workout ? [{ split, workout, day, due, session }] : []; };
    if (!P) return [];
    const did = P.mine.filter((s) => s.end >= from && s.end < dayEnd(t)).flatMap((s) => make(s.workoutId, s));
    if (did.length || from < today) return did;
    const start = Math.max(firstDay(split), P.mine.some((s) => s.end >= today) ? dayEnd(now) : today);
    let n = 0, count = start < shiftDay(monday, 7) ? P.mine.filter((s) => s.end >= monday).length : 0; // workouts of this week, never more than the week of the split has
    for (let d = start; d <= from; d = shiftDay(d, 1)) {
      if (d > start && !dayOf(d)) count = 0;
      const x = P.queue[n] || P.all[(n - P.queue.length) % P.all.length], row = P.slots[x.week], on = count < row.length && row.some((y) => y.day === dayOf(d));
      if (d === from) return on ? make(x.id) : [];
      if (on) { n++; count++; }
    }
    return [];
  }
  // The week to show: the one of the next workout. When all the workouts of this calendar week are done, it stays on the last one done until Monday.
  function weekAt(data, s, now = Date.now()) {
    const P = waiting(s, now) ? null : spot(data, s, now);
    if (!P) return 0;
    if (!P.last || P.last.week === P.week || P.last.end < weekStart(now)) return P.week;
    for (let d = dayStart(now); d < shiftDay(weekStart(now), 7); d = shiftDay(d, 1)) if (inWeeks(data, s, d, now).some((p) => !p.session)) return P.week;
    return P.last.week;
  }
  // Workouts done in this run, out of all the workouts of all the weeks. The same workout can come back in several weeks.
  function progress(data, s, now = Date.now()) {
    const from = (many(s) && spot(data, s, now)?.from) || s.began || 0, due = new Map(), did = new Map();
    for (const id of (s.weeks || [s.days]).flat()) if (id && data.workouts.some((w) => w.id === id)) due.set(id, (due.get(id) || 0) + 1);
    for (const x of data.sessions) if (due.has(x.workoutId) && x.start >= from && (!x.routineId || x.routineId === s.id)) did.set(x.workoutId, (did.get(x.workoutId) || 0) + 1);
    let done = 0, total = 0;
    for (const [id, n] of due) { total += n; done += Math.min(n, did.get(id) || 0); }
    return { done, total };
  }
  // Starts a split of several weeks again at week 1: now, or later (at: a moment in the first week). History stays, it just no longer counts for this run.
  function restart(s, at = Date.now(), now = Date.now()) { s.start = weekKey(at); s.began = now; delete s.set; }
  // Puts the user in the week k (from 0), in the same run. A week already finished is done again. Call syncWeeks after it.
  function setWeek(s, k, now = Date.now()) { s.set = { k, t: now }; }
  // s.at: the week s.days belongs to. A change made to s.days goes back to that week first.
  function syncWeeks(data, now = Date.now()) {
    for (const s of data.routines) {
      if (!many(s)) { delete s.at; delete s.set; continue; }
      if (s.at != null && s.at < s.weeks.length && s.days !== s.weeks[s.at]) s.weeks[s.at] = s.days;
      s.at = weekAt(data, s, now); s.days = s.weeks[s.at];
    }
  }
  const followed = (data) => data.plan.map((id) => data.routines.find((r) => r.id === id)).filter(Boolean);
  const madeOf = (data, split) => split.workouts.map((id) => data.workouts.find((w) => w.id === id)).filter(Boolean);
  // A flexible split (not fixed): its days only say when the user trains. The workouts follow their order, so the next one depends on the last one done.
  // A day without training moves the order, it never skips a workout. A workout done early takes the place of the next training day of that week.
  function inOrder(data, split, t, now) {
    const list = madeOf(data, split), day = dayOf(t), due = dayKey(t), from = dayStart(t), today = dayStart(now);
    if (!list.length) return [];
    const mine = data.sessions.filter((s) => (s.routineId ? s.routineId === split.id : list.some((w) => w.id === s.workoutId)) && s.end < dayEnd(now));
    const did = mine.filter((s) => s.end >= from && s.end < dayEnd(t)).flatMap((session) => { const workout = list.find((w) => w.id === session.workoutId); return workout ? [{ split, workout, day, due, session }] : []; });
    if (did.length || from < today || !split.days[day]) return did;
    const last = mine.filter((s) => list.some((w) => w.id === s.workoutId)).reduce((a, s) => (!a || s.end > a.end ? s : a), null), doneToday = last?.end >= today, monday = weekStart(now), size = split.days.filter(Boolean).length;
    let n = 1 + (last ? list.findIndex((w) => w.id === last.workoutId) : -1);
    for (let start = monday; start <= from; start = shiftDay(start, 7)) {
      let open = split.days.flatMap((x, i) => (x && shiftDay(start, i) >= (doneToday ? dayEnd(now) : today) ? [i] : []));
      if (start === monday) { const left = Math.max(0, size - mine.filter((s) => s.end >= monday).length); open = left ? open.slice(-left) : []; }
      for (const i of open) { if (dayKey(shiftDay(start, i)) === due) return [{ split, workout: list[n % list.length], day, due, session: undefined }]; n++; }
    }
    return [];
  }
  // Workouts planned on the day of t, with the session that did it. now: the day it is looked at from.
  function planned(data, t, splits = followed(data), now = t) {
    const day = dayOf(t), due = dayKey(t);
    return splits.flatMap((split) => {
      if (many(split)) return inWeeks(data, split, t, now);
      if (!split.fixed) return inOrder(data, split, t, now);
      const days = split.days, workout = days[day] && data.workouts.find((w) => w.id === days[day]);
      if (!workout) return [];
      const session = data.sessions.find((s) => !(s.start < split.began) && (s.due ? s.due === due && s.routineId === split.id : s.workoutId === workout.id && dayKey(s.end) === due));
      return [{ split, workout, day, due, session }];
    });
  }
  const week = (data, now = Date.now(), splits) => Array.from({ length: 7 }, (_, i) => planned(data, shiftDay(weekStart(now), i), splits, now));
  // Flexible split: training days of this week that went by without a session, with the workout that moved on. 7 workouts or null.
  function missed(data, split, now = Date.now()) {
    const seen = week(data, now, [split]), plan_ = split.fixed ? [] : week(data, weekStart(now), [split]), out = Array(7).fill(null); // plan_: the week as it looked on Monday
    let left = split.days.filter(Boolean).length - seen.flat().length;
    for (let i = dayOf(now) - 1; i >= 0 && left > 0; i--) if (!seen[i].length && plan_[i]?.length) { out[i] = plan_[i][0].workout; left--; }
    return out;
  }
  // A normal week of the plan, whatever was done or missed: 7 lists.
  const typical = (data, splits = followed(data)) => Array.from({ length: 7 }, (_, day) => splits.flatMap((split) => { const workout = split.days[day] && data.workouts.find((w) => w.id === split.days[day]); return workout ? [{ split, workout, day }] : []; }));
  const weekLength = (data) => typical(data).flat().length;
  // Every workout (ids) that comes up in the plan, even if it does not fit in each week.
  const planIds = (data) => [...new Set(followed(data).flatMap((s) => (s.fixed ? s.days.filter(Boolean) : s.days.some(Boolean) ? s.workouts : [])))];
  // First planned workout not done yet, from today on.
  function nextUp(data, now = Date.now()) {
    for (let i = 0; i < 14; i++) {
      const hit = planned(data, shiftDay(now, i), undefined, now).find((p) => !p.session);
      if (hit) return { ...hit, inDays: i };
    }
    return null;
  }
  // Days after which each muscle is overdue, from the workouts (ids) planned in a week.
  // Days a muscle keeps its level without training.
  const decayOf = (m) => (m === 'cardio' ? { ...T.decay, ...T.decay.cardio } : T.decay);
  const hold = (m) => decayOf(m).holdDays;
  const least = (m) => (PARTS[m]?.helper ? T.xp.secondaryShare : 1); // some muscles are never the main one: helping is enough
  function windows(ids, workouts) {
    const out = {};
    for (const m of Object.keys({ ...MUSCLES, ...PARTS })) {
      let times = 0;
      for (const id of ids) {
        const w = workouts.find((x) => x.id === id);
        if (w?.items.some((i) => ((getEx(i.ex)?.muscles[m] ?? getEx(i.ex)?.parts[m]) || 0) >= least(m))) times++;
      }
      out[m] = times ? hold(m) : T.decay.unplannedDays;
    }
    return out;
  }

  // ---------- replay of the whole log ----------
  function derive(data, now = Date.now()) {
    const pauses = data.pauses || [];
    const start = (list) => Object.fromEntries(Object.keys(list).map((m) => [m, { xp: 0, peak: 0, last: null, window: null }]));
    const muscles = start(MUSCLES), parts = start({ ...PARTS, cardio: 1 }); // muscles: the groups, for the player level and quests. parts: the 21 muscles and cardio, for the levels on screen
    const recent = Object.fromEntries(Object.keys(parts).map((p) => [p, []])); // work of the last days: [time, sets or minutes]
    const traits = zero(TRAITS), recentTraits = Object.fromEntries(Object.keys(TRAITS).map((t) => [t, []]));
    const programs = (data.programs || []).map((p) => ({ ...p, done: 0, lastWeek: null, size: T.programs[p.kind].weeks * T.programs[p.kind].days.length / (T.programs[p.kind].perWeek === 1 ? T.programs[p.kind].weeks : 1) }));
    const ex = {};        // per exercise: xp, records, history
    const unlocked = {};  // skill id -> time
    const goalsDone = {}, skillList = Object.values(ladders(data.settings)).flat().flatMap((l) => l.steps);
    const weeks = {};
    const results = {};
    const runs = [];
    let bonus = 0, worked = 0, run = null, clock = null, grace = 0;

    const playerXp = () => bonus + worked; // all the work ever done: never drops
    const snapshot = () => ({
      muscles: Object.fromEntries(Object.entries(muscles).map(([k, m]) => [k, level(m.xp, T.curves.muscle)])),
      parts: Object.fromEntries(Object.entries(parts).map(([k, m]) => [k, level(m.xp, T.curves.muscle)])),
      traits: Object.fromEntries(Object.entries(traits).map(([k, x]) => [k, level(x, T.curves.trait)])),
      player: level(playerXp(), T.curves.player),
    });

    function decayTo(t) {
      if (clock == null) { clock = t; return; }
      for (const [id, m] of [...Object.entries(muscles), ...Object.entries(parts)]) {
        const D = decayOf(id);
        if (m.last == null || m.window == null) continue;
        const limit = m.window + grace;
        const over = (x) => Math.max(0, activeDays(dayEnd(m.last), x, pauses) - limit);
        const days = over(t) - over(Math.max(clock, m.last));
        if (days > 0) m.xp = Math.max(Math.min(m.xp, m.peak * D.floor), m.xp * Math.pow(1 - D.perDay, days));
      }
      clock = t;
    }
    // Quests of weeks planned before the short texts: same words, without the label in front.
    const shortQuest = (x) => String(x).replace(/^(Your plan|Progress|First steps|A bit more): (\d)?/, (_, k, d) => (d ? `Do ${d}` : '')).replace(/^./, (c) => c.toUpperCase());
    function weekOf(t) {
      const key = weekKey(t), kept = data.calendar?.[key];
      return (weeks[key] ||= {
        key, start: weekStart(t), score: 0, sessions: 0, sets: 0, prs: 0, improved: 0, cardioMin: 0, plannedSets: 0,
        stretchSets: 0, balanceSets: 0, newExercises: 0, muscleSets: zero(MUSCLES), partSets: zero(PARTS), mainDone: false, planned: 0,
        quests: (kept?.quests || []).map((q) => ({ ...q, text: shortQuest(q.text), done: false })), boss: kept?.boss || null, fight: null,
      });
    }
    const stat = (w, name) => (name.startsWith('muscle:') ? w.muscleSets[name.slice(7)] : name.startsWith('part:') ? w.partSets[name.slice(5)] : w[name]) || 0;
    const closeRun = (why) => { if (run) { run.end = why; run = null; grace = 0; } };
    const runAlive = (t) => run && activeDays(run.start, t, pauses) <= T.run.maxDays;

    // Past lifts: at the time they were logged, the levels go up to what they give (never down). The one-rep maxes join the history.
    let past = data.past?.at ? pastLevels(data.past.lifts, data.past.bw, data.past.sex ?? data.profile?.sex) : null;
    function applyPast() {
      const t = data.past.at, k = T.past.share;
      decayTo(t);
      const raise = (x, xp) => { x.peak = Math.max(x.peak, xp); x.xp = Math.max(x.xp, xp * k); if (x.last == null || x.last < t) x.last = t; };
      for (const [p, lv] of Object.entries(past.parts)) raise(parts[p], xpFor(T.curves.muscle, lv));
      for (const [g, xp] of Object.entries(past.groups)) raise(muscles[g], xp);
      traits.strength = Math.max(traits.strength, xpFor(T.curves.trait, past.strength) * k);
      bonus += Math.max(0, past.player * k - playerXp());
      for (const [id, x] of Object.entries(past.lifts)) {
        const rec = (ex[id] ||= { xp: 0, best: 0, first: 0, sessions: 0, max: {}, history: [] }), set = { w: data.past.lifts[id].w ?? 0, r: data.past.lifts[id].r };
        rec.history.push({ t, id: 'past', scheme: 'past', past: true, best: x.max, total: 0, sets: [set] });
        rec.best = Math.max(rec.best, x.max); rec.first ||= x.max; rec.sessions = Math.max(1, rec.sessions);
        rec.xp = Math.max(rec.xp, xpFor(T.curves.exercise, x.level) * k);
        for (const key of ['w', 'r']) if (set[key] > (rec.max[key] || 0)) rec.max[key] = set[key];
        if (set.w > 0 && set.r > 0) rec.max.bodyweight = Math.max(rec.max.bodyweight || 0, set.w / data.past.bw);
      }
      const snap = snapshot();
      for (const sk of skillList) if (!unlocked[sk.id] && skillProgress(sk, { ex, snap }) >= 1) unlocked[sk.id] = t;
      past = null;
    }
    const sessions = [...data.sessions].sort((a, b) => a.end - b.end);
    for (const s of sessions) {
      if (past && s.end >= data.past.at) applyPast();
      decayTo(s.end);
      if (run && !runAlive(s.end) && s.slot != null) closeRun('lost');
      if (!run && s.slot != null) {
        run = { n: runs.length + 1, start: s.start, length: s.runLength || 1, sessions: [], card: null, cards: [], score: 0, end: null };
        runs.push(run);
      }
      const inRun = run && s.slot != null;
      const before = snapshot();
      const w = weekOf(s.end);
      const gains = zero(MUSCLES), traitGains = zero(TRAITS), credits = zero(MUSCLES), partGains = zero(parts), partCredits = zero(parts), volume = zero(parts);
      const prs = [], newEx = [];
      let sets = 0, improved = 0, compared = 0, loose = 0, fight = null;
      const beaten = [];

      for (const item of s.items) {
        const e = getEx(item.ex);
        const done = e ? work(item) : [];
        if (!done.length) continue;
        const scheme = schemeOf(item, e);
        const rec = (ex[e.id] ||= { xp: 0, best: 0, first: 0, sessions: 0, max: {}, history: [] });
        const isNew = rec.sessions === 0;
        let itemXp = 0, best = 0, total = 0, n = 0;
        const ref = reference(e, rec.history, done, s.bw);
        const stretching = e.category === 'mobility', times = e.type === 'cardio' && (item.hard ?? e.hard) ? T.growth.hardCardio.mult : 1; // hard minutes count double for the cardio level
        if (item.boss) fight = { ...item.boss, ...bossResult(item) };

        for (const set of done) {
          const isCardio = e.type === 'cardio';
          const minutes = (set.s || 0) / 60;
          const base = isCardio
            ? Math.min(minutes, T.xp.maxCardioMinutes) * T.xp.perCardioMinute * e.xp
            : T.xp.perSet * e.xp * clamp(amount(set, scheme.unit) / scheme.min, T.xp.minEffort, 1);
          sets++;
          const order = !isCardio && ++n > T.strength.fullSets ? T.strength.extraSet : 1;
          const q = quality(e, set, ref, s.bw), force = T.xp.perSet * e.xp * q.force * order;
          itemXp += isCardio ? base : force;
          // For the levels of the muscles: the same work, with the research on size (see T.growth).
          const grow = isCardio ? base : T.xp.perSet * e.size * q.muscle;
          const give = (shares, got, count, value) => {
            for (const [m, share] of Object.entries(shares)) {
              if (!(m in got)) continue;
              got[m] += value * share * (!isCardio && count[m] >= T.xp.softCapSets ? T.xp.softCapMult : 1);
              count[m] += share;
              if (got === partGains) volume[m] += value * share / T.xp.perSet;
            }
          };
          // Player XP: the best of the muscle and strength values. A stretch is work too, but it trains no muscle.
          if (stretching) loose += base;
          else {
            give(e.muscles, gains, credits, isCardio ? base : Math.max(grow, force));
            give(e.parts, partGains, partCredits, grow);
            for (const [m, share] of Object.entries(e.muscles)) if (muscles[m] && share >= 1) w.muscleSets[m]++;
            if (!isCardio) for (const [m, share] of Object.entries(e.parts)) w.partSets[m] += share;
          }
          if (e.muscles.cardio) give({ cardio: e.muscles.cardio }, partGains, partCredits, base * times);
          for (const [t, share] of Object.entries(e.traits)) if (t in traits) traitGains[t] += (t === 'strength' && set.r ? force * T.strength.skillRate : base) * share;
          if (isCardio) w.cardioMin += minutes;
          if (stretching) w.stretchSets++;
          if ((e.traits.balance || 0) >= 1) w.balanceSets++;

          const perf = performance(e, set, s.bw);
          best = Math.max(best, perf);
          total += amount(set, scheme.unit);
          const mx = rec.max;
          for (const k of ['w', 'r', 's', 'km']) if (set[k] > (mx[k] || 0)) mx[k] = set[k];
          if (s.bw && set.w > 0 && set.r > 0) mx.bodyweight = Math.max(mx.bodyweight || 0, set.w / s.bw);
        }
        if (!isNew) {
          compared++;
          const prev = rec.history[rec.history.length - 1];
          if (best > prev.best * 1.0001 || (best >= prev.best * 0.9999 && total > prev.total)) { improved++; beaten.push(e.id); }
          if (best > rec.best * 1.0001) prs.push({ ex: e.id, from: rec.best, to: best });
        } else newEx.push(e.id);
        if (isNew) rec.first = best;
        const gainBefore = rec.first ? Math.max(0, rec.best / rec.first - 1) : 0;
        rec.best = Math.max(rec.best, best);
        const gainAfter = rec.first ? rec.best / rec.first - 1 : 0;
        rec.xp += itemXp + Math.max(0, gainAfter - gainBefore) * 100 * T.exerciseGainXp;
        rec.sessions++;
        rec.history.push({ t: s.end, id: s.id, scheme: scheme.id, best, total, sets: done });
        if (item.boss) {
          rec.notch = clamp((rec.notch || 0) + (fight.win ? T.boss.notch.win : fight.tried ? T.boss.notch.loss : 0), 0, T.boss.notch.most);
          if (item.boss.type === 'test' && fight.tried) { rec.tested = { t: s.end, best, win: fight.win }; if (!fight.win) for (const h of rec.history) h.ref = Math.min(known(h), best); } // the test was too heavy: the one-rep max was too high
        }
        const pr = item.program && programs.find((p) => p.id === item.program);
        if (pr) programStep(pr, e, rec, done, s);
        if (inRun && !item.extra) w.plannedSets += Math.min(done.length, item.planned);
      }

      // Weekly slowdown, and faster return to a level already reached.
      for (const p of Object.keys(parts)) {
        if (!(partGains[p] > 0)) continue;
        const C = p === 'cardio' ? T.growth.cardio : T.growth.weekly, x = parts[p];
        const n = p === 'cardio' ? volume[p] * T.xp.perSet / T.xp.perCardioMinute : volume[p];
        recent[p] = recent[p].filter(([t]) => s.end - t < T.growth.weekly.days * DAY); recent[p].push([s.end, n]);
        const week = recent[p].reduce((a, [, v]) => a + v, 0);
        let g = partGains[p] * Math.min(C.maxBonus, Math.pow((C.minutes || C.sets) / week, 1 - C.power));
        if (p === 'cardio') g *= C.perMinute / T.xp.perCardioMinute;
        const back = Math.max(0, x.peak - x.xp); // XP lost earlier
        const fast = Math.max(T.growth.regain, x.peak / T.growth.regainPer);
        partGains[p] = g * fast <= back ? g * fast : g + back * (1 - 1 / fast);
      }
      for (const [t, raw] of Object.entries(traitGains)) if (raw > 0) {
        const K = T.growth.skills, W = T.growth.weekly;
        recentTraits[t] = recentTraits[t].filter(([at]) => s.end - at < W.days * DAY); recentTraits[t].push([s.end, raw]);
        traitGains[t] = raw * K.gives / K.dose[t] * Math.min(W.maxBonus, Math.pow(K.dose[t] / recentTraits[t].reduce((a, [, v]) => a + v, 0), 1 - W.power));
      }

      for (const [list, got, count] of [[muscles, gains, credits], [parts, partGains, partCredits]]) for (const [m, g] of Object.entries(got)) {
        const x = list[m];
        if (g > 0) {
          x.xp += g;
          x.peak = Math.max(x.peak, x.xp);
          if (count[m] >= T.decay.minSets * least(m) || (m === 'cardio' && count[m] >= 1)) x.last = s.end;
          else if (x.last == null) x.last = s.end;
        }
        // The workout remembers if the muscle was planned; the number of days is the one of today's settings.
        x.window = s.windows?.[m] != null ? hold(m) : T.decay.unplannedDays;
      }
      for (const [t, g] of Object.entries(traitGains)) traits[t] += g;
      const effort = loose + Object.values(gains).reduce((a, b) => a + b, 0);
      worked += effort;

      let extra = 0;
      extra += prs.length * T.xp.prBonus;

      w.sessions++; w.sets += sets; w.prs += prs.length; w.improved += improved; w.newExercises += newEx.length;
      w.planned = s.runLength || w.planned;

      // boss, card of the last workout, run
      let runDone = false, runInfo = null, card = null;
      if (fight?.tried) { w.fight = { ...fight, id: s.id }; if (fight.win) extra += T.boss.xp; } else fight = null;
      if (inRun) {
        if (run.card) {
          const stretches = s.items.filter((i) => getEx(i.ex)?.category === 'mobility').reduce((a, i) => a + work(i).length, 0), def = T.perks.find((p) => p.id === run.card.id);
          const minutes = s.items.filter((i) => getEx(i.ex)?.type === 'cardio').flatMap(work).reduce((a, x) => a + (x.s || 0) / 60, 0), plan_ = s.items.filter((i) => !i.extra);
          const won = def && {
            surge: () => sets * 2 >= plan_.reduce((a, i) => a + i.planned, 0), cooldown: () => stretches >= def.sets, battery: () => true, net: () => fight && !fight.win,
            full: () => plan_.every((i) => work(i).length >= i.planned), ontime: () => s.due === dayKey(s.end), turbine: () => minutes >= def.minutes - 1e-6,
            beat: () => beaten.includes(run.card.ex), records: () => prs.length > 0, bet: () => !!fight?.win,
          }[run.card.id]();
          if (def) { card = { ...run.card, won: !!won, xp: won ? def.xp : 0 }; run.cards.push(card); extra += card.xp; }
          run.card = null;
        }
        run.sessions.push(s.id);
        const index = run.sessions.length;
        if (fight) run.boss = fight;
        if (index >= run.length) { runDone = true; extra += T.run.completeXp; }
        else if (s.perk?.id) { run.card = s.perk; if (s.perk.id === 'battery') grace = T.perks.find((p) => p.id === 'battery').days; }
        runInfo = { n: run.n, index, length: run.length };
      }

      // quests
      const quests = [];
      if (!w.mainDone && w.planned && w.sessions >= w.planned) {
        w.mainDone = true;
        extra += T.mainQuestXp;
        quests.push({ id: 'main', text: 'Finish your week', xp: T.mainQuestXp, main: true });
      }
      for (const q of w.quests) if (!q.done && stat(w, q.stat) >= q.target) { q.done = true; extra += q.xp; quests.push(q); }

      // own goals
      const goals = [];
      for (const g of data.goals || []) {
        if (goalsDone[g.id] || s.end < g.created) continue;
        const item = s.items.filter((i) => i.ex === g.ex).flatMap(work);
        if (item.some((x) => goalValue(x, g.kind) >= g.target - 1e-6)) { goalsDone[g.id] = s.end; extra += T.goalXp; goals.push(g); }
      }
      bonus += extra;

      const after = snapshot();
      const skills = [];
      for (const sk of skillList) {
        if (!unlocked[sk.id] && skillProgress(sk, { ex, snap: after }) >= 1) { unlocked[sk.id] = s.end; skills.push(sk); }
      }
      const score = Math.round(effort + extra);
      w.score += score;
      if (inRun) run.score += score;
      results[s.id] = { gains, partGains, traitGains, before, after, prs, newEx, quests, goals, skills, boss: fight, card, run: runInfo, runDone, score, sets, improved, compared, beaten };
      if (runDone) closeRun('done');
    }

    if (past) applyPast();
    decayTo(now);
    if (run && !runAlive(now)) closeRun('lost');
    const snap = snapshot();
    const status = {}, partStatus = {};
    for (const [list, out, now_] of [[muscles, status, snap.muscles], [parts, partStatus, snap.parts]]) for (const [k, m] of Object.entries(list)) {
      const since = m.last == null ? null : activeDays(dayEnd(m.last), now, pauses);
      const limit = m.window == null ? null : m.window + grace;
      out[k] = {
        ...now_[k], peak: level(m.peak, T.curves.muscle).level, last: m.last,
        daysLeft: since == null || limit == null ? null : limit - since,
        condition: since == null ? null : limit == null ? 1 : clamp(1 - (since - limit) / limit, 0, 1),
      };
    }
    const conds = Object.values(status).map((m) => m.condition).filter((c) => c != null);

    const current = weekOf(now);
    let streak = current.sessions >= T.streakMinSessions ? 1 : 0;
    for (let i = 1; (weeks[weekKey(shiftWeek(now, -i))]?.sessions || 0) >= T.streakMinSessions; i++) streak++;

    return {
      me: data.profile || {},
      muscles: status, parts: partStatus, traits: snap.traits, player: { ...snap.player, rank: rank(snap.player.level) },
      condition: conds.length ? conds.reduce((a, b) => a + b, 0) / conds.length : null,
      ex, unlocked, goalsDone, weeks, week: current, results, runs, run, streak, sessions, programs,
      stat: (name) => stat(current, name),
      paused: pauses.some((p) => p.from <= now && (p.to == null || p.to > now)),
    };
  }

  const goalValue = (set, kind) => (kind === 'w' ? (set.r > 0 || set.s > 0 ? set.w || 0 : 0) : set[kind] || 0);

  // The ladders of T.skills with their goals in order, in the unit of the user: { strength: [{ id, name, ex, steps: [{ id, label, text, need }] }], ... }
  // A goal in times the body weight takes its place between the others.
  function ladders(settings = {}) {
    const unit = settings.unit === 'lb' ? 'lb' : 'kg', u = unitKg(unit), bw = settings.bodyweight || 75, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    const goals = (l, under) => {
      const label = { kg: (v) => `${under ? '+' : ''}${v} ${unit}`, bodyweight: (v) => (v === 1 ? 'Your body weight' : `${v} × body weight`), reps: (v) => many(v, 'rep'), sec: (v) => (v < 120 ? `${v} seconds` : `${v / 60} minutes`), min: (v) => `${v} minutes`, km: (v) => (v === 21.1 ? 'Half marathon' : v === 42.2 ? 'Marathon' : `${v} km`), level: (v) => `Level ${v}` };
      return Object.keys(label).flatMap((k) => (l[k === 'kg' ? unit : k] || []).map((v) => ({
        id: `${k === 'kg' ? unit : k}${v}`, at: k === 'kg' ? v * u : k === 'bodyweight' ? v * bw : v, label: under ? `${under} ${label[k](v)}` : label[k](v), nick: l.names?.[`${k}${v}`],
        need: k === 'level' ? { trait: l.trait, level: v } : { any: l.any, [k]: k === 'kg' ? v * u : v },
      }))).sort((a, b) => a.at - b.at);
    };
    return Object.fromEntries(Object.entries(T.skills).map(([trait, list]) => [trait, list.map((l) => {
      const all = [...goals(l), ...(l.more ? goals(l.more, l.more.name).map((g) => ({ ...g, id: 'more-' + g.id })) : [])];
      return { id: l.id, name: l.name, ex: l.any?.length && l.id !== 'cardio' ? l.any[0] : null, steps: all.map((g, n) => ({ ...g, id: `${l.id}-${g.id}`, ladder: l.id, trait, n, text: l.trait ? `${l.name} ${g.need.level}` : `${l.name}: ${(g.label[0].toLowerCase() + g.label.slice(1)).replace(/(\d) (?=[a-z])/g, '$1\u00a0')}` })) };
    })]));
  }
  // Best result for a goal, in its own unit.
  function skillBest({ need: n }, { ex, snap }) {
    if (n.trait) return snap.traits[n.trait].level + snap.traits[n.trait].progress;
    const of = { kg: 'w', bodyweight: 'bodyweight', reps: 'r', sec: 's', min: 's', km: 'km' }, k = Object.keys(of).find((x) => n[x]), best = Math.max(0, ...n.any.map((id) => ex[id]?.max?.[of[k]] || 0));
    return k === 'min' ? best / 60 : best;
  }
  function skillProgress(sk, at) {
    const n = sk.need, v = skillBest(sk, at), p = n.trait ? (v - 1) / (n.level - 1) : v / (n.kg || n.bodyweight || n.reps || n.sec || n.min || n.km);
    return p > 1 - 1e-6 ? 1 : Math.max(0, p);
  }

  // ---------- suggestions ----------
  function step(e, schemeId, settings) {
    const unit = settings.unit;
    const own = unit === 'kg' ? e.stepKg : e.stepLb;
    if (own) return own;
    const table = { ...T.steps[unit], ...(settings.steps?.[unit] || {}) };
    const key = e.equipment in table ? e.equipment : 'other';
    return table[key] * (schemeId === 'heavy' ? e.stepMult : 1);
  }
  const unitKg = (unit) => (unit === 'lb' ? LB : 1);

  // What to do today for one exercise. Weights are in kg; null means "you choose".
  function suggest(exId, item, state, settings, now = Date.now()) {
    const out = plan(exId, item, state, settings, now);
    // After a switch between kg and lb, 67.5 kg would read 148.81 lb: use the nearest real weight.
    if (out.weight && !out.program) {
      const u = unitKg(settings.unit), shown = out.weight / u;
      if (Math.abs(shown * 4 - Math.round(shown * 4)) > 0.01) {
        const grid = step(out.e, 'any', settings);
        out.weight = Math.max(grid, Math.round(shown / grid) * grid) * u;
      }
    }
    return out;
  }
  // A careful guess for the very first time, from body weight and experience.
  // One-rep max of the whole load (body weight + extra weight - help) of the last sessions of an exercise.
  function loadMax(id, state, bw) {
    const e = getEx(id), hist = state.ex[id]?.history || [];
    if (!hist.length) return 0;
    if (e.type === 'weight') return reference(e, hist, [], bw);
    if (!bw || (e.type !== 'body' && e.type !== 'assist')) return 0;
    let max = 0;
    for (const h of hist.slice(-T.growth.reps.sessions)) for (const s of h.sets || []) {
      const load = bw - (e.type === 'assist' ? s.w || 0 : 0);
      if (load > 0 && s.r > 0) max = Math.max(max, load * (s.r === 1 ? 1 : 1 + Math.min(s.r, T.progression.e1rmMaxReps) / 30));
    }
    return max;
  }
  // One-rep max of an exercise never done, from the others: same family first, then a linked family (families.js).
  // The most recent one wins. The exercise's own history always comes before this (plan). Each rough step takes a little off (familyMargin).
  function borrowed(id, state, settings) {
    const bw = settings.bodyweight, ways = [];
    const add = (target, f, factor, steps, linked) => { // target ratio in its family, the family of the source
      for (const [x, r] of f.of) if (x !== id && ratioOf(r) && exercises.has(x)) ways.push({ x, factor: (factor * target) / ratioOf(r), steps: steps + rough(r) + (getEx(x).type === 'weight' ? 0 : 1), linked }); // body weight moves: rough too
    };
    const mine = (famIn.get(id) || []).filter(({ r }) => ratioOf(r));
    for (const { f, r } of mine) add(ratioOf(r), f, 1, rough(r), 0);
    for (const [a, b, k] of LINKS) {
      const A = FAMILIES.find((f) => f.id === a), B = FAMILIES.find((f) => f.id === b);
      if (!B && b === id) add(1, A, k, 1, 1);
      for (const { f, r } of mine) {
        if (f === B) add(ratioOf(r), A, k, 1 + rough(r), 1);
        if (f === A && B) add(ratioOf(r), B, 1 / k, 1 + rough(r), 1);
      }
    }
    let best = null;
    for (const w of ways) {
      const max = loadMax(w.x, state, bw), t = state.ex[w.x]?.history?.at(-1)?.t || 0;
      if (max > 0 && (!best || w.linked < best.linked || (w.linked === best.linked && (t > best.t || (t === best.t && w.steps < best.steps))))) best = { ...w, max, t };
    }
    if (!best) return null;
    const m = T.progression.familyMargin;
    return { from: best.x, max: best.max * best.factor * m[Math.min(best.steps, m.length - 1)] };
  }
  // First weight of an exercise from another one of the family. false: nothing to go by.
  function fromFamily(out, state, settings, down) {
    const { e, scheme } = out;
    if (e.type !== 'weight') return false;
    const est = borrowed(e.id, state, settings);
    if (!est) return false;
    const w = down(est.max / (1 + (scheme.min + (scheme.max - scheme.min) / 2 + T.progression.repsInReserve) / 30) - bodyLoad(e, settings.bodyweight));
    if (!(w > 0)) return false;
    Object.assign(out, { weight: w, why: `Estimated from your ${getEx(est.from).name}. Change it if it feels too light or too heavy.`, kind: 'estimate' });
    return true;
  }
  function firstWeight(out, me, settings) {
    const { e, scheme } = out, s = T.start, level = s.level[me?.experience];
    if (!level || !settings.bodyweight || e.type !== 'weight' || e.equipment === 'Bodyweight') return;
    const main = Object.entries(e.muscles).sort((a, b) => b[1] - a[1])[0]?.[0];
    const share = s.lifts[e.id] ?? (s.categories[e.category] || s.categories.isolation) * (e.equipment === 'Dumbbell' ? s.oneDumbbell : 1);
    const u = unitKg(settings.unit), grid = step(e, 'any', settings) * u;
    const kg = settings.bodyweight * share * level * (me.sex === 'f' ? s.woman[main] || 0.7 : 1) * (scheme.unit === 'reps' && scheme.min >= 10 ? s.highrep : 1);
    out.weight = Math.max(e.equipment === 'Barbell' ? s.bar[settings.unit] * u : grid, Math.floor(kg / grid + 1e-6) * grid);
    out.why = 'Starting guess. Change it if it feels too light or too heavy.';
  }
  // ---------- ready-made programs (programs.js) ----------
  // The one-rep max a share is taken from: the one typed in the program, or else the one estimated from the sets.
  // self: the max of this exercise itself (the opposite stance deadlift), or the deadlift until it has one.
  function maxFor(of, e, state, settings) {
    const bw = settings.bodyweight, est = (id) => (getEx(id) ? reference(getEx(id), state.ex[id]?.history || [], [], bw) : 0);
    if (of === 'self') { const own = est(e.id); if (own) return { kg: own, of: 'self', set: false }; of = 'deadlift'; }
    const typed = settings.maxes?.[of], kg = typed || est(T.rx.maxes[of]);
    return kg ? { kg, of, set: !!typed } : null;
  }
  // A set at a share of a one-rep max: the weight in the middle of the range, rounded like the sheet.
  function percentDay(e, item, state, settings) {
    const rx = item.rx, m = maxFor(rx.of, e, state, settings);
    if (!m) return null;
    const grid = T.rx.round[settings.unit] * unitKg(settings.unit), round = (kg) => Math.max(grid, Math.round(kg / grid + 1e-9) * grid);
    const [a, b = a] = rx.pct, scheme = schemeOf(item, e), n = item.sets || scheme.sets;
    return { e, scheme, sets: n, min: scheme.min, max: scheme.max, unit: 'reps', weight: round(m.kg * (a + b) / 2), fill: Array(n).fill(scheme.min), aim: null, kind: 'share', fixed: true,
      share: { a, b, lo: round(m.kg * a), hi: round(m.kg * b), max: m.kg, of: m.of, set: m.set },
      why: m.set ? `From the one-rep max of the program.` : `From your estimated one-rep max. Type your real max in the split.` };
  }
  // What a program adds around the sets: warm-ups, the drop or the mini-sets after a set, and the prescription to show.
  function dress(out, item, settings) {
    const rx = item.rx;
    if (!rx) return out;
    out.rx = rx;
    const u = unitKg(settings.unit), grid = step(out.e, 'any', settings) * u, W = out.weight, loaded = W != null && ['weight', 'carry', 'assist'].includes(out.e.type) && out.e.type !== 'assist';
    const down = (kg) => Math.max(grid, Math.floor(kg / grid + 1e-6) * grid), X = T.rx.warmup;
    if (rx.warm) out.warmups = Array.from({ length: rx.warm }, (_, i) => {
      const share = rx.warm === 1 ? X.one : X.from + (X.to - X.from) * i / (rx.warm - 1);
      return { w: loaded ? Math.max(out.e.equipment === 'Barbell' ? T.start.bar[settings.unit] * u : 0, down(W * share)) : W, r: out.unit === 'reps' ? X.reps[Math.min(i, X.reps.length - 1)] : null, s: out.unit === 'sec' ? Math.round(out.min / 2) : null };
    });
    const t = rx.tech, on = (i) => !t.last || i === out.sets - 1;
    if (t?.kind === 'drop') out.parts = Array.from({ length: out.sets }, (_, i) => (on(i) ? [{ kind: 'drop', w: loaded ? down(W * (1 - (t.cut[0] + t.cut[1]) / 2)) : W, r: t.reps || out.min }] : []));
    if (t?.kind === 'myo') out.parts = Array.from({ length: out.sets }, (_, i) => (on(i) ? t.mini.map((r) => ({ kind: 'myo', w: W, r })) : []));
    return out;
  }
  function plan(exId, item, state, settings, now) {
    const e = getEx(exId);
    if (item.rx?.pct) { const d = percentDay(e, item, state, settings); if (d) return dress(d, item, settings); }
    return dress(planOf(exId, item, state, settings, now), item, settings);
  }
  function planOf(exId, item, state, settings, now) {
    const e = getEx(exId), now_ = state.programs?.find((p) => p.ex === exId && !p.end && p.done < (T.programs[p.kind].perWeek === 1 ? Infinity : p.size) && !(T.programs[p.kind].perWeek === 1 && p.lastWeek === weekKey(now)));
    if (now_) return programDay(now_, e, settings);
    const scheme = T.schemes[item.scheme]?.program ? schemeOf({}, e) : schemeOf(item, e);
    const nSets = item.sets || scheme.sets;
    const u = unitKg(settings.unit);
    const inc = step(e, scheme.id, settings) * u;
    const grid = step(e, 'any', settings) * u;
    const down = (kg) => Math.max(0, Math.floor(kg / grid + 1e-6) * grid);
    const out = { e, scheme, sets: nSets, min: scheme.min, max: scheme.max, unit: scheme.unit, weight: null, fill: Array(nSets).fill(scheme.min), aim: null, why: 'First time: pick a weight you can control.', kind: 'new' };
    const loaded = ['weight', 'carry', 'assist'].includes(e.type);
    if (!loaded) out.why = 'First time: find your starting point.';
    const history = state.ex[exId]?.history || [];
    if (!history.length) { if (!fromFamily(out, state, settings, down)) firstWeight(out, state.me, settings); return out; }

    const lastAny = history[history.length - 1];
    const same = history.filter((h) => h.scheme === scheme.id);
    const last = T.schemes[lastAny.scheme]?.program ? null : same[same.length - 1]; // after a program, the weight starts again from the one-rep max
    const away = activeDays(lastAny.t, now) >= T.progression.layoffDays;

    if (!last) {
      if (e.type !== 'weight') { out.why = 'New scheme for this exercise.'; return out; }
      const bw = bodyLoad(e, settings.bodyweight);
      const best = Math.max(...history.slice(-5).map(known));
      const target = best / (1 + (scheme.min + (scheme.max - scheme.min) / 2 + T.progression.repsInReserve) / 30) - bw;
      out.weight = down(target * (away ? T.progression.layoffTo : 1));
      out.why = 'Estimated from your other sets.';
      out.kind = 'estimate';
      return out;
    }

    // Work weight: the one used for most sets (the heaviest if tied).
    const normal = (h) => { const l = h.sets.filter((x) => !x.boss); return l.length ? l : h.sets; }; // without the attempts against a boss
    const workWeight = (h) => {
      const count = new Map();
      for (const s of normal(h)) count.set(s.w ?? null, (count.get(s.w ?? null) || 0) + 1);
      return [...count].sort((a, b) => b[1] - a[1] || (b[0] || 0) - (a[0] || 0))[0][0];
    };
    const W = loaded ? workWeight(last) : null;
    const at = normal(last).filter((s) => !loaded || (s.w ?? null) === W).map((s) => amount(s, scheme.unit));
    const need = Math.max(1, nSets - last.sets.filter((s) => s.boss).length);
    const reached = at.length >= need && at.slice(0, need).every((v) => v >= scheme.max);
    const missed = (h) => { const ww = loaded ? workWeight(h) : null; return normal(h).some((s) => (!loaded || (s.w ?? null) === ww) && amount(s, scheme.unit) < scheme.min); };
    const recent = same.slice(-T.progression.missesBeforeDrop);
    const stuck = recent.length >= T.progression.missesBeforeDrop && recent.every((h) => missed(h) && (!loaded || workWeight(h) === W));
    const lighter = (f) => (e.type === 'assist' ? W + inc : down(W * f));
    out.weight = W;
    // The goal of the skill tree on every set: ready for the next step (the app offers it). With a machine that helps: only once it hardly helps.
    const goal = placeOf(exId)?.goal, unit = e.type === 'hold' ? 'sec' : 'reps', all = at.length >= need ? Math.min(...at.slice(0, need)) : 0;
    if (!away && goal && ['body', 'hold', 'assist'].includes(e.type) && scheme.unit === unit && all >= goal && (e.type !== 'assist' || W <= Math.max(inc, (settings.bodyweight || 0) * T.offer.help))) out.ready = all;

    if (away) {
      if (loaded && W != null) out.weight = lighter(T.progression.layoffTo);
      out.why = 'Back after a break: start lighter.';
      out.kind = 'down';
      return out;
    }
    const padded = Array.from({ length: nSets }, (_, i) => at[i] ?? at[at.length - 1]), more = (plus, why, top = Infinity) => {
      out.fill = padded.map((v) => Math.round(v)); out.aim = out.fill.map((v) => Math.min(Math.max(v, top), v + plus)); out.why = why; out.more = true;
    };
    if (scheme.open) { // AMRAP: beat the reps of last time. With a weight: well over the minimum, the weight goes up
      const top = Math.round(Math.max(scheme.min, ...at));
      if (e.type === 'weight' && W != null && top >= scheme.min + T.rx.amrapUp) {
        Object.assign(out, { weight: W + inc, fill: Array(nSets).fill(scheme.min), kind: 'up', why: 'Many reps last time: weight goes up.' });
      } else Object.assign(out, { fill: Array(nSets).fill(top), aim: Array(nSets).fill(top + 1), more: true, kind: 'same', why: 'As many as you can: beat last time.' });
      return out;
    }
    if (reached) {
      out.kind = 'up';
      if (e.type === 'weight' && scheme.unit === 'reps') {
        const load = bodyLoad(e, settings.bodyweight), can = (w) => Math.floor(30 * (known(last) / (w + load) - 1) + 1e-6);
        if (can(W + inc) < scheme.min && Math.min(...at) < T.progression.moreReps) { more(1, 'The next weight is a big jump: one more rep first.'); out.kind = 'same'; return out; }
        out.weight = W + inc;
        while (can(out.weight + inc) >= scheme.max) out.weight += inc;
        out.why = 'Top of the range reached: weight goes up.';
      } else if (e.type === 'assist') {
        out.weight = Math.max(0, W - inc);
        out.why = W > 0 ? 'Top of the range reached: less help today.' : 'You no longer need help: try the full version.';
      } else if (loaded) { out.weight = W + inc; out.why = 'Top of the range reached: weight goes up.'; }
      else if (scheme.unit === 'reps') { more(1, out.ready && nextStep(exId, getEx) ? 'Top of the range reached: add a rep, or try a harder version.' : 'Top of the range reached: keep adding reps.'); }
      else if (scheme.unit === 'sec' && e.category !== 'mobility') more(scheme.add, 'Top of the range reached: hold a little longer.', T.growth.reps.mostSec);
      else { more(0, scheme.unit === 'min' ? 'Top of the range reached: same time, a little faster.' : 'Top of the range reached: keep it.'); out.aim = null; }
      return out;
    }
    if (stuck) {
      out.kind = 'down';
      if (loaded && W != null) out.weight = lighter(T.progression.dropTo);
      out.why = loaded ? 'Two hard sessions in a row: lighter to rebuild.' : 'Two hard sessions in a row: aim for the minimum.';
      return out;
    }
    // Mixed weights, or no set in the range: the one-rep max gives the weight.
    if (e.type === 'weight' && scheme.unit === 'reps' && W != null && (at.length * 2 <= normal(last).length || Math.max(...at) < scheme.min)) {
      const bw = settings.bodyweight, max = reference(e, history, [], bw);
      const w = Math.max(e.equipment === 'Barbell' ? Math.min(W, T.start.bar[settings.unit] * u) : 0, down(max / (1 + ((scheme.min + scheme.max) / 2 + T.progression.repsInReserve) / 30) - bodyLoad(e, bw)));
      out.weight = w;
      out.fill = Array(nSets).fill(Math.max(scheme.min, repsAt(e, scheme, w, max, bw) ?? scheme.min));
      out.why = 'Weight estimated from your one-rep max.';
      out.kind = 'estimate';
      return out;
    }
    const plus = scheme.add || 1;
    out.kind = 'same';
    out.fill = Array.from({ length: nSets }, (_, i) => at[i] ?? at[at.length - 1] ?? scheme.min).map((v) => Math.round(v));
    out.aim = out.fill.map((v) => Math.min(scheme.max, Math.max(scheme.min, v + plus)));
    out.why = scheme.unit === 'reps' ? 'Same weight: add a rep where you can.' : 'Go a little longer than last time.';
    if (!loaded && scheme.unit === 'reps') out.why = 'Add a rep where you can.';
    return out;
  }

  // The variant of a body weight skill to train now (T.variants), from what the person can do: mine = { v: variant done with good form,
  // n: best seconds or reps in one set }. Nothing yet: the first one. The goal of a variant reached: the next one, from its start.
  // sets of `work` seconds or reps, up to `goal`. fits: only the variants that are possible (in the app, with this equipment).
  function variantNow(id, mine, fits = (x) => !!getEx(x)) {
    const L = T.variants[id], steps = L?.steps.filter(([x]) => fits(x)) || []; if (!steps.length) return null;
    const all = L.steps.findIndex(([x]) => x === mine?.v), had = steps.findLastIndex(([x]) => L.steps.findIndex(([y]) => y === x) <= all), at = Math.max(0, had), done = had >= 0 && steps[at][0] === mine.v ? mine.n || 0 : had >= 0 ? steps[at][2] : 0;
    const i = done >= steps[at][2] && steps[at + 1] ? at + 1 : at, [ex, name, goal] = steps[i], fresh = i > at || !done;
    return { ex, name, goal, unit: L.unit, sets: L.sets, work: fresh ? Math.min(L.start, goal) : Math.max(1, Math.min(goal, Math.round(done * T.variantShare))), next: steps[i + 1] || null, moved: i > at, step: i };
  }
  // The next step of the skill tree that is in the app and possible with the equipment.
  const nextVersion = (id, data) => nextStep(id, (x) => getEx(x) && canDo(getEx(x), gearOf(data)));
  const stepGoal = (id) => placeOf(id)?.goal ?? null;

  // ---------- programs ----------
  // { id, kind, ex, max: training max in kg, start, end }. Everything else is counted again from the workouts.
  const extraWeight = (p, e, unit) => T.programs[p.kind].add[unit][e.category === 'power_lower' ? 'lower' : 'upper'] * unitKg(unit);
  function programDay(p, e, settings) {
    const P = T.programs[p.kind], u = unitKg(settings.unit), grid = step(e, 'any', settings) * u, round = (kg) => Math.max(grid, Math.round(kg / grid) * grid);
    const cycle = P.perWeek === 1, week_ = cycle ? p.done % P.weeks : Math.floor(p.done / P.days.length), day = cycle ? 0 : p.done % P.days.length;
    const rows = cycle ? P.days[week_] : Array(P.days[day][0]).fill(P.days[day].slice(1)), weights = rows.map(([, share]) => round(p.max * share + (cycle ? 0 : week_ * extraWeight(p, e, settings.unit))));
    const reps = rows.map(([r]) => r);
    return { e, scheme: { id: p.kind, ...T.schemes[p.kind] }, sets: rows.length, min: Math.min(...reps), max: Math.max(...reps), unit: 'reps', weight: Math.max(...weights), weights, fill: reps, aim: null, open: cycle, kind: 'program', program: p.id,
      why: cycle ? `${P.weeks}-week cycle ${Math.floor(p.done / P.weeks) + 1}, week ${week_ + 1}. Last set: as many clean reps as you can.` : `Week ${week_ + 1} of ${P.weeks}, day ${day + 1} of ${P.days.length}.` };
  }
  // After a workout of a program: count it. At the end of a 5/3/1 cycle the weights go up, or start again from the new one-rep max after a missed set.
  function programStep(p, e, rec, done, s) {
    const P = T.programs[p.kind], cycle = P.perWeek === 1;
    if (cycle) {
      const reps = P.days[p.done % P.weeks].map(([r]) => r);
      p.missed ||= done.length < reps.length || done.slice(0, reps.length).some((x, i) => x.r < reps[i]);
      if ((p.done + 1) % P.weeks === 0) { p.max = p.missed ? P.of * reference(e, rec.history, [], s.bw) : p.max + extraWeight(p, e, p.unit || 'kg'); p.missed = false; }
    }
    p.done++; p.lastWeek = weekKey(s.end);
  }
  // What to know before a program starts: the training max, and the reasons to wait.
  function programInfo(kind, exId, data, state, now = Date.now()) {
    const P = T.programs[kind], e = getEx(exId), hist = state.ex[exId]?.history || [], max = reference(e, hist, [], data.settings.bodyweight), bw = data.settings.bodyweight, need = P.least?.[exId]?.[data.profile?.sex === 'f' ? 'f' : 'm'], notes = [];
    if (need && bw && max < need * bw) notes.push('weak');
    if (P.least && !['pro', 'hacker'].includes(data.profile?.experience) && !(state.sessions[0] && now - state.sessions[0].end > 365 * DAY)) notes.push('young');
    return { max, training: P.of * max, notes, days: typical(data).flat().filter((p) => p.workout.items.some((i) => i.ex === exId)).length, need: need && bw ? need * bw : null };
  }

  // ---------- bosses ----------
  // The bosses of an exercise. Usually one. first: the body group of its first main muscle. Two entries with the same rule share their exercises: one of them is drawn each week (who in chooseBoss).
  const bossesOf = (exId, type) => {
    const e = getEx(exId), fits_ = (b) => (b.type ? b.type === type : b.category ? b.category === e.category : b.ids ? new RegExp(b.ids).test(exId) : b.main ? e.main.includes(b.main) : b.first ? PARTS[e.main[0]]?.bar === b.first : b.group ? e.muscles[b.group] >= 1 && !e.main.some((p) => PARTS[p]?.bar !== b.group) : true);
    const rule = (b) => JSON.stringify([b.type, b.category, b.ids, b.main, b.first, b.group]), first = T.bosses.find(fits_);
    return first ? T.bosses.filter((b) => rule(b) === rule(first)) : [];
  };
  const bossOf = (exId, type, who) => { const l = bossesOf(exId, type); return l.find((b) => b.id === who) || l[0]; };
  // Did the sets of this item reach the goal of the boss? Attempts are marked { boss: true }, except for a volume or cardio boss.
  function bossResult(item) {
    const g = item.boss, e = getEx(item.ex), sets = work(item), light = (x) => g.w == null || (e.type === 'assist' ? (x.w || 0) <= g.w + 0.01 : (x.w || 0) >= g.w - 0.01);
    if (g.total) { const l = sets.filter(light).slice(0, g.sets), sum = l.reduce((a, x) => a + (x.r || 0), 0); return { win: sum >= g.total, tried: l.length > 0, got: sum }; }
    const l = sets.filter((x) => x.boss || e.type === 'cardio');
    return { win: l.some((x) => light(x) && (g.r ? x.r >= g.r : x.s >= g.s - 0.5)), tried: l.length > 0, got: Math.max(0, ...l.map((x) => (g.r ? x.r : x.s) || 0)) };
  }
  // The weight and reps of the last session, for the most frequent weight.
  function lastWork(hist) {
    const h = [...hist].reverse().find((x) => !T.schemes[x.scheme]?.program) || hist.at(-1), l = h.sets.filter((x) => !x.boss), sets = l.length ? l : h.sets, n = new Map();
    for (const x of sets) n.set(x.w ?? null, (n.get(x.w ?? null) || 0) + 1);
    const w = [...n].sort((a, b) => b[1] - a[1] || (b[0] || 0) - (a[0] || 0))[0][0];
    return { h, w, sets: sets.filter((x) => (x.w ?? null) === w) };
  }
  // The exact goal today, from the last workouts. null if it cannot be set.
  function bossGoal(boss, data, state, now = Date.now()) {
    const B = T.boss, S = data.settings, { ex: id, type } = boss, e = getEx(id), x = state.ex[id], lv = x?.notch || 0, hist = x?.history || [], who = bossOf(id, type, boss.who);
    if (!e || !who) return null;
    const out = { id: who.id, name: who.name, type, ex: id }, u = unitKg(S.unit), grid = step(e, 'any', S) * u, weighted = ['weight', 'assist', 'carry'].includes(e.type);
    if (type === 'harder') {
      if (hist.length) { const l = lastWork(hist); return { ...out, ...(e.type === 'weight' ? { w: Math.max(grid, l.w || 0) } : {}), r: Math.max(...l.sets.map((s) => s.r || 0)) + 1 }; }
      if (e.type !== 'weight') return { ...out, r: B.harderReps };
      // The first time with extra weight: the one-rep max of body and weight together, from the reps without weight.
      const reps = reference(getEx(boss.from), state.ex[boss.from]?.history, [], S.bodyweight), load = bodyLoad(e, S.bodyweight), extra = e1rm(0, reps, e, S.bodyweight) * B.harderSafe / (1 + B.harderReps / 30) - load;
      return { ...out, w: Math.max(grid, Math.floor(extra / grid + 1e-6) * grid), r: B.harderReps };
    }
    if (!hist.length) return null;
    const { h, w, sets } = lastWork(hist), scheme = schemeOf({ scheme: h.scheme }, e), W = weighted ? w : undefined, top = Math.max(...sets.map((s) => s.r || 0)), sec = Math.max(...sets.map((s) => s.s || 0));
    if (type === 'test') {
      const est = reference(e, hist, [], S.bodyweight), max = Math.floor(((est * (1 + B.testStep * lv)) / (1 + B.testReps / 30) - bodyLoad(e, S.bodyweight)) / grid + 1e-6) * grid;
      return max > 0 ? { ...out, w: max, r: B.testReps } : null;
    }
    if (type === 'volume') return { ...out, w: W, sets: sets.length + 1, total: Math.ceil(sets.reduce((a, s) => a + (s.r || 0), 0) * (sets.length + 1) / sets.length * (B.volume + B.volumeStep * lv)) };
    if (type === 'endurance') return { ...out, w: W, s: e.type === 'cardio' ? Math.ceil(sec / 60 * (B.long + B.longStep * lv)) * 60 : Math.ceil(sec * (B.long + B.longStep * lv) / 5) * 5 };
    if (type === 'comeback') {
      const g = suggest(id, { scheme: h.scheme }, state, S, now);
      return scheme.unit === 'reps' ? { ...out, w: weighted ? g.weight : undefined, r: Math.round((scheme.min + scheme.max) / 2) } : { ...out, w: W, s: Math.ceil(sec * 0.8 / 5) * 5 };
    }
    return scheme.unit === 'reps' ? { ...out, w: W, r: top + (type === 'revanche' ? 0 : 1 + Math.round(lv / 2)) } : { ...out, w: W, s: Math.ceil(sec * (type === 'revanche' ? 1 : B.long) / 5) * 5 };
  }
  // One boss for the workouts left this week: [type, exercise, place]. Never something the user does not train.
  function chooseBoss(data, state, now) {
    const B = T.boss, left = week(data, now).flat().filter((p) => !p.session && p.due >= dayKey(now)), plan_ = typical(data).flat(), inPlan = new Set(plan_.flatMap((p) => p.workout.items.map((i) => i.ex)));
    const old = Object.entries(data.calendar || {}).filter(([k]) => k < weekKey(now)).sort(([a], [b]) => (a < b ? 1 : -1)).map(([, c]) => c.boss).filter(Boolean), pool = [];
    const add_ = (p, type, ex, more = {}) => {
      const weight = B.weights[type] * (B.classics.includes(more.from || ex) ? B.classic : 1) * (old[0]?.ex === ex ? 0.2 : old[1]?.ex === ex ? 0.5 : 1) * (old[0]?.type === type ? 0.5 : 1), b = { ex, type, ...more, due: p.due, workout: p.workout.id };
      if (bossGoal(b, data, state, now)) pool.push([weight, b]);
    };
    const stretchOnly = plan_.every((p) => kind(p.workout) === 'stretch'), where = new Map();
    for (const p of left) for (const i of p.workout.items) where.set(i.ex, [p, i]); // the last workout of the week with it
    for (const [id, [p, i]] of where) {
      const e = getEx(id), x = state.ex[id], hist = x?.history || [];
      if (!e || !hist.length || (e.category === 'mobility' && !stretchOnly) || state.programs.some((q) => q.ex === id && !q.end && q.done < q.size)) continue;
      const g = suggest(id, i, state, data.settings, now), last = lastWork(hist), top = Math.max(...last.sets.map((s) => s.r || 0)), up = hist.filter((h, n) => n && h.best > Math.max(...hist.slice(0, n).map((y) => y.best)) * 1.0001).at(-1) || hist[0];
      if (g.kind === 'down') { add_(p, 'comeback', id); continue; }
      if (['hold', 'carry', 'cardio'].includes(e.type)) { add_(p, 'endurance', id); continue; }
      if (hist.length >= 2 && e.type === 'weight' && /^power/.test(e.category) && !(x.tested && activeDays(x.tested.t, now) < B.testEvery)) {
        const goal = bossGoal({ ex: id, type: 'test' }, data, state, now), done = Math.max(0, ...hist.flatMap((h) => h.sets).filter((s) => s.r >= B.testReps).map((s) => s.w || 0));
        if (goal && goal.w > done + 0.01) add_(p, 'test', id);
      }
      const next = e.type === 'body' && top >= B.harderAt && nextVersion(id, data);
      if (next && ['body', 'weight'].includes(getEx(next).type)) add_(p, 'harder', next, { from: id });
      else if (hist.length >= 3 && now - up.t > B.stale * DAY) add_(p, 'volume', id);
      else add_(p, 'reps', id);
    }
    for (const id of B.classics) { // done before, then forgotten for weeks, while its muscles are still trained
      const e = getEx(id), hist = state.ex[id]?.history || [], host = left.filter((p) => p.workout.items.some((i) => getEx(i.ex)?.main.some((m) => e.main.includes(m)))).at(-1);
      if (inPlan.has(id) || hist.length < 2 || !host || !canDo(e, gearOf(data)) || activeDays(hist.at(-1).t, now) < B.away) continue;
      add_(host, 'revanche', id);
    }
    if (!pool.length) return null;
    let at = seeded('boss' + weekKey(now))() * pool.reduce((a, [w]) => a + w, 0);
    const it = (pool.find(([w]) => (at -= w) <= 0) || pool.at(-1))[1], l = bossesOf(it.ex, it.type);
    return l.length > 1 ? { ...it, who: l[Math.floor(seeded('who' + weekKey(now))() * l.length)].id } : it;
  }
  // The boss of this workout, with its goal. due: day it is planned for. If the day was missed, the next workout with the exercise takes it.
  function bossFor(data, state, workoutId, due, now = Date.now()) {
    const b = state.week.boss;
    if (!b || state.week.fight || !due) return null;
    const ok = workoutId === b.workout && due === b.due || (b.due < dayKey(now) || !week(data, now).flat().some((p) => p.due === b.due && !p.session)) && weekKey(now) === weekKey(new Date(`${due}T12:00`)) && data.workouts.find((w) => w.id === workoutId)?.items.some((i) => i.ex === (b.from || b.ex));
    return ok ? bossGoal(b, data, state, now) : null;
  }
  // Puts the boss in the sets of a workout. blank: what every new set needs. warm: adds two lighter sets first. Pull-ups and dips: one without weight, one with half of it.
  function addBoss(items, goal, blank = {}, warm = null) {
    const set = (more) => JSON.parse(JSON.stringify({ ...blank, w: goal.w, ...more })), e = getEx(goal.ex);
    let it = items.find((i) => i.ex === goal.ex);
    if (!it) items.unshift(it = { ex: goal.ex, scheme: e.scheme, planned: 1, extra: true, sets: [] });
    it.boss = goal;
    if (goal.total) it.sets = Array.from({ length: goal.sets }, (_, i) => set({ r: Math.floor(goal.total / goal.sets) + (i < goal.total % goal.sets ? 1 : 0) }));
    else if (e.type === 'cardio') it.sets[0] = { ...(it.sets[0] || blank), s: goal.s };
    else it.sets.splice(0, 1, set({ ...(goal.r ? { r: goal.r } : { s: goal.s }), boss: true }));
    if (warm && e.type === 'weight' && goal.w > 0) {
      const body = e.equipment === 'Bodyweight', grid = step(e, 'any', warm) * unitKg(warm.unit), least_ = body ? 0 : e.equipment === 'Barbell' ? T.start.bar[warm.unit] * unitKg(warm.unit) : grid;
      it.sets.unshift(...(body ? [[0, 5], [0.5, 3]] : [[0.5, 8], [0.75, 4]]).map(([share, r]) => ({ ...blank, w: Math.min(goal.w, Math.max(least_, Math.round(goal.w * share / grid) * grid)), r, warm: true })));
    }
    return it;
  }

  // ---------- the week: side quests and boss, written once ----------
  // Returns true when data.calendar changed. Call it when the app opens and when the plan changes.
  function prepareWeek(data, state, now = Date.now()) {
    const key = weekKey(now), plan_ = week(data, now).flat(), had = data.calendar?.[key];
    const usual = typical(data).flat(), sig = JSON.stringify([usual.map((p) => [p.day, p.split.id, p.workout.id, p.workout.items.map((i) => [i.ex, i.sets, i.scheme])]), followed(data).map((s) => [s.id, !!s.fixed, s.workouts]), gearOf(data)]);
    // The boss stays with its workout. In a flexible split, it moves with it when a day is missed or done early. If the workout moved to next week, another boss comes.
    // due '': no day left for it, so the next workout with the exercise takes it.
    const stays = (b) => {
      const has = (w) => w.id === b.workout && (b.type === 'revanche' || w.items.some((i) => i.ex === (b.from || b.ex))), hosts = plan_.filter((p) => has(p.workout)), next = hosts.find((p) => moves(p.split) && !p.session);
      return hosts.some((p) => p.due === b.due) ? b : next ? { ...b, due: next.due } : hosts.some((p) => moves(p.split)) ? { ...b, due: '' } : followed(data).some((s) => moves(s) && madeOf(data, s).some(has)) ? chooseBoss(data, state, now) || { ...b, due: '' } : null;
    };
    if (had?.sig === sig) {
      const b = had.boss && !state.week.fight && stays(had.boss);
      if (!b || JSON.stringify(b) === JSON.stringify(had.boss)) return false;
      had.boss = b; return true;
    }
    if (!usual.length && !had) return false;
    const keep = had?.boss && (state.week.fight ? had.boss : stays(had.boss));
    const quests = weekQuests(data, state, now, plan_), done = new Set(state.week.quests.filter((q) => q.done).map((q) => q.id));
    (data.calendar ||= {})[key] = {
      sig, boss: usual.length ? keep || chooseBoss(data, state, now) : null,
      quests: !had ? quests : usual.length ? quests.map((q) => { const was = had.quests.find((x) => x.id === q.id); return was && (done.has(q.id) || q.id !== 'plan') ? was : q; }) : had.quests.filter((q) => done.has(q.id)),
    };
    return true;
  }
  const setsOf = (i) => i.sets || schemeOf(i, getEx(i.ex)).sets;
  function weekQuests(data, state, now, plan_) {
    const Q = T.quests, rnd = seeded('quests' + weekKey(now)), gear = gearOf(data), any = (l) => l[Math.floor(rnd() * l.length)], s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    const left = plan_.filter((p) => !p.session && p.due >= dayKey(now)), items = typical(data).flat().flatMap((p) => p.workout.items).filter((i) => getEx(i.ex)), toDo = left.flatMap((p) => p.workout.items).filter((i) => getEx(i.ex)).reduce((a, i) => a + setsOf(i), 0);
    const total = toDo + state.week.plannedSets, past = [1, 2, 3].map((i) => state.weeks[weekKey(shiftWeek(now, -i))]).filter((w) => w?.sessions), mean = (f) => (past.length ? past.reduce((a, w) => a + f(w), 0) / past.length : 0);
    const out = [], target = Math.max(1, Math.round(total * Q.plan.share));
    if (total) out.push({ id: 'plan', text: `Finish ${target} of your ${total} planned sets`, stat: 'plannedSets', target, xp: Q.plan.xp });
    const knownEx = new Set(items.map((i) => i.ex).filter((id) => state.ex[id])).size;
    if (knownEx) { const n = clamp(Math.round(mean((w) => w.improved)) || Q.progress.first, 1, Math.min(Q.progress.most, knownEx)); out.push({ id: 'progress', text: `Beat your last result on ${s(n, 'exercise')}`, stat: 'improved', target: n, xp: Q.progress.xp }); }
    else if (items.length) { const n = Math.min(Q.progress.most, new Set(items.map((i) => i.ex)).size); out.push({ id: 'progress', text: `Record ${s(n, 'exercise')}`, stat: 'newExercises', target: n, xp: Q.progress.xp }); }
    // A bit more: the muscles with the fewest planned sets, among those the equipment can train.
    const planned_ = zero(PARTS);
    for (const i of items) if (!T.categories[getEx(i.ex).category].cardio && getEx(i.ex).category !== 'mobility') for (const [p, share] of Object.entries(getEx(i.ex).parts)) planned_[p] += setsOf(i) * share;
    const skip = new Set(['mobility', 'conditioning', 'cardio', 'balance']), can = (p) => [...exercises.values()].filter((e) => !e.custom && e.main.includes(p) && !skip.has(e.category) && canDo(e, gear));
    const weak = Object.keys(PARTS).filter((p) => can(p).length).sort((a, b) => planned_[a] - planned_[b]).slice(0, 4), part = any(weak);
    if (part) { const e = any(can(part).slice(0, 3)), n = Math.round(planned_[part]) + Q.muscle.more; out.push({ id: 'muscle', text: `Do ${s(n, 'set')} for your ${PARTS[part].name.toLowerCase()}, like ${e.name}`, stat: 'part:' + part, target: n, xp: Q.muscle.xp, ex: e.id }); }
    const minutes = items.filter((i) => getEx(i.ex).type === 'cardio').reduce((a, i) => a + setsOf(i) * schemeOf(i, getEx(i.ex)).min, 0), min_ = Math.max(Q.cardio.least, Math.round((Math.max(minutes, mean((w) => w.cardioMin)) + (minutes || mean((w) => w.cardioMin) ? Q.cardio.more : 0)) / 5) * 5);
    out.push({ id: 'cardio', text: `Do ${min_} minutes of cardio${minutes ? '' : ', walking counts'}`, stat: 'cardioMin', target: min_, xp: Q.cardio.xp });
    const worked_ = Object.keys(PARTS).sort((a, b) => planned_[b] - planned_[a]).slice(0, 5), stretches = [...exercises.values()].filter((e) => e.category === 'mobility' && !e.custom && canDo(e, gear)), fit = stretches.filter((e) => e.main.some((p) => worked_.includes(p))), like = any(fit.length ? fit : stretches);
    const have = items.filter((i) => getEx(i.ex).category === 'mobility').reduce((a, i) => a + setsOf(i), 0), n = have ? have + Q.stretch.more : Q.stretch.least;
    out.push({ id: 'stretch', text: `Do ${s(n, 'stretching set')}, like ${like.name}`, stat: 'stretchSets', target: n, xp: Q.stretch.xp, ex: like.id });
    return out;
  }

  // ---------- cards ----------
  // The 3 cards offered after the last workout of the run, for the next one. null when there is nothing to choose.
  function cards(data, state, now = Date.now()) {
    const r = state.run, s = state.sessions.at(-1), next = r && r.sessions.at(-1) === s?.id && r.sessions.length < r.length && !s.perk?.id ? nextUp(data, now) : null;
    if (!next) return null;
    const items = next.workout.items.filter((i) => getEx(i.ex)), boss = !!bossFor(data, state, next.workout.id, next.due, now), type = (f) => items.some((i) => f(getEx(i.ex)));
    // About to drop, and not trained next time.
    const low = Object.entries(state.parts).some(([id, m]) => m.xp > 0 && m.daysLeft != null && m.daysLeft > 0 && m.daysLeft < 2 && !type((e) => (id === 'cardio' ? e.muscles.cardio : e.parts[id]) >= least(id))), recentPr = state.sessions.slice(-4).some((x) => state.results[x.id].prs.length);
    // The exercise closest to improving: the one that improved most often lately, and is not being rebuilt.
    const beat = items.map((i) => { const h = state.ex[i.ex]?.history.slice(-5) || [], e = getEx(i.ex); return h.length && e.category !== 'mobility' && suggest(i.ex, i, state, data.settings, now).kind !== 'down' ? [h.filter((x, n) => n && (x.best > h[n - 1].best * 1.0001 || (x.best >= h[n - 1].best * 0.9999 && x.total > h[n - 1].total))).length / Math.max(1, h.length - 1), e] : null; }).filter(Boolean).sort((a, b) => b[0] - a[0])[0]?.[1];
    const fits = { cooldown: !type((e) => e.category === 'mobility'), turbine: !type((e) => e.type === 'cardio'), ontime: !moves(next.split) && next.due >= dayKey(now), battery: low, beat: !!beat, records: recentPr };
    const pool = T.perks.filter((p) => (p.boss == null || p.boss === boss) && (fits[p.id] ?? true)).map((p) => (p.id !== 'beat' ? p : { ...p, ex: beat.id, name: p.names[PARTS[beat.main[0]]?.bar] || p.name, text: p.text.replace('{exercise}', beat.name) }));
    const out = ['safe', 'work', 'hard'].flatMap((k) => draw(pool.filter((p) => p.kind === k), 1, 'card' + k + s.id));
    return [...out, ...draw(pool.filter((p) => !out.includes(p)), T.run.choices - out.length, 'card' + s.id)];
  }

  // ---------- during a workout ----------
  // Reps to expect with a weight (kg), one before failure, never more than the top of the range.
  function repsAt(e, scheme, w, max, bw) {
    const load = w + bodyLoad(e, bw);
    return load > 0 && max > 0 ? clamp(Math.floor(30 * (max / load - 1) + 1e-6) - 1, 1, scheme.max) : null;
  }
  // Weight and reps of the next sets, from the set just done. aim: reps planned for them. max: one-rep max known before today.
  function follow(exId, schemeId, set, aim, max, settings) {
    const e = getEx(exId), scheme = schemeOf({ scheme: schemeId }, e), bw = settings.bodyweight;
    if (e.type !== 'weight' || scheme.unit !== 'reps' || set.w == null || !(set.r > 0)) return null;
    if (set.r >= scheme.min && set.r <= scheme.max) return { w: set.w, r: Math.min(set.r, aim ?? set.r) }; // good weight: keep it
    const today = e1rm(set.w, set.r, e, bw), easy = set.r > scheme.max, rm = easy ? Math.max(today, max || 0) : today;
    const u = unitKg(settings.unit), grid = step(e, 'any', settings) * u, least = e.equipment === 'Barbell' ? T.start.bar[settings.unit] * u : 0;
    let w = Math.floor((rm / (1 + ((scheme.min + scheme.max) / 2 + 1) / 30) - bodyLoad(e, bw)) / grid + 1e-6) * grid;
    w = Math.max(Math.min(least, set.w), easy ? Math.max(w, set.w) : Math.min(w, set.w - grid), 0);
    return { w, r: Math.max(scheme.min, repsAt(e, scheme, w, rm, bw) ?? scheme.min) };
  }

  // ---------- today's muscles: planned sets against finished sets ----------
  // by: 'muscles' (the groups) or 'parts' (the 21 muscles)
  // Planned and finished sets. by: groups (muscles), the 21 muscles (parts), or groups with some of them split into their muscles (bars, see T.splitBars). Accessory muscles are left out.
  function tally(items, by = 'muscles') {
    const out = {};
    for (const i of items) {
      const e = getEx(i.ex);
      if (!e) continue;
      const done = i.sets.filter((s) => s.done !== false && !s.warm).length;
      const split = (m) => T.splitBars.includes(m), shares = by !== 'bars' ? e[by] : Object.fromEntries([...Object.entries(e.muscles).filter(([m]) => !split(m)), ...Object.entries(e.parts).filter(([p, v]) => split(PARTS[p].bar) && (!PARTS[p].helper || v >= 1))]);
      for (const [m, share] of Object.entries(shares)) {
        if (share < T.xp.secondaryShare || !(by === 'parts' ? PARTS[m] : by === 'bars' ? MUSCLES[m] || PARTS[m] : MUSCLES[m])) continue;
        out[m] ||= { planned: 0, done: 0 };
        out[m].planned += (i.extra ? 0 : i.planned) * share;
        out[m].done += done * share;
      }
    }
    return out;
  }

  return { T, exercises, getEx, variantNow, pastLevels, weekNo, waiting, moves, spot, progress, restart, setWeek, syncWeeks, maxFor, family, borrowed, level, rank, e1rm, performance, windows, kind, followed, planned, week, missed, typical, planIds, weekLength, nextUp, derive, suggest, step, reference, quality, worth, repsAt, follow, tally, ladders, skillBest, skillProgress, schemeOf, amount, goalValue, unitKg,
    strengthTier, nextVersion, stepGoal, programInfo, bossOf, bossesOf, bossGoal, bossResult, bossFor, addBoss, chooseBoss, prepareWeek, cards };
}
