/* Records the Benchtop reel: 1080x1920, shot against the real app.
   The offline scene is real — the browser context is taken offline on camera. */
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), PORT = 8181, OUT = path.join(__dirname, 'raw');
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
  const set = async (sel, val) => { const l = app().locator(sel); await l.click(); await l.fill(''); await l.pressSequentially(String(val), { delay: 32 }); };
  const go = async hash => { await page.evaluate(h => { document.getElementById('app').contentWindow.location.hash = h; }, hash); await wait(700); };

  await page.goto(`http://localhost:${PORT}/promo/stage.html`, { waitUntil: 'load' });
  await page.waitForTimeout(1100);                       // the app paints
  await page.evaluate(() => window.net());

  // 1 - the hook
  await page.evaluate(() => window.cap('Fifteen lab calculators.\nOne app.', 'Molarity · primers · PCR · BCA · timers'));
  await wait(2700);

  // 2 - weigh out a solution
  await page.evaluate(() => window.cap('How much do I weigh out?', 'NaCl, 150 mM, 500 mL'));
  await go('#conc');
  await app().locator('#cb-pre').selectOption({ label: 'NaCl — 58.44' });
  await wait(250);
  await set('#cb-conc', '150');
  await app().locator('#cb-conc-u').selectOption('mM');
  await set('#cb-vol', '500');
  await app().locator('#cb-out').scrollIntoViewIfNeeded();
  await wait(2200);

  // 3 - annealing temperature
  await page.evaluate(() => window.cap('Annealing temperature,\nfor your two primers.', 'Salt-corrected, with the hairpin and dimer check'));
  await go('#tm');
  await set('#tm-f', 'GCTAGCTAGCTAGCTAGCTA');
  await set('#tm-r', 'TTACGCTAGCTAGCTAGCTA');
  await app().locator('#tm-out').first().scrollIntoViewIfNeeded();
  await wait(2200);

  // 4 - the PCR program
  await page.evaluate(() => window.cap('The whole PCR program.', 'From the annealing temperature and the product length'));
  await go('#pcr');
  await set('#pc-ta', '63');
  await set('#pc-len', '1200');
  await app().locator('#pc-out').scrollIntoViewIfNeeded();
  await wait(2300);

  // 5 - BCA, duplicates and dilutions
  await page.evaluate(() => window.cap('BCA, in duplicate.', 'Curve fitted, dilutions undone, real concentrations out'));
  await go('#bca');
  await app().locator('[data-act="example"]').click();
  await wait(700);
  await app().locator('#bc-svg').scrollIntoViewIfNeeded();
  await wait(2300);

  // 6 - the point of the whole thing. The service worker must really be holding the app.
  const cached = await page.evaluate(async () => {
    const w = document.getElementById('app').contentWindow;
    const r = await w.navigator.serviceWorker.getRegistration();
    const keys = await w.caches.keys();
    const c = await w.caches.open(keys[0]);
    return (r && r.active) ? (await c.keys()).length : 0;
  });
  if (!cached) throw new Error('the app is not cached offline yet - not filming the offline claim');
  console.log('files held offline before the cut:', cached);

  await page.evaluate(() => window.cap('Now the useful part.', 'Watch the connection'));
  await page.evaluate(() => { const w = document.getElementById('app').contentWindow; w.location.hash = '#conc'; w.scrollTo(0, 0); });
  await wait(1500);
  await ctx.setOffline(true);                            // really offline, not a graphic
  await page.evaluate(() => { window.flash(); window.net(); });
  await wait(1400);

  await page.evaluate(() => window.cap('No wifi. No signal.', 'Reloading the app with the network cut'));
  await wait(600);
  await page.evaluate(() => document.getElementById('app').contentWindow.location.reload());
  await wait(2600);

  // 7 - and it still calculates, offline
  await page.evaluate(() => window.cap('Still every calculator.', 'Still your numbers, still instant'));
  await app().locator('#cb-pre').selectOption({ label: 'Tris base — 121.14' });
  await set('#cb-vol', '250');
  await app().locator('#cb-out').scrollIntoViewIfNeeded();
  await wait(2500);

  // 8 - close
  await ctx.setOffline(false);
  await page.evaluate(() => { window.cap('Put it on your Home Screen.', 'Open the link, then Share → Add to Home Screen'); window.ending(); window.net(); });
  await go('#timers');
  await wait(3000);

  await page.close(); await ctx.close(); await b.close(); srv.close();
  const f = fs.readdirSync(OUT)[0];
  console.log('raw video:', path.join(OUT, f), (fs.statSync(path.join(OUT, f)).size / 1e6).toFixed(1), 'MB');
})();
