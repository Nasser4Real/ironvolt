// Screens and interactions.
import { bodyReady, canLive, liveFile, readyLive, setBody, showLive, soonLive } from './live3d.js';
import { APP, IMAGE_BASE, LIVE, MUSCLES, PARTS, PART_GROUPS, TIERS, tierOf, TRAITS, KINDS, GOALS, MAX_GOALS, EXPERIENCE, GEAR, THEME, THEMES, DEFAULT_THEME, TUNING, SKY, TREE } from './config.js';
import { createEngine, DAY, dayKey, weekKey, weekStart, activeDays, dayOf, spread } from './engine.js';
import { createAccount, MAIL_FROM, nickname, nameKey, boardCard, together } from './account.js';
import { freshData, load, save, accountStore, safeStore, protectStorage, readBackup, exportBackup, migrate, applyPlan, refill, DATA_VERSION, hasLevels, levelDays, versionOf, changedByHand, setLevel, findPlans, starter, setVariants, PROGRAMS, addProgram } from './store.js';
import { arrange, unstack, moveDay, freeDays, moreDays, fit, clashes } from './week.js';
import { icon, bodyMap, levelMap, exerciseMap, figure, setFigure, setTheme } from './art.js';
import { VERSIONS } from './families.js';
import { createSky, spot, SAYS, goalText as starGoal, starsHtml, mapHtml, mapBox, mapDots, mapHands, night } from './skilltree.js';
import { TAGS, CATEGORIES, AREA_CATS, under, fit as fitTags, match, popularity, mainCategory } from './tags.js';
import { SCENES, SECTIONS, NOT_BUILT, simulate } from './dev.js';
import { bossIntro, FIGHTERS } from './bossfight.js';
import { playScenes, unlockAudio, beep } from './cutscene.js';
import { poster, dive, buildWeek } from './intro.js';

const $ = (q, el = document) => el.querySelector(q);
const root = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let data, E, state;
let stack = [{ name: 'home' }];
const route = () => stack[stack.length - 1];

