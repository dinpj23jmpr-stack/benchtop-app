/* qPCR: standard-curve efficiency, quantity of unknowns, relative expression (ΔΔCt) */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const NP = 7, NR = 3, NU = 4;
const CT0 = [[18.12, 18.2, 18.05], [21.5, 21.42, 21.58], [24.83, 24.9, 24.78], [28.2, 28.11, 28.3], [31.55, 31.7, 31.48], ['', '', ''], ['', '', '']];
const UNK = [['Sample 1', [22.9, 23.0, 22.85]], ['Sample 2', [26.4, 26.55, 26.3]], ['', ['', '', '']], ['', ['', '', '']]];
const SUPD = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = n => String(n).split('').map(c => SUPD[c] || c).join('');
const f2 = v => F(v, 3);
const BLUE = '#338ced', ORANGE = '#e76624';   // validated dark-surface categorical slots 1 and 2
let chartData = null, redraw = null;

const cell = (id, v, label) => `<input id="${id}" inputmode="decimal" value="${esc(v)}" autocomplete="off" spellcheck="false" aria-label="${esc(label)}">`;
const rd = id => { const v = B.n(id); B.mark(id, isFinite(v) || B.v(id).trim() === ''); return v; };
const readRow = (prefix, n) => { const a = []; for (let r = 0; r < n; r++) { const v = rd(`${prefix}${r}`); if (isFinite(v)) a.push(v); } return a; };

function drawCurve(svg, d) {
  const w = svg.clientWidth || 600, h = svg.clientHeight || 300;
  if (!d) { svg.innerHTML = ''; return; }
  const L = 48, R = 16, T = 34, Bm = 42, pw = w - L - R, ph = h - T - Bm;
  const xmin = d.xmin - 0.35, xmax = d.xmax + 0.35;
  const ymin = Math.floor(d.ymin - 1), ymax = Math.ceil(d.ymax + 1);
  const x = v => L + (v - xmin) / (xmax - xmin) * pw, y = v => T + (v - ymin) / (ymax - ymin) * ph;     // Ct increases downward as it does on a real amplification plot
  let s = '';
  B.niceTicks(ymin, ymax, 5).forEach(t => { s += `<line x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}" stroke="rgba(255,255,255,.12)"/><text x="${L - 7}" y="${y(t) + 4}" text-anchor="end">${t}</text>`; });
  for (let k = Math.ceil(xmin); k <= xmax; k += Math.max(1, Math.ceil((xmax - xmin) / (w < 480 ? 4 : 8)))) s += `<line x1="${x(k)}" x2="${x(k)}" y1="${T}" y2="${T + ph}" stroke="rgba(255,255,255,.07)"/><text x="${x(k)}" y="${T + ph + 17}" text-anchor="middle">10${sup(k)}</text>`;
  s += `<line x1="${L}" x2="${w - R}" y1="${T + ph}" y2="${T + ph}" stroke="rgba(255,255,255,.35)"/>`;
  s += `<text x="${L + pw / 2}" y="${h - 4}" text-anchor="middle">Quantity (log scale)</text><text transform="translate(12 ${T + ph / 2}) rotate(-90)" text-anchor="middle">Ct</text>`;
  s += `<line x1="${x(d.xmin)}" x2="${x(d.xmax)}" y1="${y(d.f(d.xmin))}" y2="${y(d.f(d.xmax))}" stroke="rgba(245,243,239,.7)" stroke-width="2"/>`;
  d.pts.forEach(p => { s += `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="4.5" fill="${BLUE}" style="stroke:var(--panel);stroke-width:2"><title>${F(Math.pow(10, p.x), 4)}: Ct ${p.y.toFixed(2)}</title></circle>`; });
  d.unk.forEach(u => { const cx = x(u.x), cy = y(u.y); s += `<path d="M${cx},${cy - 6.5} L${cx + 6.5},${cy} L${cx},${cy + 6.5} L${cx - 6.5},${cy} Z" fill="${u.inside ? ORANGE : 'none'}" stroke="${u.inside ? 'var(--panel)' : ORANGE}" stroke-width="${u.inside ? 2 : 1.6}"><title>${esc(u.name)}: Ct ${u.y.toFixed(2)} → ${F(Math.pow(10, u.x), 4)}${u.inside ? '' : ' (outside the curve)'}</title></path>`; });
  let lx = L;
  s += `<circle cx="${lx + 5}" cy="14" r="4.5" fill="${BLUE}"/><text x="${lx + 15}" y="18">Standards</text>`; lx += 92;
  s += `<line x1="${lx}" x2="${lx + 18}" y1="14" y2="14" stroke="rgba(245,243,239,.7)" stroke-width="2"/><text x="${lx + 24}" y="18">Fit</text>`; lx += 64;
  if (d.unk.length) s += `<path d="M${lx + 6},7.5 L${lx + 12.5},14 L${lx + 6},20.5 L${lx - .5},14 Z" fill="${ORANGE}"/><text x="${lx + 18}" y="18">${w < 480 ? 'Unknowns' : 'Unknown samples'}</text>`;
  svg.innerHTML = s;
}

