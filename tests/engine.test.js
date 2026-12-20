// Run on a Mac, from the app folder:
// /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/engine.test.js
import { createEngine, DAY, LB, weekKey, weekStart, activeDays, dayKey, spread } from '../js/engine.js';
import { fakeHistory, fakeSession } from '../js/dev.js';
import { freshData, migrate, readBackup, suggestPlan, applyPlan, canDo, DATA_VERSION } from '../js/store.js';
import { STARTER_WORKOUTS, STARTER_SPLITS, STARTER_PLAN, KINDS, GOALS, EXPERIENCE, GEAR, NEEDS_BARS, INSTEAD, EASIER, PARTS, PART_GROUPS, BROAD, MUSCLES, TIERS, tierOf, TUNING } from '../js/config.js';
import { EXERCISES } from '../js/exercises.js';
import { BODY } from '../js/body.js';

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
for (const s of Object.values(TUNING.skills).flat()) for (const id of s.need.any || []) ok(E.getEx(id), 'skill exercise ' + id);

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
near(d.results[runx.id].gains.cardio, 75, 'cardio xp'); ok(d.unlocked.run5 && d.unlocked.cardio30 && !d.unlocked.run10, 'run skills');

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
const bwS = S(0, b(80, 1), { bw: 80 }); ok(E.derive(D([bwS]), T0).unlocked.bench1, 'bodyweight bench');

// types of workout
for (const [id, k] of Object.entries({ 'w-push': 'strength', 'w-fulla': 'strength', 'w-home': 'strength', 'w-cardio': 'cardio', 'w-run': 'cardio', 'w-mob': 'stretch' })) ok(E.kind(workouts.find((w) => w.id === id)) === k && KINDS[k], 'type ' + id, E.kind(workouts.find((w) => w.id === id)));
ok(E.kind({ items: [{ ex: 'plank' }, { ex: 'dead-bug' }] }) === 'core' && E.kind({ items: [] }) === 'strength' && E.kind({ kind: 'cardio', items: [{ ex: 'squat' }] }) === 'cardio', 'type: core, empty, by hand');

// schedule: T0 is a Monday. Push Pull Legs is Mon Wed Fri, Running is Tue Sat.
const at0 = (day) => T0 + day * DAY, names = (data, day) => E.planned(data, at0(day)).map((x) => x.workout.id).join();
ok([0, 1, 2, 3, 4, 5, 6, 7].map((i) => names(D([]), i)).join('|') === 'w-push|w-run|w-pull||w-legs|w-cardio||w-push', 'each day has its workout');
ok(E.week(D([]), at0(3)).flat().length === 5 && E.weekLength(D([])) === 5, 'week length');
const nx = (data, day) => { const x = E.nextUp(data, at0(day)); return x && `${x.workout.id} ${x.inDays}`; };
ok(nx(D([]), 0) === 'w-push 0', 'today first', nx(D([]), 0));
ok(nx(D([]), 3) === 'w-legs 1', 'rest day: tomorrow', nx(D([]), 3));
ok(nx(D([]), 6) === 'w-push 1', 'Sunday: next Monday');
const dueOn = (day, i, split, due = day) => S(day, b(80, 5), { slot: i, routineId: split, workoutId: 'x', due: dayKey(at0(due)), runLength: 5 });
ok(nx(D([dueOn(0, 0, 'r-ppl')]), 0) === 'w-run 1', 'done today: next one');
ok(nx(D([dueOn(1, 2, 'r-ppl', 2)]), 1) === 'w-run 0' && nx(D([dueOn(1, 2, 'r-ppl', 2), dueOn(1, 1, 'r-run')]), 1) === 'w-legs 3', 'done a day early is not asked again');
ok(nx(D([dueOn(0, 0, 'r-ppl')]), 7) === 'w-push 0', 'a new week starts over');
ok(E.planned(D([S(0, b(80, 5), { workoutId: 'w-push' })]), at0(0))[0].session && !E.planned(D([S(1, b(80, 5), { workoutId: 'w-push' })]), at0(0))[0].session, 'same workout on the same day counts');
ok(E.nextUp(D([], { plan: [] })) === null && E.nextUp(D([], { plan: ['gone'] })) === null && E.weekLength(D([], { plan: [] })) === 0, 'no split');
ok(E.planned(D([], { plan: ['r-ppl', 'r-home'] }), at0(0)).length === 2, 'two splits on one day');
ok(E.nextUp(D([], { workouts: workouts.filter((w) => w.id !== 'w-push') }), at0(0)).workout.id === 'w-run', 'missing workout is skipped');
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
ok(v3.v === 3 && v3.routines.map((r) => r.id).join() === 'r-ppl,r-run,r-pl,r-bb,r-cali' && new Set(v3.workouts.map((w) => w.id)).size === v3.workouts.length && v3.plan.join() === v2.plan.join(), 'version 2 to 3', v3.routines.map((r) => r.id));
ok(m2.routines.every((s) => s.workouts.length && s.days.every((x) => !x || m2.workouts.some((w) => w.id === x))), 'version 1 to 3 has no empty split');

