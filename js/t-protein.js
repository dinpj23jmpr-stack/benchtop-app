/* Protein properties from a sequence, and concentration from A280 */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const LYZ = 'KVFGRCELAAAMKRHGLDNYRGYSLGNWVCAAKFESNFNTQATNRNTDGSTDYGILQINSRWWCNDGRTPGSRNLCNIPCSALLSSDITASVNCAKKIVSDGNGMNAWVAWRNRCKGTDVQAWIRGCRL';
const AA = 'ACDEFGHIKLMNPQRSTVWY';
const PRE = [['', 'Enter my own value…'], ['1.4', 'IgG antibody (typical): 1.4'], ['0.667', 'BSA: 0.667'], ['1', 'Generic protein: 1.0']];

B.tool({
  id: 'protein', group: 'Protein', title: 'Protein properties & A₂₈₀',
  blurb: 'Molecular weight, extinction coefficient and pI from an amino-acid sequence, and protein concentration from a UV absorbance reading at 280 nm.',
  kw: 'a280 nanodrop extinction coefficient molecular weight pi isoelectric kda protein sequence concentration purified antibody igg bsa absorbance',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('Protein from its sequence', `${B.ta('pr-in', 'Amino-acid sequence (plain or FASTA)', LYZ, { rows: 3, hint: 'Example: hen egg-white lysozyme. Paste yours (include tags; leave out the signal peptide if it is cleaved).' })}
      <div class="out" id="pr-out" aria-live="polite"></div>`, { cls: 'wide' })}
    ${B.card('Concentration from A₂₈₀', `<div class="row r2">${B.f('pr-a', 'A₂₈₀ reading', '0.65')}${B.f('pr-l', 'Path length (cm)', '1', { hint: 'Microvolume instruments are normalised to 1 cm' })}</div>
      <div class="row r2">${B.f('pr-d', 'Dilution factor', '1', { hint: 'If you diluted before reading' })}${B.sel('pr-src', 'Extinction coefficient from', [['seq', 'The sequence above (cysteines reduced)'], ['seqox', 'The sequence above (disulfides formed)'], ['a1', 'A₂₈₀ of a 1 mg/mL solution'], ['eps', 'ε in M⁻¹cm⁻¹ and molecular weight']], 'seq')}</div>
      <div class="row r3 pa1">${B.sel('pr-pre', 'Typical values', PRE, '')}${B.f('pr-a1', 'A₂₈₀ of 1 mg/mL', '1')}${B.f('pr-m2', 'Molecular weight (Da), optional', '', { hint: 'Adds µM' })}</div>
      <div class="row r2 pep">${B.f('pr-e', 'ε₂₈₀ (M⁻¹cm⁻¹)', '43824')}${B.f('pr-m', 'Molecular weight (Da)', '66463', { hint: 'Default: BSA' })}</div>
      <div class="row r2">${B.f('pr-r', 'A₂₆₀/A₂₈₀ (optional)', '', { hint: 'Pure protein ≈ 0.57' })}<div></div></div>
      <div class="out" id="pa-out" aria-live="polite"></div>`, { cls: 'wide', sub: 'Concentration = A₂₈₀ ÷ (A₂₈₀ of 1 mg/mL × path length) × dilution. The sequence method uses the Pace extinction coefficients (Trp 5500, Tyr 1490, cystine 125).' })}
    </div>`;
    let lastPre = B.v('pr-pre');
    return () => {
      const s = M.cleanProt(B.v('pr-in')), bad = [...new Set(s.replace(/[ACDEFGHIKLMNPQRSTVWY]/g, '').split(''))].join('');
      let mwSeq = NaN, ep = null;
      if (!s) B.html('pr-out', B.note('Paste an amino-acid sequence above.', 'mut'));
      else if (bad) B.html('pr-out', B.note(`The sequence contains ${esc(bad)}: only the 20 standard one-letter amino-acid codes are used.`, 'warn'));
      else {
        mwSeq = M.protMW(s); ep = M.protEps(s);
        const L = s.length, pI = M.protPI(s), cnt = M.counts(s);
        const a1red = ep.reduced / mwSeq, a1ox = ep.oxidized / mwSeq;
        let h = B.big('Molecular weight', F(mwSeq / 1000, 5), 'kDa', `<span>${F(mwSeq, 7)} Da · ${F(L, 6)} amino acids</span>`);
        h += '<hr>' + B.kv([
          ['ε₂₈₀, cysteines reduced', F(ep.reduced, 5), 'M⁻¹cm⁻¹'], ['ε₂₈₀, disulfides formed', ep.C > 1 ? F(ep.oxidized, 5) : '—', ep.C > 1 ? 'M⁻¹cm⁻¹' : ''],
          ['A₂₈₀ of 1 mg/mL', ep.reduced ? F(a1red, 3) : '—'], ['pI (estimate)', pI.toFixed(2)],
          ['Trp / Tyr / Cys', `${ep.W} / ${ep.Y} / ${ep.C}`], ['Coding sequence', F(3 * L + 3, 6), 'bp with stop']]);
        const fl = [];
        if (!ep.W && !ep.Y) fl.push(B.flag('bad', 'No Trp or Tyr: this protein barely absorbs at 280 nm, so A₂₈₀ is not usable. Use BCA or Bradford instead.'));
        else if (!ep.W) fl.push(B.flag('warn', 'No Trp: absorbance at 280 nm is weak and depends only on Tyr. A₂₈₀ readings will be low and less accurate.'));
        fl.push(B.flag('ok', 'pI uses the EMBOSS pK values. Other tables (for example ExPASy) can differ by up to about 1 unit, so use it as a guide for choosing a buffer pH.'));
        h += `<ul class="fls">${fl.join('')}</ul>`;
        const comp = [...AA].map(a => `<div><span>${a}</span><b>${cnt[a] || 0}<i>${((cnt[a] || 0) / L * 100).toFixed(1)} %</i></b></div>`).join('');
        h += `<details style="background:transparent;border-color:rgba(255,255,255,.18)"><summary style="color:var(--pink)">Amino-acid composition</summary><div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(92px,1fr))">${comp}</div></details>`;
        B.html('pr-out', h);
      }
      /* A280 → concentration */
      const src = B.v('pr-src');
      B.$$('.pa1', root).forEach(e => { e.hidden = src !== 'a1'; }); B.$$('.pep', root).forEach(e => { e.hidden = src !== 'eps'; });
      const pre = B.v('pr-pre'); if (pre !== lastPre) { lastPre = pre; if (pre) B.put('pr-a1', pre); }
      const A = B.n('pr-a'), l = B.n('pr-l'), d = B.n('pr-d');
      let a1 = NaN, mw = NaN, why = '';
      if (src === 'seq' || src === 'seqox') {
        if (!ep) why = 'Needs a valid sequence above.'; else if (!ep.reduced) why = 'This sequence has no Trp or Tyr.';
        else { a1 = (src === 'seq' ? ep.reduced : ep.oxidized) / mwSeq; mw = mwSeq; }
      } else if (src === 'a1') { a1 = B.n('pr-a1'); mw = B.n('pr-m2'); }
      else { const e = B.n('pr-e'); mw = B.n('pr-m'); a1 = e / mw; }
      if (!B.check(['pr-a', 'pr-l', 'pr-d']) || !(l > 0) || !(d > 0)) B.html('pa-out', '');
      else if (!(a1 > 0)) B.html('pa-out', B.note(why || 'Enter the extinction coefficient.', 'mut'));
      else {
        const c = A / (a1 * l) * d;        // mg/mL
        let h = B.big('Concentration', F(c, 4), 'mg/mL', `<span>${F(c * 1000, 4)} µg/mL · ${F(c, 4)} µg/µL</span>`);
        const kv = [];
        if (mw > 0) kv.push(['Molar concentration', F(c / mw * 1e6, 4), 'µM']);
        kv.push(['A₂₈₀ of 1 mg/mL used', F(a1, 4)]);
        h += '<hr>' + B.kv(kv);
        const fl = [], r = B.n('pr-r');
        if (A < 0.1) fl.push(B.flag('warn', `A₂₈₀ ${F(A, 3)} is below 0.1, where the reading is noisy. Use a more concentrated sample or a BCA assay.`));
        else if (A > 1.5) fl.push(B.flag('warn', `A₂₈₀ ${F(A, 3)} is above about 1.5, outside the linear range of many spectrophotometers. Dilute and read again.`));
        else fl.push(B.flag('ok', `A₂₈₀ ${F(A, 3)} is in the usual 0.1–1.5 working range.`));
        if (isFinite(r)) fl.push(r > 0.8 ? B.flag('warn', `A₂₆₀/A₂₈₀ ${F(r, 3)} is high: nucleic acid is probably present and A₂₈₀ will overestimate the protein.`) : B.flag('ok', `A₂₆₀/A₂₈₀ ${F(r, 3)}: little nucleic-acid contamination (pure protein ≈ 0.57).`));
        h += `<ul class="fls">${fl.join('')}</ul>`;
        B.html('pa-out', h);
      }
    };
  }
});
})(window);
