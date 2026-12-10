// Automated checks for the TP Circuit Trainer.
// Run: node tests/checks.mjs [path-or-url]   (default: index.html in the repo root)
// Uses test mode (?test=1), which exposes window.__tp. Exits non-zero if any check fails.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const target = process.argv[2] || 'index.html';
const base = /^https?:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const withQuery = (q) => base + (base.includes('?') ? '&' : '?') + q;
const shots = resolve('tests/screenshots'); mkdirSync(shots, { recursive: true });

const results = [];
const formHits = [];   // every request the page tries to send to Google Forms
const apiHits = [];    // every request to the access server (/api/...)
const check = async (name, fn) => {
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('FAIL', name, '-', e.message); }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

async function openPage(browser, url, ctxOpts = {}) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Never send anything to the Google Form from a check.
  await page.route(/docs\.google\.com/, r => { formHits.push(r.request().url()); return r.abort(); });
  page.on('request', r => { if (/\/api\//.test(r.url())) apiHits.push(r.url()); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  return { ctx, page, errors };
}

const browser = await chromium.launch();

// ---- Desktop, test mode ----
const { ctx, page, errors } = await openPage(browser, withQuery('test=1'), { viewport: { width: 1280, height: 800 } });
const tp = (fn, arg) => page.evaluate(([f, a]) => { window.__tp.manual = true; return new Function('tp', 'a', 'return (' + f + ')(tp, a)')(window.__tp, a); }, [fn.toString(), arg]);

await check('page loads with no script errors', async () => { expect(errors.length === 0, errors.join(' | ')); });
await check('test mode hooks exist', async () => { expect(await page.evaluate(() => !!window.__tp && window.__tp.version === 1), 'window.__tp missing'); });
await check('lock screen stays closed in test mode, and there is no name box', async () => {
  const r = await page.evaluate(() => ({ lock: document.getElementById('lock'), gate: !!document.getElementById('gate') }));
  expect(await page.evaluate(() => !!document.getElementById('lock') && document.getElementById('lock').hidden), 'lock screen missing or open');
  expect(!r.gate, 'the old name box is still on the page');
});

await check('car drives forward when accelerating', async () => {
  const s = await tp((tp) => { tp.setTraffic(false); tp.setPenalties(true); tp.restart(); const a = tp.state(); tp.press('ArrowUp'); const b = tp.step(1.5); tp.releaseAll(); return { a, b }; });
  const moved = Math.hypot(s.b.car.x - s.a.car.x, s.b.car.y - s.a.car.y);
  expect(s.b.car.v > 0.5, `speed after 1.5 s is ${s.b.car.v.toFixed(2)} m/s`);
  expect(moved > 0.5, `moved only ${moved.toFixed(2)} m`);
});

await check('demerits add up and the test fails above 18 points', async () => {
  const s = await tp((tp) => { tp.setPenalties(true); tp.restart(); tp.demerit(10, 'check A'); const mid = tp.state(); tp.demerit(10, 'check B'); return { mid, end: tp.state() }; });
  expect(s.mid.pts === 10 && s.mid.status === 'run', `after 10 pts: ${s.mid.pts} pts, ${s.mid.status}`);
  expect(s.end.pts === 20 && s.end.status === 'fail', `after 20 pts: ${s.end.pts} pts, ${s.end.status}`);
});

await check('practice mode logs faults without adding points', async () => {
  const s = await tp((tp) => { tp.setPenalties(false); tp.restart(); tp.demerit(10, 'check'); const r = tp.state(); tp.setPenalties(true); return r; });
  expect(s.pts === 0 && s.status === 'run' && s.log.length === 1, `practice: ${s.pts} pts, ${s.log.length} log rows`);
});

for (const map of ['circuit', 'cdc']) {
  await check(`every course can be jumped to on the ${map} map`, async () => {
    const out = await tp((tp, m) => { tp.loadMap(m); tp.setTraffic(false); return tp.info().order.map(k => { const s = tp.jumpTo(k); tp.step(0.5); return [k, s.focus, tp.state().status]; }); }, map);
    for (const [k, focus, status] of out) expect(focus === k && status === 'run', `${k}: focus ${focus}, status ${status}`);
  });
}
await check('feedback popup opens and Send needs every required answer', async () => {
  const r = await page.evaluate(() => {
    const $ = id => document.getElementById(id), send = $('fbSend');
    const pick = (box, label) => [...$(box).children].find(b => b.textContent === label).click();
    window.tpFeedback.open();
    const out = { shown: !$('fb').hidden, realOn: window.tpFeedback.realism, realShown: !$('fbReal').hidden, steps: [] };
    const note = name => out.steps.push([name, send.disabled]);
    note('nothing');
    document.querySelector('#fbStars .star').click(); note('rating');
    if (out.realOn){
      pick('fbTook', 'Passed'); note('rating+passed');
      pick('fbHelp', '4'); note('rating+passed+help');
      const d = $('fbDiff'); d.value = 'Slope was steeper'; d.dispatchEvent(new Event('input')); note('all');
      d.value = ''; d.dispatchEvent(new Event('input')); pick('fbTook', 'Not yet'); note('not yet+help');
    }
    out.noClose = !$('fbLater') && !$('fbX');
    document.getElementById('fb').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    out.openAfterEsc = !$('fb').hidden;
    window.tpFeedback.close();
    return out;
  });
  expect(r.shown, 'popup did not open');
  expect(r.noClose, 'popup still has a Not now or close button');
  expect(r.openAfterEsc, 'Escape closed the popup');
  expect(r.realShown === r.realOn, `realism questions shown: ${r.realShown}, switched on: ${r.realOn}`);
  const want = r.realOn
    ? { nothing: true, rating: true, 'rating+passed': true, 'rating+passed+help': true, all: false, 'not yet+help': false }
    : { nothing: true, rating: false };
  for (const [step, disabled] of r.steps) expect(disabled === want[step], `after "${step}" Send disabled is ${disabled}, expected ${want[step]}`);
});
// ---- Access: free drives, lock screen, status line (feature 001). Test mode uses a stub tpAccess that only records calls. ----
await check('a free drive is counted at each new drive, not when switching map/gearbox before driving (AC2)', async () => {
  const calls = () => page.evaluate(() => window.tpAccess._calls.length);
  expect(await page.evaluate(() => !!window.tpAccess && Array.isArray(window.tpAccess._calls)), 'tpAccess stub with _calls missing');
  expect(await page.evaluate(() => window.tpAccess._calls[0] === 'start'), 'first start was not counted');
  const steps = [];
  const note = async (name, want, fn) => { const a = await calls(); await fn(); const b = await calls(); steps.push(`${name}: ${b - a}`); expect(b - a === want, `${name}: counted ${b - a}, expected ${want} (${steps.join(', ')})`); };
  const startMap = await page.evaluate(() => document.getElementById('mapSel').value);
  const otherMap = startMap === 'circuit' ? 'cdc' : 'circuit';
  const setSel = (id, v) => page.evaluate(([i, val]) => { const s = document.getElementById(i); s.value = val; s.dispatchEvent(new Event('change')); }, [id, v]);
  const driveABit = () => tp((tp) => { tp.setTraffic(false); tp.press('ArrowUp'); tp.step(1.5); tp.releaseAll(); });
  await tp((tp) => { tp.setGearbox('auto'); });
  await note('Restart button', 1, () => page.click('#restart'));
  await note('Backspace retry', 1, async () => { await page.focus('#cv'); await page.keyboard.press('Backspace'); });
  await note('jump to a course', 1, () => tp((tp) => { tp.jumpTo(tp.info().order[0]); }));
  await note('map switch before driving', 0, () => setSel('mapSel', otherMap));
  await note('gearbox switch before driving', 0, () => setSel('gbSel', 'manual'));
  await note('gearbox back before driving', 0, () => setSel('gbSel', 'auto'));
  await driveABit();
  await note('map switch after driving', 1, () => setSel('mapSel', startMap));
  await driveABit();
  await note('gearbox switch after driving', 1, () => setSel('gbSel', 'manual'));
  await setSel('gbSel', 'auto');
});
await check('lock screen: reasons, plans, token button; keys stay out of the game (AC3, AC10, AC12)', async () => {
  const r = await page.evaluate(() => {
    const lock = document.getElementById('lock'), out = {};
    for (const reason of ['trial-over', 'expired', 'revoked', 'busy']) {
      window.tpAccess.lock(reason);
      out[reason] = { shown: !lock.hidden, text: lock.textContent, retry: !!document.getElementById('lockRetry') && !document.getElementById('lockRetry').hidden };
    }
    const tokenLink = lock.querySelector('a[href*="/start"]');
    out.tokenHref = tokenLink ? tokenLink.getAttribute('href') : null;
    out.plans = lock.querySelectorAll('#lockPlans li').length;
    let reached = false; const spy = () => { reached = true; };
    addEventListener('keydown', spy);
    lock.querySelector('button, a').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp', bubbles: true }));
    removeEventListener('keydown', spy);
    out.keyReachedGame = reached;
    lock.hidden = true;
    return out;
  });
  expect(r['trial-over'].shown && /10 free drives/i.test(r['trial-over'].text), `trial-over: ${r['trial-over'].text.slice(0, 120)}`);
  expect(/ended/i.test(r.expired.text), 'expired reason missing');
  expect(/turned off/i.test(r.revoked.text), 'revoked reason missing');
  expect(r.busy.retry && !r['trial-over'].retry, 'Retry button should show only when busy');
  expect(r.tokenHref && r.tokenHref.includes('tab=token'), `token button: ${r.tokenHref}`);
  expect(r.plans >= 1, 'no plans listed');
  expect(!r.keyReachedGame, 'a key pressed in the lock screen reached the game');
});
await check('status line shows free drives left or the access end date (AC9)', async () => {
  const r = await page.evaluate(() => {
    const line = document.getElementById('playerLine'), out = {};
    window.tpAccess.setState({ mode: 'trial', left: 7, label: 'trial-abc123' });
    out.trial = !line.hidden && line.textContent; out.labelT = window.tpAccess.label();
    window.tpAccess.setState({ mode: 'paid', expires: Date.UTC(2027, 0, 12, 4), label: 'paid-xyz' });
    out.paid = !line.hidden && line.textContent; out.labelP = window.tpAccess.label();
    window.tpAccess.setState(null);
    return out;
  });
  expect(r.trial && /7 drives left/.test(r.trial), `trial line: ${r.trial}`);
  expect(r.paid && /12 Jan 2027/.test(r.paid), `paid line: ${r.paid}`);
  expect(r.labelT === 'trial-abc123' && r.labelP === 'paid-xyz', `labels: ${r.labelT}, ${r.labelP}`);
});
await check('test mode makes no requests to the access server (AC18)', async () => { expect(apiHits.length === 0, `${apiHits.length} request(s): ${apiHits.slice(0, 3).join(', ')}`); });
await check('test mode sends nothing to the Google Form', async () => {
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('pagehide')); });
  await page.waitForTimeout(300);
  expect(formHits.length === 0, `${formHits.length} request(s) to the Form`);
});
await page.screenshot({ path: resolve(shots, 'desktop.png') });
await check('no script errors after the drive checks', async () => { expect(errors.length === 0, errors.join(' | ')); });
await ctx.close();