// ---------- formatting ----------
const U = () => data.settings.unit;
const num = (v, d = 2) => (v == null || !Number.isFinite(v) ? '' : String(Math.round(v * 10 ** d) / 10 ** d));
const showW = (kg) => (kg == null ? '' : num(kg / E.unitKg(U())));
const fmtW = (kg) => `${showW(kg)} ${U()}`;
const MILE = 1.609344;
const distUnit = () => (U() === 'lb' ? 'mi' : 'km');
const showKm = (km) => (km == null ? '' : num(U() === 'lb' ? km / MILE : km));
const fmtSec = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s)} s`);
const date = (t) => new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short' });
const parse = (t) => { const v = parseFloat(String(t).replace(',', '.')); return Number.isFinite(v) && v >= 0 ? v : null; };

// Which boxes each type of exercise shows.
const FIELDS = {
  weight: ['w', 'r'], assist: ['w', 'r'], body: ['r'], hold: ['s'], carry: ['w', 's'], cardio: ['min', 'km'],
};
const FIELD = {
  w: { label: () => U(), get: (s) => showW(s.w), set: (s, v) => { s.w = v == null ? null : v * E.unitKg(U()); } },
  r: { label: () => 'reps', get: (s) => num(s.r, 0), set: (s, v) => { s.r = v == null ? null : Math.round(v); } },
  s: { label: () => 'sec', get: (s) => num(s.s, 0), set: (s, v) => { s.s = v; } },
  min: { label: () => 'min', get: (s) => (s.s == null ? '' : num(s.s / 60, 1)), set: (s, v) => { s.s = v == null ? null : v * 60; } },
  km: { label: distUnit, get: (s) => showKm(s.km), set: (s, v) => { s.km = v == null ? null : U() === 'lb' ? v * MILE : v; } },
};
function fmtSet(e, s) {
  const r = { weight: () => `${fmtW(s.w)} × ${s.r}`, assist: () => `${s.r} reps, ${fmtW(s.w)} help`, body: () => `${s.r} reps`, hold: () => fmtSec(s.s), carry: () => `${fmtW(s.w)}, ${fmtSec(s.s)}`, cardio: () => num(s.s / 60, 1) + ' min' + (s.km ? `, ${showKm(s.km)} ${distUnit()}` : '') };
  return r[e.type]();
}
function fmtSets(e, sets) {
  if (e.type === 'weight' && sets.every((s) => s.w === sets[0].w)) return `${fmtW(sets[0].w)} × ${sets.map((s) => s.r).join(', ')}`;
  return sets.map((s) => fmtSet(e, s)).join(' · ');
}
const UNIT = { reps: 'reps', sec: 'sec', min: 'min' };
// One exercise of the workout in progress: known one-rep max, the one with today's sets, and the XP so far.
function liveStats(it) {
  const e = E.getEx(it.ex), bw = data.settings.bodyweight, history = state.ex[it.ex]?.history, sets = it.sets.filter((s) => s.done && !s.warm);
  const known = E.reference(e, history, [], bw), max = E.reference(e, history, sets, bw);
  return { e, known, max, best: state.ex[it.ex]?.best || 0, sets, ...E.worth(e, sets, max, bw) };
}
const liveLine = (it) => {
  const x = liveStats(it), bits = [];
  if (x.e.type === 'weight' && x.max) bits.push(`<span>1RM about <b>${num(x.max / E.unitKg(U()), 0)} ${U()}</b>${x.e.equipment === 'Bodyweight' && data.settings.bodyweight ? ' with your body' : ''}${x.best && x.max > x.best * 1.0001 ? ' <b class="accent">New best</b>' : ''}</span>`);
  if (x.sets.length && x.e.type !== 'cardio') bits.push(`<span>+${num(x.muscle, 0)} muscle XP${x.e.type === 'hold' || x.e.type === 'carry' ? '' : `, +${num(x.force, 0)} strength XP`}</span>`);
  return bits.length ? `<div class="livexp">${bits.join('')}</div>` : '';
};
// ---------- what a program says (programs.js): rx on the exercise of a workout ----------
const exName = (i, e = E.getEx(i.ex)) => i.rx?.name || e?.name || 'Exercise';
const LIFT_NAME = { squat: 'squat', bench: 'bench press', deadlift: 'deadlift', ohp: 'overhead press', self: 'own' };
const pctOf = (a, b = a) => (a === b ? `${num(a * 100, 1)}%` : `${num(a * 100, 1)}–${num(b * 100, 1)}%`);
const restText = ([a, b]) => (a === b ? `${num(a / 60, 1)} min` : `${num(a / 60, 1)}–${num(b / 60, 1)} min`);
const dash = (t) => String(t).replace(/(\d)-(\d)/g, '$1–$2');
function techText(g) {
  const rx = g.rx, t = rx?.tech, when = t?.last ? 'Last set' : g.sets > 1 ? 'Each set' : 'The set', sum = t?.parts?.reduce((a, b) => a + b, 0);
  if (t?.kind === 'drop') return `${when}: then take ${pctOf(t.cut[0], t.cut[1])} off the weight and do ${t.reps ? `${t.reps} more reps` : 'as many more as you can'}.`;
  if (t?.kind === 'myo') return `${when}: to failure, rest 3–4 s, then ${t.mini.join(' + ')} more reps with 2–3 s of rest in between.`;
  if (t?.kind === 'partials') return `${t.parts.join(' + ')} reps in one set: half reps and full reps, as the program says. Log ${sum}.`;
  if (t?.kind === 'pair') return `${t.parts.join(' + ')} reps in one set, in two parts. Log ${sum}.`;
  if (g.scheme.open) return `As many reps as you can${g.min > 1 ? `, at least ${g.min}` : ''}${rx?.rpe ? `, stop at RPE ${rx.rpe}` : ''}.`;
  return '';
}
// The line under the target: share of the max, RPE, rest, warm-ups. Then how to do the special sets.
function rxLine(g) {
  const rx = g.rx, x = g.share;
  if (!rx) return '';
  const bits = [x && `${pctOf(x.a, x.b)} of ${x.of === 'self' ? 'your max on this lift' : `your ${LIFT_NAME[x.of]} max`} (${fmtMax(x.max)}): ${x.lo === x.hi ? fmtW(x.lo) : `${showW(x.lo)}–${fmtW(x.hi)}`}`,
    rx.rpe && `RPE ${rx.rpe}`, rx.rest && (rx.rest[1] ? `Rest ${restText(rx.rest)}` : 'Straight to the next exercise'), rx.warm && plural(rx.warm, 'warm-up set')].filter(Boolean);
  const how = techText(g);
  return `<small class="rx">${bits.join(' · ')}</small>${how ? `<small class="dim">${how}</small>` : ''}`;
}
const rxTags = (i) => (i.rx ? `${i.rx.group ? `<span class="grp">${i.rx.group}</span>` : ''}${i.rx.optional ? '<span class="grp opt">Optional</span>' : ''}` : '');
function fmtTarget(g) {
  if (g.rx) {
    const reps = g.rx.tech && g.rx.tech.kind !== 'partials' && g.rx.tech.kind !== 'pair' ? dash(g.rx.text) : g.rx.tech ? `${g.min}` : g.scheme.open ? (g.min > 1 ? `${g.min}+` : 'AMRAP') : g.min === g.max ? `${g.min}` : `${g.min}–${g.max}`;
    const load = g.weight != null ? ` at <b>${fmtW(g.weight)}</b>${g.e.type === 'assist' ? ' help' : ''}` : '';
    return `${g.sets} × ${reps}${reps === 'AMRAP' ? '' : ` ${UNIT[g.unit]}`}${g.rx.each ? ' each side' : ''}${load}`;
  }
  if (g.program) return `${esc(g.scheme.name)}: ${g.weights.every((w) => w === g.weights[0]) ? `${g.sets} × ${g.fill[0]} at <b>${fmtW(g.weight)}</b>` : g.weights.map((w, i) => `${g.fill[i]}${g.open && i === g.sets - 1 ? '+' : ''} × <b>${showW(w)}</b>`).join(', ') + ' ' + U()}`;
  const load = g.weight != null ? ` at <b>${fmtW(g.weight)}</b>${g.e.type === 'assist' ? ' help' : ''}` : '';
  return `${g.sets > 1 || g.unit === 'reps' ? g.sets + ' × ' : ''}${g.min}–${g.max} ${UNIT[g.unit]}${load}`;
}

// ---------- data ----------
let saveFailed = false;
// Test mode (Dev tab): the app runs on a copy that is never saved, and its clock can jump ahead.
const clock = Date.now.bind(Date);
let real = null, jump = 0;
function testMode(on) {
  if (on && !real) { real = data; data = structuredClone(data); } else if (!on && real) { data = real; real = null; jump = 0; Date.now = clock; rebuild(); recalc(); keepAwake(); }
}
function persist() {
  if (real) return;
  cloud.touch();
  save(data).then(() => { saveFailed = false; }).catch(() => {
    if (!saveFailed) toast('Could not save on this device. Export a backup in Settings.');
    saveFailed = true;
  });
}
// The optional account: a copy of the data online (js/account.js).
const cloud = createAccount({ store: accountStore, app: {
  paused: () => !!real,
  read: () => (real || !data.onboarded ? null : data),
  check: (d) => { if (!(d.v <= DATA_VERSION)) throw Object.assign(new Error('newer'), { code: 'NEWER' }); return readBackup(JSON.stringify({ app: 'ironvolt', data: d }), createEngine()); },
  card: (name = data.profile.board) => (real || !data.onboarded ? undefined : name ? boardCard(name, state.player.level, weekStart(Date.now()), state.weeks[weekKey(Date.now())]?.score || 0) : null),
  apply: (next) => {
    const old = data, here = data.onboarded ? route().name : 'home';
    if (real || (data.onboarded && here !== 'account' && document.activeElement?.matches('input,textarea,select'))) return false; // not while typing
    try {
      data = { ...(next || freshData(createEngine())), active: next ? old.active : null, seenDay: old.seenDay, sessionsAtBackup: old.sessionsAtBackup }; rebuild(); recalc();
      stack = here === 'home' || !['quests', 'scores', 'body', 'live', 'settings', 'account', 'workouts'].includes(here) ? [{ name: 'home' }] : [{ name: 'home' }, { name: here }];
      render(true);
    } catch { data = old; rebuild(); recalc(); render(true); throw new Error('The online copy could not be read.'); }
    persist(); warmImages(); return true;
  },
  keep: () => keepSafe(),
  ask: (mine, theirs, from) => {
    const other = from ? `<p class="dim">The workouts on this phone come from another account, <b>${esc(from)}</b>.</p>` : '', note = '<p class="dim small">An account has only one character. A safety copy of this phone is kept: find it in Settings, Account.</p>';
    if (!theirs) return sheet('Start this new account from zero?', `${other}${progress('This phone', mine)}${note}`, [['online', 'Start from zero', 'big'], ['both', 'Copy these workouts into it'], ['', 'Cancel', 'text']]);
    return sheet('Which progress do you keep?', `${other || '<p class="dim">Your account and this phone both have workouts.</p>'}${progress('Your account', theirs)}${progress('This phone', mine)}${progress('Put together', together(mine, theirs))}${note}`,
      from ? [['online', 'Use only my account', 'big'], ['both', 'Put them together'], ['', 'Cancel', 'text']] : [['both', 'Put them together', 'big'], ['online', 'Use only my account'], ['', 'Cancel', 'text']]);
  },
  changed: () => {
    if (cloud.status.state === 'signin' && data.onboarded && route().name === 'account' && !$('#auth')) return render(true); // the form is needed now
    const el = $('#cloud'); if (el) el.innerHTML = cloudLine(); const m = $('#mail'); if (m) m.innerHTML = mailNote(); },
} });
// What a set of data is worth, in one line. Used to compare before choosing.
function progress(title, d) {
  let level = 1; try { level = createEngine(d.tuning, d.custom).derive(d).player.level; } catch { /* shown as level 1 */ }
  const last = Math.max(0, ...d.sessions.map((s) => s.end));
  return `<div class="rankrow"><span class="grow"><b>${title}</b><small class="dim">${d.profile?.name ? `${esc(d.profile.name)}, ` : ''}${plural(d.sessions.length, 'workout')}${last ? `, last on ${date(last)}` : ''}</small></span>${lvl(level)}</div>`;
}
// The safety copy: this phone just before its data was replaced.
let safe = null;
async function keepSafe() { if (!real && data.sessions.length) { const copy = { at: Date.now(), data: structuredClone(data) }; await safeStore.set(copy); safe = copy; } }
const safeCard = () => (safe ? `<section class="card"><div><h3>Safety copy</h3><p class="dim small">This phone before it was replaced, ${ago(safe.at)}.</p></div>${progress('Safety copy', safe.data)}<div class="two">${btn('safeBack', 'Get it back', 'line')}${btn('safeDrop', 'Delete it', 'line danger')}</div></section>` : '');
const ago = (t) => (Date.now() - t < 9e4 ? 'just now' : `${dayKey(t) === dayKey(Date.now()) ? 'today' : date(t)} at ${new Date(t).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}`);
const mailNote = () => (cloud.unconfirmed ? `<section class="card"><h3>Confirm your email</h3><p class="dim small">Open the link sent to <b>${esc(cloud.email)}</b>. If you forget your password, this address is the only way back in.</p>${btn('confirmMail', 'Send the link again', 'line')}</section>` : '');
const mailHelp = `<ul class="dim small"><li>It can take a few minutes.</li><li>Look in the <b>spam folder</b>. The sender is ${MAIL_FROM}</li>`;
function cloudLine() {
  const { state: st, error } = cloud.status, last = cloud.at ? `Last copy ${ago(cloud.at)}.` : '';
  return st === 'busy' ? 'Copying…' : st === 'ok' ? `<b class="accent">Saved online.</b> ${last}` : st === 'signin' || st === 'update' ? `<b class="bad">${error}</b>` : `${error || 'Waiting for internet.'} ${last}`;
}
// The leaderboard of everyone who joined. Kept one minute, so moving between pages does not ask again.
let boardTab = 'all', world = { at: 0, busy: false };
async function loadBoard(again) {
  if (world.busy || (!again && Date.now() - world.at < 6e4)) return;
  world.busy = true;
  try { await cloud.sync().catch(() => {}); world = { at: Date.now(), busy: true, ...(await cloud.board(weekStart(Date.now()))) }; } catch (e) { world = { at: Date.now(), busy: true, error: e.code === 'PERMISSION_DENIED' ? 'The leaderboard is not open yet.' : e.code ? e.message : 'The leaderboard could not be read.' }; }
  world.busy = false;
  if (cloud.status.taken && $('#board')) return render(true);
  const el = $('#board'); if (el) el.innerHTML = boardList();
}
const rankRow = (place, name, text, score, more = '', me = false) => `<div class="rankrow ${me ? 'me' : ''}"><b class="pos">${place}</b><span class="grow"><b>${esc(name)}</b><small class="dim">${esc(text)}</small></span><b>${score}</b>${more}</div>`;
function boardList() {
  if (world.error) return `<p class="dim">${world.error}</p>${btn('boardAgain', 'Try again', 'line')}`;
  if (!world.rows) return '<p class="dim">Loading…</p>';
  const mine = world.place ? rankRow(world.place, data.profile.board, `You, level ${state.player.level}`, state.weeks[weekKey(Date.now())]?.score || 0, '', true) : '';
  return `${world.rows.map((r, i) => rankRow(i + 1, r.n, `${r.me ? 'You, level' : 'Level'} ${r.l}`, r.s, '', r.me)).join('')}${mine}<p class="dim small">${plural(world.all, 'player')} joined. Everyone starts again at 0 on Monday.</p>`;
}
function boardAll() {
  if (real) return '<p class="dim">Stop the test mode to see it.</p>';
  if (!cloud.on || cloud.status.state === 'signin') return `<p class="dim">Compare your week with everyone who joined.</p>${btn('go', cloud.on ? 'Sign in again' : 'Create a free account', 'line on', 'data-to="account"')}`;
  if (!data.profile.board) return `<p class="dim">Compare your week with everyone who joined. They see only your nickname, your level and your points of the week.</p>${btn('boardJoin', 'Join the leaderboard', 'line on')}`;
  if (cloud.status.taken) return `<p><b class="bad">${esc(cloud.status.taken)} is already taken.</b> Choose another nickname to appear here.</p>${btn('boardEdit', 'Choose a nickname', 'line on')}`;
  return `<div id="board" aria-live="polite">${boardList()}</div>${btn('boardEdit', 'Nickname or leave', 'text small')}`;
}
function rebuild() {
  try { E = createEngine(data?.tuning, data?.custom); } catch { E = createEngine({}, data?.custom); }
}
const recalc = () => { E.syncWeeks(data); state = E.derive(data); if (data.onboarded && E.prepareWeek(data, state)) { persist(); state = E.derive(data); } setFigure(data.profile.sex); setBody(data.profile.sex); setTheme(data.settings.theme); };
const changed = () => { persist(); recalc(); };
const getWorkout = (id) => data.workouts.find((w) => w.id === id);
const getSplit = (id) => data.routines.find((r) => r.id === id);
// During a workout, item.sets holds the sets themselves: use the planned number instead.
const suggestion = (item) => E.suggest(item.ex, { scheme: item.scheme, sets: Array.isArray(item.sets) ? item.planned : item.sets, rx: item.rx }, state, data.settings);

// ---------- small components ----------
// Our own art: move.webp is the animated repetition, 1.webp its still picture.
const ownFrame = (id, name) => `img/ex/${encodeURIComponent(id)}/${name}.webp`;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const img = (e, frame = 1, cls = 'thumb') => {
  const fallback = exerciseMap(e);
  if (e.own) { // our own pixel art: twice its size, sharp pixels, on the big picture
    const [w, h] = e.own.size, big = cls === 'photo', size = big ? ` width="${w * 2}" height="${h * 2}" style="width:${w * 2}px"` : '';
    return `<span class="${cls}"><img class="px" loading="lazy" alt="" src="${ownFrame(e.id, big && !still() ? 'move' : 1)}"${size}><span class="alt">${fallback}</span></span>`;
  }
  return !e.art
    ? `<span class="${cls}">${fallback}</span>`
    : `<span class="${cls}"><img crossorigin="anonymous" loading="lazy" alt="" src="${IMAGE_BASE}${encodeURIComponent(e.id)}/frame-${frame}.svg"><span class="alt">${fallback}</span></span>`;
};
const bar = (v, color, cls = '') => `<span class="bar ${cls}" style="--v:${Math.min(1, Math.max(0, v || 0))};--c:${color}"><i></i></span>`;
const lvl = (n) => `<span class="lvl">LV ${n}</span>`;
const btn = (a, label, cls = '', attrs = '') => `<button class="${cls}" data-a="${a}" ${attrs}>${label}</button>`;
const exLevel = (id) => E.level(state.ex[id]?.xp || 0, E.getEx(id).curve).level;
const head = (title, right = '') => `<header class="top">${btn('back', icon('back'), 'round', 'aria-label="Back"')}<h1>${title}</h1>${right || '<span class="round ghost"></span>'}</header>`;
// The bottom bar: Home is the big circle in the middle. Workouts opens from the top of Home, the developer panel from Settings.
const tabs = (on) => `<nav class="tabs">${[['quests', 'target', 'Quests'], ['home', 'home', 'Home'], ['body', 'body', 'Body']]
  .map(([id, ic, t]) => btn('tab', `<i>${icon(ic, id === 'home' ? 32 : 24)}</i><span>${t}</span>`, `${id === 'home' ? 'center' : ''} ${on === id ? 'on' : ''}`, `data-to="${id}"${on === id ? ' aria-current="page"' : ''}`)).join('')}</nav>`;

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}
// Bottom sheet. Resolves with the value of the tapped choice, or null.
let closeSheet = null;
function sheet(title, body, choices, check) {
  closeSheet?.(null); $('#toast').classList.remove('on');
  const el = $('#sheet');
  el.innerHTML = `<div class="shade" data-v=""></div><div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body}
    <div class="col">${choices.map(([v, label, cls = 'line']) => `<button class="${cls}" data-v="${v}">${label}</button>`).join('')}</div></div>`;
  el.className = 'on';
  return new Promise((res) => {
    closeSheet = (v) => { closeSheet = null; el.className = ''; res(v); };
    el.onclick = (ev) => { const b = ev.target.closest('[data-v]'); if (b && !(b.dataset.v && check && !check())) closeSheet(b.dataset.v || null); };
  });
}

// ---------- today ----------
const todaysSessions = () => state.sessions.filter((s) => dayKey(s.end) === dayKey(Date.now()));
const planItems = (w) => w.items.filter((i) => E.getEx(i.ex)).map((i) => ({ ex: i.ex, planned: i.sets || E.schemeOf(i, E.getEx(i.ex)).sets, sets: [] }));
// Planned and finished sets per muscle: today's sessions and what is still planned today. On a rest day, the next workout.
function today() {
  const items = todaysSessions().flatMap((s) => s.items);
  if (data.active) items.push(...data.active.items);
  const finished = items.length > 0;
  const left = E.planned(data, Date.now()).filter((p) => !p.session && p.workout.id !== data.active?.workoutId && (!E.moves(p.split) || p.split.id !== data.active?.routineId));
  left.forEach((p) => items.push(...planItems(p.workout)));
  const rest = !items.length;
  if (rest) { const n = E.nextUp(data); if (n) items.push(...planItems(n.workout)); }
  const t = E.tally(items, 'bars');
  const planned = Object.values(t).reduce((a, m) => a + m.planned, 0);
  const done = Object.values(t).reduce((a, m) => a + Math.min(m.done, m.planned), 0);
  return { t, items, finished, rest, share: planned ? done / planned : 0 };
}
// The 21 muscles and cardio, with the color of their level. from: state, or the levels before or after a workout.
const levelList = (from) => [...PART_GROUPS.flatMap(([, ids]) => ids).map((id) => ({ ...from.parts[id], id, name: PARTS[id].name, color: from.parts[id].xp > 0 ? tierOf(from.parts[id].level)[1] : 'var(--dim)' })), { ...from.parts.cardio, id: 'cardio', name: MUSCLES.cardio.name, color: MUSCLES.cardio.color }];
const levelCell = (m, right, note = '', cls = '') => `<div class="lcell"><div class="between"><span>${m.name}</span><b style="color:${m.color}">${right}</b></div>${bar(m.progress, m.color, cls)}${note}</div>`;
const todayMap = (items, cls) => bodyMap(Object.fromEntries(Object.entries(E.tally(items, 'parts')).map(([m, v]) => [m, v.planned ? v.done / v.planned : v.done ? 1 : null])), cls);
let allBars = false; // the long list: 6 muscles, then a button for the others
// How much of the sets planned for each muscle is done, the muscles with the most work first. Over 100%: more than planned. Extra: not planned at all.
function todayBars(t) {
  const keys = Object.keys(MUSCLES).flatMap((m) => (E.T.splitBars.includes(m) ? Object.keys(PARTS).filter((p) => PARTS[p].bar === m) : m)).filter((m) => t[m] && (t[m].planned || t[m].done)).sort((a, b) => t[b].planned - t[a].planned), long = keys.length > 7, shown = long && !allBars ? keys.slice(0, 6) : keys;
  return `<div class="today-bars">${shown.map((m) => {
    const { planned, done } = t[m], full = planned ? done >= planned : true;
    return `<div class="row ${full ? 'full' : ''}"><span class="name">${(MUSCLES[m] || PARTS[m]).name}</span>${bar(planned ? done / planned : 1, THEME.accent)}<span class="n">${planned ? `${Math.round(done / planned * 100)}%` : 'Extra'}</span></div>`;
  }).join('')}${long ? btn('allBars', allBars ? 'Show less' : `${keys.length - 6} more`, 'text small') : ''}</div>`;
}

// ---------- run (rogue-like) ----------
const KIND = { safe: 'Safe', work: 'Work', hard: 'Hard' };
const cardOf = (c) => { const p = c && E.T.perks.find((x) => x.id === c.id), e = p && c.ex && E.getEx(c.ex); return p && { ...p, name: e ? p.names?.[PARTS[e.main[0]]?.bar] || p.name : p.name, text: p.text.replace('{exercise}', e?.name || 'one exercise') }; };
const cardChip = (c) => { const p = cardOf(c); return p ? `<span class="chip perk ${p.kind}">${icon(p.icon, 15)}${esc(p.name)}: ${esc(p.text)}${p.xp ? ` <b>+${p.xp}</b>` : ''}</span>` : ''; };
// The goal of a boss in a few words. plain: for the pixel letters of the entrance.
function bossGoalText(g, plain) {
  const e = E.getEx(g.ex), x = plain ? 'x' : '×', w = g.w ? `${fmtW(g.w)}${e.type === 'assist' ? ' help' : ''} ` : '';
  const what = g.total ? `${w}${w ? 'for ' : ''}${g.total} reps in ${g.sets} sets` : g.s ? `${w}${e.type === 'cardio' ? `${num(g.s / 60, 0)} min` : fmtSec(g.s)}` : w ? `${w}${x} ${g.r}` : `${g.r} reps`;
  return plain ? `${e.name} ${what}`.toUpperCase().replace(/[^A-Z0-9 .:!?'-]/g, ' ').replace(/ +/g, ' ') : `<b>${esc(e.name)}</b>, ${what}`;
}
const BOSS_WHY = { test: 'Your one-rep max went up. Time to prove it.', reps: 'A little more than last time.', volume: 'No record for weeks. More work breaks the wall.', endurance: 'Longer than last time.', comeback: 'An easy one, to get back on track.', harder: 'You are ready for a harder version.', revanche: 'You have not done this one for weeks. Take it back.' };
// The boss stays a mystery until the fight: its name shows once FIGHT is tapped, or the fight is over.
const MYSTERY = 'Mystery Boss';
const met = () => !!data.active?.items.some((i) => i.boss && i.met);
const bossName = (g, seen) => esc(seen ? g.name : MYSTERY);
const tries = (g) => (g.total || E.getEx(g.ex).type === 'cardio' ? 'One try.' : `${E.T.boss.tries} tries.`);
const bossOn = (p) => (p ? E.bossFor(data, state, p.workout.id, p.due) : null);
// The boss of the week, for Home and Quests.
function weekBoss() {
  const b = state.week.boss, f = state.week.fight;
  if (f) return { ...f, seen: true, when: f.win ? 'Defeated' : 'It won this time' };
  const g = b && E.bossGoal(b, data, state), key = dayKey(Date.now()), n = b && Math.round((new Date(`${b.due}T12:00`) - new Date(`${key}T12:00`)) / 864e5);
  return g && { ...g, seen: met(), when: n >= 0 ? inDays(n) : 'next time you do it' };
}

// ---------- splits and their week circles ----------
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayHead = () => `<div class="week heads" aria-hidden="true">${DAYS.map((d, i) => `<span class="${i === dayOf(Date.now()) ? 'today' : ''}">${d[0]}</span>`).join('')}</div>`;
// The look of a circle tells the type of workout, its letter is the place in the split (a number looked like a number of workouts).
const dot = (w, label, cls = '') => { const k = KINDS[E.kind(w)]; return `<span class="dot ${k.look} ${cls}" style="--c:${k.color}">${label}</span>`; };
const letterAt = (n) => (n < 0 ? '' : n < 26 ? String.fromCharCode(65 + n) : String(n + 1));
const multi = (s) => s?.weeks?.length > 1;
const weekIds = (days) => [...new Set(days.filter(Boolean))];
// In a split of several weeks, the letters start again each week.
const letterOf = (s, id) => { const wk = multi(s) && (s.weeks.find((x) => x.includes(id)) || s.days); return letterAt(wk ? weekIds(wk).indexOf(id) : s.workouts.indexOf(id)); };
const splitDays = (s) => s.days.filter((id) => getWorkout(id)).length;
const lockMark = (s) => (s.fixed ? `<span class="locked" title="Locked days">${icon('lock', 15)}</span>` : '');
const daysText = (s) => { const n = splitDays(s), wk = !multi(s) ? '' : E.waiting(s) ? ', starts Monday' : `, week ${E.weekNo(s) + 1} of ${s.weeks.length}`; return (n && n < s.want && data.plan.includes(s.id) ? `${n} of ${s.want} days a week` : n ? `${plural(n, 'day')} a week` : 'No day planned yet') + wk; };
// Days a week on a scale, then the days themselves. days: 7 true or false. attrs: what the actions need to find them.
const pickedDays = (days, attrs) => `<div class="week">${days.map((on, i) => btn('pickDay', `<span class="dot pick ${on ? 'on' : ''}">${DAYS[i][0]}</span>`, 'cell', `data-day="${i}" ${attrs} aria-pressed="${!!on}" aria-label="${DAYS[i]}"`)).join('')}</div>`;
const dayCount = (n) => `<b class="num">${n}</b> ${n === 1 ? 'day' : 'days'} a week`;
const dayPicker = (days, attrs = '') => { const n = days.filter(Boolean).length; return `<div class="daypick"><p class="count">${dayCount(n)}</p>
  <div class="range"><input type="range" min="1" max="7" step="1" value="${n}" style="--p:${(n - 1) / 6}" data-i="dayScale" data-c="dayScale" ${attrs} aria-label="Days a week"><div aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7].map((i) => `<i>${i}</i>`).join('')}</div></div>
  <div class="picked">${pickedDays(days, attrs)}</div></div>`; };
const attrsOf = (d) => (d.free ? 'data-free="1"' : d.id ? `data-id="${d.id}"` : '');
// Moving the scale: the usual days for this number, or one day more or less around the days chosen by hand.
function scaleDays(days, n) {
  const usual = (k) => [0, 1, 2, 3, 4, 5, 6].map((i) => spread(k).includes(i)), count = (l) => l.filter(Boolean).length, rest = (l, i) => Math.min(...[1, 2, 3, 4, 5, 6, 7].flatMap((k) => (k === 7 || l[(i + k) % 7] || l[(i - k + 7) % 7] ? [k] : [])));
  let out = days.map(Boolean);
  if (!count(out) || out.join() === usual(count(out)).join()) return usual(n);
  while (count(out) < n) { const i = [0, 1, 2, 3, 4, 5, 6].filter((x) => !out[x]).reduce((a, b) => (rest(out, b) > rest(out, a) ? b : a)); out[i] = true; }
  while (count(out) > n) { const i = [0, 1, 2, 3, 4, 5, 6].filter((x) => out[x]).reduce((a, b) => (rest(out, b) <= rest(out, a) ? b : a)); out[i] = false; }
  return out;
}
// Where the picked days are kept: the first launch, or a split.
const daysOf = (d) => (d.free ? freeDays(data) : d.id ? getSplit(d.id).days.map(Boolean) : [...intro.days]);
function setDays(d, days) { if (d.free) { data.profile.free = days; return; } if (!d.id) { intro.days = days; return; } const s = getSplit(d.id); s.days = days; refill(s, getWorkout); }
const dayNames = (days) => days.map((x, i) => x && DAYS[i].slice(0, 3)).filter(Boolean).join(', ');
// After the days of one split changed (or the days free, without s): the other splits make room. keep: its days do not move. Returns what moved.
function makeRoom(s, keep) {
  if (s && !s.fixed) s.want = s.days.filter(Boolean).length || undefined;
  if (s && !data.plan.includes(s.id)) return '';
  const was = new Map(E.followed(data).map((x) => [x, dayNames(x.days)])), f = fit(data);
  if (f.need > f.room && s) data.profile.free = moreDays(freeDays(data), f.need);
  arrange(data, E, { keep: s && keep ? [s.id] : [] });
  return [...was].filter(([x, t]) => x !== s && dayNames(x.days) !== t).map(([x]) => `${x.name}: ${dayNames(x.days) || 'no day left'}.`).join(' ');
}
// Shares the week between these splits. Too many workouts for the days: the user chooses. False: cancelled.
async function fitPlan(plan = data.plan) {
  const next = { ...data, plan, profile: { ...data.profile } }, f = fit(next);
  if (f.need > f.room) {
    const n = Math.min(7, f.need), trial = (free) => { const d = { ...next, profile: { ...next.profile, free }, routines: JSON.parse(JSON.stringify(data.routines)) }; unstack(d); arrange(d, E); return E.followed(d).map((s) => `${esc(s.name)} ${s.days.filter(Boolean).length}`).join(', '); };
    const c = await sheet(`${f.need} workouts, ${plural(f.room, 'day')}`, `<p class="dim">${f.need > 7 ? 'They do not all fit in one week, so each split gets fewer days. Its workouts still come in order.' : `You train ${plural(f.room, 'day')} a week, and these splits want ${f.need}. What do you prefer?`}</p>`, [
      ...(f.room < 7 ? [['more', `<b>Train ${n} days a week</b><small>${trial(moreDays(freeDays(next), n))}</small>`, 'line row stack on']] : []),
      ...(f.room >= f.least ? [['share', `<b>Keep my ${plural(f.room, 'day')}</b><small>${trial(freeDays(next))}</small>`, 'line row stack']] : []), ['', 'Cancel', 'text dim center']]);
    if (!c) return false;
    data.profile.free = c === 'more' ? moreDays(freeDays(next), n) : freeDays(next);
  }
  data.plan = plan; unstack(data); arrange(data, E); changed(); render(true);
  return true;
}
// A split of several weeks: how much of it is done.
const progressBar = (s) => { if (!multi(s)) return ''; const p = E.progress(data, s); return `<span class="prog"><span class="between"><span class="dim small">${p.done} of ${plural(p.total, 'workout')} done</span><b class="small">${p.total ? Math.floor((p.done / p.total) * 100) : 0}%</b></span>${bar(p.done / (p.total || 1), THEME.accent)}</span>`; };
const underway = (s) => multi(s) && !E.waiting(s) && (E.weekNo(s) > 0 || E.progress(data, s).done > 0);
// Continue, or start again at week 1? Returns '' (cancelled), 'on' or 'again'. Starting again is done here, saving is up to the caller.
async function askStart(s, on) {
  const now = Date.now(), t = dayOf(now), p = E.progress(data, s);
  const c = await sheet(on ? `Continue ${s.name}?` : 'Start again at week 1?', `<p class="dim">${p.done} of ${plural(p.total, 'workout')} done, week ${E.weekNo(s) + 1} of ${s.weeks.length}.</p><p class="dim small">Starting again puts the bar back to 0. Your history, your levels and the changes you made to the weeks stay.</p>`, [
    ...(on ? [['on', `Continue at week ${E.weekNo(s) + 1}`, 'big']] : []), ['now', `Start at week 1${t ? ', now' : ''}`, on ? 'line' : 'big'], ...(t ? [['monday', 'Start at week 1, next Monday', 'line']] : []), ['', 'Cancel', 'text dim center']]);
  if (!c || c === 'on') return c || '';
  E.syncWeeks(data); E.restart(s, c === 'monday' ? weekStart(now) + 7.5 * DAY : now); E.syncWeeks(data);
  return 'again';
}
const startText = (s) => `${s.name}: week 1 starts ${E.waiting(s) ? 'on Monday' : 'now'}.`;
const circles = (s) => `<div class="week" role="img" aria-label="${esc(s.days.map((id, i) => getWorkout(id) && `${DAYS[i]}: ${getWorkout(id).name}`).filter(Boolean).join(', ') || 'No day planned yet')}">${s.days.map((id) => { const w = getWorkout(id); return w ? dot(w, letterOf(s, id)) : '<span class="dot off"></span>'; }).join('')}</div>`;
const splitNames = (s) => (multi(s) ? weekIds(s.days) : s.workouts).map((id) => getWorkout(id)).filter(Boolean).map((w) => { const l = letterOf(s, w.id); return `<span class="tag" style="--c:${KINDS[E.kind(w)].color}"><b>${l}</b>${esc(w.name.replace(new RegExp(` ${l}$`), ''))}</span>`; }).join(s.fixed ? '' : '<i aria-hidden="true">›</i>') || '<span>No workouts yet</span>';
// The label of a split: its level, or the level of its program.
const levelOf = (s) => (s.program ? PROGRAMS.find((P) => P.id === s.program)?.level : hasLevels(s) ? s.level : null);
const levelTag = (level) => (level ? `<span class="lvtag ${level}">${EXPERIENCE[level].name}</span>` : '');
const splitBody = (s, right) => `<span class="between"><b class="name">${esc(s.name)} ${lockMark(s)} ${levelTag(levelOf(s))}</b>${right}</span>${progressBar(s)}${dayHead()}${circles(s)}<span class="names">${splitNames(s)}</span>`;
// ---------- experience: of the user (first weights), and of each ready-made split (levels.js) ----------
const levelSeg = (action, now, attrs = '') => `<div class="seg lv">${Object.entries(EXPERIENCE).map(([id, x]) => btn(action, x.name, now === id ? 'on' : '', `data-level="${id}" ${attrs} aria-pressed="${now === id}"`)).join('')}</div>`;
// The lifts of someone of this level, in weight when the body weight is known.
function levelLifts(level) {
  const bw = data.settings.bodyweight, per = U() === 'lb' ? 10 : 5, show = (t) => (bw ? t.replace(/[\d.]+/g, (x) => Math.round(x * bw / E.unitKg(U()) / per) * per) + ' ' + U() : t);
  const [s, b, d] = EXPERIENCE[level].lifts[data.profile.sex === 'f' ? 'f' : 'm'].map(show);
  return `Usual best lifts: squat ${s}, bench ${b}, deadlift ${d}${bw ? '' : ' × your body weight'}.`;
}
const levelText = (level) => `<p class="small"><b>${EXPERIENCE[level].text}.</b> ${EXPERIENCE[level].about}</p><p class="dim small">${levelLifts(level)}</p>`;
// What a split looks like at this level. Nothing changes before the button.
async function askLevel(s, level, choices) {
  const x = EXPERIENCE[level], keep = choices && s.level === level, list = keep ? s.workouts.map(getWorkout).filter(Boolean) : versionOf(s.id, level, E, data.profile), n = levelDays(s.id, level), now = splitDays(s), on = data.plan.includes(s.id), days = on && !s.fixed && now !== n;
  const line = (i) => { const e = E.getEx(i.ex), c = E.schemeOf(i, e); return `${esc(e.name)} <span class="dim">${i.sets || c.sets} × ${c.min}–${c.max}${c.unit === 'reps' ? '' : ' ' + c.unit}</span>`; };
  return sheet(`${s.name}, ${x.name}`, `${levelText(level)}${list.map((w) => `<div class="lvw"><b>${esc(w.name)}</b><small>${w.items.map(line).join('<br>')}</small></div>`).join('')}
    <p class="dim small">Made for ${plural(n, 'day')} a week.${s.fixed && now < list.length ? ' It has more workouts than your locked days, so they will follow their order instead.' : ''}</p>
    ${keep || !s.workouts.length || (s.level === level && !changedByHand(data, s, E)) ? '' : `<div class="note">${icon('info', 18)}<span>${changedByHand(data, s, E) ? `This replaces the exercises now in ${esc(s.name)}, with the changes you made.` : `This replaces the exercises now in ${esc(s.name)}.`} Your history and your weights stay.</span></div>`}`,
  choices || [...(days ? [['days', `Use it, ${plural(n, 'day')} a week`, 'big']] : []), ['ok', days ? `Use it, keep ${plural(now, 'day')}` : 'Use this level', days ? 'line' : 'big'], ['', 'Cancel', 'text dim center']]);
}
const levelRow = (s) => (hasLevels(s) ? `<div class="col lvrow"><span class="dim small">Level${s.level ? '' : ': choose one to get its workouts'}</span>${levelSeg('splitLevel', s.level, `data-id="${s.id}"`)}</div>` : '');
const pickSplits = () => data.routines.map((s) => { const on = data.plan.includes(s.id);
  const n = splitDays(s), pick = btn('follow', splitBody(s, `<span class="dim small">${daysText(s)}</span><span class="mark">${icon(on ? 'check' : 'plus', 20)}</span>`), on ? '' : 'card splitcard', `data-id="${s.id}" aria-pressed="${on}"`);
  return !on ? pick : `<section class="card splitcard on">${pick}${s.fixed || !n ? '' : `<div class="between"><span class="dim small">Days a week</span>${stepper('perWeek', n, `data-id="${s.id}"`, `One day less of ${esc(s.name)}`, `One day more of ${esc(s.name)}`, n < 2)}</div>`}${levelRow(s)}</section>`; }).join('');
// The planned week, one line a day. Tap a workout, then a day: they change places.
function myWeek() {
  const week = E.typical(data), m = route().move, f = fit(data), twice = clashes(data), free = freeDays(data);
  const row = (i, p) => { const on = m && p && m.day === i && m.split === p.split.id;
    return btn('moveDay', `<span class="d">${DAYS[i].slice(0, 3)}</span>${p ? `${dot(p.workout, letterOf(p.split, p.workout.id))}<span class="grow"><b>${esc(p.workout.name)}</b><small>${esc(p.split.name)} ${lockMark(p.split)}</small></span>` : `<span class="dot off"></span><span class="grow dim">${free[i] ? 'Rest' : 'Not available'}</span>`}${m && !on ? icon('swap', 18) : ''}`, `day ${on ? 'on' : ''}`, `data-day="${i}" data-split="${p?.split.id || ''}" aria-pressed="${!!on}" ${p || m ? '' : 'disabled'}`); };
  return `<section class="card"><div class="between"><h3>My week</h3>${btn('arrange', `${icon('bolt', 18)} Arrange`, 'line fit')}</div>
    <p class="dim small">${m ? `Now tap the day for <b class="accent">${esc(getWorkout(getSplit(m.split).days[m.day]).name)}</b>.` : 'To change a day, tap a workout, then the day you want.'}</p>
    ${twice.length ? `<div class="note warn">${icon('info', 20)}<span>Two workouts on ${twice.map((i) => DAYS[i]).join(', ')}. Tap Arrange to spread them.</span></div>` : f.need > f.room ? `<div class="note">${icon('info', 20)}<span>Your splits want ${f.need} days and you have ${f.room}, so they share them.</span></div>` : ''}
    <div class="days">${week.map((l, i) => (l.length ? l.map((p) => row(i, p)).join('') : row(i))).join('')}</div></section>`;
}
const legend = () => `<div class="legend">${Object.values(KINDS).map((k) => `<span><i class="dot ${k.look}" style="--c:${k.color}"></i>${k.name}</span>`).join('')}</div>`;
// The week as 7 colors, null for a rest day.
const weekColors = () => E.typical(data).map((l) => (l.length ? KINDS[E.kind(l[0].workout)].color : null));
const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `${n > 6 ? 'next' : 'on'} ${DAYS[(dayOf(Date.now()) + n) % 7]}`);
// A flexible split can always be trained earlier than its next day.
const whenNext = (n) => `${inDays(n.inDays)}${n.inDays && E.moves(n.split) ? ' or sooner' : ''}`;
// Home: the splits followed now, on one scale with an arrow on today.
let arrowFrom = null;
function splitBoard() {
  const now = Date.now(), t = dayOf(now), key = dayKey(now), list = E.followed(data);
  if (data.seenDay !== key) { arrowFrom = data.seenDay && t ? t - 1 : null; data.seenDay = key; persist(); } // a new day: the arrow moves
  const from = arrowFrom; arrowFrom = null;
  const row = (s) => { const week = E.week(data, now, [s]), gone = E.missed(data, s, now);
    return `<div class="srow"><div class="between"><b>${esc(s.name)} ${lockMark(s)}</b><span class="dim small">${daysText(s)}</span></div>${progressBar(s)}<div class="week">${week.map(([p], i) => {
      const g = gone[i]; // a day that went by: its workout moved on, the letter stays, faded
      if (!p) return g ? btn('openDay', dot(g, letterOf(s, g.id), 'missed'), 'cell', `data-id="${g.id}" data-split="${s.id}" aria-label="${DAYS[i]}: ${esc(g.name)}, ${esc(s.name)}, not done"`) : '<span class="dot off"></span>';
      const st = p.session ? 'done' : i < t ? 'missed' : '', n = letterOf(s, p.workout.id);
      return btn('openDay', dot(p.workout, p.session ? icon('check', 18) : n, st), 'cell', `data-id="${p.workout.id}" data-split="${s.id}" data-due="${p.due}" data-session="${p.session?.id || ''}" aria-label="${DAYS[i]}: ${esc(p.workout.name)}, ${esc(s.name)}${p.session ? ', done' : st ? ', not done' : i === t ? ', today' : ''}"`);
    }).join('')}</div></div>`; };
  return `<section class="card"><div class="between"><h3>My splits</h3>${btn('go', `${icon('swap', 18)} Change`, 'line fit', 'data-to="plan" aria-label="Change my splits"')}</div>
    ${list.length ? `<div class="board" style="--t:${t}">${dayHead()}<div class="scale ${from == null ? '' : 'slide'}" style="--from:${from ?? t}" aria-hidden="true"><i></i><span></span></div>${list.map(row).join('')}</div>${clashes(data).length ? `<div class="note warn">${icon('info', 20)}<span>Some days have two workouts.</span>${btn('arrange', 'Arrange', 'text')}</div>` : ''}` : '<p class="dim">Choose the splits you want to follow.</p>'}</section>`;
}

// ---------- screens ----------
const V = {};

// ---------- first launch: poster, character, goals, plan ----------
const FIRST_DAYS = [true, false, true, false, true, false, false];
const intro = { step: 'poster', goals: [], days: FIRST_DAYS, experience: 'noob', gear: [] };
const FIRST_BW = { kg: 75, lb: 165 };
const unitSeg = () => `<div class="seg">${['kg', 'lb'].map((u) => btn('unit', u, U() === u ? 'on' : '', `data-u="${u}" aria-pressed="${U() === u}"`)).join('')}</div>`;
const sexSeg = () => `<div class="seg">${[['m', 'Man'], ['f', 'Woman']].map(([k, n]) => btn('sex', n, data.profile.sex === k ? 'on' : '', `data-k="${k}" aria-pressed="${data.profile.sex === k}"`)).join('')}</div>`;
const introHead = (n, to) => `<header class="top">${btn('introTo', icon('back'), 'round', `data-to="${to}" aria-label="Back"`)}<div class="steps" role="img" aria-label="Step ${n} of 4">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div><span class="round ghost"></span></header>`;
const INTRO = {
  poster: () => `<main class="poster"><canvas aria-hidden="true"></canvas>
    <div class="title"><h1>${APP.name}</h1><p>Your body is the character.</p></div>
    ${navigator.standalone === false ? btn('install', `${icon('addhome')} ADD TO HOME SCREEN`, 'big alt') : ''}
    ${btn('introDive', 'START', 'big')}
    <div class="two">${btn('introTo', 'I have an account', 'text dim', 'data-to="account"')}<label class="text dim filebtn center">I have a backup<input type="file" accept=".json,application/json" data-c="import"></label></div></main>`,
  account: () => `<header class="top">${btn('introTo', icon('back'), 'round', 'data-to="poster" aria-label="Back"')}<h1>Sign in</h1><span class="round ghost"></span></header><main><section class="card"><p class="dim small">Get back the workouts and levels of your account.</p>${signForm('sign')}</section><p class="dim small center">No account yet? Tap START first, then create one in Settings.</p></main>`,
  character: () => `${introHead(1, 'poster')}<main class="intro ${intro.fresh ? 'in' : ''}">
    <h2 class="center">Create your character</h2>
    <div class="avatar">${figure()}<p><b class="accent">Level ${state.player.level}</b> ${state.player.rank}</p></div>
    <label class="field">Name<input data-i="wname" maxlength="24" autocomplete="off" value="${esc(data.profile.name)}" placeholder="${APP.noName}"></label>
    <div class="field">Sex${sexSeg()}</div>
    <div class="field">Weight<div class="grid2"><input data-i="wbw" inputmode="decimal" autocomplete="off" aria-label="Weight in ${U()}" value="${data.settings.bodyweight ? num(data.settings.bodyweight / E.unitKg(U()), 1) : ''}">${unitSeg()}</div></div>
    <div class="end">${btn('introTo', 'ENTER', 'big', 'data-to="goals"')}${btn('introSkip', `Skip ${icon('next', 18)}`, 'text dim skip')}</div></main>`,
  goals: () => `${introHead(2, 'character')}<main class="intro ${intro.fresh ? 'in' : ''}">
    <div><h2>What are your goals?</h2><p class="dim">Choose one or two.</p></div>
    <div class="goals">${Object.entries(GOALS).map(([id, g]) => { const on = intro.goals.includes(id); return btn('introGoal', `${icon(g.icon, 26)}<b>${g.name}</b>`, on ? 'on' : '', `data-id="${id}" aria-pressed="${on}"`); }).join('')}</div>
    <div><h2>When can you train?</h2><p class="dim">Move the scale, then tap the days that suit you.</p></div>
    ${dayPicker(intro.days)}
    <div class="end">${btn('introNext', 'NEXT', 'big')}</div></main>`,
  training: () => `${introHead(3, 'goals')}<main class="intro ${intro.fresh ? 'in' : ''}">
    <h2>What is your experience?</h2>
    <div class="seg">${Object.entries(EXPERIENCE).map(([id, x]) => btn('introLevel', `${x.name}<small>${x.text}</small>`, intro.experience === id ? 'on' : '', `data-id="${id}" aria-pressed="${intro.experience === id}"`)).join('')}</div>
    <div class="note"><span>${EXPERIENCE[intro.experience].about}<br><span class="dim">${levelLifts(intro.experience)}</span></span></div>
    <div><h2>What's your equipment?</h2><p class="dim">Choose all that you have.</p></div>
    <div class="gear">${Object.entries(GEAR).map(([id, g]) => { const on = intro.gear.includes(id); return btn('introGear', `${icon(g.icon, 28)}<span class="grow"><b>${g.name}</b><small>${g.text}</small></span><span class="mark">${icon(on ? 'check' : 'plus', 20)}</span>`, on ? 'on' : '', `data-id="${id}" aria-pressed="${on}"`); }).join('')}</div>
    <p class="dim center">No equipment? Don't select anything.</p>
    <div class="note">${icon('trophy', 18)}<span>${data.past || data.profile.variants ? `Saved: ${[data.past && plural(Object.keys(data.past.lifts).length, 'lift'), data.profile.variants && plural(Object.keys(data.profile.variants).length, 'body weight skill')].filter(Boolean).join(', ')}.` : 'Trained before? Log your best lifts and body weight skills: your plan starts from there.'}</span>${btn('introPast', data.past || data.profile.variants ? 'Change' : 'Log them', 'text')}</div>
    <div class="end">${btn('introPlan', 'NEXT', 'big')}</div></main>`,
  lifts: () => `${introHead(3, 'training')}<main class="intro ${intro.fresh ? 'in' : ''}"><div><h2>Your past lifts</h2><p class="dim">Optional. Start with part of the levels you already earned.</p></div>${pastBody()}<div class="end">${btn('savePast', 'SAVE', 'big', 'data-intro="1"')}</div></main>`,
  plan: () => {
    const list = E.followed(data), n = E.nextUp(data);
    return `${introHead(4, 'training')}<main class="intro ${intro.fresh ? 'in' : ''}">
    <div class="center"><h2>Your plan is ready</h2><p class="dim">${intro.goals.map((g) => GOALS[g].name).join(' + ')}, ${plural(E.weekLength(data), 'day')} a week</p></div>
    ${list.map((s) => `<section class="card splitcard on">${splitBody({ ...s, workouts: s.workouts.filter((id) => !s.fixed || s.days.includes(id)) }, `<span class="dim small">${daysText(s)}</span>`)}</section>`).join('')}
    ${n ? `<section class="card"><div class="between"><h3>First workout</h3><span class="accent">${whenNext(n)}</span></div><b>${esc(n.workout.name)}</b><p class="dim small">${n.workout.items.map((i) => E.getEx(i.ex)?.name).filter(Boolean).map(esc).join(', ')}</p></section>` : ''}
    ${intro.goals.includes('powerlifting') && !intro.gear.includes('gym') ? `<div class="note">${icon('info', 20)}<span>Powerlifting needs a barbell. Until you have one, this plan uses what you have.</span></div>` : ''}
    <div class="note">${icon('swap', 20)}<span><b>This is now your default plan.</b> You can change it anytime: tap Change on the home screen.</span></div>
    <div class="end">${btn('begin', 'CONTINUE', 'big')}</div></main>`;
  },
};
V.welcome = () => INTRO[intro.step]();

// ---------- past lifts: someone who trained before gets back part of the levels (TUNING.past) ----------
let pastDraft = {}, skillDraft = {};
const openPast = () => { pastDraft = JSON.parse(JSON.stringify(data.past?.lifts || {})); skillDraft = JSON.parse(JSON.stringify(data.profile.variants || {})); };
// Body weight skills (TUNING.variants): the variant done now decides the one in the plans. Only the variants that the app has are shown.
const skillSteps = (id) => E.T.variants[id].steps.filter(([x]) => E.getEx(x));
const skillLine = (id) => { const m = skillDraft[id], v = m && E.variantNow(id, m), u = E.T.variants[id].unit === 'sec' ? 's' : 'reps'; return v ? `Your plans use: <b>${esc(E.getEx(v.ex).name)}</b>. ${v.next ? `At ${v.goal} ${u} on every set, go to ${v.next[1].toLowerCase()}.` : 'The last variant: hold longer, or add reps.'}` : ''; };
const skillRows = () => Object.entries(E.T.variants).filter(([id, L]) => skillSteps(id).filter(([x]) => !L.base?.includes(x)).length > 1).map(([id, L]) => { const m = skillDraft[id] || {}, u = L.unit === 'sec' ? 's' : 'reps';
  return `<div><div class="pastrow skillrow"><b>${L.name}</b><select data-c="skillV" data-id="${id}" aria-label="${L.name}, variant you can do"><option value="">–</option>${skillSteps(id).map(([x, n]) => `<option value="${x}" ${m.v === x ? 'selected' : ''}>${n}</option>`).join('')}</select><label class="unitbox"><input data-i="skillN" data-id="${id}" inputmode="numeric" autocomplete="off" value="${m.n ?? ''}" placeholder="–" aria-label="${L.name}, best ${u === 's' ? 'hold in seconds' : 'reps'}"><span>${u}</span></label></div><p class="dim small" data-skill="${id}">${skillLine(id)}</p></div>`; }).join('');
// The lifts typed in: weight (extra weight for pull-ups and dips) and reps, 1 rep if empty.
const cleanPast = () => Object.fromEntries(Object.entries(pastDraft).flatMap(([id, x]) => {
  const own = E.getEx(id)?.equipment === 'Bodyweight', r = x.r || (x.w > 0 ? 1 : 0), w = x.w ?? (own ? 0 : null);
  return r > 0 && w != null && (w > 0 || own) ? [[id, { w, r }]] : [];
}));
const xpAt = (c, lv) => c.base * Math.pow(Math.max(0, lv - 1), c.power);
function pastPreview() {
  const bw = data.settings.bodyweight, p = E.pastLevels(cleanPast(), bw, data.profile.sex), k = E.T.past.share, C = E.T.curves;
  if (!bw) return '<p class="dim small">Enter your body weight: your lifts are compared with it.</p>';
  if (!p) return '<p class="dim small">Enter at least one lift to see what it gives back.</p>';
  const at = (curve, lv) => E.level(xpAt(C[curve], lv) * k, C[curve]).level, color = (lv) => tierOf(lv)[1];
  const lifts = Object.entries(p.lifts).map(([id, x]) => { const t = TIERS[x.tier]; return `<div class="between"><span>${esc(E.getEx(id).name)}<small class="dim block">1RM about ${fmtMax(x.max)}, ${num(x.ratio, 2)} × body weight</small></span><b style="color:${t[1]}">${t[2][0].toUpperCase() + t[2].slice(1)}</b></div>`; }).join('');
  const parts = Object.entries(p.parts).map(([id, lv]) => [id, at('muscle', lv)]).sort((a, b) => b[1] - a[1]);
  const player = E.level(p.player * k, C.player).level;
  return `<h3>What you get back</h3>${lifts}
    <div class="chips">${[[`Level ${player}`, E.rank(player)], [`Strength LV ${at('trait', p.strength)}`, '']].map(([a, b]) => `<span class="chip on">${a}${b ? ` ${b}` : ''}</span>`).join('')}${parts.map(([id, lv]) => `<span class="chip" style="color:${color(lv)}">${PARTS[id].name} LV ${lv}</span>`).join('')}</div>
    <p class="dim small">You start at ${Math.round(k * 100)}% of the XP of these levels. Train a muscle and the rest comes back fast. Strength is measured against strength standards for your body weight and sex, from grey to gold like the muscle colors. Your suggested weights start from these maxes.</p>`;
}
const sayStep = (id) => { const el = $(`[data-skill="${id}"]`); if (el) el.innerHTML = skillDraft[id]?.v ? skillLine(id) : ''; };
const refreshPast = () => { const el = $('#pastPreview'); if (el) el.innerHTML = pastPreview(); };
const pastBody = () => `<section class="card"><p class="dim small">Your best recent lift of each, if you know it: a one-rep max, or a weight and the reps you did. Pull-ups and dips: only the extra weight (0 for none). Lifts left empty change nothing.</p>
  <label class="field">Body weight (${U()}), when you lifted them<input data-i="pastBw" inputmode="decimal" autocomplete="off" value="${showW(data.settings.bodyweight)}" placeholder="Needed"></label>
  <div class="pastrows">${E.T.past.lifts.map((id) => { const e = E.getEx(id), x = pastDraft[id] || {}, own = e.equipment === 'Bodyweight';
    return `<div class="pastrow"><b>${esc(e.name)}</b><label class="unitbox"><input data-i="pastW" data-id="${id}" inputmode="decimal" autocomplete="off" value="${x.w != null ? showW(x.w) : ''}" placeholder="${own ? '0' : '–'}" aria-label="${esc(e.name)}, ${own ? 'extra ' : ''}weight in ${U()}"><span>${own ? '+' : ''}${U()}</span></label><label class="unitbox"><input data-i="pastR" data-id="${id}" inputmode="numeric" autocomplete="off" value="${x.r ?? ''}" placeholder="1" aria-label="${esc(e.name)}, reps"><span>reps</span></label></div>`; }).join('')}</div></section>
  <section class="card" id="pastPreview">${pastPreview()}</section>
  <section class="card"><h3>Body weight skills</h3><p class="dim small">No weight here: you go from one variant to the next. Choose the hardest one you do with good form, and your best in one set. Your plans start from there, whatever your level.</p><div class="pastrows">${skillRows()}</div></section>`;
V.past = (r) => { if (!r.opened) { openPast(); r.opened = true; } return `${head('Past lifts')}<main class="pad-cta">${pastBody()}${data.past || data.profile.variants ? btn('dropPast', 'Remove my past lifts', 'line danger') : ''}</main><div class="cta">${btn('savePast', data.past || data.profile.variants ? 'SAVE' : 'GET MY LEVELS BACK', 'big')}</div>`; };
function introGo(step) {
  if (step === 'poster') Object.assign(intro, { goals: [], days: FIRST_DAYS, experience: 'noob', gear: [] });
  intro.step = step; intro.fresh = true; render(); intro.fresh = false; scrollTo(0, 0); // only a new screen fades in
}

const bossLine = (g) => (g ? `<div class="bossline ${g.win ? 'won' : ''}">${icon('skull', 26)}<span class="grow"><b>${bossName(g, g.seen)}</b><small>${bossGoalText(g)}</small></span><small class="when">${g.when}</small></div>` : '<small class="dim">No boss this week: it needs a past result to beat.</small>');
V.home = () => {
  const next = E.nextUp(data), total = E.weekLength(data), a = data.active, td = today(), p = state.player, w = state.week;
  const warn = levelList(state).filter((m) => m.daysLeft != null && m.daysLeft < 1.5 && m.xp > 0 && !state.paused).sort((x, y) => x.daysLeft - y.daysLeft);
  const lastPr = [...state.sessions].reverse().map((s) => state.results[s.id].prs[0] && { ...state.results[s.id].prs[0], t: s.end }).find(Boolean);
  const backup = data.sessions.length - data.sessionsAtBackup >= E.T.backupReminderSessions;
  const ring = 2 * Math.PI * 92;
  return `<header class="top">${btn('go', icon('weight'), 'round', 'data-to="workouts" aria-label="Workouts and splits"')}<span class="brand">${APP.name}</span>${btn('go', icon('gear'), 'round', 'data-to="settings" aria-label="Settings"')}</header>
  <main class="home">
    <section class="player"><div class="hex"><span>${p.level}</span></div><div class="grow"><div class="between"><b>${esc(data.profile.name || APP.noName)}</b><span class="accent">${p.rank}</span></div>
      ${bar(p.progress, THEME.accent)}<div class="between small dim"><span>${p.left} XP to level ${p.level + 1}</span><span>${state.condition == null ? '' : `Condition ${Math.round(state.condition * 100)}%`}</span></div></div></section>
    ${state.paused ? `<div class="note">${icon('shield', 18)}<span>Break mode is on: levels are frozen.</span>${btn('endBreak', 'End', 'text')}</div>` : ''}
    <section class="hero">
      <button class="start ${a ? 'live' : ''}" data-a="${a ? 'resume' : next ? 'overview' : 'go'}" data-to="plan">
        <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92"/><circle class="v" cx="100" cy="100" r="92" stroke-dasharray="${ring}" stroke-dashoffset="${ring * (1 - Math.min(1, td.share))}"/></svg>
        ${icon('bolt', 74)}<b>${a ? 'RESUME' : 'START'}</b></button>
      <h2>${a ? esc(a.name) : next ? esc(next.workout.name) : 'No workout yet'}</h2>
      <p class="dim">${a ? 'Workout in progress' : !next ? 'Tap START to choose your splits' : `${next.inDays ? (E.planned(data, Date.now()).length ? 'Done for today. Next: ' : 'Rest day. Next: ') : ''}${esc(next.split.name)}, ${whenNext(next)}`}</p>
      ${!a && bossOn(next) ? `<span class="chip bossy">${icon('skull', 16)}Boss: ${esc(bossOn(next).name)}</span>` : ''}
    </section>
    ${splitBoard()}
    ${Object.keys(td.t).length ? `<section class="card"><div class="between"><h3>${td.finished ? 'Trained today' : td.rest ? 'Next workout' : 'Missing today'}</h3><span class="accent">${Math.round(td.share * 100)}%</span></div>
      <div class="split">${todayMap(td.items)}${todayBars(td.t)}</div></section>` : ''}
    ${warn.length ? `<div class="note warn">${icon('flame', 18)}<span><b>${warn[0].name}</b>${warn.length > 1 ? ` and ${plural(warn.length - 1, 'other')}` : ''}: ${warn[0].daysLeft > 0 ? 'XP starts dropping soon.' : 'XP is dropping. Train to stop it.'}</span></div>` : ''}
    ${total ? `<section class="card"><div class="between"><h3>Run ${state.run?.n || state.runs.length + 1}</h3><span class="dim small">${state.run ? `${plural(Math.max(0, Math.ceil(E.T.run.maxDays - activeDays(state.run.start, Date.now(), data.pauses))), 'day')} left` : 'Starts with your next workout'}</span></div>
      ${bar((state.run?.sessions.length || 0) / (state.run?.length || total), '#ff5555')}<small class="dim">${state.run?.sessions.length || 0} of ${state.run?.length || total} workouts</small>
      ${bossLine(weekBoss())}<div class="chips">${cardChip(state.run?.card)}</div></section>` : ''}
    <section class="stats"><div><b>${w.sessions}${total ? `/${total}` : ''}</b><span>this week</span></div><div><b>${state.streak}</b><span>week streak</span></div><div><b>${w.score}</b><span>score</span></div></section>
    ${lastPr ? `<div class="note">${icon('trophy', 18)}<span>Latest record: <b>${esc(E.getEx(lastPr.ex).name)}</b>, ${date(lastPr.t)}</span></div>` : ''}
    ${!data.sessions.length && !data.past ? `<div class="note">${icon('trophy', 18)}<span>Trained before? Get back part of your levels.</span>${btn('go', 'Past lifts', 'text', 'data-to="past"')}</div>` : ''}
    ${cloud.status.state === 'signin' ? `<div class="note warn">${icon('shield', 18)}<span>The online copy has stopped.</span>${btn('go', 'Sign in', 'text', 'data-to="account"')}</div>` : backup && !cloud.on ? `<div class="note">${icon('shield', 18)}<span>Keep your progress safe.</span>${btn('keepSafe', 'Back up', 'text')}</div>` : ''}
  </main>${tabs('home')}`;
};

// One page per workout: look at it, start it, or edit it in place.
V.overview = ({ workoutId, split, due, edit }) => {
  const w = getWorkout(workoutId);
  if (!w) return head('Workout') + '<main><p class="dim">This workout no longer exists.</p></main>';
  if (edit) return editWorkout(w);
  const items = w.items.filter((i) => E.getEx(i.ex));
  const boss = E.bossFor(data, state, w.id, due);
  const extra = state.week.quests.filter((q) => !q.done);
  const add = (cls) => btn('go', `${icon('plus', 20)} Add exercises`, cls, `data-to="picker" data-mode="add" data-id="${w.id}"`);
  return `${head(esc(w.name), btn('edit', 'Edit', 'text', 'data-on="1"'))}<main class="pad-cta">
    ${items.length ? `<section class="card"><h3>To light up today</h3><div class="split">${todayMap(planItems(w))}${todayBars(E.tally(planItems(w), 'bars'))}</div></section>` : ''}
    ${boss ? `<section class="card bosscard">${icon('skull', 34)}<div><h3>${bossName(boss)}</h3><p>${bossGoalText(boss)}</p><p class="dim small">${BOSS_WHY[boss.type]} ${tries(boss)} Warm up first, keep good form, and have someone or safety bars with heavy weights.</p></div></section>` : ''}
    ${state.run?.card && due ? `<div class="chips">${cardChip(state.run.card)}</div>` : ''}
    ${items.length ? `<section class="list">${items.map((i) => { const g = suggestion(i);
      return `<button class="ex" data-a="go" data-to="exercise" data-id="${i.ex}">${img(g.e)}<span class="grow"><span class="between"><b>${rxTags(i)}${esc(exName(i, g.e))}</b>${lvl(exLevel(i.ex))}</span><span class="target">${fmtTarget(g)}${arrow(g)}</span>${rxLine(g)}<small class="dim">${g.why}</small></span></button>${harderOffer(g, i, w.id)}`; }).join('')}</section>${add('line')}`
      : `<section class="card empty">${icon('weight', 40)}<h3>No exercises yet</h3><p class="dim">Choose as many as you want in one go.</p>${add('big')}</section>`}
    ${inSplits(w.id).length ? '' : btn('toSplit', `${icon('plus', 18)} Add to a split`, 'line', `data-id="${w.id}"`)}
    ${items.length && extra.length ? `<section class="card"><h3>Extra credit</h3>${extra.map((q) => questRow(q)).join('')}</section>` : ''}
  </main>${items.length ? `<div class="cta">${btn('start', `${icon('bolt', 26)} LET'S GO`, 'big', `data-id="${w.id}" data-split="${split || ''}" data-due="${due || ''}"`)}</div>` : ''}`;
};
// The goal of the skill tree on every set of the last workout: the next step, or stay with this one (asked again later, with a little more: T.offer.again).
// Not in a fixed program, and not when the workout already has the next step.
function harderOffer(g, item, workoutId) {
  if (!g.ready || item.rx || item.keep === true || (item.keep && g.ready < item.keep + E.T.offer.again[g.unit])) return '';
  const id = E.nextVersion(item.ex, data), at = `data-id="${workoutId}" data-ex="${item.ex}"`;
  if (!id || getWorkout(workoutId).items.some((x) => x.ex === id)) return '';
  return `<div class="note offer">${icon('up', 20)}<span>Ready for <b>${esc(E.getEx(id).name)}</b>?<small class="dim block">${esc(g.e.name)}: ${g.ready} ${UNIT[g.unit]} or more on every set.</small></span>${btn('harder', 'Switch', 'text', `${at} data-to="${id}"`)}${btn('harder', 'Not now', 'text dim', `${at} data-n="${g.ready}"`)}</div>`;
}
// The next steps reached in a workout, shown at its end.
function nextSteps(session) {
  const w = getWorkout(session.workoutId), did = new Set(session.items.filter((i) => i.sets.length).map((i) => i.ex));
  const list = w && state.sessions.at(-1)?.id === session.id ? w.items.filter((i) => did.has(i.ex) && E.getEx(i.ex)).map((i) => harderOffer(suggestion(i), i, w.id)).filter(Boolean) : [];
  return list.length ? `<section class="card"><h3>Next step</h3>${list.join('')}</section>` : '';
}
// On the page of an exercise: what comes after it, and when.
function nextStepLine(e) {
  const goal = E.stepGoal(e.id), id = ['body', 'hold', 'assist'].includes(e.type) && goal && E.nextVersion(e.id, data);
  return id ? `<p class="small">Next step: <b>${esc(E.getEx(id).name)}</b>, at ${goal} ${e.type === 'hold' ? 'seconds' : 'reps'} on every set${e.type === 'assist' ? ' with almost no help' : ''}.</p>` : '';
}
const stepper = (a, label, attrs, minus, plus, min = false) => `<span class="stepper">${btn(a, icon('minus', 20), '', `${attrs} data-d="-1" aria-label="${minus}" ${min ? 'disabled' : ''}`)}<b>${label}</b>${btn(a, icon('plus', 20), '', `${attrs} data-d="1" aria-label="${plus}"`)}</span>`;
const editWorkout = (w) => `${head('Edit workout', btn('edit', 'Done', 'text accent', 'data-on=""'))}<main class="pad-cta">
    <label class="field">Name<input data-i="workoutName" data-id="${w.id}" maxlength="40" autocomplete="off" value="${esc(w.name)}"></label>
    <section class="card"><div class="field">Type<div class="kinds">${Object.entries(KINDS).map(([k, x]) => { const on = k === E.kind(w); return btn('kind', `<span class="dot ${x.look}" style="--c:${x.color}">${on ? icon('check', 18) : ''}</span>${x.name}`, on ? 'on' : '', `data-id="${w.id}" data-k="${k}" aria-pressed="${on}"`); }).join('')}</div></div>
      <div class="between"><span><span class="dim small block">Splits</span>${esc(inSplits(w.id).map((s) => s.name).join(', ') || 'None')}</span>${btn('toSplit', `${icon('plus', 16)} Add to a split`, 'text', `data-id="${w.id}"`)}</div></section>
    ${w.items.map((i, n) => { const e = E.getEx(i.ex); if (!e) return ''; const g = suggestion(i), at = `data-id="${w.id}" data-n="${n}"`;
      const fits = Object.entries(E.T.schemes).filter(([k, s]) => !s.program && !s.own && !s.more && s.fits.includes(e.type) && (k !== 'bodyweight' || e.type === 'body' || [e.scheme, g.scheme.id].includes(k)));
      const more = Object.entries(E.T.schemes).filter(([, s]) => s.more && s.fits.includes(e.type)), other = more.find(([k]) => k === g.scheme.id);
      return `<section class="card"><div class="ex">${img(e)}<b class="grow">${rxTags(i)}${esc(exName(i, e))}</b>${btn('removeItem', icon('trash', 20), 'mini', `${at} aria-label="Remove ${esc(e.name)}"`)}</div>
      ${i.rx ? `<span class="target">${fmtTarget(g)}</span>${rxLine(g)}` : fits.length + more.length > 1 ? `<div class="seg" style="--n:${fits.length + (more.length ? 1 : 0)}">${fits.map(([k, s]) => btn('scheme', `${s.name}<small>${s.min}–${s.max} ${UNIT[s.unit]}</small>`, k === g.scheme.id ? 'on' : '', `${at} data-k="${k}" aria-pressed="${k === g.scheme.id}"`)).join('')}${more.length ? btn('schemeMore', other ? `${other[1].name}<small>${other[1].min}–${other[1].max} ${UNIT[other[1].unit]}</small>` : `More<small>other ranges</small>`, other ? 'on' : '', `${at} aria-pressed="${!!other}"`) : ''}</div>` : `<span class="target">${g.min}–${g.max} ${UNIT[g.unit]}</span>`}
      <div class="between">${stepper('sets', plural(g.sets, 'set'), at, 'Fewer sets', 'More sets', g.sets < 2)}
        <span class="movers">${btn('move', icon('up', 22), 'mini', `${at} data-d="-1" aria-label="Move ${esc(e.name)} up" ${n ? '' : 'disabled'}`)}${btn('move', icon('down', 22), 'mini', `${at} data-d="1" aria-label="Move ${esc(e.name)} down" ${n < w.items.length - 1 ? '' : 'disabled'}`)}</span></div></section>`; }).join('')}
    ${btn('go', `${icon('plus', 20)} Add exercises`, 'big alt', `data-to="picker" data-mode="add" data-id="${w.id}"`)}
    ${btn('deleteWorkout', 'Delete this workout', 'line danger', `data-id="${w.id}"`)}
  </main><div class="cta">${btn('edit', 'DONE', 'big', 'data-on=""')}</div>`;
