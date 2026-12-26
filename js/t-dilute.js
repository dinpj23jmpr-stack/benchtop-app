/* Dilutions: C1V1=C2V2, ratios, serial series, several targets, percent solutions */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt;
// unit → [class, factor to class base]
const U = {
  'X': ['x', 1], 'M': ['m', 1], 'mM': ['m', 1e-3], 'µM': ['m', 1e-6], 'nM': ['m', 1e-9], 'pM': ['m', 1e-12],
  'mg/mL': ['g', 1], 'g/L': ['g', 1], 'µg/mL': ['g', 1e-3], 'ng/µL': ['g', 1e-3], 'µg/µL': ['g', 1], 'ng/mL': ['g', 1e-6], '% (w/v)': ['g', 10],
  '% (v/v)': ['p', 1], 'U/mL': ['u', 1], 'U/µL': ['u', 1000]
};
const CUN = [{ g: 'Fold (stock “X”)', items: ['X'] }, { g: 'Molar', items: ['M', 'mM', 'µM', 'nM', 'pM'] }, { g: 'Mass', items: ['mg/mL', 'µg/mL', 'ng/µL', 'µg/µL', 'ng/mL', 'g/L', '% (w/v)'] }, { g: 'Other', items: ['% (v/v)', 'U/mL', 'U/µL'] }];
const VU = ['L', 'mL', 'µL'];
const cb = (id) => B.n(id) * U[B.u(id)][1];
const cls = id => U[B.u(id)][0];
const setBest = (id, v, table, pref) => { const b = B.best(v, table, pref); B.el(id).value = F(b.v, 4).replace(/,/g, ''); B.el(id + '-u').value = b.u; };
const volStr = v => { const b = B.best(v, M.vol); return `${F(b.v, 3)} ${b.u}`; };
const ROWS = 6;