// ---- Normal mode: hooks must be absent ----
await check('test hooks are absent without ?test=1', async () => {
  const p = await openPage(browser, base, { viewport: { width: 1280, height: 800 } });
  const has = await p.page.evaluate(() => 'window.__tp' in window || !!window.__tp);
  await p.ctx.close();
  expect(!has, 'window.__tp is exposed to players');
});

await check('feedback popup is forced from the 2nd restart and survives a reload', async () => {
  const p = await openPage(browser, base, { viewport: { width: 1280, height: 800 } });
  const pg = p.page;
  await pg.evaluate(() => { localStorage.setItem('tp-player', 'Check'); localStorage.setItem('tp-tut-hide', '1'); localStorage.removeItem('tp-restarts'); localStorage.removeItem('tp-fb-done'); });
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(400);
  const isOpen = () => pg.evaluate(() => !document.getElementById('fb').hidden);
  await pg.evaluate(() => window.tpFeedback.countRestart());
  expect(!(await isOpen()), 'popup opened after the 1st restart');
  await pg.evaluate(() => window.tpFeedback.countRestart());
  expect(await isOpen(), 'popup did not open after the 2nd restart');
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(1500);
  expect(await isOpen(), 'popup did not come back after a reload');
  await pg.evaluate(() => localStorage.setItem('tp-fb-done', '1'));
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(1500);
  expect(!(await isOpen()), 'popup came back after it was sent');
  await p.ctx.close();
  expect(p.errors.length === 0, p.errors.join(' | '));
});

