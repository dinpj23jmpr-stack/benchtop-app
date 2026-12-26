/* Concentration & molarity */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt;

// [name, molecular weight in g/mol]. Hydrates are listed separately because the water changes the weight you must weigh out.
B.PROTEINS = [['BSA (bovine serum albumin)', 66463], ['IgG antibody (approx.)', 150000], ['Lysozyme (hen egg-white)', 14313], ['Streptavidin (tetramer)', 52800], ['GFP / EGFP', 26900], ['Cas9 (S. pyogenes)', 158400], ['Taq DNA polymerase', 94000], ['T4 DNA ligase', 55300], ['Trypsin (bovine)', 23300], ['Proteinase K', 28900], ['β-Galactosidase (E. coli)', 116000], ['Ovalbumin', 42700], ['Myoglobin (horse)', 16951], ['Cytochrome c (horse)', 12384], ['Ubiquitin', 8565], ['Insulin (human)', 5808]];
B.CHEMS = [
  ['Tris base', 121.14], ['Tris-HCl', 157.60], ['NaCl', 58.44], ['KCl', 74.55], ['MgCl₂ (anhydrous)', 95.21], ['MgCl₂ · 6H₂O', 203.30], ['CaCl₂ (anhydrous)', 110.98], ['CaCl₂ · 2H₂O', 147.01],
  ['EDTA (free acid)', 292.24], ['EDTA disodium · 2H₂O', 372.24], ['HEPES', 238.30], ['MOPS', 209.26], ['MES', 195.24], ['Glycine', 75.07], ['SDS', 288.38], ['DTT', 154.25], ['β-Mercaptoethanol', 78.13],
  ['IPTG', 238.30], ['X-Gal', 408.23], ['Ampicillin sodium', 371.39], ['Kanamycin sulfate', 582.58], ['Chloramphenicol', 323.13], ['Tetracycline HCl', 480.90], ['Puromycin 2HCl', 544.43], ['Hygromycin B', 527.50],
  ['Glucose', 180.16], ['Sucrose', 342.30], ['Glycerol', 92.09], ['Imidazole', 68.08], ['Urea', 60.06], ['Guanidine HCl', 95.53], ['PMSF', 174.19], ['Boric acid', 61.83], ['Sodium acetate (anhydrous)', 82.03], ['Sodium acetate · 3H₂O', 136.08],
  ['Na₂HPO₄ (anhydrous)', 141.96], ['Na₂HPO₄ · 7H₂O', 268.07], ['NaH₂PO₄ (anhydrous)', 119.98], ['KH₂PO₄', 136.09], ['NaOH', 40.00], ['KOH', 56.11], ['NaHCO₃', 84.01], ['Na₂CO₃', 105.99], ['Ammonium persulfate', 228.20], ['TEMED', 116.21],
  ['Acrylamide', 71.08], ['Bis-acrylamide', 154.17], ['Sodium deoxycholate', 414.55], ['Ethidium bromide', 394.29], ['Sodium azide', 65.01], ['Citric acid (anhydrous)', 192.12], ['Sodium citrate · 2H₂O', 294.10], ['Ammonium sulfate', 132.14], ['LiCl', 42.39], ['Biotin', 244.31], ['Glutathione (reduced)', 307.32]
];
// [name, % w/w, density g/mL, MW]
B.LIQUIDS = [['HCl, 37 %', 37, 1.19, 36.46], ['Nitric acid, 70 %', 70, 1.41, 63.01], ['Sulfuric acid, 98 %', 98, 1.84, 98.08], ['Phosphoric acid, 85 %', 85, 1.685, 97.99], ['Acetic acid, glacial 99.7 %', 99.7, 1.049, 60.05], ['Ammonia solution, 28 %', 28, 0.90, 17.03], ['Formic acid, 98 %', 98, 1.22, 46.03], ['Formaldehyde, 37 %', 37, 1.09, 30.03], ['β-Mercaptoethanol, 99 %', 99, 1.114, 78.13], ['Ethanol, 100 %', 100, 0.789, 46.07], ['Methanol, 100 %', 100, 0.792, 32.04], ['DMSO, 100 %', 100, 1.10, 78.13], ['Glycerol, 100 %', 100, 1.26, 92.09]];
const MWU = ['g/mol (Da)', 'kDa'];
const CU = [{ g: 'Molar', items: Object.keys(M.molar) }, { g: 'Mass per volume', items: Object.keys(M.mass) }];
const mwOf = p => { const v = B.n(p + '-mw'); return v * (B.u(p + '-mw') === 'kDa' ? 1000 : 1); };
const subst = (p, sel, mw) => `<div class="row r2">${B.sel(p + '-pre', 'Substance', [['', 'Enter a molecular weight…'], { g: 'Proteins', items: B.PROTEINS.map(x => [x[1], x[0] + ' — ' + x[1].toLocaleString('en-US')]) }, { g: 'Reagents', items: B.CHEMS.map(x => [x[1], x[0] + ' — ' + x[1]]) }], sel, { cls: '' })}${B.vu(p + '-mw', 'Molecular weight', mw, MWU, MWU[0], { hint: 'Use the hydrate’s weight if yours has water' })}</div>`;
const allUnits = ({ molar, mass }) => [
  Object.keys(M.molar).slice(0, 5).map(u => [u, molar != null ? molar / M.molar[u] : NaN]),
  ['g/L', 'mg/mL', 'µg/mL', 'ng/µL', '% (w/v)'].map(u => [u, mass != null ? mass / M.mass[u] : NaN])
];

