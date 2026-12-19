// Game engine: pure calculations, no screen code. Everything is derived from the raw log.
import { EXERCISES } from './exercises.js';
import { MUSCLES, TRAITS, TUNING, PARTS, BROAD } from './config.js';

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
    const { main = BROAD[row.primary] || [String(row.primary).toLowerCase()], helps = [] } = row, raw = { ...row, main, helps };
    const o = T.exercises[raw.id] || {};
    const category = T.categories[o.category || raw.category] ? o.category || raw.category : 'accessory';
    const cat = T.categories[category];
    // parts: share of each muscle of the drawing. muscles: the same for their groups.
    const parts = {}, groups = {};
    for (const [names, share] of [[main, cat.cardio ? cat.otherShare : T.xp.primaryShare], [helps, cat.cardio ? cat.otherShare : T.xp.secondaryShare]]) for (const p of names) {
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
      ...raw, category, muscles, parts, scheme,
      xp: cat.xp * (o.xp ?? 1), size: (cat.size ?? cat.xp) * (o.xp ?? 1),
      traits: o.traits || cat.traits,
      stepMult: cat.step || 1, stepKg: o.stepKg, stepLb: o.stepLb,
      curve: merge(T.curves.exercise, o.curve),
    });
  }
  const getEx = (id) => exercises.get(id);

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
    if (e.type === 'hold' || e.type === 'carry') return { muscle: clamp((set.s || 0) / Math.max(T.schemes.hold.min, can * R.holdShare), 0, 1), force: 1 };
    const load = (set.w || 0) + bodyLoad(e, bw), part = e.type === 'weight' && load > 0 && ref > 0 ? load / ref : 1 / (1 + can / 30);
    return { muscle: clamp((set.r || 0) / Math.max(R.floor, can - R.spare), 0, 1), force: set.r > 0 ? clamp(L.value + (part - L.at) * L.slope, 0, 1) : 0 };
  }
  // Best recent performance, today included. For weights: the one-rep max, in kg.
  const reference = (e, history, sets, bw) => Math.max(0, ...(history || []).slice(-T.growth.reps.sessions).map((h) => h.best), ...sets.map((x) => performance(e, x, bw)));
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
  const work = (item) => item.sets.filter((s) => !s.warm);
  const schemeOf = (item, e) => {
    const s = T.schemes[item.scheme];
    return s && s.fits.includes(e.type) ? { id: item.scheme, ...s } : { id: e.scheme, ...T.schemes[e.scheme] };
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
  const followed = (data) => data.plan.map((id) => data.routines.find((r) => r.id === id)).filter(Boolean);
  // Workouts planned on the day of t, with the session that did it.
  function planned(data, t, splits = followed(data)) {
    const day = dayOf(t), due = dayKey(t);
    return splits.flatMap((split) => {
      const workout = split.days[day] && data.workouts.find((w) => w.id === split.days[day]);
      if (!workout) return [];
      const session = data.sessions.find((s) => (s.due ? s.due === due && s.routineId === split.id : s.workoutId === workout.id && dayKey(s.end) === due));
      return [{ split, workout, day, due, session }];
    });
  }
  const week = (data, now = Date.now(), splits) => Array.from({ length: 7 }, (_, i) => planned(data, shiftDay(weekStart(now), i), splits));
  const weekLength = (data) => week(data).flat().length;
  // First planned workout not done yet, from today on.
  function nextUp(data, now = Date.now()) {
    for (let i = 0; i < 14; i++) {
      const hit = planned(data, shiftDay(now, i)).find((p) => !p.session);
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
    const traits = zero(TRAITS);
    const ex = {};        // per exercise: xp, records, history
    const unlocked = {};  // skill id -> time
    const goalsDone = {};
    const weeks = {};
    const results = {};
    const runs = [];
    let bonus = 0, run = null, clock = null, grace = 0;

    const playerXp = () => bonus + Object.values(muscles).reduce((a, m) => a + m.xp, 0);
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
    const weakest = () => Object.keys(MUSCLES).reduce((a, b) => (muscles[b].xp < muscles[a].xp ? b : a));
    function weekOf(t) {
      const key = weekKey(t);
      if (!weeks[key]) {
        const weak = weakest();
        weeks[key] = {
          key, start: weekStart(t), score: 0, sessions: 0, sets: 0, prs: 0, cardioMin: 0,
          stretchSets: 0, balanceSets: 0, newExercises: 0, muscleSets: zero(MUSCLES), weak, mainDone: false, planned: 0,
          quests: draw(T.sideQuests, T.sideQuestsPerWeek, 'quests' + key).map((q) => ({
            ...q, text: q.text.replace('{muscle}', MUSCLES[weak].name), done: false,
          })),
        };
      }
      return weeks[key];
    }
    const stat = (w, name) =>
      name === 'weakest' ? w.muscleSets[w.weak] : name.startsWith('muscle:') ? w.muscleSets[name.slice(7)] || 0 : w[name] || 0;
    const closeRun = (why) => { if (run) { run.end = why; run = null; grace = 0; } };
    const runAlive = (t) => run && activeDays(run.start, t, pauses) <= T.run.maxDays;

    const sessions = [...data.sessions].sort((a, b) => a.end - b.end);
    for (const s of sessions) {
      decayTo(s.end);
      if (run && !runAlive(s.end) && s.slot != null) closeRun('lost');
      if (!run && s.slot != null) {
        run = { n: runs.length + 1, start: s.start, length: s.runLength || 1, sessions: [], perks: [], score: 0, end: null };
        runs.push(run);
      }
      const inRun = run && s.slot != null;
      const perks = run ? run.perks.map((id) => T.perks.find((p) => p.id === id)).filter(Boolean).map((p) => p.effect) : [];
      const before = snapshot();
      const w = weekOf(s.end);
      const gains = zero(MUSCLES), traitGains = zero(TRAITS), credits = zero(MUSCLES), partGains = zero(parts), partCredits = zero(parts), volume = zero(parts);
      const prs = [], newEx = [];
      let sets = 0, improved = 0, compared = 0;

      for (const item of s.items) {
        const e = getEx(item.ex);
        const done = e ? work(item) : [];
        if (!done.length) continue;
        const scheme = schemeOf(item, e);
        const rec = (ex[e.id] ||= { xp: 0, best: 0, first: 0, sessions: 0, max: {}, history: [] });
        const isNew = rec.sessions === 0;
        let itemXp = 0, best = 0, total = 0, n = 0;
        const ref = reference(e, rec.history, done, s.bw);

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
          let general = 1;
          for (const p of perks) if (p.mult && (p.all || p.scheme === scheme.id || (p.category && p.category === e.category))) general *= p.mult;
          // For the levels of the muscles: the same work, with the research on size (see T.growth).
          const grow = isCardio ? base : T.xp.perSet * e.size * q.muscle;
          const give = (shares, got, count, group, value) => {
            for (const [m, share] of Object.entries(shares)) {
              if (!(m in got)) continue;
              let mult = general;
              for (const p of perks) if (p.mult && p.muscle === group(m)) mult *= p.mult;
              if (!isCardio && count[m] >= T.xp.softCapSets && !perks.some((p) => p.noSoftCap)) mult *= T.xp.softCapMult;
              got[m] += value * share * mult;
              count[m] += share;
              if (got === partGains) volume[m] += value * share / T.xp.perSet;
            }
          };
          give(e.muscles, gains, credits, (m) => m, base);
          give(e.parts, partGains, partCredits, (m) => PARTS[m].bar, grow);
          if (e.muscles.cardio) give({ cardio: e.muscles.cardio }, partGains, partCredits, (m) => m, base);
          for (const [m, share] of Object.entries(e.muscles)) if (muscles[m] && share >= 1) w.muscleSets[m]++;
          for (const [t, share] of Object.entries(e.traits)) if (t in traits) traitGains[t] += (t === 'strength' && set.r ? force * T.strength.skillRate : base) * share * general;
          if (isCardio) w.cardioMin += minutes;
          if (e.category === 'mobility') w.stretchSets++;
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
          if (best > prev.best * 1.0001 || (best >= prev.best * 0.9999 && total > prev.total)) improved++;
          if (best > rec.best * 1.0001) prs.push({ ex: e.id, from: rec.best, to: best });
        } else newEx.push(e.id);
        if (isNew) rec.first = best;
        const gainBefore = rec.first ? Math.max(0, rec.best / rec.first - 1) : 0;
        rec.best = Math.max(rec.best, best);
        const gainAfter = rec.first ? rec.best / rec.first - 1 : 0;
        rec.xp += itemXp + Math.max(0, gainAfter - gainBefore) * 100 * T.exerciseGainXp;
        rec.sessions++;
        rec.history.push({ t: s.end, id: s.id, scheme: scheme.id, best, total, sets: done });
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
        partGains[p] = g * T.growth.regain <= back ? g * T.growth.regain : g + back * (1 - 1 / T.growth.regain);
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

      let extra = 0;
      const prMult = perks.reduce((a, p) => a * (p.prMult || 1), 1);
      extra += prs.length * T.xp.prBonus * prMult;

      w.sessions++; w.sets += sets; w.prs += prs.length; w.newExercises += newEx.length;
      w.planned = s.runLength || w.planned;

      // run and boss
      let boss = null, runDone = false, perkChoices = null, runInfo = null;
      if (inRun) {
        run.sessions.push(s.id);
        const index = run.sessions.length;
        const isBoss = run.length > 1 && index === run.length;
        if (isBoss) {
          const complete = s.items.filter((i) => !i.extra).every((i) => work(i).length >= i.planned);
          boss = { name: bossName(run.n), win: complete && (compared === 0 || improved > 0), complete, improved };
          run.boss = boss;
          if (boss.win) extra += T.run.bossXp;
        }
        if (index >= run.length) { runDone = true; extra += T.run.completeXp; }
        else {
          perkChoices = draw(T.perks.filter((p) => !run.perks.includes(p.id)), T.run.choices, 'perk' + s.id);
          if (s.perk && T.perks.some((p) => p.id === s.perk) && !run.perks.includes(s.perk)) run.perks.push(s.perk);
        }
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
      for (const sk of Object.values(T.skills).flat()) {
        if (!unlocked[sk.id] && skillProgress(sk, { ex, snap: after }) >= 1) { unlocked[sk.id] = s.end; skills.push(sk); }
      }
      const score = Math.round(Object.values(gains).reduce((a, b) => a + b, 0) + extra);
      w.score += score;
      if (inRun) run.score += score;
      results[s.id] = { gains, partGains, traitGains, before, after, prs, newEx, quests, goals, skills, boss, run: runInfo, runDone, perkChoices, score, sets, improved, compared };
      grace = run ? run.perks.reduce((a, id) => a + (T.perks.find((p) => p.id === id)?.effect.graceDays || 0), 0) : 0;
      if (runDone) closeRun('done');
    }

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
      ex, unlocked, goalsDone, weeks, week: current, results, runs, run, streak, sessions,
      stat: (name) => stat(current, name),
      paused: pauses.some((p) => p.from <= now && (p.to == null || p.to > now)),
    };
  }

  const bossName = (n) => T.run.bosses[(n - 1) % T.run.bosses.length];
  const goalValue = (set, kind) => (kind === 'w' ? (set.r > 0 || set.s > 0 ? set.w || 0 : 0) : set[kind] || 0);

  function skillProgress(sk, { ex, snap }) {
    const n = sk.need;
    if (n.trait) return clamp((snap.traits[n.trait].level - 1 + snap.traits[n.trait].progress) / (n.level - 1), 0, 1);
    if (n.muscle) return clamp((snap.muscles[n.muscle].level - 1 + snap.muscles[n.muscle].progress) / (n.level - 1), 0, 1);
    let best = 0;
    for (const id of n.any) {
      const mx = ex[id]?.max || {};
      if (n.reps) best = Math.max(best, (mx.r || 0) / n.reps);
      if (n.sec) best = Math.max(best, (mx.s || 0) / n.sec);
      if (n.min) best = Math.max(best, (mx.s || 0) / 60 / n.min);
      if (n.km) best = Math.max(best, (mx.km || 0) / n.km);
      if (n.bodyweight) best = Math.max(best, (mx.bodyweight || 0) / n.bodyweight);
    }
    return clamp(best, 0, 1);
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
    if (out.weight) {
      const u = unitKg(settings.unit), shown = out.weight / u;
      if (Math.abs(shown * 4 - Math.round(shown * 4)) > 0.01) {
        const grid = step(out.e, 'any', settings);
        out.weight = Math.max(grid, Math.round(shown / grid) * grid) * u;
      }
    }
    return out;
  }
  // A careful guess for the very first time, from body weight and experience.
  function firstWeight(out, me, settings) {
    const { e, scheme } = out, s = T.start, level = s.level[me?.experience];
    if (!level || !settings.bodyweight || e.type !== 'weight' || e.equipment === 'Bodyweight') return;
    const main = Object.entries(e.muscles).sort((a, b) => b[1] - a[1])[0]?.[0];
    const share = s.lifts[e.id] ?? (s.categories[e.category] || s.categories.isolation) * (e.equipment === 'Dumbbell' ? s.oneDumbbell : 1);
    const u = unitKg(settings.unit), grid = step(e, 'any', settings) * u;
    const kg = settings.bodyweight * share * level * (me.sex === 'f' ? s.woman[main] || 0.7 : 1) * (scheme.id === 'highrep' ? s.highrep : 1);
    out.weight = Math.max(e.equipment === 'Barbell' ? s.bar[settings.unit] * u : grid, Math.floor(kg / grid + 1e-6) * grid);
    out.why = 'Starting guess. Change it if it feels too light or too heavy.';
  }
  function plan(exId, item, state, settings, now) {
    const e = getEx(exId);
    const scheme = schemeOf(item, e);
    const nSets = item.sets || scheme.sets;
    const u = unitKg(settings.unit);
    const inc = step(e, scheme.id, settings) * u;
    const grid = step(e, 'any', settings) * u;
    const down = (kg) => Math.max(0, Math.floor(kg / grid + 1e-6) * grid);
    const out = { e, scheme, sets: nSets, min: scheme.min, max: scheme.max, unit: scheme.unit, weight: null, fill: Array(nSets).fill(scheme.min), aim: null, why: 'First time: pick a weight you can control.', kind: 'new' };
    const loaded = ['weight', 'carry', 'assist'].includes(e.type);
    if (!loaded) out.why = 'First time: find your starting point.';
    const history = state.ex[exId]?.history || [];
    if (!history.length) { firstWeight(out, state.me, settings); return out; }

    const lastAny = history[history.length - 1];
    const same = history.filter((h) => h.scheme === scheme.id);
    const last = same[same.length - 1];
    const away = activeDays(lastAny.t, now) >= T.progression.layoffDays;

    if (!last) {
      if (e.type !== 'weight') { out.why = 'New scheme for this exercise.'; return out; }
      const bw = bodyLoad(e, settings.bodyweight);
      const best = Math.max(...history.slice(-5).map((h) => h.best));
      const target = best / (1 + (scheme.min + (scheme.max - scheme.min) / 2 + T.progression.repsInReserve) / 30) - bw;
      out.weight = down(target * (away ? T.progression.layoffTo : 1));
      out.why = 'Estimated from your other sets.';
      out.kind = 'estimate';
      return out;
    }

    // Work weight: the one used for most sets (the heaviest if tied).
    const workWeight = (h) => {
      const count = new Map();
      for (const s of h.sets) count.set(s.w ?? null, (count.get(s.w ?? null) || 0) + 1);
      return [...count].sort((a, b) => b[1] - a[1] || (b[0] || 0) - (a[0] || 0))[0][0];
    };
    const W = loaded ? workWeight(last) : null;
    const at = last.sets.filter((s) => !loaded || (s.w ?? null) === W).map((s) => amount(s, scheme.unit));
    const reached = at.length >= nSets && at.slice(0, nSets).every((v) => v >= scheme.max);
    const missed = (h) => { const ww = loaded ? workWeight(h) : null; return h.sets.some((s) => (!loaded || (s.w ?? null) === ww) && amount(s, scheme.unit) < scheme.min); };
    const recent = same.slice(-T.progression.missesBeforeDrop);
    const stuck = recent.length >= T.progression.missesBeforeDrop && recent.every((h) => missed(h) && (!loaded || workWeight(h) === W));
    const lighter = (f) => (e.type === 'assist' ? W + inc : down(W * f));
    out.weight = W;

    if (away) {
      if (loaded && W != null) out.weight = lighter(T.progression.layoffTo);
      out.why = 'Back after a break: start lighter.';
      out.kind = 'down';
      return out;
    }
    if (reached) {
      out.kind = 'up';
      if (loaded && W != null) {
        if (e.type === 'assist') {
          out.weight = Math.max(0, W - inc);
          out.why = W > 0 ? 'Top of the range reached: less help today.' : 'You no longer need help: try the full version.';
        } else {
          out.weight = W + inc;
          out.why = 'Top of the range reached: weight goes up.';
        }
      } else {
        out.fill = Array(nSets).fill(scheme.max);
        out.why = 'Top of the range reached: try a harder variation.';
      }
      return out;
    }
    if (stuck) {
      out.kind = 'down';
      if (loaded && W != null) out.weight = lighter(T.progression.dropTo);
      out.why = loaded ? 'Two hard sessions in a row: lighter to rebuild.' : 'Two hard sessions in a row: aim for the minimum.';
      return out;
    }
    // Mixed weights, or no set in the range: the one-rep max gives the weight.
    if (e.type === 'weight' && scheme.unit === 'reps' && W != null && (at.length * 2 <= last.sets.length || Math.max(...at) < scheme.min)) {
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
  function tally(items, by = 'muscles') {
    const out = {};
    for (const i of items) {
      const e = getEx(i.ex);
      if (!e) continue;
      const done = i.sets.filter((s) => s.done !== false && !s.warm).length;
      for (const [m, share] of Object.entries(e[by])) {
        if (share < 0.5 || !(by === 'parts' ? PARTS : MUSCLES)[m]) continue;
        out[m] ||= { planned: 0, done: 0 };
        out[m].planned += (i.extra ? 0 : i.planned) * share;
        out[m].done += done * share;
      }
    }
    return out;
  }

  return { T, exercises, getEx, level, rank, e1rm, performance, windows, kind, followed, planned, week, weekLength, nextUp, derive, suggest, step, reference, quality, worth, repsAt, follow, tally, skillProgress, schemeOf, amount, bossName, goalValue, unitKg };
}