const arrow = (g) => (g.kind === 'up' ? `<span class="up">${icon('up', 16)}</span>` : g.kind === 'down' ? `<span class="dn">${icon('down', 16)}</span>` : '');

V.live = () => {
  const a = data.active;
  if (!a) return V.home();
  const t = E.tally(a.items, 'bars');
  const open = nowItem(a.items);
  return `<header class="top">${btn('tab', icon('down'), 'round', 'data-to="home" aria-label="Minimize"')}<h1>${esc(a.name)}</h1>${btn('finish', 'Finish', 'text accent')}</header>
  <main class="live pad-cta"><section class="card slim"><div class="split">${todayMap(a.items, 'small')}${todayBars(t)}</div></section>
  ${a.slot != null && state.run?.card ? `<div class="chips">${cardChip(state.run.card)}${['cooldown', 'turbine'].includes(state.run.card.id) && !a.items.some((i) => i.card) ? btn('cardAdd', `${icon('plus', 16)} Add it`, 'chip on') : ''}</div>` : ''}
  ${a.items.map((it, n) => {
    const e = E.getEx(it.ex), g = suggestion(it), f = FIELDS[e.type], last = state.ex[it.ex]?.history.slice(-1)[0];
    const label = (s) => (s.part === 'drop' ? 'Drop' : s.part ? 'Mini' : 'Work');
    let count = 0;
    const boss = it.boss, fought = boss && E.bossResult({ ...it, sets: it.sets.filter((s) => s.done) });
    return `<section class="card work ${n === open ? 'now' : ''} ${it.sets.every((s) => s.done) ? 'complete' : ''}">
      <div class="ex tap" data-a="go" data-to="exercise" data-id="${esc(it.ex)}">${img(e)}<div class="grow"><div class="between"><b>${rxTags(it)}${esc(exName(it, e))}</b>${btn('itemMenu', '•••', 'dots', `data-n="${n}" aria-label="Options for ${esc(e.name)}"`)}</div>
      <span class="target">${fmtTarget(g)}${arrow(g)}</span>${rxLine(g)}<small class="dim">${last ? `Last: ${fmtSets(e, last.sets)}` : g.why}</small>
      ${g.aim ? `<small class="accent">Aim: ${g.aim.join(', ')} ${UNIT[g.unit]}</small>` : last ? `<small class="accent">${g.why}</small>` : ''}</div></div>
      ${boss ? `<div class="bossline ${fought.win ? 'won' : ''}">${icon('skull', 26)}<span class="grow"><b>${bossName(boss, it.met || fought.tried)}</b><small>${bossGoalText(boss)}</small></span>${fought.win ? '<small class="when">Defeated</small>' : it.met ? '' : btn('fight', 'FIGHT', 'fight', `data-n="${n}"`)}</div>` : ''}
      ${e.type === 'cardio' ? `<div class="seg slimseg">${[[false, 'Easy'], [true, 'Hard']].map(([v, t]) => btn('effort', `${t}<small>${v ? 'You cannot talk easily' : 'You can talk'}</small>`, (it.hard ?? e.hard) === v ? 'on' : '', `data-n="${n}" data-v="${v ? 1 : ''}" aria-pressed="${(it.hard ?? e.hard) === v}"`)).join('')}</div>` : ''}
      <div class="sets">${it.sets.map((s, i) => `<div class="set ${s.done ? 'done' : ''} ${s.boss ? 'duel' : ''}">
        ${s.boss ? `<span class="no bad" role="img" aria-label="Boss try">${icon('skull', 20)}</span>` : s.part ? `<span class="no part" role="img" aria-label="${label(s)} set">${s.part === 'drop' ? 'D' : '+'}</span>` : btn('warm', s.warm ? 'W' : ++count, 'no ' + (s.warm ? 'w' : ''), `data-n="${n}" data-s="${i}" aria-label="${s.warm ? 'Warm-up set' : 'Work set'}, tap to switch"`)}
        ${f.map((k) => `<label><input inputmode="decimal" autocomplete="off" data-i="set" data-k="${k}" data-n="${n}" data-s="${i}" value="${FIELD[k].get(s)}" placeholder="–" aria-label="${esc(e.name)} set ${i + 1} ${FIELD[k].label()}"><span>${FIELD[k].label()}</span></label>`).join('')}
        ${btn('done', icon('check', 24), 'tick', `data-n="${n}" data-s="${i}" aria-pressed="${!!s.done}" aria-label="Set ${i + 1} done"`)}</div>`).join('')}</div>
      ${liveLine(it)}
      <div class="between">${btn('addSet', `${icon('plus', 16)} Add set`, 'text', `data-n="${n}"`)}${it.sets.length > 1 ? btn('dropSet', `${icon('minus', 16)} Remove last`, 'text dim', `data-n="${n}"`) : ''}</div></section>`;
  }).join('')}
  ${btn('go', `${icon('plus', 18)} Add exercises`, 'line', 'data-to="picker" data-mode="liveAdd"')}
  <p class="dim small center">Tap a set number to mark it as a warm-up.</p></main><div class="cta" id="rest"></div>`;
};

V.summary = ({ id }) => {
  const s = data.sessions.find((x) => x.id === id), r = state.results[id];
  if (!s || !r) return V.home();
  const t = E.tally(s.items, 'bars');
  const nSets = s.items.reduce((n, i) => n + i.sets.length, 0);
  const was = levelList(r.before), rows = levelList(r.after).map((m, i) => ({ ...m, was: was[i].level, gain: r.partGains[m.id] })).filter((m) => m.gain > 0);
  const picks = state.sessions.at(-1)?.id === id && E.cards(data, state), card = r.card && cardOf(r.card);
  const list = [
    r.boss && ['skull', r.boss.win ? `${esc(r.boss.name)} defeated` : `${esc(r.boss.name)} won this time`, r.boss.win ? `+${E.T.boss.xp}` : r.boss.type === 'test' ? 'One-rep max corrected' : 'No XP lost'],
    card && (card.xp || !r.card.won) && [card.icon, `Card: ${esc(card.name)}`, r.card.won ? `+${card.xp}` : 'Not this time'],
    r.runDone && ['flame', `Run ${r.run.n} complete`, `+${E.T.run.completeXp}`],
    ...r.goals.map((g) => ['target', `Goal reached: ${esc(goalText(g))}`, `+${E.T.goalXp}`]),
    ...topSkills(r.skills).map((k) => ['lock', `Skill unlocked: ${esc(k.text)}`, esc(k.nick || '')]),
    ...r.prs.map((p) => ['trophy', `Record: ${esc(E.getEx(p.ex).name)}`, `+${num((p.to / p.from - 1) * 100, 1)}%`]),
    ...r.quests.map((q) => ['star', esc(q.text), `+${q.xp}`]),
  ].filter(Boolean);
  return `${head(esc(s.name), btn('deleteSession', icon('trash', 20), 'round', `data-id="${id}" aria-label="Delete this workout"`))}<main class="pad-cta">
    <section class="score"><small>${date(s.end)}</small><b>${r.score}</b><span>points</span><p class="dim">${plural(nSets, 'set')} in ${Math.max(1, Math.round((s.end - s.start) / 6e4))} min</p></section>
    <section class="card"><h3>Muscles lit up</h3><div class="split">${todayMap(s.items)}${todayBars(t)}</div></section>
    ${nextSteps(s)}
    ${picks ? `<section class="card"><div><h3>Choose a card</h3><p class="dim small">For your next workout: ${esc(E.nextUp(data).workout.name)}. You lose nothing if you miss it.</p></div><div class="perks">${picks.map((p) => btn('perk', `<em>${KIND[p.kind]}</em>${icon(p.icon, 30)}<b>${esc(p.name)}</b><small>${esc(p.text)}</small><strong>${p.xp ? `+${p.xp} XP` : 'Protection'}</strong>`, `perkcard ${p.kind}`, `data-id="${id}" data-p="${p.id}" data-ex="${p.ex || ''}"`)).join('')}</div></section>` : ''}
    ${list.length ? `<section class="card">${list.map(([i, a, b]) => `<div class="event">${icon(i, 20)}<span class="grow">${a}</span><span class="accent">${b}</span></div>`).join('')}</section>` : ''}
    <section class="card"><div class="between"><h3>Levels</h3><small class="dim">Weekly bonus included</small></div><div class="lgrid">${rows.map((m) => levelCell(m, m.level > m.was ? `LV ${m.was} → ${m.level}` : `LV ${m.level}`, `<small class="dim">+${Math.round(m.gain)} XP</small>`, 'grow-in')).join('')}</div></section>
    <section class="card"><h3>Sets</h3>${s.items.filter((i) => i.sets.length && E.getEx(i.ex)).map((i) => `<p class="log"><b>${esc(E.getEx(i.ex).name)}</b><br><span class="dim">${fmtSets(E.getEx(i.ex), i.sets)}</span></p>`).join('')}</section>
  </main><div class="cta">${btn('tab', 'DONE', 'big', 'data-to="home"')}</div>`;
};

