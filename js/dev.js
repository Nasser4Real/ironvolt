// Developer panel: plays every animation and simulates every event of the game.
// Simulations run in test mode, on a copy of the data that is never saved (see testMode in app.js).
// To hide the panel: APP.dev = false in config.js.
import { DAY, shiftDay } from './engine.js';
import { freshData } from './store.js';
import { THEME } from './config.js';

export const SCENES = {
  level: { kind: 'level', title: 'Level up', text: 'Chest 5, Arms 4', sub: 'and 2 more', color: '#ff4f9a' },
  skill: { kind: 'skill', title: 'Skill unlocked', text: 'Above the Bar', sub: 'Your first pull-up or chin-up', get color() { return THEME.accent; } },
  rank:  { kind: 'rank',  title: 'New rank', text: 'Powerhouse', sub: 'Player level 13', get color() { return THEME.accent; } },
  goal:  { kind: 'goal',  title: 'Main goal reached', text: 'Squat, 100 kg', sub: '+200 XP', color: '#ff4f9a' },
  boss:  { kind: 'boss',  title: 'Boss defeated', text: 'The Rust King', sub: '+80 XP', color: '#ff5555' },
  run:   { kind: 'run',   title: 'Run complete', text: 'Run 4', sub: 'You finished the whole week.', color: '#ffc233' },
};

// [id, name, what you will see]
export const SECTIONS = [
  { title: 'Animations', note: 'Tap the screen to skip one.', rows: [
    ['bossintro:squat', 'Boss entrance: Squatzilla', 'Squat. The gym slides away, a shadow, then the roar'],
    ['bossintro:deadlift', 'Boss entrance: Rust King', 'Deadlift. Chains, sparks and a war cry'],
    ['bossintro:bench', 'Boss entrance: Bench Kong', 'Bench press. He drums on his chest'],
    ['scene:all', 'Play all 6 in a row', 'Every cutscene, one after the other'],
    ['scene:level', 'Level up', 'A barbell is loaded, then lifted'],
    ['scene:skill', 'Skill unlocked', 'A padlock bursts open'],
    ['scene:rank', 'New rank', 'The badge spins into place'],
    ['scene:goal', 'Main goal reached', 'A star lands on the target'],
    ['scene:boss', 'Boss defeated', 'A stone giant falls apart'],
    ['scene:run', 'Run complete', 'The road to the finish gate'],
    ['dive', 'Dive into the app', 'From the poster to your character'],
    ['weekbuild', 'Building your week', 'Seven sparks take their place'],
    ['arrow', 'Arrow of the week', 'It moves from yesterday to today, on Home'],
    ['beep', 'End of rest sound', 'Two short beeps'],
  ] },
  { title: 'Workout', test: true, rows: [
    ['finish', 'Finish the next workout', 'Points, levels, quests and the choice of a perk'],
    ['rest', 'Rest timer', 'A workout with 8 seconds of rest left'],
    ['goal', 'Reach a main goal', 'A goal on your next workout, then the workout that reaches it'],
    ['skills', 'Unlock every skill', 'Then look at the Body tab'],
  ] },
  { title: 'Run and boss', test: true, rows: [
    ['boss', 'Go to the boss workout', 'All the other workouts of the run are done'],
    ['bossWin', 'Beat the boss', 'End of the run, with its animations'],
    ['bossLose', 'Fail against the boss', 'One set is missing'],
    ['runLost', 'Lose a run', 'Two workouts, then too many days off'],
  ] },
  { title: 'Time', test: true, rows: [
    ['day', 'Jump to tomorrow', 'Also moves the arrow and the next workout'],
    ['week', 'Jump 1 week', 'New quests, new week on the circles'],
    ['warn', 'Muscle about to lose XP', 'The warning on Home'],
    ['decay', 'Skip 6 weeks of training', 'Levels drop in the Body tab'],
    ['break', 'Holiday break', 'Levels are frozen'],
  ] },
  { title: 'Full screens', test: true, rows: [
    ['history', '8 weeks of training', 'Levels, charts, records and scores filled in'],
    ['veteran', 'Body of a veteran', 'After years of training, up to gold'],
    ['friends', 'Leaderboard with friends', 'Three invented friends'],
    ['backup', 'Backup reminder', 'The note on Home'],
    ['welcome', 'First launch', 'Poster, character, goals and plan'],
  ] },
];

