/* Buffers, media and stock solutions */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt;
// component kinds: {mw,mM} solid by molarity · {gL} solid by g/L · {pct} neat liquid, % v/v · {stockM,mM} liquid stock · {noScale:true} stays fixed when the strength changes
const TRIS = 121.14, NACL = 58.44, EDTA2 = 372.24;
const W = 'Water';
const RECIPES = {
  pbs: { g: 'Buffers', name: 'PBS, pH 7.4', vol: 1000, str: [[1, '1×'], [10, '10×']], c: [{ n: 'NaCl', mw: NACL, mM: 137 }, { n: 'KCl', mw: 74.55, mM: 2.7 }, { n: 'Na₂HPO₄ (anhydrous)', mw: 141.96, mM: 10 }, { n: 'KH₂PO₄', mw: 136.09, mM: 1.8 }], notes: ['Dissolve in ~80 % of the water, check pH 7.4 on a 1× dilution (HCl or NaOH), bring to volume, autoclave or filter.'] },
  tbs: { g: 'Buffers', name: 'TBS, pH 7.6', vol: 1000, str: [[1, '1×'], [10, '10×']], c: [{ n: 'Tris base', mw: TRIS, mM: 20 }, { n: 'NaCl', mw: NACL, mM: 150 }], notes: ['Adjust to pH 7.6 with HCl before bringing to volume.'] },
  tbst: { g: 'Buffers', name: 'TBST (TBS + 0.1 % Tween-20)', vol: 1000, str: [[1, '1×']], c: [{ n: 'Tris base', mw: TRIS, mM: 20 }, { n: 'NaCl', mw: NACL, mM: 150 }, { n: 'Tween-20 (neat)', pct: 0.1 }], notes: ['Adjust to pH 7.6 with HCl. Tween-20 is viscous: cut the pipette tip or add from a 10 % stock (10× the volume shown).'] },
  te: { g: 'Buffers', name: 'TE, pH 8.0', vol: 100, str: [[1, '1×'], [10, '10×']], c: [{ n: 'Tris-HCl, pH 8.0 (1 M stock)', stockM: 1, mM: 10 }, { n: 'EDTA, pH 8.0 (0.5 M stock)', stockM: 0.5, mM: 1 }], notes: ['10 mM Tris-HCl, 1 mM EDTA. Autoclave. Use TE 0.1× for sensitive downstream enzymes.'] },
  ripa: { g: 'Buffers', name: 'RIPA lysis buffer', vol: 100, str: [[1, '1×']], c: [{ n: 'Tris-HCl, pH 8.0 (1 M stock)', stockM: 1, mM: 50 }, { n: 'NaCl', mw: NACL, mM: 150 }, { n: 'NP-40 or Triton X-100 (neat)', pct: 1 }, { n: 'Sodium deoxycholate', gL: 5 }, { n: 'SDS', gL: 1 }], notes: ['50 mM Tris-HCl pH 8.0, 150 mM NaCl, 1 % NP-40, 0.5 % deoxycholate, 0.1 % SDS.', 'Add protease and phosphatase inhibitors fresh. Store at 4 °C.'] },
  tae: { g: 'Gels & electrophoresis', name: 'TAE', vol: 1000, str: [[1, '1×'], [10, '10×'], [50, '50×']], c: [{ n: 'Tris base', mw: TRIS, mM: 40 }, { n: 'Acetic acid, glacial (17.4 M)', stockM: 17.4, mM: 20 }, { n: 'EDTA, pH 8.0 (0.5 M stock)', stockM: 0.5, mM: 1 }], notes: ['40 mM Tris, 20 mM acetate, 1 mM EDTA. The pH is about 8.3 without adjustment.'] },
  tbe: { g: 'Gels & electrophoresis', name: 'TBE', vol: 1000, str: [[0.5, '0.5×'], [1, '1×'], [5, '5×'], [10, '10×']], c: [{ n: 'Tris base', mw: TRIS, mM: 89 }, { n: 'Boric acid', mw: 61.83, mM: 89 }, { n: 'EDTA, pH 8.0 (0.5 M stock)', stockM: 0.5, mM: 2 }], notes: ['89 mM Tris, 89 mM borate, 2 mM EDTA (pH about 8.3). 10× can precipitate: store at room temperature.'] },
  agar: { g: 'Gels & electrophoresis', name: 'Agarose gel', vol: 100, str: [[0.7, '0.7 %'], [0.8, '0.8 %'], [1, '1 %'], [1.2, '1.2 %'], [1.5, '1.5 %'], [2, '2 %'], [3, '3 %']], strLabel: 'Agarose', c: [{ n: 'Agarose', gL: 10 }, { n: '1× TAE or TBE', fill: true }], notes: ['Microwave until fully dissolved, cool to about 55 °C, add DNA stain (for example 1 : 10,000 of a safe stain), pour.'] },
  run: { g: 'Gels & electrophoresis', name: 'SDS-PAGE running buffer', vol: 1000, str: [[1, '1×'], [5, '5×'], [10, '10×']], c: [{ n: 'Tris base', mw: TRIS, mM: 25 }, { n: 'Glycine', mw: 75.07, mM: 192 }, { n: 'SDS', gL: 1 }], notes: ['25 mM Tris, 192 mM glycine, 0.1 % SDS. Do not adjust the pH (about 8.3).'] },
  lae: { g: 'Gels & electrophoresis', name: 'Laemmli sample buffer, 4×', vol: 10, str: [[1, '4×']], c: [{ n: 'Tris-HCl, pH 6.8 (1 M stock)', stockM: 1, mM: 250 }, { n: 'SDS', gL: 80 }, { n: 'Glycerol (neat)', pct: 40 }, { n: 'Bromophenol blue', gL: 0.2 }, { n: 'β-Mercaptoethanol (neat) — add fresh', pct: 10 }], notes: ['250 mM Tris-HCl pH 6.8, 8 % SDS, 40 % glycerol, 0.02 % bromophenol blue, 10 % β-ME. Use 1 part with 3 parts sample. DTT (50 mM final) can replace β-ME.'] },
  tow: { g: 'Blotting', name: 'Transfer buffer (Towbin)', vol: 1000, str: [[1, '1×']], c: [{ n: 'Tris base', mw: TRIS, mM: 25 }, { n: 'Glycine', mw: 75.07, mM: 192 }, { n: 'Methanol (neat)', pct: 20 }], notes: ['25 mM Tris, 192 mM glycine, 20 % methanol. Keep cold. A 10× Tris–glycine stock without methanol keeps well: add methanol when diluting.'] },
  lb: { g: 'Media', name: 'LB broth (Miller)', vol: 1000, str: [[1, '1×']], c: [{ n: 'Tryptone', gL: 10 }, { n: 'Yeast extract', gL: 5 }, { n: 'NaCl', gL: 10 }], notes: ['Autoclave 121 °C for 20 min. Add antibiotics once cooled below about 50 °C.'] },
  lba: { g: 'Media', name: 'LB agar plates', vol: 1000, str: [[1, '1×']], c: [{ n: 'Tryptone', gL: 10 }, { n: 'Yeast extract', gL: 5 }, { n: 'NaCl', gL: 10 }, { n: 'Agar', gL: 15 }], notes: ['Autoclave, cool to about 50 °C, add antibiotic, pour about 25 mL per 90 mm plate.'] },
  edta: { g: 'Stock solutions', name: '0.5 M EDTA, pH 8.0', vol: 500, str: [[1, '']], c: [{ n: 'EDTA disodium · 2H₂O', mw: EDTA2, mM: 500 }], notes: ['Add about 0.8 of the water and adjust to pH 8.0 with NaOH (about 20 g of pellets per litre): EDTA only dissolves as the pH approaches 8. Then bring to volume and autoclave.'] },
  tris: { g: 'Stock solutions', name: '1 M Tris-HCl (choose pH)', vol: 500, str: [[1, '']], c: [{ n: 'Tris base', mw: TRIS, mM: 1000 }], notes: ['Adjust with concentrated HCl to pH 6.8, 7.5, 8.0 or 8.8, cool to room temperature first (pH drifts about −0.03 per °C), bring to volume.'] },
  nacl5: { g: 'Stock solutions', name: '5 M NaCl', vol: 500, str: [[1, '']], c: [{ n: 'NaCl', mw: NACL, mM: 5000 }], notes: ['Stir warm: it takes a while to dissolve. Autoclave or filter.'] },
  sds10: { g: 'Stock solutions', name: '10 % SDS', vol: 100, str: [[1, '']], c: [{ n: 'SDS', gL: 100 }], notes: ['Wear a mask while weighing. Dissolve at about 68 °C; do not autoclave.'] },
  aps: { g: 'Stock solutions', name: '10 % ammonium persulfate', vol: 10, str: [[1, '']], c: [{ n: 'Ammonium persulfate', gL: 100 }], notes: ['Make fresh or store single-use aliquots at −20 °C.'] },
  dtt: { g: 'Stock solutions', name: '1 M DTT', vol: 10, str: [[1, '']], c: [{ n: 'DTT', mw: 154.25, mM: 1000 }], notes: ['Dissolve in water (or 10 mM sodium acetate pH 5.2), filter, store in aliquots at −20 °C. Do not autoclave.'] },
  iptg: { g: 'Stock solutions', name: '1 M IPTG', vol: 10, str: [[1, '']], c: [{ n: 'IPTG', mw: 238.30, mM: 1000 }], notes: ['Filter-sterilise, aliquot, store at −20 °C. Typical induction: 0.1–1 mM (1 : 1000–1 : 10,000).'] },
  mgcl2: { g: 'Stock solutions', name: '1 M MgCl₂', vol: 100, str: [[1, '']], c: [{ n: 'MgCl₂ · 6H₂O', mw: 203.30, mM: 1000 }], notes: ['Autoclave or filter.'] },
  cacl2: { g: 'Stock solutions', name: '1 M CaCl₂', vol: 100, str: [[1, '']], c: [{ n: 'CaCl₂ · 2H₂O', mw: 147.01, mM: 1000 }], notes: ['Autoclave or filter.'] },
  hepes: { g: 'Stock solutions', name: '1 M HEPES, pH 7.5', vol: 100, str: [[1, '']], c: [{ n: 'HEPES', mw: 238.30, mM: 1000 }], notes: ['Adjust to pH 7.5 with NaOH, filter-sterilise.'] },
  glc: { g: 'Stock solutions', name: '20 % glucose', vol: 100, str: [[1, '']], c: [{ n: 'Glucose', gL: 200 }], notes: ['Filter-sterilise (autoclaving caramelises it).'] },
  amp: { g: 'Antibiotic stocks (1000×)', name: 'Ampicillin, 100 mg/mL', vol: 10, str: [[1, '']], c: [{ n: 'Ampicillin sodium', gL: 100 }], notes: ['Dissolve in water, filter, store at −20 °C. Use at 100 µg/mL.'] },
  kan: { g: 'Antibiotic stocks (1000×)', name: 'Kanamycin, 50 mg/mL', vol: 10, str: [[1, '']], c: [{ n: 'Kanamycin sulfate', gL: 50 }], notes: ['Dissolve in water, filter, store at −20 °C. Use at 50 µg/mL.'] },
  cam: { g: 'Antibiotic stocks (1000×)', name: 'Chloramphenicol, 34 mg/mL', vol: 10, str: [[1, '']], c: [{ n: 'Chloramphenicol', gL: 34 }], notes: ['Dissolve in 100 % ethanol (not water), store at −20 °C. Use at 34 µg/mL.'] },
  tet: { g: 'Antibiotic stocks (1000×)', name: 'Tetracycline, 10 mg/mL', vol: 10, str: [[1, '']], c: [{ n: 'Tetracycline HCl', gL: 10 }], notes: ['Dissolve in 70–100 % ethanol, protect from light, store at −20 °C. Use at 10 µg/mL.'] }
};
const groups = [...new Set(Object.values(RECIPES).map(r => r.g))];
const recOpts = sel => B.opts(groups.map(gr => ({ g: gr, items: Object.entries(RECIPES).filter(([, r]) => r.g === gr).map(([k, r]) => [k, r.name]) })), sel);
const strOpts = (k, sel) => B.opts(RECIPES[k].str.map(([v, l]) => [v, l || 'standard']), sel);
const CUS = 8;
const CUN = [['mM', 'mM'], ['M', 'M'], ['µM', 'µM'], ['g/L', 'g/L'], ['% (w/v)', '% w/v'], ['% (v/v)', '% v/v']];
const unitName = { g: 'g', mg: 'mg', mL: 'mL', µL: 'µL' };
const mass = g_ => g_ >= 1 ? [g_, 'g'] : g_ >= 1e-3 ? [g_ * 1e3, 'mg'] : [g_ * 1e6, 'µg'];
const vol = ml => ml >= 1000 ? [ml / 1000, 'L'] : ml >= 1 ? [ml, 'mL'] : [ml * 1000, 'µL'];
const conc = (c, mult) => { if (c.mM != null) { const v = c.mM * (c.noScale ? 1 : mult); return v >= 1000 ? F(v / 1000, 4) + ' M' : F(v, 4) + ' mM'; } if (c.gL != null) { const v = c.gL * (c.noScale ? 1 : mult); return v >= 10 ? F(v / 10, 4) + ' % w/v' : F(v, 4) + ' g/L'; } if (c.pct != null) return F(c.pct * mult, 4) + ' % v/v'; return ''; };

