// Shares the training days between the splits followed, so that two workouts do not land on the same day.
// A split keeps its wanted number of days (want), or a fair share when the week is too short for all of them.
// profile.free: the 7 days, true = the user can train. profile.byHand: the days were chosen by hand, they are kept as long as they fit.
import { refill } from './store.js';

const WEEK = [0, 1, 2, 3, 4, 5, 6], count = (l) => l.filter(Boolean).length;
const gap = (a, b) => Math.min((a - b + 7) % 7, (b - a + 7) % 7);
const followed = (data) => data.plan.map((id) => data.routines.find((s) => s.id === id)).filter((s) => s && !s.id.startsWith('p-')); // p-: the short workouts of a program can share a day
const known = (data) => (id) => data.workouts.some((w) => w.id === id);
const moving = (data) => followed(data).filter((s) => !s.fixed && s.workouts.some(known(data)));
const lockedDays = (data) => WEEK.map((i) => followed(data).some((s) => s.fixed && s.days[i]));
export const wanted = (s) => Math.min(7, (!s.fixed && s.want) || count(s.days) || (s.fixed ? 0 : s.workouts.length));

// The days the user can train. Never chosen: the days used now.
export function freeDays(data) {
  const free = data.profile?.free, locked = lockedDays(data), now = WEEK.map((i) => followed(data).some((s) => s.days[i]));
  return (free || (count(now) ? now : WEEK.map((i) => [0, 2, 4].includes(i)))).map((x, i) => !!x || locked[i]);
}
// need: days wanted by the plan, room: days there are, least: one day for each split.
export function fit(data) {
  const locked = count(lockedDays(data)), list = moving(data);
  return { need: locked + list.reduce((a, s) => a + wanted(s), 0), room: count(freeDays(data)), least: Math.max(1, locked + list.length) };
}
// Opens days until there are n, each one as far as possible from the others.
export function moreDays(free, n) {
  const out = free.map(Boolean), far = (i) => Math.min(7, ...WEEK.filter((x) => out[x]).map((x) => gap(x, i)));
  while (count(out) < Math.min(7, n)) out[WEEK.filter((i) => !out[i]).reduce((a, i) => (far(i) > far(a) ? i : a))] = true;
  return out;
}
// Days with more than one workout.
export const clashes = (data) => WEEK.filter((i) => followed(data).filter((s) => s.days[i]).length > 1);

