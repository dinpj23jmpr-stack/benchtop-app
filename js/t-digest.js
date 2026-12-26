/* Restriction digest with a virtual gel */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const EN = M.ENZYMES, DEF = new Set(['EcoRI', 'HindIII']);
const LADDER = [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1000, 750, 500, 250];
const MCS = 'AAGCTTGCATGCCTGCAGGTCGACTCTAGAGGATCCCCGGGTACCGAGCTCGAATTC';   // pUC-type multiple cloning site
const demo = () => { let s = 298; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const gen = n => Array.from({ length: n }, () => 'ACGT'[Math.floor(r() * 4)]).join(''); return gen(1100) + MCS + gen(1250); };
const DEMO = demo();
const kb = b => b >= 1000 ? F(b / 1000, 3) + ' kb' : b + ' bp';

function drawGel(svg, lanes) {
  const w = svg.clientWidth || 320, h = svg.clientHeight || 340, top = 24, bot = h - 26, lw = Math.min(70, (w - 70) / lanes.length);
  const maxS = Math.max(10000, ...lanes.flatMap(l => l.sizes)), minS = 40;
  const y = sz => top + (Math.log10(maxS) - Math.log10(Math.max(sz, minS))) / (Math.log10(maxS) - Math.log10(minS)) * (bot - top);
  let s = `<rect x="0" y="0" width="${w}" height="${h}" rx="10" fill="#0d0e12"/>`;
  let lastY = -99;
  LADDER.filter(l => l <= maxS).forEach(l => { const yy = y(l); if (yy - lastY < 14) { s += `<line x1="50" x2="55" y1="${yy}" y2="${yy}" stroke="#585c68"/>`; return; } lastY = yy; s += `<text x="46" y="${yy + 4}" text-anchor="end" style="fill:#9ea2ad;font-size:11px">${l >= 1000 ? l / 1000 + ' kb' : l}</text><line x1="50" x2="55" y1="${yy}" y2="${yy}" stroke="#585c68"/>`; });
  lanes.forEach((ln, i) => {
    const x0 = 58 + i * (lw + 10);
    s += `<rect x="${x0}" y="${top - 6}" width="${lw}" height="9" rx="2" fill="#262932"/>`;
    s += `<text x="${x0 + lw / 2}" y="${h - 8}" text-anchor="middle" style="fill:#c9ccd5;font-size:11.5px">${esc(ln.name)}</text>`;
    const tot = ln.sizes.reduce((a, b) => a + b, 0);
    ln.sizes.forEach(sz => { const op = ln.ladder ? 0.8 : Math.min(1, 0.28 + 0.72 * sz / Math.max(tot, 1) * 1.6); s += `<rect x="${x0 + 3}" y="${y(sz) - 1.5}" width="${lw - 6}" height="3.4" rx="1.6" fill="#ffd9de" opacity="${op.toFixed(2)}"><title>${sz} bp</title></rect>`; });
  });
  svg.innerHTML = s;
}

