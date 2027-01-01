// Run on a Mac, from the app folder:
// /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/engine.test.js
import { createEngine, DAY, LB, weekKey, weekStart, activeDays, dayKey, shiftDay, spread } from '../js/engine.js';
import { fakeHistory, fakeSession } from '../js/dev.js';
import { freshData, migrate, readBackup, suggestPlan, applyPlan, canDo, refill, DATA_VERSION, PROGRAMS, rxItem, addProgram, setLevel, changedByHand, hasLevels, levelDays, findPlans, starter, setVariants } from '../js/store.js';
import { LEVELS } from '../js/levels.js';
import { createSky, starsHtml, mapHtml, mapDots } from '../js/skilltree.js';
import { arrange, unstack, moveDay, freeDays, moreDays, fit, clashes } from '../js/week.js';
import { TREE, SKY, STARTER_WORKOUTS, STARTER_SPLITS, STARTER_PLAN, KINDS, GOALS, EXPERIENCE, GEAR, NEEDS_BARS, INSTEAD, EASIER, PARTS, PART_GROUPS, BROAD, MUSCLES, TIERS, tierOf, TUNING } from '../js/config.js';
import { EXERCISES } from '../js/exercises.js';
import { FAMILIES, LINKS, VERSIONS } from '../js/families.js';
import { BODY } from '../js/body.js';
import { TAGS, CATEGORIES, AREA_CATS, POPULAR, under, tagsOf, fit as tagFit, match, popularity, mainCategory } from '../js/tags.js';