// ---- Launch notice (AC19) ----
// The banner only shows once LAUNCH_DATE and NEW_URL are set in index.html. To test it before they are,
// write a copy of the page with test values filled in (into the gitignored screenshots folder).
const noticeSrc = /^https?:/.test(target) ? null : readFileSync(resolve(target), 'utf8');   // remote pages: no copy
const noticeUnset = !!noticeSrc && (/const LAUNCH_DATE = ''/.test(noticeSrc) || /const NEW_URL = ''/.test(noticeSrc));
const noticeFile = (() => {
  if (!noticeSrc) return null;
  const src = noticeSrc;
  const filled = src.replace(/const LAUNCH_DATE = '[^']*'/, "const LAUNCH_DATE = '2027-01-15'").replace(/const NEW_URL = '[^']*'/, "const NEW_URL = 'https://example.com'");
  if (filled === src) return null;
  const f = resolve(shots, 'notice-test.html'); writeFileSync(f, filled); return pathToFileURL(f).href;
})();
await check('launch notice stays hidden until a date and address are set', async () => {
  const p = await openPage(browser, base, { viewport: { width: 1280, height: 800 } });
  const conf = await p.page.evaluate(() => { const n = document.getElementById('notice'); return { exists: !!n, shown: !!n && !n.hidden }; });
  await p.ctx.close();
  expect(conf.exists, 'no #notice element on the page');
  if (noticeUnset) expect(!conf.shown, 'notice shows although LAUNCH_DATE / NEW_URL are not set');
});
await check('launch notice shows the date and address, keeps the game running, and stays dismissed', async () => {
  expect(noticeFile, 'could not make a test copy with LAUNCH_DATE / NEW_URL filled in');
  const p = await openPage(browser, noticeFile, { viewport: { width: 1280, height: 800 } });
  const pg = p.page;
  await pg.evaluate(() => { localStorage.setItem('tp-player', 'Check'); localStorage.setItem('tp-tut-hide', '1'); localStorage.removeItem('tp-notice-seen'); localStorage.removeItem('tp-restarts'); });
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(500);
  const txt = await pg.evaluate(() => { const n = document.getElementById('notice'); return n && !n.hidden ? n.textContent : null; });
  expect(txt, 'notice not shown');
  expect(/15 Jan 2027/.test(txt) && /example\.com/.test(txt), `notice text: ${txt}`);
  await pg.focus('#cv'); await pg.keyboard.down('ArrowUp'); await pg.waitForTimeout(1200); await pg.keyboard.up('ArrowUp');
  const spd = await pg.evaluate(() => Number(document.getElementById('spd').textContent));
  expect(spd > 0, `car did not move with the notice showing (speed ${spd})`);
  await pg.click('#noticeX');
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(500);
  expect(await pg.evaluate(() => document.getElementById('notice').hidden), 'notice came back after being dismissed');
  await p.ctx.close();
  expect(p.errors.length === 0, p.errors.join(' | '));
});
await check('launch notice is hidden in test mode and fits a phone', async () => {
  expect(noticeFile, 'could not make a test copy with LAUNCH_DATE / NEW_URL filled in');
  const t = await openPage(browser, noticeFile + '?test=1', { viewport: { width: 1280, height: 800 } });
  const hiddenInTest = await t.page.evaluate(() => document.getElementById('notice').hidden);
  await t.ctx.close();
  expect(hiddenInTest, 'notice shows in test mode');
  const p = await openPage(browser, noticeFile, { ...devices['iPhone 13'] });
  await p.page.evaluate(() => { localStorage.setItem('tp-player', 'Check'); localStorage.setItem('tp-tut-hide', '1'); localStorage.removeItem('tp-notice-seen'); });
  await p.page.reload({ waitUntil: 'load' }); await p.page.waitForTimeout(500);
  const r = await p.page.evaluate(() => ({ shown: !document.getElementById('notice').hidden, wide: document.documentElement.scrollWidth - window.innerWidth }));
  await p.page.screenshot({ path: resolve(shots, 'phone-notice.png') });
  await p.ctx.close();
  expect(r.shown, 'notice not shown on a phone');
  expect(r.wide <= 1, `page is ${r.wide}px wider than the screen with the notice`);
});

