/* Sequences and oligos */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const EX = 'ATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAACGGCCACAAGTTCAGCGTGTCCGGCGAGGGCGAGGGCGATGCCACC';
const pre = (id, label, seq) => `<div><div class="bar" style="margin-bottom:4px"><span style="font-size:12.5px;color:var(--pmut)">${label}</span><span class="sp"></span><button type="button" class="btn sm" data-copy="#${id}">Copy</button></div><pre id="${id}" class="mono" style="margin:0;white-space:pre-wrap;overflow-wrap:anywhere;background:rgba(255,255,255,.07);border-radius:9px;padding:10px 12px;font-size:13.5px;max-height:190px;overflow:auto">${seq}</pre></div>`;
const FRAMES = [['0', 'Frame +1'], ['1', 'Frame +2'], ['2', 'Frame +3'], ['-0', 'Frame −1'], ['-1', 'Frame −2'], ['-2', 'Frame −3']];

B.tool({
  id: 'seq', group: 'DNA & PCR', title: 'Sequences & oligos',
  blurb: 'Reverse complement, GC content, translation and molecular weight for any sequence — and how much buffer to add to resuspend a new oligo.',
  kw: 'reverse complement gc translate protein orf oligo resuspend nmol od260 extinction primer order tube',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('Sequence tools', `${B.ta('sq-in', 'Sequence (plain or FASTA)', EX, { rows: 4, hint: 'Example sequence — replace it with yours. Numbers, spaces and line breaks are ignored.' })}
      <div class="row r2">${B.sel('sq-type', 'Molecule', [['DNA', 'DNA'], ['RNA', 'RNA']], 'DNA')}${B.sel('sq-fr', 'Translate', FRAMES, '0')}</div>
      <div class="out" id="sq-out" aria-live="polite"></div>`, { cls: 'wide' })}
    ${B.card('New oligo: resuspend and convert', `<div class="row r2">${B.sel('ol-by', 'You know the', [['nmol', 'Amount in nmol'], ['µg', 'Amount in µg'], ['OD', 'Amount in OD₂₆₀ units']], 'nmol')}${B.f('ol-amt', 'Amount', '25.4')}</div>
      <div class="row r2">${B.f('ol-mw', 'Molecular weight (g/mol)', '', { hint: 'Blank = from the sequence above (single-stranded DNA)' })}${B.f('ol-eps', 'ε₂₆₀ (M⁻¹cm⁻¹)', '', { hint: 'Blank = estimated from the sequence' })}</div>
      <div class="row r2">${B.vu('ol-c', 'Stock concentration wanted', '100', ['µM', 'mM', 'nM'], 'µM')}<div></div></div>
      <div class="out" id="ol-out" aria-live="polite"></div>`, { cls: 'wide', sub: 'The tube label gives nmol or µg. Add the volume shown, vortex, spin down, and let it sit for a few minutes at room temperature.' })}
    </div>`;
    return () => {
      const raw = B.v('sq-in'), rna = B.v('sq-type') === 'RNA';
      let s = M.cleanSeq(raw); if (rna) s = s.replace(/U/g, 'T');
      const unknown = [...new Set(s.replace(/[ACGTRYKMSWBDHVN]/g, '').split(''))].join('');
      if (!s) B.html('sq-out', B.note('Paste a sequence above.', 'mut'));
      else {
        const c = M.counts(s), L = s.length, gc = M.gcFrac(s) * 100, acgt = M.isACGT(s);
        const show = x => rna ? x.replace(/T/g, 'U') : x;
        let h = B.big('Length', F(L, 8), rna ? 'nt' : 'bases', `<span>GC ${gc.toFixed(1)} %${unknown ? ' · unrecognised: ' + esc(unknown) : ''}</span>`);
        const kv = [['A', c.A || 0], [rna ? 'U' : 'T', c.T || 0], ['G', c.G || 0], ['C', c.C || 0]];
        if (acgt) { const mw = M.oligoMW(s, rna); kv.push(['MW (single strand)', F(mw, 6), 'g/mol']); if (!rna) { kv.push(['MW (double strand)', F(mw + M.oligoMW(M.revComp(s)), 6), 'g/mol']); kv.push(['ε₂₆₀, M⁻¹cm⁻¹ (single strand)', F(M.oligoEps260(s), 7)]); } if (L >= 8 && L <= 60) kv.push(['Tm, basic rule', M.tmBasic(s).toFixed(0), '°C']); }
        h += '<hr>' + B.kv(kv);
        h += pre('sq-rc', 'Reverse complement (5′→3′)', show(M.revComp(s)));
        h += pre('sq-c', 'Complement (3′→5′)', show(M.complement(s)));
        h += pre('sq-rv', 'Reverse (3′→5′)', show([...s].reverse().join('')));
        if (!rna) h += pre('sq-rna', 'As RNA', s.replace(/T/g, 'U'));
        if (acgt) {
          const fr = B.v('sq-fr'), neg = fr.startsWith('-'), off = +fr.replace('-', ''), src = neg ? M.revComp(s) : s;
          h += pre('sq-pr', `Protein, ${FRAMES.find(f => f[0] === fr)[1].toLowerCase()} (* = stop)`, M.translate(src, off) || '—');
        }
        B.html('sq-out', h);
      }
      /* oligo */
      {
        const by = B.v('ol-by'), amt = B.n('ol-amt'), c = B.nu('ol-c', { 'µM': 1, 'mM': 1000, 'nM': 1e-3 });
        const seq = (!rna && M.isACGT(s)) ? s : '';
        const mwIn = B.n('ol-mw'), epsIn = B.n('ol-eps');
        const mw = mwIn > 0 ? mwIn : seq ? M.oligoMW(seq) : NaN, eps = epsIn > 0 ? epsIn : seq ? M.oligoEps260(seq) : NaN;
        if (!B.check(['ol-amt']) || !(amt > 0) || !(c > 0)) { B.html('ol-out', ''); return; }
        let nmol = NaN;
        if (by === 'nmol') nmol = amt; else if (by === 'µg') nmol = mw > 0 ? amt * 1000 / mw : NaN; else nmol = eps > 0 ? M.nmolFromOd(amt, eps) : NaN;
        if (!isFinite(nmol)) { B.html('ol-out', B.note(by === 'µg' ? 'Needs a molecular weight: enter one or add a DNA sequence above.' : 'Needs ε₂₆₀: enter one or add a DNA sequence above.', 'mut')); return; }
        const vol = M.resuspendUL(nmol, c);
        let h = B.big('Add', F(vol, 4), 'µL of buffer or water', `<span>${F(nmol, 4)} nmol → ${F(c, 4)} µM stock</span>`);
        const kv = [['Amount', F(nmol, 4), 'nmol']]; if (mw > 0) kv.push(['Mass', F(nmol * mw / 1000, 4), 'µg'], ['Molecular weight', F(mw, 6), 'g/mol']); if (eps > 0) kv.push(['OD₂₆₀ units', F(M.odFromNmol(nmol, eps), 4)]);
        h += '<hr>' + B.kv(kv);
        h += `<p>For a 10 µM working stock: ${F(10 / c * 100, 4)} µL of this stock + ${F(100 - 10 / c * 100, 4)} µL water, per 100 µL.</p>`;
        B.html('ol-out', h);
      }
    };
  }
});
})(window);