// suggested plans: every choice of one or two goals, 2 to 6 days
const ids = Object.keys(GOALS), choices = [...ids.map((a) => [a]), ...ids.flatMap((a) => ids.filter((b) => b !== a).map((b) => [a, b]))];
for (const g of choices) for (let n = 2; n <= 6; n++) {
  const p = suggestPlan(g, n), busy = Array.from({ length: 7 }, (_, i) => p.filter((x) => x.days[i]).length), what = g.join('+') + ' ' + n;
  ok(busy.every((x) => x < 2) && busy.reduce((a, b) => a + b) === n, 'plan fills the days ' + what, p);
  ok(p.every((x) => x.days.some(Boolean)) && new Set(p.map((x) => x.split)).size === p.length, 'no empty or double split ' + what, p);
  const full = applyPlan(freshData(E), g, n, E); ok(E.weekLength(full) === n && full.plan.length === p.length, 'plan applied ' + what);
}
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

// equipment and experience: every workout stays possible, full and without doubles
for (const id of [...NEEDS_BARS, ...Object.entries({ ...INSTEAD, ...EASIER }).flat(2)]) ok(E.getEx(id), 'exercise exists ' + id);
const gears = [[], ['gym'], ['dumbbells'], ['bars'], ['dumbbells', 'bars'], ['gym', 'dumbbells', 'bars']];
for (const gear of gears) for (const experience of Object.keys(EXPERIENCE)) {
  const d = applyPlan(freshData(E), ['strength', 'cardio'], 4, E, { gear, experience }), base = freshData(E), what = gear.join('+') + ' ' + experience;
  d.workouts.forEach((w, n) => {
    const missing = base.workouts[n].items.length - w.items.length;
    ok(w.items.every((i) => canDo(E.getEx(i.ex), gear) && E.T.schemes[i.scheme].fits.includes(E.getEx(i.ex).type)), 'possible ' + what + ' ' + w.name, w.items);
    ok(missing === 0 && new Set(w.items.map((i) => i.ex)).size === w.items.length, 'full, no doubles ' + what + ' ' + w.name, w.items.map((i) => i.ex));
  });
  ok(d.profile.experience === experience && d.profile.gear.join() === gear.join(), 'profile kept ' + what);
}
const first = (experience, sex, ex = 'bench-press', scheme = 'heavy', unit = 'kg') => { const d = freshData(E); Object.assign(d.profile, { experience, sex }); Object.assign(d.settings, { bodyweight: 75, unit }); return E.suggest(ex, { scheme, sets: null }, E.derive(d), d.settings).weight; };
ok(first(null, 'm') === null, 'no experience, no first weight');
ok(first('noob', 'm') === 20 && first('pro', 'm') === 32.5 && first('hacker', 'm') === 52.5 && first('noob', 'f') === 20, 'first bench press', [first('noob', 'm'), first('pro', 'm'), first('hacker', 'm')]);
ok(first('pro', 'm', 'lateral-raise', 'highrep') === 2 && Math.abs(first('noob', 'm', 'squat', 'heavy', 'lb') / 0.45359237 - 45) < 0.01, 'first light weights', first('pro', 'm', 'lateral-raise', 'highrep'));
const all = [...E.exercises.values()], stretch = all.filter((e) => e.category === 'mobility');
ok(all.length > 200 && all.every((e) => e.main.length || stretch.includes(e)), 'every exercise has a main muscle', all.filter((e) => !e.main.length).map((e) => e.id));
ok(all.every((e) => [...e.main, ...e.helps].every((p) => PARTS[p] || p === 'cardio') && new Set([...e.main, ...e.helps]).size === e.main.length + e.helps.length), 'known muscles, each one once');
ok(Object.entries(PARTS).every(([p, x]) => MUSCLES[x.bar] && all.some((e) => (x.helper ? e.helps : e.main).includes(p)) && (x.helper || all.some((e) => e.main.includes(p)))), 'every muscle is trained by an exercise');
ok(PART_GROUPS.flatMap(([, l]) => l).sort().join() === Object.keys(PARTS).sort().join(), 'every muscle is on the Body page once');
ok(['mf', 'mb', 'wf', 'wb'].every((v) => Object.keys(BODY[v]).every((p) => p === 'body' || PARTS[p])) && Object.keys(PARTS).every((p) => ['m', 'w'].every((s) => BODY[s + 'f'][p] || BODY[s + 'b'][p])), 'every muscle is drawn, man and woman');
const bp = E.getEx('bench-press').parts; ok(bp.chest === 1 && bp.frontdelt === 0.5 && bp.triceps === 0.5 && Object.keys(bp).length === 3, 'bench press', bp);
const own = createEngine({}, [...Object.keys(BROAD), 'Chest', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves'].map((primary) => ({ id: 'old-' + primary, name: primary, type: primary === 'Cardio' ? 'cardio' : 'weight', equipment: 'Other', primary, secondary: [], category: primary === 'Cardio' ? 'cardio' : 'accessory', custom: true })));
ok([...own.exercises.values()].filter((e) => e.custom).every((e) => e.primary === 'Cardio' ? e.muscles.cardio === 1 : Object.keys(e.parts).length && Object.values(e.muscles)[0] === 1), 'exercises created in an older version still work');
const cuff = E.windows(['w-pull'], freshData(E).workouts); ok(cuff.teresmajor > 0 && cuff.frontdelt === null, 'a muscle that only helps can be planned too', cuff);

const rows = (day) => ({ id: 'row' + day, start: T0 + day * DAY, end: T0 + day * DAY, windows: cuff, items: [{ ex: 'seated-row', scheme: 'highrep', planned: 3, sets: Array.from({ length: 3 }, () => ({ w: 50, r: 12 })) }] });
const rowing = E.derive({ ...freshData(E), sessions: [0, 5, 10, 15].map(rows) }, T0 + 16 * DAY).parts;
ok(rowing.teresmajor.daysLeft > 0 && rowing.rotatorcuff.daysLeft > 0 && rowing.lats.daysLeft === rowing.teresmajor.daysLeft, 'muscles that only help stay trained with rows', [rowing.teresmajor, rowing.lats]);
const helps = (id, ...l) => l.every((p) => E.getEx(id).parts[p] === 0.5);
ok(helps('squat', 'abs', 'calves') && helps('deadlift', 'abs', 'calves') && helps('pull-up', 'biceps'), 'helping muscles chosen by the user');
ok(['cable', 'side-lying', 'banded'].every((k) => { const e = E.getEx(k + '-external-rotation'); return e.main.join() === 'rotatorcuff' && !e.art; }) && E.getEx('squat').art, 'external rotations');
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
const pu = sug([S(0, [['push-up', 'bodyweight', R(null, 15, 15, 15)]])], 'push-up', 'bodyweight', 3); ok(pu.aim.join() === '16,16,16' && E.nextVersion('push-up', D([])) === 'decline-push-up', 'push-ups: one more rep, or the harder version', pu.aim);
ok(E.nextVersion('negative-pull-up', { profile: { gear: ['bars'] } }) === 'pull-up' && E.nextVersion('pistol-squat', D([])) === null && T_ladders(), 'harder version with the equipment');
function T_ladders() { return TUNING.ladders.flat().every((id) => E.getEx(id)); }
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
for (const [id, who] of Object.entries({ 'bench-press': 'bench', squat: 'squat', deadlift: 'deadlift', 'romanian-deadlift': 'deadlift', 'pull-up': 'pull', 'dead-hang': 'pull', 'hanging-leg-raise': 'plateau', 'lat-pulldown': 'pull', dip: 'dip', 'side-plank-hip-dip': 'plateau', 'push-up': 'crab', 'pike-push-up': 'press', 'overhead-press': 'press', 'seated-dumbbell-press': 'press', 'push-press': 'press', 'incline-dumbbell-press': 'bench', 'barbell-row': 'row', rowing: 'row', 'bicep-curl': 'medusa', running: 'skipper', plank: 'plateau', 'hamstring-stretch': 'snooze' })) ok(E.bossOf(id, 'reps').id === who, 'boss of ' + id, E.bossOf(id, 'reps').id);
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
const t = Date.now(); const at = (w) => E.derive(D(sim.slice(0, w * 4)), T0 + w * 7 * DAY);
for (const w of [1, 2, 4, 12, 26, 52]) { const x = at(w); out(`week ${w}: player ${x.player.level} ${x.player.rank} |`, Object.entries(x.parts).map(([k, m]) => k + ' ' + m.level).join(', '), '|', Object.entries(x.traits).map(([k, m]) => k + ' ' + m.level).join(', '), '| bench', x.ex['bench-press'] && E.level(x.ex['bench-press'].xp, E.getEx('bench-press').curve).level); }
out('5 replays took', Date.now() - t, 'ms');
out(`${pass} passed, ${fail} failed`);
if (fail) throw new Error('tests failed');