// ---- Sign-in page (feature 001; opened as a file, so no server calls succeed) ----
const pageUrl = (name) => /^https?:/.test(target) ? new URL(name, base).href : pathToFileURL(resolve(target, '..', name)).href;
await check('sign-in page: a login link pre-fills the token; privacy line and link are there (AC6, AC4c)', async () => {
  const p = await openPage(browser, pageUrl('start.html') + '?t=TP-ABCD-EFGH', { viewport: { width: 1280, height: 800 } });
  const r = await p.page.evaluate(() => ({
    tok: document.getElementById('tok').value, tokenTab: !document.getElementById('token').hidden,
    privacy: [...document.querySelectorAll('a')].some(a => /\/privacy$/.test(a.getAttribute('href'))), line: /only to confirm your free drives/i.test(document.body.textContent),
  }));
  await p.ctx.close();
  expect(r.tokenTab && r.tok === 'TP-ABCD-EFGH', `token tab shown: ${r.tokenTab}, value: ${r.tok}`);
  expect(r.privacy && r.line, 'privacy line or link missing');
  expect(p.errors.length === 0, p.errors.join(' | '));
  const pr = await openPage(browser, pageUrl('privacy.html'), { viewport: { width: 1280, height: 800 } });
  const ok = await pr.page.evaluate(() => /Privacy notice/.test(document.body.textContent));
  await pr.ctx.close();
  expect(ok, 'privacy page did not load');
});
await check('sign-in page: the reason from the gate is shown, with the token tab open (AC3, AC10)', async () => {
  for (const [r, re] of [['trial', /10 free drives are used/], ['expired', /access has ended/], ['revoked', /turned off/]]) {
    const p = await openPage(browser, pageUrl('start.html') + '?r=' + r, { viewport: { width: 1280, height: 800 } });
    const out = await p.page.evaluate(() => ({ msg: !document.getElementById('msg').hidden && document.getElementById('msg').textContent, tokenTab: !document.getElementById('token').hidden }));
    await p.ctx.close();
    expect(out.msg && re.test(out.msg) && out.tokenTab, `?r=${r}: ${JSON.stringify(out)}`);
  }
});
await check('sign-in page: a misspelt email provider gets a "Did you mean" before any email is sent (AC4b)', async () => {
  const p = await openPage(browser, pageUrl('start.html'), { viewport: { width: 1280, height: 800 } });
  await p.page.evaluate(() => { window.__sent = 0; const f = window.fetch; window.fetch = (u, o) => { if (/api\/signup/.test(u)) window.__sent++; return f(u, o); }; });
  await p.page.fill('#email', 'learner@gmial.com'); await p.page.click('#emailBtn');
  const hint = await p.page.evaluate(() => !document.getElementById('emailHint').hidden && document.getElementById('emailHint').textContent);
  await p.page.click('#emailHint button');
  const fixed = await p.page.inputValue('#email');
  await p.page.fill('#email', 'learner@ntu.edu.sg'); await p.page.click('#emailBtn');
  const plain = await p.page.evaluate(() => document.getElementById('emailHint').hidden);
  const sent = await p.page.evaluate(() => window.__sent);
  await p.ctx.close();
  expect(hint && /Did you mean learner@gmail\.com/.test(hint), `hint: ${hint}`);
  expect(fixed === 'learner@gmail.com', `after Use: ${fixed}`);
  expect(plain, 'a normal address got a hint');
  expect(sent === 1, `signup calls: ${sent} (only the normal address should be sent)`);
});
// The email → code → game flow needs the server: covered by tests/server.mjs (API) and the real-phone test (T051).

