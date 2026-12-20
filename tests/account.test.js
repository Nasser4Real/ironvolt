// The account, against a small copy of Firebase made here: no internet, no real account.
import { createAccount, nickname, nameKey, boardCard, merge, print as small, cut, same, FIREBASE } from '../js/account.js';
let pass = 0, bad = 0;
const ok = (v, name, info) => { if (v) pass++; else { bad++; print('FAIL ' + name + (info === undefined ? '' : ' ' + JSON.stringify(info))); } };
globalThis.AbortController ||= class { abort() {} };
const timers = []; globalThis.setTimeout = (f, ms) => { timers.push({ f, ms }); return timers.length; }; globalThis.clearTimeout = (n) => { if (n) timers[n - 1] = null; };
const fire = async (ms) => { for (const [i, t] of timers.entries()) if (t?.ms === ms) { timers[i] = null; t.f(); } for (let i = 0; i < 400; i++) await null; };
const clone = (x) => JSON.parse(JSON.stringify(x));
const D = (sessions = [], more = {}) => ({ v: 5, onboarded: true, profile: { name: 'A', sex: 'm' }, settings: { unit: 'kg', sound: true }, workouts: [{ id: 'w1', name: 'Push' }, { id: 'w2', name: 'Pull' }], plan: ['r1'], sessions, goals: [], calendar: {}, active: null, ...more });
const s = (id, end = +id.slice(1)) => ({ id, end, items: [] }), ids = (d) => d.sessions.map((x) => x.id).join();

// ---- merge
{ const b = D([s('s1'), s('s2')]), p = small(b);
  let m = merge(p, D([s('s1'), s('s2'), s('s4')]), D([s('s1'), s('s2'), s('s3')])); ok(ids(m) === 's1,s2,s3,s4', 'both phones trained', ids(m));
  m = merge(p, D([s('s2')]), D([s('s1'), s('s2'), s('s3')])); ok(ids(m) === 's2,s3', 'deleted here stays deleted', ids(m));
  m = merge(p, D([s('s1'), s('s2')]), D([s('s2')])); ok(ids(m) === 's2', 'deleted online is deleted here');
  m = merge(p, D([s('s1'), s('s2')], { settings: { unit: 'lb', sound: true } }), D([s('s1'), s('s2')], { settings: { unit: 'kg', sound: false } })); ok(m.settings.unit === 'lb' && m.settings.sound === false, 'two different settings', m.settings);
  m = merge(p, D([s('s1'), s('s2')], { profile: { name: 'Me', sex: 'm' } }), D([s('s1'), s('s2')], { profile: { name: 'You', sex: 'm' } })); ok(m.profile.name === 'Me', 'same thing changed twice: this phone wins');
  m = merge(p, D([s('s1'), s('s2')]), D([s('s1'), s('s2')], { plan: ['r2'], workouts: [{ id: 'w1', name: 'New' }] })); ok(m.plan[0] === 'r2' && m.workouts.length === 1 && m.workouts[0].name === 'New', 'plan and workouts from online', m);
  m = merge(p, D([s('s1')], { active: { id: 'live' } }), D([s('s1'), s('s2')])); ok(m.active.id === 'live' && ids(m) === 's1', 'workout in progress kept');
  m = merge(null, D([s('s9')], { profile: { name: '', sex: 'm' } }), D([s('s3')]), 'theirs'); ok(ids(m) === 's3,s9' && m.profile.name === 'A', 'first time: put together', m); }
for (const k of ['plan', 'goals']) { const p = small(D([], { [k]: [] })), v = k === 'plan' ? ['r2'] : [{ id: 'g1' }]; ok(merge(p, D([], { [k]: [] }), D([], { [k]: v }))[k].length === 1, 'was empty, filled online: ' + k); ok(merge(p, D([], { [k]: v }), D([], { [k]: [] }))[k].length === 1, 'was empty, filled here: ' + k); ok(merge(small(D([], { [k]: v })), D([], { [k]: [] }), D([], { [k]: v }))[k].length === 0, 'emptied here: ' + k); }
ok(merge(small(D()), D([s('s1')]), D([s('s2')])).sessions.length === 2, 'first workouts on two phones');
ok(same(small(D([{ id: 'a', end: 1, items: [] }])), small(D([{ items: [], end: 1, id: 'a' }]))), 'the order of the fields does not count');
{ const d = D([], { profile: { name: 'Zoé 💪 日本' } }); for (const n of [1, 7, 50, 1e6]) ok(JSON.parse(cut(d, n).join('')).profile.name === 'Zoé 💪 日本', 'cut in pieces of ' + n); ok(/^[\x00-\x7e]*$/.test(cut(d).join('')), 'plain letters only'); ok(!('active' in JSON.parse(cut(d).join(''))), 'the workout in progress is not copied'); }

