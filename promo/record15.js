/* The 15-second cut: one calculation, then the offline proof.
   Same rule as the long reel - the network is really cut on camera, and the
   script refuses to film the offline claim unless the app is genuinely cached. */
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), PORT = 8182, OUT = path.join(__dirname, 'raw15');
const TYPES = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2',
                '.svg':'image/svg+xml', '.png':'image/png', '.webmanifest':'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURI(q.url.split('?')[0]).slice(1) || 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
});
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  await new Promise(r => srv.listen(PORT, r));
  const b = await chromium.launch({ args: ['--no-sandbox', '--force-color-profile=srgb', '--font-render-hinting=none'] });
  const ctx = await b.newContext({
    viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1,
    // the app's own user agent: no install prompts on camera, exactly as it looks once installed
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36 BenchtopApp/1.0',
    recordVideo: { dir: OUT, size: { width: 1080, height: 1920 } },
    colorScheme: 'light'
  });
  const page = await ctx.newPage();
  const app = () => page.frameLocator('#app');
  const set = async (sel, val) => { const l = app().locator(sel); await l.click(); await l.fill(''); await l.pressSequentially(String(val), { delay: 24 }); };
  const go = async hash => { await page.evaluate(h => { document.getElementById('app').contentWindow.location.hash = h; }, hash); await wait(700); };

  await page.goto(`http://localhost:${PORT}/promo/stage.html`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  await page.evaluate(() => window.net());

  // 1 - hook (0.6 -> 2.7)
  await page.evaluate(() => window.cap('Fifteen lab calculators.', 'One app. Nothing to log into.'));
  await wait(2100);

  // 2 - one calculation everyone recognises (2.7 -> 6.5)
  await page.evaluate(() => window.cap('How much do I weigh out?', 'NaCl, 150 mM, 500 mL'));
  await go('#conc');
  await app().locator('#cb-pre').selectOption({ label: 'NaCl — 58.44' });
  await set('#cb-conc', '150');
  await app().locator('#cb-conc-u').selectOption('mM');
  await set('#cb-vol', '500');
  await app().locator('#cb-out').scrollIntoViewIfNeeded();
  await wait(1400);

  // the app must really be cached before the claim is filmed
  let cached = 0;
  for (let i = 0; i < 12 && !cached; i++) {
    cached = await page.evaluate(async () => {
      const w = document.getElementById('app').contentWindow;
      const r = await w.navigator.serviceWorker.getRegistration();
      if (!r || !r.active) return 0;
      const keys = await w.caches.keys();
      if (!keys.length) return 0;
      return (await (await w.caches.open(keys[0])).keys()).length;
    });
    if (!cached) await wait(250);
  }
  if (!cached) throw new Error('the app is not cached offline yet - not filming the offline claim');
  console.log('files held offline before the cut:', cached);

  // 3 - cut the connection (6.5 -> 8.1)
  await page.evaluate(() => window.cap('Now cut the internet.', 'Airplane mode, dead zone, cold room'));
  await page.evaluate(() => { const w = document.getElementById('app').contentWindow; w.location.hash = '#conc'; w.scrollTo(0, 0); });
  await wait(900);
  await ctx.setOffline(true);
  await page.evaluate(() => { window.flash(); window.net(); });
  await wait(700);

  // 4 - reload with no network (8.1 -> 10.7)
  await page.evaluate(() => window.cap('No wifi. No signal.', 'Reloading the app with the network cut'));
  await page.evaluate(() => document.getElementById('app').contentWindow.location.reload());
  await wait(2300);

  // 5 - and it still calculates (10.7 -> 13.3)
  await page.evaluate(() => window.cap('It still works.', 'Every calculator, still instant'));
  await app().locator('#cb-pre').selectOption({ label: 'Tris base — 121.14' });
  await set('#cb-vol', '250');
  await app().locator('#cb-out').scrollIntoViewIfNeeded();
  await wait(1500);

  // 6 - close (13.3 -> 15.6)
  await ctx.setOffline(false);
  await page.evaluate(() => { window.cap('Keep it on your Home Screen.', 'Open the link, then Share → Add to Home Screen'); window.ending(); window.net(); });
  await wait(2300);

  await page.close(); await ctx.close(); await b.close(); srv.close();
  const f = fs.readdirSync(OUT)[0];
  console.log('raw video:', path.join(OUT, f), (fs.statSync(path.join(OUT, f)).size / 1e6).toFixed(1), 'MB');
})();
