// The account, against a small copy of Firebase made here: no internet, no real account.
import { createAccount, merge, print as small, cut, same, FIREBASE } from '../js/account.js';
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
const mails = [], users = new Map(), docs = new Map(); let clockN = 0, online = true, calls = [], before = null, revoked = new Set();
const bodyOf = (b) => ({ ok: true, status: 200, json: async () => clone(b) }), err = (status, message, word) => ({ ok: false, status, json: async () => ({ error: { code: status, message, status: word } }) });
async function web(url, o) {
  calls.push(url.replace(/\?.*/, '').replace(/.*\/(accounts|v1)/, '$1')); if (!online) throw new Error('net');
  const key = url.includes('key=' + FIREBASE.key), b = o.body && o.body[0] === '{' ? JSON.parse(o.body) : o.body, login = (u) => bodyOf({ localId: u.uid, email: u.email, idToken: 'id:' + u.uid, refreshToken: 'r:' + u.uid, expiresIn: '3600' });
  if (url.includes('accounts:signUp')) { if (users.has(b.email)) return err(400, 'EMAIL_EXISTS'); const u = { uid: 'u' + (users.size + 1), email: b.email, pw: b.password }; users.set(b.email, u); return key ? login(u) : err(400, 'KEY'); }
  if (url.includes('accounts:signIn')) { const u = users.get(b.email); if (!u || u.pw !== b.password) return err(400, 'INVALID_LOGIN_CREDENTIALS'); revoked.delete(u.uid); return login(u); }
  if (url.includes('accounts:sendOob')) { mails.push(b.requestType + ' ' + (b.email || b.idToken)); return bodyOf({ email: b.email }); }
  if (url.includes('accounts:lookup')) return bodyOf({ users: [...users.values()].filter((u) => 'id:' + u.uid === b.idToken).map((u) => ({ email: u.email, emailVerified: !!u.verified })) });
  if (url.includes('accounts:delete')) { for (const [k, u] of users) if ('id:' + u.uid === b.idToken) users.delete(k); return bodyOf({}); }
  if (url.includes('securetoken')) { const uid = decodeURIComponent(b).split('r:')[1]; if (revoked.has(uid)) return err(400, 'TOKEN_EXPIRED', 'INVALID_ARGUMENT'); return bodyOf({ id_token: 'id:' + uid, refresh_token: 'r:' + uid, user_id: uid, expires_in: '3600' }); }
  const uid = (o.headers.Authorization || '').split('id:')[1], mine = (n) => uid && n.startsWith(`projects/${FIREBASE.project}/databases/(default)/documents/users/${uid}`) && (n.split('users/' + uid)[1] || '/')[0] === '/';
  if (url.endsWith(':batchGet')) { if (!b.documents.every(mine)) return err(403, 'no', 'PERMISSION_DENIED'); return bodyOf(b.documents.map((n) => (docs.has(n) ? { found: { name: n, ...docs.get(n) } } : { missing: n }))); }
  if (url.endsWith(':commit')) {
    if (before) { const f = before; before = null; await f(); }
    for (const w of b.writes) { const n = w.update?.name || w.delete, c = w.currentDocument, d = docs.get(n); if (!mine(n)) return err(403, 'no', 'PERMISSION_DENIED'); if (c?.exists === false && d) return err(409, 'Document already exists: x', 'ALREADY_EXISTS'); if (c?.updateTime && d?.updateTime !== c.updateTime) return err(400, 'the stored version does not match', 'FAILED_PRECONDITION'); if (w.update?.fields.text?.stringValue.length > 1048000) return err(400, 'too big', 'INVALID_ARGUMENT'); }
    clockN++; for (const w of b.writes) if (w.delete) docs.delete(w.delete); else docs.set(w.update.name, { fields: w.update.fields, updateTime: 't' + clockN });
    return bodyOf({});
  }
  const n = url.split('/v1/')[1]; if (!mine(n)) return err(403, 'no', 'PERMISSION_DENIED'); return docs.has(n) ? bodyOf({ name: n, ...docs.get(n) }) : err(404, `Document "${n}" not found.`, 'NOT_FOUND');
}
function phone(data, answer = 'both') {
  const p = { data, saved: null, typing: false, test: false, asked: 0, v: 5 };
  p.app = { paused: () => p.test, read: () => (p.data.onboarded ? p.data : null), check: (d) => { if (d.v > p.v) throw Object.assign(new Error('x'), { code: 'NEWER' }); return d; }, apply: (n) => { if (p.typing) return false; p.data = clone(n); return true; }, ask: async () => { p.asked++; return answer; } };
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
// another person
const O = phone(D([s('s70')])); await O.cloud.create('other@test.test', PW); ok(ids(O.data) === 's70' && [...docs.keys()].filter((k) => k.includes('users/u2')).length === 2, 'two people, two copies');
// a big history: several pieces, then fewer
const big = Array.from({ length: 1500 }, (_, i) => ({ id: 'b' + i, end: 1000 + i, items: [{ ex: 'x'.repeat(1400) }] })); O.data.sessions.push(...big); await O.cloud.sync(); const n2 = [...docs.keys()].filter((k) => k.includes('users/u2/parts')).length; ok(n2 === 3 && O.cloud.status.state === 'ok', 'cut in pieces', [n2, O.cloud.status]);
const O2 = phone({ ...D(), onboarded: false }); await O2.cloud.signIn('other@test.test', PW); ok(O2.data.sessions.length === 1501, 'and put back together', O2.data.sessions.length);
O2.data.sessions.length = 1; await O2.cloud.sync(); ok([...docs.keys()].filter((k) => k.includes('users/u2/parts')).length === 1, 'old pieces removed');
// leaving
await O2.cloud.leave(); calls = []; O2.cloud.touch(); await O2.cloud.sync(); await fire(5000); ok(!calls.length && O2.data.sessions.length === 1 && O2.saved === null, 'signed out: data stays, nothing sent');
ok(await fails(() => O.cloud.remove('wrong-password')) === 'INVALID_LOGIN_CREDENTIALS' && O.cloud.on, 'deleting needs the password'); await O.cloud.sync(); await O.cloud.remove(PW); ok(!O.cloud.on && !users.has('other@test.test') && ![...docs.keys()].some((k) => k.includes('users/u2')) && O.data.sessions.length === 1, 'account and copy deleted, data stays');
ok([...docs.keys()].some((k) => k.includes('users/u1')), 'the other account is untouched'); ok(await fails(() => A.cloud.forgot('')) === 'MISSING_EMAIL' && await fails(() => A.cloud.forgot(EM)) === '' && mails.at(-1) === 'PASSWORD_RESET ' + EM, 'password reset');
print(`${pass} passed, ${bad} failed`);
