// The optional account: sign-in and the online copy of the data (Firebase, through plain web requests).
// The phone stays the main place: everything works without internet, and the copy follows when there is some.
//
// Online, for each person: users/{uid} = { rev, parts, at } and users/{uid}/parts/{0, 1...} = { rev, text }, the data cut in pieces.
// They are all written in one go, and only if nobody wrote in between. The Firestore rules let each person open only their own.
//
// Nicknames are unique: names/{nickname in small letters} = { u: uid }, taken and freed together with the card of the leaderboard.
// The leaderboard, only for people who join it: board/{uid} = { n: nickname, l: level, d: Monday of the week in days since 1970, r: d * 1000000 + score }.
// r sorts by week, then by score. Everyone with an account can read it. The rules are in firestore.rules: paste them in Firebase after a change.

export const FIREBASE = { key: 'AIzaSyC4r2vugx547VqEcfA6wSj_glhTs6vOsLQ', project: 'volt-8949e' }; // public by design: it only says which project. The rules protect the data
export const MAIL_FROM = `noreply@${FIREBASE.project}.firebaseapp.com`; // the sender of the confirmation and password emails
const PART = 900000;                                      // a document holds 1 MiB at most
const LOCAL = ['active', 'sessionsAtBackup', 'seenDay'];  // belongs to this phone only

// ---------- comparing and merging ----------
const stable = (x) => (Array.isArray(x) ? `[${x.map((v) => stable(v ?? null)).join()}]` : x && typeof x === 'object' ? `{${Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(x[k])).join()}}` : JSON.stringify(x ?? null));
function hash(x) {
  const s = stable(x); let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b) + i | 0; }
  return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
}
const keyOf = (x) => x?.id ?? x?.from;
// Lists of things with an id, and groups like the settings, are compared piece by piece.
const pieces = (x) => (Array.isArray(x) ? (x.length && x.every((v) => keyOf(v) != null) ? new Map(x.map((v) => [String(keyOf(v)), v])) : x.length ? null : new Map()) : x && typeof x === 'object' ? new Map(Object.entries(x).filter(([, v]) => v !== undefined)) : null);

export const shared = (data) => Object.fromEntries(Object.entries(data).filter(([k, v]) => !LOCAL.includes(k) && v !== undefined));
// A small print of the data, to know later what changed since.
export function print(data) {
  return Object.fromEntries(Object.entries(shared(data)).map(([k, v]) => { const p = pieces(v); return [k, p ? Object.fromEntries([...p].map(([id, x]) => [id, hash(x)])) : hash(v)]; }));
}
export const same = (a, b) => stable(a) === stable(b);

// base: the print at the last copy. What changed on one side only is kept, also when it was removed. Changed on both sides: mine, or theirs if prefer says so.
export function merge(base, mine, theirs, prefer = 'mine') {
  const none = Symbol(), pick = (b, m, t) => {
    const hm = m === none ? undefined : hash(m), ht = t === none ? undefined : hash(t);
    if (hm === ht || ht === b) return m;
    if (hm === b) return t;
    if (m === none) return t;
    if (t === none) return m;
    return prefer === 'mine' ? m : t;
  };
  const out = {}, a = shared(mine), b = shared(theirs);
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const pa = pieces(a[k]), pb = pieces(b[k]), was = base?.[k];
    if (pa && pb && Array.isArray(a[k]) === Array.isArray(b[k]) && (was == null || typeof was === 'object')) {
      const first = prefer === 'mine' ? pa : pb, second = prefer === 'mine' ? pb : pa, rows = [];
      for (const id of new Set([...first.keys(), ...second.keys()])) {
        const v = pick(was?.[id], pa.has(id) ? pa.get(id) : none, pb.has(id) ? pb.get(id) : none);
        if (v !== none) rows.push([id, v]);
      }
      out[k] = Array.isArray(a[k]) ? rows.map(([, v]) => v) : Object.fromEntries(rows);
    } else {
      const before = was == null || typeof was === 'string' ? was : Object.keys(was).length ? undefined : hash(Array.isArray(a[k] ?? b[k]) ? [] : {}); // it was an empty list or group
      const v = pick(before ?? undefined, k in a ? a[k] : none, k in b ? b[k] : none);
      if (v !== none) out[k] = v;
    }
  }
  out.sessions?.sort((x, y) => x.end - y.end);
  for (const k of LOCAL) if (mine[k] !== undefined) out[k] = mine[k];
  return out;
}

// Two sets of workouts that never met. The workouts are added up, the rest comes from the account.
export const together = (mine, theirs) => merge(null, mine, theirs, theirs.sessions.length ? 'theirs' : 'mine');