B.tool({
  id: 'digest', group: 'DNA & PCR', title: 'Restriction digest',
  blurb: 'Find restriction sites in a plasmid or fragment, see which enzymes cut once, and predict the fragments of a single or double digest on a virtual gel.',
  kw: 'enzyme ecori bamhi hindiii cloning fragments gel plasmid cutter unique golden gate bsai',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('Sequence', `${B.ta('rd-in', 'DNA sequence (plain or FASTA)', DEMO, { rows: 5, hint: 'Demo: a random 2.4 kb circular sequence with a pUC-style cloning site. Replace it with yours.' })}
      <div class="row r2">${B.sel('rd-top', 'Topology', [['c', 'Circular (plasmid)'], ['l', 'Linear (PCR product, fragment)']], 'c')}${B.f('rd-q', 'Filter enzymes', '', { type: 'text', hint: 'Type part of a name' })}</div>`, { cls: 'wide' })}
    ${B.card('Choose enzymes', `<div class="bar">${B.btn('All single cutters', 'uniq', { cls: 'sm' })}${B.btn('Clear', 'none', { cls: 'sm ghost' })}<span class="sp"></span><span id="rd-cnt" class="note mut"></span></div>
      <div id="rd-list" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:0 10px;max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:4px 10px">${EN.map((e, i) => `<label class="chk" for="rd-e${i}" data-n="${e[0].toLowerCase()}" style="min-height:38px"><input type="checkbox" id="rd-e${i}"${DEF.has(e[0]) ? ' checked' : ''}><span>${e[0]}</span></label>`).join('')}</div>`, { cls: 'wide' })}
    ${B.card('Fragments', `<div class="out" id="rd-out" aria-live="polite"></div>`, { cls: 'wide' })}
    </div>`;
    let lanes = [];
    new ResizeObserver(() => { const s = B.el('rd-svg'); if (s) drawGel(s, lanes); }).observe(B.el('rd-out'));
    return () => {
      const seq = M.cleanSeq(B.v('rd-in')), circ = B.v('rd-top') === 'c', q = B.v('rd-q').trim().toLowerCase();
      B.$$('#rd-list label').forEach(l => { l.style.display = !q || l.dataset.n.includes(q) ? '' : 'none'; });
      const bad = [...new Set(seq.replace(/[ACGT]/g, '').split(''))].join('');
      if (!seq) { B.html('rd-out', B.note('Paste a DNA sequence above.', 'mut')); return; }
      if (bad) { B.html('rd-out', B.note(`The sequence contains ${esc(bad)} — only A, C, G and T are used (N and other codes are not searched).`, 'warn')); return; }
      const n = seq.length, res = EN.map(e => ({ e, ...M.cutSites(seq, e, circ) }));
      res.forEach((r, i) => { const lab = B.$$('#rd-list label')[i]; lab.querySelector('span').textContent = `${r.e[0]}${r.cuts.length ? ' · ' + r.cuts.length : ''}`; lab.style.opacity = r.cuts.length ? 1 : .55; });
      const chosen = res.filter((r, i) => B.on('rd-e' + i));
      const cuts = chosen.flatMap(r => r.cuts), frags = M.fragments(cuts, n, circ);
      B.html('rd-cnt', `${chosen.length} selected`);
      const mult = chosen.filter(r => r.cuts.length === 0).map(r => r.e[0]);
      const list = frags.slice(0, 12).map(kb).join(' · ') + (frags.length > 12 ? ' · …' : '');
      let h = B.big(chosen.length ? chosen.map(r => r.e[0]).join(' + ') : 'No enzyme selected', cuts.length ? `${frags.length} fragment${frags.length > 1 ? 's' : ''}` : chosen.length ? 'No cut' : '—', '', `<span>${cuts.length ? list : (chosen.length ? kb(n) + ' stays intact' : 'Tick one or more enzymes above')} · ${circ ? 'circular' : 'linear'}, ${F(n, 8)} bp total</span>`);
      if (mult.length) h += B.note(`${mult.join(', ')} ${mult.length > 1 ? 'do' : 'does'} not cut this sequence.`, 'warn');
      lanes = [{ name: 'Ladder', sizes: LADDER, ladder: true }, { name: 'Uncut', sizes: [n] }, { name: 'Digest', sizes: frags }];
      h += `<div style="display:grid;grid-template-columns:minmax(0,1fr);gap:16px"><div style="max-width:380px"><svg id="rd-svg" class="chart" style="height:340px" role="img" aria-label="Virtual agarose gel: ladder, uncut and digested lanes"></svg><p class="note mut" style="color:var(--pmut)">Virtual gel: generic ladder, band brightness follows fragment mass. Real mobility depends on gel and conformation (supercoiled plasmid runs faster than its size).</p></div></div>`;
      h += '<hr><div class="scroll"><table class="stack"><thead><tr><th>Enzyme</th><th>Site (5′→3′)</th><th class="num">Cuts</th><th>Cut after base</th></tr></thead><tbody>' +
        res.filter(r => r.cuts.length).sort((a, b) => a.cuts.length - b.cuts.length || a.e[0].localeCompare(b.e[0])).map(r => `<tr><td class="name" data-l="Enzyme">${r.e[0]}${r.cuts.length === 1 ? ' <span class="tag">unique</span>' : ''}</td><td class="mono" data-l="Site (5′→3′)">${r.e[1]}</td><td class="num" data-l="Cuts">${r.cuts.length}</td><td data-l="Cut after base">${r.cuts.slice(0, 8).join(', ')}${r.cuts.length > 8 ? ' …' : ''}</td></tr>`).join('') + '</tbody></table></div>';
      if (cuts.length) h += `<div class="acts"><button type="button" class="btn sm" data-copy="self" data-text="${frags.join(', ')}">Copy fragment sizes (bp)</button></div>`;
      B.html('rd-out', h);
      const svg = B.el('rd-svg'); drawGel(svg, lanes);
    };
  },
  act(a) {
    const seq = M.cleanSeq(B.v('rd-in')), circ = B.v('rd-top') === 'c';
    EN.forEach((e, i) => { const on = a === 'uniq' && M.cutSites(seq, e, circ).cuts.length === 1; B.set('rd-e' + i, on); B.el('rd-e' + i).checked = on; });
    B.el('rd-q').dispatchEvent(new Event('input', { bubbles: true }));
  }
});
})(window);
