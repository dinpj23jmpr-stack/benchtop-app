/* Screenshots of one or more calculators: node tests/shot.js bca,timers [width] [height] [light|dark] */
const { chromium } = require('playwright');
const ids = (process.argv[2] || 'conc').split(','), w = +(process.argv[3] || 1280), h = +(process.argv[4] || 900), scheme = process.argv[5] || 'light';
const OUT = __dirname + '/shots/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  require('fs').mkdirSync(OUT, { recursive: true });
  for (const id of ids) {
    await p.goto('file://' + __dirname + '/../index.html#' + id); await p.reload(); await p.waitForTimeout(400);
    const f = `${OUT}${id}-${w}-${scheme}.png`; await p.screenshot({ path: f, fullPage: true }); console.log(f);
  }
  console.log(errs.length ? 'console errors: ' + errs.join(' | ') : 'no console errors');
  await b.close();
})();