// ---- Phone ----
await check('phone: no errors, no sideways scroll, feedback Send reachable', async () => {
  const p = await openPage(browser, withQuery('test=1'), { ...devices['iPhone 13'] });
  const wide = await p.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await p.page.screenshot({ path: resolve(shots, 'phone.png') });
  await p.page.evaluate(() => { window.tpFeedback.open(); document.querySelectorAll('#fbTook button')[1].click(); });
  const send = p.page.locator('#fbSend'); await send.scrollIntoViewIfNeeded();
  const sb = await send.boundingBox(), vh = p.page.viewportSize().height;
  await p.ctx.close();
  expect(p.errors.length === 0, p.errors.join(' | '));
  expect(wide <= 1, `page is ${wide}px wider than the screen`);
  expect(sb && sb.y >= 0 && sb.y + sb.height <= vh, 'feedback Send button cannot be reached on a phone');
});
await check('phone: lock screen and sign-in page fit, buttons reachable (AC17)', async () => {
  const p = await openPage(browser, withQuery('test=1'), { ...devices['iPhone 13'] });
  await p.page.evaluate(() => window.tpAccess.lock('trial-over'));
  const lockWide = await p.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const btn = p.page.locator('#lock a[href*="tab=token"]'); await btn.scrollIntoViewIfNeeded();
  const bb = await btn.boundingBox(), vh = p.page.viewportSize().height;
  await p.page.screenshot({ path: resolve(shots, 'phone-lock.png') });
  await p.ctx.close();
  expect(lockWide <= 1, `lock: page is ${lockWide}px wider than the screen`);
  expect(bb && bb.y >= 0 && bb.y + bb.height <= vh, 'lock: "I have a token" cannot be reached');
  const s = await openPage(browser, pageUrl('start.html'), { ...devices['iPhone 13'] });
  const startWide = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await s.page.screenshot({ path: resolve(shots, 'phone-start.png'), fullPage: true });
  await s.ctx.close();
  expect(startWide <= 1, `start page is ${startWide}px wider than the screen`);
  expect(s.errors.length === 0, s.errors.join(' | '));
});

