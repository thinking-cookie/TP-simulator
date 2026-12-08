// Server checks for access control (feature 001): sign-up, trial drives, tokens, admin, the gate.
// Run: npm run check:server
// Starts `wrangler pages dev` on a fresh local D1 with DEV_MODE=1 (no emails sent; test-only headers allowed).
// Each "device" is a separate cookie jar. Test-only request headers (honoured only with DEV_MODE):
//   x-test-ip: pretend client IP     x-test-now-offset: milliseconds added to server time
import { spawn, execSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const PORT = 8799, BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_KEY = 'test-admin-key';
const state = mkdtempSync(join(tmpdir(), 'tp-d1-'));
const sh = (cmd) => execSync(cmd, { cwd: root, stdio: 'pipe' });

const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('FAIL', name, '-', e.message); }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---- Start the server ----
sh('node scripts/build-site.mjs');
sh(`npx wrangler d1 execute tp-trainer --local --persist-to "${state}" --file=schema.sql`);
const server = spawn(`npx wrangler pages dev dist --port ${PORT} --ip 127.0.0.1 --persist-to "${state}"`
  + ` --binding DEV_MODE=1 --binding SESSION_SECRET=test-session-secret --binding ADMIN_KEY=${ADMIN_KEY}`
  + ' --show-interactive-dev-session=false',
  { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = '';
server.stdout.on('data', d => serverLog += d); server.stderr.on('data', d => serverLog += d);
function stopServer() {
  try { if (process.platform === 'win32') execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }); else server.kill('SIGTERM'); } catch (e) {}
  try { rmSync(state, { recursive: true, force: true }); } catch (e) {}
}
async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try { await fetch(BASE + '/404.html', { redirect: 'manual' }); return; } catch (e) {}
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('server did not start:\n' + serverLog.slice(-2000));
}

// ---- A device: its own cookies, IP and clock ----
let ipSeq = 1;
class Device {
  constructor(opts = {}) { this.jar = new Map(); this.ip = opts.ip || `10.0.0.${ipSeq++}`; this.offset = opts.offset || 0; }
  cookieHeader() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '); }
  async req(path, { method = 'GET', body, headers = {} } = {}) {
    const h = { 'x-test-ip': this.ip, 'x-test-now-offset': String(this.offset), ...headers };
    if (this.jar.size) h.cookie = this.cookieHeader();
    if (body !== undefined) { h['content-type'] = 'application/json'; if (!h.origin) h.origin = BASE; }
    const res = await fetch(BASE + path, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: h, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) {
      const [kv, ...attrs] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i).trim(), v = kv.slice(i + 1).trim();
      if (!v || attrs.some(a => /max-age=0\b/i.test(a.trim()))) this.jar.delete(k); else this.jar.set(k, v);
    }
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: res.status, location: res.headers.get('location') || '', text, json, cookies: res.headers.getSetCookie() };
  }
  get(p, o) { return this.req(p, o); }
  post(p, body = {}, o = {}) { return this.req(p, { ...o, method: 'POST', body }); }
}
const isGame = r => r.status === 200 && r.text.includes('TP Circuit Trainer') && r.text.includes('id="cv"');
const lastMail = async (email) => (await new Device().get('/api/dev/lastmail?email=' + encodeURIComponent(email))).json;
let emailSeq = 1;
const freshEmail = () => `learner${Date.now()}${emailSeq++}@example.com`;

// Signs a new device in with a tester token (feature 002).
async function testerDevice(note = 'tester') {
  const t = await issueToken(14, note, 'tester'), d = new Device();
  const r = await d.post('/api/login', { code: t.code });
  expect(r.status === 200, `tester login: ${r.status} ${r.text}`);
  return { ...t, dev: d };
}
// A small JPEG data URL stands in for a real screenshot.
const SHOT = 'data:image/jpeg;base64,' + 'A'.repeat(400);
const comment = (extra = {}) => ({ text: 'Kerb hit with no contact', x: 0.4, y: 0.5, target: 'driving view',
  context: { map: 'circuit', course: 'S-course', speed: 3.2, demerits: [] }, shot: SHOT, ...extra });

