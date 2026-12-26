/* DNA / RNA quantity: absorbance, mass ↔ moles ↔ copies */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt;
const TYPES = [['ds', 'dsDNA · 50'], ['ss', 'ssDNA / oligo · 33'], ['rna', 'RNA · 40']];
const FACTOR = { ds: 50, ss: 33, rna: 40 }, PER = { ds: M.BP_MW, ss: M.NT_MW.ssDNA, rna: M.NT_MW.RNA };
const MOL = [['ds', 'dsDNA (bp)'], ['ss', 'ssDNA (nt)'], ['rna', 'RNA (nt)']];

B.tool({
  id: 'na', group: 'DNA & PCR', title: 'DNA & RNA quantity',
  blurb: 'Concentration and purity from A₂₆₀ readings, and conversion between ng, pmol, copy number and nM for a fragment of known length.',
  kw: 'a260 nanodrop absorbance purity 260/280 260/230 copies pmol ng nanomolar plasmid standard qpcr',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('From absorbance', `<div class="row r2">${B.sel('na-t', 'Nucleic acid (µg/mL per A₂₆₀)', TYPES, 'ds')}${B.f('na-a', 'A₂₆₀', '0.42')}</div>
      <div class="row">${B.f('na-l', 'Path length (cm)', '1')}${B.f('na-d', 'Dilution factor', '10')}${B.f('na-r1', 'A₂₆₀/A₂₈₀ (optional)', '1.86')}${B.f('na-r2', 'A₂₆₀/A₂₃₀ (optional)', '2.05')}</div>
      <div class="row r2">${B.f('na-w', 'Amount wanted (ng)', '500')}<div></div></div>
      <div class="out" id="na-out" aria-live="polite"></div>`, { sub: 'Use the dilution factor if you diluted the sample before reading. Spectrophotometer microvolume readings are usually normalised to 1 cm.' })}
    ${B.card('Mass, moles and copies', `<div class="row r2">${B.sel('nb-t', 'Molecule', MOL, 'ds')}${B.f('nb-len', 'Length', '4000')}</div>
      <div class="row r2">${B.sel('nb-by', 'You know', [['ng', 'Mass (ng)'], ['pmol', 'Amount (pmol)'], ['cop', 'Copy number'], ['conc', 'Concentration (ng/µL)'], ['nM', 'Concentration (nM)']], 'ng')}${B.f('nb-v', 'Value', '10')}</div>
      <div class="out" id="nb-out" aria-live="polite"></div>`, { sub: 'dsDNA 660 g/mol per bp, ssDNA 330, RNA 340 g/mol per nucleotide.' })}
    </div>`;
    return () => {
      {
        const t = B.v('na-t'), a = B.n('na-a'), l = B.n('na-l'), d = B.n('na-d'), w = B.n('na-w');
        if (!B.check(['na-a', 'na-l', 'na-d']) || !(l > 0) || !(d > 0)) B.html('na-out', '');
        else {
          const c = a * FACTOR[t] * d / l;             // µg/mL = ng/µL
          let h = B.big('Concentration', F(c, 4), 'ng/µL', `<span>${F(c, 4)} µg/mL</span>`);
          if (w > 0 && c > 0) h += '<hr>' + B.kv([['Volume for ' + F(w, 4) + ' ng', F(w / c, 4), 'µL', 'hl']]);
          const r1 = B.n('na-r1'), r2 = B.n('na-r2'), fl = [];
          const want1 = t === 'rna' ? 2.0 : 1.8;
          if (isFinite(r1)) fl.push(Math.abs(r1 - want1) <= 0.15 ? B.flag('ok', `A₂₆₀/A₂₈₀ ${F(r1, 3)} — clean (${t === 'rna' ? 'pure RNA ≈ 2.0' : 'pure DNA ≈ 1.8'}).`) : r1 < want1 ? B.flag('warn', `A₂₆₀/A₂₈₀ ${F(r1, 3)} is low — protein or phenol carry-over.`) : B.flag('warn', `A₂₆₀/A₂₈₀ ${F(r1, 3)} is high — possible RNA contamination or a reading error.`));
          if (isFinite(r2)) fl.push(r2 >= 1.8 && r2 <= 2.3 ? B.flag('ok', `A₂₆₀/A₂₃₀ ${F(r2, 3)} — clean (expect 2.0–2.2).`) : B.flag('warn', `A₂₆₀/A₂₃₀ ${F(r2, 3)} — salt, guanidine, EDTA or carbohydrate may be present.`));
          if (a < 0.05 || a > 1.5) fl.push(B.flag('warn', a < 0.05 ? 'A₂₆₀ below 0.05 is unreliable: concentrate the sample or use a fluorescence assay.' : 'A₂₆₀ above 1.5 is outside the linear range: dilute and read again.'));
          if (fl.length) h += `<ul class="fls">${fl.join('')}</ul>`;
          B.html('na-out', h);
        }
      }
      {
        const t = B.v('nb-t'), len = B.n('nb-len'), by = B.v('nb-by'), v = B.n('nb-v');
        if (!B.check(['nb-len', 'nb-v']) || !(len > 0) || !(v >= 0)) { B.html('nb-out', ''); return; }
        const mw = PER[t] * len;                      // g/mol
        let pmol, nM, ngPerUl, perUl = false;       // concentrations are reported per µL: 1 nM = 1 fmol/µL
        if (by === 'ng') pmol = v * 1000 / mw;
        else if (by === 'pmol') pmol = v;
        else if (by === 'cop') pmol = v / M.AVO * 1e12;
        else if (by === 'conc') { perUl = true; nM = v * 1e6 / mw; ngPerUl = v; pmol = nM / 1000; }
        else { perUl = true; nM = v; ngPerUl = v * mw / 1e6; pmol = nM / 1000; }
        const ng = pmol * mw / 1000, cop = pmol * 1e-12 * M.AVO;
        let h = perUl ? B.big('Concentration', F(nM, 4), 'nM', `<span>${F(ngPerUl, 4)} ng/µL · ${F(cop, 4)} copies per µL</span>`) : B.big('Copies', F(cop, 4), '', `<span>${F(ng, 4)} ng = ${F(pmol, 4)} pmol</span>`);
        h += '<hr>' + B.kv([['Mass' + (perUl ? ' per µL' : ''), F(ng, 4), 'ng'], ['Amount' + (perUl ? ' per µL' : ''), F(pmol * 1000, 4), 'fmol'], ...(perUl ? [['Copies per µL', F(cop, 4)]] : []), ['Molecular weight', F(mw, 6), 'g/mol']]);
        B.html('nb-out', h);
      }
    };
  }
});
})(window);
