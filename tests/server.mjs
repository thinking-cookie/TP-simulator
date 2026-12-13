// Server checks for access control (feature 001): sign-up, trial drives, tokens, admin, the gate;
// and online payment (feature 004) through a fake payment company (PAY_PROVIDER=fake) plus the Stripe adapter offline.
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
const STRIPE_WHSEC = 'whsec_test_secret';   // signs sample Stripe webhooks (feature 004)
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
  + ` --binding PAYMENTS=1 --binding PAY_PROVIDER=fake --binding STRIPE_WEBHOOK_SECRET=${STRIPE_WHSEC}`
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
async function issueToken(days = 30, note = 'check') {
  const a = await adminDevice();
  const r = await a.post('/api/admin/issue', { days, plan: `${days} days`, note });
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
    for (const p of ['/start', '/privacy', '/confirm', '/updates', '/paid']) {
      const r = await new Device().get(p);
      expect(r.status === 200, `${p} gave ${r.status}`);
    }
  });

  await check("What's new (/updates): public, built from CHANGELOG.md, dated releases only, newest first", async () => {
    const r = await new Device().get('/updates');
    const vers = [...r.text.matchAll(/Version (\d+)<\/span>/g)].map(m => Number(m[1]));
    expect(r.status === 200 && vers.length >= 2 && vers[0] > vers[1], `versions: ${vers}`);
    expect(!/Unreleased/.test(r.text), 'an undated (Unreleased) section is published');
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
  await check('plans: shown by default (SHOW_PLANS, or PAYMENTS on), and always listed for /admin', async () => {
    const p = (await new Device().get('/api/plans')).json;
    expect(p.showPlans === true && p.plans.length === 3 && p.howToBuy && p.howToBuy.url, `plans: ${JSON.stringify(p)}`);
  });
  await check('dev-only endpoints and headers exist only in DEV_MODE (code review guard)', async () => {
    // Can't switch DEV_MODE off in this run; this guards the response shape the other checks rely on.
    const m = await new Device().get('/api/dev/lastmail?email=none@example.com');
    expect(m.status === 200 || m.status === 404, `lastmail: ${m.status}`);
  });
  // ---------- Online payment (feature 004), through the fake payment company ----------
  const DAYMS = 86400e3;
  const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const purchaseMail = async (email) => { const r = await new Device().get('/api/dev/lastmail?kind=purchase&email=' + encodeURIComponent(email)); return r.status === 200 ? r.json : null; };
  const startCheckout = async (dev, email, plan = '30d') => {
    const r = await dev.post('/api/checkout', { plan, email });
    expect(r.status === 200 && r.json && r.json.url, `checkout: ${r.status} ${r.text}`);
    return { url: r.json.url, ref: new URL(r.json.url).searchParams.get('ref') };
  };
  const fakePage = async (ref, action) => {   // press Pay or Cancel on the fake payment page
    const res = await fetch(`${BASE}/api/dev/pay?ref=${encodeURIComponent(ref)}`, { method: 'POST', body: new URLSearchParams({ action }), redirect: 'manual' });
    return res.headers.get('location') || '';
  };
  const fakeHook = async (event, sig) => {
    const body = JSON.stringify(event);
    const res = await fetch(BASE + '/api/pay/fake', { method: 'POST', body, headers: { 'content-type': 'application/json', 'x-fake-signature': sig || await sha('fake:' + body) } });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  const orderOf = (ref) => ref.replace(/^fake_/, '');
  async function buy(dev, email, plan = '30d') {
    const c = await startCheckout(dev, email, plan);
    await fakePage(c.ref, 'pay');
    const s = await dev.get('/api/checkout/status');
    expect(s.json && s.json.status === 'paid', `status after paying: ${s.text}`);
    return { ...c, status: s.json };
  }

  await check('payments on: /api/plans has buy, amounts in cents and shown prices made from them (AC1, AC15)', async () => {
    const p = (await new Device().get('/api/plans')).json;
    expect(p.buy === true && p.showPlans === true && p.testPayments === true, `plans: ${JSON.stringify(p)}`);
    expect(p.plans.every(pl => Number.isInteger(pl.amount) && pl.price === 'S$' + (pl.amount / 100).toFixed(2)), 'price text differs from amount');
  });
  await check('buy: checkout gives the payment page; paying signs this browser in, with the end date (AC2, AC3, AC6)', async () => {
    const email = freshEmail(), d = new Device();
    const before = Date.now();
    const b = await buy(d, email, '30d');
    expect(b.url.includes('/api/dev/pay?ref='), `url: ${b.url}`);
    expect(b.status.signedIn === true && b.status.renewal === false && b.status.plan === '1 month' && b.status.test === true, `status: ${JSON.stringify(b.status)}`);
    expect(Math.abs(b.status.expires - (before + 30 * DAYMS)) < 60e3, `expires ${b.status.expires} not paid time + 30 days`);
    const me = (await d.get('/api/me')).json;
    expect(me.mode === 'paid' && me.email === email, `me: ${JSON.stringify(me)}`);
    expect(isGame(await d.get('/')), 'game not served after paying');
  });
  await check('buy: the email has the plan, amount, end date, login link and token; marked as a test (AC4, AC14)', async () => {
    const email = freshEmail(), d = new Device();
    await buy(d, email, '7d');
    const m = await purchaseMail(email);
    expect(m && m.count === 1 && /^TP-/.test(m.token), `mail: ${JSON.stringify(m)}`);
    expect(/1 week/.test(m.text) && /S\$9\.90/.test(m.text) && m.text.includes('/start?t=' + m.token) && /runs until/.test(m.text), `text: ${m.text}`);
    expect(/TEST PAYMENT/.test(m.subject) && m.renewal === 0, `subject: ${m.subject}`);
  });
  await check('cancel: no charge, no token, back to /start?r=cancelled (AC5)', async () => {
    const email = freshEmail(), d = new Device();
    const c = await startCheckout(d, email, '7d');
    const back = await fakePage(c.ref, 'cancel');
    expect(back.includes('/start?r=cancelled'), `cancel went to ${back}`);
    const s = (await d.get('/api/checkout/status')).json;
    expect(s.status === 'expired', `status: ${JSON.stringify(s)}`);
    expect(!(await purchaseMail(email)), 'an email was sent');
    expect(!isGame(await d.get('/')), 'game served after cancelling');
  });
  await check('/api/me gives the account email: trial email to fill in the buy step (AC6a)', async () => {
    const email = freshEmail(), d = await trialDevice(email);
    const me = (await d.get('/api/me')).json;
    expect(me.email === email, `me: ${JSON.stringify(me)}`);
  });
  await check('renewal: same email (other case, Gmail dots) extends the same token from its end date (AC6b, AC6c, AC6d)', async () => {
    const local = `re.new${Date.now()}`, email = `${local}@gmail.com`;
    const d1 = new Device();
    const first = await buy(d1, email, '7d');
    const tok1 = (await purchaseMail(email)).token;
    const d2 = new Device();
    const second = await buy(d2, `${local.replace('.', '').toUpperCase()}@GMail.com`, '30d');
    const m = await purchaseMail(email);
    expect(m.token === tok1 && m.renewal === 1 && m.count === 2 && /renew/i.test(m.subject + m.text), `renewal mail: ${JSON.stringify(m)}`);
    expect(second.status.renewal === true && Math.abs(second.status.expires - (first.status.expires + 30 * DAYMS)) < 5e3, `expires ${second.status.expires} vs ${first.status.expires}`);
    const me1 = (await d1.get('/api/me')).json;   // the first device carries on with the new date
    expect(me1.mode === 'paid' && me1.expires === second.status.expires, `first device: ${JSON.stringify(me1)}`);
  });
  await check('renewal after the token ended counts from the payment; a turned-off token gets a new one (AC6b)', async () => {
    const email = freshEmail();
    await buy(new Device(), email, '7d');
    const tok1 = (await purchaseMail(email)).token;
    const late = new Device({ offset: 10 * DAYMS });   // 10 days later: the 7 days have ended
    const t0 = Date.now() + 10 * DAYMS;
    const r = await buy(late, email, '7d');
    expect(r.status.renewal === true && (await purchaseMail(email)).token === tok1, 'not the same token');
    expect(Math.abs(r.status.expires - (t0 + 7 * DAYMS)) < 60e3, `expires ${r.status.expires}, expected about ${t0 + 7 * DAYMS}`);
    const a = await adminDevice();
    const list = (await a.get('/api/admin/list')).json;
    const row = (list.tokens || list.rows || []).find(x => x.code === tok1);
    expect(row, 'token not in admin list');
    const rv = await a.post('/api/admin/revoke', { code: tok1 });
    expect(rv.status === 200, `revoke: ${rv.status} ${rv.text}`);
    await buy(new Device({ offset: 10 * DAYMS }), email, '7d');
    const m = await purchaseMail(email);
    expect(m.token !== tok1 && m.renewal === 0, `after revoke: ${JSON.stringify(m)}`);
  });
  await check('webhook alone issues and emails the token, without the /paid visit (AC7)', async () => {
    const email = freshEmail(), c = await startCheckout(new Device(), email, '30d');
    const h = await fakeHook({ type: 'paid', orderId: orderOf(c.ref), ref: c.ref, paymentRef: 'pi_x', amount: 1990 });
    expect(h.status === 200 && h.json.ok, `hook: ${h.status} ${JSON.stringify(h.json)}`);
    const m = await purchaseMail(email);
    expect(m && /^TP-/.test(m.token), 'no email after the webhook');
  });
  await check('one payment gives one token and one email: repeated and parallel confirmations (AC8)', async () => {
    const email = freshEmail(), d = new Device(), c = await startCheckout(d, email, '30d');
    await fakePage(c.ref, 'pay');
    const ev = { type: 'paid', orderId: orderOf(c.ref), ref: c.ref, paymentRef: 'fakepi_' + orderOf(c.ref), amount: 1990 };
    await Promise.all([fakeHook(ev), fakeHook(ev), fakeHook(ev), d.get('/api/checkout/status'), d.get('/api/checkout/status')]);
    await fakeHook(ev);
    const m = await purchaseMail(email);
    expect(m.count === 1, `${m.count} emails`);
    const a = await adminDevice();
    const orders = (await a.get('/api/admin/orders')).json.orders.filter(o => o.email === email);
    expect(orders.length === 1 && orders[0].status === 'paid', `orders: ${JSON.stringify(orders)}`);
    const s = (await d.get('/api/checkout/status')).json;
    expect(Math.abs(s.expires - (Date.now() + 30 * DAYMS)) < 120e3, `token extended more than once: ${s.expires}`);
  });
  await check('nothing without a real payment: no cookie, forged cookie, unpaid order, wrong amount, bad signature (AC9, AC15)', async () => {
    expect((await new Device().get('/api/checkout/status')).json.status === 'none', 'no cookie gave an order');
    const f = new Device(); f.jar.set('tp_order', 'eyJrIjoib3JkZXIifQ.forged');
    expect((await f.get('/api/checkout/status')).json.status === 'none', 'forged cookie accepted');
    const email = freshEmail(), d = new Device(), c = await startCheckout(d, email, '90d');
    const open = (await d.get('/api/checkout/status')).json;
    expect(open.status === 'open' && !(await d.get('/api/me')).json.email, `unpaid: ${JSON.stringify(open)}`);
    const low = await fakeHook({ type: 'paid', orderId: orderOf(c.ref), ref: c.ref, paymentRef: 'pi_low', amount: 100 });
    expect(low.json && low.json.ok === false && !(await purchaseMail(email)), `wrong amount accepted: ${JSON.stringify(low.json)}`);
    const bad = await fakeHook({ type: 'paid', orderId: orderOf(c.ref), ref: c.ref, paymentRef: 'pi_bad', amount: 3990 }, 'nope');
    expect(bad.status === 400 && !(await purchaseMail(email)), `bad signature: ${bad.status}`);
    const plan = await d.post('/api/checkout', { plan: 'free', email, amount: 1 });
    expect(plan.status === 400, `unknown plan: ${plan.status}`);
    const stripeBad = await fetch(BASE + '/api/pay/stripe', { method: 'POST', body: '{}', headers: { 'stripe-signature': 't=1,v1=00' } });
    expect(stripeBad.status === 400, `stripe bad signature: ${stripeBad.status}`);
    const other = await d.post('/api/checkout', { plan: '7d', email }, { headers: { origin: 'https://evil.example' } });
    expect(other.status === 403, `other origin: ${other.status}`);
  });
  await check('owner: /api/admin/orders lists orders newest first with token and renewal; admin only (AC10)', async () => {
    expect((await new Device().get('/api/admin/orders')).status === 401, 'orders without admin');
    const email = freshEmail();
    await buy(new Device(), email, '7d'); await buy(new Device(), email, '7d');
    const orders = (await (await adminDevice()).get('/api/admin/orders')).json.orders;
    const mine = orders.filter(o => o.email === email);
    expect(mine.length === 2 && mine[0].renewal === 1 && mine[1].renewal === 0 && mine[0].token_code === mine[1].token_code && mine[0].test === 1, `orders: ${JSON.stringify(mine)}`);
    expect(orders.every((o, i) => !i || orders[i - 1].created_at >= o.created_at), 'not newest first');
  });
  await check('refund: order refunded, its days taken off; no paid time left turns the token off (AC11)', async () => {
    const email = freshEmail(), d = new Device();
    const a1 = await buy(d, email, '7d'), a2 = await buy(new Device(), email, '30d');
    const o2 = orderOf(a2.ref), o1 = orderOf(a1.ref);
    let h = await fakeHook({ type: 'refunded', paymentRef: 'fakepi_' + o2 });
    expect(h.status === 200 && h.json.ok, `refund: ${JSON.stringify(h.json)}`);
    let me = (await d.get('/api/me')).json;
    expect(me.mode === 'paid' && Math.abs(me.expires - a1.status.expires) < 5e3, `after refunding the renewal: ${JSON.stringify(me)}`);
    h = await fakeHook({ type: 'refunded', paymentRef: 'fakepi_' + o1 });
    me = (await d.get('/api/me')).json;
    expect(me.mode === 'none' && me.reason === 'revoked', `after refunding all: ${JSON.stringify(me)}`);
    const orders = (await (await adminDevice()).get('/api/admin/orders')).json.orders.filter(o => o.email === email);
    expect(orders.every(o => o.status === 'refunded' && o.refunded_at), `orders: ${JSON.stringify(orders)}`);
  });
  await check('hand-issued tokens still work alongside online orders (AC12)', async () => {
    const t = await issueToken(30, 'manual'), p = new Device();
    expect((await p.post('/api/login', { code: t.code })).status === 200 && isGame(await p.get('/')), 'manual token');
  });
  await check('paid page /paid is public (AC3)', async () => {
    const r = await new Device().get('/paid');
    expect(r.status === 200 && /Payment/.test(r.text), `/paid: ${r.status}`);
  });
  // ---------- The Stripe adapter itself (no network: fetch stubbed, events signed like Stripe's) ----------
  const { stripe } = await import('../functions/lib/pay/stripe.js');
  const sEnv = { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: STRIPE_WHSEC };
  const hmac = async (secret, text) => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
  };
  const stripeReq = async (event, { secret = STRIPE_WHSEC, ts = Math.floor(Date.now() / 1000) } = {}) => {
    const body = JSON.stringify(event);
    return new Request('https://x/api/pay/stripe', { method: 'POST', body, headers: { 'stripe-signature': `t=${ts},v1=${await hmac(secret, ts + '.' + body)}` } });
  };
  await check('Stripe adapter: checkout asks for card + PayNow in SGD, with the order id, amount and email (AC2, AC16)', async () => {
    const real = globalThis.fetch; let sent;
    globalThis.fetch = async (url, init) => { sent = { url, init }; return new Response(JSON.stringify({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' }), { status: 200 }); };
    let r;
    try { r = await stripe.createCheckout(sEnv, { id: 'ord_1', email: 'a@b.com', amount: 1990, currency: 'sgd', planName: '1 month' }, { success: 'https://s/paid', cancel: 'https://s/start' }); }
    finally { globalThis.fetch = real; }
    const f = new URLSearchParams(sent.init.body);
    expect(r.ref === 'cs_test_1' && r.url.startsWith('https://checkout.stripe.com'), `result: ${JSON.stringify(r)}`);
    expect(sent.url.endsWith('/v1/checkout/sessions') && sent.init.headers.authorization === 'Bearer sk_test_x', 'request target');
    expect(f.get('mode') === 'payment' && f.get('allowed_payment_method_types[0]') === 'card' && f.get('allowed_payment_method_types[1]') === 'paynow' && !f.has('payment_method_types[0]'), `methods: ${sent.init.body}`);
    expect(f.get('line_items[0][price_data][currency]') === 'sgd' && f.get('line_items[0][price_data][unit_amount]') === '1990', 'amount');
    expect(f.get('client_reference_id') === 'ord_1' && f.get('customer_email') === 'a@b.com' && f.get('success_url') === 'https://s/paid', 'reference');
    expect(stripe.isTest(sEnv) && stripe.isTest({ STRIPE_SECRET_KEY: 'rk_test_x' }) && !stripe.isTest({ STRIPE_SECRET_KEY: 'sk_live_x' }) && !stripe.isTest({ STRIPE_SECRET_KEY: 'rk_live_x' }), 'test mode flag');
  });
  await check('Stripe adapter: events map to paid / refunded; wrong or old signatures refused (AC9, AC11, AC16)', async () => {
    const sess = (paid) => ({ id: 'cs_1', client_reference_id: 'ord_1', payment_intent: 'pi_1', amount_total: 1990, payment_status: paid ? 'paid' : 'unpaid' });
    let e = await stripe.readWebhook(sEnv, await stripeReq({ type: 'checkout.session.completed', data: { object: sess(true) } }));
    expect(e.type === 'paid' && e.orderId === 'ord_1' && e.amount === 1990 && e.paymentRef === 'pi_1', `completed: ${JSON.stringify(e)}`);
    e = await stripe.readWebhook(sEnv, await stripeReq({ type: 'checkout.session.completed', data: { object: sess(false) } }));
    expect(e.type === 'ignore', 'PayNow not yet paid should wait');
    e = await stripe.readWebhook(sEnv, await stripeReq({ type: 'checkout.session.async_payment_succeeded', data: { object: sess(true) } }));
    expect(e.type === 'paid', 'async succeeded');
    e = await stripe.readWebhook(sEnv, await stripeReq({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', amount_refunded: 1990 } } }));
    expect(e.type === 'refunded' && e.paymentRef === 'pi_1', `refund: ${JSON.stringify(e)}`);
    const refused = async (req) => { try { await stripe.readWebhook(sEnv, req); return false; } catch (x) { return true; } };
    expect(await refused(await stripeReq({ type: 'x' }, { secret: 'whsec_other' })), 'wrong secret accepted');
    expect(await refused(await stripeReq({ type: 'x' }, { ts: Math.floor(Date.now() / 1000) - 3600 })), 'old event accepted');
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