export const NOT_BUILT = [
  ['Special programs like Smolov', 'For some exercises only'],
  ['More cardio schemes', 'Only steady cardio exists today'],
  ['Online backup', 'Data stays on the phone for now'],
  ['Community scores', 'Friends share a code by hand for now'],
  ['Warning for an unusual weight', 'To catch a typing mistake'],
];

// Weights for an exercise that has no history yet, in kg.
const FIRST = { power_lower: 60, power_upper: 40, accessory: 20, isolation: 10 };

// An invented session for a planned workout. mode: 'best' (top of the range) or 'short' (last set missing).
export function fakeSession(E, data, plan, t, mode) {
  const { workout, split, day, due } = plan, state = E.derive(data, t);
  const items = workout.items.filter((i) => E.getEx(i.ex)).map((i) => {
    const g = E.suggest(i.ex, i, state, data.settings, t), loaded = ['weight', 'assist', 'carry'].includes(g.e.type);
    const w = loaded ? g.weight ?? FIRST[g.e.category] ?? 20 : undefined;
    const sets = (mode === 'best' ? g.fill.map(() => g.max) : g.aim || g.fill).map((v) => {
      const s = g.unit === 'reps' ? { r: v } : { s: g.unit === 'min' ? v * 60 : v };
      if (loaded) s.w = w;
      if (g.unit === 'min') s.km = Math.round(v / 6 * 10) / 10;
      return s;
    });
    return { ex: i.ex, scheme: g.scheme.id, planned: g.sets, sets };
  });
  if (mode === 'short') items.at(-1)?.sets.pop();
  return {
    id: 'dev' + Math.random().toString(36).slice(2, 9), workoutId: workout.id, name: workout.name, start: t - 50 * 6e4, end: t,
    routineId: split.id, slot: day, due, runLength: E.weekLength(data), bw: data.settings.bodyweight || 80,
    windows: E.windows(E.week(data, t).flat().map((p) => p.workout.id), data.workouts), items,
  };
}
// Takes the first perk offered after the last workout.
function takePerk(E, data, t) {
  const s = data.sessions.at(-1), offer = E.derive(data, t).results[s.id].perkChoices;
  if (offer) s.perk = offer[0].id;
}
// Replaces the history with invented weeks that follow the chosen splits, until yesterday.
export function fakeHistory(E, data, days, now) {
  data.sessions = []; data.active = null; data.pauses = [];
  for (let i = days; i > 0; i--) {
    const t = shiftDay(now, -i);
    E.planned(data, t).filter((p) => p.workout.items.length).forEach((p, n) => { data.sessions.push(fakeSession(E, data, p, t + n * 36e5)); takePerk(E, data, t + n * 36e5); });
  }
}

