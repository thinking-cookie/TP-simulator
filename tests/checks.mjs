// Automated checks for the TP Circuit Trainer.
// Run: node tests/checks.mjs [path-or-url]   (default: index.html in the repo root)
// Uses test mode (?test=1), which exposes window.__tp. Exits non-zero if any check fails.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const target = process.argv[2] || 'index.html';
const base = /^https?:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const withQuery = (q) => base + (base.includes('?') ? '&' : '?') + q;
const shots = resolve('tests/screenshots'); mkdirSync(shots, { recursive: true });

const results = [];
const formHits = [];   // every request the page tries to send to Google Forms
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
await check('name box stays closed in test mode', async () => { expect(await page.evaluate(() => document.getElementById('gate').hidden), 'name box is open'); });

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

await browser.close();
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
