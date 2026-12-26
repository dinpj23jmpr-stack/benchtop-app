/* Ligation and fragment assembly (NEBuilder HiFi / Gibson) */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const ROWS = 6;
const ul = v => `${F(v, 3)} µL`;

B.tool({
  id: 'ligation', group: 'DNA & PCR', title: 'Ligation & assembly',
  blurb: 'How much insert to add for a molar ratio with your vector, a ligation recipe, and fragment amounts for NEBuilder HiFi or Gibson assembly.',
  kw: 'insert vector molar ratio t4 ligase pmol ng nebuilder gibson hifi assembly cloning overlap',
  render(root) {
    const asm = Array.from({ length: ROWS }, (_, i) => `<tr><td>${B.f('as-n' + i, '', ['Vector', 'Insert 1', '', '', '', ''][i], { type: 'text', attrs: 'aria-label="Fragment ' + (i + 1) + ' name"' })}</td><td>${B.f('as-l' + i, '', ['4000', '1000', '', '', '', ''][i], { attrs: 'aria-label="Length ' + (i + 1) + ' in bp"' })}</td><td>${B.f('as-c' + i, '', ['50', '30', '', '', '', ''][i], { attrs: 'aria-label="Concentration ' + (i + 1) + ' in ng/µL"' })}</td><td class="num" id="as-p${i}"></td><td class="num" id="as-g${i}"></td><td class="num" id="as-u${i}"></td></tr>`).join('');
    root.innerHTML = `<div class="grid">
    ${B.card('Ligation: how much insert?', `<div class="row">${B.f('lg-vl', 'Vector length (bp)', '4000')}${B.f('lg-vn', 'Vector (ng)', '50')}${B.f('lg-il', 'Insert length (bp)', '1000')}${B.f('lg-r', 'Insert : vector ratio', '3', { hint: 'Sticky ends 3:1; blunt 5–10:1' })}</div>
      <div class="row">${B.f('lg-vc', 'Vector stock (ng/µL)', '25', { hint: 'Optional, to get volumes' })}${B.f('lg-ic', 'Insert stock (ng/µL)', '20')}${B.f('lg-rv', 'Reaction volume (µL)', '20')}</div>
      <div class="out" id="lg-out" aria-live="polite"></div>`, { cls: 'wide', sub: 'Mass is converted to moles with 660 g/mol per base pair.' })}
    ${B.card('Assembly: NEBuilder HiFi / Gibson', `<div class="row r3">${B.f('as-pv', 'Vector (pmol)', '0.05', { hint: 'NEB: 0.03–0.2 pmol total for 2–3 fragments' })}${B.f('as-r', 'Insert : vector ratio', '', { hint: 'Blank = automatic (2 for 2–3 fragments, 1 for 4–6)' })}${B.f('as-v', 'Reaction volume (µL)', '20')}</div>
      <div class="scroll"><table><thead><tr><th>Fragment (vector first)</th><th>Length (bp)</th><th>Conc. (ng/µL)</th><th class="num">pmol</th><th class="num">ng</th><th class="num">µL</th></tr></thead><tbody>${asm}</tbody></table></div>
      <div class="out" id="as-out" aria-live="polite"></div>`, { cls: 'wide' })}
    </div>`;
    return () => {
      /* ligation */
      {
        const vl = B.n('lg-vl'), vn = B.n('lg-vn'), il = B.n('lg-il'), r = B.n('lg-r'), vc = B.n('lg-vc'), ic = B.n('lg-ic'), rv = B.n('lg-rv');
        if (!B.check(['lg-vl', 'lg-vn', 'lg-il', 'lg-r']) || !(vl > 0 && vn > 0 && il > 0 && r > 0)) B.html('lg-out', '');
        else {
          const vp = M.pmolFromNg(vn, vl), ip = vp * r, ing = M.ngFromPmol(ip, il);
          let h = B.big('Insert to add', F(ing, 4), 'ng', `<span>${F(ip, 3)} pmol insert for ${F(vp, 3)} pmol vector (${F(r, 3)} : 1)</span>`);
          h += '<hr><table><thead><tr><th>Ratio (insert : vector)</th><th class="num">Insert (ng)</th></tr></thead><tbody>' + [1, 3, 5, 10].map(x => `<tr><td>${x} : 1</td><td class="num">${F(M.ngFromPmol(vp * x, il), 3)}</td></tr>`).join('') + '</tbody></table>';
          if (vc > 0 && ic > 0 && rv > 0) {
            const a = vn / vc, b = ing / ic, buf = rv / 10, lig = 1, w = rv - a - b - buf - lig;
            h += '<hr>' + `<div class="scroll"><table><thead><tr><th>Component</th><th class="num">Volume</th></tr></thead><tbody><tr><td>10× T4 DNA ligase buffer</td><td class="num">${ul(buf)}</td></tr><tr><td>Vector (${F(vn, 3)} ng)</td><td class="num">${ul(a)}</td></tr><tr><td>Insert (${F(ing, 3)} ng)</td><td class="num">${ul(b)}</td></tr><tr><td>T4 DNA ligase</td><td class="num">${ul(lig)}</td></tr><tr><td>Water</td><td class="num">${w >= 0 ? ul(w) : '—'}</td></tr><tr><td><b>Total</b></td><td class="num"><b>${ul(rv)}</b></td></tr></tbody></table></div>`;
            h += w < 0 ? B.note('The DNA volumes are larger than the reaction: concentrate the DNA, lower the amount or scale the reaction up.', 'warn') : '<p>Typical: 10 min at room temperature for sticky ends (16 °C overnight for blunt ends or difficult inserts), then 65 °C for 10 min. Include a vector-only control.</p>';
          }
          B.html('lg-out', h);
        }
      }
      /* assembly */
      {
        const pv = B.n('as-pv'), V = B.n('as-v'), rIn = B.n('as-r'); const fr = [];
        for (let i = 0; i < ROWS; i++) { const l = B.n('as-l' + i), c = B.n('as-c' + i); ['as-p', 'as-g', 'as-u'].forEach(k => (B.el(k + i).textContent = '')); if (l > 0) fr.push({ i, l, c, name: B.v('as-n' + i).trim() || ('Fragment ' + (i + 1)) }); }
        if (fr.length < 2 || !(pv > 0)) { B.html('as-out', B.note(fr.length < 2 ? 'Enter at least two fragments: the vector in the first row and one or more inserts.' : 'Enter the vector amount in pmol.', 'mut')); return; }
        const ratio = rIn > 0 ? rIn : (fr.length <= 3 ? 2 : 1); let totP = 0, totV = 0, missing = 0;
        fr.forEach((f, k) => {
          const p = k === 0 ? pv : pv * ratio, ng = M.ngFromPmol(p, f.l), v = f.c > 0 ? ng / f.c : NaN; totP += p; if (isFinite(v)) totV += v; else missing++;
          B.el('as-p' + f.i).textContent = F(p, 3); B.el('as-g' + f.i).textContent = F(ng, 3); B.el('as-u' + f.i).textContent = isFinite(v) ? F(v, 3) : '—';
        });
        const lo = fr.length <= 3 ? 0.03 : 0.2, hi = fr.length <= 3 ? 0.2 : 0.5, maxDna = V / 2;
        let h = B.big('DNA to add', missing ? '—' : F(totV, 3), missing ? '' : 'µL', `<span>${fr.length} fragments, ${F(totP, 3)} pmol in total${missing ? ' · add the concentrations to get volumes' : ''}</span>`);
        h += '<hr>' + B.kv([['2× master mix', F(V / 2, 3), 'µL'], ['Water', missing ? '—' : F(Math.max(V / 2 - totV, 0), 3), 'µL'], ['Incubate', fr.length <= 3 ? '50 °C, 15 min' : '50 °C, 60 min']]);
        const fl = [];
        fl.push(totP >= lo && totP <= hi ? B.flag('ok', `Total ${F(totP, 3)} pmol is inside NEB’s ${lo}–${hi} pmol range for ${fr.length <= 3 ? '2–3' : '4–6'} fragments.`) : B.flag('warn', `Total ${F(totP, 3)} pmol is outside NEB’s ${lo}–${hi} pmol range for ${fr.length <= 3 ? '2–3' : '4–6'} fragments — adjust the vector amount.`));
        if (!missing && totV > maxDna + 1e-9) fl.push(B.flag('warn', `The fragments take ${F(totV, 3)} µL, more than the ${F(maxDna, 3)} µL left beside half a reaction of 2× mix. Use more concentrated DNA or a larger reaction.`));
        fl.push(B.flag('ok', `NEB suggests ${fr.length <= 3 ? '15–20' : '20–30'} nt overlaps between neighbouring fragments for ${fr.length <= 3 ? '2–3' : '4–6'} fragments.`));
        if (fr.slice(1).some(f => f.l <= 200)) fl.push(B.flag('warn', 'A fragment is 200 bp or shorter: very short inserts assemble better with a higher insert : vector ratio (NEB’s guidelines list roughly 5–10 : 1 for 120–200 bp inserts). Set the ratio box above.'));
        h += `<ul class="fls">${fl.join('')}</ul>`;
        B.html('as-out', h);
      }
    };
  }
});
})(window);