// One simulation. `app` gives access to the test copy: { data, E, state, recalc, go, reset, finish, skip, startLive, toast }.
export function simulate(id, app) {
  if (app.data.realTuning) { const t = app.data.realTuning; delete app.data.realTuning; app.tune(t); } // after 'veteran'
  const { E } = app, now = Date.now();
  const d = app.data;
  if (id === 'welcome') { app.data = { ...freshData(E), settings: { ...d.settings, bodyweight: null } }; app.recalc(); return app.intro('poster'); }
  // Simulations need a plan with at least two workouts a week.
  if (E.weekLength(d) < 2 || E.week(d).flat().some((p) => !p.workout.items.length)) { const f = freshData(E); d.workouts = f.workouts; d.routines = f.routines; d.plan = f.plan; }
  d.onboarded = true;
  if (id !== 'rest') d.active = null;
  const home = () => { app.recalc(); app.reset('home'); };
  const next = () => E.nextUp(d, Date.now());
  const addNext = (mode) => { const s = fakeSession(E, d, next(), Date.now(), mode); d.sessions.push(s); app.recalc(); return s; };
  // Every workout of the run except the last one.
  const toBoss = () => {
    fakeHistory(E, d, 14, now); app.recalc();
    for (let i = 0; i < 20; i++) {
      const r = app.state.run;
      if (r && r.length > 1 && r.sessions.length === r.length - 1) return;
      addNext(); takePerk(E, d, Date.now()); app.recalc();
    }
  };
  switch (id) {
    case 'finish': return app.finish(addNext());
    case 'rest': return app.startLive(next(), 8);
    case 'goal': {
      const s = fakeSession(E, d, next(), now), item = s.items[0], kind = item.sets[0].w ? 'w' : item.sets[0].r ? 'r' : 's';
      d.goals = [...d.goals, { id: s.id, ex: item.ex, kind, target: item.sets[0][kind], created: now - 1 }];
      d.sessions.push(s); app.recalc(); return app.finish(s);
    }
    case 'skills': {
      const all = Object.values(E.T.skills).flat(), bw = d.settings.bodyweight || 80;
      const items = all.filter((k) => k.need.any).map(({ need: n }) => ({ ex: n.any[0], planned: 1, sets: [JSON.parse(JSON.stringify({ w: n.bodyweight ? n.bodyweight * bw : E.getEx(n.any[0]).type === 'weight' ? 20 : undefined, r: n.reps || (n.bodyweight ? 1 : undefined), s: n.sec || (n.min || (n.km ? n.km * 6 : 0)) * 60 || undefined, km: n.km }))] }));
      items.push({ ex: 'running', planned: 8, sets: Array(8).fill({ s: 7200 }) }, { ex: 'hamstring-stretch', planned: 120, sets: Array(120).fill({ s: 60 }) });
      d.sessions.push({ id: 'dev' + now, name: 'Every skill', start: now - DAY / 24, end: now, slot: null, bw, items }); app.recalc(); return app.reset('body');
    }
    case 'boss': { toBoss(); const n = next(); return app.reset('overview', { workoutId: n.workout.id, split: n.split.id, due: n.due }); }
    case 'bossWin': toBoss(); return app.finish(addNext('best'));
    case 'bossLose': toBoss(); return app.finish(addNext('short'));
    case 'runLost': d.sessions = []; app.recalc(); addNext(); addNext(); app.skip(Math.ceil(E.T.run.maxDays) + 1); app.recalc(); return app.reset('quests');
    case 'day': app.skip(1); return home();
    case 'week': app.skip(7); return home();
    case 'warn':
      fakeHistory(E, d, 21, now); app.recalc();
      for (let i = 0; i < 30 && !Object.values(app.state.parts).some((m) => m.daysLeft != null && m.daysLeft < 1.5 && m.xp > 0); i++) { app.skip(1); app.recalc(); }
      return home();
    case 'veteran': fakeHistory(E, d, 56, now); d.realTuning = d.tuning || {}; app.tune({ ...d.tuning, xp: { ...d.tuning?.xp, perSet: 130 } }); return app.reset('body');
    case 'decay': fakeHistory(E, d, 56, now); app.skip(42); app.recalc(); return app.reset('body');
    case 'break': d.pauses = [...d.pauses, { from: now, to: null }]; return home();
    case 'history': fakeHistory(E, d, 56, now); app.recalc(); return app.reset('scores');
    case 'friends': {
      const w = app.state.week, mine = Math.max(300, w.score);
      d.friends = [['Alex', 1.3, 9], ['Sam', 0.8, 7], ['Charlie', 0.4, 4]].map(([n, x, l], i) => ({ id: 'dev' + i, n, w: w.key, s: Math.round(mine * x), l }));
      app.recalc(); return app.reset('scores');
    }
    case 'backup': d.sessionsAtBackup = d.sessions.length - E.T.backupReminderSessions; return home();
  }
}
