/* Cells and cultures: hemocytometer, seeding, OD600, growth rate, CFU, transformation efficiency */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt;
const f3 = v => F(v, 3);
const EXPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => [String(k), k ? `10⁻${'¹²³⁴⁵⁶⁷⁸⁹'[k - 1]}` : 'undiluted']);

B.tool({
  id: 'cells', group: 'Cells & bench', title: 'Cells & cultures',
  blurb: 'Hemocytometer counts and viability, seeding volumes, bacterial OD₆₀₀ conversions, growth rate, colony counts and transformation efficiency.',
  kw: 'hemocytometer neubauer trypan viability seeding plate cells per ml od600 growth doubling time cfu colony transformation efficiency competent e. coli culture inoculate',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('Count cells (hemocytometer)', `<div class="row r4" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr))">${[0, 1, 2, 3].map(i => B.f('ce-c' + i, 'Live, square ' + (i + 1), ['52', '47', '58', '49'][i])).join('')}</div>
      <div class="row r3">${B.f('ce-dead', 'Dead cells (total, same squares)', '9', { hint: 'Blue with trypan blue. Blank = not counted' })}${B.f('ce-df', 'Dilution factor', '2', { hint: '2 for a 1:1 mix with trypan blue' })}${B.f('ce-vol', 'Suspension volume (mL)', '10')}</div>
      <div class="out" id="ce-out" aria-live="polite"></div>`, { cls: 'wide', sub: 'Count the large corner squares (1 mm × 1 mm × 0.1 mm = 0.1 µL each). Cells per mL = mean per square × dilution × 10⁴.' })}
    ${B.card('Seed cells', `<div class="row">${B.f('ce-cc', 'Live cells/mL', '', { hint: 'Blank = the count above' })}${B.f('ce-tg', 'Cells per well or dish', '200000')}${B.f('ce-nw', 'Wells or dishes', '6')}${B.f('ce-vw', 'Medium per well (mL)', '2')}${B.f('ce-ov', 'Extra (%)', '10')}</div>
      <div class="out" id="ce-sout" aria-live="polite"></div>`, { cls: 'wide' })}
    ${B.card('Bacteria: OD₆₀₀ to cells/mL', `<div class="row r3">${B.f('ce-od', 'OD₆₀₀ reading', '0.45')}${B.f('ce-odd', 'Dilution before reading', '1')}${B.f('ce-odf', 'Cells/mL per OD₆₀₀ = 1', '8e8', { hint: 'About 8×10⁸ for E. coli; calibrate for your strain and instrument' })}</div>
      <div class="out" id="ce-odo" aria-live="polite"></div>`)}
    ${B.card('Dilute a culture to a target OD₆₀₀', `<div class="row r3">${B.f('ce-do', 'Culture OD₆₀₀', '2.5')}${B.f('ce-dt', 'Target OD₆₀₀', '0.05')}${B.f('ce-dv', 'Final volume (mL)', '50')}</div>
      <div class="out" id="ce-dout" aria-live="polite"></div>`)}
    ${B.card('Growth rate and doubling time', `<div class="row r3">${B.f('ce-g0', 'Start OD₆₀₀ (or count)', '0.05')}${B.f('ce-g1', 'End OD₆₀₀ (or count)', '0.8')}${B.vu('ce-gt', 'Time between', '120', ['min', 'h'], 'min')}</div>
      <div class="out" id="ce-gout" aria-live="polite"></div>`, { sub: 'Use readings from the exponential phase, where the culture is still growing at a constant rate.' })}
    ${B.card('Colony counts: CFU/mL', `<div class="row r3">${B.f('ce-n', 'Colonies counted', '84')}${B.sel('ce-x', 'Dilution plated', EXPS, '6')}${B.f('ce-pv', 'Volume plated (µL)', '100')}</div>
      <div class="out" id="ce-fout" aria-live="polite"></div>`)}
    ${B.card('Transformation efficiency', `<div class="row r2">${B.f('ce-tn', 'Colonies on the plate', '250')}${B.vu('ce-td', 'DNA in the transformation', '100', ['pg', 'ng', 'µg'], 'pg')}</div>
      <div class="row r2">${B.f('ce-tv', 'Total volume after recovery (µL)', '1000', { hint: 'Cells + DNA + recovery medium' })}${B.f('ce-tp', 'Volume plated (µL)', '100')}</div>
      <div class="out" id="ce-teout" aria-live="polite"></div>`, { sub: 'Efficiency = colonies ÷ µg of DNA that was on the plate. A control plasmid such as pUC19 is the usual test.' })}
    </div>`;
    return () => {
      /* hemocytometer */
      const live = [0, 1, 2, 3].map(i => B.n('ce-c' + i)).filter(v => isFinite(v) && v >= 0);
      [0, 1, 2, 3].forEach(i => B.mark('ce-c' + i, isFinite(B.n('ce-c' + i)) || B.v('ce-c' + i).trim() === ''));
      const dead = isFinite(B.n('ce-dead')) ? B.n('ce-dead') : 0, df = B.n('ce-df'), V = B.n('ce-vol');
      let liveConc = NaN;
      if (!live.length || !(df > 0)) B.html('ce-out', B.note('Enter the counts for at least one square, and the dilution factor.', 'mut'));
      else {
        const nSq = live.length, tot = live.reduce((a, b) => a + b, 0), mean = tot / nSq;
        liveConc = mean * df * 1e4;
        const deadConc = dead / nSq * df * 1e4, via = tot + dead > 0 ? tot / (tot + dead) * 100 : NaN;
        let h = B.big('Live cells', F(liveConc, 4), 'cells/mL', `<span>${F(mean, 3)} per square on average · ${nSq} square${nSq > 1 ? 's' : ''} counted</span>`);
        const kv = [['Viability', isFinite(via) && dead > 0 ? via.toFixed(1) : '—', isFinite(via) && dead > 0 ? '%' : ''], ['Total cells', F(liveConc + deadConc, 4), '/mL']];
        if (V > 0) kv.push(['Live cells in suspension', F(liveConc * V, 4)]);
        kv.push(['Counting error (≈)', '± ' + (100 / Math.sqrt(tot + dead)).toFixed(0), '%']);
        h += '<hr>' + B.kv(kv);
        const fl = [];
        if (mean < 20) fl.push(B.flag('warn', `Only ${f3(mean)} cells per square: the count is imprecise. Count more squares or concentrate the sample.`));
        else if (mean > 100) fl.push(B.flag('warn', `${f3(mean)} cells per square is crowded and hard to count. Dilute the sample and count again.`));
        else fl.push(B.flag('ok', `${f3(mean)} cells per square is in the comfortable 20–100 range.`));
        if (isFinite(via) && dead > 0 && via < 90) fl.push(B.flag('warn', `Viability ${via.toFixed(0)} % is low. Many protocols want over 90 % before an experiment.`));
        const sd = live.length > 1 ? M.sd(live) : NaN;
        if (isFinite(sd) && sd / mean > 0.25) fl.push(B.flag('warn', 'The squares differ by more than 25 %. Mix the suspension well and reload the chamber.'));
        h += `<ul class="fls">${fl.join('')}</ul>`;
        B.html('ce-out', h);
      }
      /* seeding */
      {
        const cc = isFinite(B.n('ce-cc')) && B.n('ce-cc') > 0 ? B.n('ce-cc') : liveConc, tg = B.n('ce-tg'), nw = B.n('ce-nw'), vw = B.n('ce-vw'), ov = isFinite(B.n('ce-ov')) ? B.n('ce-ov') : 0;
        B.check(['ce-cc', 'ce-tg', 'ce-nw', 'ce-vw', 'ce-ov']);
        if (!(cc > 0) || !(tg > 0) || !(nw > 0) || !(vw > 0)) B.html('ce-sout', B.note('Needs a cell concentration (from the count or typed in), cells per well, the number of wells and the volume per well.', 'mut'));
        else {
          const per = tg / cc * 1000, med = vw * 1000 - per, k = nw * (1 + ov / 100);
          let h = B.big('Cell suspension per well', f3(per), 'µL', `<span>${F(tg, 4)} cells from ${F(cc, 4)} cells/mL</span>`);
          h += '<hr>' + B.kv([['Medium per well', med >= 0 ? f3(med) : '—', med >= 0 ? 'µL' : ''], ['Total suspension', f3(per * k / 1000), 'mL'], ['Total medium', med >= 0 ? f3(med * k / 1000) : '—', med >= 0 ? 'mL' : ''], ['Total cells needed', F(tg * k, 4)]]);
          h += med < 0 ? B.note(`The cell suspension alone (${f3(per)} µL) is more than the ${F(vw * 1000, 4)} µL well volume. Concentrate the cells first (spin down and resuspend in less medium).`, 'warn') : (per < 10 ? B.note('Less than 10 µL per well is hard to pipette accurately: dilute the cell suspension first.', 'warn') : '');
          B.html('ce-sout', h);
        }
      }
      /* OD → cells */
      {
        const od = B.n('ce-od'), dd = B.n('ce-odd'), fac = B.n('ce-odf');
        if (!B.check(['ce-od', 'ce-odd', 'ce-odf']) || !(od >= 0) || !(dd > 0) || !(fac > 0)) B.html('ce-odo', '');
        else {
          const odTrue = od * dd, c = odTrue * fac;
          let h = B.big('Cells', F(c, 4), 'cells/mL', `<span>OD₆₀₀ ${f3(odTrue)} × ${F(fac, 3)}</span>`);
          if (od > 0.8 && dd === 1) h += B.note('Above OD₆₀₀ 0.8 most spectrophotometers stop being linear. Dilute the culture before reading and enter the dilution.', 'warn');
          B.html('ce-odo', h);
        }
      }
      /* dilute to OD */
      {
        const a = B.n('ce-do'), t = B.n('ce-dt'), v = B.n('ce-dv');
        if (!B.check(['ce-do', 'ce-dt', 'ce-dv']) || !(a > 0) || !(t > 0) || !(v > 0)) B.html('ce-dout', '');
        else if (t > a) B.html('ce-dout', B.note('The target is higher than the culture: it has to be concentrated, not diluted.', 'warn'));
        else { const vc = t * v / a; B.html('ce-dout', B.big('Add culture', f3(vc), 'mL', `<span>${f3(vc * 1000)} µL · ${f3(a / t)}× dilution</span>`) + '<hr>' + B.kv([['Fresh medium', f3(v - vc), 'mL'], ['Final', f3(v), 'mL at OD₆₀₀ ' + F(t, 3)]])); }
      }
      /* growth */
      {
        const a = B.n('ce-g0'), b = B.n('ce-g1'), tt = B.nu('ce-gt', { min: 1, h: 60 });
        if (!B.check(['ce-g0', 'ce-g1', 'ce-gt']) || !(a > 0) || !(b > 0) || !(tt > 0)) B.html('ce-gout', '');
        else if (b <= a) B.html('ce-gout', B.note('The end value is not higher than the start, so there is no growth to calculate.', 'warn'));
        else {
          const td = M.doublingTime(a, b, tt);       // minutes
          B.html('ce-gout', B.big('Doubling time', f3(td), 'min', `<span>${f3(td / 60)} h</span>`) + '<hr>' + B.kv([['Growth rate μ', f3(Math.log(2) / td * 60), 'per hour'], ['Generations', f3(Math.log2(b / a))], ['Fold increase', F(b / a, 4), '×']]));
        }
      }
      /* CFU */
      {
        const n = B.n('ce-n'), k = +B.v('ce-x'), pv = B.n('ce-pv');
        if (!B.check(['ce-n', 'ce-pv']) || !(n >= 0) || !(pv > 0)) B.html('ce-fout', '');
        else {
          const cfu = n / (pv / 1000) * Math.pow(10, k);
          let h = B.big('Concentration', F(cfu, 4), 'CFU/mL', `<span>${F(n, 4)} colonies from ${F(pv, 4)} µL of ${k ? '10⁻' + k : 'undiluted'}</span>`);
          h += n < 30 ? B.note('Fewer than 30 colonies: the count is imprecise. Plate a less diluted sample if you can.', 'warn') : n > 300 ? B.note('More than 300 colonies: the plate is crowded and counts run low. Plate a more diluted sample.', 'warn') : B.note('30–300 colonies is the usual countable range.', 'mut');
          B.html('ce-fout', h);
        }
      }
      /* transformation efficiency */
      {
        const n = B.n('ce-tn'), ng = B.nu('ce-td', { pg: 1e-3, ng: 1, 'µg': 1e3 }), tv = B.n('ce-tv'), tp = B.n('ce-tp');
        if (!B.check(['ce-tn', 'ce-td', 'ce-tv', 'ce-tp']) || !(n >= 0) || !(ng > 0) || !(tv > 0) || !(tp > 0)) B.html('ce-teout', '');
        else if (tp > tv) B.html('ce-teout', B.note('The volume plated cannot be larger than the total volume.', 'warn'));
        else {
          const plated = ng * tp / tv, eff = n / (plated / 1000);
          let h = B.big('Efficiency', F(eff, 3), 'CFU/µg', `<span>${F(plated * 1000, 3)} pg of DNA was on the plate</span>`);
          h += eff >= 1e9 ? B.note('Above 10⁹ CFU/µg: very high-efficiency competent cells.', 'mut') : eff >= 1e8 ? B.note('10⁸–10⁹ CFU/µg: good for routine cloning.', 'mut') : eff >= 1e6 ? B.note('10⁶–10⁸ CFU/µg: fine for plasmid re-transformation; low for libraries or ligations.', 'mut') : B.note('Below 10⁶ CFU/µg: low. Check the cells, the heat shock or electroporation, and the DNA.', 'warn');
          B.html('ce-teout', h);
        }
      }
    };
  }
});
})(window);