B.tool({
  id: 'buffers', group: 'Solutions', title: 'Buffers & media',
  blurb: 'Standard recipes scaled to the volume you need — PBS, TAE, TBE, SDS-PAGE, RIPA, LB, common stocks and antibiotics — plus a builder for your own.',
  kw: 'recipe pbs tae tbe tris sds page lb agar antibiotic stock buffer ripa laemmli edta',
  render(root) {
    const rec0 = B.get('bf-rec', 'pbs'), r0 = RECIPES[rec0] ? rec0 : 'pbs';
    const cust = Array.from({ length: CUS }, (_, i) => `<tr><td>${B.f('bf-n' + i, '', ['Tris base', 'NaCl', 'EDTA disodium · 2H₂O'][i] || '', { type: 'text', attrs: 'aria-label="Component ' + (i + 1) + '" placeholder="Component"' })}</td><td>${B.f('bf-m' + i, '', ['121.14', '58.44', '372.24'][i] || '', { attrs: 'aria-label="Molecular weight ' + (i + 1) + '" placeholder="MW"' })}</td><td><span class="vu"><input id="bf-c${i}" inputmode="decimal" value="${['50', '150', '1'][i] || ''}" aria-label="Final concentration ${i + 1}" autocomplete="off"><select id="bf-c${i}-u" aria-label="Unit ${i + 1}">${B.opts(CUN, ['mM', 'mM', 'mM'][i] || 'mM')}</select></span></td><td class="num" id="bf-a${i}"></td></tr>`).join('');
    root.innerHTML = `<div class="grid">
    ${B.card('Recipe', `<div class="row r3">${B.sel('bf-rec', 'Recipe', [], r0).replace('<select id="bf-rec"></select>', `<select id="bf-rec">${recOpts(r0)}</select>`)}${B.sel('bf-str', 'Strength', [], 1).replace('<select id="bf-str"></select>', `<select id="bf-str">${strOpts(r0, 1)}</select>`)}${B.vu('bf-vol', 'Volume to make', RECIPES[r0].vol, ['mL', 'L'], 'mL')}</div>
      <div class="out" id="bf-out" aria-live="polite"></div>`, { cls: 'wide' })}
    ${B.card('Build your own', `<div class="scroll"><table><thead><tr><th>Component</th><th>MW (g/mol)</th><th>Final concentration</th><th class="num">Weigh / measure</th></tr></thead><tbody>${cust}</tbody></table></div>
      <div class="row r2">${B.vu('bf-cv', 'Volume to make', '1', ['L', 'mL'], 'L')}${B.f('bf-pu', 'Purity (%)', '100')}</div>
      <p class="note mut">Molar and g/L entries are weighed as solids; % w/v is grams per 100 mL; % v/v is a liquid measured in mL. Leave unused rows blank. The first rows are an example.</p>
      <div class="out" id="bf-cout"></div>`, { cls: 'wide' })}
    </div>`;
    root.addEventListener('change', e => {
      if (e.target.id === 'bf-rec') {
        const r = RECIPES[e.target.value]; B.el('bf-str').innerHTML = strOpts(e.target.value, r.str[0][0]); B.set('bf-str', String(r.str[0][0]));
        const sel = B.el('bf-str'); sel.value = String(r.str[0][0]);
        B.put('bf-vol', r.vol); B.put('bf-vol-u', 'mL'); B.el('bf-vol-u').value = 'mL';
      }
    });
    return () => {
      {
        const r = RECIPES[B.v('bf-rec')] || RECIPES.pbs, mult = B.num(B.v('bf-str')) || 1, V = B.nu('bf-vol', { mL: 1, L: 1000 });
        if (!B.check(['bf-vol']) || !(V > 0)) { B.html('bf-out', ''); }
        else {
          const rows = r.c.map(c => {
            let amt = '';
            const m = c.noScale ? 1 : mult;
            if (c.fill) amt = 'to final volume';
            else if (c.mw) { const x = mass(c.mM * m / 1000 * V / 1000 * c.mw); amt = `${F(x[0], 4)} ${x[1]}`; }
            else if (c.gL != null) { const x = mass(c.gL * m * V / 1000); amt = `${F(x[0], 4)} ${x[1]}`; }
            else if (c.pct != null) { const x = vol(c.pct * m / 100 * V); amt = `${F(x[0], 4)} ${x[1]}`; }
            else if (c.stockM) { const x = vol(c.mM * m / 1000 / c.stockM * V); amt = `${F(x[0], 4)} ${x[1]}`; }
            return `<tr><td class="name">${c.n}</td><td>${c.fill ? '' : conc(c, mult)}</td><td class="num"><b>${amt}</b></td></tr>`;
          }).join('');
          const hasFill = r.c.some(c => c.fill);
          const plain = r.c.filter(c => !c.fill).length;
          B.html('bf-out', `<div class="scroll"><table><thead><tr><th>Component</th><th>Final</th><th class="num">Amount for ${F(V, 4)} mL</th></tr></thead><tbody>${rows}${hasFill ? '' : `<tr><td class="name">Water</td><td></td><td class="num"><b>to ${F(V, 4)} mL</b></td></tr>`}</tbody></table></div>` +
            r.notes.map(n => `<p>${n}</p>`).join('') + `<div class="acts">${B.copyBtn('#bf-out')}</div>`);
        }
      }
      {
        const V = B.nu('bf-cv', { L: 1, mL: 1e-3 }) * 1000, pur = B.n('bf-pu') / 100; let any = 0, bad = 0;
        for (let i = 0; i < CUS; i++) {
          const el = B.el('bf-a' + i), c = B.n('bf-c' + i), mw = B.n('bf-m' + i), u = B.u('bf-c' + i), name = B.v('bf-n' + i).trim();
          el.textContent = ''; if (!(c > 0) || !(V > 0) || !(pur > 0)) continue;
          if (u === 'g/L') { const x = mass(c * V / 1000 / pur); el.textContent = `${F(x[0], 4)} ${x[1]}`; any++; }
          else if (u === '% (w/v)') { const x = mass(c * V / 100 / pur); el.textContent = `${F(x[0], 4)} ${x[1]}`; any++; }
          else if (u === '% (v/v)') { const x = vol(c / 100 * V); el.textContent = `${F(x[0], 4)} ${x[1]}`; any++; }
          else if (mw > 0) { const f = { M: 1, mM: 1e-3, µM: 1e-6 }[u]; const x = mass(c * f * V / 1000 * mw / pur); el.textContent = `${F(x[0], 4)} ${x[1]}`; any++; }
          else { el.textContent = 'needs MW'; bad++; }
        }
        B.html('bf-cout', any ? `<p>Dissolve in about ¾ of the final volume of water, adjust pH, then bring to ${F(V / 1000, 4)} L. Liquids are measured as volumes of the neat reagent.</p>` : '');
      }
    };
  }
});
})(window);