// One day each, then the next day goes to the split furthest from what it wants.
function share(wants, room) {
  const out = wants.map((_, i) => (i < room ? 1 : 0)), sum = wants.reduce((a, b) => a + b, 0);
  if (sum <= room) return wants;
  for (let n = count(out); n < room; n++) {
    const miss = wants.map((w, i) => (out[i] < w ? w * room / sum - out[i] : -9));
    out[miss.indexOf(Math.max(...miss))]++;
  }
  return out;
}
// How much two workouts use the same muscles: 0 to 1.
function overlaps(data, E) {
  const load = new Map(), saved = new Map();
  const of = (id) => {
    if (!load.has(id)) {
      const l = {};
      for (const i of data.workouts.find((w) => w.id === id)?.items || []) { const e = E.getEx(i.ex), n = i.sets || E.T.schemes[i.scheme]?.sets || 1; for (const [m, v] of Object.entries(e?.parts || {})) if (v >= 0.5) l[m] = (l[m] || 0) + n * v; }
      load.set(id, l);
    }
    return load.get(id);
  };
  return (a, b) => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!saved.has(key)) { const x = of(a), y = of(b), sum = (l) => Object.values(l).reduce((p, q) => p + q, 0), low = Math.min(sum(x), sum(y)); saved.set(key, low ? Object.keys(x).reduce((p, m) => p + Math.min(x[m], y[m] || 0), 0) / low : 0); }
    return saved.get(key);
  };
}
// Gives every flexible split its days. keep: ids of splits whose days do not move.
export function arrange(data, E, { keep = [] } = {}) {
  const free = freeDays(data), list = moving(data), taken = lockedDays(data), has = known(data);
  (data.profile ||= {}).free = free;
  for (const s of list) s.want = wanted(s);
  const good = list.filter((s) => count(s.days) === s.want && s.days.every((x, i) => !x || (free[i] && !taken[i] && !list.some((o) => o !== s && o.days[i]))));
  // Days chosen by hand stay when the splits that need new days still find enough of them.
  const enough = () => list.filter((s) => !good.includes(s)).reduce((a, s) => a + s.want, 0) <= free.filter((x, i) => x && !taken[i] && !good.some((s) => s.days[i])).length;
  if (!data.profile.byHand || !enough()) { good.length = 0; data.profile.byHand = keep.length > 0; }
  const stay = list.filter((s) => keep.includes(s.id) || good.includes(s)), rest = list.filter((s) => !stay.includes(s)), at = Array(7).fill(null);
  for (const s of followed(data)) if (s.fixed || stay.includes(s)) s.days.forEach((x, i) => { if (x) at[i] = { s, w: x }; });
  const open = WEEK.filter((i) => free[i] && !at[i]), left = share(rest.map((s) => s.want), open.length), total = left.reduce((a, b) => a + b, 0);
  const used = rest.map(() => 0), over = overlaps(data, E), ids = rest.map((s) => s.workouts.filter(has));
  let best = null, low = Infinity;
  const cost = () => {
    let c = 0;
    for (const a of WEEK) if (at[a]) {
      c += a * 0.01 - (at[a].s.days[a] ? 0.02 : 0); // same quality: early in the week, and the days it has now
      for (let b = a + 1; b < 7; b++) if (at[b]) { const g = gap(a, b); if (g < 3) c += (g === 1 ? 1 : 0.3) * (1 + (at[a].s === at[b].s ? 3 : 0) + 2 * over(at[a].w, at[b].w)); }
    }
    return c;
  };
  // The same split or the same muscles two days in a row cost the most.
  (function fill(k, n) { // every way to give the open days
    if (n === total) { const c = cost(); if (c < low - 1e-9) { low = c; best = at.map((x) => x?.s); } return; }
    const day = open[k];
    rest.forEach((s, i) => { if (used[i] < left[i]) { at[day] = { s, w: ids[i][used[i] % ids[i].length] }; used[i]++; fill(k + 1, n + 1); used[i]--; at[day] = null; } });
    if (open.length - k > total - n) fill(k + 1, n);
  })(0, 0);
  for (const s of rest) { s.days = WEEK.map((i) => best[i] === s); refill(s, has); }
  return data;
}
// Locked splits that share a day: the later one goes to an open day, or to a new one.
export function unstack(data) {
  for (const day of clashes(data)) for (const s of followed(data).filter((x) => x.fixed && x.days[day]).slice(1)) {
    const locked = lockedDays(data), free = freeDays(data), open = (l) => WEEK.filter((i) => l(i) && !locked[i]);
    const to = [open((i) => free[i]), open(() => true)].find((l) => l.length)?.reduce((a, i) => (gap(i, day) < gap(a, day) ? i : a));
    if (to != null) { s.days[to] = s.days[day]; s.days[day] = null; }
  }
}
// Moves the workout of a split to another day. The workout that was there takes its place. False: nothing to change.
export function moveDay(data, id, from, to) {
  const s = data.routines.find((x) => x.id === id), has = known(data);
  if (!s?.days[from] || from === to || (s.days[to] && !s.fixed)) return false;
  const free = freeDays(data), others = data.plan.map((x) => data.routines.find((r) => r.id === x)).filter((x) => x && x !== s), other = others.find((x) => x.days[to]);
  const back = !s.days[to] && other && !others.some((x) => x.days[from]) ? other : null;
  [s.days[from], s.days[to]] = [s.days[to], s.days[from]];
  if (back) [back.days[from], back.days[to]] = [back.days[to], null];
  for (const x of [s, back]) if (x && !x.fixed) { x.want ||= count(x.days); refill(x, has); }
  free[to] = true; (data.profile ||= {}).free = free; data.profile.byHand = true;
  return true;
}