const inSplits = (id) => data.routines.filter((s) => s.workouts.includes(id));
const inside = (w) => { const l = w.items.filter((i) => E.getEx(i.ex)).map((i) => exName(i)); return l.length ? `${plural(l.length, 'exercise')}: ${l.slice(0, 3).join(', ')}${l.length > 3 ? '…' : ''}` : 'No exercises yet'; };
const openWorkout = (w, mark, more = '') => btn('go', `${mark}<span class="grow"><b>${esc(w.name)}</b><small class="dim">${esc(inside(w))}</small>${more}</span>${icon('next', 18)}`, 'wopen', `data-to="overview" data-workout-id="${w.id}"`);
// Every split, like folders. Which ones are followed is chosen on Home.
V.workouts = () => {
  const loose = data.workouts.filter((w) => !inSplits(w.id).length);
  return `${head('Workouts')}<main>
    ${findButton()}
    ${btn('newWorkout', `${icon('plus', 20)} Create workout`, 'line')}
    <div class="between"><h2>Splits</h2>${btn('newSplit', `${icon('plus', 18)} New split`, 'text')}</div>${legend()}
    ${data.routines.map((s) => btn('go', splitBody(s, `<span class="dim small">${daysText(s)}</span>${icon('next', 18)}`), 'card splitcard', `data-to="split" data-id="${s.id}"`)).join('') || '<p class="dim">No split yet. Create one to plan your week.</p>'}
    <div><h2>Programs</h2><p class="dim">Ready-made plans of several weeks.</p></div>
    ${PROGRAMS.map((P) => { const have = data.routines.find((r) => r.program === P.id); return btn(have ? 'go' : 'addProgramSplit', `<span class="grow"><b>${esc(P.name)} ${levelTag(P.level)}</b><small class="dim">${P.weeks.length} weeks. ${esc(P.text)}</small></span>${icon(have ? 'next' : 'plus', 18)}`, 'card wopen', have ? `data-to="split" data-id="${have.id}"` : `data-id="${P.id}"`); }).join('')}
    ${loose.length ? `<section class="card"><h3>Not in a split</h3>${loose.map((w) => `<div class="wcard">${openWorkout(w, dot(w, ''))}</div>`).join('')}</section>` : ''}
    ${btn('go', `${icon('search', 18)} Browse all exercises`, 'line', 'data-to="picker" data-mode="browse"')}
  </main>${tabs('')}`;
};
// The days of week wk of a split (several weeks), else its normal week.
const weekDays = (s, wk) => (multi(s) && wk != null && wk !== '' ? s.weeks[+wk] : s.days);
// One-rep maxes of a program: typed here, or else estimated from your sets (shown in grey).
function maxesCard() {
  const est = (k) => E.maxFor(k, null, state, { ...data.settings, maxes: {} })?.kg;
  return `<section class="card"><div><h3>One-rep maxes</h3><p class="dim small">The main lifts take a share of them, rounded to ${U() === 'lb' ? '5 lb' : '2.5 kg'} like the sheet. Empty: your estimated max is used.</p></div>
    <div class="maxes">${Object.keys(E.T.rx.maxes).map((k) => { const v = data.settings.maxes?.[k], g = est(k);
      return `<label class="field">${LIFT_NAME[k][0].toUpperCase() + LIFT_NAME[k].slice(1)}<span class="unitbox"><input data-i="max" data-c="max" data-k="${k}" inputmode="decimal" autocomplete="off" value="${v ? num(v / E.unitKg(U()), 1) : ''}" placeholder="${g ? num(g / E.unitKg(U()), 0) : '–'}"><span>${U()}</span></span></label>`; }).join('')}</div></section>`;
}
function weeksCard(s, k) {
  const n = s.weeks?.length || 1, draft = route().draft ?? n, cur = E.weekNo(s), P = PROGRAMS.find((x) => x.id === s.program);
  const change = draft === n ? '' : `<p class="dim small">${draft > n ? `${draft - n === 1 ? `Week ${draft}` : `Weeks ${n + 1} to ${draft}`} will start as a copy of week ${n}.${s.fixed ? '' : ' The days get locked: each week keeps its own days.'}` : `${n - draft === 1 ? `Week ${n}` : `Weeks ${draft + 1} to ${n}`} will be removed. The workouts stay in Workouts.`}</p>${btn('weeksApply', 'VALIDATE', 'big', `data-id="${s.id}"`)}`;
  return `<section class="card"><div class="between"><h3>Weeks</h3>${stepper('weeksDraft', plural(draft, 'week'), `data-id="${s.id}"`, 'One week less', 'One week more', draft < 2)}</div>${change}
    ${n > 1 ? `${progressBar(s)}${E.waiting(s) ? '<p class="accent small">Week 1 starts on Monday.</p>' : ''}<div class="between"><span class="dim small">You are in</span>${stepper('weekNow', `Week ${cur + 1}`, `data-id="${s.id}"`, 'Back one week', 'On one week')}</div>
    <div class="weeks">${s.weeks.map((_, i) => btn('weekShow', i + 1, `chip ${i === k ? 'on' : ''} ${i === cur ? 'now' : ''}`, `data-k="${i}" aria-pressed="${i === k}" aria-label="Week ${i + 1}${i === cur ? ', the current one' : ''}"`)).join('')}</div>
    ${underway(s) ? btn('restartSplit', 'Start again at week 1', 'line', `data-id="${s.id}"`) : ''}
    ${P?.notes?.[k + 1] ? `<div class="note">${icon('shield', 18)}<span>${esc(P.notes[k + 1])}</span></div>` : ''}` : '<p class="dim small">A split can last several weeks, each with its own days. After the last week, it starts again.</p>'}</section>`;
}
V.split = ({ id, edit, wk }) => {
  const s = getSplit(id);
  if (!s) return head('Split') + '<main><p class="dim">This split no longer exists.</p></main>';
  const k = multi(s) ? Math.min(wk ?? E.weekNo(s), s.weeks.length - 1) : null, days = weekDays(s, k), at = `data-id="${s.id}"${k != null ? ` data-wk="${k}"` : ''}`;
  const list = (multi(s) ? weekIds(days) : s.workouts).map(getWorkout).filter(Boolean);
  const next = !s.fixed && data.plan.includes(s.id) ? E.nextUp({ ...data, plan: [s.id] }) : null;
  const when = (w) => (s.fixed ? days.map((x, i) => x === w.id && DAYS[i].slice(0, 3)).filter(Boolean).join(', ') || 'No day yet' : next?.workout.id === w.id ? `Next, ${whenNext(next)}` : '');
  const shares = s.workouts.some((x) => getWorkout(x)?.items.some((i) => i.rx?.pct));
  return `${head(esc(s.name), btn('edit', edit ? 'Done' : 'Edit', 'text' + (edit ? ' accent' : ''), `data-on="${edit ? '' : 1}"`))}<main>
    ${edit ? `<label class="field">Name<input data-i="splitName" data-id="${s.id}" maxlength="40" autocomplete="off" value="${esc(s.name)}"></label>` : ''}
    ${shares ? maxesCard() : ''}
    ${hasLevels(s) ? `<section class="card"><h3>Level</h3>${levelSeg('splitLevel', s.level, `data-id="${s.id}"`)}${s.level ? levelText(s.level) : '<p class="dim small">Each level has its own exercises, sets and reps. Tap one to see it.</p>'}</section>` : ''}
    ${weeksCard(s, k)}
    <section class="card"><div class="between"><h3>${k != null ? `Training days, week ${k + 1}` : 'Training days'}</h3>${s.fixed && k == null ? `<span class="dim small">${daysText(s)}</span>` : ''}</div>
      ${multi(s) ? '' : `<div class="seg">${[[0, 'swap', 'Flexible'], [1, 'lock', 'Locked']].map(([v, i, t]) => btn('lockSplit', `${icon(i, 18)} ${t}`, !!v === !!s.fixed ? 'on' : '', `data-id="${s.id}" data-v="${v || ''}" aria-pressed="${!!v === !!s.fixed}"`)).join('')}</div>`}
      <p class="dim small">${multi(s) ? 'The workouts follow their order. A missed day moves them, it never skips one: the next week starts when this one is done. Tap a day to change it for this week only.' : s.fixed ? 'Each workout stays on its day.' : 'Your workouts follow their order, whatever day you train. A missed day moves them, it never skips one.'}</p>
      ${!s.fixed ? (list.length ? dayPicker(s.days, `data-id="${s.id}"`) : '<p class="dim">Add your workouts below, in the order you want to do them.</p>') : `${dayHead()}
      <div class="week">${days.map((x, i) => { const w = getWorkout(x); return btn('day', w ? dot(w, letterOf(s, x)) : `<span class="dot off add">${icon('plus', 16)}</span>`, 'cell', `${at} data-day="${i}" aria-label="${DAYS[i]}: ${esc(w?.name || 'rest day')}. Tap to change"`); }).join('')}</div>
      <p class="dim small">Tap a day to choose its workout.</p>`}</section>
    <section class="card"><h3>${k != null ? `Workouts of week ${k + 1}` : s.fixed ? 'Workouts' : 'Workouts, in order'}</h3>
      ${list.map((w, n) => `<div class="wcard">${edit ? `${dot(w, letterOf(s, w.id))}<b class="grow">${esc(w.name)}</b>${multi(s) ? '' : `${btn('splitMove', icon('up', 22), 'mini', `data-id="${s.id}" data-w="${w.id}" data-d="-1" aria-label="Move ${esc(w.name)} up" ${n ? '' : 'disabled'}`)}${btn('splitMove', icon('down', 22), 'mini', `data-id="${s.id}" data-w="${w.id}" data-d="1" aria-label="Move ${esc(w.name)} down" ${n < list.length - 1 ? '' : 'disabled'}`)}`}${btn('splitX', icon('x', 20), 'mini', `data-id="${s.id}" data-w="${w.id}" aria-label="Take ${esc(w.name)} out of this split"`)}` : openWorkout(w, dot(w, letterOf(s, w.id)), when(w) ? `<small class="accent">${when(w)}</small>` : '')}</div>`).join('') || '<p class="dim">This split is empty.</p>'}
      ${btn('splitAdd', `${icon('plus', 20)} Add a workout`, 'big alt', at)}</section>
    ${edit ? btn('deleteSplit', 'Delete this split', 'line danger', `data-id="${s.id}"`) : ''}
  </main>`;
};
// Find a plan: a level and some goals, and what fits them. It starts with the ones of the user.
const findButton = () => btn('go', `${icon('search', 22)}<span class="grow"><b>Find a plan</b><small class="dim">By level and by goal</small></span>${icon('next', 20)}`, 'card acct', 'data-to="find"');
const findSet = () => { const r = route(); return { level: (r.lv ||= data.profile.experience || 'noob'), goals: (r.gl ||= [...(data.profile.goals || [])]) }; };
V.find = () => {
  const { level, goals } = findSet(), list = findPlans(level, goals, freeDays(data).filter(Boolean).length), now = E.followed(data);
  const card = (x) => { const on = now.some((s) => (x.program ? s.program === x.id : s.id === x.id && s.level === level));
    return btn('planPick', `<span class="between"><b class="name">${esc(x.name)} ${x.program ? icon('lock', 16) : ''} ${levelTag(level)}</b>${icon(on ? 'check' : 'next', 18)}</span>
      <span class="small">${x.program ? `Fixed program, ${x.weeks} weeks, up to ${plural(x.days, 'day')} a week` : `Flexible, ${plural(x.days, 'day')} a week`}${on ? ' <b class="accent">You follow it</b>' : ''}</span>
      <span class="dim small">${x.program ? esc(x.program.text) : x.workouts.map(esc).join(', ')}</span><span class="dim small">Good for: ${x.goals.map((g) => (goals.includes(g) ? `<b class="accent">${GOALS[g].name}</b>` : GOALS[g].name)).join(', ')}</span>`, `card splitcard findcard ${on ? 'on' : ''}`, `data-id="${x.id}"`); };
  return `${head('Find a plan')}<main>
    <div class="col"><h3>Level</h3>${levelSeg('findLevel', level)}</div>
    <div class="col"><h3>Goals</h3><div class="chips">${Object.entries(GOALS).map(([id, g]) => btn('findGoal', `${icon(g.icon, 16)} ${g.name}`, `chip ${goals.includes(id) ? 'on' : ''}`, `data-id="${id}" aria-pressed="${goals.includes(id)}"`)).join('')}</div></div>
    <p class="dim small">${plural(list.length, 'plan')}${goals.length ? '' : ' for all goals'}, the best match first.</p>${list.map(card).join('')}
    <p class="dim small">Flexible: the workouts follow your days. Fixed: every day of every week is already decided.</p></main>`;
};
V.plan = () => `${head('My splits')}<main class="pad-cta">
  <section class="card"><h3>Days you can train</h3>${dayPicker(freeDays(data), 'data-free="1"')}</section>
  ${E.weekLength(data) ? myWeek() : ''}
  <div><h2>Splits</h2><p class="dim">Tap the ones you want to follow. The app shares your days between them.</p></div>
  ${findButton()}
  ${pickSplits() || '<p class="dim">No split yet. Create one in Workouts, at the top left of Home.</p>'}</main><div class="cta">${btn('back', `DONE: ${plural(E.weekLength(data), 'workout')} a week`, 'big')}</div>`;