// Only plain letters, so a cut never falls in the middle of an emoji.
export function cut(data, size = PART) {
  const text = JSON.stringify(shared(data)).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')), out = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}

// ---------- leaderboard ----------
const WEEK = 1000000, MOST = 20000; // same numbers in firestore.rules
// Plain letters only (Zoé becomes Zoe), so two nicknames never look the same. nameKey: only capitals do not count. Max and MAX are one nickname, Max__ and M.a.x are others.
export const nickname = (s) => String(s ?? '').normalize('NFD').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').replace(/^[ ._-]+/, '').slice(0, 16).trim();
export const nameKey = (n) => n.toLowerCase();
const dayNumber = (monday) => { const t = new Date(monday); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5; };
export const boardCard = (name, level, monday, score) => { const d = dayNumber(monday); return { n: nickname(name) || 'Player', l: Math.min(200, Math.max(1, Math.round(level))), d, r: d * WEEK + Math.min(MOST, Math.max(0, Math.round(score))) }; };

// ---------- requests ----------
const SAY = {
  EMAIL_EXISTS: 'This email already has an account. Sign in instead.', INVALID_EMAIL: 'This email address is not valid.', MISSING_EMAIL: 'Write your email first.', MISSING_PASSWORD: 'Write your password.',
  INVALID_LOGIN_CREDENTIALS: 'Wrong email or password.', INVALID_PASSWORD: 'Wrong email or password.', EMAIL_NOT_FOUND: 'Wrong email or password.', USER_DISABLED: 'This account is blocked.',
  WEAK_PASSWORD: 'Use a longer password.', PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'Use a longer password.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a few minutes.', RESOURCE_EXHAUSTED: 'The online copy is full for today. It continues tomorrow.',
};
const SIGN_AGAIN = ['TOKEN_EXPIRED', 'USER_NOT_FOUND', 'INVALID_REFRESH_TOKEN', 'USER_DISABLED', 'INVALID_ID_TOKEN', 'INVALID_GRANT_TYPE', 'MISSING_REFRESH_TOKEN'];
const CANCEL = 'Cancelled. This phone was not changed.';
const RACE = ['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED', 'NOT_FOUND'];
const fail = (code, text) => Object.assign(new Error(text || SAY[code] || 'Something went wrong online. Try again.'), { code });

// app: { read(): the data, or null when it must not be copied (test mode, first launch), apply(data): replaces it, check(data): validated and up to date, or throws,
//        card(nickname): the line of the leaderboard, null when not joined, undefined when it must not change,
//        ask(mine, theirs or null, email of the account these workouts come from): 'both' | 'online' | null, keep(): makes a safety copy, changed(): the status is different }
// store: { get, set } for the account itself. web: fetch.
export function createAccount({ app, store, web = (...a) => fetch(...a), wait = 5000 }) {
  // me: the account signed in. past: the last one signed out of, with the print of its data, so coming back is a simple merge and another account is noticed.
  let me = null, past = null, token = null, until = 0, busy = null, again = false, timer = null;
  const status = { state: 'off', error: '', taken: '' }; // off | ok | waiting | busy | signin | update. taken: the nickname that somebody else has
  const set = (state, error = '') => { status.state = state; status.error = error; app.changed?.(); };
  const keep = () => store.set(me);

  async function ask(url, { body, auth, form } = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
    let res, json;
    try {
      res = await web(url, { method: body || form ? 'POST' : 'GET', signal: stop.signal, cache: 'no-store', headers: { ...(body ? { 'Content-Type': 'application/json' } : form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(auth ? { Authorization: `Bearer ${auth}` } : {}) }, body: form || (body && JSON.stringify(body)) });
      json = await res.json().catch(() => ({}));
    } catch { throw fail('OFFLINE', 'No internet. Try again later.'); } finally { clearTimeout(t); }
    if (res.ok) return json;
    const e = (Array.isArray(json) ? json[0] : json)?.error || {}, word = String(e.message || '').split(/[ :]/)[0];
    throw fail(/^[A-Z_]+$/.test(word) ? word : e.status || `HTTP_${res.status}`);
  }
  const auth = (what, body) => ask(`https://identitytoolkit.googleapis.com/v1/accounts:${what}?key=${FIREBASE.key}`, { body });
  function welcome(r, email) {
    token = r.idToken; until = Date.now() + (r.expiresIn - 120) * 1000;
    const before = me?.base ? me : me?.prior || past, known = me?.uid === r.localId ? me : before?.uid === r.localId ? before : before ? { prior: before } : {};
    me = { ...known, uid: r.localId, email: r.email || email, refresh: r.refreshToken };
  }
  async function fresh() {
    if (token && Date.now() < until) return token;
    const r = await ask(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.key}`, { form: `grant_type=refresh_token&refresh_token=${encodeURIComponent(me.refresh)}` });
    token = r.id_token; until = Date.now() + (r.expires_in - 120) * 1000;
    if (r.refresh_token && me) { me.refresh = r.refresh_token; await keep(); }
    return token;
  }

  // Did the person open the link of the confirmation email? Asked again at each round until the answer is yes.
  async function confirmed() {
    const owner = me, r = await auth('lookup', { idToken: await fresh() });
    if (me !== owner) return;
    me.verified = !!r.users?.[0]?.emailVerified; await keep();
  }
  const sendLink = async () => { await auth('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await fresh() }); };

  const ROOT = `projects/${FIREBASE.project}/databases/(default)/documents`, API = `https://firestore.googleapis.com/v1/${ROOT}`;
  const home = () => `${ROOT}/users/${me.uid}`, part = (i) => `${home()}/parts/${i}`;
  async function top() { // the small document that says which copy is online
    try {
      const d = await ask(`${API}/users/${me.uid}`, { auth: await fresh() });
      return { rev: d.fields.rev.stringValue, parts: +d.fields.parts.integerValue, time: d.updateTime };
    } catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; }
  }
  async function download(t) {
    const rows = await ask(`${API}:batchGet`, { auth: await fresh(), body: { documents: Array.from({ length: t.parts }, (_, i) => part(i)) } });
    const got = new Map(rows.filter((r) => r.found).map((r) => [r.found.name, r.found.fields])), list = Array.from({ length: t.parts }, (_, i) => got.get(part(i)));
    if (list.some((f) => f?.rev.stringValue !== t.rev)) throw fail('ABORTED'); // another phone is writing
    return app.check(JSON.parse(list.map((f) => f.text.stringValue).join('')));
  }
  async function upload(data, t) {
    const rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), list = cut(data), writes = [
      { update: { name: home(), fields: { rev: { stringValue: rev }, parts: { integerValue: String(list.length) }, at: { timestampValue: new Date().toISOString() } } }, currentDocument: t ? { updateTime: t.time } : { exists: false } },
      ...list.map((text, i) => ({ update: { name: part(i), fields: { rev: { stringValue: rev }, text: { stringValue: text } } } })),
      ...Array.from({ length: Math.max(0, (t?.parts || 0) - list.length) }, (_, i) => ({ delete: part(list.length + i) }))];
    await ask(`${API}:commit`, { auth: await fresh(), body: { writes } });
    return rev;
  }

  // One round: take what is new online, then send what is new here.
  async function round() {
    const t = await top(), owner = me;
    if (t && t.rev !== me.rev) {
      const theirs = await download(t), mine = app.read();
      if (me !== owner) return;
      let next;
      if (!mine) next = theirs;                                            // first launch, or nothing to lose here
      else if (me.base) next = merge(me.base, mine, theirs);
      else {                                                               // first time this phone meets this account
        const here = print(mine).sessions, there = print(theirs).sessions, extra = mine.sessions.some((x) => here[x.id] !== there[x.id]); // workouts that are not online yet
        const a = extra && (theirs.sessions.length || me.prior) ? await app.ask(mine, theirs, me.prior?.email) : theirs.sessions.length || !mine.sessions.length ? 'online' : 'both';
        if (!a || me !== owner) throw fail('CANCELLED', CANCEL);
        next = a === 'both' ? together(app.read() || mine, theirs) : theirs;
        if (extra) await app.keep?.();                                     // a safety copy of this phone, before anything is replaced
      }
      if (!app.apply(next)) throw fail('LATER');
      me.rev = t.rev; me.base = print(theirs); me.at = Date.now(); delete me.prior; await keep();
    }
    if (!t && me.prior && app.read()?.sessions.length) {                   // a new account, on a phone with the workouts of another one
      const a = await app.ask(app.read(), null, me.prior.email);
      if (!a || me !== owner) throw fail('CANCELLED', CANCEL);
      if (a === 'online') { await app.keep?.(); if (!app.apply(null)) throw fail('LATER'); }
      delete me.prior; await keep();
    }
    const now = app.read();
    if (!now || me !== owner) return;
    const p = print(now);
    if (t && me.base && same(p, me.base)) { me.at = Date.now(); return keep(); }
    const rev = await upload(now, t);
    if (me !== owner) return;
    me.rev = rev; me.base = p; me.at = Date.now(); await keep();
  }
  // The line on the leaderboard follows each round. A problem here never stops the copy of the data.
  const seat = () => `${ROOT}/board/${me.uid}`, nameDoc = (key) => `${ROOT}/names/${key}`;
  const commit = async (writes) => ask(`${API}:commit`, { auth: await fresh(), body: { writes } });
  const open = async (name) => { try { return (await ask(`https://firestore.googleapis.com/v1/${name.replace(/ /g, '%20')}`, { auth: await fresh() })).fields; } catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; } };
  const whole = (v) => ({ integerValue: String(v) }), line = (c) => ({ update: { name: seat(), fields: { n: { stringValue: c.n }, l: whole(c.l), d: whole(c.d), r: whole(c.r) } } });
  // The nickname my online card uses now, if it is really mine.
  async function held() { const n = (await open(seat()))?.n.stringValue, key = n && nameKey(n); return key && /^[a-z0-9][a-z0-9 ._-]*$/.test(key) && (await open(nameDoc(key)))?.u.stringValue === me.uid ? key : null; }
  // Takes the nickname of this card and frees the old one, in one step: either both happen or none.
  async function claim(c) {
    const owner = me, key = nameKey(c.n);
    for (let i = 0; ; i++) {
      const [old, now] = await Promise.all([held(), open(nameDoc(key))]);
      if (me !== owner) return;
      if (now && now.u.stringValue !== me.uid) throw fail('TAKEN', `${c.n} is already taken.`);
      try {
        await commit([...(now ? [] : [{ update: { name: nameDoc(key), fields: { u: { stringValue: me.uid } } }, currentDocument: { exists: false } }]), ...(old && old !== key ? [{ delete: nameDoc(old) }] : []), line(c)]);
        break;
      } catch (e) { if (i || ![...RACE, 'PERMISSION_DENIED'].includes(e.code)) throw e; } // somebody may have taken it just now: look again
    }
    if (me === owner) { me.card = c; me.named = key; status.taken = ''; await keep(); }
  }
  async function unseat() { const old = await held(); await commit([{ delete: seat() }, ...(old ? [{ delete: nameDoc(old) }] : [])]); }
  async function publish() {
    const c = app.card?.(), owner = me;
    if (c === undefined || (c ? me.card && same(c, me.card) && me.named === nameKey(c.n) : !me.card)) return;
    if (c && me.named === nameKey(c.n)) try { await commit([line(c)]); if (me === owner) { me.card = c; await keep(); } return; } catch (e) { if (e.code !== 'PERMISSION_DENIED') throw e; }
    if (c) return claim(c).catch((e) => { if (e.code === 'TAKEN') status.taken = c.n; throw e; });
    await unseat();
    if (me === owner) { me.card = me.named = null; await keep(); }
  }
  const over = (r, op = 'GREATER_THAN_OR_EQUAL') => ({ fieldFilter: { field: { fieldPath: 'r' }, op, value: { integerValue: String(r) } } });
  const count = async (where) => +(await ask(`${API}:runAggregationQuery`, { auth: await fresh(), body: { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: 'board' }], ...(where ? { where } : {}) }, aggregations: [{ alias: 'n', count: {} }] } } }))[0].result.aggregateFields.n.integerValue;

  async function run() {
    if (status.state !== 'busy') set('busy');
    for (let i = 0; ; i++) {
      try { await round(); if (me && !me.verified) await confirmed().catch(() => {}); if (me) await publish().catch(() => {}); if (me) set('ok'); return true; } catch (e) {
        if (!me) return false;
        if (RACE.includes(e.code) && i < 4) continue; // somebody wrote in between: start over with the new copy
        if (e.code === 'UNAUTHENTICATED' && i < 1) { token = null; continue; }
        if (SIGN_AGAIN.includes(e.code)) { token = null; me.refresh = null; await keep(); set('signin', 'Sign in again to continue the online copy.'); }
        else if (e.code === 'NEWER') set('update', 'Close the app and open it again to get the newest version.');
        else if (e.code === 'OFFLINE') set('waiting');
        else if (e.code === 'LATER') { set('waiting'); timer = setTimeout(() => sync().catch(() => {}), wait * 2); } // somebody is typing
        else set('waiting', e.message);
        if (e.code === 'CANCELLED') throw e;
        return false;
      }
    }
  }
  function sync() {
    clearTimeout(timer); timer = null;
    if (!me?.refresh || app.paused?.()) return Promise.resolve(false);
    if (busy) { again = true; return busy; }
    return (busy = run().finally(() => { busy = null; if (again) { again = false; touch(); } }));
  }
  // Called after each change of the data: copies it a few seconds later, if something worth copying changed.
  function touch() {
    if (!me?.refresh || timer) return;
    timer = setTimeout(() => { timer = null; const d = app.read(); if (d && !(me?.base && same(print(d), me.base))) sync().catch(() => {}); }, wait);
  }
  async function enter(how, email, password) {
    email = email.trim();
    if (!email) throw fail('MISSING_EMAIL');
    if (!password) throw fail('MISSING_PASSWORD');
    if (how === 'signUp' && password.length < 8) throw fail('WEAK_PASSWORD', 'Use at least 8 characters.');
    await busy?.catch(() => {});
    const prior = me?.base ? me : me?.prior || past;
    welcome(await auth(how, { email, password, returnSecureToken: true }), email);
    await keep();
    if (how === 'signUp') await sendLink().catch(() => {}); // the account works without it, and the page has a button to send it again
    try { return await sync(); } catch (e) { if (e.code === 'CANCELLED') { await leave(true); past = prior || null; await store.set(past && { ...past, out: true }); } throw e; }
  }
  // forget: the workouts of this phone do not come from this account any more (erased or replaced).
  async function leave(forget) { clearTimeout(timer); timer = null; past = forget ? null : me?.base ? me : me?.prior || past; me = null; token = null; status.taken = ''; await store.set(past && { ...past, refresh: null, out: true }); set('off'); }

  return {
    status, sync, touch, leave,
    get email() { return me?.email || ''; }, get on() { return !!me; }, get at() { return me?.at || null; }, get unconfirmed() { return !!me?.refresh && me.verified === false; },
    async start() { const v = (await store.get()) || null; if (v?.out) past = v; else me = v; if (me) { set(me.refresh ? 'waiting' : 'signin', me.refresh ? '' : 'Sign in again to continue the online copy.'); sync().catch(() => {}); } },
    create: (email, password) => enter('signUp', email, password),
    signIn: (email, password) => enter('signInWithPassword', email, password),
    confirm: sendLink,
    // Is this nickname free, or already mine?
    async free(name) { if (!me?.refresh) throw fail('SIGN_IN', 'Sign in first.'); const uid = me.uid, d = await open(nameDoc(nameKey(name))); return !d || d.u.stringValue === uid; },
    async rename(name) { if (!me?.refresh) throw fail('SIGN_IN', 'Sign in first.'); await busy?.catch(() => {}); const c = app.card(name); if (c) await claim(c); },
    // The best of this week, how many people joined in all, and my place when I am not in the list.
    async board(monday, most = 50) {
      if (!me?.refresh) throw fail('SIGN_IN', 'Sign in first.');
      const d = dayNumber(monday), uid = me.uid, mine = me.card?.d === d ? me.card : null;
      const [list, all] = await Promise.all([ask(`${API}:runQuery`, { auth: await fresh(), body: { structuredQuery: { from: [{ collectionId: 'board' }], where: { compositeFilter: { op: 'AND', filters: [over(d * WEEK), over((d + 1) * WEEK, 'LESS_THAN')] } }, orderBy: [{ field: { fieldPath: 'r' }, direction: 'DESCENDING' }], limit: most } } }), count()]);
      const rows = list.filter((x) => x.document).map(({ document: { name, fields: f } }) => ({ me: name.endsWith('/' + uid), n: nickname(f.n?.stringValue) || 'Player', l: +f.l?.integerValue || 1, s: +f.r.integerValue - d * WEEK }));
      return { rows, all, place: mine && !rows.some((r) => r.me) ? await count(over(mine.r, 'GREATER_THAN')) + 1 : null };
    },
    // Firebase gives the same answer when the email has no account, so nobody can find out who has one.
    async forgot(email) { if (!email.trim()) throw fail('MISSING_EMAIL'); await auth('sendOobCode', { requestType: 'PASSWORD_RESET', email: email.trim() }).catch((e) => { if (e.code !== 'EMAIL_NOT_FOUND') throw e; }); },
    // Removes the online copy, then the account. The data on the phone stays.
    async remove(password) {
      await busy?.catch(() => {});
      welcome(await auth('signInWithPassword', { email: me.email, password, returnSecureToken: true }));
      await unseat().catch((e) => { if (e.code !== 'PERMISSION_DENIED' || me.card) throw e; }); // refused when the leaderboard is not open
      const t = await top();
      if (t) await ask(`${API}:commit`, { auth: token, body: { writes: [...Array.from({ length: t.parts }, (_, i) => ({ delete: part(i) })), { delete: home() }] } });
      await auth('delete', { idToken: token });
      await leave(true);
    },
  };
}