B.tool({
  id: 'dilute', group: 'Solutions', title: 'Dilutions',
  blurb: 'C₁V₁ = C₂V₂ for any unit, quick 1 : N ratios for antibodies, serial dilution tables, several working concentrations from one stock, and percent solutions.',
  kw: 'c1v1 stock working antibody serial fold X percent w/v v/v',
  render(root) {
    const ms = Array.from({ length: ROWS }, (_, i) => `<tr><td>${B.f('ms-c' + i, '', ['1', '0.5', '0.1', '0.01', '', ''][i], { attrs: 'aria-label="Target concentration ' + (i + 1) + '"' })}</td><td>${B.f('ms-v' + i, '', ['1', '1', '1', '1', '', ''][i], { attrs: 'aria-label="Volume ' + (i + 1) + ' in mL"' })}</td><td class="num" id="ms-s${i}"></td><td class="num" id="ms-d${i}"></td></tr>`).join('');
    root.innerHTML = `<div class="grid">
    ${B.card('C₁V₁ = C₂V₂', `<div class="row r2">${B.sel('dl-solve', 'Find', [['v1', 'Stock volume (V₁)'], ['c1', 'Stock concentration (C₁)'], ['c2', 'Final concentration (C₂)'], ['v2', 'Final volume (V₂)']], 'v1')}<div></div></div>
      <div class="row r2">${B.vu('dl-c1', 'Stock concentration C₁', '10', CUN, 'X')}${B.vu('dl-v1', 'Stock volume V₁', '', VU, 'mL')}${B.vu('dl-c2', 'Final concentration C₂', '1', CUN, 'X')}${B.vu('dl-v2', 'Final volume V₂', '50', VU, 'mL')}</div>
      <div class="out" id="dl-out" aria-live="polite"></div>`, { sub: 'Choose what to find; fill the other three. C₁ and C₂ can use different units of the same kind.' })}
    ${B.card('Ratio dilution (1 : N)', `<div class="row r2">${B.f('dr-n', 'Dilution 1 : N', '1000', { hint: 'Antibodies are usually quoted this way' })}${B.sel('dr-m', 'Meaning', [['tot', '1 part in N total'], ['plus', '1 part + N diluent']], 'tot', { hint: '1 : 1000 is 1 + 999 in the first form, 1 + 1000 in the second' })}</div>
      <div class="row r2">${B.vu('dr-v', 'Final volume', '10', VU, 'mL')}<div></div></div>
      <div class="out" id="dr-out" aria-live="polite"></div>`)}
    ${B.card('Serial dilution', `<div class="row">${B.vu('sd-c0', 'Starting concentration', '1', CUN, 'mg/mL')}${B.f('sd-df', 'Fold per step', '10')}${B.f('sd-n', 'Number of tubes', '6')}${B.vu('sd-vf', 'Volume per tube', '1000', ['µL', 'mL'], 'µL')}</div>
      ${B.chk('sd-st', 'Show the undiluted stock as tube 0', true)}
      <div class="out" id="sd-out" aria-live="polite"></div>`, { cls: 'wide', sub: 'Each tube receives (volume ÷ fold) from the tube before it and is topped up with diluent. Tube 1 is made from the stock.' })}
    ${B.card('Several concentrations from one stock', `<div class="row r2">${B.vu('ms-st', 'Stock concentration', '10', CUN, 'mM')}<div></div></div>
      <div class="scroll"><table><thead><tr><th>Wanted (same unit)</th><th>Final volume (mL)</th><th class="num">Stock (µL)</th><th class="num">Diluent (µL)</th></tr></thead><tbody>${ms}</tbody></table></div>
      <div class="out" id="ms-msg"></div>`)}
    ${B.card('Percent solutions', `<div class="row r3">${B.sel('ps-t', 'Type', [['wv', '% w/v'], ['vv', '% v/v']], 'wv')}${B.f('ps-p', 'Percent', '10')}${B.vu('ps-v', 'Final volume', '250', ['mL', 'L'], 'mL')}</div>
      <div class="out" id="ps-out" aria-live="polite"></div>`, { sub: 'w/v = grams per 100 mL (10 % SDS, 5 % milk powder). v/v = mL per 100 mL (50 % glycerol, 20 % methanol).' })}
    </div>`;
    return () => {
      /* C1V1 */
      {
        const solve = B.v('dl-solve');
        for (const k of ['c1', 'v1', 'c2', 'v2']) B.el('dl-' + k).disabled = B.el('dl-' + k + '-u').disabled = k === solve;
        const need = ['c1', 'v1', 'c2', 'v2'].filter(k => k !== solve).map(k => 'dl-' + k);
        if (!B.check(need)) B.html('dl-out', '');
        else if (cls('dl-c1') !== cls('dl-c2')) B.html('dl-out', B.note('C₁ and C₂ are different kinds of unit (for example molar and mass). Use matching units.', 'warn'));
        else {
          let c1 = cb('dl-c1'), c2 = cb('dl-c2'), v1 = B.nu('dl-v1', M.vol), v2 = B.nu('dl-v2', M.vol);
          if (solve === 'v1') v1 = c2 * v2 / c1; else if (solve === 'v2') v2 = c1 * v1 / c2; else if (solve === 'c1') c1 = c2 * v2 / v1; else c2 = c1 * v1 / v2;
          if (solve === 'v1') setBest('dl-v1', v1, M.vol, 'mL'); if (solve === 'v2') setBest('dl-v2', v2, M.vol, 'mL');
          if (solve === 'c1') B.el('dl-c1').value = F(c1 / U[B.u('dl-c1')][1], 4).replace(/,/g, '');
          if (solve === 'c2') B.el('dl-c2').value = F(c2 / U[B.u('dl-c2')][1], 4).replace(/,/g, '');
          const bad = !(isFinite(v1) && isFinite(v2) && isFinite(c1) && isFinite(c2) && v1 >= 0 && v2 >= 0);
          if (bad) B.html('dl-out', '');
          else {
            const dil = v2 - v1;
            let h = solve === 'v1' ? B.big('Take stock', F(B.best(v1, M.vol).v, 4), B.best(v1, M.vol).u) : solve === 'v2' ? B.big('Final volume', F(B.best(v2, M.vol).v, 4), B.best(v2, M.vol).u) : B.big(solve === 'c1' ? 'Stock concentration' : 'Final concentration', F(solve === 'c1' ? c1 / U[B.u('dl-c1')][1] : c2 / U[B.u('dl-c2')][1], 4), B.u('dl-' + solve));
            h += '<hr>' + B.kv([['Stock', volStr(v1), '', 'hl'], ['Diluent', dil >= 0 ? volStr(dil) : '—'], ['Final volume', volStr(v2)], ['Fold dilution', F(c1 / c2, 4) + '×']]);
            if (dil < -1e-12) h += B.note('The stock volume is larger than the final volume — the final concentration cannot be higher than the stock.', 'warn');
            else h += `<p>Add <strong>${volStr(v1)}</strong> of stock to <strong>${volStr(dil)}</strong> of diluent, mix.</p>`;
            B.html('dl-out', h);
          }
        }
      }
      /* ratio */
      {
        const n = B.n('dr-n'), ok = B.check(['dr-n', 'dr-v']) && n > 1;
        if (!ok) B.html('dr-out', ''); else {
          const tot = B.v('dr-m') === 'tot', V = B.nu('dr-v', M.vol), vs = tot ? V / n : V / (n + 1);
          let h = B.big(`1 : ${F(n, 5)}`, volStr(vs), 'stock', `<span>+ ${volStr(V - vs)} diluent = ${volStr(V)}</span>`);
          h += '<hr><table><thead><tr><th>Final volume</th><th class="num">Stock</th><th class="num">Diluent</th></tr></thead><tbody>' +
            [0.5, 1, 5, 10, 25, 50, 100].map(m => { const v = m * 1e-3, s = tot ? v / n : v / (n + 1); return `<tr><td>${m} mL</td><td class="num">${volStr(s)}</td><td class="num">${volStr(v - s)}</td></tr>`; }).join('') + '</tbody></table>';
          B.html('dr-out', h);
        }
      }
      /* serial */
      {
        const df = B.n('sd-df'), nt = Math.round(B.n('sd-n')), c0 = B.n('sd-c0'), vf = B.nu('sd-vf', { 'µL': 1e-6, 'mL': 1e-3 });
        if (!B.check(['sd-df', 'sd-n', 'sd-c0', 'sd-vf']) || !(df > 1) || !(nt >= 1) || nt > 20) B.html('sd-out', nt > 20 ? B.note('Up to 20 tubes.', 'warn') : '');
        else {
          const u = B.u('sd-c0'), cls0 = U[u][0], t = vf / df, dil = vf - t;
          const show = c => { if (cls0 === 'm') { const b = B.best(c * U[u][1], M.molar, u); return `${F(b.v, 4)} ${b.u}`; } return `${F(c, 4)} ${u}`; };
          let rows = '', dTot = 0, sTot = 0;
          if (B.on('sd-st')) rows += `<tr><td data-l="Tube">0</td><td data-l="Concentration">${show(c0)}</td><td colspan="2" class="mut" data-l="Transfer">undiluted stock</td></tr>`;
          for (let i = 1; i <= nt; i++) { dTot += dil; if (i === 1) sTot += t; rows += `<tr><td data-l="Tube">${i}</td><td data-l="Concentration"><b>${show(c0 / Math.pow(df, i))}</b></td><td data-l="Transfer">${F(t * 1e6, 4)} µL of ${i === 1 ? 'stock' : 'tube ' + (i - 1)}</td><td data-l="Diluent">${F(dil * 1e6, 4)} µL</td></tr>`; }
          B.html('sd-out', B.kv([['Final dilution', F(Math.pow(df, nt), 5) + '×', '', 'hl'], ['Diluent in total', volStr(dTot)], ['Stock used', volStr(sTot)], ['Transfer each step', F(t * 1e6, 4) + ' µL']]) +
            `<div class="scroll"><table class="stack"><thead><tr><th>Tube</th><th>Concentration</th><th>Transfer</th><th>Diluent</th></tr></thead><tbody>${rows}</tbody></table></div>` + `<div class="acts">${B.copyBtn('#sd-out')}</div>`);
        }
      }
      /* several targets */
      {
        const cs = B.n('ms-st') * 1, ok = B.check(['ms-st']) && cs > 0; let used = 0, bad = 0;
        for (let i = 0; i < ROWS; i++) {
          const c = B.n('ms-c' + i), v = B.n('ms-v' + i), s = B.el('ms-s' + i), d = B.el('ms-d' + i);
          if (ok && c > 0 && v > 0) { const vs = c / cs * v * 1000; s.textContent = c > cs ? '—' : F(vs, 4); d.textContent = c > cs ? 'above stock' : F(v * 1000 - vs, 4); if (c > cs) bad++; used++; } else { s.textContent = ''; d.textContent = ''; }
        }
        B.html('ms-msg', '');
        const e = B.el('ms-msg'); e.style.display = 'none';
        if (ok && bad) { e.style.display = ''; e.innerHTML = B.note('A wanted concentration is above the stock.', 'warn'); e.style.background = 'none'; e.style.padding = '0'; }
      }
      /* percent */
      {
        const p = B.n('ps-p'), V = B.nu('ps-v', { mL: 1, L: 1000 });
        if (!B.check(['ps-p', 'ps-v']) || !(p > 0)) B.html('ps-out', ''); else {
          const amt = p * V / 100;
          B.html('ps-out', B.big(B.v('ps-t') === 'wv' ? 'Weigh out' : 'Measure', B.v('ps-t') === 'wv' ? F(amt >= 1 ? amt : amt * 1000, 4) : F(amt, 4), B.v('ps-t') === 'wv' ? (amt >= 1 ? 'g' : 'mg') : 'mL', `<span>then add solvent to ${F(V, 4)} mL final volume</span>`));
        }
      }
    };
  }
});
})(window);
