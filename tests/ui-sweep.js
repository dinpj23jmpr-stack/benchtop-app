/* Opens every calculator at three widths in light and dark, and reports any horizontal
   overflow or console error. Needs playwright. Run: node tests/ui-sweep.js [file-url] */
const { chromium } = require('playwright');
const TARGET = process.argv[2] || 'file:///home/user/benchtop/index.html';
const IDS = ['conc','dilute','buffers','tm','pcr','seq','digest','ligation','na','qpcr','bca','protein','cells','rcf','timers'];
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const scheme of ['light', 'dark']) for (const w of [390, 720, 1280]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); });
    p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await p.goto(TARGET); await p.evaluate(() => localStorage.clear());
    for (const id of IDS) {
      await p.goto(TARGET + '#' + id); await p.reload(); await p.waitForTimeout(250);
      const r = await p.evaluate(() => {
        const vw = document.documentElement.clientWidth, over = [];
        document.querySelectorAll('main *').forEach(e => {
          const bx = e.getBoundingClientRect();
          if (!bx.width || e.closest('[hidden]') || e.closest('.scroll') || e.closest('svg')) return;
          if (bx.right > vw + 1 || bx.left < -1) over.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' r=' + Math.round(bx.right));
        });
        return { sw: document.documentElement.scrollWidth, vw, over: over.slice(0, 4) };
      });
      if (r.sw > r.vw + 1 || r.over.length) { bad++; console.log(`${scheme} ${w} #${id}: scrollWidth ${r.sw} > ${r.vw}`, r.over.join(' ; ')); }
    }
    if (errs.length) { bad++; console.log(scheme, w, 'CONSOLE', [...new Set(errs)].slice(0, 5)); }
    await ctx.close();
  }
  console.log(bad ? bad + ' problem(s)' : 'no overflow or console problems: 15 tools x 3 widths x 2 schemes');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
