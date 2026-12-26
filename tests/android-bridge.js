/* Loads the page exactly as the Android app does (same files, same user agent) with a stand-in
   for the app's BenchNative bridge, and checks that timers hand their alarms to Android.
   Run: node tests/android-bridge.js */
const { chromium } = require('playwright');
const APP = 'file://' + __dirname + '/../index.html';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 BenchtopApp/1.0';
let fail = 0;
const ok = (cond, what) => { console.log((cond ? '  ok  ' : '  FAIL ') + what); if (!cond) fail++; };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ userAgent: UA, viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  // stand in for the Java object the app injects
  await ctx.addInitScript(() => {
    window.__alarms = [];
    window.BenchNative = {
      available: () => true,
      schedule: (id, end, label) => window.__alarms.push({ act: 'schedule', id, end, label }),
      cancel: id => window.__alarms.push({ act: 'cancel', id })
    };
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));

  await p.goto(APP + '#timers'); await p.waitForTimeout(500);
  ok(await p.locator('#instBtn').isHidden(), 'no Install button inside the app');
  ok((await p.locator('nav button.nb').count()) === 15, 'all 15 calculators are there');

  await p.fill('#tmr-m', '45'); await p.fill('#tmr-l', 'Blocking');
  await p.click('[data-act=start]'); await p.waitForTimeout(300);
  let a = await p.evaluate(() => window.__alarms);
  ok(a.length === 1 && a[0].act === 'schedule' && a[0].label === 'Blocking', 'starting a timer schedules an Android alarm');
  const soon = a[0].end - Date.now();
  ok(soon > 44.5 * 60000 && soon < 45.5 * 60000, 'the alarm is set for the right time (' + Math.round(soon / 60000) + ' min)');
  const id = a[0].id;

  await p.click('[data-act=pause]'); await p.waitForTimeout(200);
  a = await p.evaluate(() => window.__alarms);
  ok(a.some(x => x.act === 'cancel' && x.id === id), 'pausing takes the alarm off the clock');
  await p.click('[data-act=pause]'); await p.waitForTimeout(200);
  a = await p.evaluate(() => window.__alarms);
  ok(a.filter(x => x.act === 'schedule' && x.id === id).length === 2, 'resuming puts it back');

  await p.click('[data-act=plus]'); await p.waitForTimeout(200);
  a = await p.evaluate(() => window.__alarms);
  const last = a.filter(x => x.act === 'schedule').pop();
  ok(Math.round((last.end - Date.now()) / 60000) === 46, '+1 min moves the alarm to 46 min');

  await p.click('[data-act=dismiss]'); await p.waitForTimeout(200);
  a = await p.evaluate(() => window.__alarms);
  ok(a.filter(x => x.act === 'cancel' && x.id === id).length === 2, 'deleting the timer cancels its alarm');

  // the calculators themselves still work on a phone-sized screen
  await p.goto(APP + '#bca'); await p.waitForTimeout(500);
  const bca = await p.evaluate(() => (document.getElementById('bc-fo') || {}).textContent?.replace(/\s+/g, ' ').slice(0, 60) || '');
  ok(/R² 0\.99/.test(bca), 'the BCA standard curve still fits: ' + bca.slice(0, 40));
  await p.goto(APP + '#tm'); await p.waitForTimeout(400);
  ok(/70/.test(await p.locator('#tm-out').textContent()), 'the primer calculator still gives 70 °C');

  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(fail ? fail + ' check(s) failed' : 'all android-bridge checks passed');
  process.exit(fail ? 1 : 0);
})();