// ---- "What's new" popup (fed the /updates page made from CHANGELOG.md, as on the site) ----
await check("What's new popup: release cards, pauses the game, keys stay out, Esc closes; fits a phone", async () => {
  const { buildUpdatesPage } = await import(pathToFileURL(resolve('scripts/changelog-page.mjs')).href);
  const html = buildUpdatesPage(resolve('CHANGELOG.md'));
  const p = await openPage(browser, withQuery('test=1'), { viewport: { width: 1280, height: 800 } });
  const pg = p.page;
  await pg.evaluate(() => { const t = document.getElementById('tut'); if (t) t.hidden = true; window.__tp.setTraffic(false); });
  const t0 = await pg.evaluate(() => window.__tp.state().t); await pg.waitForTimeout(300);
  const t1 = await pg.evaluate(() => window.__tp.state().t);
  await pg.evaluate(h => window.tpNews.open(h), html);
  const cards = await pg.evaluate(() => [...document.querySelectorAll('#news .nwi summary b')].map(b => b.textContent));
  const latest = await pg.evaluate(() => { const r = document.querySelector('#news .nwi'); return !!r && r.open && /Latest/.test(r.textContent) && !document.querySelectorAll('#news .nwi')[1].open; });
  const a = await pg.evaluate(() => window.__tp.state()); await pg.keyboard.down('ArrowUp'); await pg.waitForTimeout(400);
  const b = await pg.evaluate(() => window.__tp.state()); await pg.keyboard.up('ArrowUp');
  await pg.keyboard.press('Escape');
  const closed = await pg.evaluate(() => document.getElementById('news').hidden);
  await p.ctx.close();
  expect(cards.length >= 2 && /Version \d+/.test(cards[0]) && latest, `cards: ${cards}, latest tag ${latest}`);
  expect(t1 > t0, 'game clock does not run before opening, so the pause check means nothing');
  expect(b.t === a.t && b.car.v === a.car.v, 'the game ran or the car moved while the popup was open');
  expect(closed, 'Esc did not close the popup');
  expect(p.errors.length === 0, p.errors.join(' | '));
  const ph = await openPage(browser, withQuery('test=1'), { ...devices['iPhone 13'] });
  await ph.page.evaluate(h => window.tpNews.open(h), html);
  const wide = await ph.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const x = await ph.page.locator('#newsX').boundingBox(), vh = ph.page.viewportSize().height;
  await ph.page.screenshot({ path: resolve(shots, 'phone-news.png') });
  await ph.page.locator('#newsX').tap();
  const phClosed = await ph.page.evaluate(() => document.getElementById('news').hidden);
  await ph.ctx.close();
  expect(wide <= 1, `page is ${wide}px wider than the screen`);
  expect(x && x.y >= 0 && x.y + x.height <= vh && phClosed, 'close button not reachable or not working on a phone');
});

await browser.close();
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