// ---- a small Firebase
let people = 0, open = true; // the rules of the leaderboard are in place. good: the same checks as goodCard in firestore.rules
const good = (f) => { const d = +f.d?.integerValue, r = +f.r?.integerValue, l = +f.l?.integerValue, n = f.n?.stringValue; return Object.keys(f).sort().join() === 'd,l,n,r' && /^[A-Za-z0-9][A-Za-z0-9._-]*( [A-Za-z0-9._-]+)*$/.test(n) && n.length <= 16 && l >= 1 && l <= 200 && d * 864e5 >= Date.now() - 7776e5 && d * 864e5 <= Date.now() + 864e5 && r >= d * 1e6 && r <= d * 1e6 + 20000; };
const root = `projects/${FIREBASE.project}/databases/(default)/documents/`;
const after = (writes) => { const m = new Map(docs); for (const w of writes) w.delete ? m.delete(w.delete) : m.set(w.update.name, { fields: w.update.fields }); return m; };
function allowed(w, uid, m) { // the same as board and names in firestore.rules
  const name = w.delete || w.update.name, id = name.split('/').at(-1), was = docs.get(name)?.fields, now = w.update?.fields;
  const holds = (n) => m.get(root + 'names/' + nameKey(n))?.fields.u.stringValue === uid, uses = (key) => { const c = m.get(root + 'board/' + uid); return !!c && nameKey(c.fields.n.stringValue) === key; };
  if (name.includes('/board/')) return id === uid && (w.delete ? !was || !holds(was.n.stringValue) : good(now) && holds(now.n.stringValue) && (!was || nameKey(was.n.stringValue) === nameKey(now.n.stringValue) || !holds(was.n.stringValue)));
  return w.delete ? !!was && was.u.stringValue === uid && !uses(id) : !was && now.u.stringValue === uid && uses(id);
}
const mails = [], users = new Map(), docs = new Map(); let clockN = 0, online = true, calls = [], before = null, revoked = new Set();
const bodyOf = (b) => ({ ok: true, status: 200, json: async () => clone(b) }), err = (status, message, word) => ({ ok: false, status, json: async () => ({ error: { code: status, message, status: word } }) });
async function web(url, o) {
  calls.push(url.replace(/\?.*/, '').replace(/.*\/(accounts|v1)/, '$1')); if (!online) throw new Error('net');
  const key = url.includes('key=' + FIREBASE.key), b = o.body && o.body[0] === '{' ? JSON.parse(o.body) : o.body, login = (u) => bodyOf({ localId: u.uid, email: u.email, idToken: 'id:' + u.uid, refreshToken: 'r:' + u.uid, expiresIn: '3600' });
  if (url.includes('accounts:signUp')) { if (users.has(b.email)) return err(400, 'EMAIL_EXISTS'); const u = { uid: 'u' + ++people, email: b.email, pw: b.password }; users.set(b.email, u); return key ? login(u) : err(400, 'KEY'); }
  if (url.includes('accounts:signIn')) { const u = users.get(b.email); if (!u || u.pw !== b.password) return err(400, 'INVALID_LOGIN_CREDENTIALS'); revoked.delete(u.uid); return login(u); }
  if (url.includes('accounts:sendOob')) { mails.push(b.requestType + ' ' + (b.email || b.idToken)); return bodyOf({ email: b.email }); }
  if (url.includes('accounts:lookup')) return bodyOf({ users: [...users.values()].filter((u) => 'id:' + u.uid === b.idToken).map((u) => ({ email: u.email, emailVerified: !!u.verified })) });
  if (url.includes('accounts:delete')) { for (const [k, u] of users) if ('id:' + u.uid === b.idToken) users.delete(k); return bodyOf({}); }
  if (url.includes('securetoken')) { const uid = decodeURIComponent(b).split('r:')[1]; if (revoked.has(uid)) return err(400, 'TOKEN_EXPIRED', 'INVALID_ARGUMENT'); return bodyOf({ id_token: 'id:' + uid, refresh_token: 'r:' + uid, user_id: uid, expires_in: '3600' }); }
  const uid = (o.headers.Authorization || '').split('id:')[1], mine = (n) => uid && n.startsWith(`projects/${FIREBASE.project}/databases/(default)/documents/users/${uid}`) && (n.split('users/' + uid)[1] || '/')[0] === '/';
  if (url.endsWith(':batchGet')) { if (!b.documents.every(mine)) return err(403, 'no', 'PERMISSION_DENIED'); return bodyOf(b.documents.map((n) => (docs.has(n) ? { found: { name: n, ...docs.get(n) } } : { missing: n }))); }
  if (url.endsWith(':commit')) {
    if (before) { const f = before; before = null; await f(); }
    for (const w of b.writes) { const n = w.update?.name || w.delete, c = w.currentDocument, d = docs.get(n); if (/\/(board|names)\//.test(n) ? !open || !allowed(w, uid, after(b.writes)) : !mine(n)) return err(403, 'no', 'PERMISSION_DENIED'); if (c?.exists === false && d) return err(409, 'Document already exists: x', 'ALREADY_EXISTS'); if (c?.updateTime && d?.updateTime !== c.updateTime) return err(400, 'the stored version does not match', 'FAILED_PRECONDITION'); if (w.update?.fields.text?.stringValue.length > 1048000) return err(400, 'too big', 'INVALID_ARGUMENT'); }
    clockN++; for (const w of b.writes) if (w.delete) docs.delete(w.delete); else docs.set(w.update.name, { fields: w.update.fields, updateTime: 't' + clockN });
    return bodyOf({});
  }
  const top = (w) => [...docs].filter(([k, v]) => k.includes('/board/') && (w || []).every(({ fieldFilter: { op, value } }) => { const r = +v.fields.r.integerValue, x = +value.integerValue; return op === 'LESS_THAN' ? r < x : op === 'GREATER_THAN' ? r > x : r >= x; })).map(([name, v]) => ({ name, ...v })), closed = () => !open || !uid;
  if (url.endsWith(':runQuery')) { const q = b.structuredQuery; if (closed()) return err(403, 'no', 'PERMISSION_DENIED'); const l = top(q.where.compositeFilter.filters).sort((x, y) => y.fields.r.integerValue - x.fields.r.integerValue).slice(0, q.limit); return bodyOf(l.length ? l.map((document) => ({ document })) : [{ readTime: 'now' }]); }
  if (url.endsWith(':runAggregationQuery')) { const w = b.structuredAggregationQuery.structuredQuery.where; return closed() ? err(403, 'no', 'PERMISSION_DENIED') : bodyOf([{ result: { aggregateFields: { n: { integerValue: String(top(w && [w]).length) } } } }]); }
  const n = decodeURIComponent(url.split('/v1/')[1]); if (/\/(board|names)\//.test(n) ? closed() : !mine(n)) return err(403, 'no', 'PERMISSION_DENIED'); return docs.has(n) ? bodyOf({ name: n, ...docs.get(n) }) : err(404, `Document "${n}" not found.`, 'NOT_FOUND');
}
function phone(data, answer = 'both') {
  const p = { data, saved: null, kept: [], from: [], typing: false, test: false, asked: 0, v: 5 };
  p.app = { paused: () => p.test, read: () => (p.data.onboarded ? p.data : null), check: (d) => { if (d.v > p.v) throw Object.assign(new Error('x'), { code: 'NEWER' }); return d; }, keep: async () => { p.kept.push(clone(p.data)); }, apply: (n) => { if (p.typing) return false; p.data = n ? clone(n) : { ...D(), onboarded: false, profile: {} }; return true; }, ask: async (m, t, from) => { p.asked++; p.from.push(from); p.online = t; return 'answer' in p ? p.answer : answer; } };
  p.store = { get: async () => clone(p.saved), set: async (x) => { p.saved = clone(x); } };
  p.cloud = createAccount({ app: p.app, store: p.store, web }); return p;
}
const fails = async (f) => { try { await f(); return ''; } catch (e) { return e.code; } };

const A = phone(D([s('s1')])), EM = 'a@test.test', PW = 'a-test-password';
ok(await fails(() => A.cloud.create(EM, 'short')) === 'WEAK_PASSWORD' && !calls.length, 'short password'); ok(await fails(() => A.cloud.create(' ', PW)) === 'MISSING_EMAIL', 'no email');
await A.cloud.create(' ' + EM, PW); ok(A.cloud.status.state === 'ok' && A.cloud.email === EM && docs.size === 2, 'account made, data copied', [A.cloud.status, docs.size]);
ok(mails.join() === 'VERIFY_EMAIL id:u1' && A.cloud.unconfirmed, 'confirmation email sent once', mails); await A.cloud.confirm(); ok(mails.length === 2, 'sent again');
users.get(EM).verified = true; await A.cloud.sync(); ok(!A.cloud.unconfirmed && A.saved.verified, 'confirmed'); calls = []; await A.cloud.sync(); ok(!calls.some((c) => c.includes('lookup')), 'and not asked any more', calls);
ok(!JSON.stringify(A.saved).includes(PW), 'the password is not kept');
ok(await fails(() => phone(D()).cloud.create(EM, PW)) === 'EMAIL_EXISTS', 'email already used'); ok(await fails(() => phone(D()).cloud.signIn(EM, 'wrong-password')) === 'INVALID_LOGIN_CREDENTIALS', 'wrong password');
// a new phone, at the first launch
const B = phone({ ...D(), onboarded: false, profile: {} }); await B.cloud.signIn(EM, PW); ok(ids(B.data) === 's1' && B.data.profile.name === 'A' && !B.asked, 'everything comes back on a new phone', B.data);
// nothing changed: no writing
calls = []; await A.cloud.sync(); ok(!calls.some((c) => c.includes('commit')), 'nothing to copy', calls); A.cloud.touch(); calls = []; await fire(5000); ok(!calls.length, 'no request without a change', calls);
A.data.active = { id: 'x' }; A.cloud.touch(); await fire(5000); ok(!calls.length, 'sets of the workout in progress are not sent', calls);
// each phone adds a workout, offline then online
online = false; A.data.sessions.push(s('s2')); A.cloud.touch(); await fire(5000); ok(A.cloud.status.state === 'waiting' && ids(A.data) === 's1,s2', 'offline: waits', A.cloud.status); online = true;
B.data.sessions.push(s('s3')); await B.cloud.sync(); await A.cloud.sync(); await B.cloud.sync(); ok(ids(A.data) === 's1,s2,s3' && ids(B.data) === 's1,s2,s3' && A.data.active.id === 'x', 'two phones end with the same', [ids(A.data), ids(B.data)]);
calls = []; await A.cloud.sync(); await B.cloud.sync(); ok(!calls.some((c) => c.includes('commit')), 'and stop there', calls);
B.data.sessions = B.data.sessions.filter((x) => x.id !== 's1'); await B.cloud.sync(); await A.cloud.sync(); ok(ids(A.data) === 's2,s3', 'a deleted workout goes away everywhere');
// both write at the same moment
A.data.sessions.push(s('s5')); B.data.sessions.push(s('s6')); before = () => B.cloud.sync(); await A.cloud.sync(); await B.cloud.sync(); ok(ids(A.data) === 's2,s3,s5,s6' && ids(B.data) === ids(A.data), 'writing at the same time loses nothing', [ids(A.data), ids(B.data)]);
// typing, test mode, newer version
B.data.sessions.push(s('s7')); await B.cloud.sync(); A.typing = true; await A.cloud.sync(); ok(!ids(A.data).includes('s7') && A.cloud.status.state === 'waiting', 'not while typing'); A.typing = false; await fire(10000); ok(ids(A.data).includes('s7'), 'a bit later', ids(A.data));
calls = []; A.test = true; A.data.sessions.push(s('s99')); await A.cloud.sync(); A.cloud.touch(); await fire(5000); ok(!calls.length, 'test mode sends nothing', calls); A.data.sessions.pop(); A.test = false;
B.data.v = 6; B.v = 6; await B.cloud.sync(); A.data.sessions.push(s('s8')); await A.cloud.sync(); ok(A.cloud.status.state === 'update' && ids(A.data).includes('s8') && A.data.v === 5, 'older app: nothing overwritten', A.cloud.status); A.v = 6; await A.cloud.sync(); ok(A.cloud.status.state === 'ok' && A.data.v === 6 && ids(A.data).includes('s8'), 'after the update it goes on', [A.cloud.status, A.data.v]);
// restart of the app, password changed elsewhere
const A2 = phone(A.data); A2.v = 6; A2.saved = A.saved; await A2.cloud.start(); await A2.cloud.sync(); ok(A2.cloud.status.state === 'ok' && A2.cloud.email === EM, 'still signed in after a restart', A2.cloud.status);
revoked.add('u1'); const A3 = phone(clone(A.data)); A3.v = 6; A3.saved = A.saved; A3.data.sessions.push(s('s10')); await A3.cloud.start(); await A3.cloud.sync(); ok(A3.cloud.status.state === 'signin' && ids(A3.data).includes('s10'), 'asks to sign in again', A3.cloud.status); await A3.cloud.signIn(EM, PW); await B.cloud.sync(); ok(A3.cloud.status.state === 'ok' && ids(B.data).includes('s10') && !A3.asked, 'and goes on', [A3.cloud.status, ids(B.data)]);
// a phone that already has workouts
for (const [answer, want] of [['both', true], ['online', false]]) { const C = phone(D([s('s50')], { v: 6 }), answer); C.v = 6; await C.cloud.signIn(EM, PW); ok(C.asked === 1 && ids(C.data).includes('s50') === want && ids(C.data).includes('s10'), 'two sets of workouts: ' + answer, ids(C.data)); if (want) { C.data.sessions = C.data.sessions.filter((x) => x.id !== 's50'); await C.cloud.sync(); } }
{ const C = phone(D([s('s50')], { v: 6 }), null); C.v = 6; const n = clockN; ok(await fails(() => C.cloud.signIn(EM, PW)) === 'CANCELLED' && !C.cloud.on && ids(C.data) === 's50' && C.saved === null && clockN === n, 'cancelled: nothing changed'); }
{ const C = phone(D([s('s10')], { v: 6, profile: { name: 'old' } })); C.v = 6; await C.cloud.signIn(EM, PW); ok(!C.asked && C.data.profile.name === 'A' && C.data.sessions.length > 1, 'no question when every workout is already online', [C.asked, C.data.profile]); }
// another person
const O = phone(D([s('s70')])); await O.cloud.create('other@test.test', PW); ok(ids(O.data) === 's70' && [...docs.keys()].filter((k) => k.includes('users/u2')).length === 2, 'two people, two copies');
// a big history: several pieces, then fewer
const big = Array.from({ length: 1500 }, (_, i) => ({ id: 'b' + i, end: 1000 + i, items: [{ ex: 'x'.repeat(1400) }] })); O.data.sessions.push(...big); await O.cloud.sync(); const n2 = [...docs.keys()].filter((k) => k.includes('users/u2/parts')).length; ok(n2 === 3 && O.cloud.status.state === 'ok', 'cut in pieces', [n2, O.cloud.status]);
const O2 = phone({ ...D(), onboarded: false }); await O2.cloud.signIn('other@test.test', PW); ok(O2.data.sessions.length === 1501, 'and put back together', O2.data.sessions.length);
O2.data.sessions.length = 1; await O2.cloud.sync(); ok([...docs.keys()].filter((k) => k.includes('users/u2/parts')).length === 1, 'old pieces removed');
// leaving
await O2.cloud.leave(); calls = []; O2.cloud.touch(); await O2.cloud.sync(); await fire(5000); ok(!calls.length && O2.data.sessions.length === 1 && O2.saved.out && !O2.saved.refresh, 'signed out: data stays, nothing sent');
ok(await fails(() => O.cloud.remove('wrong-password')) === 'INVALID_LOGIN_CREDENTIALS' && O.cloud.on, 'deleting needs the password'); await O.cloud.sync(); await O.cloud.remove(PW); ok(!O.cloud.on && !users.has('other@test.test') && ![...docs.keys()].some((k) => k.includes('users/u2')) && O.data.sessions.length === 1, 'account and copy deleted, data stays');
ok([...docs.keys()].some((k) => k.includes('users/u1')), 'the other account is untouched'); ok(await fails(() => A.cloud.forgot('')) === 'MISSING_EMAIL' && await fails(() => A.cloud.forgot(EM)) === '' && mails.at(-1) === 'PASSWORD_RESET ' + EM, 'password reset');
// ---- which progress is kept
{ const one = D([s('s1'), s('s2')], { v: 6, profile: { name: 'N2S' } }), count = () => [...docs.keys()].filter((k) => /users\/u\d+$/.test(k)).length, p = phone(clone(one)); p.v = 6; await p.cloud.create('n2s@test.test', PW); const accounts = count();
  const q = phone(D([s('s30'), s('s31')], { v: 6, profile: { name: 'guest' } })); q.v = 6; await q.cloud.signIn('n2s@test.test', PW); await p.cloud.sync();
  ok(q.asked === 1 && q.from[0] === undefined && ids(q.data) === 's1,s2,s30,s31' && q.data.profile.name === 'N2S' && ids(p.data) === ids(q.data) && count() === accounts, 'progress made without an account joins the one character, on every phone', [ids(q.data), ids(p.data)]); ok(q.kept.length === 1 && ids(q.kept[0]) === 's30,s31' && q.kept[0].profile.name === 'guest', 'with a safety copy of the phone');
  const r = phone(D([s('s40')], { v: 6 }), 'online'); r.v = 6; await r.cloud.signIn('n2s@test.test', PW); await p.cloud.sync(); ok(ids(r.data) === 's1,s2,s30,s31' && ids(p.data) === ids(r.data) && ids(r.kept[0]) === 's40', 'only my account: the account is untouched, the phone is in the safety copy', [ids(r.data), r.kept.length]);
  // out and in again with the same account: no question, nothing lost, nothing back from the dead
  await q.cloud.leave(); q.data.sessions = q.data.sessions.filter((x) => x.id !== 's30'); q.data.sessions.push(s('s60')); p.data.sessions.push(s('s61')); await p.cloud.sync(); await q.cloud.signIn('n2s@test.test', PW); ok(q.asked === 1 && ids(q.data) === 's1,s2,s31,s60,s61', 'out and in again: a simple merge', [q.asked, ids(q.data)]);
  // out, closed, opened, in again
  await q.cloud.leave(); const q2 = phone(q.data); q2.v = 6; q2.saved = q.saved; await q2.cloud.start(); ok(!q2.cloud.on && q2.cloud.status.state === 'off', 'still signed out after a restart'); await q2.cloud.signIn('n2s@test.test', PW); ok(!q2.asked && ids(q2.data) === ids(q.data), 'and in again');
  // erased, then in again: everything comes back
  await q2.cloud.leave(true); q2.data = D([], { v: 6 }); await q2.cloud.signIn('n2s@test.test', PW); await p.cloud.sync(); ok(ids(q2.data) === 's1,s2,s31,s60,s61' && ids(p.data) === ids(q2.data), 'erasing the phone never empties the account', [ids(q2.data), ids(p.data)]);
  // a friend signs in on the same phone
  const f = phone(D([s('s80')], { v: 6, profile: { name: 'friend' } })); f.v = 6; await f.cloud.create('friend@test.test', PW); await q2.cloud.leave(); q2.answer = 'online'; await q2.cloud.signIn('friend@test.test', PW); ok(q2.from.at(-1) === 'n2s@test.test' && ids(q2.data) === 's80' && q2.data.profile.name === 'friend', 'another person on this phone: told where the workouts come from', [q2.from, ids(q2.data)]); await f.cloud.sync(); await p.cloud.sync(); ok(ids(f.data) === 's80' && ids(p.data) === 's1,s2,s31,s60,s61', 'the two characters stay apart', [ids(f.data), ids(p.data)]);
  // cancelled: the phone still belongs to the first account
  q2.answer = null; await q2.cloud.leave(); q2.data.sessions.push(s('s81')); ok(await fails(() => q2.cloud.signIn('n2s@test.test', PW)) === 'CANCELLED' && !q2.cloud.on && ids(q2.data) === 's80,s81', 'cancelled'); const asked = q2.asked; await q2.cloud.signIn('friend@test.test', PW); ok(q2.asked === asked && ids(q2.data) === 's80,s81', 'and back to the right account without a question', [q2.asked - asked, ids(q2.data)]);
  // a second account on a phone that already has one
  await q2.cloud.leave(); q2.answer = 'online'; await q2.cloud.create('second@test.test', PW); ok(q2.online === null && q2.from.at(-1) === 'friend@test.test' && !q2.data.onboarded && !q2.data.sessions.length && ids(q2.kept.at(-1)) === 's80,s81', 'a second account starts from zero', [q2.data, q2.kept.length]); await f.cloud.sync(); ok(ids(f.data) === 's80,s81', 'and the first one keeps everything', ids(f.data));
  const g = phone(D([s('s90')], { v: 6 })); g.v = 6; await g.cloud.create('first@test.test', PW); ok(!g.asked && ids(g.data) === 's90', 'a first account takes the progress of the phone without a question'); }
// ---- leaderboard
ok(nickname('  Zoé <b>💪 the   Great One!! ') === 'Zoe b the Great' && nickname('<>') === '' && nickname(null) === '', 'nicknames', nickname('  Zoé <b>💪 the   Great One!! '));
const monday = (ago = 0) => { const t = new Date(); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - (t.getDay() + 6) % 7 - 7 * ago); return +t; };
{ const people = [];
  for (const [n, score] of [['Ana', 300], ['Bo', 900], ['Cy', 0]]) { const p = phone(D([s('s1')])); p.card = null; p.app.card = () => p.card; await p.cloud.create(n + '@test.test', PW); p.card = boardCard(n, 4, monday(), score); await p.cloud.sync(); people.push(p); }
  const [ana, bo, cy] = people, at = (b) => b.rows.map((r) => `${r.n}${r.me ? '*' : ''} ${r.s}`).join(); let b = await ana.cloud.board(monday());
  ok(at(b) === 'Bo 900,Ana* 300,Cy 0' && b.all === 3 && b.place === null && b.rows[0].l === 4, 'sorted by score', b);
  b = await cy.cloud.board(monday(), 1); ok(at(b) === 'Bo 900' && b.place === 3, 'my place when I am not in the list', b);
  calls = []; await ana.cloud.sync(); ok(!calls.some((c) => c.includes('commit')), 'same score: nothing sent', calls);
  ana.card = boardCard('Ana', 5, monday(), 1200); await ana.cloud.sync(); b = await bo.cloud.board(monday()); ok(at(b) === 'Ana 1200,Bo* 900,Cy 0' && b.all === 3, 'a new score takes the place of the old one', b);
  ok((await bo.cloud.board(monday(-1))).rows.length === 0, 'next week starts empty');
  ana.card = undefined; await ana.cloud.sync(); ok((await bo.cloud.board(monday())).all === 3, 'test mode changes nothing');
  ana.card = null; await ana.cloud.sync(); ok(at(await bo.cloud.board(monday())) === 'Bo* 900,Cy 0', 'leaving removes the line');
  bo.card = { ...boardCard('Bo', 4, monday(), 0), r: 9e15 }; await bo.cloud.sync(); ok(bo.cloud.status.state === 'ok' && at(await cy.cloud.board(monday())) === 'Bo 900,Cy* 0', 'an impossible score is refused, the copy of the data goes on');
  ok(good(Object.fromEntries(Object.entries(boardCard('x'.repeat(40), 9999, monday(), 1e9)).map(([k, v]) => [k, typeof v === 'string' ? { stringValue: v } : { integerValue: String(v) }]))), 'cards always fit the rules');
  ok(await fails(() => phone(D()).cloud.board(monday())) === 'SIGN_IN', 'needs an account');
  open = false; ok(await fails(() => cy.cloud.board(monday())) === 'PERMISSION_DENIED', 'rules not in place yet'); cy.card = boardCard('Cy', 4, monday(), 50); cy.data.sessions.push(s('s2')); await cy.cloud.sync(); ok(cy.cloud.status.state === 'ok', 'and the copy still works'); await ana.cloud.remove(PW); ok(!ana.cloud.on, 'an account can still be deleted'); open = true;
  await bo.cloud.remove(PW); ok(![...docs.keys()].some((k) => k.includes('/board/') && k.endsWith(bo.uid || 'u-none')) && at(await cy.cloud.board(monday())) === 'Cy* 0', 'deleting the account removes the line', at(await cy.cloud.board(monday()))); await cy.cloud.sync(); ok(at(await cy.cloud.board(monday())) === 'Cy* 50', 'published once the rules are there'); }
// ---- nicknames
ok(nameKey('Iron_Max 9') === 'iron_max 9' && nickname(' Max  2 ') === 'Max 2' && nickname('MAX__') === 'MAX__' && nickname('..Max') === 'Max' && nickname('Zoé') === 'Zoe' && nickname('Мах') === '', 'clean nicknames', [nameKey('Iron_Max 9'), nickname('..Max')]);
{ const names = () => [...docs.keys()].filter((k) => k.includes('/names/')).map((k) => k.split('/').at(-1)).sort().join(), make = async (mail) => { const p = phone(D([s('s1')])); p.name = null; p.app.card = (n = p.name) => (n ? boardCard(n, 4, monday(), 100) : null); await p.cloud.create(mail + '@test.test', PW); p.take = async (n) => { const e = await fails(() => p.cloud.rename(n)); if (!e) p.name = n; return e; }; return p; };
  const start = names(), was = (l) => [...start.split(',').filter(Boolean), ...l].sort().join(), x = await make('x'), y = await make('y');
  ok(await x.take('Iron Max') === '' && names() === was(['iron max']), 'a nickname is taken', names());
  ok(await y.cloud.free('IRON MAX') === false && await x.cloud.free('Iron Max') && await y.cloud.free('Lea'), 'is it free?'); ok(await y.take('iron MAX') === 'TAKEN' && !y.name, 'the same name with other capitals is refused');
  ok(await x.take('IRON Max') === '' && names() === was(['iron max']), 'changing only the capitals'); ok(await x.take('Rocky') === '' && names() === was(['rocky']), 'the old nickname is freed', names()); ok(await y.take('Iron Max') === '' && names() === was(['iron max', 'rocky']), 'and somebody else can take it', names());
  const z = await make('z'); before = async () => { ok(await z.take('Lea') === '', 'z was first'); }; ok(await x.take('Lea') === 'TAKEN' && x.name === 'Rocky' && names() === was(['iron max', 'lea', 'rocky']), 'two people at the same moment: one gets it, the other keeps the old one', names());
  calls = []; await x.cloud.sync(); ok(!calls.some((c) => c.includes('commit')), 'then nothing to send', calls);
  const x2 = phone({ ...D(), onboarded: false }); x2.app.card = () => boardCard('Rocky', 6, monday(), 700); await x2.cloud.signIn('x@test.test', PW); ok(!x2.cloud.status.taken && (await y.cloud.board(monday())).rows.some((r) => r.n === 'Rocky' && r.s === 700), 'the same person on a second phone', x2.cloud.status);
  const id = (p) => p.saved.uid, send = (p, writes) => web(`https://firestore.googleapis.com/v1/${root.slice(0, -1)}:commit`, { body: JSON.stringify({ writes }), headers: { Authorization: 'Bearer id:' + id(p) } }).then((r) => r.ok), nm = (p, n) => ({ update: { name: root + 'names/' + n, fields: { u: { stringValue: id(p) } } } }), cd = (p, n) => { const c = boardCard(n, 1, monday(), 1); return { update: { name: root + 'board/' + id(p), fields: { n: { stringValue: c.n }, l: { integerValue: '' + c.l }, d: { integerValue: '' + c.d }, r: { integerValue: '' + c.r } } } }; };
  ok(!await send(y, [nm(y, 'second')]) && !await send(y, [nm(y, 'second'), cd(y, 'Second')]) && !await send(y, [cd(y, 'Rocky')]) && !await send(y, [{ delete: root + 'names/rocky' }]) && !await send(y, [{ delete: root + 'names/iron max' }]) && !await send(y, [{ delete: root + 'board/' + id(y) }]), 'a cheater cannot keep two names, use the name of another or free it');
  { const v = await make('v'), w = await make('w'); ok(await v.take('ROCKY__') === '' && await w.take('Ro.ck-y') === '' && names() === was(['iron max', 'lea', 'ro.ck-y', 'rocky', 'rocky__']), 'ROCKY__, Ro.ck-y and Rocky are three people', names()); ok(await w.take('rocky__') === 'TAKEN' && await w.take('RO.CK-Y') === '', 'but capitals still do not count'); await v.cloud.remove(PW); await w.cloud.remove(PW); }
  ok(!await send(y, [{ delete: root + 'names/iron max' }, nm(y, 'rocky '), { ...cd(y, 'Rocky'), update: { name: root + 'board/' + id(y), fields: { ...cd(y, 'Rocky').update.fields, n: { stringValue: 'Rocky ' } } } }]), 'a hidden space at the end is refused');
  y.name = null; await y.cloud.sync(); ok(names() === was(['lea', 'rocky']), 'leaving frees the nickname', names()); await z.cloud.remove(PW); ok(names() === was(['rocky']), 'deleting the account too', names());
  docs.set(root + 'board/' + id(y), { fields: cd(y, 'Rocky').update.fields }); y.name = 'Rocky'; await y.cloud.sync(); ok(y.cloud.status.taken === 'Rocky' && y.cloud.status.state === 'ok', 'joined before nicknames were unique: asked for another one', y.cloud.status); ok(await y.take('Rocky 2') === '' && !y.cloud.status.taken && names() === was(['rocky', 'rocky 2']), 'and goes on', names()); }
print(`${pass} passed, ${bad} failed`);