// Creating a workout: what to train, then which exercises. Nothing is saved before the last step.
const AREAS = () => [...Object.entries(MUSCLES).map(([k, m]) => [k, m.name]), ['mobility', 'Stretching']];
const areaNames = (m) => AREAS().filter(([k]) => m.includes(k)).map(([, t]) => t).join(' + ');
V.newWorkout = ({ title, m, split }) => `${head('New workout')}<main class="pad-cta">
  <div class="field">What do you want to train?<div class="tiles">${AREAS().map(([k, t]) => btn('area', `${m.includes(k) ? icon('check', 18) : ''}${t}`, 'tile ' + (m.includes(k) ? 'on' : ''), `data-k="${k}" aria-pressed="${m.includes(k)}"`)).join('')}</div></div>
  <label class="field">Name (optional)<input data-i="draftName" maxlength="40" autocomplete="off" value="${esc(title)}" placeholder="${esc(areaNames(m) || 'My workout')}"></label>
  <label class="field">Split<select data-c="draftSplit"><option value="">No split for now</option>${data.routines.map((s) => `<option value="${s.id}" ${s.id === split ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
  </main><div class="cta">${btn('draftNext', `CHOOSE EXERCISES ${icon('next', 22)}`, 'big')}</div>`;

// Choosing exercises. With `sel` in the route, several can be ticked before adding them.
// cat: the big category ('mine': the ones of the new workout). tags: the ones ticked under it. The weights are in tags.js.
const filter = { q: '', cat: '', tags: [], sort: 'fit' };
const setFilter = (cat = '', q = '') => Object.assign(filter, { q, cat, tags: [] });
const draftCats = (m) => m.flatMap((k) => AREA_CATS[k] || []);
const filterCats = () => (filter.cat === 'mine' ? draftCats(route().draft?.m || []) : filter.cat ? [filter.cat] : []);
const mainNames = (e) => e.main.map((p) => PARTS[p]?.name).filter(Boolean).join(' + ') || (e.muscles.cardio ? 'Cardio' : 'Stretching');
// Swap during a workout: the exercises of the same family come first, with the weight to use.
const swapFamily = () => { const { mode, n } = route(), it = mode === 'liveSwap' ? data.active?.items[n] : null; return it ? { it, fam: E.family(it.ex) } : null; };
const sameFamily = (e, sw) => { if (!sw?.fam.includes(e.id)) return ''; const g = suggestion({ ex: e.id, scheme: sw.it.scheme }); return `<small class="accent">Same family${g.weight ? `, about ${fmtW(g.weight)}` : ''}</small>`; };
const pickRow = (e, sw) => {
  const { sel, mode, id } = route(), on = !!sel?.includes(e.id);
  const there = mode === 'add' ? getWorkout(id)?.items : mode === 'liveAdd' ? data.active?.items : null;
  return `<div class="prow ${on ? 'on' : ''}" data-row="${esc(e.id)}"><button class="ex" data-a="pick" data-ex="${esc(e.id)}" ${sel ? `aria-pressed="${on}"` : ''}>${img(e)}<span class="grow"><b>${esc(e.name)}</b><small class="dim">${mainNames(e)}, ${esc(e.equipment)}</small>${there?.some((i) => i.ex === e.id) ? '<small class="accent">Already in this workout</small>' : ''}${sameFamily(e, sw)}</span>${state.ex[e.id] ? lvl(exLevel(e.id)) : ''}${sel ? `<span class="mark">${icon(on ? 'check' : 'plus', 20)}</span>` : ''}</button>
    ${mode === 'browse' ? btn('addTo', icon('plus', 22), 'side', `data-ex="${esc(e.id)}" aria-label="Add ${esc(e.name)} to a workout"`) : btn('go', icon('info', 22), 'side dim', `data-to="exercise" data-id="${esc(e.id)}" aria-label="Details of ${esc(e.name)}"`)}</div>`;
};
// The exercises that fit the words, the category and these tags: [exercise, how well it fits].
const found = (tags = filter.tags) => {
  const words = filter.q.toLowerCase().split(/\s+/).filter(Boolean), cats = filterCats();
  return [...E.exercises.values()].map((e) => { const a = fitTags(e, cats, tags), b = a && match(e, words); return [e, a && b ? a + b : 0]; }).filter(([, n]) => n);
};
const pickList = () => {
  const sw = swapFamily(), fam = !filter.q.trim() && !filter.tags.length && sw?.fam || [], fit_ = new Map(found());
  for (const id of fam) if (!fit_.has(E.getEx(id))) fit_.set(E.getEx(id), 0);
  const byName = (a, b) => a.name.localeCompare(b.name), near = (e) => (sw?.fam.includes(e.id) ? 1 : 0);
  const all = [...fit_.keys()].sort(filter.sort === 'name' ? byName : (a, b) => near(b) - near(a) || fit_.get(b) - fit_.get(a) || popularity(b) - popularity(a) || byName(a, b));
  return all.map((e) => pickRow(e, sw)).join('') || `<div class="card empty"><h3>Nothing found</h3><p class="dim">Try another word${filter.cat || filter.tags.length ? ', tap All' : ''} or create it yourself.</p></div>`;
};
// The tags under the category. The ones that would leave nothing are switched off.
const tagChips = () => under(filter.cat).map((block) => block.map((t) => {
  const on = filter.tags.includes(t);
  return btn('tag', TAGS[t][0], 'chip ' + (on ? 'on' : ''), `data-t="${t}" aria-pressed="${on}" ${on || found([...filter.tags, t]).length ? '' : 'disabled'}`);
}).join('')).join('<i></i>');
const foundLine = () => `<span class="dim small" role="status">${plural(found().length, 'exercise')}</span>${filter.tags.length ? btn('clearTags', `Clear (${filter.tags.length})`, 'text small', `aria-label="Clear ${plural(filter.tags.length, 'tag')}"`) : ''}`;
const refreshPicks = (top = true) => { const row = $('#tags'), x = row.scrollLeft; row.innerHTML = tagChips(); row.scrollLeft = x; $('#found').innerHTML = foundLine(); $('#results').innerHTML = pickList(); if (top) scrollTo(0, 0); };
const pickCta = () => { const { sel, mode } = route(), n = sel?.length; return n ? btn('addPicked', `${mode === 'create' ? 'CREATE WITH' : 'ADD'} ${n} EXERCISE${n > 1 ? 'S' : ''}`, 'big') : ''; };
V.picker = ({ mode, draft }) => `${head({ browse: 'Exercises', liveSwap: 'Swap for', goal: 'Goal for' }[mode] || 'Choose exercises')}<main class="pad-cta">
  <div class="finder"><label class="searchbox">${icon('search', 20)}<input type="search" data-i="search" value="${esc(filter.q)}" placeholder="Search by name or muscle" aria-label="Search exercises" autocomplete="off"></label>
  <div class="chips scroll" id="cats">${[...(draftCats(draft?.m || []).length > 1 ? [['mine', areaNames(draft.m)]] : []), ['', 'All'], ...CATEGORIES.map((c) => [c, TAGS[c][0]])].map(([k, t]) => btn('filter', t, 'chip ' + (filter.cat === k ? 'on' : ''), `data-m="${k}" aria-pressed="${filter.cat === k}"`)).join('')}</div>
  <div class="chips scroll sub" id="tags" aria-label="Refine">${tagChips()}</div></div>
  ${btn('newExercise', `${icon('plus', 18)} Create your own exercise`, 'line')}
  <div class="between sortline"><span id="found">${foundLine()}</span><div class="seg" role="group" aria-label="Order">${[['fit', 'Relevance'], ['name', 'A–Z']].map(([k, t]) => btn('sortBy', t, filter.sort === k ? 'on' : '', `data-k="${k}" aria-pressed="${filter.sort === k}"`)).join('')}</div></div>
  <section class="list" id="results">${pickList()}</section></main><div class="cta" id="pickcta">${pickCta()}</div>`;

V.exercise = ({ id }) => {
  const e = E.getEx(id), x = state.ex[id];
  if (!e) return V.workouts();
  const L = E.level(x?.xp || 0, e.curve), hist = x?.history || [], g = suggestion({ ex: id, scheme: hist.at(-1)?.scheme || e.scheme });
  const label = { weight: 'Estimated one-rep max', body: 'Best set (reps)', hold: 'Longest hold', cardio: 'Longest session', assist: 'Progress score', carry: 'Progress score' }[e.type];
  const val = (v) => (e.type === 'weight' ? fmtW(v) : e.type === 'hold' ? fmtSec(v) : e.type === 'cardio' ? num(v / 60, 0) + ' min' : num(v, 1));
  const versions = VERSIONS.find((v) => v.some(([x]) => x === id)) || [];
  return `${head(esc(e.name))}<main>
    ${versions.length ? `<div class="seg" style="--n:${versions.length > 4 ? 3 : versions.length > 3 ? 2 : versions.length}">${versions.map(([x, t]) => btn('exVersion', t, x === id ? 'on' : '', `data-id="${esc(x)}" aria-pressed="${x === id}"`)).join('')}</div>` : ''}
    ${e.own && canLive() ? `<div class="bigimg live" data-live="${esc(e.id)}"></div>` : `<div class="bigimg" data-frames="${e.art ? esc(e.id) : ''}">${img(e, 1, 'photo')}</div>`}
    <section class="card"><div class="between"><h3>Level ${L.level}</h3><span class="dim small">${L.left} XP to next</span></div>${bar(L.progress, THEME.accent)}
      <div class="chips"><span class="chip">${esc(e.equipment)}</span>${e.muscles.cardio ? `<span class="chip on">Cardio</span>` : ''}</div></section>
    ${Object.keys(e.parts).length ? `<section class="card"><h3>Muscles</h3><div class="worked">${exerciseMap(e, 'both', null)}<div>${[['Main', e.main, 'on'], ['Secondary', e.helps, ''], ['Accessory', e.minor, 'faint']].map(([t, l, on]) => [t, l.filter((p) => PARTS[p]), on]).filter(([, l]) => l.length).map(([t, l, on]) => `<h4>${t}</h4><div class="chips">${l.map((p) => `<span class="chip ${on}">${PARTS[p].name}</span>`).join('')}</div>`).join('')}</div></div></section>` : ''}
    ${liftCard(id)}
    <section class="card"><h3>Next time</h3><p class="target">${g.program ? '' : g.scheme.name + ': '}${fmtTarget(g)}</p><small class="dim">${g.why}</small>${nextStepLine(e)}</section>
    ${programCard(id)}
    ${hist.length ? `<section class="card"><div class="between"><h3>${label}</h3><b class="accent">${val(x.best)}</b></div>${chart(hist.slice(-20).map((h) => h.best))}
      ${hist.slice(-5).reverse().map((h) => `<p class="log"><span class="dim">${date(h.t)}</span> ${fmtSets(e, h.sets)}</p>`).join('')}</section>` : '<p class="dim center">No sets recorded yet.</p>'}
    ${stack.at(-2)?.sel ? btn('pickHere', stack.at(-2).sel.includes(id) ? 'Remove from my selection' : `${icon('plus', 20)} Select this exercise`, 'big alt', `data-ex="${esc(id)}"`) : btn('addTo', `${icon('plus', 20)} Add to a workout`, 'big alt', `data-ex="${esc(id)}"`)}
    ${btn('newGoal', `${icon('target', 18)} Set a main goal`, 'line', `data-ex="${esc(id)}"`)}
    ${data.settings.lab ? `<section class="card lab"><h3>Tuning (hidden)</h3><label class="field">Hidden category<select data-c="labCat" data-id="${esc(id)}">${Object.keys(E.T.categories).map((c) => `<option ${c === e.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="field">XP multiplier for this exercise<input inputmode="decimal" data-c="labXp" data-id="${esc(id)}" value="${num(E.T.exercises[id]?.xp ?? 1)}"></label></section>` : ''}
  </main>`;
};
// Squat, bench press and deadlift: the color of the strength, next to the body weight.
function liftCard(id, small) {
  const t = E.strengthTier(id, state, data.settings, data.profile.sex);
  if (!t) return '';
  const [, color, name] = TIERS[t.tier], e = E.getEx(id), next = TIERS[t.tier + 1];
  const text = !data.settings.bodyweight ? 'Add your body weight in Settings.' : !t.max ? 'Not trained yet' : next ? `${next[2][0].toUpperCase() + next[2].slice(1)} from ${fmtMax(t.next)}` : 'The highest color';
  const line = `<div class="lcell"><div class="between"><span>${small ? esc(e.name) : 'One-rep max'}</span><b style="color:${color}">${t.max ? `${fmtMax(t.max)}, ${num(t.ratio, 2)} × body` : 'New'}</b></div>${bar(t.share, color)}<small class="dim">${text}</small></div>`;
  return small ? btn('go', line, 'plain', `data-to="exercise" data-id="${id}"`) : `<section class="card"><h3>Strength: <span style="color:${color}">${name}</span></h3>${line}</section>`;
}
const fmtMax = (kg) => `${num(kg / E.unitKg(U()), 0)} ${U()}`;
const onProgram = (id) => state.programs.find((p) => p.ex === id && !p.end && (E.T.programs[p.kind].perWeek === 1 || p.done < p.size));
function programCard(id) {
  const list = Object.entries(E.T.programs).filter(([, p]) => p.lifts.includes(id)), on = onProgram(id);
  if (!list.length) return '';
  if (on) { const P = E.T.programs[on.kind], n = P.perWeek === 1 ? on.done % P.weeks : on.done, of = P.perWeek === 1 ? P.weeks : on.size;
    return `<section class="card"><div class="between"><h3>${E.T.schemes[on.kind].name}</h3><span class="dim small">${n} of ${of} workouts</span></div>${bar(n / of, THEME.accent)}<small class="dim">${P.text}</small>${btn('endProgram', 'Stop this program', 'line', `data-id="${on.id}"`)}</section>`; }
  return `<section class="card"><h3>Programs</h3>${list.map(([k, p]) => btn('program', `<span class="grow"><b>${E.T.schemes[k].name}</b><small class="dim">${p.text}</small></span>${icon('next', 18)}`, 'plain hist', `data-kind="${k}" data-ex="${id}"`)).join('')}</section>`;
}
function chart(v) {
  if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const pts = v.map((y, i) => [6 + (i / (v.length - 1)) * 288, 74 - ((y - lo) / span) * 62]);
  return `<svg class="chart" viewBox="0 0 300 84" role="img" aria-label="Progress over ${v.length} sessions"><polyline points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="4.5"/></svg>`;
}

// ---------- quests ----------
const questRow = (q) => { const v = Math.min(q.target, state.stat(q.stat)); return `<div class="quest ${q.done ? 'done' : ''}"><div class="between"><span>${q.done ? icon('check', 16) + ' ' : ''}${esc(q.text)}</span><span class="accent">+${q.xp}</span></div><div class="count">${bar(v / q.target, '#2fe0ff')}<small class="dim">${num(v, 0)}/${q.target}</small></div></div>`; };

const goalAmount = (g, v = g.target) => (g.kind === 'w' ? fmtW(v) : g.kind === 'r' ? `${num(v, 0)} reps` : g.kind === 's' ? (E.getEx(g.ex)?.type === 'cardio' ? `${num(v / 60, 1)} min` : fmtSec(v)) : `${showKm(v)} ${distUnit()}`);
const goalText = (g) => `${E.getEx(g.ex)?.name || 'Exercise'}, ${goalAmount(g)}`;
// Quests and scores are two sides of one page: what to do this week, and how it went.
const questHead = (on) => `<header class="top"><span class="round ghost"></span><h1>Quests</h1><span class="round ghost"></span></header><main>
  <div class="seg">${[['quests', 'target', 'To do'], ['scores', 'trophy', 'Scores']].map(([id, ic, t]) => btn('tab', `${icon(ic, 18)} ${t}`, on === id ? 'on' : '', `data-to="${id}" aria-pressed="${on === id}"`)).join('')}</div>`;
V.quests = () => {
  const w = state.week, plan = E.weekLength(data), boss = weekBoss();
  return `${questHead('quests')}
    <section class="card main-quest"><div class="between"><h3>${plan ? 'Finish your week' : 'Choose your splits on Home'}</h3><span class="accent">+${E.T.mainQuestXp}</span></div><div class="count">${bar(plan ? w.sessions / plan : 0, THEME.accent)}<small class="dim">${w.sessions}/${plan} workouts</small></div></section>
    ${plan ? `<section class="card"><div class="between"><h3>Boss of the week</h3>${boss ? `<span class="accent">+${E.T.boss.xp}</span>` : ''}</div>${bossLine(boss)}${boss && !w.fight ? `<p class="dim small">${BOSS_WHY[w.boss.type]}</p>` : ''}</section>` : ''}
    <section class="card"><div class="between"><h3>Side quests</h3><span class="dim small">New every Monday</span></div>${w.quests.map(questRow).join('') || '<p class="dim">Choose your splits first.</p>'}</section>
    <section class="card"><div class="between"><h3>My goals</h3>${btn('go', `${icon('plus', 18)} Add`, 'text', 'data-to="picker" data-mode="goal" aria-label="Add a goal"')}</div>${data.goals.map((g) => { const best = state.ex[g.ex]?.max[g.kind] || 0, ok = state.goalsDone[g.id];
      return `<div class="quest ${ok ? 'done' : ''}"><div class="between"><span>${ok ? icon('check', 16) + ' ' : ''}${esc(goalText(g))}</span>${btn('dropGoal', icon('x', 16), 'mini', `data-id="${g.id}" aria-label="Remove goal"`)}</div>${bar(ok ? 1 : best / g.target, '#ff4f9a')}<small class="dim">${ok ? `Reached ${date(ok)}` : `Best so far: ${best ? goalAmount(g, best) : 'none'}`}</small></div>`; }).join('') || '<p class="dim">Choose a target, like a 100 kg squat.</p>'}</section>
  </main>${tabs('quests')}`;
};

// A skill: one small bar for each goal, and the next one. Open, it shows them all.
const openLadders = new Set(); // also holds 'muscles', the panel under the body
const bestText = (s) => { const v = E.skillBest(s, { ex: state.ex, snap: state }), n = s.need; return !v ? '' : n.kg ? fmtW(v) : n.bodyweight ? (data.settings.bodyweight ? fmtMax(v * data.settings.bodyweight) : `${num(v, 2)} × body`) : n.reps ? plural(v, 'rep') : n.sec ? fmtSec(v) : n.min ? `${num(v, 0)} min` : n.km ? `${num(v, 1)} km` : `LV ${Math.floor(v)}`; };
function ladderCard(l) {
  const at = { ex: state.ex, snap: state }, steps = l.steps.map((s) => ({ ...s, on: state.unlocked[s.id], p: state.unlocked[s.id] ? 1 : E.skillProgress(s, at) })), done = steps.filter((s) => s.on).length, next = steps.find((s) => !s.on), open = openLadders.has(l.id), best = next && bestText(next);
  return `<div class="ladder ${open ? 'open' : ''}">${btn('ladder', `<span class="between"><b>${esc(l.name)}</b><span class="dim small">${done}/${steps.length} ${icon('down', 16)}</span></span>
    <span class="pips" aria-hidden="true">${steps.map((s) => `<i style="--p:${s.on || s === next ? s.p : 0}" class="${s.on ? 'on' : s === next ? 'next' : ''}"></i>`).join('')}</span>
    <span class="between small"><span>${next ? `Next: <b>${esc(next.label)}${next.need.bodyweight && data.settings.bodyweight ? `, ${fmtMax(next.need.bodyweight * data.settings.bodyweight)}` : ''}</b>` : '<b>All goals reached</b>'}</span><span class="dim">${best ? `Best ${best}` : ''}</span></span>`, 'lhead', `data-id="${l.id}" aria-expanded="${open}"`)}
    ${open ? `<div class="rungs">${steps.map((s) => `<div class="rung ${s.on ? 'on' : s === next ? 'next' : ''}"><span class="gem" style="--p:${s.p}">${s.on ? icon('check', 16) : s.n + 1}</span><span class="grow">${esc(s.label)}${s.need.bodyweight ? `<small class="dim">${data.settings.bodyweight ? `${fmtMax(s.need.bodyweight * data.settings.bodyweight)} for you` : 'Add your body weight in Settings'}</small>` : s.nick ? `<small class="dim">${esc(s.nick)}</small>` : ''}</span><small class="${s.on ? 'accent' : 'dim'}">${s.on ? date(s.on) : `${Math.floor(s.p * 100)}%`}</small></div>`).join('')}
      ${l.ex ? btn('go', `${icon('next', 16)} Go to ${esc(E.getEx(l.ex).name)}`, 'text', `data-to="exercise" data-id="${l.ex}"`) : ''}</div>` : ''}</div>`;
}
// Only the highest new goal of each skill is worth a scene: a first 80 kg also gives the 40 and the 60.
const topSkills = (list) => list.filter((s) => !list.some((x) => x.ladder === s.ladder && x.n > s.n));
const afterSkill = (s) => { const l = E.ladders(data.settings)[s.trait].find((x) => x.id === s.ladder), n = l?.steps.find((x) => x.n > s.n); return n ? `Next: ${n.label[0].toLowerCase()}${n.label.slice(1)}` : 'Every goal of this skill is reached'; };
V.body = () => { const open = openLadders.has('muscles'), low = state.paused ? 0 : levelList(state).filter((m) => m.last && m.daysLeft != null && m.daysLeft <= 0).length, cell = (m) => levelCell(m, m.xp > 0 ? `LV ${m.level}` : 'New', `<small class="${m.daysLeft != null && m.daysLeft <= 0 ? 'bad' : 'dim'}">${muscleNote(m)}</small>`); return `<header class="top"><span class="round ghost"></span><h1>Body</h1><span class="round ghost"></span></header><main>
  <section class="card"><h3>Muscle levels</h3>${levelMap(state.parts, 'wide')}
    <div class="scale-key" role="img" aria-label="Colors by level: ${TIERS.map(([n, , name]) => `${name} from ${n}`).join(', ')}">${TIERS.map(([n, color]) => `<span><i style="background:${color}"></i>LV ${n}</span>`).join('')}</div>
    <div class="ladder ${open ? 'open' : ''}">${btn('ladder', `<span class="between"><b>Level of each muscle</b><span class="small ${low ? 'bad' : 'dim'}">${low ? `${low} dropping ` : ''}${icon('down', 16)}</span></span>`, 'lhead', `data-id="muscles" aria-expanded="${open}"`)}
    ${open ? `<div class="rungs">${PART_GROUPS.map(([title, ids]) => `<h4>${title}</h4><div class="lgrid">${levelList(state).filter((m) => ids.includes(m.id)).map(cell).join('')}</div>`).join('')}
    <h4>Heart</h4>${cell(levelList(state).at(-1))}</div>` : ''}</div></section>
  ${skillCard()}
  <section class="card"><h3>Big lifts</h3><p class="dim small">Colored by your one-rep max compared with your body weight.</p>${Object.keys(E.T.strength.gold).map((id) => liftCard(id, true)).join('')}</section>
  <section class="card"><h3>Life skills</h3><p class="dim small">Tap a skill to see all its goals.</p></section>
  ${Object.entries(E.ladders(data.settings)).map(([k, list]) => { const L = state.traits[k], t = TRAITS[k];
    return `<section class="card tree" style="--c:${t.color}"><div class="between"><h3 style="color:${t.color}">${t.name}</h3><b>LV ${L.level}</b></div>${bar(L.progress, t.color)}<div class="ladders">${list.map(ladderCard).join('')}</div></section>`; }).join('')}
  </main>${tabs('body')}`; };
function muscleNote(m) {
  if (!m.last) return 'Not trained yet';
  if (state.paused) return 'Frozen';
  if (m.daysLeft == null) return 'Holds its level';
  if (m.daysLeft <= 0) return m.peak > m.level ? `Dropping, was ${m.peak}` : 'XP is dropping';
  return m.daysLeft < 1 ? 'Train it today' : `Holds ${plural(Math.floor(m.daysLeft), 'day')}`;
}

// ---------- skill tree (skilltree.js): the star map and the big map ----------
let sky = null, hand = null;
const skyOf = () => { if (sky?.E !== E) sky = { E, K: createSky(E) }; return sky.K; };
const skyRead = () => skyOf().read(state, { variants: data.profile.variants, sex: data.profile.sex, unit: U() });
const starPic = (n, move) => { const frame = move && !still() ? 'move' : 1; return `<img class="px" alt="" draggable="false" src="${n.lift ? `img/plates/${n.ex}-${n.i ? SKY.lifts[n.lift].kg[data.profile.sex === 'f' ? 'f' : 'm'][n.i - 1] : SKY.lifts[n.lift].first}/${frame}.webp` : ownFrame(n.ex, frame)}">`; };
const starName = (n, R) => `${skyOf().name(n)}${n.lift && n.i ? ` ${starGoal(n, R.st[n.id].goal, R.unit)}` : ''}`;
function skillCard() {
  const K = skyOf(), R = skyRead(), [ok, all] = R.count(K.nodes);
  return `<section class="card"><div class="between"><h3>Skill tree</h3><span class="dim small">${ok} of ${all} stars lit</span></div>
    ${btn('go', mapDots(K, R), 'sk-open', 'data-to="skills" data-view="map" aria-label="Open the big map of all skills"')}
    <div class="sk-mini">${K.groups.map((g) => { const [a, b] = R.count(K.nodes.filter((n) => n.g === g)); return btn('go', `<b>${g}</b><small>${a}/${b}</small>`, '', `data-to="skills" data-g="${g}" style="--c:${SKY.colors[g]}" aria-label="${g}: ${a} of ${b} stars"`); }).join('')}</div></section>`;
}
V.skills = (r) => {
  const K = skyOf(), R = skyRead(), map = r.view === 'map', g = r.g ||= 'Push', list = map ? K.nodes : K.nodes.filter((n) => n.g === g), [ok, all] = R.count(list);
  const now = map ? [] : list.filter((n) => R.st[n.id].s === 'now').sort((a, b) => R.st[b.id].p - R.st[a.id].p);
  return `<div class="sk" style="--c:${SKY.colors[g]}"><canvas></canvas><div class="sk-view ${map ? 'sk-map' : 'sk-scroll'}"></div>
    <div class="sk-bar"><header class="top">${btn('back', icon('back'), 'round', 'aria-label="Back"')}<div class="seg" role="group" aria-label="Skill tree">${[['', 'Star map'], ['map', 'Big map']].map(([k, t]) => btn('skyView', t, map === !!k ? 'on' : '', `data-k="${k}" aria-pressed="${map === !!k}"`)).join('')}</div><span class="round ghost"></span></header>
      <div class="sk-tabs ${map ? 'two-lines' : ''}">${K.groups.map((x) => { const [a, b] = R.count(K.nodes.filter((n) => n.g === x)); return map ? btn('mapGroup', `<b>${x}</b><small>${a}/${b}</small>`, '', `data-g="${x}" style="--c:${SKY.colors[x]}" aria-label="Zoom on ${x}, ${a} of ${b} stars lit"`) : btn('skyGroup', x, x === g ? 'on' : '', `data-g="${x}" style="--c:${SKY.colors[x]}" aria-pressed="${x === g}"`); }).join('')}</div>
      <p class="sk-count">${ok} of ${all} stars lit${g === 'Lifts' && !map ? `, total ${num(R.total)} ${R.unit}` : ''}</p></div>
    ${map ? `<div class="sk-zoom">${[[1.6, '+', 'Zoom in'], [.62, '−', 'Zoom out'], [0, 'All', 'Show everything']].map(([z, t, l]) => btn('mapZoom', t, '', `data-z="${z}" aria-label="${l}"`)).join('')}</div>` : now.length ? `<div class="sk-strip"><p>Open now</p><div>${now.map((n) => { const x = R.st[n.id]; return btn('star', `${starPic(n)}<span><b>${esc(starName(n, R))}</b><small>${n.lift && !n.i ? 'Not tried yet' : `${x.n ? `${num(x.n)} of ` : 'Goal: '}${starGoal(n, x.goal, R.unit)}`}</small></span>`, '', `data-id="${n.id}"`); }).join('')}</div></div>` : ''}</div>`;
};
// After the page is on screen: draw the sky in the room between the bars.
function drawSky() {
  const page = $('.sk'); hand = null; if (!page) return;
  const r = route(), v = $('.sk-view', page), K = skyOf(), R = skyRead(), top = $('.sk-bar', page).offsetHeight, X = { K, R, esc, pic: starPic, w: page.clientWidth, h: page.clientHeight, top, bottom: $('.sk-strip', page)?.offsetHeight || 24 };
  night($('canvas', page));
  if (r.view === 'map') { v.dataset.top = top; v.dataset.bottom = $('.sk-zoom', page).offsetHeight + 20; v.innerHTML = mapHtml(X); hand = mapHands(v, mapBox(K), r.cam ||= {}, still()); return; }
  v.innerHTML = starsHtml(X, r.g);
  const now = [...v.querySelectorAll('.sk-n[data-s=now]')], mid = now.length ? now.reduce((a, n) => a + n.offsetTop, 0) / now.length : v.scrollHeight;
  v.scrollTop = r.at ?? mid - (X.h + top - X.bottom) / 2; v.onscroll = () => { r.at = v.scrollTop; };
}
// One star, up close.
async function openStar(id) {
  const K = skyOf(), R = skyRead(), n = K.at(id), x = R.st[id], B = TREE[n.b], c = SKY.colors[n.g], says = (y, goal) => `${esc(K.name(K.at(y)))}, ${starGoal(K.at(y), goal, R.unit)}`;
  const goal = n.lift ? (n.i ? `Goal: one rep ${SKY.lifts[n.lift].added ? 'with' : 'at'} ${starGoal(n, x.goal, R.unit)}` : 'Goal: a first session, any weight') : n.club ? `Goal: ${starGoal(n, x.goal, R.unit)} in total` : `Goal: ${starGoal(n, x.goal, R.unit)} in one set`;
  const first = x.s !== 'far' && x.s !== 'next' ? '' : n.club ? '' : n.lift ? (n.up ? esc(starName(K.at(n.up), R)) : '') : n.i ? says(n.up, K.at(n.up).goal) : [B.from, B.and].filter(Boolean).map(([y, g]) => says(y, g)).join(' and ');
  const opens = n.lift || n.club ? [] : [B.steps[n.i + 1]?.[0], ...Object.values(TREE).filter((T) => T.from?.[0] === id || T.and?.[0] === id).map((T) => T.steps[0][0])].filter(Boolean);
  const note = x.s === 'soon' ? 'This exercise is not in the app yet.' : n.club ? `Your best: ${SKY.total.map((b) => `${SKY.lifts[b].short.toLowerCase()} ${num(R.best[b])}`).join(' + ')} = ${num(R.total)} ${R.unit}` : n.lift && SKY.lifts[n.lift].added ? 'The weight on your belt, without your body weight.' : n.lift && SKY.total.includes(n.lift) ? 'It also counts for the crowns: bench + squat + deadlift.' : '';
  const v = await sheet(starName(n, R), `<div class="sk-card" style="--c:${c}">${n.club || x.s === 'soon' ? `<span class="sk-pic">${n.club ? `<i class="sk-crown ${x.s}"></i>` : '<i class="sk-soon">?</i>'}</span>` : `<span class="sk-pic">${starPic(n, true)}</span>`}
      <div><b class="sk-state">${x.s === 'now' ? (x.n ? 'Training now' : 'Ready to try') : n.ult && x.s !== 'done' && x.s !== 'soon' ? 'Ultimate challenge, locked' : SAYS[x.s][0].toUpperCase() + SAYS[x.s].slice(1)}</b><p>${goal}</p>${x.s !== 'done' && x.s !== 'soon' && x.n ? `${bar(x.p, c)}<p class="dim small">Best: ${starGoal(n, num(x.n), R.unit)}</p>` : ''}</div></div>
      ${first ? `<p class="dim small">First: ${first}</p>` : ''}${opens.length ? `<p class="dim small">Opens: ${opens.map((y) => esc(K.name(K.at(y)))).join(', ')}</p>` : ''}${note ? `<p class="dim small">${note}</p>` : ''}`,
    [...(n.ex && x.s !== 'soon' ? [['ex', 'Open the exercise', 'big alt']] : []), ['', 'Close', 'text center']]);
  if (v === 'ex') go('exercise', { id: n.ex });
}

V.scores = () => {
  const now = Date.now(), weeks = Array.from({ length: 8 }, (_, i) => { const d = new Date(weekStart(now)); d.setDate(d.getDate() - 7 * (7 - i)); const k = weekKey(d.getTime()); return { k, start: d.getTime(), score: state.weeks[k]?.score || 0 }; });
  const cur = weeks[7].score, into = now - weeks[7].start;
  const lastSoFar = state.sessions.filter((s) => s.end >= weeks[6].start && s.end <= weeks[6].start + into && s.end < weeks[7].start).reduce((a, s) => a + state.results[s.id].score, 0);
  const past = Object.values(state.weeks).filter((w) => w.key !== weeks[7].k && w.sessions);
  const best = Math.max(0, ...past.map((w) => w.score)), max = Math.max(1, ...weeks.map((w) => w.score));
  const board = [{ n: data.profile.name || APP.noName, s: cur, me: true, d: 'You, this week' }];
  if (past.length) { board.push({ n: 'Last-week you', s: weeks[6].score, d: 'Full week' }, { n: 'Best-ever you', s: best, d: 'Your record week' }); }
  for (const f of data.friends) board.push({ n: f.n, s: f.w === weeks[7].k ? f.s : 0, d: f.w === weeks[7].k ? `Level ${f.l}` : 'No score this week', id: f.id });
  board.sort((a, b) => b.s - a.s);
  const runs = state.runs.filter((r) => r.end).slice(-6).reverse();
  return `${questHead('scores')}
    <section class="card"><div class="score"><small>This week</small><b>${cur}</b><span>points</span>${past.length ? `<p class="${cur >= lastSoFar ? 'accent' : 'dim'}">${cur === lastSoFar ? 'Level with' : `${Math.abs(cur - lastSoFar)} ${cur > lastSoFar ? 'ahead of' : 'behind'}`} last week at this point</p>` : '<p class="dim">Your first week sets the score to beat.</p>'}</div>
      ${past.length ? `<div class="weeks" role="img" aria-label="Points of the last 8 weeks: ${weeks.map((w) => w.score).join(', ')}">${weeks.map((w, i) => `<div class="${i === 7 ? 'on' : ''}"><small>${w.score || ''}</small><i style="height:${(w.score / max) * 90}px"></i><span>${new Date(w.start).getDate()}/${new Date(w.start).getMonth() + 1}</span></div>`).join('')}</div>` : ''}</section>
    <section class="card"><h3>Leaderboard</h3><div class="seg">${[['all', 'Everyone'], ['me', 'Me and friends']].map(([k, n]) => btn('boardTab', n, boardTab === k ? 'on' : '', `data-k="${k}" aria-pressed="${boardTab === k}"`)).join('')}</div>
      ${boardTab === 'all' ? boardAll() : `${board.map((b, i) => rankRow(i + 1, b.n, b.d, b.s, b.id ? btn('dropFriend', icon('x', 16), 'mini', `data-id="${b.id}" aria-label="Remove ${esc(b.n)}"`) : '', b.me)).join('')}
      <div class="two">${btn('shareScore', 'Share my score', 'line')}${btn('addFriend', 'Add a friend', 'line')}</div>`}</section>
    <details class="card fold" ${route().past ? 'open' : ''}><summary><h3 class="grow">Past workouts</h3><span class="dim small">${state.sessions.length}</span></summary>${state.sessions.length ? `<p class="dim small">Slide a workout to the left to delete it.</p>${[...state.sessions].reverse().slice(0, 60).map((s) => `<div class="swipe">${btn('go', `<span class="grow"><b>${esc(s.name)}</b><small class="dim">${date(s.end)}</small></span><b>${state.results[s.id].score}</b>`, 'plain hist', `data-to="summary" data-id="${s.id}"`)}${btn('deleteSession', `${icon('trash', 20)}Delete`, 'del', `data-id="${s.id}" data-here="1" aria-label="Delete ${esc(s.name)}, ${date(s.end)}"`)}</div>`).join('')}` : '<p class="dim">Your workouts will appear here.</p>'}</details>
    <details class="card fold"><summary><h3 class="grow">Past runs</h3><span class="dim small">${runs.length || ''}</span></summary>${runs.map((r) => `<div class="event">${icon(r.end === 'done' ? (r.boss?.win ? 'skull' : 'flame') : 'x', 20)}<span class="grow">Run ${r.n}: ${r.end === 'done' ? (r.boss?.win ? 'boss defeated' : 'complete') : `ended at ${r.sessions.length} of ${r.length}`}</span><b>${r.score}</b></div>`).join('') || '<p class="dim">Each week of training is a run. Finish all its workouts.</p>'}</details>
  </main>${tabs('quests')}`;
};

let taps = 0;
// ---------- account ----------
const signing = { mode: 'create', email: '' };
function signForm(only) {
  const mode = only || signing.mode, fresh = mode === 'create';
  return `${only ? '' : `<div class="seg">${[['create', 'Create account'], ['sign', 'Sign in']].map(([k, n]) => btn('signMode', n, mode === k ? 'on' : '', `data-k="${k}" aria-pressed="${mode === k}"`)).join('')}</div>`}
    <form id="auth" class="col" data-mode="${mode}" novalidate><label class="field">Email<input name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(signing.email || cloud.email)}"></label>
      <label class="field">Password${fresh ? ', 8 characters or more' : ''}<input name="password" type="password" autocomplete="${fresh ? 'new-password' : 'current-password'}"></label>
      <p id="autherr" class="bad small" role="alert"></p>
      <button type="submit" class="big">${fresh ? 'CREATE ACCOUNT' : 'SIGN IN'}</button></form>
    ${fresh ? '' : btn('forgot', 'Forgot your password?', 'text center')}`;
}
V.account = () => `${head('Account')}<main>${cloud.on && cloud.status.state !== 'signin' ? `
  <section class="card"><h3>${esc(cloud.email)}</h3><p id="cloud" class="dim small" role="status">${cloudLine()}</p>${btn('syncNow', 'Copy now', 'line')}</section>
  <div id="mail">${mailNote()}</div>
  <section class="card"><h3>On a new phone</h3><p class="dim small">Open the app, tap "I have an account" and sign in. Everything comes back.</p></section>
  ${btn('signOut', 'Sign out', 'line')}${btn('deleteAccount', 'Delete my account', 'line danger')}` : `
  <section class="card"><div><h3>${cloud.on ? 'Sign in again' : 'Keep your progress safe'}</h3><p class="dim small">${cloud.on ? 'The online copy has stopped. Your data is still on this phone.' : 'With a free account, your workouts are copied online. If you change or lose your phone, sign in and get them back.'}</p></div>${signForm(cloud.on ? 'sign' : '')}</section>
  ${cloud.on ? btn('signOut', 'Sign out', 'line') : ''}`}
  ${safeCard()}
  <p class="dim small">${APP.name} also works without an account and without internet. The online copy has your name, body weight, workouts and goals. It is stored with Google Firebase, and the person who runs ${APP.name} could see it. If you join the leaderboard, people with an account see your nickname, level and points of the week.</p></main>`;

V.settings = () => {
  const s = data.settings, table = { ...E.T.steps[U()], ...(s.steps?.[U()] || {}) };
  return `${head('Settings')}<main>
    ${btn('go', `${icon('shield', 24)}<span class="grow"><b>${cloud.on ? esc(cloud.email) : 'Create a free account'}</b><small class="dim" ${cloud.on ? 'id="cloud"' : ''}>${cloud.on ? cloudLine() : 'Or sign in, to keep your progress online.'}</small></span>${icon('next', 20)}`, 'card acct', 'data-to="account"')}
    <section class="card"><label class="field">Name<input data-i="name" maxlength="24" autocomplete="off" value="${esc(data.profile.name)}" placeholder="${APP.noName}"></label>
      <div class="field">Sex${sexSeg()}</div>
      <div class="field">Weights in${unitSeg()}</div>
      <label class="field">Body weight (${U()}), for strength skills and weighted pull-ups<input inputmode="decimal" data-c="bw" value="${showW(s.bodyweight)}" placeholder="Optional"></label>
      <div class="between">Sounds${btn('sound', s.sound ? 'On' : 'Off', 'line short', `aria-pressed="${s.sound}"`)}</div></section>
    ${btn('go', `${icon('trophy', 24)}<span class="grow"><b>Past lifts</b><small class="dim">${data.past ? `${plural(Object.keys(data.past.lifts).length, 'lift')} saved, ${date(data.past.at)}` : 'Trained before? Get back part of your levels.'}</small></span>${icon('next', 20)}`, 'card acct', 'data-to="past"')}
    <section class="card"><h3>My experience</h3>${levelSeg('myLevel', data.profile.experience)}${data.profile.experience ? levelText(data.profile.experience) : ''}</section>
    <section class="card"><h3>Colors</h3><div class="themes">${Object.entries(THEMES).map(([id, t]) => { const on = (s.theme || DEFAULT_THEME) === id; return btn('theme', `<i style="--a:${t.accent};--b:${t.second}"></i>${t.name}`, on ? 'on' : '', `data-id="${id}" aria-pressed="${on}"`); }).join('')}</div></section>
    <section class="card"><h3>Smallest weight step (${U()})</h3><div class="grid2">${Object.keys(table).map((k) => `<label class="field">${k === 'other' ? 'Other' : k}<input inputmode="decimal" data-c="step" data-k="${k}" value="${num(table[k])}"></label>`).join('')}</div></section>
    <section class="card"><h3>Holiday or injury</h3><p class="dim small">Freezes your levels and your run until you come back.</p>${state.paused ? btn('endBreak', 'End my break', 'line on') : btn('startBreak', 'Start a break', 'line')}</section>
    <section class="card"><h3>Backup</h3><p class="dim small">${cloud.on ? 'Your data is copied to your account. You can also keep a file.' : 'Your data stays on this phone only. Save a copy in iCloud Drive or Files from time to time, or create an account.'}</p>
      <div class="two">${btn('backup', 'Export', 'line')}<label class="line filebtn">Import<input type="file" accept=".json,application/json" data-c="import"></label></div></section>
    <section class="card"><h3>Share the app</h3><p class="dim small">Friends get their own empty copy. They never see your data.</p>${btn('shareApp', 'Share link', 'line')}</section>
    ${APP.dev ? btn('go', `${icon('dev', 18)} Developer panel`, 'line', 'data-to="dev"') : ''}
    ${s.lab ? btn('go', 'Tuning lab', 'line', 'data-to="lab"') : ''}
    ${btn('reset', 'Erase everything', 'line danger')}
    <p class="dim small center">Illustrations: Workout Guide by Bryl Lim and Everkinetic, CC BY-SA 4.0.<br><button class="text dim" data-a="version">${APP.name} ${APP.version}</button></p></main>`;
};

V.lab = () => `${head('Tuning lab')}<main><p class="dim small">Write only the values you want to change. All levels, including past ones, are recalculated. Permanent defaults live in js/config.js.</p>
  <label class="field">My changes<textarea id="labtext" rows="12" spellcheck="false" autocapitalize="off" autocorrect="off">${esc(JSON.stringify(data.tuning, null, 2))}</textarea></label>
  <div class="two">${btn('labSave', 'Apply', 'line on')}${btn('labReset', 'Back to defaults', 'line')}</div>
  <p class="dim small">Example: {"xp": {"perSet": 12}, "exercises": {"bench-press": {"xp": 1.2}}}</p>
  <details class="card"><summary>All default values</summary><pre>${esc(JSON.stringify(TUNING, null, 2))}</pre></details></main>`;

// ---------- developer panel ----------
V.dev = () => `${head('Developer')}<main>
  <div class="note">${icon('shield', 20)}<span><b>Your real data is safe.</b> Simulations run on a copy that is never saved. Tap Stop at the top to get your data back.</span></div>
  ${SECTIONS.map((s) => `<section class="card"><div><h3>${s.title}</h3>${s.note ? `<p class="dim small">${s.note}</p>` : ''}</div><div class="devlist">${s.rows.map(([id, name, text]) => btn('dev', `<span class="grow"><b>${name}</b><small class="dim">${text}</small></span>${icon('play', 20)}`, 'devrow', `data-id="${id}"${s.test ? ' data-test="1"' : ''}`)).join('')}</div></section>`).join('')}
  <section class="card"><div><h3>Planned, not built yet</h3></div><div class="devlist">${NOT_BUILT.map(([name, text]) => `<div class="devrow"><span class="grow"><b>${name}</b><small class="dim">${text}</small></span></div>`).join('')}</div></section>
  ${btn('go', 'Tuning lab: change the numbers', 'line', 'data-to="lab"')}
  </main>${tabs('')}`;
const testBar = () => (real ? `<div class="testbar"><span class="grow"><b>Test mode</b>, nothing is saved${jump ? `. Date: ${date(Date.now())}` : ''}</span>${btn('stopTest', 'Stop', '')}</div>` : '');
const devApp = {
  get data() { return data; }, set data(d) { data = d; }, get E() { return E; }, get state() { return state; },
  intro: introGo,
  recalc: () => recalc(), reset: (...a) => reset(...a),
  tune: (t) => { data.tuning = t; rebuild(); recalc(); },
  skip: (days) => { jump += days * 864e5; Date.now = () => clock() + jump; },
  finish: (s) => { reset('summary', { id: s.id }); return playScenes(scenesFor(state.results[s.id]), data.settings.sound); },
  startLive: (p, sec, boss) => {
    const items = p.workout.items.filter((i) => E.getEx(i.ex)).map((i) => liveItem(i)), first = items[0].sets[0];
    if (boss) E.addBoss(items, boss, { done: false }, data.settings);
    else { if ('w' in first) first.w ??= 20; first.done = true; first.t = Date.now(); }
    data.active = { id: uid(), start: Date.now(), workoutId: p.workout.id, name: p.workout.name, routineId: p.split.id, due: p.due, slot: p.day, runLength: E.weekLength(data), items, rest: sec ? { end: Date.now() + sec * 1000, total: sec * 1000 } : null };
    keepAwake(); reset('live');
  },
};

// ---------- drawing ----------
let frameTimer;
function render(keep = false) {
  const y = keep ? scrollY : route().y || 0;
  root.innerHTML = testBar() + (data.onboarded ? V[route().name](route()) : V.welcome());
  root.classList.toggle('test', !!real);
  root.dataset.view = data.onboarded ? route().name : 'welcome';
  scrollTo(0, y);
  clearInterval(frameTimer);
  const f = $('[data-frames]');
  const own = f?.dataset.frames && E.getEx(f.dataset.frames)?.own; // our own art plays by itself (move.webp)
  if (!own && f?.dataset.frames && !still()) {
    let n = 0; const im = $('img', f), order = [1, 2, 3, 2];
    order.slice(1, 3).forEach((k) => { const p = new Image(); p.crossOrigin = 'anonymous'; p.src = `${IMAGE_BASE}${f.dataset.frames}/frame-${k}.svg`; });
    frameTimer = setInterval(() => { n = (n + 1) % 4; im.src = `${IMAGE_BASE}${f.dataset.frames}/frame-${order[n]}.svg`; }, 650);
  }
  const live = $('[data-live]');
  if (live) { const e = E.getEx(live.dataset.live); showLive(live, e.id, { name: e.name, play: !still(), failed: () => { live.classList.remove('live'); live.innerHTML = img(e, 1, 'photo'); } }); } // no 3D here: the pixel picture
  fetchNear();
  drawSky();
  if ($('#board')) loadBoard();
  if ($('.poster canvas')) poster($('.poster canvas'));
  const cat = $('#cats .on'); if (cat) cat.parentElement.scrollLeft = cat.offsetLeft - 60; // the chosen category in view
  drawRest();
}
function go(name, params = {}) { route().y = scrollY; stack.push({ name, ...params }); render(); }
function back() { if (route().edit) { route().edit = false; return render(true); } if (stack.length > 1) stack.pop(); else stack = [{ name: 'home' }]; render(); }
const reset = (name, params = {}) => { stack = ['home', 'quests', 'body', 'scores'].includes(name) ? [{ name }] : [{ name: 'home' }, { name, ...params }]; render(); };
// An illustration that cannot load shows the body map instead.
document.addEventListener('error', (ev) => { if (ev.target.tagName === 'IMG') ev.target.parentElement.classList.add('noimg'); }, true);

// ---------- rest timer ----------
let restTick;
function drawRest() {
  clearInterval(restTick);
  const el = $('#rest'), a = data?.active;
  if (!el) return;
  const all = a.items.flatMap((i) => i.sets), left = all.filter((s) => !s.done).length;
  const paint = () => {
    const ms = (a.rest?.end || 0) - Date.now();
    if (ms > 0) {
      const sec = Math.ceil(ms / 1000);
      el.innerHTML = `<div class="rest" style="--v:${ms / a.rest.total}">${icon('timer', 20)}<b>${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}</b><span class="grow">Rest</span>${btn('rest', '+30 s', 'text', 'data-d="30"')}${btn('rest', 'Skip', 'text accent', 'data-d="0"')}</div>`;
    } else {
      if (a.rest) { if (ms > -3000 && data.settings.sound) beep(); a.rest = null; persist(); }
      clearInterval(restTick);
      el.innerHTML = left ? '' : btn('finish', `${icon('bolt', 24)} FINISH WORKOUT`, 'big');
    }
  };
  paint();
  if (a.rest) restTick = setInterval(paint, 250);
}

let wake;
async function keepAwake() { try { wake = data.active ? await navigator.wakeLock?.request('screen') : (await wake?.release(), null); } catch { /* not supported */ } }

// ---------- workout flow ----------
function liveItem(item, extra = false) {
  const g = suggestion(item), sets = [];
  for (const x of g.warmups || []) sets.push({ ...blankSet(g, g.unit === 'reps' ? x.r : x.s, x.w), warm: true }); // a program's warm-ups, light to heavy
  g.fill.forEach((v, i) => { sets.push(blankSet(g, v, g.weights?.[i])); for (const p of g.parts?.[i] || []) sets.push({ ...blankSet(g, p.r, p.w), part: p.kind }); }); // then the drop or the mini-sets
  return { ex: item.ex, scheme: g.scheme.id, planned: g.sets, extra, ...(item.rx ? { rx: item.rx } : {}), ...(g.program ? { program: g.program } : {}), sets };
}
// The exercise to do now: the first one not finished. In a superset (A1, A2...) the one with the fewest sets done, so they take turns.
function nowItem(items) {
  const open = items.findIndex((i) => i.sets.some((s) => !s.done)), g = (i) => i?.rx?.group?.match(/^([A-Z])(\d)$/);
  if (open < 0 || !g(items[open])) return open;
  let a = open, b = open;
  while (a > 0 && g(items[a - 1])?.[1] === g(items[a])[1] && +g(items[a - 1])[2] < +g(items[a])[2]) a--;
  while (b < items.length - 1 && g(items[b + 1])?.[1] === g(items[b])[1] && +g(items[b + 1])[2] > +g(items[b])[2]) b++;
  const done = (i) => i.sets.filter((s) => s.done && !s.warm).length;
  return items.slice(a, b + 1).map((it, k) => [it, a + k]).filter(([it]) => it.sets.some((s) => !s.done)).reduce((x, y) => (done(y[0]) < done(x[0]) ? y : x))[1];
}
function blankSet(g, v, w = g.weight) {
  const s = { done: false };
  if (['weight', 'assist', 'carry'].includes(g.e.type)) s.w = w;
  if (g.unit === 'reps') s.r = v; else s.s = g.unit === 'min' ? v * 60 : v;
  return s;
}
function finishSession() {
  const a = data.active, now = Date.now();
  const lastDone = Math.max(...a.items.flatMap((i) => i.sets.filter((s) => s.done).map((s) => s.t)));
  const session = {
    id: a.id, workoutId: a.workoutId, name: a.name, start: a.start,
    end: now - lastDone > 2 * 36e5 ? lastDone : now, // finished long after the last set: use the set's time
    routineId: a.routineId, slot: a.slot, due: a.due, runLength: a.runLength, bw: data.settings.bodyweight,
    windows: E.windows(E.planIds(data), data.workouts),
    items: a.items.map((i) => ({ ex: i.ex, scheme: i.scheme, planned: i.planned, ...(i.rx ? { rx: i.rx } : {}), ...(i.extra ? { extra: true } : {}), ...(i.boss ? { boss: i.boss } : {}), ...(i.program ? { program: i.program } : {}), ...(i.hard != null ? { hard: i.hard } : {}),
      sets: i.sets.filter((s) => s.done).map(({ w, r, s, km, warm, boss, part }) => JSON.parse(JSON.stringify({ w: w ?? undefined, r: r ?? undefined, s: s ?? undefined, km: km ?? undefined, warm: warm || undefined, boss: boss || undefined, part: part || undefined }))) })),
  };
  data.sessions.push(session);
  data.active = null;
  changed(); keepAwake();
  for (const p of state.programs) if (!p.end && p.size > 3 && p.done >= p.size) { data.programs.find((x) => x.id === p.id).end = now; dropProgram(p.id); changed(); } // last day of a program
  return session.id;
}
function scenesFor(r) {
  const out = [];
  if (r.boss?.win) out.push({ kind: 'boss', title: 'Boss defeated', text: r.boss.name, sub: `+${E.T.boss.xp} XP`, color: '#ff5555' });
  if (r.runDone) out.push({ kind: 'run', title: 'Run complete', text: `Run ${r.run.n}`, sub: 'You finished the whole week.', color: '#ffc233' });
  for (const g of r.goals) out.push({ kind: 'goal', title: 'Main goal reached', text: goalText(g), sub: `+${E.T.goalXp} XP`, color: '#ff4f9a' });
  for (const s of topSkills(r.skills)) out.push({ kind: 'skill', title: 'Skill unlocked', text: s.text, sub: afterSkill(s), color: TRAITS[s.trait].color });
  const rk = (l) => E.rank(l.level);
  if (rk(r.after.player) !== rk(r.before.player)) out.push({ kind: 'rank', title: 'New rank', text: rk(r.after.player), sub: `Player level ${r.after.player.level}`, color: THEME.accent });
  const was = levelList(r.before);
  const ups = levelList(r.after).map((m, i) => ({ ...m, turned: m.id !== 'cardio' && tierOf(m.level) !== tierOf(was[i].level), up: m.level > was[i].level })).filter((m) => m.up).sort((a, b) => b.turned - a.turned || b.level - a.level);
  if (ups.length) {
    const tier = ups[0].turned && tierOf(ups[0].level), shown = ups.filter((m) => !tier || (m.turned && tierOf(m.level) === tier)).slice(0, 3);
    out.push({ kind: 'level', title: tier ? `New color: ${tier[2]}` : 'Level up', text: shown.map((m) => `${m.name} ${m.level}`).join(', '), sub: ups.length > shown.length ? `and ${ups.length - shown.length} more level${ups.length - shown.length > 1 ? 's' : ''} up` : '', color: ups[0].color });
  }
  return out.length > 4 ? [...out.slice(0, 3), out.at(-1)] : out;
}

// ---------- actions ----------
const swap = (l, a, b) => { if (b >= 0 && b < l.length) [l[a], l[b]] = [l[b], l[a]]; };
// Puts a workout in a split. Without a given day: the rest day furthest from the other training days.
function place(s, id, day, days = s.days) {
  const before = getWorkout(s.workouts.at(-1));
  if (!s.workouts.includes(id)) s.workouts.push(id);
  if (!s.fixed) { // one more training day while there are fewer days than workouts
    const n = s.days.filter(Boolean).length;
    if (n < s.workouts.length && n < 7) s.days = n ? scaleDays(s.days, n + 1) : s.days.map((x, i) => i === 0);
    refill(s, getWorkout); return before ? `${getWorkout(id).name} comes after ${before.name}.` : `${getWorkout(id).name} is the first workout.`;
  }
  if (day == null) {
    const busy = days.flatMap((x, i) => (x ? [i] : [])), gap = (i) => Math.min(7, ...busy.map((b) => Math.min((i - b + 7) % 7, (b - i + 7) % 7)));
    day = days.reduce((a, x, i) => (x || (a != null && gap(i) <= gap(a)) ? a : i), null);
  }
  if (day != null) days[day] = id;
  return day == null ? `${getWorkout(id).name} added. Tap a day to plan it.` : `${getWorkout(id).name} is on ${DAYS[day]}.`;
}
const leave = (s, id) => { s.workouts = s.workouts.filter((x) => x !== id); if (s.fixed) for (const wk of [s.days, ...(s.weeks || [])]) wk.forEach((x, i) => { if (x === id) wk[i] = null; }); else refill(s, getWorkout); }; // in place: s.days is also a week of s.weeks
const lineOf = (w) => `<b>${esc(w.name)}</b><small>${esc(inside(w))}</small>`;
const newItem = (ex) => ({ ex, scheme: E.getEx(ex).scheme, sets: null });
// The short workouts added by a program leave the plan with it.
function dropProgram(id) { data.plan = data.plan.filter((x) => x !== 'p-' + id); data.routines = data.routines.filter((r) => r.id !== 'p-' + id); data.workouts = data.workouts.filter((w) => w.id !== 'p-' + id); }
const toggle = (l, x) => { const i = l.indexOf(x); if (i < 0) l.push(x); else l.splice(i, 1); };
const A = {
  back,
  star: (d) => openStar(d.id),
  skyView: (d) => { const r = route(); r.view = d.k; r.at = null; render(); },
  skyGroup: (d) => { const r = route(); r.g = d.g; r.at = null; render(); },
  mapZoom: (d) => (+d.z ? hand?.zoom(+d.z) : hand?.whole()),
  mapGroup: (d) => { const L = skyOf().nodes.filter((n) => n.g === d.g), R = skyRead(), now = L.filter((n) => R.st[n.id].s === 'now'), P = (now.length ? now : L).map(spot), mid = (i) => P.reduce((a, p) => a + p[i], 0) / P.length; hand?.look(mid(0), mid(1)); }, // where the person is in this group
  tab: (d) => { stack = [{ name: d.to }]; render(); },
  exVersion: (d) => { route().id = d.id; render(true); }, // the other versions of an exercise, on its page
  go: (d) => { const { a, to, ...p } = d; if (to === 'picker') { setFilter(); if (['add', 'liveAdd'].includes(p.mode)) p.sel = []; } go(to, p); },
  edit: (d) => { route().edit = !!d.on; render(); scrollTo(0, 0); },
  // welcome
  introTo: (d) => introGo(d.to),
  introDive: () => { data.settings.bodyweight ??= FIRST_BW[U()] * E.unitKg(U()); persist(); return dive(() => introGo('character'), data.settings.sound); },
  // A website cannot open the Share menu of Safari. The menu of navigator.share() has no "Add to Home Screen" (checked on the iPhone 18 Pro simulator, 2026-12-20), so this shows where to tap.
  install: () => sheet(`Add ${APP.name} to your iPhone`, `<ol class="howto">
    <li><span class="keys">${icon('menu')}${icon('dots')}</span><span>Tap the <b>menu</b> next to the web address</span></li>
    <li><span class="keys">${icon('share')}</span><span>Tap <b>Share</b></span></li>
    <li><span class="keys">${icon('addhome')}</span><span>Tap <b>Add to Home Screen</b>. If you don't see it, tap <b>View More</b> ${icon('down', 16)}</span></li></ol>
    <p class="dim">Already see ${icon('share', 16)} in Safari's bar? Start from step 2. Do this before START: progress made here does not move to the installed app.</p>`, [['', 'Got it', 'big']]),
  ladder: (d) => { if (!openLadders.delete(d.id)) openLadders.add(d.id); render(true); },
  allBars: () => { allBars = !allBars; render(true); },
  introSkip: () => { data.profile.name = ''; data.profile.sex = 'm'; data.settings.bodyweight = FIRST_BW[U()] * E.unitKg(U()); changed(); introGo('goals'); },
  introGoal: (d) => {
    if (!intro.goals.includes(d.id) && intro.goals.length >= MAX_GOALS) return toast('Two goals at most. Tap one to remove it.');
    toggle(intro.goals, d.id); render(true);
  },
  pickDay: (d) => {
    const days = daysOf(d); days[d.day] = !days[d.day];
    if (!days.some(Boolean)) return toast('Keep at least one day.');
    if (d.free && !days[d.day]) {
      const lock = E.followed(data).find((s) => s.fixed && s.days[d.day]), { least } = fit(data);
      if (lock) return toast(`${lock.name} is locked on ${DAYS[d.day]}.`);
      if (days.filter(Boolean).length < least) return toast(`Your plan needs at least ${plural(least, 'day')}.`);
    }
    if (d.id && data.plan.includes(d.id)) { const free = freeDays(data); data.profile.free = free.map((x, i) => x || days[i]); }
    setDays(d, days);
    const moved = d.free ? makeRoom() : d.id ? makeRoom(getSplit(d.id), true) : '';
    if (d.id || d.free) changed(); render(true); if (moved && d.id) toast(moved);
  },
  introNext: () => (!intro.goals.length ? toast('Choose at least one goal.') : intro.days.filter(Boolean).length < intro.goals.length ? toast('Two goals need at least two days.') : introGo('training')),
  introLevel: (d) => { intro.experience = d.id; render(true); },
  introGear: (d) => { toggle(intro.gear, d.id); render(true); },
  theme: (d) => { data.settings.theme = d.id; changed(); render(true); },
  introPlan: () => {
    applyPlan(data, intro.goals, intro.days.flatMap((x, i) => (x ? [i] : [])), E, { gear: intro.gear, experience: intro.experience }); changed();
    return buildWeek(weekColors(), () => introGo('plan'), data.settings.sound);
  },
  sex: (d) => { data.profile.sex = d.k; changed(); render(true); if (d.k === 'f') warmImages(); }, // her own files, for gyms without signal
  unit: (d) => {
    const was = U(), bw = data.settings.bodyweight;
    data.settings.unit = d.u;
    if (bw && was !== d.u && Math.abs(bw - FIRST_BW[was] * E.unitKg(was)) < 0.01) data.settings.bodyweight = FIRST_BW[d.u] * E.unitKg(d.u); // the suggested weight stays a round number
    changed(); render(true);
  },
  findLevel: (d) => { findSet(); route().lv = d.level; render(true); },
  findGoal: (d) => { toggle(findSet().goals, d.id); render(true); },
  planPick: async (d) => {
    const { level } = findSet(), P = PROGRAMS.find((x) => x.id === d.id), have = P && data.routines.find((r) => r.program === P.id);
    if (have) return go('split', { id: have.id });
    if (P) return A.addProgramSplit({ id: P.id });
    const s = starter(data, d.id), on = data.plan.includes(s.id); if (on && s.level === level) return go('split', { id: s.id });
    if (on) return A.splitLevel({ id: s.id, level });
    const c = await askLevel(s, level, [...(data.plan.length ? [['only', 'Follow only this split', 'big'], ['with', 'Follow it with my splits', 'line']] : [['only', 'Follow this split', 'big']]), ['', 'Cancel', 'text dim center']]); if (!c) return;
    const before = JSON.stringify([data.workouts, data.routines, data.plan, data.profile]);
    if (!data.routines.includes(s)) data.routines.push(s);
    if (s.level !== level) setLevel(data, s, level, E);
    if (!await fitPlan(c === 'only' ? [s.id] : [...data.plan, s.id])) { [data.workouts, data.routines, data.plan, data.profile] = JSON.parse(before); changed(); return render(true); }
    toast(`${s.name}: ${dayNames(getSplit(s.id).days)}.`);
  },
  splitLevel: async (d) => {
    const s = getSplit(d.id), c = await askLevel(s, d.level); if (!c) return;
    setLevel(data, s, d.level, E); data.profile.experience ||= d.level; route().move = null;
    if (c === 'days') { const was = s.want; s.want = levelDays(s.id, d.level); const f = fit(data); if (f.need > f.room && f.need <= 7) data.profile.free = moreDays(freeDays(data), f.need); if (!await fitPlan()) { if (was) s.want = was; else delete s.want; } }
    changed(); render(true); toast(`${s.name}: ${EXPERIENCE[d.level].name}.`);
  },
  // The experience of the user: the first weights, and if they want, the splits they follow.
  myLevel: async (d) => {
    const x = EXPERIENCE[d.level], list = E.followed(data).filter((s) => hasLevels(s) && s.level !== d.level), names = list.map((s) => s.name).join(' and ');
    const c = await sheet(`${x.name}?`, `${levelText(d.level)}<p class="dim small">Used to guess the first weight of exercises you never did.${list.length ? ` Your splits can change too: ${esc(names)} would get new exercises, sets and reps, and lose the changes you made to them. Your history stays.` : ''}</p>`,
      [...(list.length ? [['all', 'Change my splits too', 'big']] : []), ['me', list.length ? 'Keep my splits as they are' : `I am ${/^[AEIOU]/.test(x.name) ? 'an' : 'a'} ${x.name}`, list.length ? 'line' : 'big'], ['', 'Cancel', 'text dim center']]);
    if (!c) return;
    data.profile.experience = d.level; if (c === 'all') list.forEach((s) => setLevel(data, s, d.level, E));
    changed(); render(true); toast(`Experience: ${x.name}.`);
  },
  follow: async (d) => {
    const s = getSplit(d.id), on = data.plan.includes(d.id); route().move = null;
    if (on) { // it leaves the plan with its normal number of days, the others get theirs back
      data.plan = data.plan.filter((id) => id !== d.id);
      if (!s.fixed && s.want) { if (splitDays(s) !== s.want) { s.days = [0, 1, 2, 3, 4, 5, 6].map((i) => spread(s.want).includes(i)); refill(s, getWorkout); } delete s.want; }
      arrange(data, E); changed(); render(true); return;
    }
    // Followed before: go on where the weeks are now, or from week 1.
    const { start, began, set } = s, how = underway(s) ? await askStart(s, true) : 'on';
    if (!how) return;
    if (await fitPlan([...data.plan, d.id])) { if (how === 'again') toast(startText(s)); else if (splitDays(s)) toast(`${s.name}: ${dayNames(s.days)}.`); }
    else if (how === 'again') { E.syncWeeks(data); s.start = start; if (began) s.began = began; else delete s.began; if (set) s.set = set; E.syncWeeks(data); }
  },
  arrange: async () => { route().move = null; data.profile.byHand = false; if (await fitPlan()) toast('Your week is arranged.'); },
  perWeek: (d) => {
    const s = getSplit(d.id), free = freeDays(data); route().move = null;
    for (const x of E.followed(data)) if (!x.fixed) x.want = splitDays(x) || undefined; // what is on screen becomes what is wanted
    if (+d.d > 0 && fit(data).need >= 7) { changed(); render(true); return toast('Your week is full. Take a day from another split first.'); }
    s.want = Math.max(1, Math.min(7, s.want + +d.d));
    const f = fit(data); if (f.need > f.room) data.profile.free = moreDays(free, f.need);
    const added = DAYS.filter((_, i) => freeDays(data)[i] && !free[i]);
    arrange(data, E); changed(); render(true); if (added.length) toast(`${added.join(', ')} added to your training days.`);
  },
  moveDay: (d) => {
    const r = route(), m = r.move, day = +d.day;
    if (!m) { if (d.split) { r.move = { day, split: d.split }; render(true); } return; }
    r.move = null;
    if (m.day === day) return render(true);
    const s = getSplit(m.split), same = !s.fixed && s.days[day];
    if (moveDay(data, m.split, m.day, day)) changed();
    render(true); if (same) toast(`The workouts of ${s.name} follow their order. Open the split to change it.`);
  },
  begin: () => { data.onboarded = true; intro.step = 'poster'; protectStorage(); changed(); scrollTo(0, 0); reset('home'); },
  // workout
  overview: () => { const n = E.nextUp(data); if (n) go('overview', { workoutId: n.workout.id, split: n.split.id, due: n.due }); },
  openDay: (d) => (d.session ? go('summary', { id: d.session }) : go('overview', { workoutId: d.id, split: d.split, due: d.due })),
  resume: () => go('live'),
  start: async (d) => {
    if (data.active) {
      const c = await sheet('A workout is already in progress', `<p class="dim">${esc(data.active.name)}</p>`, [['resume', 'Continue it', 'big'], ['drop', 'Discard it and start this one', 'line danger']]);
      if (c === 'resume') return reset('live');
      if (c !== 'drop') return;
    }
    const w = getWorkout(d.id);
    // Opened from the Workouts tab: it still counts for today's plan if it is planned today.
    const p = d.due ? { split: getSplit(d.split), due: d.due } : E.planned(data, Date.now()).find((x) => x.workout.id === w.id && !x.session)
      || E.followed(data).filter((s) => E.moves(s) && s.workouts.includes(w.id)).map((split) => ({ split, due: dayKey(Date.now()) }))[0]; // a flexible split, or one of several weeks, goes on from any of its workouts
    data.active = { id: uid(), start: Date.now(), workoutId: w.id, name: w.name, routineId: p?.split.id || null, due: p?.due, slot: p ? dayOf(new Date(`${p.due}T12:00`)) : null, runLength: p ? E.weekLength(data) || 1 : null,
      items: w.items.filter((i) => E.getEx(i.ex)).map((i) => liveItem(i)), rest: null };
    const boss = E.bossFor(data, state, w.id, p?.due);
    if (boss) E.addBoss(data.active.items, boss, { done: false }, data.settings);
    persist(); keepAwake(); reset('live');
  },
  // The boss: its entrance when it has been drawn, then the fight is the marked set.
  fight: async (d) => {
    const it = data.active.items[d.n]; it.met = true; persist();
    if (FIGHTERS[it.boss.id]) await bossIntro(it.boss.id, { goal: bossGoalText(it.boss, true), sound: data.settings.sound }).catch(() => {});
    render(true); document.querySelectorAll('.work')[d.n]?.scrollIntoView({ block: 'center' });
  },
  effort: (d) => { data.active.items[d.n].hard = !!d.v; persist(); render(true); },
  cardAdd: () => {
    const run = state.run.card.id === 'turbine', e = E.getEx(run ? 'walking' : state.week.quests.find((q) => q.id === 'stretch')?.ex || 'hamstring-stretch'), it = liveItem(newItem(e.id), true);
    it.card = true; it.planned = run ? 1 : 2; it.sets = run ? [{ done: false, s: 600 }] : it.sets.slice(0, 2);
    data.active.items.push(it); persist(); render(true); toast(`${e.name} added at the end.`);
  },
  harder: (d) => {
    const i = getWorkout(d.id).items.find((x) => x.ex === d.ex);
    if (d.to) {
      const known = data.profile.variants || {}, at = (L, id) => L.steps.findIndex(([x]) => x === id);
      for (const [k, L] of Object.entries(E.T.variants)) if (known[k] && at(L, d.ex) >= at(L, known[k].v) && at(L, d.ex) >= 0) known[k] = { v: d.ex, n: Math.max(L.steps[at(L, d.ex)][2], known[k].v === d.ex ? known[k].n || 0 : 0) }; // Past lifts follow
      i.ex = d.to; i.scheme = E.getEx(d.to).scheme; delete i.keep; warmImages([d.to]);
    } else i.keep = +d.n || true;
    changed(); render(true); toast(d.to ? `${E.getEx(d.to).name} replaces ${E.getEx(d.ex).name}.` : 'You keep this one. The app asks again later.');
  },
  // programs
  program: async (d) => {
    const P = E.T.programs[d.kind], S = E.T.schemes[d.kind], x = E.programInfo(d.kind, d.ex, data, state), e = E.getEx(d.ex);
    if (!x.max) return toast(`Do ${e.name} once first: the weights come from your one-rep max.`);
    const missing = Math.max(0, P.perWeek - x.days), bits = [`<p>${P.text}</p>`, `<p class="dim">Your one-rep max is about ${fmtMax(x.max)}. The program uses ${Math.round(P.of * 100)}% of it: <b>${fmtMax(x.training)}</b>.</p>`,
      x.notes.includes('weak') ? `<div class="note warn">${icon('info', 20)}<span>It is meant for a one-rep max above ${fmtMax(x.need)}. A normal plan will probably make you stronger for now.</span></div>` : '',
      x.notes.includes('young') ? `<div class="note warn">${icon('info', 20)}<span>It is very hard. Start it only after a year of regular training.</span></div>` : '',
      missing ? `<p class="dim">${e.name} is in your week ${plural(x.days, 'time')}. The app adds ${plural(missing, 'short workout')} on your free days.</p>` : ''];
    if (await sheet(`${S.name}: ${e.name}`, bits.join(''), [['ok', x.notes.length ? 'Start anyway' : 'Start', x.notes.length ? 'line' : 'big'], ['', 'Not now', x.notes.length ? 'big' : 'line']]) !== 'ok') return;
    const id = uid();
    if (missing) {
      const w = { id: 'p-' + id, name: `${S.name}, ${e.name}`, items: [{ ex: d.ex, scheme: e.scheme, sets: null }] }, split = { id: 'p-' + id, name: w.name, workouts: [w.id], days: Array(7).fill(null), fixed: true };
      const gap = (day, busy) => Math.min(7, ...busy.map((b) => Math.min((day - b + 7) % 7, (b - day + 7) % 7))), lift = E.typical(data).flatMap((l, i) => (l.some((p) => p.workout.items.some((y) => y.ex === d.ex)) ? [i] : [])), full = E.typical(data).flatMap((l, i) => (l.length ? [i] : []));
      for (let k = 0; k < missing; k++) { const day = [0, 1, 2, 3, 4, 5, 6].filter((i) => !lift.includes(i)).reduce((a, i) => { const v = gap(i, lift) * 2 - (full.includes(i) ? 1 : 0); return !a || v > a[1] ? [i, v] : a; }, null)[0]; split.days[day] = w.id; lift.push(day); }
      data.workouts.push(w); data.routines.push(split); data.plan.push(split.id);
    }
    (data.programs ||= []).push({ id, kind: d.kind, ex: d.ex, max: x.training, unit: U(), start: Date.now() });
    changed(); render(true); toast(`${S.name} starts with your next ${e.name}.`);
  },
  endProgram: async (d) => {
    if (await sheet('Stop this program?', '<p class="dim">Your history stays. Your next weights come from your one-rep max.</p>', [['', 'Keep going', 'big'], ['yes', 'Stop it', 'line danger']]) !== 'yes') return;
    data.programs.find((p) => p.id === d.id).end = Date.now(); dropProgram(d.id); changed(); render(true);
  },
  warm: (d) => { const s = data.active.items[d.n].sets[d.s]; s.warm = !s.warm; persist(); render(true); },
  done: (d) => {
    const it = data.active.items[d.n], s = it.sets[d.s], e = E.getEx(it.ex);
    if (!s.done) {
      for (const k of FIELDS[e.type]) {
        if (k === 'km') continue;
        const v = k === 'w' ? s.w : k === 'r' ? s.r : s.s;
        if (v == null || (k !== 'w' && v <= 0)) { toast(k === 'w' ? 'Enter the weight first.' : `Enter the ${FIELD[k].label()} first.`); return $(`input[data-n="${d.n}"][data-s="${d.s}"][data-k="${k}"]`)?.focus(); }
      }
      const known = liveStats(it).known;
      s.done = true; s.t = Date.now();
      // The next sets follow the one just done, except the reps you typed yourself.
      // Not after a drop or a mini-set, and not for a share of a max: the program sets those weights.
      const rest_ = s.warm || s.boss || s.part || it.program || it.rx?.pct || it.boss?.total ? [] : it.sets.slice(+d.s + 1).filter((x) => !x.done && !x.warm && !x.part), was = s.w;
      for (const x of rest_) {
        const n = E.follow(it.ex, it.scheme, s, x.w === was || x.w == null ? x.r : null, known, data.settings);
        if (!n) break;
        if (x.own) continue;
        if (n.w !== was && x === rest_[0]) toast(`${n.w > was ? 'Too light' : 'Too heavy'}. Next sets: ${fmtW(n.w)} × ${n.r}`);
        x.w = n.w; x.r = n.r;
      }
      if (it.boss && (s.boss || it.boss.total || e.type === 'cardio')) {
        const f = E.bossResult({ ...it, sets: it.sets.filter((x) => x.done) }), n = it.sets.filter((x) => x.boss).length;
        if (f.win) toast(`${it.boss.name} is defeated!`);
        else if (s.boss && n < E.T.boss.tries && it.sets.filter((x) => x.boss).every((x) => x.done)) {
          const again = { ...s, ...(it.boss.r ? { r: it.boss.r } : { s: it.boss.s }), w: it.boss.w ?? s.w, done: false, t: undefined, own: undefined };
          if (it.sets.length > n && !it.sets[+d.s + 1]?.done) it.sets.splice(+d.s + 1, 1, again); else it.sets.splice(+d.s + 1, 0, again); // the second try takes the place of a set
          toast('Not yet. Rest well: one try left.');
        } else if (e.type === 'cardio') toast(`${it.boss.name} wins this time. It needed ${num(it.boss.s / 60, 0)} min.`);
      }
      const next = it.sets.find((x) => !x.done), rest = next?.part && !s.warm ? 0 : it.rx?.rest ? it.rx.rest[0] : E.schemeOf(it, e).rest; // no rest before a drop or a mini-set
      data.active.rest = rest && data.active.items.some((i) => i.sets.some((x) => !x.done)) ? { end: Date.now() + rest * 1000, total: rest * 1000 } : null;
    } else { s.done = false; data.active.rest = null; }
    persist(); render(true);
  },
  addSet: (d) => { const it = data.active.items[d.n], l = it.sets.at(-1); it.sets.push({ ...l, done: false, warm: false, own: undefined, t: undefined }); persist(); render(true); },
  dropSet: (d) => { const it = data.active.items[d.n]; if (it.sets.length > 1) it.sets.pop(); persist(); render(true); },
  rest: (d) => { const a = data.active; if (+d.d) { a.rest.end += d.d * 1000; a.rest.total = Math.max(a.rest.total, a.rest.end - Date.now()); } else a.rest = null; persist(); drawRest(); },
  itemMenu: async (d) => {
    const it = data.active.items[d.n], c = await sheet(E.getEx(it.ex).name, '', [['info', 'Details and history'], ['swap', 'Swap exercise'], ['remove', 'Remove from today', 'line danger']]);
    if (c === 'info') go('exercise', { id: it.ex });
    if (c === 'swap') { setFilter(mainCategory(E.getEx(it.ex))); go('picker', { mode: 'liveSwap', n: d.n }); }
    if (c === 'remove') { data.active.items.splice(d.n, 1); persist(); render(true); }
  },
  finish: async () => {
    const all = data.active.items.flatMap((i) => i.sets), done = all.filter((s) => s.done).length;
    if (!done) {
      if (await sheet('No set is done yet', '<p class="dim">Tap the check mark after each set.</p>', [['', 'Keep training', 'big'], ['drop', 'Discard this workout', 'line danger']]) === 'drop') { data.active = null; persist(); keepAwake(); reset('home'); }
      return;
    }
    if (done < all.length && !(await sheet(`${plural(all.length - done, 'set')} not done`, '<p class="dim">Only finished sets are saved.</p>', [['', 'Keep training', 'big'], ['yes', 'Finish anyway']]))) return;
    const id = finishSession();
    reset('summary', { id });
    await playScenes(scenesFor(state.results[id]), data.settings.sound);
  },
  perk: (d) => { data.sessions.find((s) => s.id === d.id).perk = { id: d.p, ...(d.ex ? { ex: d.ex } : {}) }; changed(); toast(`${cardOf(state.run?.card)?.name || 'Card'} is ready for your next workout.`); render(true); },
  // Everything a workout gave is counted again from the others: XP, levels, records, quests, goals, skills, boss wins, score.
  deleteSession: async (d) => {
    const s = data.sessions.find((x) => x.id === d.id); if (!s) return;
    const yes = await sheet('Delete this workout?', `<p><b>${esc(s.name)}</b>, ${date(s.end)}</p><p class="dim">Its XP, levels, records, quests, goals and boss wins are taken back too. This cannot be undone.</p>`, [['', 'Keep it', 'big'], ['yes', 'Delete', 'line danger']]);
    document.querySelectorAll('.swipe.open').forEach((x) => x.classList.remove('open'));
    if (!yes) return;
    const was = state.player;
    data.sessions = data.sessions.filter((x) => x.id !== d.id); data.sessionsAtBackup = Math.min(data.sessionsAtBackup, data.sessions.length); changed();
    const lost = Math.round(was.xp - state.player.xp);
    if (d.here) { route().past = true; render(true); } else back();
    toast(`Workout deleted${lost > 0 ? `: −${lost} XP` : ''}.${state.player.level < was.level ? ` Level ${was.level} → ${state.player.level}.` : ''}`);
  },
  // workouts and splits
  newWorkout: () => go('newWorkout', { title: '', m: [], split: '', sel: [] }),
  area: (d) => { const r = route(); r.m = r.m.includes(d.k) ? r.m.filter((x) => x !== d.k) : [...r.m, d.k]; render(true); },
  draftNext: () => { const draft = route(), cats = draftCats(draft.m); setFilter(cats.length > 1 ? 'mine' : cats[0]); go('picker', { mode: 'create', draft, sel: [...draft.sel] }); },
  deleteWorkout: async (d) => { if (await sheet('Delete this workout?', '<p class="dim">It also leaves your splits. Your history stays.</p>', [['', 'Keep it', 'big'], ['yes', 'Delete', 'line danger']])) {
    data.routines.forEach((s) => leave(s, d.id)); data.workouts = data.workouts.filter((w) => w.id !== d.id); changed(); reset('workouts'); } },
  sets: (d) => { const i = getWorkout(d.id).items[d.n]; i.sets = Math.min(12, Math.max(1, suggestion(i).sets + +d.d)); changed(); render(true); },
  scheme: (d) => { const i = getWorkout(d.id).items[d.n]; i.scheme = d.k; i.sets = null; changed(); render(true); },
  move: (d) => { swap(getWorkout(d.id).items, +d.n, +d.n + +d.d); changed(); render(true); },
  removeItem: (d) => { const [i] = getWorkout(d.id).items.splice(d.n, 1); changed(); render(true); toast(`${E.getEx(i.ex)?.name || 'Exercise'} removed.`); },
  kind: (d) => { getWorkout(d.id).kind = d.k; changed(); render(true); },
  newSplit: async () => {
    if (await sheet('New split', '<label class="field">Name<input id="ns-name" maxlength="40" autocomplete="off" placeholder="My split"></label>', [['ok', 'Create', 'big'], ['', 'Cancel']]) !== 'ok') return;
    const s = { id: uid(), name: $('#ns-name').value.trim() || 'My split', workouts: [], days: Array(7).fill(null), fixed: false };
    data.routines.push(s); changed(); go('split', { id: s.id });
  },
  day: async (d) => {
    const s = getSplit(d.id), days = weekDays(s, d.wk), list = (multi(s) ? [...weekIds(days), ...s.workouts.filter((id) => !days.includes(id))] : s.workouts).map(getWorkout).filter(Boolean);
    if (!list.length) return A.splitAdd(d);
    const c = await sheet(multi(s) ? `Week ${+d.wk + 1}, ${DAYS[d.day]}` : DAYS[d.day], '', [...list.map((w) => [w.id, `${dot(w, letterOf(s, w.id))}<span class="grow">${lineOf(w)}</span>`, 'line row ' + (days[d.day] === w.id ? 'on' : '')]),
      ['rest', 'Rest day', 'line ' + (days[d.day] ? '' : 'on')], ['more', `${icon('plus', 18)} Another workout`], ['', 'Cancel', 'text dim center']]);
    if (!c) return;
    if (c === 'more') return A.splitAdd(d);
    days[d.day] = c === 'rest' ? null : c; const moved = makeRoom(s); changed(); render(true); if (moved) toast(moved);
  },
  splitAdd: async (d) => {
    const s = getSplit(d.id), day = d.day == null ? null : +d.day;
    const c = await sheet(`Add to ${s.name}`, '', [['new', `${icon('plus', 18)} Create a new workout`, 'line on'], ...data.workouts.filter((w) => !s.workouts.includes(w.id)).map((w) => [w.id, `${dot(w, '')}<span class="grow">${lineOf(w)}</span>`, 'line row']), ['', 'Cancel', 'text dim center']]);
    if (c === 'new') return go('newWorkout', { title: '', m: [], split: s.id, day, wk: d.wk, sel: [] });
    if (c) { const text = place(s, c, day, weekDays(s, d.wk)); makeRoom(s); changed(); render(true); toast(text); }
  },
  toSplit: async (d) => {
    const left = data.routines.filter((s) => !s.workouts.includes(d.id));
    const c = await sheet('Add to a split', left.length ? '' : '<p class="dim">It is already in all your splits.</p>', [...left.map((s) => [s.id, `<b>${esc(s.name)}</b><small>${daysText(s)}</small>`, 'line left']), ['', 'Cancel', 'text dim center']]);
    if (c) { const text = place(getSplit(c), d.id); makeRoom(getSplit(c)); changed(); render(true); toast(text); }
  },
  splitX: (d) => { leave(getSplit(d.id), d.w); makeRoom(getSplit(d.id)); changed(); render(true); },
  splitMove: (d) => { const l = getSplit(d.id).workouts, i = l.indexOf(d.w); swap(l, i, i + +d.d); if (!getSplit(d.id).fixed) refill(getSplit(d.id), getWorkout); changed(); render(true); },
  introPast: () => { openPast(); introGo('lifts'); },
  savePast: (d) => {
    const lifts = cleanPast(), n = Object.keys(lifts).length, skills = Object.fromEntries(Object.entries(skillDraft).filter(([, x]) => x.v)), k = Object.keys(skills).length, had = !!data.past;
    if (n && !data.settings.bodyweight) return toast('Enter your body weight first.');
    if (!n && !data.past && !k && !data.profile.variants) return toast('Enter at least one lift or skill.');
    setVariants(data, skills, E);
    data.past = n ? { at: data.past?.at || Date.now(), bw: data.settings.bodyweight, sex: data.profile.sex, lifts } : null;
    changed();
    if (d.intro) return introGo('training');
    back(); toast(n ? 'Your levels are back from your past lifts.' : k ? 'Skills saved. Your plans follow them.' : had ? 'Past lifts removed.' : 'Skills removed.');
  },
  dropPast: async () => { if (await sheet('Remove your past lifts?', '<p class="dim">The levels they gave go away. Your workouts stay.</p>', [['', 'Keep them', 'big'], ['yes', 'Remove', 'line danger']])) { data.past = null; setVariants(data, {}, E); changed(); back(); toast('Past lifts removed.'); } },
  weeksDraft: (d) => { const r = route(), n = getSplit(d.id).weeks?.length || 1; r.draft = Math.min(52, Math.max(1, (r.draft ?? n) + +d.d)); if (r.draft === n) delete r.draft; render(true); },
  // A split of several weeks: the new weeks start as a copy of the last one, and the days are locked.
  weeksApply: (d) => {
    const s = getSplit(d.id), r = route(), m = r.draft, n = s.weeks?.length || 1;
    if (!m || m === n) return;
    E.syncWeeks(data);
    const weeks = s.weeks || [s.days];
    while (weeks.length < m) weeks.push([...weeks.at(-1)]);
    weeks.length = m;
    if (m > 1) { s.weeks = weeks; s.fixed = true; s.start ||= weekKey(Date.now()); } else { s.days = weeks[0]; delete s.weeks; delete s.start; delete s.at; }
    delete r.draft; delete r.wk; makeRoom(s); changed(); render(true); toast(m > 1 ? `${s.name} lasts ${m} weeks.` : `${s.name} is one week again.`);
  },
  weekNow: (d) => { const s = getSplit(d.id), n = s.weeks.length, k = (E.weekNo(s) + +d.d + n) % n; E.setWeek(s, k); delete route().wk; changed(); render(true); toast(`You are in week ${k + 1}.`); },
  restartSplit: async (d) => { const s = getSplit(d.id); if (!await askStart(s)) return; delete route().wk; makeRoom(s); changed(); render(true); toast(startText(s)); },
  weekShow: (d) => { route().wk = +d.k; render(true); },
  addProgramSplit: async (d) => {
    const P = PROGRAMS.find((x) => x.id === d.id), n = P.weeks.flat().filter(Boolean).length;
    const c = await sheet(`Add ${P.name}?`, `<p class="dim">${esc(P.text)}</p><p class="dim small">${plural(n, 'workout')} in one split of ${P.weeks.length} weeks. It starts now, with week 1, and each week starts when the one before is done. You can change the week and the days in the split.</p>`,
      [['only', 'Follow only this program', 'big'], ['with', 'Follow it with my splits', 'line'], ['add', 'Only add it', 'line'], ['', 'Cancel', 'text dim center']]);
    if (!c) return;
    const s = addProgram(data, P, E);
    if (c === 'only') { data.plan = [s.id]; unstack(data); arrange(data, E); } else if (c === 'with') await fitPlan([...data.plan, s.id]);
    changed(); go('split', { id: s.id }); toast(`${P.name} added.`);
  },
  schemeMore: async (d) => {
    const i = getWorkout(d.id).items[d.n], e = E.getEx(i.ex), list = Object.entries(E.T.schemes).filter(([, x]) => !x.program && !x.own && x.fits.includes(e.type));
    const c = await sheet('Rep range', '<p class="dim small">They all work the same way: stay in the range, and when every set reaches the top, the weight goes up.</p>', [...list.map(([k, x]) => [k, `<b>${x.name}</b><small>${x.min}–${x.max} ${UNIT[x.unit]}, ${plural(x.sets, 'set')}</small>`, 'line row stack ' + (k === i.scheme ? 'on' : '')]), ['', 'Cancel', 'text dim center']]);
    if (c) A.scheme({ ...d, k: c });
  },
  lockSplit: (d) => { const s = getSplit(d.id); if (!!s.fixed === !!d.v) return; if (multi(s)) return toast('A split of several weeks keeps its days locked.'); s.fixed = !!d.v; if (!s.fixed) refill(s, getWorkout); changed(); render(true); toast(s.fixed ? 'Days locked.' : 'Days unlocked. Your workouts keep their order.'); },
  deleteSplit: async (d) => {
    const own = getSplit(d.id).program ? getSplit(d.id).workouts.filter((id) => !data.routines.some((r) => r.id !== d.id && r.workouts.includes(id))) : [];
    const c = await sheet('Delete this split?', `<p class="dim">${own.length ? `Its ${plural(own.length, 'workout')} can go with it. Your history stays.` : 'Its workouts and your history stay.'}</p>`, [['', 'Keep it', 'big'], ...(own.length ? [['all', 'Delete it and its workouts', 'line danger']] : []), ['yes', own.length ? 'Delete, keep the workouts' : 'Delete', 'line danger']]);
    if (c === 'all') data.workouts = data.workouts.filter((w) => !own.includes(w.id));
    if (c) { data.routines = data.routines.filter((s) => s.id !== d.id); data.plan = data.plan.filter((id) => id !== d.id); arrange(data, E); changed(); reset('workouts'); } },
  // picker
  filter: (d) => { // tapping the open category closes it
    setFilter(filter.cat === d.m ? '' : d.m, filter.q);
    document.querySelectorAll('[data-a=filter]').forEach((b) => { const on = b.dataset.m === filter.cat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#tags').scrollLeft = 0; refreshPicks();
  },
  tag: (d) => { toggle(filter.tags, d.t); refreshPicks(); $(`[data-t="${d.t}"]`)?.focus({ preventScroll: true }); },
  clearTags: () => { filter.tags = []; refreshPicks(); },
  sortBy: (d) => {
    filter.sort = d.k;
    document.querySelectorAll('[data-a=sortBy]').forEach((b) => { const on = b.dataset.k === d.k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    refreshPicks();
  },
  pick: (d) => {
    const { mode, n, sel } = route();
    if (mode === 'browse') return go('exercise', { id: d.ex });
    if (mode === 'goal') return A.newGoal(d);
    if (sel) { // tick or untick, without moving the list
      toggle(sel, d.ex); document.activeElement?.blur?.();
      $(`[data-row="${CSS.escape(d.ex)}"]`)?.replaceWith(document.createRange().createContextualFragment(pickRow(E.getEx(d.ex), swapFamily()).trim()));
      $('#pickcta').innerHTML = pickCta(); return;
    }
    const old = data.active.items[n]; // swap during a workout
    data.active.items[n] = { ...liveItem(newItem(d.ex), old.extra), planned: old.planned };
    persist(); warmImages([d.ex]); back(); toast(`Swapped for ${E.getEx(d.ex).name}.`);
  },
  pickHere: (d) => { toggle(stack.at(-2).sel, d.ex); back(); },
  addPicked: () => {
    const { mode, id, sel, draft } = route(), items = sel.map(newItem), done = `${plural(sel.length, 'exercise')} added.`;
    warmImages(sel);
    if (mode === 'create') {
      const w = { id: uid(), name: draft.title.trim() || areaNames(draft.m) || 'My workout', items }, s = getSplit(draft.split);
      data.workouts.push(w);
      const text = s ? place(s, w.id, draft.day, weekDays(s, draft.wk)) : `${w.name} created.`; if (s) makeRoom(s);
      changed(); stack = [{ name: 'home' }, { name: 'workouts' }, ...(s ? [{ name: 'split', id: s.id }] : []), { name: 'overview', workoutId: w.id }]; render();
      return toast(text);
    }
    if (mode === 'add') { getWorkout(id).items.push(...items); changed(); } else { data.active.items.push(...items.map((i) => liveItem(i, true))); persist(); }
    back(); toast(done);
  },
  // From the exercise list or an exercise page: choose the workout that receives it.
  addTo: async (d) => {
    const e = E.getEx(d.ex);
    const c = await sheet(`Add ${e.name} to`, '', [...(data.active ? [['live', `<b>${esc(data.active.name)}</b><small>The workout in progress, today only</small>`, 'line left on']] : []),
      ['new', `${icon('plus', 18)} A new workout`], ...data.workouts.map((w) => [w.id, `<b>${esc(w.name)}</b><small>${w.items.some((i) => i.ex === d.ex) ? 'Already has it' : esc(inside(w))}</small>`, 'line left']), ['', 'Cancel', 'text dim center']]);
    if (!c) return;
    if (c === 'new') return go('newWorkout', { title: '', m: Object.keys(MUSCLES).filter((m) => e.muscles[m] >= 1).slice(0, 1), split: '', sel: [d.ex] });
    if (c === 'live') { data.active.items.push(liveItem(newItem(d.ex), true)); persist(); } else { getWorkout(c).items.push(newItem(d.ex)); changed(); }
    warmImages([d.ex]); toast(`${e.name} added to ${c === 'live' ? data.active.name : getWorkout(c).name}.`);
  },
  newExercise: async () => {
    const opt = (o) => o.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''), same = (l) => opt(l.map((x) => [x, x]));
    const named = () => { const el = $('#nx-name'); if (el.value.trim()) return true; el.focus(); toast('Give it a name first.'); return false; };
    const c = await sheet('Your own exercise', `<label class="field">Name<input id="nx-name" maxlength="40" autocomplete="off" value="${esc(filter.q)}"></label>
      <label class="field">Main muscle<select id="nx-m">${PART_GROUPS.map(([t, ids]) => `<optgroup label="${t}">${opt(ids.map((p) => [p, PARTS[p].name]))}</optgroup>`).join('')}<option value="cardio">Cardio</option></select></label>
      ${[['h', 'Secondary muscles (optional)'], ['a', 'Accessory muscles, like grip (optional)']].map(([k, t]) => `<details class="field"><summary>${t}</summary><div class="chips" id="nx-${k}">${PART_GROUPS.flatMap(([, ids]) => ids).map((p) => `<label class="chip"><input type="checkbox" value="${p}">${PARTS[p].name}</label>`).join('')}</div></details>`).join('')}
      <label class="field">You record<select id="nx-t">${opt([['weight', 'Weight and reps'], ['body', 'Reps only'], ['hold', 'Seconds'], ['cardio', 'Minutes and distance']])}</select></label>
      <label class="field">Equipment<select id="nx-e">${same(['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight', 'Other'])}</select></label>`, [['ok', 'Create', 'big'], ['', 'Cancel']], named);
    if (c !== 'ok') return;
    const name = $('#nx-name').value.trim(), type = $('#nx-t').value, main = [$('#nx-m').value], ticked = (k, not) => [...document.querySelectorAll(`#nx-${k} :checked`)].map((x) => x.value).filter((p) => !not.includes(p)), helps = ticked('h', main), minor = ticked('a', [...main, ...helps]);
    const category = type === 'cardio' ? 'cardio' : { weight: 'accessory', body: 'bodyweight', hold: 'hold' }[type];
    const e = { id: 'my-' + uid(), name, type, equipment: type === 'cardio' ? 'Cardio' : $('#nx-e').value, main, helps, minor, category, custom: true };
    data.custom.push(e); rebuild(); changed();
    if (!route().sel) return A.pick({ ex: e.id });
    route().sel.push(e.id); setFilter('', name); render(); toast(`${name} created and selected.`);
  },
  // goals
  newGoal: async (d) => {
    const e = E.getEx(d.ex), kinds = { weight: ['w', 'r'], carry: ['w', 's'], body: ['r'], assist: ['r'], hold: ['s'], cardio: ['km', 's'] }[e.type];
    const name = { w: `Weight (${U()})`, r: 'Reps in one set', s: e.type === 'cardio' ? 'Minutes' : 'Seconds', km: `Distance (${distUnit()})` };
    const c = await sheet(`Goal: ${e.name}`, `<label class="field">I want to reach<select id="g-k">${kinds.map((k) => `<option value="${k}">${name[k]}</option>`).join('')}</select></label><label class="field">Target<input id="g-v" inputmode="decimal"></label>`, [['ok', 'Set goal', 'big'], ['', 'Cancel']]);
    if (c !== 'ok') return;
    const v = parse($('#g-v').value), kind = $('#g-k').value;
    if (!v) return toast('Enter a target number.');
    const target = kind === 'w' ? v * E.unitKg(U()) : kind === 'km' && U() === 'lb' ? v * MILE : kind === 's' && e.type === 'cardio' ? v * 60 : v;
    if ((state.ex[d.ex]?.max[kind] || 0) >= target) return toast('You already did that. Aim higher.');
    data.goals.push({ id: uid(), ex: d.ex, kind, target, created: Date.now() });
    changed(); stack = [{ name: 'quests' }]; render();
  },
  dropGoal: async (d) => { if (await sheet('Remove this goal?', state.goalsDone[d.id] ? '<p class="dim">Its bonus XP is removed too.</p>' : '', [['', 'Keep it', 'big'], ['yes', 'Remove', 'line danger']])) { data.goals = data.goals.filter((g) => g.id !== d.id); changed(); render(true); } },
  // scores
  boardTab: (d) => { boardTab = d.k; render(true); },
  boardAgain: () => { world = { at: 0, busy: false }; $('#board').innerHTML = boardList(); loadBoard(true); },
  boardJoin: () => askNickname('Join the leaderboard', 'Join'),
  boardEdit: () => askNickname('Your nickname', 'Save', [['leave', 'Leave the leaderboard', 'line danger']]),
  shareScore: async () => {
    const code = 'IV1.' + btoa(unescape(encodeURIComponent(JSON.stringify({ i: (data.profile.id ||= uid()), n: data.profile.name || APP.noName, w: state.week.key, s: state.week.score, l: state.player.level }))));
    persist(); await shareText(code, 'Score code copied. Send it to your friend.');
  },
  addFriend: async () => {
    if ((await sheet('Add or update a friend', '<label class="field">Paste their score code<textarea id="f-code" rows="4"></textarea></label>', [['ok', 'Add', 'big'], ['', 'Cancel']])) !== 'ok') return;
    try {
      const f = JSON.parse(decodeURIComponent(escape(atob($('#f-code').value.trim().replace(/^IV1\./, '')))));
      if (!f.i || !f.n || !Number.isFinite(f.s) || !Number.isFinite(f.l)) throw 0;
      const friend = { id: String(f.i).replace(/[^a-z0-9]/gi, '').slice(0, 30), n: String(f.n).slice(0, 24), w: String(f.w).slice(0, 10), s: Math.round(f.s), l: Math.round(f.l) };
      if (friend.id === data.profile.id) return toast('That is your own code.');
      data.friends = [...data.friends.filter((x) => x.id !== friend.id), friend]; persist(); render(true);
    } catch { toast('This code is not valid.'); }
  },
  dropFriend: (d) => { data.friends = data.friends.filter((f) => f.id !== d.id); persist(); render(true); },
  // developer panel
  dev: async (d) => {
    if (d.test) {
      testMode(true);
      try { recalc(); return await simulate(d.id, devApp); } catch (err) { console.error(err); testMode(false); reset('dev'); return toast(`This simulation failed: ${err.message}`); }
    }
    if (d.id === 'beep') return beep();
    if (d.id === 'dive') return dive(() => {}, data.settings.sound);
    if (d.id.startsWith('bossintro:')) return bossIntro(d.id.slice(10), { goal: { squat: 'SQUAT 95 KG X 5', deadlift: 'DEADLIFT 140 KG X 5', bench: 'BENCH PRESS 80 KG X 5', press: 'OVERHEAD PRESS 50 KG X 5', pull: 'PULL-UP 8 REPS', dip: 'DIP 12 REPS', row: 'BARBELL ROW 70 KG X 8', cardio: 'RUNNING 33 MIN', arms: 'BICEP CURL 14 KG X 11', bravo: 'HAMMER CURL 16 KG X 10', strongbob: 'TRICEP PUSHDOWN 25 KG X 12', legs: 'HIP THRUST 80 KG X 11', stretch: 'HAMSTRING STRETCH 35 S', mewtwo: 'LEG CURL 40 KG X 13' }[d.id.slice(10)], sound: data.settings.sound }).catch((err) => { console.error(err); toast('The boss pictures could not be loaded.'); });
    if (d.id === 'weekbuild') return buildWeek(weekColors(), () => {}, data.settings.sound);
    if (d.id === 'arrow') { const t = dayOf(Date.now()); stack = [{ name: 'home' }]; data.seenDay = dayKey(Date.now()); arrowFrom = t ? t - 1 : 6; render(); return $('.board')?.scrollIntoView({ block: 'center' }); }
    const id = d.id.split(':')[1];
    await playScenes(id === 'all' ? Object.values(SCENES) : [SCENES[id]], data.settings.sound);
  },
  // account
  signMode: (d) => { signing.email = $('#auth').email.value; signing.mode = d.k; render(true); },
  auth: async () => {
    if (real) return toast('Stop the test mode first.');
    const f = $('#auth'), b = $('button', f), err = $('#autherr'), mode = f.dataset.mode, first = !data.onboarded;
    if (b.disabled) return;
    signing.email = f.email.value.trim(); b.disabled = true; err.textContent = '';
    try {
      await cloud[mode === 'create' ? 'create' : 'signIn'](f.email.value, f.password.value);
      document.activeElement?.blur();
      if (first && !data.onboarded) { introGo('poster'); return toast(cloud.status.state === 'ok' ? 'Signed in. This account is still empty: tap START.' : 'Signed in, but the copy could not be read. Try again with internet.'); }
      if (first) reset('home'); else render();
      toast(mode === 'create' ? 'Account created. Check your emails.' : 'Signed in.');
    } catch (e) { err.textContent = e.code ? e.message : 'Something went wrong. Try again.'; } finally { b.disabled = false; }
  },
  forgot: async () => {
    const email = $('#auth').email.value.trim(), err = $('#autherr');
    try { await cloud.forgot(email); err.textContent = ''; sheet('Check your emails', `<p class="dim">If <b>${esc(email)}</b> has an account, a link to choose a new password is on its way.</p>${mailHelp}<li>Nothing? The account may use another address, or one with a typo.</li></ul>`, [['', 'OK', 'big']]); } catch (e) { err.textContent = e.message; }
  },
  confirmMail: async () => {
    if (real) return toast('Stop the test mode first.');
    try { await cloud.confirm(); sheet('Check your emails', `<p class="dim">A link is on its way to <b>${esc(cloud.email)}</b>.</p>${mailHelp}<li>A typo in the address? Delete this account and create a new one. Your workouts stay on this phone.</li></ul>`, [['', 'OK', 'big']]); } catch (e) { toast(e.code ? e.message : 'Something went wrong. Try again.'); }
  },
  syncNow: () => (real ? toast('Stop the test mode first.') : cloud.sync().catch(() => {})),
  safeBack: async () => {
    if (real) return toast('Stop the test mode first.');
    if (!(await sheet('Get this copy back?', `${progress('This phone now', data)}${progress('Safety copy', safe.data)}<p class="dim small">The two are swapped, so nothing is lost. ${cloud.on ? 'You will be signed out and your online copy does not change.' : ''}</p>`, [['', 'Cancel', 'big'], ['yes', 'Get it back', 'line']]))) return;
    const old = safe; let d;
    try { d = readBackup(JSON.stringify({ app: 'ironvolt', data: old.data }), createEngine()); } catch (e) { return toast(e.message); }
    await cloud.leave(true); await keepSafe(); if (safe === old) { await safeStore.set(null); safe = null; }
    rebuildWith(d); toast('Your safety copy is back.');
  },
  safeDrop: async () => { if (await sheet('Delete the safety copy?', `${progress('Safety copy', safe.data)}<p class="dim small">This cannot be undone.</p>`, [['', 'Keep it', 'big'], ['yes', 'Delete it', 'line danger']])) { await safeStore.set(null); safe = null; render(true); } },
  signOut: async () => { if (await sheet('Sign out?', '<p class="dim">Your workouts stay on this phone, but they are no longer copied online.</p>', [['', 'Stay signed in', 'big'], ['yes', 'Sign out', 'line danger']])) { await cloud.leave(); render(true); toast('Signed out.'); } },
  deleteAccount: async () => {
    if (real) return toast('Stop the test mode first.');
    let pass = '';
    if (!(await sheet('Delete your account?', `<p class="dim">Your account and its online copy are deleted for good. Your workouts stay on this phone.</p><label class="field">Your password<input id="delpass" type="password" autocomplete="current-password"></label>`, [['', 'Keep my account', 'big'], ['yes', 'Delete my account', 'line danger']], () => { pass = $('#delpass').value; return !!pass; }))) return;
    try { await cloud.remove(pass); render(true); toast('Account deleted.'); } catch (e) { toast(e.code ? e.message : 'Something went wrong. Try again.'); }
  },
  keepSafe: async () => { const v = await sheet('Keep your progress safe', '<p class="dim">Your workouts are only on this phone.</p>', [['account', 'Create a free account', 'big'], ['file', 'Save a file instead'], ['', 'Later', 'text']]); if (v === 'account') go('account'); else if (v) A.backup(); },
  stopTest: () => { testMode(false); reset('dev'); toast('Your real data is back.'); },
  // settings
  sound: () => { data.settings.sound = !data.settings.sound; persist(); render(true); },
  startBreak: () => { data.pauses.push({ from: Date.now(), to: null }); changed(); render(true); toast('Break started. Your levels are frozen.'); },
  endBreak: () => { data.pauses.forEach((p) => { p.to ??= Date.now(); }); changed(); render(true); toast('Welcome back.'); },
  backup: async () => { if (real) return toast('Stop the test mode first.'); try { await exportBackup(data); data.sessionsAtBackup = data.sessions.length; persist(); render(true); toast('Backup created.'); } catch { toast('Backup not saved.'); } },
  shareApp: () => shareText(location.href.split(/[?#]/)[0], 'Link copied.'),
  reset: async () => { if (await sheet('Erase everything?', '<p class="dim">All workouts, levels and goals on this phone will be deleted. ' + (cloud.on ? 'You will be signed out. Your online copy stays: sign in to get it back.' : 'This cannot be undone. Export a backup first if you may want them back.') + '</p>', [['', 'Keep my data', 'big'], ['yes', 'Erase everything', 'line danger']])) { await cloud.leave(true); await safeStore.set(null); safe = null; rebuildWith(freshData(createEngine())); } },
  version: () => { if (++taps >= 7) { taps = 0; data.settings.lab = !data.settings.lab; persist(); render(true); toast(data.settings.lab ? 'Tuning lab unlocked.' : 'Tuning lab hidden.'); } },
  labSave: () => {
    let t; try { t = JSON.parse($('#labtext').value || '{}'); if (!t || typeof t !== 'object' || Array.isArray(t)) throw 0; } catch { return toast('The text is not valid JSON. Check commas and quotes.'); }
    setTuning(t) && toast('Applied. All levels recalculated.');
  },
  labReset: async () => { if (await sheet('Go back to the default values?', '<p class="dim">Your changes in the lab are removed. Your workouts stay.</p>', [['', 'Cancel', 'big'], ['yes', 'Use defaults', 'line danger']])) setTuning({}); },
};
// Try new values first: if the engine cannot run with them, keep the old ones.
function setTuning(t) {
  const old = data.tuning;
  try {
    data.tuning = t; E = createEngine(t, data.custom); recalc();
    const curves = [...Object.values(E.T.curves), ...[...E.exercises.values()].map((e) => e.curve)];
    if (curves.some((c) => !(c.base > 0) || !(c.power > 0))) throw 0;
    const levels = [state.player, ...Object.values(state.muscles), ...Object.values(state.parts), ...Object.values(state.traits)];
    if (levels.some((l) => !Number.isFinite(l.level) || !Number.isFinite(l.xp))) throw 0;
    const n = E.nextUp(data); n?.workout.items.forEach(suggestion);
    root.innerHTML = V.home() + V.body() + V.quests();
    persist(); render(true); return true;
  } catch { data.tuning = old; rebuild(); recalc(); render(true); toast('These values do not work. Nothing was changed.'); return false; }
}
function rebuildWith(d) { data = d; Object.assign(intro, { step: 'poster', goals: [], days: FIRST_DAYS, experience: 'noob', gear: [] }); rebuild(); changed(); stack = [{ name: 'home' }]; render(); warmImages(); }
// Asks again until the nickname is free. It is taken online first, then saved here.
async function askNickname(title, yes, more = []) {
  let typed = data.profile.board || nickname(data.profile.name), error = '';
  for (;;) {
    const v = await sheet(title, `<p class="dim small">Everyone with an account can see it, so avoid your full name. Use letters, numbers, spaces and . - _ (16 at most).</p><label class="field">Nickname<input id="nick" data-i="nick" maxlength="16" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" value="${esc(typed)}"></label><p id="nickinfo" class="small ${error ? 'bad' : 'dim'}" role="status">${esc(error)}</p>`, [['yes', yes, 'big'], ...more, ['', 'Cancel', 'text']], () => { typed = $('#nick').value; return true; });
    if (v === 'leave') { setNickname(null); return toast('You left the leaderboard. Your nickname is free again.'); }
    if (!v) return;
    const n = nickname(typed);
    if (!n) { error = 'Write a nickname with letters or numbers.'; continue; }
    toast('Checking…');
    try { await cloud.rename(n); setNickname(n); return toast(`${n} is yours.`); } catch (e) { typed = n; error = e.code === 'PERMISSION_DENIED' ? 'The leaderboard is not open yet.' : e.code ? e.message : 'Something went wrong. Try again.'; }
  }
}
let nickTimer;
function checkNickname() {
  clearTimeout(nickTimer);
  const say = (text, cls) => { const el = $('#nickinfo'); if (el) { el.textContent = text; el.className = `small ${cls}`; } }, n = nickname($('#nick').value);
  say(n && n !== $('#nick').value.trim() ? `It will be written ${n}` : '', 'dim');
  if (n) nickTimer = setTimeout(async () => { try { const free = await cloud.free(n); if ($('#nick') && nickname($('#nick').value) === n) say(nameKey(n) === nameKey(data.profile.board || '') ? `${n} is yours.` : free ? `${n} is free.` : `${n} is already taken.`, free ? 'accent' : 'bad'); } catch { /* checked again when saving */ } }, 500);
}
function setNickname(n) {
  data.profile.board = n; persist(); world = { at: 0, busy: false }; render(true);
  if (!n) cloud.sync().catch(() => {});
}
async function shareText(text, copied) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text });
    await navigator.clipboard.writeText(text); toast(copied);
  } catch (err) { if (err?.name !== 'AbortError') sheet('Copy this text', `<textarea rows="4" readonly>${esc(text)}</textarea>`, [['', 'Close']]); }
}

// Typing: values are stored at once, without redrawing, so the keyboard stays open.
const I = {
  wbw: (el) => { const v = parse(el.value); data.settings.bodyweight = v ? v * E.unitKg(U()) : null; persist(); },
  nick: checkNickname,
  wname: (el) => { data.profile.name = el.value.trim(); persist(); },
  name: (el) => { data.profile.name = el.value.trim(); persist(); },
  draftName: (el) => { route().title = el.value; },
  workoutName: (el) => { getWorkout(el.dataset.id).name = el.value.trim() || 'Workout'; persist(); },
  pastBw: (el) => { const v = parse(el.value); data.settings.bodyweight = v ? v * E.unitKg(U()) : null; persist(); refreshPast(); },
  pastW: (el) => { const v = parse(el.value), x = (pastDraft[el.dataset.id] ||= {}); x.w = v == null ? undefined : v * E.unitKg(U()); refreshPast(); },
  skillN: (el) => { const v = parse(el.value), x = (skillDraft[el.dataset.id] ||= {}); x.n = v > 0 ? Math.round(v) : undefined; sayStep(el.dataset.id); },
  pastR: (el) => { const v = parse(el.value), x = (pastDraft[el.dataset.id] ||= {}); x.r = v ? Math.round(v) : undefined; refreshPast(); },
  max: (el) => { const v = parse(el.value); (data.settings.maxes ||= {})[el.dataset.k] = v ? v * E.unitKg(U()) : undefined; persist(); },
  splitName: (el) => { getSplit(el.dataset.id).name = el.value.trim() || 'My split'; persist(); },
  search: (el) => { filter.q = el.value; refreshPicks(false); },
  dayScale: (el) => { // drawn around the scale, so it can keep moving
    const d = el.dataset, box = el.closest('.daypick'), n = +el.value; setDays(d, scaleDays(daysOf(d), n));
    el.style.setProperty('--p', (n - 1) / 6); box.querySelector('.count').innerHTML = dayCount(n); box.querySelector('.picked').innerHTML = pickedDays(daysOf(d), attrsOf(d));
  },
  set: (el) => {
    const { n, s, k } = el.dataset, sets = data.active.items[n].sets, v = parse(el.value);
    FIELD[k].set(sets[s], v);
    if (k !== 'w') sets[s].own = v != null || undefined; // typed by hand: the app leaves it alone
    if (k === 'w' && !sets[s].warm) {
      const it = data.active.items[n], g = suggestion(it), x = liveStats(it), reps = x.e.type === 'weight' && g.unit === 'reps' && sets[s].w != null;
      for (let i = +s; i < sets.length; i++) if (!sets[i].done && !sets[i].warm && !sets[i].part) { // same weight for the next sets, and the reps you can expect with it
        const show = (key) => { $(`input[data-n="${n}"][data-s="${i}"][data-k="${key}"]`).value = FIELD[key].get(sets[i]); };
        if (i > +s) { if (g.program || sets[i].boss !== sets[s].boss) continue; sets[i].w = sets[s].w; show('w'); }
        const r = !reps || sets[i].own || g.fixed || g.rx?.tech ? null : g.weight != null && Math.abs(sets[s].w - g.weight) < 0.01 ? g.fill[i] ?? g.fill.at(-1) : g.program || it.boss ? null : E.repsAt(x.e, g.scheme, sets[s].w, x.max, data.settings.bodyweight);
        if (r) { sets[i].r = r; show('r'); }
      }
    }
    persist();
  },
};
const C = {
  skillV: (el) => { const id = el.dataset.id; if (el.value) skillDraft[id] = { ...skillDraft[id], v: el.value }; else delete skillDraft[id]; sayStep(id); },
  max: () => changed(), // no redraw: the next field keeps the focus
  dayScale: (el) => {
    const d = el.dataset; if (!d.id && !d.free) return;
    if (d.free) { const { least } = fit(data), free = freeDays(data); data.profile.free = moreDays(free, least); if (free.filter(Boolean).length < least) toast(`Your plan needs at least ${plural(least, 'day')}.`); }
    const moved = makeRoom(d.id && getSplit(d.id)); changed(); render(true); if (moved && d.id) toast(moved);
  },
  draftSplit: (el) => { const r = route(); if (r.split !== el.value) { r.split = el.value; r.day = null; } },
  bw: (el) => { const v = parse(el.value); data.settings.bodyweight = v ? v * E.unitKg(U()) : null; changed(); },
  step: (el) => { const v = parse(el.value); if (!v) return render(true); ((data.settings.steps ||= {})[U()] ||= {})[el.dataset.k] = v; persist(); },
  import: async (el) => {
    const file = el.files[0]; el.value = '';
    if (!file) return;
    if (real) return toast('Stop the test mode first.');
    try {
      const d = readBackup(await file.text(), createEngine());
      if (await sheet('Replace your data with this backup?', `<p class="dim">The backup has ${plural(d.sessions.length, 'workout')}. This phone has ${plural(data.sessions.length, 'workout')}, which will be replaced${cloud.on ? ', also in your online copy' : ''}. A safety copy of this phone is kept in Settings, Account.</p>`, [['', 'Cancel', 'big'], ['yes', 'Replace', 'line danger']])) {
        const old = data;
        await keepSafe(); if (!cloud.on) await cloud.leave(true);
        try { d.sessionsAtBackup = d.sessions.length; rebuildWith(d); toast('Backup restored.'); } catch { rebuildWith(old); toast('This backup is damaged. Nothing was changed.'); }
      }
    } catch (err) { toast(err.message); }
  },
  labCat: (el) => { const t = structuredClone(data.tuning); ((t.exercises ||= {})[el.dataset.id] ||= {}).category = el.value; setTuning(t); },
  labXp: (el) => { const v = parse(el.value); if (v == null) return render(true); const t = structuredClone(data.tuning); ((t.exercises ||= {})[el.dataset.id] ||= {}).xp = v; setTuning(t); },
};
// Past workouts: slide a row to the left to show its Delete button.
const SLIDE = 92;
let slide = null, slid = 0;
document.addEventListener('pointerdown', (ev) => {
  const row = ev.target.closest?.('.swipe');
  document.querySelectorAll('.swipe.open').forEach((x) => { if (x !== row) x.classList.remove('open'); });
  slide = row && !ev.target.closest('.del') ? { row, x: ev.clientX, y: ev.clientY, open: row.classList.contains('open'), dx: 0, on: false } : null;
});
document.addEventListener('pointermove', (ev) => {
  if (!slide) return;
  const dx = ev.clientX - slide.x, dy = ev.clientY - slide.y;
  if (!slide.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { slide = null; return; } if (Math.abs(dx) < 10) return; slide.on = true; slide.row.classList.add('moving'); }
  slide.dx = dx; slide.row.firstElementChild.style.transform = `translateX(${Math.min(0, Math.max(-SLIDE - 30, (slide.open ? -SLIDE : 0) + dx))}px)`;
});
const endSlide = () => {
  const s = slide; slide = null; if (!s?.on) return;
  s.row.classList.remove('moving'); s.row.firstElementChild.style.transform = ''; s.row.classList.toggle('open', (s.open ? -SLIDE : 0) + s.dx < -SLIDE / 2); slid = Date.now();
};
document.addEventListener('pointerup', endSlide); document.addEventListener('pointercancel', endSlide);
document.addEventListener('click', (ev) => {
  unlockAudio();
  const el = ev.target.closest('[data-a]'), row = el?.closest('.swipe');
  if (row && !el.classList.contains('del')) { if (Date.now() - slid < 400) return; if (row.classList.contains('open')) { row.classList.remove('open'); return; } } // the end of a slide, or a tap that closes the row
  if (el && !el.disabled) A[el.dataset.a]({ ...el.dataset });
});
document.addEventListener('input', (ev) => { const f = I[ev.target.dataset.i]; if (f) f(ev.target); });
document.addEventListener('change', (ev) => { const f = C[ev.target.dataset.c]; if (f) f(ev.target); });
document.addEventListener('focusin', (ev) => { if (ev.target.dataset.i === 'set') setTimeout(() => ev.target.select?.(), 0); });
document.addEventListener('submit', (ev) => { ev.preventDefault(); if (ev.target.id === 'auth') A.auth(); });
addEventListener('online', () => { if (data) cloud.sync().catch(() => {}); });
document.addEventListener('visibilitychange', () => {
  if (!data) return;
  cloud.sync().catch(() => {}); // when leaving too: the phone may close the app
  if (document.hidden) return;
  if (data.active) keepAwake();
  recalc();
  if (!document.activeElement?.matches('input,textarea,select')) render(true);
});

// Load the illustrations of your workouts in advance, for gyms without signal.
async function warmImages(ids) {
  if (!navigator.onLine) return;
  ids ||= [...new Set(data.workouts.flatMap((w) => w.items.map((i) => i.ex)))];
  await bodyReady();
  for (const id of ids) {
    const e = E.getEx(id);
    if (e?.own) { for (const file of [ownFrame(id, 1), canLive() ? liveFile(id) : ownFrame(id, 'move')]) { try { await fetch(file); } catch { return; } } continue; }
    if (!e?.art) continue;
    for (const f of [1, 2, 3]) { try { await fetch(`${IMAGE_BASE}${id}/frame-${f}.svg`); } catch { return; } }
  }
}

// The 3D of the exercises on the screen is fetched before the tap, and opened as soon as the finger is down.
const EXERCISE = '[data-to=exercise][data-id], [data-a=pick][data-ex]', exOf = (el) => el && E.getEx(el.dataset.id || el.dataset.ex), near = new Set();
let nearTimer = 0;
function fetchNear() {
  clearTimeout(nearTimer);
  nearTimer = setTimeout(async () => {
    if (!canLive() || !navigator.onLine || navigator.connection?.saveData) return;
    await bodyReady();
    const seen = [...document.querySelectorAll(EXERCISE)].filter((el) => { const b = el.getBoundingClientRect(); return b.height && b.bottom > 0 && b.top < innerHeight; }).map(exOf).filter((e) => e?.own).map((e) => liveFile(e.id)).filter((file) => !near.has(file));
    for (const file of seen.slice(0, LIVE.near)) { near.add(file); fetch(file).then((r) => r.ok ? r.arrayBuffer() : Promise.reject()).catch(() => near.delete(file)); }
  }, 250);
}
let skyWidth = innerWidth; addEventListener('resize', () => { if ($('.sk') && innerWidth !== skyWidth) { const r = route(); r.at = null; r.cam = null; drawSky(); } skyWidth = innerWidth; });
document.addEventListener('scroll', fetchNear, { capture: true, passive: true });
document.addEventListener('pointerdown', (ev) => { const e = exOf(ev.target.closest?.(EXERCISE)); if (e?.own) soonLive(e.id); }, { passive: true });

// ---------- start ----------
(async () => {
  E = createEngine();
  let stored, failed = false;
  try { stored = await load(); } catch { failed = true; }
  if (stored) stored = migrate(stored, E);
  const base = freshData(E);
  data = stored ? { ...base, ...stored, settings: { ...base.settings, ...stored.settings }, profile: { ...base.profile, ...stored.profile } } : base;
  rebuild();
  try { recalc(); } catch { data.tuning = {}; rebuild(); recalc(); }
  render();
  setTimeout(() => readyLive(data.workouts.flatMap((w) => w.items).map((i) => i.ex).find((id) => E.getEx(id)?.own) || 'squat'), LIVE.ahead);
  if (failed) toast('Saving is blocked in this browser. Your progress will not be kept.');
  if (data.onboarded) protectStorage();
  safeStore.get().then((x) => { safe = x || null; }).catch(() => {});
  cloud.start().then(() => { if (cloud.on && route().name === 'home') render(true); }).catch(() => {});
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
      if (navigator.serviceWorker.controller) warmImages();
      else navigator.serviceWorker.addEventListener('controllerchange', () => warmImages(), { once: true });
    }).catch(() => {});
  }
})();