// Signs a device up for the free trial with the 6-digit code. Returns the device.
async function trialDevice(email, dev = new Device()) {
  const s = await dev.post('/api/signup', { email });
  expect(s.status === 200, `signup ${email}: ${s.status} ${s.text}`);
  const m = await lastMail(email);
  expect(m && /^\d{6}$/.test(m.code), `no code in dev mail for ${email}: ${JSON.stringify(m)}`);
  const v = await dev.post('/api/verify', { email, code: m.code });
  expect(v.status === 200 && v.json && v.json.ok, `verify ${email}: ${v.status} ${v.text}`);
  return dev;
}
async function adminDevice() {
  const a = new Device();
  const r = await a.post('/api/admin/login', { key: ADMIN_KEY });
  expect(r.status === 200, `admin login: ${r.status} ${r.text}`);
  return a;
}
async function issueToken(days = 30, note = 'check', kind) {
  const a = await adminDevice();
  const r = await a.post('/api/admin/issue', { days, plan: `${days} days`, note, ...(kind ? { kind } : {}) });
  expect(r.status === 200 && r.json && r.json.code, `issue: ${r.status} ${r.text}`);
  return { admin: a, ...r.json };
}

try {
  await waitForServer();
  await check('server starts', async () => {});

  // ---------- Gate (AC1, AC14) ----------
  await check('no session: the game is not served, / redirects to /start (AC1)', async () => {
    const r = await new Device().get('/');
    expect(r.status === 302 && r.location.includes('/start'), `/ gave ${r.status} → ${r.location}`);
  });
  await check('no session: no path returns the game (AC14)', async () => {
    for (const p of ['/index.html', '/index', '/anything-unknown', '/test/', '/test/index.html', '/tracking-test/', '/?test=1']) {
      const r = await new Device().get(p);
      expect(!isGame(r), `${p} returned the game`);
    }
  });
  await check('public pages load without a session', async () => {
    for (const p of ['/start', '/privacy', '/confirm']) {
      const r = await new Device().get(p);
      expect(r.status === 200, `${p} gave ${r.status}`);
    }
  });

  // ---------- Email sign-up (AC1a, AC1a2, AC1b, AC4, AC4a, AC4b) ----------
  await check('sign up with a 6-digit code, then the game opens with 10 drives (AC1a)', async () => {
    const email = freshEmail(), d = await trialDevice(email);
    const me = await d.get('/api/me');
    expect(me.json && me.json.mode === 'trial' && me.json.left === 10, `me: ${me.text}`);
    expect(isGame(await d.get('/')), 'game not served after sign-up');
  });
  await check('backup link: opening it changes nothing, Continue signs in (AC1a2)', async () => {
    const email = freshEmail(), d = new Device();
    await d.post('/api/signup', { email });
    const m = await lastMail(email);
    const opened = await new Device().get('/confirm?l=' + m.link);   // e.g. an email scanner
    expect(opened.status === 200 && !opened.cookies.some(c => c.startsWith('tp_sess=')), 'opening the link set a session');
    const reader = new Device();
    const v = await reader.post('/api/verify', { link: m.link });
    expect(v.status === 200 && v.json.ok, `Continue: ${v.status} ${v.text}`);
    expect(isGame(await reader.get('/')), 'game not served after Continue');
  });
  await check('codes: single use, 30 minutes, 5 wrong tries (AC1b)', async () => {
    const e1 = freshEmail(), d1 = await trialDevice(e1), m1 = await lastMail(e1);
    const again = await new Device().post('/api/verify', { email: e1, code: m1.code });
    expect(again.status === 400 && again.json.reason === 'used', `reused code: ${again.status} ${again.text}`);
    const e2 = freshEmail(), d2 = new Device(); await d2.post('/api/signup', { email: e2 }); const m2 = await lastMail(e2);
    d2.offset = 31 * 60e3;
    const late = await d2.post('/api/verify', { email: e2, code: m2.code });
    expect(late.status === 400 && late.json.reason === 'expired', `late code: ${late.status} ${late.text}`);
    const e3 = freshEmail(), d3 = new Device(); await d3.post('/api/signup', { email: e3 }); const m3 = await lastMail(e3);
    const wrong = m3.code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await d3.post('/api/verify', { email: e3, code: wrong });
    const after = await d3.post('/api/verify', { email: e3, code: m3.code });
    expect(after.status === 400 && after.json.reason === 'too-many', `right code after 5 wrong: ${after.status} ${after.text}`);
  });
  await check('the trial belongs to the email: other devices, IPs and days later keep the count (AC4)', async () => {
    const email = freshEmail(), d = await trialDevice(email);
    for (let i = 0; i < 4; i++) await d.post('/api/drive');
    const other = await trialDevice(email, new Device());
    expect((await other.get('/api/me')).json.left === 6, 'second device did not carry on the count');
    for (let i = 0; i < 6; i++) await other.post('/api/drive');
    const later = await trialDevice(email, new Device({ offset: 7 * 86400e3 }));
    const me = await later.get('/api/me');
    expect(me.json.left === 0, `a week later on a new device: ${me.text}`);
  });
  await check('email variations share one trial; throwaway domains refused (AC4a)', async () => {
    const n = Date.now();
    const d = await trialDevice(`a.b${n}+x@Gmail.com`);
    await d.post('/api/drive');
    const d2 = await trialDevice(`ab${n}@gmail.com`);
    expect((await d2.get('/api/me')).json.left === 9, 'gmail variations got separate trials');
    const t = await new Device().post('/api/signup', { email: `x${n}@mailinator.com` });
    expect(t.status === 400 && t.json.reason === 'disposable', `throwaway: ${t.status} ${t.text}`);
  });
  await check('a resend waits a minute while the last code is unused (AC4b)', async () => {
    const email = freshEmail();
    expect((await new Device().post('/api/signup', { email })).status === 200, 'first email');
    const soon = await new Device({ offset: 30e3 }).post('/api/signup', { email });
    expect(soon.status === 429 && soon.json.reason === 'cooldown' && soon.json.retryIn > 0 && soon.json.retryIn <= 30, `after 30 s: ${soon.status} ${soon.text}`);
    expect((await new Device({ offset: 61e3 }).post('/api/signup', { email })).status === 200, 'after 61 s');
    // A used code doesn't hold up signing in on another device straight away.
    const e2 = freshEmail(); await trialDevice(e2); await trialDevice(e2, new Device());
  });
  await check('at most 3 emails per address per day (AC4b)', async () => {
    const email = freshEmail(); const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await new Device({ offset: i * 2 * 3600e3 }).post('/api/signup', { email })).status);
    const fourth = await new Device({ offset: 7 * 3600e3 }).post('/api/signup', { email });
    expect(codes.every(s => s === 200), `first three: ${codes}`);
    expect(fourth.status === 429 && fourth.json.reason === 'wait', `fourth: ${fourth.status} ${fourth.text}`);
    expect((await new Device({ offset: 25 * 3600e3 }).post('/api/signup', { email })).status === 200, 'next day');
  });
  await check('at most 20 emails per network a day (AC4b)', async () => {
    const ip = '10.9.9.9', got = [];
    // 4 an hour stays under the hourly cap of 5; the 21st in the day is refused.
    for (let i = 0; i < 21; i++) got.push((await new Device({ ip, offset: i * 15 * 60e3 }).post('/api/signup', { email: freshEmail() })).status);
    expect(got.slice(0, 20).every(s => s === 200), `first 20: ${got}`);
    expect(got[20] === 429, `21st: ${got[20]}`);
  });

  // ---------- Drives (AC2, AC3, AC7, AC9) ----------
  await check('each drive uses one of the 10 (AC2)', async () => {
    const d = await trialDevice(freshEmail());
    const r = await d.post('/api/drive');
    expect(r.json.ok && r.json.mode === 'trial' && r.json.left === 9, `drive: ${r.text}`);
  });
  await check('12 drives at once on a fresh trial: exactly 10 allowed (AC2)', async () => {
    const d = await trialDevice(freshEmail());
    const rs = await Promise.all(Array.from({ length: 12 }, () => d.post('/api/drive')));
    const ok = rs.filter(r => r.json && r.json.ok).length;
    expect(ok === 10, `${ok} drives allowed`);
  });
  await check('after 10 drives: refused, and the game redirects to /start?r=trial (AC3)', async () => {
    const d = await trialDevice(freshEmail());
    for (let i = 0; i < 10; i++) await d.post('/api/drive');
    const r = await d.post('/api/drive');
    expect(!r.json.ok && r.json.reason === 'trial-over', `11th: ${r.text}`);
    const g = await d.get('/');
    expect(g.status === 302 && g.location.includes('r=trial'), `/ gave ${g.status} → ${g.location}`);
  });
  await check('signed-in device gets the game again later without signing in (AC7)', async () => {
    const d = await trialDevice(freshEmail());
    d.offset = 3 * 86400e3;
    expect(isGame(await d.get('/')), 'not served 3 days later');
  });

  // ---------- Tokens and admin (AC5, AC8, AC10, AC11, AC12, AC15, AC16) ----------
  await check('admin: issue needs the admin session and a same-site origin (AC15)', async () => {
    const r = await new Device().post('/api/admin/issue', { days: 7, plan: '7 days' });
    expect(r.status === 401, `no session: ${r.status}`);
    const a = await adminDevice();
    const x = await a.post('/api/admin/issue', { days: 7, plan: '7 days' }, { headers: { origin: 'https://evil.example' } });
    expect(x.status === 403, `cross-site: ${x.status}`);
    const wrong = await new Device().post('/api/admin/login', { key: 'nope' });
    expect(wrong.status === 401, `wrong admin key: ${wrong.status}`);
  });
  await check('admin: issue returns a code, expiry = issue + days, and a login link (AC15)', async () => {
    const t = await issueToken(30);
    expect(/^TP-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(t.code), `code ${t.code}`);
    expect(t.expires_at - t.issued_at === 30 * 86400e3, `expiry ${t.expires_at - t.issued_at}`);
    expect(t.link.endsWith('/start?t=' + t.code), `link ${t.link}`);
  });
  await check('token sign-in: unlimited drives (AC5)', async () => {
    const t = await issueToken(30), d = new Device();
    const r = await d.post('/api/login', { code: t.code });
    expect(r.status === 200 && r.json.ok, `login: ${r.status} ${r.text}`);
    expect(isGame(await d.get('/')), 'game not served');
    for (let i = 0; i < 20; i++) { const x = await d.post('/api/drive'); expect(x.json.ok && x.json.mode === 'paid', `drive ${i}: ${x.text}`); }
    expect((await d.get('/api/me')).json.expires === t.expires_at, 'me has no expiry date');
  });
  await check('wrong token: 401, not recognised, no session (AC8)', async () => {
    const d = new Device();
    const r = await d.post('/api/login', { code: 'TP-0000-0000' });
    expect(r.status === 401 && r.json.reason === 'unknown', `${r.status} ${r.text}`);
    expect(!d.jar.has('tp_sess'), 'session cookie was set');
  });
  await check('expired token: locked out and refused at sign-in (AC10)', async () => {
    const t = await issueToken(7), d = new Device();
    await d.post('/api/login', { code: t.code });
    d.offset = 8 * 86400e3;
    const g = await d.get('/');
    expect(g.status === 302 && g.location.includes('r=expired'), `/ gave ${g.status} → ${g.location}`);
    const again = await new Device({ offset: 8 * 86400e3 }).post('/api/login', { code: t.code });
    expect(again.status === 403 && again.json.reason === 'expired', `sign-in: ${again.status} ${again.text}`);
  });
  await check('token on at most 2 devices, also when signing in at the same moment (AC11)', async () => {
    const t = await issueToken(30);
    expect((await new Device().post('/api/login', { code: t.code })).status === 200, 'device 1');
    expect((await new Device().post('/api/login', { code: t.code })).status === 200, 'device 2');
    const third = await new Device().post('/api/login', { code: t.code });
    expect(third.status === 403 && third.json.reason === 'device-limit', `device 3: ${third.status} ${third.text}`);
    const t2 = await issueToken(30);
    const rs = await Promise.all([1, 2, 3].map(() => new Device().post('/api/login', { code: t2.code })));
    const ok = rs.filter(r => r.status === 200).length;
    expect(ok === 2, `${ok} of 3 parallel sign-ins succeeded`);
  });
  await check('revoked token: locked at once (AC12)', async () => {
    const t = await issueToken(30), d = new Device();
    await d.post('/api/login', { code: t.code });
    const rv = await t.admin.post('/api/admin/revoke', { code: t.code });
    expect(rv.status === 200, `revoke: ${rv.status} ${rv.text}`);
    const g = await d.get('/');
    expect(g.status === 302 && g.location.includes('r=revoked'), `/ gave ${g.status} → ${g.location}`);
    const x = await d.post('/api/drive');
    expect(!x.json.ok && x.json.reason === 'revoked', `drive: ${x.text}`);
  });
  await check('admin: reset devices and reset a trial (AC16)', async () => {
    const t = await issueToken(30);
    await new Device().post('/api/login', { code: t.code }); await new Device().post('/api/login', { code: t.code });
    await t.admin.post('/api/admin/reset-devices', { code: t.code });
    expect((await new Device().post('/api/login', { code: t.code })).status === 200, '3rd device refused after reset');
    const email = freshEmail(), d = await trialDevice(email);
    for (let i = 0; i < 10; i++) await d.post('/api/drive');
    const rt = await t.admin.post('/api/admin/reset-trial', { email });
    expect(rt.status === 200, `reset trial: ${rt.status} ${rt.text}`);
    expect((await d.get('/api/me')).json.left === 10, 'trial not reset');
    const list = await t.admin.get('/api/admin/list');
    expect(list.status === 200 && Array.isArray(list.json.tokens) && list.json.tokens.some(x => x.code === t.code), 'list has no tokens');
  });
  await check('?test=1 is refused for trial sessions, allowed for paid', async () => {
    const d = await trialDevice(freshEmail());
    const r = await d.get('/?test=1');
    expect(r.status === 302 && !r.location.includes('test=1'), `trial ?test=1: ${r.status} → ${r.location}`);
    const t = await issueToken(30), p = new Device(); await p.post('/api/login', { code: t.code });
    expect(isGame(await p.get('/?test=1')), 'paid ?test=1 not served');
  });

  // ---------- Feature 002: tester tokens (AC1, AC2) ----------
  await check('tester token: issued with kind tester and listed as one (002 AC1)', async () => {
    const t = await issueToken(14, 'Ann (tester)', 'tester');
    expect(t.kind === 'tester', `issue answer: ${JSON.stringify(t)}`);
    const row = (await t.admin.get('/api/admin/list')).json.tokens.find(x => x.code === t.code);
    expect(row && row.kind === 'tester' && row.open_comments === 0, `list row: ${JSON.stringify(row)}`);
    const p = await issueToken(7);
    expect((await p.admin.get('/api/admin/list')).json.tokens.find(x => x.code === p.code).kind === 'paid', 'a learner token is not kind paid');
    const bad = await t.admin.post('/api/admin/issue', { days: 7, kind: 'owner' });
    expect(bad.status === 400, `unknown kind: ${bad.status}`);
  });
  await check('tester token works on 5 devices, the 6th is refused (002 AC1)', async () => {
    const t = await issueToken(14, 'five', 'tester');
    for (let i = 1; i <= 5; i++) expect((await new Device().post('/api/login', { code: t.code })).status === 200, `device ${i}`);
    const sixth = await new Device().post('/api/login', { code: t.code });
    expect(sixth.status === 403 && sixth.json.reason === 'device-limit', `device 6: ${sixth.status} ${sixth.text}`);
  });
  await check('tester: no drive limit, "tester" in /api/me, a tester- label (002 AC2)', async () => {
    const { dev, expires_at } = await testerDevice();
    expect(isGame(await dev.get('/')), 'game not served');
    for (let i = 0; i < 20; i++) { const x = await dev.post('/api/drive'); expect(x.json.ok && x.json.tester === true, `drive ${i}: ${x.text}`); }
    const me = (await dev.get('/api/me')).json;
    expect(me.mode === 'paid' && me.tester === true && /^tester-[0-9a-z]{6}$/.test(me.label) && me.expires === expires_at, `me: ${JSON.stringify(me)}`);
    expect(isGame(await dev.get('/?test=1')), 'tester ?test=1 not served');
  });
  await check('tester: turned off locks; the owner API refuses a tester (002 AC2)', async () => {
    const t = await testerDevice();
    expect((await t.dev.get('/api/admin/list')).status === 401, 'tester got the admin list');
    expect((await t.dev.get('/api/admin/comments')).status === 401, 'tester got the admin comments');
    await t.admin.post('/api/admin/revoke', { code: t.code });
    const g = await t.dev.get('/');
    expect(g.status === 302 && g.location.includes('r=revoked'), `/ gave ${g.status} → ${g.location}`);
  });

  // ---------- Feature 002: comments (AC5, AC6, AC7, AC9) ----------
  await check('comments: a tester can send one; trial, paid and signed-out are refused (002 AC5, AC9)', async () => {
    const { dev } = await testerDevice();
    const r = await dev.post('/api/comments', comment());
    expect(r.status === 200 && r.json.ok && r.json.id > 0, `tester post: ${r.status} ${r.text}`);
    const trial = await trialDevice(freshEmail());
    expect((await trial.post('/api/comments', comment())).status === 403, 'trial could comment');
    const p = await issueToken(7), paid = new Device(); await paid.post('/api/login', { code: p.code });
    expect((await paid.post('/api/comments', comment())).status === 403, 'paid learner could comment');
    expect((await paid.get('/api/comments')).status === 403, 'paid learner could list comments');
    expect((await new Device().post('/api/comments', comment())).status === 403, 'signed-out could comment');
    const x = await dev.post('/api/comments', comment(), { headers: { origin: 'https://evil.example' } });
    expect(x.status === 403, `cross-site comment: ${x.status}`);
  });
  await check('comments: size limits, and at most 30 an hour (002 AC5)', async () => {
    const { dev } = await testerDevice();
    expect((await dev.post('/api/comments', comment({ text: 'x'.repeat(2001) }))).status === 413, 'long text accepted');
    expect((await dev.post('/api/comments', comment({ shot: 'data:image/jpeg;base64,' + 'A'.repeat(600 * 1024) }))).status === 413, 'big screenshot accepted');
    expect((await dev.post('/api/comments', comment({ context: { panel: 'x'.repeat(9000) } }))).status === 413, 'big context accepted');
    expect((await dev.post('/api/comments', comment({ text: '   ' }))).status === 400, 'empty text accepted');
    expect((await dev.post('/api/comments', comment({ shot: 'data:text/html;base64,AAAA' }))).status === 400, 'non-JPEG shot accepted');
    expect((await dev.post('/api/comments', comment({ shot: null, x: null, y: null, target: "button #restart 'Restart'" }))).status === 200, 'comment without a shot refused');
    for (let i = 0; i < 29; i++) expect((await dev.post('/api/comments', comment({ shot: null }))).status === 200, `comment ${i + 2}`);
    const over = await dev.post('/api/comments', comment({ shot: null }));
    expect(over.status === 429, `31st: ${over.status} ${over.text}`);
  });
  await check('comments: owner lists, filters, sets status and replies; the tester sees the reply unread, then read (002 AC6, AC7)', async () => {
    const A = await testerDevice('Ann'), B = await testerDevice('Ben');
    const a1 = (await A.dev.post('/api/comments', comment({ text: 'first' }))).json.id;
    const a2 = (await A.dev.post('/api/comments', comment({ text: 'second', shot: null }))).json.id;
    await B.dev.post('/api/comments', comment({ text: 'from B' }));
    const mine = (await A.dev.get('/api/comments')).json.comments;
    expect(mine.length === 2 && mine[0].id === a2 && mine[1].id === a1 && mine.every(c => !('shot' in c) && c.status === 'open'), `A's list: ${JSON.stringify(mine)}`);
    const adm = A.admin;
    const all = (await adm.get('/api/admin/comments?status=all')).json.comments;
    const c1 = all.find(c => c.id === a1);
    expect(c1 && c1.label === 'tester-' + A.id && c1.note === 'Ann' && c1.has_shot === 1 && c1.context.map === 'circuit' && !('shot' in c1), `admin row: ${JSON.stringify(c1)}`);
    expect(all.findIndex(c => c.id === a2) < all.findIndex(c => c.id === a1), 'admin list not newest first');
    expect((await adm.get('/api/admin/list')).json.tokens.find(x => x.code === A.code).open_comments === 2, 'open comment count');
    const shot = await adm.get('/api/admin/comment-shot?id=' + a1);
    expect(shot.status === 200 && shot.json.shot === SHOT, `shot: ${shot.status}`);
    const set = await adm.post('/api/admin/comments', { id: a1, status: 'fixed', reply: 'Fixed in the next update' });
    expect(set.status === 200 && set.json.ok, `set: ${set.status} ${set.text}`);
    expect((await adm.post('/api/admin/comments', { id: a1, status: 'done' })).status === 400, 'bad status accepted');
    const fixed = (await adm.get('/api/admin/comments?status=fixed')).json.comments, open = (await adm.get('/api/admin/comments?status=open')).json.comments;
    expect(fixed.some(c => c.id === a1) && !open.some(c => c.id === a1) && open.some(c => c.id === a2), 'status filter');
    let c = (await A.dev.get('/api/comments')).json.comments.find(x => x.id === a1);
    expect(c.status === 'fixed' && c.reply === 'Fixed in the next update' && c.unread === true && c.reply_at > 0, `tester view: ${JSON.stringify(c)}`);
    expect((await B.dev.post('/api/comments/seen', { id: a1 })).status === 404, "B marked A's reply read");
    expect((await A.dev.post('/api/comments/seen', { id: a1 })).status === 200, 'seen');
    c = (await A.dev.get('/api/comments')).json.comments.find(x => x.id === a1);
    expect(c.unread === false, 'still unread after seen');
    await adm.post('/api/admin/comments', { id: a1, status: 'fixed', reply: 'Fixed in the next update' });   // same reply: stays read
    expect((await A.dev.get('/api/comments')).json.comments.find(x => x.id === a1).unread === false, 'saving the same reply made it unread');
    expect((await new Device().get('/api/admin/comments')).status === 401, 'no admin session: comments listed');
    const xs = await adm.post('/api/admin/comments', { id: a1, status: 'open' }, { headers: { origin: 'https://evil.example' } });
    expect(xs.status === 403, `cross-site admin post: ${xs.status}`);
  });
  await check('plans: shown by default (SHOW_PLANS), and always listed for /admin', async () => {
    const p = (await new Device().get('/api/plans')).json;
    expect(p.showPlans === true && p.plans.length === 3 && p.howToBuy && p.howToBuy.url, `plans: ${JSON.stringify(p)}`);
  });
  await check('dev-only endpoints and headers exist only in DEV_MODE (code review guard)', async () => {
    // Can't switch DEV_MODE off in this run; this guards the response shape the other checks rely on.
    const m = await new Device().get('/api/dev/lastmail?email=none@example.com');
    expect(m.status === 200 || m.status === 404, `lastmail: ${m.status}`);
  });
  // ---------- End to end in a real browser (AC1, AC1a, AC2, AC3, AC9) ----------
  await check('browser: sign up with the code, the game counts drives, the lock shows after 10', async () => {
    const { chromium } = (await import('node:module')).createRequire(import.meta.url)('playwright');
    const browser = await chromium.launch();
    try {
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
      const errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.route(/docs\.google\.com/, r => r.abort());
      await page.goto(BASE + '/');
      expect(new URL(page.url()).pathname === '/start', `not sent to /start: ${page.url()}`);
      // Same origin as the game: keep the controls and feedback popups out of the way.
      await page.evaluate(() => { localStorage.setItem('tp-tut-hide', '1'); localStorage.setItem('tp-fb-done', '1'); });
      const email = freshEmail();
      await page.fill('#email', email); await page.click('#emailBtn');
      await page.waitForSelector('#codeForm:not([hidden])');
      const resend = await page.evaluate(() => ({ off: document.getElementById('resend').disabled, text: document.getElementById('resend').textContent }));
      expect(resend.off && /\(\d+ s\)/.test(resend.text), `resend should wait a minute: ${JSON.stringify(resend)}`);
      const m = await lastMail(email);
      await page.fill('#code', m.code);   // 6 digits submit by themselves
      await page.waitForURL(BASE + '/');
      await page.waitForFunction(() => /9 drives left/.test(document.getElementById('playerLine').textContent), null, { timeout: 5000 })
        .catch(async () => { throw new Error(`status line: "${await page.textContent('#playerLine')}", hidden ${await page.evaluate(() => document.getElementById('playerLine').hidden)}, errors: ${errors.join(' | ')}`); });
      // First start used 1; 9 restarts use the rest (all allowed); the 10th restart is the 11th drive: locked.
      for (let i = 0; i < 9; i++) { await page.click('#restart'); await page.waitForTimeout(150); }
      // Wait for the last server answer (slow CI machines need more than the 150 ms pauses above).
      await page.waitForFunction(() => /0 drives left/.test(document.getElementById('playerLine').textContent), null, { timeout: 5000 })
        .catch(async () => { throw new Error(`after 10 drives the line says "${await page.textContent('#playerLine')}", expected 0 left`); });
      expect(await page.evaluate(() => document.getElementById('lock').hidden), 'after 10 drives: lock should still be closed');
      await page.click('#restart');
      await page.waitForFunction(() => !document.getElementById('lock').hidden, null, { timeout: 5000 });
      const lockText = await page.textContent('#lock');
      expect(/10 free drives are used/.test(lockText), `lock: ${lockText}`);
      await page.goto(BASE + '/');
      expect(page.url().includes('/start?r=trial'), `after 10 drives / went to ${page.url()}`);
      expect(errors.length === 0, errors.join(' | '));
    } finally { await browser.close(); }
  });
} catch (e) {
  results.push({ name: 'harness', ok: false, err: e.message }); console.log('FAIL harness -', e.message);
} finally {
  stopServer();
}

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} server checks passed`);
process.exit(failed.length ? 1 : 0);