B.tool({
  id: 'conc', group: 'Solutions', title: 'Concentration & molarity',
  blurb: 'Convert molarity to mass concentration for chemicals and proteins, work out how much to weigh for a solution, or find the molarity of a concentrated stock.',
  kw: 'molar mass mg/mL µM nM weigh prepare stock protein chemical molecular weight percent w/v acid density',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('Convert a concentration', `${subst('cn', 66463, 66463)}
      <div class="row">${B.vu('cn-val', 'Concentration', '2', CU, 'mg/mL')}</div>
      <div class="out" id="cn-out" aria-live="polite"></div>`, { sub: 'Type any one; every other unit appears below. Molecular weight is only needed to move between molar and mass units.' })}
    ${B.card('Prepare a solution', `${subst('cb', 121.14, 121.14)}
      <div class="row r2">${B.sel('cb-solve', 'Find', [['mass', 'Mass to weigh'], ['conc', 'Concentration'], ['vol', 'Volume to make']], 'mass')}${B.f('cb-pur', 'Purity (%)', '100', { hint: 'Use the assay value on the bottle if below 100' })}</div>
      <div class="row">${B.vu('cb-conc', 'Concentration', '1', CU, 'M')}${B.vu('cb-vol', 'Final volume', '500', Object.keys(M.vol), 'mL')}${B.vu('cb-mass', 'Mass', '', Object.keys(M.massAbs), 'g')}</div>
      <div class="out" id="cb-out" aria-live="polite"></div>`, { sub: 'Pick what you want to find; the other two fields are your inputs.' })}
    ${B.card('Concentrated liquid stock', `<div class="row r2">${B.sel('cl-pre', 'Reagent', [['', 'Custom…'], ...B.LIQUIDS.map((l, i) => [i, l[0]])], 0)}${B.f('cl-pct', 'Strength (% w/w)', '37')}${B.f('cl-rho', 'Density (g/mL)', '1.19')}${B.f('cl-mw', 'Molecular weight', '36.46')}</div>
      <div class="row r2">${B.vu('cl-tc', 'Wanted concentration', '1', Object.keys(M.molar), 'M')}${B.vu('cl-tv', 'Final volume', '1', Object.keys(M.vol), 'L')}</div>
      <div class="out" id="cl-out" aria-live="polite"></div>`, { cls: 'wide', sub: 'Acids, ammonia, solvents and other reagents sold by % and density. Check the label: strength and density vary a little between lots.' })}
    </div>`;
    root.addEventListener('change', e => {
      const id = e.target.id;
      if ((id === 'cn-pre' || id === 'cb-pre') && e.target.value) { const p = id.slice(0, 2); B.el(p + '-mw-u').value = MWU[0]; B.put(p + '-mw', e.target.value); B.put(p + '-mw-u', MWU[0]); }
      if (id === 'cl-pre' && e.target.value !== '') { const l = B.LIQUIDS[+e.target.value]; B.put('cl-pct', l[1]); B.put('cl-rho', l[2]); B.put('cl-mw', l[3]); }
    });
    return () => {
      // A. convert
      {
        const mw = mwOf('cn'), v = B.nu('cn-val', M.molar), w = B.nu('cn-val', M.mass), isMolar = B.u('cn-val') in M.molar;
        const ok = B.check(['cn-val']);
        let molar = null, mass = null;
        if (ok) { if (isMolar) { molar = v; if (mw > 0) mass = v * mw; } else { mass = w; if (mw > 0) molar = w / mw; } }
        if (!ok) B.html('cn-out', '');
        else {
          const lead = isMolar ? (mass != null ? B.best(mass, { 'g/L': 1, 'mg/mL': 1 }, 'mg/mL') : null) : (molar != null ? B.best(molar, M.molar) : null);
          const rows = allUnits({ molar, mass });
          let h = lead ? B.big(isMolar ? 'Same concentration as mass per volume' : 'Same concentration as molarity', isMolar ? F(mass, 4) : F(lead.v, 4), isMolar ? 'g/L  (= mg/mL)' : lead.u) : '';
          if (!lead) h += B.note('Add a molecular weight to convert between molar and mass units.', 'mut');
          h += '<hr>' + rows.map(items => `<div class="kv">${items.map(([u, x]) => `<div><span>${u}</span><b>${F(x, 4)}</b></div>`).join('')}</div>`).join('<hr>');
          if (mw > 0) h += `<p>Using a molecular weight of ${F(mw, 6)} g/mol.</p>`;
          B.html('cn-out', h + `<div class="acts">${B.copyBtn('#cn-out')}</div>`);
        }
      }
      // B. prepare
      {
        const solve = B.v('cb-solve'), mw = mwOf('cb'), pur = B.n('cb-pur') / 100;
        const ids = ['cb-pur']; if (solve !== 'conc') ids.push('cb-conc'); if (solve !== 'vol') ids.push('cb-vol'); if (solve !== 'mass') ids.push('cb-mass');
        for (const k of ['conc', 'vol', 'mass']) { B.el('cb-' + k).disabled = B.el('cb-' + k + '-u').disabled = (k === solve); }
        const isMolar = B.u('cb-conc') in M.molar, ok = B.check(ids) && pur > 0 && (!isMolar || mw > 0 || false);
        const need = isMolar && !(mw > 0);
        if (!ok && !need) B.html('cb-out', '');
        else if (need) B.html('cb-out', B.note('This unit needs a molecular weight — enter it above.', 'mut'));
        else {
          let cg = null, cm = null;      // g/L and mol/L
          const cRaw = B.nu('cb-conc', isMolar ? M.molar : M.mass);
          if (solve !== 'conc') { if (isMolar) { cm = cRaw; cg = mw > 0 ? cm * mw : null; } else { cg = cRaw; cm = mw > 0 ? cg / mw : null; } }
          let V = B.nu('cb-vol', M.vol), m = B.nu('cb-mass', M.massAbs);
          let h = '';
          if (solve === 'mass') { m = cg * V / pur; }
          else if (solve === 'vol') { V = m * pur / cg; }
          else { cg = m * pur / V; cm = mw > 0 ? cg / mw : null; }
          if (solve === 'mass') { const b = B.best(m, M.massAbs, 'g'); B.el('cb-mass').value = F(b.v, 4).replace(/,/g, ''); B.el('cb-mass-u').value = b.u; }
          if (solve === 'vol') { const b = B.best(V, M.vol, 'mL'); B.el('cb-vol').value = F(b.v, 4).replace(/,/g, ''); B.el('cb-vol-u').value = b.u; }
          if (solve === 'conc') { const u = B.u('cb-conc'), f = (isMolar ? M.molar : M.mass)[u]; B.el('cb-conc').value = F((isMolar ? cm : cg) / f, 4).replace(/,/g, ''); }
          const moles = (mw > 0) ? m * pur / mw : null;
          if (solve === 'mass') h += B.big('Weigh out', F(B.best(m, M.massAbs).v, 4), B.best(m, M.massAbs).u, `<span>${F(m, 5)} g${pur < 1 ? ' (corrected for ' + F(pur * 100, 4) + ' % purity)' : ''}</span>`);
          else if (solve === 'vol') h += B.big('Final volume', F(B.best(V, M.vol).v, 4), B.best(V, M.vol).u);
          else h += B.big('Concentration', mw > 0 ? F(B.best(cm, M.molar).v, 4) : F(cg, 4), mw > 0 ? B.best(cm, M.molar).u : 'g/L', `<span>${F(cg, 4)} g/L  (= ${F(cg, 4)} mg/mL)</span>`);
          const kv = [['Mass', F(B.best(m, M.massAbs).v, 4), B.best(m, M.massAbs).u], ['Final volume', F(B.best(V, M.vol).v, 4), B.best(V, M.vol).u]];
          if (moles != null) kv.push(['Amount', F(B.best(moles, M.moles).v, 4), B.best(moles, M.moles).u]);
          if (cm != null) kv.push(['Molarity', F(B.best(cm, M.molar).v, 4), B.best(cm, M.molar).u]);
          kv.push(['Mass conc.', F(cg, 4), 'g/L']);
          h += '<hr>' + B.kv(kv);
          if (solve === 'mass') h += `<p>Dissolve in about ¾ of the final volume of water, adjust pH if needed, then bring to ${F(B.best(V, M.vol).v, 3)} ${B.best(V, M.vol).u}.</p>`;
          B.html('cb-out', h + `<div class="acts">${B.copyBtn('#cb-out')}</div>`);
        }
      }
      // C. concentrated liquid
      {
        const pct = B.n('cl-pct'), rho = B.n('cl-rho'), mw = B.n('cl-mw'), ok = B.check(['cl-pct', 'cl-rho', 'cl-mw']) && pct > 0 && rho > 0 && mw > 0;
        if (!ok) { B.html('cl-out', ''); return; }
        const molarity = pct / 100 * rho * 1000 / mw;      // mol/L
        let h = B.big('Stock molarity', F(molarity, 4), 'M', `<span>${F(pct / 100 * rho * 1000, 4)} g/L of solute</span>`);
        const tc = B.nu('cl-tc', M.molar), tv = B.nu('cl-tv', M.vol);
        if (isFinite(tc) && isFinite(tv) && tc > 0 && tv > 0) {
          const vs = tc * tv / molarity;
          h += '<hr>' + B.kv([['Add stock', F(B.best(vs, M.vol).v, 4), B.best(vs, M.vol).u, 'hl'], ['Then water to', F(B.best(tv, M.vol).v, 4), B.best(tv, M.vol).u], ['Dilution', '1 : ' + F(molarity / tc, 4)]]);
          if (vs > tv) h += B.note('The wanted concentration is higher than the stock.', 'warn');
          else h += '<p>Add the stock slowly to about ¾ of the water (acid into water, never the reverse), mix, then bring to volume.</p>';
        }
        B.html('cl-out', h);
      }
    };
  }
});
})(window);
