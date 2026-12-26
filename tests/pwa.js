/* Serves the app over http under a sub-path (as GitHub Pages would), then checks:
   manifest parses, the service worker installs, and a reload with the network cut still works. */
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = process.argv[2] ? require('path').resolve(process.argv[2]) : require('path').join(__dirname, '..'), BASE = '/benchtop/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let offline = false, hits = 0;
const srv = http.createServer((req, res) => {
  if (offline) { res.socket.destroy(); return; }
  let p = decodeURI(req.url.split('?')[0]);
  if (!p.startsWith(BASE)) { res.writeHead(404); return res.end(); }
  p = p.slice(BASE.length) || 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
  hits++; res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
(async () => {
  await new Promise(r => srv.listen(8099, r));
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'allow' });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  const url = 'http://localhost:8099' + BASE;
  await p.goto(url + 'index.html#bca');
  const man = await p.evaluate(async () => { const r = await fetch(document.querySelector('link[rel=manifest]').href); const j = await r.json(); return { name: j.name, icons: j.icons.length, display: j.display, start: j.start_url, scope: j.scope }; });
  const reg = await p.evaluate(() => navigator.serviceWorker.ready.then(r => !!r.active).catch(e => 'FAILED ' + e.message));
  await p.waitForTimeout(1200);
  const cached = await p.evaluate(async () => { const c = await caches.open('benchtop-v2'); return (await c.keys()).length; });
  offline = true; const before = hits;
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(800);
  const off = await p.evaluate(() => ({ tools: document.querySelectorAll('nav button.nb').length, title: document.title, fonts: [...document.fonts].filter(f => f.status === 'loaded').length }));
  const iosIcon = await p.evaluate(() => document.querySelector('link[rel=apple-touch-icon]')?.href || '');
  console.log(JSON.stringify({ manifest: man, swActive: reg, cachedFiles: cached, offlineReload: off, networkHitsWhileOffline: hits - before, iosIcon: iosIcon.split('/').pop(), consoleErrors: errs }, null, 1));
  await b.close(); srv.close();
})();