const out = globalThis.print || console.log;
let pass = 0, fail = 0;
const ok = (c, name, info = '') => { c ? pass++ : (fail++, out('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info))); };
const near = (a, b, name) => ok(Math.abs(a - b) < 1e-6, name, `${a} vs ${b}`);
const E = createEngine();
const KG = { unit: 'kg' }, LBS = { unit: 'lb' };
const T0 = new Date(2026, 8, 7, 18).getTime(); // a Monday
const workouts = STARTER_WORKOUTS.map((w) => ({ ...w, items: w.items.map((i) => Array.isArray(i) ? { ex: i[0], scheme: i[1] } : { ex: i, scheme: E.getEx(i).scheme }) }));
let n = 0;
const S = (day, items, more = {}) => ({ id: 's' + n++, start: T0 + day * DAY - 36e5, end: T0 + day * DAY, items: items.map(([ex, scheme, sets, planned]) => ({ ex, scheme, sets, planned: planned ?? sets.length })), slot: null, ...more });
const R = (w, ...reps) => reps.map((r) => (w == null ? { r } : { w, r }));
const splits = freshData(E).routines;
const D = (sessions, more = {}) => ({ sessions, goals: [], pauses: [], workouts, routines: splits, plan: ['r-ppl', 'r-run'], ...more });
const sug = (sessions, ex, scheme, day, st = KG) => E.suggest(ex, { scheme }, E.derive(D(sessions), T0 + day * DAY), st, T0 + day * DAY);

// data integrity
for (const e of EXERCISES) {
  const x = E.getEx(e.id);
  ok(TUNING.categories[e.category], 'category ' + e.id, e.category);
  ok(E.T.schemes[x.scheme].fits.includes(e.type), 'scheme fits ' + e.id, x.scheme + ' ' + e.type);
  ok(Object.keys(x.muscles).length || e.category === 'mobility', 'has muscle ' + e.id);
}
for (const w of workouts) for (const i of w.items) ok(E.getEx(i.ex) && E.T.schemes[i.scheme].fits.includes(E.getEx(i.ex).type), 'starter ' + w.id + ' ' + i.ex);
for (const r of STARTER_SPLITS) {
  ok(r.days.length === 7 && r.workouts.every((id, i) => workouts.some((w) => w.id === id) && r.days.includes(i + 1)), 'split ' + r.id);
  ok(r.days.every((x) => x <= r.workouts.length), 'split days ' + r.id);
}
ok(STARTER_PLAN.every((id) => splits.some((r) => r.id === id)), 'starter plan');
for (const k of Object.keys(TUNING.exercises)) ok(E.getEx(k), 'override exists ' + k);
for (const settings of [KG, LBS, { unit: 'kg', bodyweight: 60 }, { unit: 'kg', bodyweight: 110 }, undefined]) {
  const all = Object.values(E.ladders(settings)).flat(), steps = all.flatMap((l) => l.steps); ok(new Set(steps.map((s) => s.id)).size === steps.length && all.length === 21, 'skill goals have their own id', all.length);
  for (const s of steps) { for (const id of s.need.any || []) ok(E.getEx(id), 'skill exercise ' + id); ok(s.label && !/undefined|NaN/.test(s.label + s.text) && Object.keys(s.need).length === 2, 'skill goal ' + s.id, s); }
  for (const l of all) ok(l.steps.length > 2 && l.steps.every((s, i) => !i || s.id.includes('more') !== l.steps[i - 1].id.includes('more') || s.at >= l.steps[i - 1].at), 'goals in order ' + l.id);
}
{ const order = (bw) => E.ladders({ unit: 'kg', bodyweight: bw }).strength[0].steps.map((s) => s.label).join(', ');
  ok(order(75) === '40 kg, 60 kg, Your body weight, 80 kg, 100 kg, 1.5 × body weight, 120 kg, 140 kg, 160 kg', 'the body weight goes in between', order(75)); ok(order(105).startsWith('40 kg, 60 kg, 80 kg, 100 kg, Your body weight, 120 kg'), 'heavier: later', order(105));
  const L = E.ladders(LBS).strength; ok(L[0].steps[1].label === '135 lb' || L[0].steps[0].label === '95 lb', 'pounds', L[0].steps[0]); ok(L.find((l) => l.id === 'pullup').steps.at(-1).label === 'Weighted +90 lb', 'weighted pull-ups', L.find((l) => l.id === 'pullup').steps.at(-1)); }

// levels
const c = E.T.curves.muscle;
for (let l = 1; l < 60; l++) ok(E.level(c.base * Math.pow(l - 1, c.power), c).level === l, 'exact threshold ' + l);

// progression
let g = sug([], 'bench-press', 'heavy', 0);
ok(g.weight === null && g.sets === 4 && g.min === 4, 'first time has no weight', g.weight);
near(sug([S(0, [['bench-press', 'heavy', R(80, 6, 6, 5, 5)]])], 'bench-press', 'heavy', 3).weight, 80, 'same weight');
ok('' + sug([S(0, [['bench-press', 'heavy', R(80, 6, 6, 5, 5)]])], 'bench-press', 'heavy', 3).aim === '6,6,6,6', 'aim adds a rep');
near(sug([S(0, [['bench-press', 'heavy', R(80, 6, 6, 6, 6)]])], 'bench-press', 'heavy', 3).weight, 82.5, 'upper +2.5');
near(sug([S(0, [['squat', 'heavy', R(100, 6, 6, 6, 6)]])], 'squat', 'heavy', 3).weight, 105, 'lower +5');
near(sug([S(0, [['bench-press', 'heavy', R(80, 6, 6, 6)]])], 'bench-press', 'heavy', 3).weight, 80, 'missing a set: no increase');
const bad = [S(0, [['bench-press', 'heavy', R(80, 5, 4, 3, 3)]]), S(3, [['bench-press', 'heavy', R(80, 4, 3, 3, 3)]])];
near(sug(bad.slice(0, 1), 'bench-press', 'heavy', 2).weight, 80, 'one bad day: same');
near(sug(bad, 'bench-press', 'heavy', 6).weight, 70, 'two bad days: 72 rounded down');
near(sug([S(0, [['bench-press', 'heavy', R(80, 6, 6, 6, 6)]])], 'bench-press', 'heavy', 40).weight, 70, 'layoff lighter');
g = sug([S(0, [['bench-press', 'heavy', R(80, 6, 6, 5, 5)]])], 'bench-press', 'highrep', 3);
ok(g.kind === 'estimate' && g.weight > 55 && g.weight < 75, 'cross-scheme estimate', g.weight);
near(sug([S(0, [['bench-press', 'heavy', R(185 * LB, 6, 6, 6, 6)]])], 'bench-press', 'heavy', 3, LBS).weight / LB, 190, 'lb +5');
near(sug([S(0, [['assisted-pull-up', 'bodyweight', R(30, 15, 15, 15)]])], 'assisted-pull-up', 'bodyweight', 3).weight, 25, 'less help');
ok(sug([S(0, [['push-up', 'bodyweight', R(null, 15, 15, 15)]])], 'push-up', 'bodyweight', 3).weight === null, 'push-up no weight');
ok(sug([S(0, [['plank', 'hold', [{ s: 40 }, { s: 35 }, { s: 30 }]]])], 'plank', 'hold', 3).aim.join() === '45,40,35', 'hold +5s');
ok(sug([S(0, [['running', 'steady', [{ s: 1200, km: 3 }]]])], 'running', 'steady', 3).aim.join() === '22', 'cardio +2 min');
const warm = S(0, [['bench-press', 'heavy', [{ w: 40, r: 10, warm: true }, ...R(80, 6, 6, 6, 6)], 4]]);
near(sug([warm], 'bench-press', 'heavy', 3).weight, 82.5, 'warm-up ignored');

near(sug([S(0, [['bench-press', 'heavy', R(67.5, 6, 5, 5, 5)]])], 'bench-press', 'heavy', 3, LBS).weight / LB, 150, 'kg to lb gives a real weight');
near(sug([S(0, [['bench-press', 'heavy', R(135 * LB, 6, 5, 5, 5)]])], 'bench-press', 'heavy', 3).weight, 60, 'lb to kg gives a real weight');
near(sug([S(0, [['bench-press', 'heavy', R(81.25, 6, 5, 5, 5)]])], 'bench-press', 'heavy', 3).weight, 81.25, 'small plates are kept');

// decay
const win = E.windows(['w-push', 'w-pull', 'w-cardio', 'w-legs'], workouts);
ok(win.chest === 7 && win.cardio === 7, 'planned muscles and cardio hold 7 days', win);
ok(E.windows(['w-home', 'w-mob', 'w-home'], workouts).cardio === null, 'unplanned never drops');
const one = [S(0, [['bench-press', 'heavy', R(80, 6, 6, 6, 6, 6, 6)]], { windows: win })];
const xp = (day, more) => E.derive(D(one, more), T0 + day * DAY).muscles.chest;
const midnight = (new Date(T0).setHours(24, 0, 0, 0) - T0) / DAY; // end of the training day
near(xp(midnight + 6.99).xp, xp(0).xp, 'no drop during 7 whole days'); ok(xp(midnight + 8).xp < xp(0).xp, 'drops when a day late');
near(xp(midnight + 12).xp, xp(0).xp * Math.pow(0.985, 5), '5 overdue days');
near(xp(400).xp, xp(0).xp * 0.4, 'floor');
near(xp(midnight + 12, { pauses: [{ from: T0 + DAY, to: T0 + 10 * DAY }] }).xp, xp(0).xp, 'break stops the drop');
ok(xp(19).level <= xp(0).peak && xp(0).daysLeft === 7, 'status');
// splitting the wait with an unrelated session must not change the drop
const two = [...one, S(11, [['squat', 'heavy', R(100, 6, 6)]], { windows: win })];
near(E.derive(D(two), T0 + 19 * DAY).muscles.chest.xp, xp(19).xp, 'same drop with sessions in between');

// soft cap, secondary share, cardio
const r1 = E.derive(D(one), T0).results[one[0].id];
near(r1.gains.chest, 60.8, 'chest xp: the best of the muscle (10) and strength (10.4, then 5.2) values'); near(r1.gains.arms, 30.4, 'arms half');
const many = S(0, [['bench-press', 'heavy', R(80, ...Array(12).fill(6))]]);
near(E.derive(D([many]), T0).results[many.id].gains.chest, 2 * 10.4 + 9 * 10 + 5, 'soft cap');
const runx = S(0, [['running', 'steady', [{ s: 1800, km: 5 }]]]);
let d = E.derive(D([runx]), T0);
near(d.results[runx.id].gains.cardio, 75, 'cardio xp'); ok(d.unlocked['run-km5'] && d.unlocked['cardio-min30'] && !d.unlocked['run-km10'], 'run skills');

// runs, perks, boss
const slot = (day, i, items, more) => S(day, items, { slot: i, routineId: 'r-full', runLength: 3, windows: win, ...more });
const b = (w, ...r) => [['bench-press', 'heavy', R(w, ...r)]];
const G = { id: 'bench', name: 'Bench Kong', type: 'reps', ex: 'bench-press', w: 80, r: 6 };
const duel = (goal, sets, more = {}) => ({ ...slot(4, 2, [['bench-press', 'heavy', sets]], more), items: [{ ex: 'bench-press', scheme: 'heavy', planned: 4, sets, boss: goal }] });
const hit = (w, r) => ({ w, r, boss: true });
let run = [slot(0, 0, b(80, 5, 5, 5, 5), {}), slot(2, 1, b(80, 5, 5, 5, 5)), duel(G, [hit(80, 5), hit(80, 6), ...R(80, 5, 5)])];
d = E.derive(D(run), T0 + 4 * DAY);
const won = d.results[run[2].id];
ok(won.boss.win && won.runDone && d.runs[0].end === 'done' && !d.run && d.ex['bench-press'].notch === 1, 'boss beaten on the second try, one notch harder');
ok(won.quests.some((q) => q.main), 'main quest');
run[2] = duel(G, [hit(80, 5), hit(80, 5), ...R(80, 5, 5)]);
d = E.derive(D(run), T0 + 4 * DAY); const lost = d.results[run[2].id];
ok(!lost.boss.win && lost.boss.tried && lost.boss.got === 5 && d.ex['bench-press'].notch === 0 && won.score - lost.score > 80, 'boss lost: no bonus, nothing taken away', [won.score, lost.score]);
run[2] = duel(G, R(80, 5, 5)); ok(E.derive(D(run), T0 + 4 * DAY).results[run[2].id].boss === null, 'no attempt, no fight');
{ const l = [slot(0, 0, b(70, 4, 4, 4, 4)), slot(2, 1, b(70, 4, 4, 4, 4)), duel({ ...G, w: 70, r: 5 }, [hit(70, 4), hit(70, 4), ...R(70, 4, 4)])], x = sug(l, 'bench-press', 'heavy', 6);
  ok(x.weight === 70 && x.kind === 'same', 'a lost boss keeps the next weight', [x.weight, x.kind, x.why]); }
const test_ = { ...G, type: 'test', w: 100, r: 5 }, heavy3 = [slot(0, 0, b(80, 10, 10)), slot(2, 1, b(80, 10, 10)), duel(test_, [hit(100, 1), hit(100, 1), ...R(70, 5, 5)])];
const corrected = E.derive(D(heavy3), T0 + 4 * DAY).ex['bench-press'].history;
ok(Math.abs(E.reference(E.getEx('bench-press'), corrected, [], null) - 100) < 1e-6 && corrected[0].best > 106, 'a lost test corrects the one-rep max, the records stay', corrected.map((h) => h.ref));
for (const [goal, sets, want] of [[{ ...G, type: 'volume', w: 80, sets: 5, total: 23 }, R(80, 5, 5, 5, 4, 4), true], [{ ...G, type: 'volume', w: 80, sets: 5, total: 23 }, R(80, 5, 5, 4, 4, 4, 9), false], [G, [hit(77.5, 9)], false]]) ok(E.bossResult({ ex: 'bench-press', sets, boss: goal }).win === want, 'boss goal ' + goal.type, sets);
ok(E.bossResult({ ex: 'running', sets: [{ s: 1800 }], boss: { ex: 'running', s: 1800 } }).win && E.bossResult({ ex: 'assisted-pull-up', sets: [{ w: 20, r: 8, boss: true }], boss: { ex: 'assisted-pull-up', w: 25, r: 8 } }).win, 'boss goal: cardio, less help is better');
ok(E.derive(D(run.slice(0, 2)), T0 + 12 * DAY).runs[0].end === 'lost', 'run expires');

// cards: fixed XP for the next workout only, never in the muscles
const cardRun = (perk, second, at = 2) => { const l = [slot(0, 0, b(80, 5, 5, 5, 5), { perk }), second, slot(at + 2, 2, b(80, 5, 5, 5, 5))], x = E.derive(D(l), l[2].end); return { card: x.results[second.id].card, third: x.results[l[2].id].card, xp: x.player.xp, chest: x.parts.chest.xp, grace: x }; };
const plain2 = () => slot(2, 1, b(80, 5, 5, 5, 5)), none = cardRun(undefined, plain2());
for (const [id, second, want, xp2] of [['surge', plain2(), true, 15], ['full', plain2(), true, 20], ['full', slot(2, 1, [['bench-press', 'heavy', R(80, 5, 5), 4]]), false, 0], ['ontime', slot(2, 1, b(80, 5, 5, 5, 5), { due: dayKey(T0 + 2 * DAY) }), true, 20], ['ontime', slot(2, 1, b(80, 5, 5, 5, 5), { due: dayKey(T0 + DAY) }), false, 0],
  ['turbine', slot(2, 1, [...b(80, 5, 5, 5, 5), ['walking', 'steady', [{ s: 600 }]]]), true, 20], ['cooldown', slot(2, 1, [...b(80, 5, 5, 5, 5), ['hamstring-stretch', 'stretch', [{ s: 30 }, { s: 30 }]]]), true, 15], ['records', plain2(), false, 0], ['records', slot(2, 1, b(80, 6, 5, 5, 5)), true, 30]]) {
  const x = cardRun({ id }, second), y = cardRun(undefined, second); ok(x.card.won === want && x.third === null && Math.abs(x.xp - y.xp - xp2) < 1e-6 && x.chest === y.chest, 'card ' + id + ' ' + want, [x.card, x.xp - y.xp]);
}
ok(cardRun({ id: 'beat', ex: 'bench-press' }, slot(2, 1, b(80, 5, 5, 5, 6))).card.won && !cardRun({ id: 'beat', ex: 'bench-press' }, plain2()).card.won, 'card: beat your last time');
ok(cardRun('surge', plain2()).xp === none.xp, 'perks of the first version are ignored');
const bossCard = (id, r) => { const l = [slot(0, 0, b(80, 5, 5, 5, 5)), slot(2, 1, b(80, 5, 5, 5, 5), { perk: { id } }), duel(G, [hit(80, r), hit(80, r)])]; return E.derive(D(l), l[2].end).results[l[2].id].card; };
ok(bossCard('net', 5).xp === 40 && !bossCard('net', 6).won && bossCard('bet', 6).xp === 20 && !bossCard('bet', 5).won, 'cards of the boss');

// records, goals, skills, next workout, order independence
const pr = [S(0, b(80, 5)), S(3, b(85, 5))];
d = E.derive(D(pr, { goals: [{ id: 'g', ex: 'bench-press', kind: 'w', target: 85, created: T0 }] }), T0 + 3 * DAY);
ok(d.results[pr[1].id].prs.length === 1 && d.results[pr[0].id].prs.length === 0, 'pr'); ok(d.goalsDone.g === pr[1].end, 'goal');
ok(E.derive(D([...pr].reverse()), T0 + 3 * DAY).player.xp === E.derive(D(pr), T0 + 3 * DAY).player.xp, 'order independent');
const bwS = S(0, b(80, 1), { bw: 80 }); { const x = E.derive(D([bwS]), T0), u = x.unlocked; ok(u['bench-bodyweight1'] && u['bench-kg40'] && u['bench-kg60'] && u['bench-kg80'] && !u['bench-kg100'] && !u['bench-bodyweight1.5'] && x.results[bwS.id].skills.length >= 4, 'bodyweight bench, and the weights under it', Object.keys(u));
  const lb = E.derive(D([S(0, b(135 * E.unitKg('lb'), 1))], { settings: LBS }), T0).unlocked; ok(lb['bench-lb135'] && !lb['bench-lb185'] && !lb['bench-kg40'], '135 lb counts', Object.keys(lb));
  const p = E.derive(D([S(0, [['pull-up', 'bodyweight', R(null, 8, 6)]])]), T0), next = E.ladders(KG).strength.find((l) => l.id === 'pullup').steps.find((s) => !p.unlocked[s.id]); ok(next.label === '10 reps' && Math.abs(E.skillProgress(next, { ex: p.ex, snap: p }) - 0.8) < 1e-9, 'pull-ups: next goal', next); }

// types of workout
for (const [id, k] of Object.entries({ 'w-push': 'strength', 'w-fulla': 'strength', 'w-home': 'strength', 'w-cardio': 'cardio', 'w-run': 'cardio', 'w-mob': 'stretch' })) ok(E.kind(workouts.find((w) => w.id === id)) === k && KINDS[k], 'type ' + id, E.kind(workouts.find((w) => w.id === id)));
ok(E.kind({ items: [{ ex: 'plank' }, { ex: 'dead-bug' }] }) === 'core' && E.kind({ items: [] }) === 'strength' && E.kind({ kind: 'cardio', items: [{ ex: 'squat' }] }) === 'cardio', 'type: core, empty, by hand');

// sharing the week between several splits
{
  const ids = ['r-ppl', 'r-ul', 'r-full', 'r-pl', 'r-bb', 'r-cali', 'r-home', 'r-run', 'r-mob'], bits = (m) => [0, 1, 2, 3, 4, 5, 6].map((i) => !!(m >> i & 1)), n_ = (l) => l.filter(Boolean).length;
  const W = (free, wants, more) => { const d = freshData(E); d.plan = Object.keys(wants); for (const id of d.plan) Object.assign(d.routines.find((s) => s.id === id), { want: wants[id] }, more?.[id]); d.profile.free = free; return d; };
  const get = (d, id) => d.routines.find((s) => s.id === id), on = (d, id) => get(d, id).days.map((x) => (x ? 1 : 0)).join(''), letters = (s) => s.days.filter(Boolean).every((x, i) => x === s.workouts[i % s.workouts.length]);
  const two = arrange(W(bits(63), { 'r-pl': 3, 'r-full': 3 }), E);
  ok(!clashes(two).length && E.weekLength(two) === 6 && [on(two, 'r-pl'), on(two, 'r-full')].sort().join() === '0101010,1010100', 'six days: powerlifting and full body take turns', [on(two, 'r-pl'), on(two, 'r-full')]);
  ok(on(arrange(W(bits(127), { 'r-pl': 3 }), E), 'r-pl') === '1010100', 'one split of three days keeps its rest days');
  for (let m = 1; m < 128; m++) for (const [a, b, c] of [['r-pl', 'r-full', 'r-run'], ['r-ul', 'r-run', 'r-mob'], ['r-ppl', 'r-bb', 'r-home']]) for (const [x, y, z] of [[3, 3, 0], [4, 2, 1], [6, 3, 2], [1, 1, 1]]) {
    const free = bits(m), want = { [a]: x, [b]: y, ...(z && { [c]: z }) }, d = W(free, want), f = fit(d), room = n_(free), list = Object.keys(want); arrange(d, E);
    const got = list.map((id) => n_(get(d, id).days)), sum = got.reduce((p, q) => p + q, 0), what = `${m} ${JSON.stringify(want)} ${got}`;
    ok(!clashes(d).length && E.typical(d).every((l, i) => !l.length || free[i]) && sum === Math.min(room, x + y + z) && f.need === x + y + z && f.room === room, 'never two on a day, only on free days ' + what);
    ok(got.every((g, i) => g <= want[list[i]] && (g || room < list.length)) && list.every((id) => letters(get(d, id)) && get(d, id).want === want[id]), 'fair share, in order ' + what);
  }
  const short = arrange(W(bits(0b0011011), { 'r-pl': 3, 'r-full': 3 }), E); ok(n_(get(short, 'r-pl').days) === 2 && n_(get(short, 'r-full').days) === 2, 'four days for six workouts: two each');
  short.profile.free = moreDays(freeDays(short), 6); arrange(short, E); ok(E.weekLength(short) === 6 && !clashes(short).length, 'more days: each split gets its days back');
  // locked days do not move, the others go around
  const fx = ['w-pls', null, 'w-plb', null, 'w-pld', null, null], lock = arrange(W(null, { 'r-pl': 3, 'r-full': 3 }, { 'r-pl': { fixed: true, days: fx } }), E);
  ok(get(lock, 'r-pl').days.join() === fx.join() && !clashes(lock).length, 'locked days stay');
  const side = arrange(W(bits(63), { 'r-pl': 2, 'r-full': 3 }, { 'r-pl': { fixed: true, days: [null, null, null, 'w-pls', null, 'w-plb', null] } }), E); ok(on(side, 'r-full') === '1010100', 'a split keeps rest between its own days', on(side, 'r-full'));
  const both = W(null, { 'r-pl': 3, 'r-full': 3 }, { 'r-pl': { fixed: true, days: fx }, 'r-full': { fixed: true, days: ['w-fulla', null, 'w-fullb', null, 'w-fulla', null, null] } }); ok(clashes(both).length === 3, 'two locked splits on the same days');
  unstack(both); ok(!clashes(both).length && get(both, 'r-pl').days.join() === fx.join() && n_(get(both, 'r-full').days) === 3, 'the second locked split moves', get(both, 'r-full').days);
  // by hand
  const by = arrange(W(bits(63), { 'r-pl': 3, 'r-full': 3 }), E), first = get(by, 'r-pl').days[0] ? ['r-pl', 'r-full'] : ['r-full', 'r-pl'];
  ok(moveDay(by, first[0], 0, 1) && on(by, first[0]) === '0110100' && on(by, first[1]) === '1001010' && !clashes(by).length && letters(get(by, 'r-pl')), 'two days change places', [on(by, first[0]), on(by, first[1])]);
  ok(moveDay(by, first[1], 5, 6) && on(by, first[1]) === '1001001' && freeDays(by)[6], 'a workout moves to a new day');
  ok(!moveDay(by, first[0], 1, 2) && !moveDay(by, first[0], 0, 1), 'same flexible split or empty day: nothing moves');
  const kept = [on(by, 'r-pl'), on(by, 'r-full')].join(); arrange(by, E); ok([on(by, 'r-pl'), on(by, 'r-full')].join() === kept, 'days chosen by hand stay');
  by.plan = ['r-pl']; arrange(by, E); ok(kept.startsWith(on(by, 'r-pl')), 'also when another split leaves');
  by.profile.byHand = false; by.plan = ['r-pl', 'r-full']; arrange(by, E); ok(!clashes(by).length && E.weekLength(by) === 6, 'and Arrange starts again');
  const pin = W(bits(63), { 'r-pl': 3, 'r-full': 3 }); get(pin, 'r-pl').days = ['w-pls', 'w-plb', 'w-pld', null, null, null, null]; arrange(pin, E, { keep: ['r-pl'] }); ok(on(pin, 'r-pl') === '1110000' && on(pin, 'r-full') === '0001110', 'days picked in a split: the others make room', on(pin, 'r-full'));
  ok(moreDays(bits(21), 6).map(Number).join('') === '1111110' && n_(moreDays(bits(0), 9)) === 7, 'Sunday opens last');
  const none = freshData(E); none.plan = []; arrange(none, E); ok(n_(freeDays(none)) === 3 && !clashes(none).length, 'no split');
  const intro = applyPlan(freshData(E), ['strength'], [0, 1, 2, 3, 4, 5], E); ok(freeDays(intro).map(Number).join('') === '1111110', 'the first launch remembers the days');
}

// deleting a workout takes back everything it gave
{
  const d = freshData(E); d.settings.bodyweight = 80; fakeHistory(E, d, 40, T0); const st = E.derive(d, T0), win = d.sessions.find((s) => st.results[s.id].boss?.win), pr = d.sessions.findLast((s) => st.results[s.id].prs.length);
  for (const s of [win, pr, d.sessions.at(-1)].filter(Boolean)) {
    const r = st.results[s.id], rest = { ...d, sessions: d.sessions.filter((x) => x !== s) }, after = E.derive(rest, T0), redo = E.derive({ ...rest, sessions: [...rest.sessions, s] }, T0);
    ok(after.player.xp < st.player.xp && !after.results[s.id] && Math.abs(redo.player.xp - st.player.xp) < 1e-6, 'deleted: less XP, and adding it back gives the same', [st.player.xp, after.player.xp]);
    if (r.boss?.win) ok(Object.values(after.weeks).filter((w) => w.fight?.win).length < Object.values(st.weeks).filter((w) => w.fight?.win).length, 'the boss win goes with it');
    for (const p of r.prs) ok((after.ex[p.ex]?.history || []).every((h) => h.t !== s.end), 'its record goes with it ' + p.ex);
  }
  ok(win && pr, 'the fake history has a boss win and a record');
}

// schedule: T0 is a Monday. Push Pull Legs is Mon Wed Fri, Running is Tue Sat.
const locked = splits.map((s) => ({ ...s, fixed: true })), F = (sessions, more = {}) => D(sessions, { routines: locked, ...more }); // each workout on its day
const at0 = (day) => T0 + day * DAY, names = (data, day) => E.planned(data, at0(day)).map((x) => x.workout.id).join();
ok([0, 1, 2, 3, 4, 5, 6, 7].map((i) => names(F([]), i)).join('|') === 'w-push|w-run|w-pull||w-legs|w-cardio||w-push', 'each day has its workout');
ok(E.week(F([]), at0(3)).flat().length === 5 && E.weekLength(F([])) === 5 && E.weekLength(D([])) === 5, 'week length');
const nx = (data, day) => { const x = E.nextUp(data, at0(day)); return x && `${x.workout.id} ${x.inDays}`; };
ok(nx(D([]), 0) === 'w-push 0', 'today first', nx(D([]), 0));
ok(nx(F([]), 3) === 'w-legs 1', 'rest day: tomorrow', nx(F([]), 3));
ok(nx(D([]), 6) === 'w-push 1', 'Sunday: next Monday');
const dueOn = (day, i, split, due = day) => S(day, b(80, 5), { slot: i, routineId: split, workoutId: 'x', due: dayKey(at0(due)), runLength: 5 });
ok(nx(D([dueOn(0, 0, 'r-ppl')]), 0) === 'w-run 1', 'done today: next one');
ok(nx(F([dueOn(1, 2, 'r-ppl', 2)]), 1) === 'w-run 0' && nx(F([dueOn(1, 2, 'r-ppl', 2), dueOn(1, 1, 'r-run')]), 1) === 'w-legs 3', 'done a day early is not asked again');
ok(nx(F([dueOn(0, 0, 'r-ppl')]), 7) === 'w-push 0', 'a new week starts over');
ok(E.planned(D([S(0, b(80, 5), { workoutId: 'w-push' })]), at0(0))[0].session && !E.planned(D([S(1, b(80, 5), { workoutId: 'w-push' })]), at0(0))[0].session, 'same workout on the same day counts');
ok(E.nextUp(D([], { plan: [] })) === null && E.nextUp(D([], { plan: ['gone'] })) === null && E.weekLength(D([], { plan: [] })) === 0, 'no split');
ok(E.planned(D([], { plan: ['r-ppl', 'r-home'] }), at0(0)).length === 2, 'two splits on one day');
ok(E.nextUp(F([], { workouts: workouts.filter((w) => w.id !== 'w-push') }), at0(0)).workout.id === 'w-run', 'missing workout is skipped');
{ // flexible splits: Push Pull Legs on Mon Wed Fri, in order
  const P = (...l) => D(l.map(([day, id]) => S(day, b(80, 5), { slot: day % 7, routineId: 'r-ppl', workoutId: 'w-' + id, due: dayKey(at0(day)) })), { plan: ['r-ppl'] }), wk = (d, day) => E.week(d, at0(day)).map(([p]) => (p ? p.workout.id.slice(2) + (p.session ? '!' : '') : '-')).join(' ');
  ok(wk(P(), 0) === 'push - pull - legs - -' && wk(P(), 3) === '- - - - push - -', 'starts with the first workout on any day', [wk(P(), 0), wk(P(), 3)]);
  ok(wk(P([0, 'push']), 2) === 'push! - pull - legs - -' && wk(P([0, 'push']), 3) === 'push! - - - pull - -' && wk(P([0, 'push']), 7) === 'pull - legs - push - -', 'a missed day moves the order', wk(P([0, 'push']), 3));
  ok(wk(P([0, 'push'], [3, 'pull']), 3) === 'push! - - pull! legs - -' && nx(P([0, 'push'], [3, 'pull']), 5) === 'w-legs 2', 'Monday push, Thursday pull, next Monday legs', [wk(P([0, 'push'], [3, 'pull']), 3), nx(P([0, 'push'], [3, 'pull']), 5)]);
  ok(wk(P([0, 'push'], [1, 'pull']), 1) === 'push! pull! - - legs - -' && nx(P([0, 'push'], [1, 'pull'], [2, 'legs']), 2) === 'w-push 5', 'done early: one training day less this week', wk(P([0, 'push'], [1, 'pull']), 1));
  ok(nx(P([0, 'push'], [2, 'legs']), 2) === 'w-push 2' && nx(P([0, 'push'], [1, 'gone']), 1) === 'w-pull 3', 'another workout first: the order goes on from it', [nx(P([0, 'push'], [2, 'legs']), 2), nx(P([0, 'push'], [1, 'gone']), 1)]);
  const two = P([0, 'push'], [2, 'pull']); two.routines = splits.map((s) => (s.id === 'r-ppl' ? { ...s, days: ['w-push', null, 'w-pull', null, null, null, null] } : s));
  ok(nx(two, 4) === 'w-legs 3' && E.planIds(two).length === 3 && E.windows(E.planIds(two), workouts).quads === E.T.decay.holdDays, 'two days a week: legs are still planned', nx(two, 4));
  ok(E.planned(P([0, 'push'], [0, 'pull']), at0(0)).length === 2 && nx({ ...P(), routines: splits.map((s) => ({ ...s, days: Array(7).fill(null) })) }, 0) === null, 'two in a day, and no day at all');
  let d = P(), seq = ''; for (let i = 0; i < 60; i++) if (i % 5 === 0 || i % 7 === 3) { const p = E.nextUp(d, at0(i)); seq += p.workout.id[2]; d.sessions.push(S(i, b(80, 5), { routineId: 'r-ppl', workoutId: p.workout.id })); }
  ok('pplpplpplpplpplpplpplppl'.startsWith(seq) && seq.length > 15 && d.sessions.every((s, i) => s.workoutId === ['w-push', 'w-pull', 'w-legs'][i % 3]), 'odd days never break the order', seq);
  const ms = (d, day, split = 'r-ppl') => E.missed(d, d.routines.find((s) => s.id === split), at0(day)).map((w) => (w ? w.id.slice(2) : '-')).join(' ');
  ok(ms(P(), 6) === 'push - pull - legs - -' && ms(P(), 0) === '- - - - - - -' && ms(P(), 3) === 'push - pull - - - -', 'days that went by keep their workout', [ms(P(), 6), ms(P(), 3)]);
  ok(ms(P([0, 'push']), 3) === '- - pull - - - -' && ms(P([0, 'push'], [1, 'pull']), 3) === '- - - - - - -' && ms(P([1, 'push']), 2) === '- - - - - - -' && ms(P([0, 'push'], [2, 'pull'], [4, 'legs']), 6) === '- - - - - - -', 'nothing missed when done on another day', [ms(P([0, 'push']), 3), ms(P([1, 'push']), 2)]);
  ok(ms(F([]), 6) === '- - - - - - -', 'locked days show their own workout');
  // the boss follows its workout when the day is missed
  const x = P(); x.settings = { unit: 'kg', bodyweight: 80 }; x.calendar = {}; x.sessions = [[-7, 'push', 'bench-press'], [-5, 'pull', 'barbell-row'], [-3, 'legs', 'squat']].map(([day, id, ex]) => S(day, [[ex, 'heavy', R(80, 5, 5, 5, 5)]], { routineId: 'r-ppl', workoutId: 'w-' + id }));
  E.prepareWeek(x, E.derive(x, at0(0)), at0(0)); const key = weekKey(at0(0)), boss = { ...x.calendar[key].boss }; x.calendar[key].boss = { ...boss, ex: 'bench-press', type: 'reps', from: undefined, workout: 'w-push', due: dayKey(at0(0)) };
  ok(E.prepareWeek(x, E.derive(x, at0(1)), at0(1)) && x.calendar[key].boss.due === dayKey(at0(2)) && x.calendar[key].boss.workout === 'w-push' && !E.prepareWeek(x, E.derive(x, at0(1)), at0(1)), 'the boss moves with its workout', x.calendar[key].boss);
  ok(E.bossFor(x, E.derive(x, at0(1)), 'w-push', dayKey(at0(2)), at0(1)), 'and waits there');
  x.calendar[key].boss = { ...x.calendar[key].boss, ex: 'squat', workout: 'w-legs', due: dayKey(at0(4)) }; // on Friday, only Push is left this week
  ok(E.prepareWeek(x, E.derive(x, at0(4)), at0(4)), 'another boss when its workout moved to next week'); const nb = x.calendar[key].boss;
  ok((nb.due === dayKey(at0(4)) && nb.workout === 'w-push') || nb.due === '', 'it belongs to a workout of this week', nb); ok(!E.prepareWeek(x, E.derive(x, at0(4)), at0(4)), 'and stays the same after that');
  for (let day = 0; day < 40; day++) { const t = at0(day), st = () => E.derive(x, t); E.prepareWeek(x, st(), t); const b_ = x.calendar[weekKey(t)]?.boss, f = st().week.fight, w = E.week(x, t).flat();
    ok(!b_ || f || b_.due === '' || w.some((p) => p.due === b_.due && p.workout.id === b_.workout), 'the boss is on a real workout, day ' + day, b_);
    if (day % 4 === 1) { const p = E.nextUp(x, t); x.sessions.push({ ...fakeSession(E, x, p, t), id: 'bb' + day }); } }
}
{ // version 5, and days of flexible splits
  const r = (more) => ({ id: 'a', name: 'A', workouts: ['w-push', 'w-pull', 'w-legs'], ...more }), up = (s) => migrate({ ...freshData(E), v: 4, routines: [s] }, E).routines[0].fixed, week_ = (...l) => l.map((k) => (k ? ['w-push', 'w-pull', 'w-legs'][k - 1] : null));
  ok(up(r({ days: week_(1, 0, 2, 0, 3, 0, 0) })) === false && up(r({ days: week_(2, 0, 3, 0, 1, 0, 0) })) === false && up(r({ days: week_(1, 0, 1, 0, 3, 0, 0) })) === true && up(r({ id: 'p-1', days: week_(1, 0, 0, 0, 0, 0, 0) })) === true && up(r({ days: week_(0, 0, 0, 0, 0, 0, 0) })) === false, 'weeks in order become flexible, others keep their days');
  const s = r({ days: [true, true, false, true, true, false, false] }); refill(s); ok(s.days.join() === 'w-push,w-pull,,w-legs,w-push,,', 'refill', s.days); s.workouts = []; refill(s); ok(!s.days.some(Boolean), 'refill without workouts');
}
// a run goes over all the splits of the week
const mix = [dueOn(0, 0, 'r-ppl'), dueOn(1, 1, 'r-run'), dueOn(2, 2, 'r-ppl')];
ok(E.derive(D(mix), at0(2)).runs.length === 1 && E.derive(D(mix), at0(2)).run.sessions.length === 3, 'one run for two splits');
for (let k = 0; k <= 9; k++) ok(new Set(spread(k)).size === Math.min(7, k), 'spread ' + k);

// data saved by version 1
const old = (more = {}) => ({ v: 1, onboarded: true, profile: { name: 'A' }, settings: { unit: 'lb' }, workouts: freshData(E).workouts.filter((w) => w.id !== 'w-run').concat({ id: 'mine', name: 'FULL', items: [{ ex: 'squat' }] }),
  routines: [{ id: 'r-ppl', name: 'Push Pull Legs + Cardio', workouts: ['w-push', 'w-pull', 'w-cardio', 'w-legs'] }, { id: 'r-ul', name: 'Upper / Lower', workouts: ['w-upper', 'w-lower', 'w-upper', 'w-lower'] }, { id: 'z', name: 'My own', workouts: ['mine', 'w-push', 'mine', 'gone'] }],
  activeRoutine: 'r-ppl', sessions: [S(0, b(80, 5), { slot: 0, routineId: 'r-ppl', workoutId: 'w-push' })], goals: [], pauses: [], friends: [], custom: [], tuning: {}, sessionsAtBackup: 0, active: { id: 'a', start: T0, slot: 2, routineId: 'r-ppl', items: [] }, ...more });
let m2 = migrate(old(), E);
ok(m2.v === DATA_VERSION && m2.plan.join() === 'r-ppl,r-run' && !('activeRoutine' in m2) && m2.sessions.length === 1 && m2.workouts.some((w) => w.id === 'mine') && m2.workouts.some((w) => w.id === 'w-run'), 'old data kept', m2.plan);
ok(m2.routines.find((r) => r.id === 'z').workouts.join() === 'mine,w-push' && m2.routines.find((r) => r.id === 'z').days.map((x) => x || '-').join() === 'mine,-,w-push,-,mine,-,-', 'own plan gets days', m2.routines.find((r) => r.id === 'z').days);
ok(new Set(m2.routines.map((r) => r.id)).size === m2.routines.length && m2.active.due === dayKey(T0), 'no double split, workout in progress kept');
ok(migrate(old({ activeRoutine: 'z' }), E).plan.join() === 'z' && migrate(old({ activeRoutine: null }), E).plan.length === 0, 'active plan');
const edited = old(); edited.routines[0].workouts = ['w-legs', 'w-push'];
m2 = migrate(edited, E); ok(m2.plan.join() === 'r-ppl' && m2.routines[0].workouts.join() === 'w-legs,w-push' && m2.routines[0].name === 'Push Pull Legs + Cardio', 'edited plan is not replaced');
ok(migrate(m2, E) === m2, 'migrates once');
const file = (x) => JSON.stringify({ app: 'ironvolt', data: x });
ok(readBackup(file(old()), E).plan.length === 2 && readBackup(file(freshData(E)), E).routines.length === STARTER_SPLITS.length, 'old and new backups');
const refuses = (x) => { try { readBackup(file(x), E); return false; } catch (e) { return /damaged|newer/.test(e.message); } };
ok(refuses({ ...freshData(E), plan: 5 }) && refuses({ ...freshData(E), routines: [{ id: 'a' }] }) && refuses({ ...freshData(E), v: DATA_VERSION + 1 }) && refuses(old({ routines: [{ id: 'a' }] })), 'bad backups refused');
ok(E.derive(m2, T0).player.xp > 0, 'old sessions still give XP');

// version 2 gets the new splits, once, without touching the rest
const v2 = { ...freshData(E), v: 2 }; v2.routines = v2.routines.filter((r) => ['r-ppl', 'r-run'].includes(r.id)); v2.workouts = v2.workouts.filter((w) => !/^w-(pl|bb|ca[pu])/.test(w.id) || w.id === 'w-pls');
const v3 = migrate(v2, E);
ok(v3.v === DATA_VERSION && v3.routines.map((r) => r.id).join() === 'r-ppl,r-run,r-pl,r-bb,r-cali' && new Set(v3.workouts.map((w) => w.id)).size === v3.workouts.length && v3.plan.join() === v2.plan.join(), 'version 2 to 3', v3.routines.map((r) => r.id));
{ // version 4: abs or calves at the end of five ready-made workouts
  const want = { 'w-legs': 'plank', 'w-fulla': 'standing-calf-raise', 'w-pls': 'standing-calf-raise', 'w-cap': 'calf-raise', 'w-home': 'calf-raise' };
  const list = (d, id) => d.workouts.find((w) => w.id === id).items.map((i) => i.ex), before = (d) => ({ ...d, v: 3, workouts: d.workouts.map((w) => (want[w.id] ? { ...w, items: w.items.slice(0, -1) } : w)) });
  for (const me of [null, { gear: ['gym'] }, { gear: ['dumbbells'] }, { gear: ['bars'] }, { gear: [] }]) {
    const now = me ? applyPlan(freshData(E), ['bodybuilding'], 3, E, me) : freshData(E), up = migrate(before(now), E);
    ok(up.v === DATA_VERSION && JSON.stringify(up.workouts.map((w) => w.items.map((i) => i.ex))) === JSON.stringify(now.workouts.map((w) => w.items.map((i) => i.ex))), 'version 3 to 4 gives the new lists ' + JSON.stringify(me), Object.keys(want).map((id) => [list(up, id), list(now, id)]));
    for (const id in want) ok(new Set(list(now, id)).size === list(now, id).length, 'no exercise twice in ' + id + JSON.stringify(me), list(now, id));
  }
  const mine = before(freshData(E)), legs = mine.workouts.find((w) => w.id === 'w-legs'), full = mine.workouts.find((w) => w.id === 'w-fulla'); legs.items = legs.items.slice(1); full.items[0] = { ...full.items[0], sets: 5 }; full.name = 'My day';
  const up = migrate(mine, E), f = up.workouts.find((w) => w.id === 'w-fulla');
  ok(list(up, 'w-legs').join() === legs.items.map((i) => i.ex).join(), 'a workout with changed exercises is left alone', list(up, 'w-legs'));
  ok(f.name === 'My day' && f.items[0].sets === 5 && f.items.at(-1).ex === 'standing-calf-raise', 'sets and name of the user are kept', f);
  for (const r of freshData(E).routines.filter((r) => !/run|mob/.test(r.id))) { const t = E.tally(r.workouts.flatMap((id) => freshData(E).workouts.find((w) => w.id === id).items.map((i) => ({ ex: i.ex, planned: i.sets || 3, sets: [] }))), 'parts'); ok(t.abs?.planned >= 3 && t.calves?.planned >= 3, 'abs and calves in the split ' + r.name, [t.abs, t.calves]); }
}
ok(m2.routines.every((s) => s.workouts.length && s.days.every((x) => !x || m2.workouts.some((w) => w.id === x))), 'version 1 to 3 has no empty split');

// suggested plans: every choice of one or two goals, 2 to 6 days
const ids = Object.keys(GOALS), choices = [...ids.map((a) => [a]), ...ids.flatMap((a) => ids.filter((b) => b !== a).map((b) => [a, b]))];
for (const g of choices) for (let n = 2; n <= 6; n++) {
  const p = suggestPlan(g, n), busy = Array.from({ length: 7 }, (_, i) => p.filter((x) => x.days[i]).length), what = g.join('+') + ' ' + n;
  ok(busy.every((x) => x < 2) && busy.reduce((a, b) => a + b) === n, 'plan fills the days ' + what, p);
  ok(p.every((x) => x.days.some(Boolean)) && new Set(p.map((x) => x.split)).size === p.length, 'no empty or double split ' + what, p);
  const full = applyPlan(freshData(E), g, n, E); ok(E.weekLength(full) === n && full.plan.length === p.length, 'plan applied ' + what);
}
// the exact days: all of them are used, nothing else, and the biggest part gets the most rest
for (const g of choices) for (let m = 1; m < 128; m++) {
  const days = [0, 1, 2, 3, 4, 5, 6].filter((i) => m >> i & 1), p = suggestPlan(g, days), used = [0, 1, 2, 3, 4, 5, 6].filter((i) => p.some((x) => x.days[i]));
  ok(used.join() === days.join() && p.reduce((a, x) => a + x.days.filter(Boolean).length, 0) === days.length, 'chosen days ' + g.join('+') + ' ' + days, p);
}
ok(suggestPlan(['strength', 'cardio'], [0, 1, 2, 3, 4]).find((x) => x.split !== 'r-run').days.map((x) => (x ? 1 : 0)).join('') === '1010100', 'lifting gets the days with rest');
const say = (g, n) => suggestPlan(g, n).map((x) => x.split + ' ' + x.days.join('')).join(' | ');
ok(say(['strength'], 3) === 'r-full 1020100' && say(['strength'], 4) === 'r-ul 1201200', 'strength', say(['strength'], 4));
ok(say(['powerlifting'], 3) === 'r-pl 1020300' && say(['strength', 'powerlifting'], 3) === 'r-pl 1020300', 'powerlifting first');
ok(say(['bodybuilding'], 4) === 'r-bb 1203400', 'bodybuilding', say(['bodybuilding'], 4));
ok(say(['strength', 'cardio'], 5) === 'r-full 1020100 | r-run 0100020', 'strength and cardio share', say(['strength', 'cardio'], 5));
ok(say(['weight'], 4) === 'r-full 1002000 | r-run 0100020' && say(['cardio'], 2) === 'r-run 1002000', 'lose weight, cardio', say(['weight'], 4));
// full body never falls on two days in a row
for (const g of choices) for (let n = 2; n <= 6; n++) for (const p of suggestPlan(g, n).filter((x) => x.split === 'r-full' && x.days.filter(Boolean).length < 4))
  ok(p.days.every((x, i) => !x || !p.days[(i + 1) % 7]), 'rest between full body days ' + g.join('+') + ' ' + n, p.days.join(''));
const hr = applyPlan(freshData(E), ['bodybuilding'], 3, E), sch = (x) => x.workouts.find((w) => w.id === 'w-push').items[0].scheme;
ok(sch(hr) === 'highrep' && sch(applyPlan(freshData(E), ['bodybuilding', 'strength'], 5, E)) === 'heavy', 'bodybuilding is high-rep');

ok(!canDo(E.getEx('banded-row'), []) && canDo(E.getEx('banded-row'), ['band']) && !canDo(E.getEx('seated-row'), ['band']), 'a band gives the band exercises only');
ok(['dumbbells', 'bars', 'band'].every((g) => !canDo(E.getEx('nordic-hamstring-curl'), [g])) && canDo(E.getEx('nordic-hamstring-curl'), ['gym']) && canDo(E.getEx('bench-dip'), []), 'Nordic curl: gym only, bench dip: anywhere');
// equipment and experience: every workout stays possible, full and without doubles
for (const id of [...NEEDS_BARS, ...Object.entries({ ...INSTEAD, ...EASIER }).flat(2)]) ok(E.getEx(id), 'exercise exists ' + id);
const gears = [[], ['gym'], ['dumbbells'], ['bars'], ['band'], ['dumbbells', 'bars'], ['bars', 'band'], ['gym', 'dumbbells', 'bars']];
for (const gear of gears) for (const experience of Object.keys(EXPERIENCE)) {
  const d = applyPlan(freshData(E), ['strength', 'cardio'], 4, E, { gear, experience }), what = gear.join('+') + ' ' + experience;
  for (const r of d.routines) LEVELS[r.id][experience].workouts.forEach((v) => {
    const w = d.workouts.find((x) => x.id === v.id), missing = v.items.length - w.items.length, most = (!gear.length || gear.join() === 'band') && ['pro', 'hacker'].includes(experience) ? 1 : 0;
    ok(w.items.every((i) => canDo(E.getEx(i.ex), gear) && i.sets > 0 && E.T.schemes[i.scheme].fits.includes(E.getEx(i.ex).type)), 'possible ' + what + ' ' + r.id + ' ' + w.name, w.items);
    ok(missing <= most && new Set(w.items.map((i) => i.ex)).size === w.items.length, 'full, no doubles ' + what + ' ' + r.id + ' ' + w.name, w.items.map((i) => i.ex));
  });
  ok(d.profile.experience === experience && d.profile.gear.join() === gear.join(), 'profile kept ' + what);
}
const first = (experience, sex, ex = 'bench-press', scheme = 'heavy', unit = 'kg') => { const d = freshData(E); Object.assign(d.profile, { experience, sex }); Object.assign(d.settings, { bodyweight: 75, unit }); return E.suggest(ex, { scheme, sets: null }, E.derive(d), d.settings).weight; };
ok(first(null, 'm') === null, 'no experience, no first weight');
ok(first('noob', 'm') === 20 && first('inter', 'm') === 32.5 && first('pro', 'm') === 42.5 && first('hacker', 'm') === 52.5 && first('noob', 'f') === 20, 'first bench press', Object.keys(EXPERIENCE).map((x) => first(x, 'm')));
ok(first('inter', 'm', 'lateral-raise', 'highrep') === 2 && Math.abs(first('noob', 'm', 'squat', 'heavy', 'lb') / 0.45359237 - 45) < 0.01, 'first light weights', first('pro', 'm', 'lateral-raise', 'highrep'));
{ // the skill tree screen (skilltree.js)
  const K = createSky(E), H = (o) => ({ ex: Object.fromEntries(Object.entries(o).map(([k, sets]) => [k, { history: sets.map((x) => ({ sets: [x] })) }])) }), s = (R, id) => R.st[id].s;
  for (const b of Object.keys(TREE)) { ok(SKY.columns[b] >= 0 && SKY.columns[b] <= 1, `sky: a column for ${b}`); ok(SKY.colors[TREE[b].group], `sky: a color for ${b}`); }
  ok(SKY.big.every((b) => TREE[b]) && Object.keys(SKY.columns).every((b) => TREE[b]), 'sky: only branches of the tree');
  for (const [b, L] of Object.entries(SKY.lifts)) { ok(L.any.every((x) => E.getEx(x)), `sky: the lifts of ${b} are in the app`); for (const u of ['kg', 'lb']) for (const w of ['m', 'f']) ok(L[u][w].length === 8 && L[u][w].every((x, i) => !i || x > L[u][w][i - 1]), `sky: ${b} ${u} ${w} goes up`); }
  for (const u of ['kg', 'lb']) for (const w of ['m', 'f']) ok(SKY.clubs.every((C, i) => !i || C[u][w] > SKY.clubs[i - 1][u][w]), `sky: crowns ${u} ${w} go up`);
  ok(new Set(K.nodes.map((n) => n.id)).size === K.nodes.length && K.nodes.every((n) => !n.up || K.at(n.up)), 'sky: every star once, every link goes somewhere');
  const none = K.read({ ex: {} }), all = K.nodes.filter((n) => none.st[n.id].s === 'soon');
  ok(none.count(K.nodes)[0] === 0 && none.total === 0, 'sky: nothing lit for a new person');
  ok(K.groups.every((g) => K.nodes.some((n) => n.g === g && s(none, n.id) === 'now')), 'sky: something to try in every sky');
  ok(all.every((n) => !E.getEx(n.id)) && none.count(K.nodes)[1] === K.nodes.length - all.length, 'sky: what is not in the app says so, and is not counted');
  const R = K.read(H({ 'pull-up': [{ r: 10 }, { r: 3 }], 'bench-press': [{ w: 100, r: 5 }, { w: 60, r: 5 }], squat: [{ w: 140, r: 1 }], 'sumo-deadlift': [{ w: 180, r: 1 }], plank: [{ s: 40 }] }));
  ok(s(R, 'pull-up') === 'done' && s(R, 'dead-hang') === 'done' && s(R, 'weighted-pull-up') === 'now', 'sky: a pull-up lights what is under it, a worse day changes nothing');
  ok(s(R, 'bench@3') === 'done' && s(R, 'bench@4') === 'now' && s(R, 'bench@5') === 'next' && s(R, 'bench@6') === 'far', 'sky: the bench stars', R.st['bench@4']);
  ok(R.total === 420 && s(R, 'club@0') === 'done' && s(R, 'club@1') === 'next', 'sky: the crowns add the three lifts', R.total);
  ok(s(R, 'deadlift@3') === 'done', 'sky: a sumo deadlift is a deadlift'); ok(s(R, 'plank') === 'now' && R.st.plank.n === 40, 'sky: seconds for a hold', R.st.plank);
  const W = K.read(H({ 'weighted-pull-up': [{ w: 45, r: 2 }], 'weighted-dip': [{ w: 60, r: 1 }] })); ok(s(W, 'pull@4') === 'done' && s(W, 'pull@5') === 'now' && s(W, 'dips@4') === 'done' && W.total === 0, 'sky: pull-ups and dips count the kilos on the belt, not in the total', W.best);
  const lb = K.read(H({ 'bench-press': [{ w: 225 * LB, r: 1 }] }), { unit: 'lb' }); ok(s(lb, 'bench@3') === 'done' && lb.best.bench === 225, 'sky: 225 lb is 225 lb', lb.best);
  ok(s(K.read({ ex: {} }, { variants: { 'front-lever': { v: 'pistol-squat', n: 8 } } }), 'pistol-squat') === 'done', 'sky: the skills of Past lifts count');
  const D = freshData(E); D.past = { at: T0, bw: 80, sex: 'm', lifts: { 'bench-press': { w: 120, r: 1 } } }; ok(s(K.read(E.derive(D, T0 + DAY)), 'bench@4') === 'done', 'sky: a past lift lights its stars');
  const X = { K, R, w: 390, h: 844, top: 130, bottom: 110, esc: (x) => String(x), pic: (n) => `<img src="${n.ex}">` }, clean = (html, what) => ok(html.length > 200 && !/undefined|NaN|null|Infinity/.test(html), `sky: ${what} is drawn`, (html.match(/.{40}(undefined|NaN|null|Infinity)/) || [''])[0]);
  for (const g of K.groups) clean(starsHtml(X, g), g); clean(mapHtml(X), 'the big map'); clean(mapDots(K, R), 'the small map');
}
{ // the levels of the ready-made splits (levels.js)
  const order = Object.keys(EXPERIENCE), at = (id, lv) => LEVELS[id][lv], sets = (v) => v.workouts.flatMap((w) => w.items).reduce((a, i) => a + i[2], 0) * v.days / v.workouts.length;
  ok(order.join() === 'noob,inter,pro,hacker' && freshData(E).routines.every((r) => hasLevels(r) && order.every((lv) => LEVELS[r.id][lv])) && Object.keys(LEVELS).length === freshData(E).routines.length, 'every split has the four levels');
  const owner = {}; for (const id in LEVELS) for (const lv of order) for (const w of at(id, lv).workouts) { ok((owner[w.id] ||= id) === id, 'a workout belongs to one split ' + w.id); }
  for (const id in LEVELS) order.forEach((lv, k) => {
    const v = at(id, lv); ok(new Set(v.workouts.map((w) => w.id)).size === v.workouts.length && v.days >= 2 && v.days <= 6, 'workouts and days ' + id + lv);
    if (k) ok(sets(v) > sets(at(id, order[k - 1])) && v.days >= at(id, order[k - 1]).days, `more work each level ${id} ${lv}`, [sets(at(id, order[k - 1])), sets(v)]);
    if (!/run|mob/.test(id)) { const t = E.tally(v.workouts.flatMap((w) => w.items.map(([ex, , n]) => ({ ex, planned: n, sets: [] }))), 'parts'); ok(['chest', 'lats', 'quads', 'glutes', 'hamstrings', 'calves', 'abs'].every((p) => t[p]?.planned >= 1), 'every big muscle ' + id + lv, t); }
  });
  for (const lv of order) for (const lift of ['squat', 'bench-press', 'deadlift']) ok(at('r-pl', lv).workouts.some((w) => w.items[0][0] === lift), 'powerlifting starts with ' + lift + ' ' + lv);
  // every change of level, followed or not: no lost workout, no empty day, history and own workouts kept
  for (const from of order) for (const to of order) for (const id of Object.keys(LEVELS)) {
    const d = applyPlan(freshData(E), ['powerlifting', 'cardio'], 5, E, { gear: ['gym'], experience: from }), s = d.routines.find((r) => r.id === id), days = s.days.map(Boolean).join(), on = d.plan.includes(id), what = `${id} ${from} to ${to}`;
    ok(s.level === from && !changedByHand(d, s, E), 'new plan: level known ' + what);
    d.workouts.push({ id: 'own', name: 'Own', items: [{ ex: 'squat', scheme: 'heavy', sets: 9 }] }); s.workouts.push('own');
    const other = d.routines.find((r) => r !== s); other.workouts.push(s.workouts[0]);
    const shared = JSON.stringify(d.workouts.find((w) => w.id === s.workouts[0]).items);
    setLevel(d, s, to, E);
    const known = new Set(d.workouts.map((w) => w.id)), v = at(id, to);
    ok(d.workouts.length === known.size && d.routines.every((r) => r.workouts.every((x) => known.has(x)) && r.days.every((x) => !x || r.workouts.includes(x))), 'no lost workout ' + what);
    ok(s.level === to && s.workouts.join() === [...v.workouts.map((w) => w.id), 'own'].join() && !changedByHand(d, s, E), 'right workouts ' + what, s.workouts);
    ok(on ? s.days.map(Boolean).join() === days : s.days.filter(Boolean).length === levelDays(id, to), 'days ' + what, s.days);
    ok(JSON.stringify(d.workouts.find((w) => w.id === other.workouts.at(-1)).items) === shared && other.workouts.at(-1) !== s.workouts[0], 'a shared workout stays in the other split ' + what);
    d.workouts.find((w) => w.id === s.workouts[0]).items[0].sets = 11; ok(changedByHand(d, s, E), 'a change is seen ' + what);
    ok(migrate(JSON.parse(JSON.stringify(d)), E).v === DATA_VERSION && readBackup(JSON.stringify({ app: 'ironvolt', data: d }), E), 'backup works ' + what);
  }
  { const d = applyPlan(freshData(E), ['powerlifting'], 3, E, { experience: 'noob' }), s = d.routines.find((r) => r.id === 'r-pl'); s.fixed = true; setLevel(d, s, 'inter', E); ok(!s.fixed && s.days.filter(Boolean).length === 3, 'too few locked days: flexible'); }
  // Find a plan: labels, filters and a deleted split that comes back
  ok(PROGRAMS.every((P) => EXPERIENCE[P.level] && P.goals.length && P.goals.every((g) => GOALS[g])), 'every program has a level and goals');
  for (const lv of order) {
    const every = findPlans(lv); ok(every.length === Object.keys(LEVELS).length + PROGRAMS.filter((P) => P.level === lv).length && every.every((x) => x.goals?.length && x.goals.every((g) => GOALS[g])), 'no goal: every plan of the level ' + lv);
    for (const g of Object.keys(GOALS)) { const l = findPlans(lv, [g], 4); ok(l.length >= 1 && l.every((x) => x.goals.includes(g)), 'a plan for ' + g + ' ' + lv, l.map((x) => x.id)); }
    ok(findPlans(lv, ['powerlifting']).some((x) => x.id === 'pw2') === (lv === 'pro'), 'PW2.0 is a Pro program ' + lv);
  }
  ok(findPlans('pro', ['powerlifting', 'bodybuilding'], 5)[0].id === 'pw2' && findPlans('noob', ['strength', 'cardio'], 3).some((x) => x.id === 'r-run'), 'the most goals in common first');
  { const d = applyPlan(freshData(E), ['strength'], 3, E, { experience: 'inter' }); d.routines = d.routines.filter((r) => r.id !== 'r-bb'); d.workouts = d.workouts.filter((w) => !/^w-bb/.test(w.id));
    const s = starter(d, 'r-bb'); ok(!d.routines.includes(s) && starter(d, 'r-ppl') === d.routines.find((r) => r.id === 'r-ppl'), 'a split of the user is kept, a deleted one is made again'); d.routines.push(s); setLevel(d, s, 'pro', E);
    ok(s.workouts.length === 5 && s.workouts.every((id) => d.workouts.some((w) => w.id === id)) && s.days.filter(Boolean).length === 5, 'the deleted split is complete again', s); }
  const old = (experience) => migrate({ ...freshData(E), v: 6, profile: { ...freshData(E).profile, experience } }, E); ok(old('pro').profile.experience === 'inter' && old('noob').profile.experience === 'noob' && old('hacker').profile.experience === 'hacker' && old(null).profile.experience === null, 'version 6 to 7: the old Pro is Intermediate');
  ok(old('pro').workouts.length === freshData(E).workouts.length && old('pro').routines.every((r) => !r.level), 'version 6 to 7: workouts are left alone');
  for (const g of choices) for (let n = 2; n <= 6; n++) for (const experience of order) { const d = applyPlan(freshData(E), g, n, E, { experience }); ok(E.weekLength(d) === n && E.nextUp(d), 'plan of a level ' + g.join('+') + n + experience); }
}
const all = [...E.exercises.values()], stretch = all.filter((e) => e.category === 'mobility');
ok(all.length > 200 && all.every((e) => e.main.length || stretch.includes(e)), 'every exercise has a main muscle', all.filter((e) => !e.main.length).map((e) => e.id));
ok(all.every((e) => [...e.main, ...e.helps, ...e.minor].every((p) => PARTS[p] || p === 'cardio') && new Set([...e.main, ...e.helps, ...e.minor]).size === e.main.length + e.helps.length + e.minor.length), 'known muscles, each one once');
ok(Object.entries(PARTS).every(([p, x]) => MUSCLES[x.bar] && all.some((e) => (x.helper ? e.helps : e.main).includes(p)) && (x.helper || all.some((e) => e.main.includes(p)))), 'every muscle is trained by an exercise');
ok(PART_GROUPS.flatMap(([, l]) => l).sort().join() === Object.keys(PARTS).sort().join(), 'every muscle is on the Body page once');
ok(['mf', 'mb', 'wf', 'wb'].every((v) => Object.keys(BODY[v]).every((p) => p === 'body' || PARTS[p])) && Object.keys(PARTS).every((p) => ['m', 'w'].every((s) => BODY[s + 'f'][p] || BODY[s + 'b'][p])), 'every muscle is drawn, man and woman');
const bp = E.getEx('bench-press').parts; ok(bp.chest === 1 && bp.frontdelt === 0.5 && bp.triceps === 0.5 && Object.keys(bp).length === 3, 'bench press', bp);
const own = createEngine({}, [...Object.keys(BROAD), 'Chest', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves'].map((primary) => ({ id: 'old-' + primary, name: primary, type: primary === 'Cardio' ? 'cardio' : 'weight', equipment: 'Other', primary, secondary: [], category: primary === 'Cardio' ? 'cardio' : 'accessory', custom: true })));
ok([...own.exercises.values()].filter((e) => e.custom).every((e) => e.primary === 'Cardio' ? e.muscles.cardio === 1 : Object.keys(e.parts).length && Object.values(e.muscles)[0] === 1), 'exercises created in an older version still work');
const cuff = E.windows(['w-pull'], freshData(E).workouts); ok(cuff.teresmajor > 0 && cuff.frontdelt === null, 'a muscle that only helps can be planned too', cuff);

const rows = (day) => ({ id: 'row' + day, start: T0 + day * DAY, end: T0 + day * DAY, windows: cuff, items: [{ ex: 'seated-row', scheme: 'highrep', planned: 3, sets: Array.from({ length: 3 }, () => ({ w: 50, r: 12 })) }] });
const rowing = E.derive({ ...freshData(E), sessions: [0, 5, 10, 15].map(rows) }, T0 + 16 * DAY).parts;
ok(rowing.teresmajor.daysLeft > 0 && rowing.lats.daysLeft === rowing.teresmajor.daysLeft, 'muscles that only help stay trained with rows', [rowing.teresmajor, rowing.lats]);
const helps = (id, ...l) => l.every((p) => E.getEx(id).parts[p] === 0.5);
const steady = (id, ...l) => l.every((p) => E.getEx(id).parts[p] === 0.25);
ok(steady('squat', 'abs', 'calves') && steady('deadlift', 'abs', 'calves') && steady('leg-curl', 'calves') && helps('jump-squat', 'calves') && helps('glute-bridge-march', 'abs') && helps('pull-up', 'biceps'), 'abs and calves only steady squats, deadlifts and leg curls');
ok(['squat', 'front-squat', 'goblet-squat', 'smith-machine-squat', 'belt-squat', 'landmine-squat', 'bodyweight-squat', 'banded-squat'].every((id) => E.getEx(id).parts.glutes === 1 && E.getEx(id).parts.quads === 1), 'glutes are a main muscle of the squats');
ok([...E.exercises.values()].filter((e) => /deadlift|good-morning|pull-through/.test(e.id)).every((e) => e.parts.adductors === 0.5), 'adductors help every hip hinge');
ok(['cable', 'side-lying', 'banded'].every((k) => { const e = E.getEx(k + '-external-rotation'); return e.main.join() === 'rotatorcuff' && e.art; }), 'external rotations');
ok(EXERCISES.every((e) => e.own?.size.length === 2 && e.own.seconds > 0), 'every exercise has its own animation', EXERCISES.filter((e) => !e.own).map((e) => e.id));
ok(VERSIONS.every((v) => v.length > 1 && v.every(([id]) => E.getEx(id))) && new Set(VERSIONS.flat().map(([id]) => id)).size === VERSIONS.flat().length, 'versions exist, each in one group');
// the 21 muscles: own levels, next to the groups
const parted = (ex, sets = 4, more = {}) => ({ ...freshData(E), sessions: [{ id: 'p', start: T0 - 36e5, end: T0, items: [{ ex, scheme: E.getEx(ex).scheme, planned: sets, sets: Array.from({ length: sets }, () => ({ w: 20, r: 12 })) }], ...more }] });
const curl = E.derive(parted('bicep-curl'), T0);
ok(curl.parts.biceps.xp > 0 && curl.parts.triceps.xp === 0 && curl.muscles.arms.xp > 0, 'curls train the biceps, not the triceps', curl.parts);
ok(curl.results.p.partGains.biceps > 0 && curl.results.p.before.parts.biceps.level === 1, 'gains of one muscle');
ok(all.every((e) => Object.keys(e.parts).length), 'every exercise lights a muscle');
ok([...E.exercises.values()].every((e) => Object.keys(e.parts).every((p) => PARTS[p])), 'only known muscles');
// a planned muscle drops when it is not trained, a muscle outside the plan holds, old workouts without this plan hold too
const due16 = E.windows(['w-pull'], freshData(E).workouts);
ok(due16.biceps > 0 && due16.lats > 0 && due16.quads === null && due16.triceps === null, 'plan of each muscle', due16);
const later = (w) => E.derive(parted('bicep-curl', 4, { windows: w }), T0 + 120 * DAY).parts.biceps;
near(later(due16).xp, curl.parts.biceps.xp * 0.4, 'a planned muscle drops to the floor'); ok(later({ arms: 8 }).xp === curl.parts.biceps.xp, 'old workouts: holds');
ok(E.derive(parted('bicep-curl'), T0).player.xp === curl.player.xp && Object.values(curl.muscles).reduce((x, m) => x + m.xp, 0) <= curl.player.xp, 'player XP comes from the groups only');
ok(TIERS.every(([n], i) => tierOf(n) === TIERS[i] && (!i || tierOf(n - 1) === TIERS[i - 1])), 'color scale');
{ // accessory muscles: a quarter of a set, never in the plan of the day
  const day = (ex, by, n = 4) => E.tally([{ ex, planned: n, sets: [] }], by), gain = (ex, p) => E.derive(parted(ex), T0).results.p.partGains[p];
  ok(E.getEx('lateral-raise').parts.uppertraps === 0.25 && E.getEx('barbell-row').parts.forearms === 0.25 && E.getEx('deadlift').parts.forearms === 0.5 && !E.getEx('leg-curl').parts.forearms, 'accessory muscles');
  ok(!day('lateral-raise').back && !day('lateral-raise', 'parts').uppertraps && !day('barbell-row', 'parts').forearms, 'accessory muscles are not in the plan of the day');
  const part = gain('lateral-raise', 'uppertraps') / gain('lateral-raise', 'sidedelt'); ok(part >= 0.25 && part < 0.27, 'an accessory muscle gets about a quarter (a bit more per set when a week has few)', part);
  const pulls = { ...freshData(E), sessions: [0, 5, 10].map((k) => ({ id: 'q' + k, start: T0 + k * DAY - 36e5, end: T0 + k * DAY, windows: E.windows(['w-pull'], freshData(E).workouts), items: [{ ex: 'barbell-row', scheme: 'heavy', planned: 4, sets: R(60, 6, 6, 6, 6) }] })) }, arm = E.derive(pulls, T0 + 40 * DAY).parts.forearms;
  ok(arm.xp > 0 && arm.daysLeft == null, 'no warning for a muscle that is only accessory', arm);
  ok(E.windows(['w-pull'], freshData(E).workouts).forearms === null && all.every((e) => e.main.length || !e.minor.length), 'accessory work is never a planned muscle');
  const b = day('overhead-press', 'bars'); ok(!b.shoulders && b.frontdelt.planned === 4 && b.sidedelt.planned === 2 && !b.arms && b.triceps.planned === 2, 'bars: shoulders and arms in their own muscles', b);
  const c = day('seated-row', 'bars'); ok(!c.back && !c.teresmajor && c.lats.planned === 4 && c.lowertraps.planned === 4 && c.biceps.planned === 2 && c.brachioradialis.planned === 2 && !c.forearms && !c.triceps, 'bars: arms on a row', c);
  ok(!day('barbell-row', 'bars').rotatorcuff && day('cable-external-rotation', 'bars').rotatorcuff.planned === 4, 'bars: the rotator cuff only when it is the target');
  const l = day('squat', 'bars'); ok(!l.legs && l.quads.planned === 4 && l.glutes.planned === 4 && l.adductors.planned === 2 && !l.hamstrings && !l.core && !l.calves, 'bars: legs in their own muscles', l);
  const pulls_ = all.filter((e) => !/cardio|mobility/.test(e.category) && /(^|-)(row|pulldown|pull-up|chin-up)$/.test(e.id)), flex = pulls_.filter((e) => e.parts.biceps);
  ok(flex.length === 54, 'pulling exercises', flex.length); ok(flex.every((e) => e.parts.brachioradialis >= 0.5), 'every pull bends the elbow with the brachioradialis too', flex.filter((e) => !(e.parts.brachioradialis >= 0.5)).map((e) => e.id));
  ok(pulls_.every((e) => !e.parts.rotatorcuff || e.parts.rotatorcuff === 0.25) && E.getEx('face-pull').parts.rotatorcuff === 0.5, 'the rotator cuff only steadies a row');
  const old = createEngine({}, [{ id: 'mine', name: 'Mine', type: 'weight', equipment: 'Other', main: ['chest'], helps: [], category: 'accessory', custom: true }]); ok(old.getEx('mine').parts.chest === 1 && old.getEx('mine').minor.length === 0, 'own exercises from before');
}
const tp = E.tally([{ ex: 'bicep-curl', planned: 3, sets: [{ done: true }, { done: false }] }], 'parts'); ok(tp.biceps.done === 1 && tp.biceps.planned === 3, 'muscles of the day', tp);

// research rules for the levels of the muscles (RESEARCH.md)
let nth = 0;
const lift = (day, n, w = 60, r = 10, ex = 'bicep-curl', more = {}) => ({ id: 'g' + nth++, start: T0 + day * DAY, end: T0 + day * DAY, items: [{ ex, scheme: 'highrep', planned: n, sets: Array.from({ length: n }, () => ({ w, r })) }], ...more });
const grown = (list, p = 'biceps', at = 0) => E.derive({ ...freshData(E), sessions: list }, T0 + (at || 400) * DAY).parts[p].xp;
const weeksOf = (n, days) => Array.from({ length: 20 }, (_, w) => days.map((x) => lift(w * 7 + x, n))).flat();
const at5 = grown(weeksOf(5, [0])), at10 = grown(weeksOf(5, [0, 3])), at20 = grown(weeksOf(5, [0, 2, 4, 5]));
ok(at5 < at10 && at10 < at20 && at10 / at5 < 1.6 && at20 / at10 < 1.6, 'more weekly sets: more XP, but each set gives less', [at5, at10, at20]);
ok(Math.abs(grown(weeksOf(10, [0])) / at10 - 1) < 0.03, 'same sets in 1 or 2 days: same result', [grown(weeksOf(10, [0])), at10]);
near(grown([lift(0, 1)]), 15, 'one set alone: the biggest bonus');
ok(grown([lift(0, 3), lift(3, 3, 30)]) < grown([lift(0, 3), lift(3, 3)]), 'easy sets give less');
near(grown([lift(0, 3), lift(3, 3, 60, 8)]), grown([lift(0, 3), lift(3, 3)]), 'two reps before failure give everything');
const heavy = { ...lift(0, 3, 60, 6, 'bench-press') }; heavy.items[0].scheme = 'heavy';
near(grown([heavy], 'chest'), grown([lift(0, 3, 40, 12, 'bench-press')], 'chest'), 'heavy and high-rep sets build the same muscle');
const heavyS = E.derive({ ...freshData(E), sessions: [heavy] }, T0).traits.strength.xp, lightS = E.derive({ ...freshData(E), sessions: [lift(0, 3, 40, 12, 'bench-press')] }, T0).traits.strength.xp;
ok(heavyS > lightS, 'heavy sets build more strength', [heavyS, lightS]);
ok(all.filter((e) => /(^|-)squat$/.test(e.id) && !/jump|sissy/.test(e.id)).every((e) => e.parts.adductors >= 0.5), 'squats train the adductors');
// value of a rep, with a one-rep max of 100 kg: the table validated by the user on 2026-12-19
const bpress = E.getEx('barbell-row'), sets100 = (n, r, w) => { const x = E.worth({ ...bpress, xp: 1 }, Array(n).fill({ w, r }), 100, 80); return [x.muscle, x.force].map((v) => Math.round(v)).join('/'); };
for (const [n, r, w, want] of [[3, 10, 75, '30/18'], [4, 5, 85, '33/27'], [7, 3, 91, '35/45'], [3, 20, 60, '30/10'], [3, 10, 60, '17/10'], [2, 5, 50, '4/4']]) ok(sets100(n, r, w) === want, `${n} x ${r} at ${w} kg`, [sets100(n, r, w), want]);
ok(E.quality(E.getEx('push-up'), { r: 18 }, 20).muscle === 1 && E.quality(E.getEx('push-up'), { r: 9 }, 20).muscle === 0.5 && E.quality(E.getEx('plank'), { s: 48 }, 60).muscle === 1 && E.quality(E.getEx('plank'), { s: 24 }, 60).muscle === 0.5, 'body weight and holds use your record');
ok([...E.exercises.values()].every((e) => [{ w: 20, r: 5, s: 30 }, { r: 5, s: 30 }, { w: 0, r: 1, s: 1 }].every((x) => [0, 1, 50].every((ref) => { const q = E.quality(e, x, ref, null); return q.muscle >= 0 && q.muscle <= 1 && q.force >= 0 && q.force <= 1; }))), 'value of a set stays between 0 and 1');
// next sets from the set just done
const kgs = { unit: 'kg', bodyweight: 80 }, lbs = { unit: 'lb', bodyweight: 80 }, nextSets = (w, r, aim, max, s = kgs, ex = 'bench-press', sch = 'heavy') => { const x = E.follow(ex, sch, { w, r }, aim, max, s); return x && `${Math.round(x.w / E.unitKg(s.unit) * 100) / 100}x${x.r}`; };
ok(nextSets(80, 5, 5, 96) === '80x5' && nextSets(80, 4, 6, 96) === '80x4' && nextSets(80, 6, 5, 96) === '80x5', 'in the range: same weight, reps never above the set just done', [nextSets(80, 5, 5, 96), nextSets(80, 4, 6, 96), nextSets(80, 6, 5, 96)]);
ok(nextSets(60, 10, 4, 0) === '65x5', 'first time, too light: heavier', nextSets(60, 10, 4, 0)); ok(nextSets(80, 2, 5, 96) === '70x5', 'too heavy: lighter', nextSets(80, 2, 5, 96));
ok(nextSets(40, 10, 5, 96) === '80x5', 'far too light: the known max decides', nextSets(40, 10, 5, 96)); ok(nextSets(20, 1, 4, 0) === '17.5x4' || nextSets(20, 1, 4, 0) === '20x4', 'never under the empty bar', nextSets(20, 1, 4, 0));
ok(nextSets(135 * LB, 10, 4, 0, lbs) === '150x4' || nextSets(135 * LB, 10, 4, 0, lbs) === '145x5' || nextSets(135 * LB, 10, 4, 0, lbs) === '150x5', 'round weights in lb', nextSets(135 * LB, 10, 4, 0, lbs));
const afterSets = (sets) => { const st = E.derive({ ...freshData(E), sessions: [{ id: 'mix', start: T0, end: T0, items: [{ ex: 'bench-press', scheme: 'heavy', planned: 4, sets: sets.map(([w, r]) => ({ w, r })) }] }] }, T0 + DAY); const g = E.suggest('bench-press', { ex: 'bench-press', scheme: 'heavy' }, st, kgs, T0 + 3 * DAY); return `${g.weight}x${g.fill.join(',')}`; };
ok(afterSets([[60, 10], [65, 5], [80, 2], [70, 5]]) === '67.5x6,6,6,6' || afterSets([[60, 10], [65, 5], [80, 2], [70, 5]]) === '67.5x5,5,5,5', 'mixed weights: next session from the one-rep max', afterSets([[60, 10], [65, 5], [80, 2], [70, 5]]));
ok(afterSets([[80, 5], [80, 5], [80, 4], [80, 4]]) === '80x5,5,4,4' && afterSets([[80, 6], [80, 6], [80, 6], [80, 6]]).startsWith('82.5'), 'same weight: the usual progression', afterSets([[80, 5], [80, 5], [80, 4], [80, 4]]));
ok(nextSets(undefined, 10, 8, 20, kgs, 'push-up', 'bodyweight') === null, 'no weight: nothing to change');
for (const e of all.filter((x) => x.type === 'weight')) for (const sch of ['heavy', 'highrep']) for (const s of [kgs, lbs]) for (const r of [1, 3, 8, 20, 40]) { const x = E.follow(e.id, sch, { w: 30, r }, 5, 40, s), T_ = E.T.schemes[sch]; ok(x.w >= 0 && x.r >= 1 && x.r <= T_.max && (r <= T_.max || x.w >= 30) && (r >= T_.min || x.w <= 30), 'next set ' + e.id, [sch, s.unit, r, x]); }
// back after a long break: up to the old level twice as fast, not above
const base12 = Array.from({ length: 12 }, (_, w) => lift(w * 7, 6, 60, 10, 'bicep-curl', { windows: { biceps: 14 } })), top = grown(base12, 'biceps', 78);
const low = E.derive({ ...freshData(E), sessions: base12 }, T0 + 170 * DAY).parts.biceps.xp, again = [...base12, lift(170, 6, 60, 10, 'bicep-curl', { windows: { biceps: 14 } })];
ok(low < top * 0.5 && Math.abs((grown(again, 'biceps', 170) - low) / grown([lift(0, 6)]) - 2) < 0.01, 'lost XP returns twice as fast', [top, low]);
near(createEngine({ growth: { regain: 1 } }).derive({ ...freshData(E), sessions: again }, T0 + 170 * DAY).parts.biceps.xp - low, grown([lift(0, 6)]), 'the bonus can be turned off');
const jog = (m) => E.derive({ ...freshData(E), sessions: Array.from({ length: 20 }, (_, w) => [0, 2, 4].map((x) => ({ id: `j${w}${x}`, start: T0, end: T0 + (w * 7 + x) * DAY, items: [{ ex: 'running', scheme: 'steady', planned: 1, sets: [{ s: m * 60 / 3 }] }] }))).flat() }, T0 + 138 * DAY).parts.cardio;
ok(jog(75).xp < jog(150).xp && jog(150).xp / jog(75).xp < 1.7, 'cardio: more minutes, smaller steps', [jog(75), jog(150)]);

// step 3: the higher the best XP, the faster the return
const big = createEngine({ growth: { regainPer: top / 4 } }); ok(Math.abs((big.derive({ ...freshData(E), sessions: again }, T0 + 170 * DAY).parts.biceps.xp - low) / grown([lift(0, 6)]) - 4) < 0.01, 'a high level comes back faster');
// step 4: stretches, cardio, sets that are too light
const one_ = (ex, sets, more = {}) => ({ id: 'o' + nth++, start: T0, end: T0, items: [{ ex, scheme: E.getEx(ex).scheme, planned: sets.length, sets, ...more }] }), solo = (...l) => E.derive({ ...freshData(E), sessions: l }, T0);
const st1 = solo(one_('hamstring-stretch', [{ s: 30 }, { s: 30 }]));
ok(Object.values(st1.parts).every((m) => m.xp === 0 && m.last === null) && st1.traits.mobility.xp > 0 && st1.player.xp > 0, 'stretches: only Flexibility and the player', st1.player.xp);
const run30 = solo(one_('running', [{ s: 1800 }])), easy30 = solo(one_('running', [{ s: 1800 }], { hard: false })), walk60 = solo(one_('walking', [{ s: 3600 }]));
near(run30.parts.cardio.xp, walk60.parts.cardio.xp, '30 hard minutes = 60 easy ones for the cardio level'); ok(run30.parts.cardio.xp > easy30.parts.cardio.xp && run30.player.xp === easy30.player.xp, 'the Easy button counts them once');
near(run30.results[run30.sessions[0].id].gains.legs, 1.5, 'cardio gives little to the muscles');
near(E.quality(E.getEx('push-up'), { r: 70 }, 70).muscle, 0.5, '70 possible reps: half the value'); near(E.quality(E.getEx('plank'), { s: 240 }, 240).muscle, 0.5, 'a 4-minute plank: half the value');
// step 5: player, skills, colors of the big lifts
const gone = E.derive({ ...freshData(E), sessions: base12 }, T0 + 400 * DAY); ok(gone.parts.biceps.level < gone.parts.biceps.peak && gone.player.xp === E.derive({ ...freshData(E), sessions: base12 }, base12.at(-1).end).player.xp, 'the player level never drops');
const dose = (n) => E.derive({ ...freshData(E), sessions: Array.from({ length: 52 }, (_, w) => ({ id: 'q' + w, start: T0, end: T0 + w * 7 * DAY, items: [{ ex: 'hamstring-stretch', scheme: 'stretch', planned: n, sets: Array(n).fill({ s: 30 }) }] })) }, T0 + 365 * DAY).traits.mobility;
ok(dose(10).level === 15 && dose(20).level < 20 && dose(5).level > 9, 'a normal week of a skill: level 15 after a year', [dose(5).level, dose(10).level, dose(20).level]);
const tier_ = (w, r, sex = 'm') => E.strengthTier('squat', solo({ ...one_('squat', [{ w, r }]), bw: 80 }), { bodyweight: 80 }, sex);
ok(tier_(226.4, 1).tier === 5 && tier_(226, 1).tier === 4 && tier_(80, 1).tier === 1 && tier_(60, 1).tier === 0 && tier_(181, 1, 'f').tier === 5 && E.strengthTier('bicep-curl', solo(), { bodyweight: 80 }) === null, 'colors of the squat', [tier_(226.4, 1), tier_(80, 1)]);
// step 6: the weight goes up only when the next one is possible
const raise = sug([S(0, [['lateral-raise', 'highrep', R(8, 15, 15, 15)]])], 'lateral-raise', 'highrep', 3); ok(raise.weight === 8 && raise.aim.join() === '16,16,16', '8 to 10 kg is too big a jump: more reps', [raise.weight, raise.aim]);
ok(sug([S(0, [['lateral-raise', 'highrep', R(8, 20, 20, 20)]])], 'lateral-raise', 'highrep', 3).weight === 10, 'at 20 reps the weight goes up');
const pu = sug([S(0, [['push-up', 'bodyweight', R(null, 15, 15, 15)]])], 'push-up', 'bodyweight', 3); ok(pu.aim.join() === '16,16,16' && E.nextVersion('push-up', D([])) === 'diamond-push-up' && pu.ready === 15, 'push-ups: one more rep, or the harder version', pu.aim);
ok(E.nextVersion('negative-pull-up', { profile: { gear: ['bars'] } }) === 'pull-up' && E.nextVersion('pistol-squat', D([])) === null, 'harder version with the equipment');
// the skill tree: the next step when every set reaches its goal
{
  const park = { profile: { gear: ['bars'] } }, none = { profile: { gear: [] } }, gym = D([]), next = (id, d = gym) => E.nextVersion(id, d);
  for (const [id, d, to] of [['wall-push-up', none, 'knee-push-up'], ['diamond-push-up', none, 'decline-push-up'], ['decline-push-up', none, 'archer-push-up'], ['bodyweight-squat', none, 'bodyweight-split-squat'], ['forward-lunge', none, 'chair-step-up'], ['chair-step-up', none, 'couch-bulgarian-split-squat'], ['couch-bulgarian-split-squat', none, 'step-down'], ['step-down', none, 'single-leg-box-squat'], ['single-leg-box-squat', none, 'assisted-pistol-squat'], ['bench-dip', park, 'negative-dip'], ['negative-dip', park, 'dip'],
    ['negative-dip', gym, 'assisted-dip'], ['bench-dip', none, null], ['negative-pull-up', gym, 'assisted-pull-up'], ['dead-hang', park, 'scapular-pull-up'], ['doorway-row', none, 'table-row'], ['table-row', none, null], ['table-row', park, 'close-grip-inverted-row'], ['inverted-row', park, 'feet-elevated-inverted-row'], ['front-lever-tuck', park, 'front-lever-advanced-tuck'], ['front-lever', park, null], ['negative-dip', { profile: { gear: ['bars', 'band'] } }, 'banded-assisted-dip'], ['wall-walk', none, 'wall-handstand'], ['calf-raise', none, 'single-leg-calf-raise'], ['plank', none, 'hollow-body-hold'],
    ['hollow-rock', none, 'dragon-flag-tuck'], ['lying-hamstring-walkout', none, 'towel-hamstring-curl'], ['lying-hamstring-walkout', gym, 'towel-hamstring-curl'], ['towel-hamstring-curl', none, 'single-leg-towel-hamstring-curl'], ['single-leg-towel-hamstring-curl', none, null], ['single-leg-towel-hamstring-curl', gym, 'partial-nordic-curl'], ['banded-nordic-curl', gym, 'nordic-hamstring-curl'], ['wide-push-up', none, 'diamond-push-up'], ['weighted-dip', gym, null], ['bench-press', gym, null]]) ok(next(id, d) === to, `next step of ${id}`, next(id, d));
  const ready = (ex, scheme, sets) => sug([S(0, [[ex, scheme, sets]])], ex, scheme, 3, { ...KG, bodyweight: 75 }).ready;
  ok(ready('pull-up', 'bodyweight', R(null, 10, 10, 10)) === 10 && !ready('pull-up', 'bodyweight', R(null, 12, 10, 9)) && !ready('pull-up', 'bodyweight', R(null, 12, 12)), 'ready: the goal on every planned set');
  ok(ready('plank', 'hold', [{ s: 60 }, { s: 60 }, { s: 62 }]) === 60 && !ready('plank', 'hold', [{ s: 60 }, { s: 60 }, { s: 50 }]), 'ready: seconds for a hold');
  ok(!ready('assisted-pull-up', 'bodyweight', R(30, 12, 12, 12)) && ready('assisted-pull-up', 'bodyweight', R(5, 12, 12, 12)) === 12, 'ready: only once the machine hardly helps');
  ok(!ready('weighted-dip', 'low', R(10, 8, 8, 8)) && !ready('bench-press', 'heavy', R(60, 15, 15, 15, 15)), 'with a weight, the weight goes up instead');
  ok(E.getEx('negative-dip').scheme === 'slow' && ready('negative-dip', 'slow', R(null, 5, 5, 5)) === 5, 'negatives: 3 to 5 slow reps, then the next step');
  ok(E.getEx('front-lever').scheme === 'shorthold' && ready('front-lever', 'shorthold', Array(4).fill({ s: 10 })) === 10 && E.getEx('muscle-up').scheme === 'fewreps', 'hard skills: a few seconds or a few reps');
  near(E.quality(E.getEx('front-lever'), { s: 8 }, 10).muscle, 1, 'a front lever of 8 seconds out of 10 is a full set'); ok(E.quality(E.getEx('plank'), { s: 8 }, 10).muscle < 0.5, 'a plank of 8 seconds is not');
  ok(['front-lever', 'muscle-up', 'hefesto', 'korean-dip', 'close-grip-inverted-row'].every((id) => !canDo(E.getEx(id), []) && canDo(E.getEx(id), ['bars'])) && !canDo(E.getEx('banded-assisted-pull-up'), ['bars']) && canDo(E.getEx('banded-assisted-pull-up'), ['bars', 'band']) && ['backpack-curl', 'table-row', 'couch-hip-thrust', 'planche'].every((id) => canDo(E.getEx(id), [])) && !canDo(E.getEx('partial-nordic-curl'), ['bars', 'band', 'dumbbells']), 'equipment of the new moves');
  for (const B of Object.values(TREE)) for (const [id] of B.steps) ok(E.getEx(id), 'every step of the tree is in the app: ' + id);
  for (const B of Object.values(TREE)) ok((!B.then || TREE[B.then]) && B.steps.every(([, goal]) => goal > 0), 'branch of the tree ' + B.name);
}
// the boss of a harder version: a real weight the first time, then one rep more than last time
{
  const KB = { ...KG, bodyweight: 75 }, goal = (ex, from, sessions, st = KB) => { const d = D(sessions, { settings: st }); return E.bossGoal({ ex, type: 'harder', from }, d, E.derive(d, T0 + 20 * DAY), T0 + 20 * DAY); };
  const sixteen = (ex) => S(0, [[ex, 'bodyweight', R(null, 16, 15, 14)]]), est = (w, r) => (75 + w) * (1 + r / 30);
  for (const [to, from] of [['weighted-pull-up', 'pull-up'], ['weighted-chin-up', 'chin-up'], ['weighted-dip', 'dip']]) {
    const g = goal(to, from, [sixteen(from)]);
    ok(g.w === 17.5 && g.r === 3 && est(g.w, g.r) <= est(0, 16) * 0.9, 'first weighted boss ' + to, g);
    ok(E.nextVersion(from, { profile: { gear: ['bars'] } }) === to, 'next version of ' + from);
    const again = goal(to, from, [sixteen(from), S(7, [[to, 'heavy', R(17.5, 3)]])]); ok(again.w === 17.5 && again.r === 4, 'one more rep after a win ' + to, again);
    const lost = goal(to, from, [sixteen(from), S(7, [[to, 'heavy', R(17.5, 1)]])]); ok(lost.r === 2, 'easier after a loss ' + to, lost);
  }
  ok(goal('weighted-pull-up', 'pull-up', [sixteen('pull-up')], KG).w === 2.5, 'weighted boss without a body weight: the smallest one');
  const lb = goal('weighted-dip', 'dip', [sixteen('dip')], { unit: 'lb', bodyweight: 75 }).w / LB; near(lb, 40, 'weighted boss in pounds'); // 19.1 kg = 42 lb
  ok(goal('decline-push-up', 'push-up', [sixteen('push-up')]).r === 3 && goal('decline-push-up', 'push-up', [sixteen('push-up')]).w === undefined, 'harder version without weight');
  const it = E.addBoss([], { ex: 'weighted-dip', w: 17.5, r: 3, type: 'harder' }, {}, KB), [w1, w2, b] = it.sets;
  ok(it.sets.length === 3 && w1.warm && w1.w === 0 && w2.warm && w2.w === 10 && w2.r === 3 && b.boss && b.w === 17.5, 'warm-up before a weighted dip boss', it.sets);
}
// programs
const prog = (kind, n, sets, extra = {}) => ({ programs: [{ id: 'P', kind, ex: 'bench-press', max: 90, unit: 'kg', start: T0, ...extra }], list: Array.from({ length: n }, (_, i) => { const x = S(i * (kind === 'five31' ? 7 : 2), [['bench-press', kind, sets(i)]]); x.items[0].program = 'P'; return x; }) });
const day_ = (p, at) => E.suggest('bench-press', { scheme: 'heavy' }, E.derive(D(p.list, { programs: p.programs }), T0 + at * DAY), KG, T0 + at * DAY);
const jr = [0, 1, 4, 11].map((n) => { const x = day_(prog('smolovjr', n, () => R(60, 6, 6)), n * 2 + 1); return `${x.sets}x${x.fill[0]}@${x.weight}`; });
ok(jr.join() === '6x6@62.5,7x5@67.5,6x6@65,10x3@82.5', 'Smolov Jr', jr); ok(day_(prog('smolovjr', 12, () => R(60, 6, 6)), 30).kind !== 'program', 'Smolov Jr ends after 12 workouts');
const five = (n, sets = () => R(60, 5, 5, 5)) => day_(prog('five31', n, sets), n * 7 + 1);
ok(five(0).weights.join() === '57.5,67.5,77.5' && five(2).weights.join() === '67.5,77.5,85' && five(2).fill.join() === '5,3,1' && five(3).weights.join() === '60,70,77.5', '5/3/1, then heavier after a cycle', [five(0).weights, five(2).weights, five(3).weights]);
ok(five(3, (i) => R(60, 5, i === 1 ? 2 : 5, 5)).weights.join() !== five(3).weights.join() && day_(prog('five31', 1, () => R(60, 5, 5, 5)), 2).kind !== 'program', '5/3/1: a missed set starts again from the one-rep max, once a week');
// the week: quests and boss, for every plan
for (const s of STARTER_SPLITS) for (const gear of [['gym'], ['dumbbells'], []]) {
  const x = freshData(E); x.plan = [s.id]; x.profile.gear = gear; x.settings.bodyweight = 80; fakeHistory(E, x, 70, T0);
  const weeksAll = Object.values(x.calendar), st = E.derive(x, T0), what = s.id + ' ' + gear, fought = Object.values(st.results).filter((r) => r.boss), mine = new Set(x.workouts.filter((w) => s.workouts.some((_, i) => splits.find((r) => r.id === s.id).workouts[i] === w.id)).flatMap((w) => w.items.map((i) => i.ex)));
  ok(weeksAll.length === 11 && weeksAll.every((w) => w.quests.length === 5 && new Set(w.quests.map((q) => q.id)).size === 5 && w.quests.every((q) => q.target > 0 && !/undefined|NaN|\{/.test(q.text))), 'five quests a week ' + what, weeksAll.at(-1).quests);
  ok(weeksAll.filter((w) => w.boss).length >= 8 && fought.length >= 7, 'a boss almost every week ' + what, [weeksAll.map((w) => w.boss?.type), fought.length]);
  ok(weeksAll.every((w) => !w.boss || mine.has(w.boss.from || w.boss.ex)), 'a boss of this plan ' + what, weeksAll.map((w) => w.boss?.ex));
  ok(weeksAll.every((w) => w.quests.every((q) => !q.ex || canDo(E.getEx(q.ex), gear))), 'quests fit the equipment ' + what);
  ok(!E.prepareWeek(x, st, T0), 'the week is written once ' + what);
  const offers = x.sessions.filter((y) => y.perk); ok(offers.length > 5 && st.runs.every((r) => r.cards.length < r.length), 'cards ' + what, offers.length);
}
{ const x = freshData(E); x.plan = ['r-ppl', 'r-run']; x.settings.bodyweight = 80; fakeHistory(E, x, 28, T0); const st = E.derive(x, T0); let t = T0, seen = new Set(), n = 0;
  for (let i = 0; i < 120; i++) { t = T0 + i * DAY; E.prepareWeek(x, E.derive(x, t), t); for (const p of E.planned(x, t)) { x.sessions.push({ ...fakeSession(E, x, p, t), id: `c${i}` }); const s2 = E.derive(x, t), o = E.cards(x, s2, t), next = o && E.nextUp(x, t), boss = next && E.bossFor(x, s2, next.workout.id, next.due, t);
    if (o) { n++; o.forEach((c) => seen.add(c.id)); ok(o.length === 3 && new Set(o.map((c) => c.id)).size === 3 && ['safe', 'work'].every((k) => o.some((c) => c.kind === k)) && o.every((c) => !c.text.includes('{') && (boss ? c.boss !== false : c.boss !== true)), 'three cards that fit', [!!boss, o.map((c) => c.id)]); x.sessions.at(-1).perk = { id: o[i % 3].id, ex: o[i % 3].ex }; } } }
  ok(n > 25 && ['surge', 'full', 'beat', 'net', 'bet'].every((id) => seen.has(id)), 'every kind of card comes up', [...seen]);
  const was = x.calendar[weekKey(t)], goal = was.quests.find((q) => q.id === 'plan').target; x.plan = ['r-ppl']; ok(E.prepareWeek(x, E.derive(x, t), t) && x.calendar[weekKey(t)].quests.find((q) => q.id === 'plan').target < goal, 'a new plan changes the quest of the plan'); }
for (const [id, who] of Object.entries({ 'bench-press': 'bench', squat: 'squat', deadlift: 'deadlift', 'romanian-deadlift': 'deadlift', 'pull-up': 'pull', 'dead-hang': 'pull', 'hanging-leg-raise': 'plateau', 'lat-pulldown': 'pull', dip: 'dip', 'side-plank-hip-dip': 'plateau', 'push-up': 'crab', 'pike-push-up': 'press', 'overhead-press': 'press', 'seated-dumbbell-press': 'press', 'push-press': 'press', 'incline-dumbbell-press': 'bench', 'barbell-row': 'row', rowing: 'row', 'bicep-curl': 'arms', 'skull-crusher': 'arms', 'wrist-curl': 'arms', 'close-grip-bench-press': 'arms', 'chin-up': 'pull', 'lateral-raise': 'arms', 'farmer-carry': 'arms', shrug: 'arms', 'face-pull': 'arms', superman: 'arms', 'hip-thrust': 'legs', 'leg-curl': 'legs', 'leg-extension': 'legs', 'standing-calf-raise': 'legs', 'step-up': 'legs', burpee: 'legs', 'leg-press': 'squat', running: 'cardio', plank: 'plateau', 'hamstring-stretch': 'stretch', 'childs-pose': 'stretch', 'cat-cow-stretch': 'stretch', 'leg-swings-stretch': 'stretch', 'arm-circles': 'stretch' })) ok(E.bossOf(id, 'reps').id === who, 'boss of ' + id, E.bossOf(id, 'reps').id);
{ // three bosses share the arms: one is drawn each week and stays until Sunday
  const x = freshData(E), W = x.workouts[0]; W.items = [{ ex: 'bicep-curl', scheme: 'highrep', sets: 3 }]; x.routines = [{ ...x.routines[0], workouts: [W.id], id: 'r-x' }]; x.plan = ['r-x']; const seen = [], order = [];
  for (let w = 0; w < 90; w++) { const t = T0 + w * 7 * DAY; x.calendar = {}; x.sessions = [{ id: 's', start: t - 3 * DAY - 36e5, end: t - 3 * DAY, bw: 80, items: [{ ex: 'bicep-curl', scheme: 'highrep', planned: 3, sets: [1, 2, 3].map(() => ({ w: 12, r: 12 })) }] }]; const st = E.derive(x, t), b = E.chooseBoss(x, st, t); if (!b) continue; const g = E.bossGoal(b, x, st, t), again = E.chooseBoss(x, E.derive(x, t + 36e5), t + 36e5); if (b.type === 'comeback') continue; order.push(g.id); seen.push(g.id === b.who && g.name === { arms: 'Quagmire', bravo: 'Johnny Bravo', strongbob: 'StrongBob' }[b.who] && (!again || weekKey(t) !== weekKey(t + 36e5) || again.who === b.who)); }
  const n = ['arms', 'bravo', 'strongbob'].map((who) => order.filter((i) => i === who).length); out('arm bosses drawn:', order.length, 'weeks, Quagmire, Johnny Bravo, StrongBob:', n.join(', ')); ok(seen.length > 30 && seen.every(Boolean) && n.every((k) => k > seen.length * 0.2 && k < seen.length * 0.47), 'the three arm bosses come, at random', [order.length, n]);
  ok(E.bossesOf('bicep-curl', 'reps').map((b) => b.id).join() === 'arms,bravo,strongbob' && E.bossesOf('bicep-curl', 'comeback').length === 1 && E.bossesOf('lateral-raise', 'reps').length === 3 && E.bossesOf('squat', 'reps').length === 1 && E.bossesOf('hip-thrust', 'reps').map((b) => b.id).join() === 'legs,mewtwo' && E.bossOf('leg-curl', 'reps', 'mewtwo').id === 'mewtwo' && E.bossOf('squat', 'reps', 'bravo').id === 'squat' && E.bossOf('bicep-curl', 'reps', 'bravo').id === 'bravo', 'three bosses for the rest of the upper body, two for the rest of the legs'); }
{ // Chun-Legs and Mewtwo-Plate share the legs
  const x = freshData(E), W = x.workouts[0], seen = { 'Chun-Legs': 0, 'Mewtwo-Plate': 0 }; W.items = [{ ex: 'hip-thrust', scheme: 'highrep', sets: 3 }]; x.routines = [{ ...x.routines[0], workouts: [W.id], id: 'r-x' }]; x.plan = ['r-x'];
  for (let w = 0; w < 200; w++) { const t = T0 + w * 7 * DAY; x.calendar = {}; x.sessions = [{ id: 's', start: t - 3 * DAY - 36e5, end: t - 3 * DAY, bw: 80, items: [{ ex: 'hip-thrust', scheme: 'highrep', planned: 3, sets: [1, 2, 3].map(() => ({ w: 60, r: 12 })) }] }]; const st = E.derive(x, t), b = E.chooseBoss(x, st, t); if (b && b.type !== 'comeback') seen[E.bossGoal(b, x, st, t).name]++; }
  const n = Object.values(seen); out('leg bosses drawn:', JSON.stringify(seen)); ok(n.length === 2 && n[0] + n[1] > 100 && Math.min(...n) > (n[0] + n[1]) * 0.35, 'the two leg bosses come, at random', seen); }
{ // stretches bring a boss when the plan is only stretching, and not next to real lifts
  const met = (ids) => { const x = freshData(E), W = x.workouts[0]; W.items = ids.map((ex) => ({ ex, scheme: ex.includes('stretch') ? 'stretch' : 'highrep', sets: 3 })); x.routines = [{ ...x.routines[0], workouts: [W.id], days: [W.id, null, null, W.id, null, null, null], id: 'r-x' }]; x.plan = ['r-x']; const seen = {};
    for (let w = 0; w < 60; w++) { const t = T0 + w * 7 * DAY; x.calendar = {}; x.sessions = [{ id: 's', start: t - 3 * DAY - 36e5, end: t - 3 * DAY, bw: 80, items: ids.map((ex) => ({ ex, planned: 3, sets: [1, 2, 3].map(() => (ex.includes('stretch') ? { s: 30 } : { w: 12, r: 12 })) })) }]; const st = E.derive(x, t), b = E.chooseBoss(x, st, t); if (b) { const g = E.bossGoal(b, x, st, t); seen[g.name] = (seen[g.name] || 0) + 1; } } return seen; };
  const only = met(['hamstring-stretch', 'wall-calf-stretch']), mixed = met(['bicep-curl', 'hamstring-stretch']); out('boss of a stretching plan:', JSON.stringify(only), 'with curls:', JSON.stringify(mixed));
  ok(only['Stretch the Dog'] > 20 && Object.keys(only).length === 1 && !mixed['Stretch the Dog'], 'Stretch the Dog guards a plan of stretches', [only, mixed]); }
ok(all.every((e) => E.bossOf(e.id, 'reps')) && E.bossOf('squat', 'comeback').id === 'couch', 'every exercise has a boss');

// invented training of the Dev tab
const demo = freshData(E); fakeHistory(E, demo, 56, T0);
d = E.derive(demo, T0);
ok(demo.sessions.length === 40 && d.player.level > 5 && d.runs.filter((r) => r.end === 'done').length >= 6, 'demo history', [demo.sessions.length, d.player.level, d.runs.length]);
ok(demo.sessions.every((s) => s.due && s.end < T0 && s.items.every((i) => i.sets.length === i.planned && i.sets.every((x) => x.r > 0 || x.s > 0))), 'demo sessions are complete');
const np = E.nextUp(demo, T0);
ok(fakeSession(E, demo, np, T0, 'short').items.at(-1).sets.length < fakeSession(E, demo, np, T0).items.at(-1).sets.length, 'short session misses a set');

// tuning changes history; weeks across clock change
near(createEngine({ xp: { perSet: 20 } }).derive(D(one), T0).muscles.chest.xp, 121.6, 'tuning recalculates');
ok(createEngine({ exercises: { 'bench-press': { category: 'isolation' } } }).getEx('bench-press').scheme === 'highrep', 'hidden category override');
ok(weekKey(new Date(2026, 10, 1, 12).getTime()) === '2026-10-26', 'week key', weekKey(new Date(2026, 10, 1, 12).getTime()));
near(activeDays(0, 10 * DAY, [{ from: 2 * DAY, to: null }]), 2, 'open break');

// empty state and a long simulation
d = E.derive(D([]), T0); ok(d.player.level === 1 && d.condition === null && d.week.quests.length === 0, 'empty');
let sim = [], bench = 60;
for (let w = 0; w < 52; w++) ['w-push', 'w-pull', 'w-cardio', 'w-legs'].forEach((id, i) => {
  const W = workouts.find((x) => x.id === id);
  sim.push({ id: `x${w}-${i}`, start: T0, end: T0 + (w * 7 + i * 2) * DAY, slot: i, routineId: 'r-ppl', runLength: 4, windows: win, bw: 80,
    items: W.items.map((it) => { const e = E.getEx(it.ex), s = E.T.schemes[it.scheme]; return { ...it, planned: s.sets, sets: Array.from({ length: s.sets }, () => e.type === 'cardio' ? { s: 1500, km: 4 } : e.type === 'hold' ? { s: 40 } : { w: e.type === 'weight' ? 40 + w : undefined, r: s.min + (w % 3) }) }; }) });
});
// exercise families: data
{
  const inFam = new Set(FAMILIES.flatMap((f) => f.of.map(([x]) => x))), ids = new Set(FAMILIES.map((f) => f.id));
  for (const f of FAMILIES) for (const [x, r] of f.of) ok(E.getEx(x) && (r == null || +String(r).replace('~', '') > 0), 'family member ' + f.id + ' ' + x);
  ok(FAMILIES.every((f) => f.of[0][1] === 1 || f.of[0][1] === null), 'a family starts with its reference');
  ok(ids.size === FAMILIES.length, 'family ids are unique');
  for (const [a, b, k] of LINKS) ok(ids.has(a) && (ids.has(b) || E.getEx(b)) && k > 0, 'link ' + a + ' ' + b);
  const alone = ['push-press', 'crab-walk', 'hip-airplane'];
  for (const e of EXERCISES) if (e.category !== 'mobility' && !alone.includes(e.id)) ok(inFam.has(e.id), 'in a family ' + e.id);
  ok(E.family('bench-press').includes('machine-chest-press') && !E.family('bench-press').includes('incline-bench-press'), 'incline is not flat');
  ok(E.family('close-grip-bench-press').includes('dip') && E.family('close-grip-bench-press').includes('bench-dip'), 'close grip in two families');
  ok(E.family('push-press').length === 0, 'no family');
}
// exercise families: first weight from another exercise
{
  const BW = { unit: 'kg', bodyweight: 60 }, at = 9;
  const g = (sessions, ex, scheme, st = BW) => sug(sessions, ex, scheme, at, st);
  const bench = [S(1, [['bench-press', 'heavy', R(100, 1)]])];
  let x = g(bench, 'incline-bench-press', 'heavy');
  ok(x.weight === 57.5 && x.kind === 'estimate' && /Bench Press/.test(x.why), 'bench 100 -> incline 57.5 for 4-6 reps', x); // 100 x 0.8 x 0.9 / (1 + 7/30)
  ok(g(bench, 'incline-dumbbell-press', 'highrep').weight === 18, 'incline dumbbells per hand'); // 80 x 0.4 x 0.9 / (1 + 14.5/30)
  ok(g(bench, 'dumbbell-bench-press', 'heavy').weight === 32, 'same family, sure ratio: no margin'); // 100 x 0.4 / (1 + 7/30)
  ok(g(bench, 'close-grip-bench-press', 'heavy').weight === 65, 'link to one exercise');
  ok(g([S(1, [['incline-bench-press', 'heavy', R(80, 1)]])], 'bench-press', 'heavy').weight === 72.5, 'links work both ways');
  const pu = [S(1, [['pull-up', 'bodyweight', R(null, 10)]])];
  ok(g(pu, 'lat-pulldown', 'highrep').weight === 47.5, '10 pull-ups at 60 kg -> lat pulldown 47.5 for 10-15 reps', g(pu, 'lat-pulldown', 'highrep'));
  ok(g(pu, 'lat-pulldown', 'heavy').weight === 57.5, '... and 57.5 for 4-6 reps');
  ok(g(pu, 'lat-pulldown', 'highrep', KG).weight == null, 'pull-ups need the body weight');
  ok(g([S(1, [['assisted-pull-up', 'highrep', R(20, 10)]])], 'lat-pulldown', 'highrep').weight === 30, 'help is taken off'); // 40 x 4/3 x 0.9 / (1 + 14.5/30)
  // the exercise's own weight always comes first
  const both = [...bench, S(2, [['incline-bench-press', 'heavy', R(50, 5, 5, 5, 5)]])];
  ok(g(both, 'incline-bench-press', 'heavy').kind !== 'estimate' && g(both, 'incline-bench-press', 'heavy').weight >= 50, 'own history first');
  // same family before a linked family, even older
  const fam = [S(1, [['incline-dumbbell-press', 'heavy', R(30, 1)]]), S(2, [['bench-press', 'heavy', R(100, 1)]])];
  ok(/Incline Dumbbell Press/.test(g(fam, 'incline-bench-press', 'heavy').why), 'same family before a link');
  // the most recent one in the family
  const two = [S(1, [['smith-machine-bench-press', 'heavy', R(90, 1)]]), S(2, [['dumbbell-bench-press', 'heavy', R(30, 1)]])];
  ok(/Dumbbell Bench Press/.test(g(two, 'bench-press', 'heavy').why), 'most recent first');
  ok(g(bench, 'leg-curl', 'highrep').kind !== 'estimate', 'nothing to go by: no estimate');
  ok(g(bench, 'weighted-pull-up', 'heavy').kind !== 'estimate' || g(bench, 'weighted-pull-up', 'heavy').weight > 0, 'never a negative extra weight');
}
// ---- ready-made programs (programs.js): every line reads, weights from a share of the max, several weeks ----
{
  const P = PROGRAMS.find((x) => x.id === 'pw2');
  ok(P.weeks.length === 12 && P.weeks.every((w) => w.length === 7), 'pw2: 12 weeks of 7 days');
  for (const w of P.weeks) for (const d of w) if (d) for (const l of d.items) {
    let it = null; try { it = rxItem(l, P, E.T); } catch (err) { ok(false, 'pw2 line reads', l); continue; }
    ok(!!E.getEx(it.ex) && E.schemeOf(it, E.getEx(it.ex)).id === it.scheme, 'pw2 exercise fits its rule', l);
  }
  const R = (l) => rxItem(l, P, E.T);
  ok(R('leg-curl|Leg curl|1|3|10/15||10|2-3 min').rx.tech.kind === 'drop' && R('x|Neck|0|3|10/10||8|1-2 min').rx.tech.kind === 'pair', 'a/b: dropset or two parts');
  ok(R('cable-lateral-raise|Egyptian lateral raise|0|3|8-10(+4+4)||10|1-2 min').scheme === 'mid', '8-10 is the Mid-rep rule');
  ok(R('cable-fly|A1: Pec flye (Optional)|0|3|15-25||8|0min').rx.group === 'A1' && R('cable-fly|A1: Pec flye (Optional)|0|3|15-25||8|0min').rx.optional && R('cable-fly|Pec|0|3|15-25||8|0min').scheme === 'range', 'superset, optional, own range');
  const S = { unit: 'kg', maxes: { squat: 140, bench: 130, deadlift: 200, ohp: 80 } }, st = E.derive(freshData(E), T0);
  const sq = E.suggest('squat', R('squat|Back squat|4|1|2|SQ 82.5-87.5|7|3-4 min'), st, S);
  ok(sq.weight === 120 && sq.share.lo === 115 && sq.share.hi === 122.5 && sq.sets === 1 && sq.min === 2 && sq.warmups.length === 4, 'squat at 82.5-87.5% of 140: 115-122.5, 120 in the middle', sq);
  const lb = E.suggest('bench-press', R('bench-press|Bench|0|2|6|BP 75-80|7|1-2 min'), st, { unit: 'lb', maxes: { bench: 300 * LB } });
  near(lb.share.lo / LB, 225, 'bench 75% of 300 lb: 225 lb'); near(lb.share.hi / LB, 240, 'bench 80% of 300 lb: 240 lb');
  const ds = E.suggest('leg-curl', R('leg-curl|Leg curl|1|3|12-15 DS||7|1-2 min'), st, S);
  ok(ds.parts.length === 3 && !ds.parts[0].length && ds.parts[2][0].kind === 'drop', 'DS: a drop after the last set only');
  const d = freshData(E), s = addProgram(d, P, E, T0);
  ok(s.weeks.length === 12 && s.fixed && s.start === dayKey(T0) && d.workouts.filter((w) => s.workouts.includes(w.id)).length === 66, 'pw2 split: 12 weeks, 66 workouts');
  { // version 5 to 6: a started program gets the cable kickback, the user's own dumbbell kickbacks and the logged workouts stay
    const kick = (x) => x.workouts.flatMap((w) => w.items).filter((i) => /cable triceps kickback/i.test(i.rx?.name || '')), was = JSON.parse(JSON.stringify(d));
    was.v = 5; kick(was).forEach((i) => { i.ex = 'tricep-kickback'; }); was.workouts.push({ id: 'own', name: 'Own', items: [{ ex: 'tricep-kickback', scheme: 'mid', sets: 3 }] }); was.sessions.push({ id: 'k', start: T0, end: T0, items: [{ ex: 'tricep-kickback', sets: [{ w: 5, r: 20 }] }] });
    const up = migrate(was, E);
    ok(kick(d).length === 6 && kick(up).length === 6 && kick(up).every((i) => i.ex === 'cable-triceps-kickback' && i.rx.min === 20), 'pw2: the cable kickback is the cable exercise', kick(up).map((i) => i.ex));
    ok(up.v === DATA_VERSION && up.workouts.at(-1).items[0].ex === 'tricep-kickback' && up.sessions[0].items[0].ex === 'tricep-kickback', 'version 5 to 6: the rest is kept');
    const s6 = E.suggest('cable-triceps-kickback', kick(up)[0], E.derive({ ...freshData(E), sessions: was.sessions }, T0), { unit: 'kg' }); out('first cable kickback after dumbbell 5 kg x 20:', s6.weight, s6.why);
  }
  d.plan = [s.id];
  // The weeks follow the workouts done, not the calendar
  const W1 = s.weeks[0].filter(Boolean), at = (t, h = 18) => t + h * 36e5, name = (x, id) => x.workouts.find((w) => w.id === id).name, copy = () => { const x = JSON.parse(JSON.stringify(d)); return [x, x.routines.find((r) => r.id === s.id)]; };
  const M = weekStart(T0), D = (n) => shiftDay(M, n) + 10 * 36e5; // day n from the Monday of week 1, at 10:00
  const did = (id, t, more = {}) => ({ id: 's' + id + t, workoutId: id, routineId: s.id, due: dayKey(t), start: t, end: t + 36e5, items: [], ...more });
  const board = (x, now) => E.week(x, now).map((l) => l.map((p) => name(x, p.workout.id) + (p.session ? '*' : '')).join()), num = (x, q, now) => { E.syncWeeks(x, now); return E.weekNo(q) + 1; };
  d.plan = [s.id];
  {
    const [x, q] = copy();
    ok(num(x, q, D(0)) === 1 && board(x, D(0)).join('|') === 'W1 Full Body 1|W1 Full Body 2||W1 Full Body 3|W1 Full Body 4|W1 Full Body 5 (pump day)|', 'week 1: each workout on its day', board(x, D(0)));
    ok(num(x, q, D(21)) === 1 && E.nextUp(x, D(21)).workout.name === 'W1 Full Body 1', 'three weeks without training: still week 1');
    // the case of the bug: 3 workouts done, then Monday comes
    x.sessions = [did(W1[0], D(3)), did(W1[1], D(4)), did(W1[2], D(5))];
    for (const day of [6, 7, 9, 11, 20]) ok(num(x, q, D(day)) === 1 && E.nextUp(x, D(day)).workout.name === 'W1 Full Body 4', '3 workouts of week 1 done: the next one is the 4th, day ' + day, E.nextUp(x, D(day)).workout.name);
    ok(board(x, D(11)).slice(4).join('|') === 'W1 Full Body 4|W1 Full Body 5 (pump day)|', 'on Friday: the 4th today, the 5th on Saturday', board(x, D(11)));
    ok(board(x, D(7)).join('|') === 'W1 Full Body 4|W1 Full Body 5 (pump day)|W2 Legs 1|W2 Push 1|W2 Pull 1|W2 Legs 2|', 'the end of week 1, then week 2 right after', board(x, D(7)));
    ok(E.progress(x, q, D(11)).done === 3 && !E.missed(x, q, D(11)).some(Boolean), 'progress: 3 done');
    // without a link to the split (started from the Workouts tab before this version)
    x.sessions.forEach((z) => { delete z.routineId; delete z.due; }); ok(num(x, q, D(11)) === 1 && E.nextUp(x, D(11)).workout.name === 'W1 Full Body 4', 'old sessions without a split count too');
    x.sessions.push(did(W1[3], D(11)), did(W1[4], D(12)));
    ok(num(x, q, D(12)) === 1 && num(x, q, D(13)) === 1 && num(x, q, D(14)) === 2 && E.nextUp(x, D(13)).workout.name === 'W2 Legs 1' && E.nextUp(x, D(13)).inDays === 1, 'all done: week 1 until Sunday, week 2 on Monday');
    ok(board(x, D(14)).join('|') === 'W2 Legs 1|W2 Push 1|W2 Pull 1|W2 Legs 2|W2 Push 2|W2 Pull 2|', 'week 2 on its days', board(x, D(14)));
  }
  { // order, extra workouts, a week chosen by hand
    const [x, q] = copy(), W2 = q.weeks[1].filter(Boolean);
    x.sessions = [did(W1[0], D(0)), did(W1[0], D(1)), did(W1[3], D(3))]; ok(E.nextUp(x, D(4)).workout.id === W1[4] && E.spot(x, q, D(4)).queue.slice(0, 4).map((y) => y.id).join() === [W1[4], W1[1], W1[2], W2[0]].join(), 'after a workout done early: the next one, then the ones left, then week 2');
    x.sessions.push(did(W2[0], D(5))); ok(num(x, q, D(7)) === 2 && E.nextUp(x, D(7)).workout.id === W2[1], 'a workout of week 2: the user moved on');
    E.setWeek(q, 0, D(7)); ok(num(x, q, D(7)) === 1 && E.nextUp(x, D(7)).workout.id === W1[1] && E.progress(x, q, D(7)).done === 3, 'back to week 1 by hand: only what is left of it');
    x.sessions.push(did(W1[1], D(7) + 36e5), did(W1[2], D(8)), did(W1[4], D(9))); ok(num(x, q, D(14)) === 2 && E.nextUp(x, D(14)).workout.id === W2[1], 'then week 2, where it was');
    E.setWeek(q, 0, D(14)); ok(num(x, q, D(14)) === 1 && E.nextUp(x, D(14)).workout.id === W1[0], 'back to a finished week: it is done again');
    E.setWeek(q, 4, D(14)); ok(num(x, q, D(14)) === 5 && E.nextUp(x, D(14)).workout.name === 'W5 Full Body 1', 'on to week 5 by hand');
    x.sessions.push(did(W2[2], D(15))); ok(num(x, q, D(16)) === 5, 'a workout of an older week does not go back');
  }
  { // twelve weeks, one day missed each week: every workout once, in order, then week 1 again
    const [x, q] = copy(), seen = []; let t = D(0), n = 0;
    for (; seen.length < 67 && n < 200; n++, t = shiftDay(t, 1)) { E.syncWeeks(x, t); if (n % 7 === 1) continue; const p = E.planned(x, t).find((y) => !y.session); if (p) { seen.push(p.workout.id); x.sessions.push(did(p.workout.id, t)); } }
    ok(seen.slice(0, 66).join() === q.weeks.flat().filter(Boolean).join() && seen[66] === W1[0], 'a day missed each week: no workout is skipped, in order, then a new run', [seen.length, n]);
    const p = E.progress(x, q, t); ok(p.done === 1 && p.total === 66, 'after the last week the bar starts from 0', p); out('66 workouts with a missed day a week, days:', n);
  }
  { // a copied split: the same workouts in each week
    const x = freshData(E), q = x.routines.find((r) => r.workouts.length >= 3 && !r.weeks), ids = q.workouts.slice(0, 3), row = [ids[0], null, ids[1], null, ids[2], null, null]; Object.assign(q, { weeks: [row, [...row]], days: row, at: 0, fixed: true, start: dayKey(M) }); x.plan = [q.id]; x.sessions = [];
    const go = (id, t) => x.sessions.push(did(id, t, { routineId: q.id })); go(ids[0], D(0)); go(ids[0], D(1)); ok(num(x, q, D(2)) === 1 && E.nextUp(x, D(2)).workout.id === ids[1], 'same workouts each week: one done twice is an extra');
    go(ids[1], D(2)); go(ids[2], D(4)); ok(num(x, q, D(7)) === 2 && E.nextUp(x, D(7)).workout.id === ids[0], 'same workouts each week: week 2 when all are done');
  }
  { // starting again
    const [x, q] = copy(), now = D(30); x.sessions = [did(W1[0], D(0)), did(W1[1], D(1))];
    E.setWeek(q, 3, D(2)); E.restart(q, now, now); ok(num(x, q, now) === 1 && E.progress(x, q, now).done === 0 && x.sessions.length === 2 && E.nextUp(x, now).workout.id === W1[0], 'start again: week 1, 0 done, history kept');
    ok(E.week(x, now).flat().every((l) => !l.session), 'start again: a workout of the run before does not tick a day of the new week 1');
    x.sessions.push(did(W1[0], now + 6e4)); ok(E.progress(x, q, now + DAY).done === 1 && E.nextUp(x, now + DAY).workout.id === W1[1], 'start again: new workouts count');
    E.restart(q, shiftDay(now, 7), now + 36e5 * 2); E.syncWeeks(x, now + 36e5 * 3); const mon = weekStart(shiftDay(now, 7)) + 36e5;
    ok(E.waiting(q, now) && !E.week(x, now + 36e5 * 3).flat().filter((p) => !p.session).length && board(x, mon)[0] === 'W1 Full Body 1' && E.nextUp(x, now + 36e5 * 3)?.workout.id === W1[0], 'start again next Monday: nothing before');
  }
  s.days[2] = null; E.syncWeeks(d, T0); { const was = s.days; s.days = [...was]; s.days[0] = null; E.setWeek(s, 1, T0); E.syncWeeks(d, T0); ok(s.weeks[0][0] === null && s.days === s.weeks[1] && s.at === 1, 'a change goes back to its week'); }
}
// ---- past lifts: strength standards give back part of the levels ----
{
  const P = (l, bw = 80, sex = 'm') => E.pastLevels(l, bw, sex);
  ok(P({ squat: { w: 100, r: 1 } }, null) === null && P({}) === null, 'past: nothing without body weight or lifts');
  const gold = P({ squat: { w: 80 * 2.83, r: 1 } }), grey = P({ squat: { w: 40, r: 1 } });
  near(gold.lifts.squat.level, 22, 'gold squat: level 22, the gold color'); ok(gold.lifts.squat.tier === 5 && grey.lifts.squat.tier === 0, 'past: tiers grey to gold');
  ok(P({ squat: { w: 100, r: 1 } }, 80, 'f').lifts.squat.level > P({ squat: { w: 100, r: 1 } }).lifts.squat.level, 'past: same lift, stronger for a woman');
  ok(P({ squat: { w: 100, r: 1 } }, 60).lifts.squat.level > P({ squat: { w: 100, r: 1 } }, 100).lifts.squat.level, 'past: same lift, stronger for a lighter body');
  const all = P({ deadlift: { w: 200, r: 1 } });
  ok(all.parts.hamstrings > all.parts.calves && all.parts.calves > 0, 'past: holding muscles get less');
  ok(P({ 'weighted-pull-up': { w: 0, r: 10 } }).lifts['weighted-pull-up'].max > 80, 'past: pull-ups count the body');
  const d = freshData(E), at0 = T0 - 3 * DAY; d.past = { at: at0, bw: 80, sex: 'm', lifts: { squat: { w: 140, r: 1 }, 'bench-press': { w: 100, r: 1 } } };
  const s0 = E.derive(freshData(E), T0), s1 = E.derive(d, T0);
  ok(s1.parts.quads.level > s0.parts.quads.level && s1.parts.quads.peak >= s1.parts.quads.level && s1.player.level > 1 && s1.traits.strength.level > 1, 'past: levels come back', s1.parts.quads);
  ok(s1.ex.squat.best === 140 && E.suggest('squat', { ex: 'squat', scheme: 'heavy' }, s1, KG).weight >= 100, 'past: the weights start from the max');
  ok(!!s1.unlocked['squat-kg140'] || Object.keys(s1.unlocked).some((k) => k.startsWith('squat')), 'past: strength skills unlocked');
}
// ---- body weight skills: the variant follows what the person can do, never the level ----
{
  const V = E.T.variants, all = () => true;
  for (const [k, L] of Object.entries(V)) { ok(L.steps.length > 1 && L.steps.every(([x, n, g]) => x && n && g >= L.start) && ['sec', 'reps'].includes(L.unit), 'skill ladder ' + k); ok(new Set(L.steps.map(([x]) => x)).size === L.steps.length, 'skill ladder: each variant once ' + k); }
  const v = (id, mine) => E.variantNow(id, mine, all);
  ok(v('planche').ex === 'planche-lean' && v('planche').work === V.planche.start, 'skill: nothing yet, the first variant');
  ok(v('planche', { v: 'planche', n: 8 }).ex === 'planche' && !v('planche', { v: 'planche', n: 30 }).next, 'skill: the full one stays the full one');
  const up = v('front-lever', { v: 'front-lever-tuck', n: 20 }); ok(up.ex === 'front-lever-advanced-tuck' && up.moved && up.work === V['front-lever'].start, 'skill: goal reached, next variant from its start', up);
  const stay = v('front-lever', { v: 'front-lever-tuck', n: 10 }); ok(stay.ex === 'front-lever-tuck' && stay.work === 7 && stay.next[0] === 'front-lever-advanced-tuck', 'skill: the hold gets longer first', stay);
  ok(v('front-lever', { v: 'front-lever-tuck' }).ex === 'front-lever-tuck', 'skill: no best given, the same variant');
  ok(E.variantNow('dragon-flag', { v: 'dragon-flag', n: 3 }, (x) => /tuck/.test(x)).ex === 'dragon-flag-advanced-tuck', 'skill: a variant that is not possible gives the hardest easier one');
  ok(E.variantNow('dragon-flag', { v: 'dragon-flag', n: 3 }, () => false) === null, 'skill: nothing possible');
  const cali = (level, variants) => { const d = applyPlan(freshData(E), ['calisthenics'], 4, E, { gear: ['bars'], experience: level }); if (variants) setVariants(d, variants, E); return d; };
  const has = (d, id) => d.workouts.some((w) => w.items.some((i) => i.ex === id));
  ok(has(cali('hacker'), 'pistol-squat') && !has(cali('hacker', { pistol: { v: 'assisted-pistol-squat', n: 3 } }), 'pistol-squat') && has(cali('hacker', { pistol: { v: 'assisted-pistol-squat', n: 3 } }), 'assisted-pistol-squat'), 'skill: a Hacker without a pistol squat gets the assisted one');
  ok(has(cali('pro', { pistol: { v: 'pistol-squat', n: 4 } }), 'pistol-squat') && has(cali('pro', { handstand: { v: 'handstand-push-up', n: 4 } }), 'handstand-push-up'), 'skill: a Pro gets the full variants already mastered');
  const d = cali('hacker'), one = d.workouts.find((w) => w.items.some((i) => i.ex === 'pistol-squat')); one.items.pop(); const before = JSON.stringify(d.workouts); setVariants(d, { pistol: { v: 'assisted-pistol-squat', n: 3 } }, E);
  ok(JSON.stringify(d.workouts.find((w) => w.id === one.id)) === JSON.stringify(JSON.parse(before).find((w) => w.id === one.id)) && d.profile.variants.pistol, 'skill: a split changed by hand stays as it is');
  setVariants(d, {}, E); ok(!('variants' in d.profile), 'skill: removed');
  const bad = JSON.parse(JSON.stringify({ app: 'ironvolt', data: { ...cali('pro'), profile: { ...cali('pro').profile, variants: { planche: { v: 'nope' }, x: { v: 'y' }, pistol: { v: 'pistol-squat', n: 5 } } } } })), back = readBackup(JSON.stringify(bad), E);
  ok(JSON.stringify(back.profile.variants) === '{"pistol":{"v":"pistol-squat","n":5}}', 'skill: a damaged one is dropped from a backup', back.profile.variants);
}
// tags of the exercise list
{
  const list = (cats, tags = [], words = []) => EXERCISES.map((e) => { const a = tagFit(e, cats, tags), b = a && match(e, words); return [e, b && a + b]; }).filter(([, n]) => n).sort((a, b) => b[1] - a[1] || popularity(b[0]) - popularity(a[0])).map(([e]) => e.id);
  const w = (id) => tagsOf(E.getEx(id)), before = (l, a, b) => l.includes(a) && (!l.includes(b) || l.indexOf(a) < l.indexOf(b));
  for (const e of EXERCISES) {
    const tags = tagsOf(e);
    ok(CATEGORIES.some((c) => tags[c] === 2), 'tags: a main category for ' + e.id, tags);
    ok(Object.entries(tags).every(([t, n]) => TAGS[t] && (n === 1 || n === 2)), 'tags: known, weight 1 or 2: ' + e.id, tags);
    ok(POPULAR[e.id] > 0 && POPULAR[e.id] <= 100, 'tags: popularity of ' + e.id);
    ok(mainCategory(e), 'tags: swap category of ' + e.id);
    ok(list([], [], e.name.toLowerCase().split(' '))[0] === e.id || list([], [], e.name.toLowerCase().split(' ')).slice(0, 12).includes(e.id), 'tags: found by its name: ' + e.id);
  }
  for (const id of Object.keys(POPULAR)) ok(E.getEx(id), 'tags: popularity of an unknown exercise ' + id);
  for (const c of ['', ...CATEGORIES]) for (const t of under(c).flat()) { ok(TAGS[t], `tags: ${t} under ${c}`); ok(list(c ? [c] : [], [t]).length, `tags: ${c} + ${t} is not empty`); }
  for (const m of [...Object.keys(MUSCLES), 'mobility']) ok(AREA_CATS[m]?.every((c) => CATEGORIES.includes(c)), 'tags: categories of ' + m);
  ok(['powerlifting', 'bench', 'barbell', 'chest'].every((t) => w('bench-press')[t] === 2) && w('bench-press').triceps === 1 && w('bench-press').delts === 1, 'tags: bench press', w('bench-press'));
  ok(before(list(['chest']), 'bench-press', 'hindu-push-up') && list(['chest'])[0] === 'bench-press', 'tags: bench press before hindu push-up');
  ok(before(list(['triceps']), 'tricep-pushdown', 'bench-press'), 'tags: relevance before popularity');
  ok(list(['chest'], ['upperchest', 'barbell'])[0] === 'incline-bench-press', 'tags: upper chest + barbell');
  ok(['barbell', 'dumbbell'].every((g) => list(['chest'], ['barbell', 'dumbbell']).some((id) => w(id)[g])), 'tags: barbell + dumbbell means one or the other');
  ok(list(['quads'])[0] === 'squat' && list(['glutes'])[0] === 'hip-thrust' && !list(['back']).includes('squat'), 'tags: first of quads and glutes');
  for (const id of ['rowing', 'skierg']) ok(w(id).cardio === 2 && w(id).conditioning === 2 && w(id).back === 1, 'tags: also cardio and conditioning ' + id, w(id));
  ok(list([], [], ['legs'])[0] === 'squat' && list([], [], ['pullup'])[0] === 'pull-up' && list([], [], ['situp'])[0] === 'decline-sit-up', 'tags: words typed', [list([], [], ['legs'])[0], list([], [], ['pullup'])[0], list([], [], ['situp'])[0]]);
  const own = { id: 'my-1', name: 'Incline cable press', type: 'weight', equipment: 'Cable', main: ['chest'], helps: ['triceps'], minor: [], category: 'accessory', custom: true };
  ok(tagsOf(own).upperchest === 2 && tagsOf(own).cable === 2 && tagsOf(own).triceps === 1, 'tags: an exercise of the user', tagsOf(own));
}
const t = Date.now(); const at = (w) => E.derive(D(sim.slice(0, w * 4)), T0 + w * 7 * DAY);
for (const w of [1, 2, 4, 12, 26, 52]) { const x = at(w); out(`week ${w}: player ${x.player.level} ${x.player.rank} |`, Object.entries(x.parts).map(([k, m]) => k + ' ' + m.level).join(', '), '|', Object.entries(x.traits).map(([k, m]) => k + ' ' + m.level).join(', '), '| bench', x.ex['bench-press'] && E.level(x.ex['bench-press'].xp, E.getEx('bench-press').curve).level); }
out('5 replays took', Date.now() - t, 'ms');
out(`${pass} passed, ${fail} failed`);
if (fail) throw new Error('tests failed');