B.tool({
  id: 'qpcr', group: 'DNA & PCR', title: 'qPCR analysis',
  blurb: 'Efficiency from a dilution-series standard curve, the quantity of unknown samples from their Ct, and relative expression by ΔΔCt.',
  kw: 'qpcr rt-qpcr real-time efficiency standard curve slope ct delta delta livak pfaffl fold change reference gene housekeeping expression dilution series',
  render(root) {
    const rows = Array.from({ length: NP }, (_, i) => `<tr id="qp-row${i}"><td class="name" data-l="Quantity" id="qp-ql${i}"></td>${Array.from({ length: NR }, (_, r) => `<td data-l="Ct ${r + 1}">${cell(`qp-ct${i}-${r}`, CT0[i][r], `Dilution ${i + 1}, Ct ${r + 1}`)}</td>`).join('')}<td class="num" data-l="Mean Ct" id="qp-m${i}"></td><td class="num" data-l="SD" id="qp-s${i}"></td></tr>`).join('');
    const unk = Array.from({ length: NU }, (_, i) => `<tr><td data-l="Sample"><input id="qp-un${i}" type="text" value="${esc(UNK[i][0])}" autocomplete="off" aria-label="Unknown ${i + 1} name"></td>${Array.from({ length: NR }, (_, r) => `<td data-l="Ct ${r + 1}">${cell(`qp-uc${i}-${r}`, UNK[i][1][r], `Unknown ${i + 1}, Ct ${r + 1}`)}</td>`).join('')}<td class="num" data-l="Quantity" id="qp-uq${i}"></td></tr>`).join('');
    const grp = (id, label, vals) => `<tr><td class="name" data-l="Group">${label}</td>${vals.map((v, r) => `<td data-l="Ct ${r + 1}">${cell(`${id}${r}`, v, `${label}, Ct ${r + 1}`)}</td>`).join('')}<td class="num" data-l="Mean" id="${id}m"></td></tr>`;
    root.innerHTML = `<div class="grid">
    ${B.card('Standard curve: efficiency', `<div class="row r3">${B.f('qp-q0', 'Highest quantity', '100000', { hint: 'Copies, ng, or any unit' })}${B.f('qp-df', 'Dilution factor between points', '10')}${B.sel('qp-n', 'Points in the series', [3, 4, 5, 6, 7].map(n => [String(n), String(n)]), '5')}</div>
      <p class="note warn" id="qp-ex"></p>
      <div class="scroll"><table class="stack dense"><thead><tr><th>Quantity</th><th>Ct 1</th><th>Ct 2</th><th>Ct 3</th><th class="num">Mean Ct</th><th class="num">SD</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="out" id="qp-out" aria-live="polite"><div id="qp-s"></div><svg class="chart panelsvg" id="qp-svg" style="height:300px" role="img" aria-label="Ct against log quantity with the fitted line"></svg></div>`, { cls: 'wide', sub: 'Use at least three replicates and five dilutions. Efficiency E = 10^(−1/slope) − 1; a slope of −3.32 is 100 %.' })}
    ${B.card('Quantity of unknown samples', `<div class="scroll"><table class="stack dense"><thead><tr><th>Sample</th><th>Ct 1</th><th>Ct 2</th><th>Ct 3</th><th class="num">Quantity</th></tr></thead><tbody>${unk}</tbody></table></div>
      <p class="note mut" id="qp-un"></p>`, { cls: 'wide', sub: 'Read from the standard curve above, in the same unit as your standards. Samples outside the standard range are extrapolations.' })}
    ${B.card('Relative expression (ΔΔCt)', `<div class="scroll"><table class="stack dense"><thead><tr><th>Group</th><th>Ct 1</th><th>Ct 2</th><th>Ct 3</th><th class="num">Mean</th></tr></thead><tbody>
        ${grp('qp-a', 'Control · target gene', [24.8, 24.9, 24.7])}${grp('qp-b', 'Control · reference gene', [18.2, 18.15, 18.25])}${grp('qp-c', 'Treated · target gene', [22.9, 23.0, 22.8])}${grp('qp-d', 'Treated · reference gene', [18.3, 18.25, 18.35])}</tbody></table></div>
      <div class="row r2">${B.f('qp-et', 'Target efficiency (%)', '100', { hint: 'From the standard curve above or your primer validation' })}${B.f('qp-er', 'Reference efficiency (%)', '100')}</div>
      <div class="out" id="qp-dd" aria-live="polite"></div>`, { cls: 'wide', sub: 'Fold change of the target in the treated group relative to control, normalised to the reference gene. With both efficiencies at 100 % this is the Livak 2^−ΔΔCt method; otherwise Pfaffl.' })}
    </div>`;
    redraw = B.chart(B.el('qp-svg'), () => drawCurve(B.el('qp-svg'), chartData));
    return () => {
      /* ── standard curve ── */
      const q0 = B.n('qp-q0'), df = B.n('qp-df'), np = +B.v('qp-n') || 5;
      B.check(['qp-q0', 'qp-df']);
      const levels = [], all = [], ctl = [];
      for (let i = 0; i < NP; i++) {
        const row = B.el('qp-row' + i); row.hidden = i >= np;
        const q = q0 / Math.pow(df, i), cts = readRow(`qp-ct${i}-`, NR);
        B.el('qp-ql' + i).textContent = isFinite(q) ? F(q, 4) : '—';
        B.el('qp-m' + i).textContent = cts.length ? M.mean(cts).toFixed(2) : '';
        B.el('qp-s' + i).textContent = cts.length > 1 ? M.sd(cts).toFixed(2) : '';
        if (i < np && cts.length && q > 0 && df > 1) { levels.push({ x: Math.log10(q), y: M.mean(cts), sd: cts.length > 1 ? M.sd(cts) : NaN }); cts.forEach(c => { all.push(Math.log10(q)); ctl.push(c); }); }
      }
      const isEx = CT0.slice(0, 5).every((r, i) => r.every((v, k) => B.n(`qp-ct${i}-${k}`) === v)) && B.v('qp-q0') === '100000' && B.v('qp-df') === '10';
      B.html('qp-ex', isEx ? '<b>Example Ct values are loaded</b> (made-up numbers). Replace them with yours.' : ''); B.el('qp-ex').hidden = !isEx;
      const fit = levels.length >= 3 && df > 1 ? M.qpcrEfficiency(all, ctl) : null;
      let model = null;
      if (!fit || !isFinite(fit.slope) || fit.slope >= 0) {
        B.html('qp-s', B.note(levels.length < 3 ? 'Enter Ct values for at least three dilutions, with a dilution factor above 1.' : 'The slope is not negative. Check that Ct rises as the template is diluted.', 'mut'));
        chartData = null; redraw();
      } else {
        model = fit;
        const E = fit.E * 100, fl = [];
        if (E >= 90 && E <= 110) fl.push(B.flag('ok', `Efficiency ${E.toFixed(1)} % is inside the accepted 90–110 % range.`));
        else if (E > 110) fl.push(B.flag('warn', `Efficiency ${E.toFixed(1)} % is above 110 %: usually inhibition in the most concentrated points, pipetting error, or primer-dimers.`));
        else fl.push(B.flag('warn', `Efficiency ${E.toFixed(1)} % is below 90 %: re-design the primers or optimise the annealing temperature and primer concentration.`));
        fl.push(fit.r2 >= 0.98 ? B.flag('ok', `R² ${fit.r2.toFixed(4)}: the points follow a straight line.`) : B.flag('warn', `R² ${fit.r2.toFixed(4)} is below 0.98: check for an outlying point.`));
        const sdBad = levels.filter(l => l.sd > 0.3); if (sdBad.length) fl.push(B.flag('warn', 'Replicate Ct values differ by more than 0.3 cycles at some points.'));
        let h = B.big('Efficiency', E.toFixed(1), '%', `<span>Slope ${fit.slope.toFixed(3)} · intercept ${fit.intercept.toFixed(2)} · R² ${fit.r2.toFixed(4)}</span>`);
        h += '<hr>' + B.kv([['Amplification factor per cycle', (1 + fit.E).toFixed(3), '×'], ['Ct at 1 unit', fit.intercept.toFixed(2)], ['Ct at the lowest standard', Math.max(...levels.map(l => l.y)).toFixed(1)]]);
        h += `<ul class="fls">${fl.join('')}</ul>`;
        B.html('qp-s', h);
        const xs = levels.map(l => l.x), ys = levels.map(l => l.y);
        chartData = { f: x => fit.intercept + fit.slope * x, pts: levels, xmin: Math.min(...xs), xmax: Math.max(...xs), ymin: Math.min(...ys), ymax: Math.max(...ys), unk: [] };
      }
      /* ── unknowns ── */
      let nUnk = 0;
      for (let i = 0; i < NU; i++) {
        const cts = readRow(`qp-uc${i}-`, NR), out = B.el('qp-uq' + i);
        if (!cts.length || !model) { out.textContent = ''; continue; }
        const mean = M.mean(cts), lx = (mean - model.intercept) / model.slope, inside = chartData && lx >= chartData.xmin - 1e-9 && lx <= chartData.xmax + 1e-9;
        out.innerHTML = `${F(Math.pow(10, lx), 4)}${inside ? '' : ' <span class="tag w">extrapolated</span>'}`;
        if (chartData) { chartData.unk.push({ x: lx, y: mean, inside, name: B.v('qp-un' + i).trim() || 'Unknown ' + (i + 1) }); nUnk++; }
      }
      B.html('qp-un', model ? (nUnk ? '' : 'Type Ct values for your unknown samples above.') : 'The standard curve is needed first.');
      if (chartData) {
        const ys = [...chartData.pts.map(p => p.y), ...chartData.unk.map(u => u.y)], xs = [...chartData.pts.map(p => p.x), ...chartData.unk.map(u => u.x)];
        chartData.ymin = Math.min(...ys); chartData.ymax = Math.max(...ys); chartData.xmin = Math.min(...xs); chartData.xmax = Math.max(...xs);
        chartData.f = x => model.intercept + model.slope * x;
        redraw();
      }
      /* ── ΔΔCt ── */
      {
        const grp = id => { const v = readRow(id, NR); const m = v.length ? M.mean(v) : NaN; B.el(id + 'm').textContent = isFinite(m) ? m.toFixed(2) : ''; return { v, m, sd: v.length > 1 ? M.sd(v) : NaN }; };
        const a = grp('qp-a'), b = grp('qp-b'), c = grp('qp-c'), d = grp('qp-d');
        const Et = B.n('qp-et') / 100 + 1, Er = B.n('qp-er') / 100 + 1; B.check(['qp-et', 'qp-er']);
        if (![a, b, c, d].every(x => isFinite(x.m))) B.html('qp-dd', B.note('Enter Ct values for all four groups.', 'mut'));
        else {
          const dCtC = a.m - b.m, dCtT = c.m - d.m, ddCt = dCtT - dCtC;
          const sdd = Math.sqrt([a, b, c, d].reduce((s, x) => s + (isFinite(x.sd) ? x.sd * x.sd : 0), 0));
          const livak = Math.pow(2, -ddCt);
          const effOk = Et > 1 && Er > 1, std = !effOk || (Math.abs(Et - 2) < 1e-6 && Math.abs(Er - 2) < 1e-6);
          const pfaffl = effOk ? Math.pow(Et, a.m - c.m) / Math.pow(Er, b.m - d.m) : NaN;
          const fold = std ? livak : pfaffl;
          let h = B.big('Fold change', F(fold, 3), '×', `<span>${std ? 'Livak 2^−ΔΔCt' : 'Pfaffl, with your efficiencies'} · treated vs control · log₂ = ${f2(Math.log2(fold))}</span>`);
          h += '<hr>' + B.kv([['ΔCt control', f2(dCtC)], ['ΔCt treated', f2(dCtT)], ['ΔΔCt', f2(ddCt)], ...(isFinite(sdd) && sdd > 0 ? [['Range (± 1 SD of Ct)', `${F(Math.pow(2, -(ddCt + sdd)), 3)} – ${F(Math.pow(2, -(ddCt - sdd)), 3)}`, '×']] : [])]);
          if (!std) h += `<p>Livak (assuming 100 %) would give ${F(livak, 3)}×.</p>`;
          h += fold >= 1 ? '' : `<p>The target is lower in the treated group: ${F(1 / fold, 3)}-fold down.</p>`;
          h += Math.abs(Math.log2(fold)) < 1 ? B.note('Changes smaller than 2-fold are hard to separate from noise with three replicates. Use more biological replicates.', 'mut') : '';
          B.html('qp-dd', h);
        }
      }
    };
  }
});
})(window);
