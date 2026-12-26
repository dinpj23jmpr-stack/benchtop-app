/* BCA protein assay: standard curve, replicate readings, dilution mode, Western loading, working reagent, standards prep */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const NSTD = 9, NS = 24, MAXR = 4, DEF_NS = 6;
const STD_C = [2000, 1500, 1000, 750, 500, 250, 125, 25, 0];
/* Example readings (generated from a smooth quadratic curve plus a little pipetting noise): clearly labelled in the UI */
const STD_RD = [[1.957, 1.911], [1.592, 1.641], [1.216, 1.192], [0.954, 0.97], [0.706, 0.687], [0.403, 0.411], [0.259, 0.25], [0.126, 0.126], [0.093, 0.095]];
const SMP = [['Lysate A', '', [0.85, 0.868]], ['Lysate B', '', [0.922, 0.902]], ['Lysate C', '5', [0.667, 0.682]], ['Lysate D (too concentrated)', '', [2.271, 2.222]]];
const FITS = [['quad', 'Quadratic (recommended)'], ['linear', 'Linear'], ['4pl', '4-parameter logistic']];
const FITNAME = { quad: 'quadratic', linear: 'linear', '4pl': '4-parameter logistic' };
const FORMATS = { plate: { name: 'Microplate', sample: 25, wr: 200, unit: 'well' }, tube: { name: 'Test tube', sample: 100, wr: 2000, unit: 'tube' } };
const LETTERS = 'ABCDEFGHIJKLMNOP';
const CIRC = '#338ced', DIAM = '#e76624';   /* validated dark-surface categorical slots 1 and 2 (dataviz skill) */

const inp = (id, val, label, extra = '') => `<input id="${id}" inputmode="decimal" value="${esc(val)}" autocomplete="off" spellcheck="false" aria-label="${esc(label)}" ${extra}>`;
const txt = (id, val, label) => `<input id="${id}" type="text" value="${esc(val)}" autocomplete="off" spellcheck="false" aria-label="${esc(label)}">`;
const rd = id => { const v = B.n(id); B.mark(id, isFinite(v) || B.v(id).trim() === ''); return v; };
const sdv = a => (a.length > 1 ? M.sd(a) : NaN);
const cvPct = a => (a.length > 1 && M.mean(a) !== 0 ? M.sd(a) / M.mean(a) * 100 : NaN);
const f3 = v => F(v, 3);
let lastTSV = '', chartData = null, redraw = null;

/* set many fields at once without one event per field, then notify once */
function setMany(map) {
  Object.entries(map).forEach(([id, v]) => { B.set(id, v); const e = B.el(id); if (e) { if (e.type === 'checkbox') e.checked = !!v; else e.value = v; } });
  B.el('bc-nrep').dispatchEvent(new Event('input', { bubbles: true }));
}

/* ───────── analysis ───────── */
function analyse() {
  const nrep = +B.v('bc-nrep') || 2, sub = B.on('bc-sub'), kind = B.v('bc-fit') || 'quad';
  const std = [];
  for (let i = 0; i < NSTD; i++) {
    const c = rd('bc-sc' + i), raw = [];
    for (let r = 0; r < nrep; r++) { const v = rd(`bc-s${i}-${r}`); if (isFinite(v)) raw.push(v); }
    std.push({ i, c, raw, use: B.on('bc-su' + i) });
  }
  const blankRow = std.find(s => s.c === 0 && s.raw.length);
  const blank = sub && blankRow ? M.mean(blankRow.raw) : 0;
  const pts = [];
  std.forEach(s => {
    s.n = s.raw.length; s.mean = s.n ? M.mean(s.raw) : NaN; s.cv = cvPct(s.raw);
    s.corr = s.raw.map(v => v - blank); s.cmean = s.n ? M.mean(s.corr) : NaN;
    s.isBlank = sub && s.c === 0;
    s.fit = s.n > 0 && isFinite(s.c) && s.c >= 0 && !s.isBlank && s.use;
    if (s.fit) s.corr.forEach(a => pts.push({ c: s.c, a, i: s.i }));
  });
  const concs = [...new Set(pts.map(p => p.c))];
  const need = kind === '4pl' ? 5 : kind === 'quad' ? 3 : 2;
  let model = null, err = '';
  if (concs.length < need) err = `A ${FITNAME[kind]} fit needs readings for at least ${need} different standard concentrations.`;
  else {
    try { model = M.stdCurve(pts.map(p => p.c), pts.map(p => p.a), kind); } catch (e) { model = null; }
    if (!model || !isFinite(model.r2) || !model.coef || model.coef.some(v => !isFinite(v))) { model = null; err = 'The curve could not be fitted. Check the readings and the standards you have switched on.'; }
  }
  const positive = concs.filter(c => c > 0);
  const lowC = positive.length ? Math.min(...positive) : NaN, highC = concs.length ? Math.max(...concs) : NaN;
  std.forEach(s => { s.rec = model && s.fit && s.c > 0 ? model.inv(s.cmean) / s.c * 100 : NaN; });
  const an = { nrep, sub, kind, std, blank, blankRow, pts, model, err, lowC, highC, concs, samples: [] };

  /* samples */
  const ns = Math.max(1, Math.min(NS, B.get('bc-ns', DEF_NS))), mode = B.v('bc-dm') || 'f';
  const defF = B.n('bc-dd'), defA = B.n('bc-dda'), defB = B.n('bc-ddb');
  const defFactor = mode === 'n' ? 1 : mode === 'f' ? (defF > 0 ? defF : NaN) : (defA > 0 && defB >= 0 ? (defA + defB) / defA : NaN);
  for (let i = 0; i < ns; i++) {
    const raw = []; for (let r = 0; r < nrep; r++) { const v = rd(`bc-r${i}-${r}`); if (isFinite(v)) raw.push(v); }
    ['bc-d' + i, 'bc-da' + i, 'bc-db' + i].forEach(id => rd(id));
    if (!raw.length) continue;
    const name = B.v('bc-n' + i).trim() || 'Sample ' + (i + 1);
    let fac = defFactor, own = false;
    if (mode === 'f') { const v = B.n('bc-d' + i); if (v > 0) { fac = v; own = true; } }
    else if (mode === 'v') { const a = B.n('bc-da' + i), b = B.n('bc-db' + i); if (a > 0 && b >= 0) { fac = (a + b) / a; own = true; } }
    const corr = raw.map(v => v - blank), amean = M.mean(corr);
    const s = { i, name, raw, corr, amean, fac, own, flags: [] };
    if (model) {
      const cs = corr.map(a => model.inv(a)); s.cs = cs;
      const okAll = cs.every(isFinite);
      s.cwell = okAll ? M.mean(cs) : NaN; s.cwellSD = okAll ? sdv(cs) : NaN;
      if (!okAll) s.status = amean > model.f(highC) ? 'high' : amean <= 0 ? 'none' : 'invalid';
      else if (s.cwell > highC) s.status = 'high';
      else if (s.cwell <= 0) s.status = 'none';
      else if (s.cwell < lowC) s.status = 'low';
      else s.status = 'ok';
      if (isFinite(s.cwell) && isFinite(fac)) { s.act = s.cwell * fac / 1000; s.actSD = s.cwellSD * fac / 1000; s.cv = s.cwell > 0 ? s.cwellSD / s.cwell * 100 : NaN; }
      if (s.status === 'high') { const est = isFinite(s.cwell) ? s.cwell : highC; s.extra = Math.max(2, Math.ceil(est / (0.6 * highC))); }
    }
    an.samples.push(s);
  }
  an.ns = ns; an.mode = mode; an.defFactor = defFactor;
  return an;
}

/* ───────── standard-curve chart ───────── */
function drawFit(svg, d) {
  const w = svg.clientWidth || 600, h = svg.clientHeight || 330;
  if (!d || !d.model) { svg.innerHTML = ''; return; }
  const narrow = w < 480, L = 50, R = 16, T = 38, Bm = 42, pw = w - L - R, ph = h - T - Bm;
  const x = c => L + c / d.xmax * pw, y = a => T + ph - a / d.ymax * ph;
  let s = '';
  B.niceTicks(0, d.ymax, 5).forEach(t => { s += `<line x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}" stroke="rgba(255,255,255,.12)"/><text x="${L - 7}" y="${y(t) + 4}" text-anchor="end">${F(t, 3)}</text>`; });
  B.niceTicks(0, d.xmax, w < 480 ? 4 : 6).forEach(t => { s += `<line x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${T + ph}" stroke="rgba(255,255,255,.07)"/><text x="${x(t)}" y="${T + ph + 17}" text-anchor="middle">${F(t, 4)}</text>`; });
  s += `<line x1="${L}" x2="${w - R}" y1="${T + ph}" y2="${T + ph}" stroke="rgba(255,255,255,.35)"/>`;
  s += `<text x="${L + pw / 2}" y="${h - 4}" text-anchor="middle">Protein standard (µg/mL)</text>`;
  s += `<text transform="translate(12 ${T + ph / 2}) rotate(-90)" text-anchor="middle">A₅₆₂ (blank-subtracted)</text>`;
  /* fit curve, dashed outside the measured standard range */
  let path = '', open = false;
  for (let k = 0; k <= 120; k++) {
    const c = d.xmax * k / 120, a = d.model.f(c);
    if (!isFinite(a) || a > d.ymax * 1.02 || a < -d.ymax * 0.04) { open = false; continue; }
    path += `${open ? 'L' : 'M'}${x(c).toFixed(1)},${y(a).toFixed(1)} `; open = true;
  }
  s += `<path d="${path}" fill="none" stroke="rgba(245,243,239,.7)" stroke-width="2" stroke-linejoin="round"/>`;
  /* standards */
  d.pts.forEach(p => { s += `<circle cx="${x(p.c)}" cy="${y(p.a)}" r="4.5" fill="${CIRC}" style="stroke:var(--panel);stroke-width:2"><title>${F(p.c, 4)} µg/mL: A ${f3(p.a)}</title></circle>`; });
  d.off.forEach(p => { s += `<circle cx="${x(p.c)}" cy="${y(p.a)}" r="4.5" fill="none" stroke="${CIRC}" stroke-dasharray="2 2"><title>${F(p.c, 4)} µg/mL: A ${f3(p.a)} (switched off)</title></circle>`; });
  /* samples: drop line to the axis, diamond marker */
  d.smp.forEach(m => {
    const inR = isFinite(m.cwell) && m.cwell <= d.xmax;
    const cx = inR ? x(m.cwell) : w - R - 4, cy = Math.max(T + 6, y(Math.min(m.amean, d.ymax)));
    if (inR) s += `<line x1="${cx}" x2="${cx}" y1="${cy}" y2="${T + ph}" stroke="${DIAM}" stroke-dasharray="3 3" opacity=".55"/>`;
    s += `<path d="M${cx},${cy - 6.5} L${cx + 6.5},${cy} L${cx},${cy + 6.5} L${cx - 6.5},${cy} Z" fill="${inR ? DIAM : 'none'}" stroke="${inR ? 'var(--panel)' : DIAM}" stroke-width="${inR ? 2 : 1.6}"><title>${esc(m.name)}: A ${f3(m.amean)}${isFinite(m.cwell) ? ' → ' + F(m.cwell, 3) + ' µg/mL in the well' : ''}${inR ? '' : ' (outside the standard range)'}</title></path>`;
  });
  /* legend */
  let lx = L;
  s += `<circle cx="${lx + 5}" cy="14" r="4.5" fill="${CIRC}"/><text x="${lx + 15}" y="18">Standards</text>`; lx += 92;
  s += `<line x1="${lx}" x2="${lx + 18}" y1="14" y2="14" stroke="rgba(245,243,239,.7)" stroke-width="2"/><text x="${lx + 24}" y="18">${narrow ? 'Fit' : FITNAME[d.kind] + ' fit'}</text>`; lx += 24 + (narrow ? 20 : FITNAME[d.kind].length * 6.6 + 34);
  if (d.smp.length) s += `<path d="M${lx + 6},7.5 L${lx + 12.5},14 L${lx + 6},20.5 L${lx - .5},14 Z" fill="${DIAM}"/><text x="${lx + 18}" y="18">${narrow ? 'Samples' : 'Your samples'}</text>`;
  svg.innerHTML = s;
}

/* ───────── standards preparation (Pierce-style scheme, generalised) ───────── */
function prepPlan(concs, S, V) {
  const items = concs.filter(c => c > 0).sort((a, b) => b - a).map(c => ({ c, drawn: 0 }));
  const blank = concs.some(c => c === 0);
  const made = [];
  items.forEach(it => {
    if (Math.abs(it.c - S) < 1e-9) it.src = { stock: true, asis: true };
    else {
      const cand = [{ stock: true, c: S }, ...made.map(m => ({ item: m, c: m.c }))].filter(x => x.c > it.c);
      if (!cand.length) it.err = 'Higher than the stock concentration';
      else {
        const near = cand.filter(x => x.c <= 2 * it.c + 1e-9);
        it.src = near.length ? near.reduce((a, b) => (b.c > a.c ? b : a)) : cand.reduce((a, b) => (b.c < a.c ? b : a));
      }
    }
    made.push(it);
  });
  let stockUsed = 0;
  [...items].reverse().forEach(it => {
    it.need = V + it.drawn;
    if (it.err) return;
    if (it.src.asis) { it.take = it.need; it.dil = 0; stockUsed += it.take; return; }
    it.take = it.need * it.c / it.src.c; it.dil = it.need - it.take;
    if (it.src.stock) stockUsed += it.take; else it.src.item.drawn += it.take;
  });
  items.forEach((it, k) => { it.letter = LETTERS[k] || String(k + 1); });
  if (blank) items.push({ c: 0, blank: true, need: V, dil: V, letter: LETTERS[items.length] || String(items.length + 1) });
  return { items, stockUsed, diluent: items.reduce((a, it) => a + (it.dil || 0), 0) };
}

/* ───────── the tool ───────── */
B.tool({
  id: 'bca', group: 'Protein', title: 'BCA protein assay',
  blurb: 'Enter your standard and sample readings (duplicates or more): blank-subtract, fit the standard curve, convert to the real concentration of each sample with its dilution, and plan your Western blot loading.',
  kw: 'bca pierce bradford protein assay standard curve duplicate absorbance 562 bsa lysate dilution factor western blot loading working reagent quantification',
  render(root) {
    const stdRows = STD_C.map((c, i) => `<tr><td data-l="Standard (µg/mL)">${inp('bc-sc' + i, c, `Standard ${i + 1} concentration in µg/mL`)}</td>${[0, 1, 2, 3].map(r => `<td class="rc${r}" data-l="A₅₆₂ reading ${r + 1}">${inp(`bc-s${i}-${r}`, STD_RD[i][r] ?? '', `Standard ${i + 1}, reading ${r + 1}`)}</td>`).join('')}<td class="num" data-l="Mean, blank-subtracted" id="bc-sm${i}"></td><td class="num" data-l="CV of readings" id="bc-scv${i}"></td><td class="num" data-l="Curve recovery" id="bc-srec${i}"></td><td data-l="Use in fit" style="text-align:center"><input type="checkbox" id="bc-su${i}" checked aria-label="Use standard ${i + 1} in the fit"></td></tr>`).join('');
    const smpRows = Array.from({ length: NS }, (_, i) => {
      const ex = SMP[i];
      return `<tr id="bc-row${i}"${i >= DEF_NS ? ' hidden' : ''}><td data-l="Sample name">${txt('bc-n' + i, ex ? ex[0] : '', `Sample ${i + 1} name`)}</td><td class="cf" data-l="Dilution (×)">${inp('bc-d' + i, ex ? ex[1] : '', `Sample ${i + 1} dilution factor`, 'placeholder="default"')}</td><td class="cv" data-l="Sample (µL)">${inp('bc-da' + i, '', `Sample ${i + 1} sample volume in µL`, 'placeholder="default"')}</td><td class="cv" data-l="Diluent (µL)">${inp('bc-db' + i, '', `Sample ${i + 1} diluent volume in µL`, 'placeholder="default"')}</td>${[0, 1, 2, 3].map(r => `<td class="rc${r}" data-l="A₅₆₂ reading ${r + 1}">${inp(`bc-r${i}-${r}`, ex ? ex[2][r] ?? '' : '', `Sample ${i + 1}, reading ${r + 1}`)}</td>`).join('')}</tr>`;
    }).join('');
    root.innerHTML = `<div class="grid">
    ${B.card('1 · Standard curve', `<div class="row" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))">${B.sel('bc-nrep', 'Readings per standard and sample', [['2', '2 (duplicates)'], ['3', '3 (triplicates)'], ['4', '4']], '2')}${B.sel('bc-fit', 'Curve fit', FITS, 'quad')}<div style="display:flex;align-items:flex-end;padding-bottom:6px">${B.chk('bc-sub', 'Subtract blank (the 0 µg/mL standard)', true)}</div></div>
      <p class="note" id="bc-ex"></p>
      <div class="scroll"><table class="stack dense" id="bc-st"><thead><tr><th>Standard (µg/mL)</th><th class="rc0">A₅₆₂ 1</th><th class="rc1">A₅₆₂ 2</th><th class="rc2">A₅₆₂ 3</th><th class="rc3">A₅₆₂ 4</th><th class="num">Mean, blank-subtracted</th><th class="num">CV</th><th class="num">Recovery</th><th style="text-align:center">Use</th></tr></thead><tbody>${stdRows}</tbody></table></div>
      <div class="bar">${B.btn('Clear readings', 'clear', { cls: 'sm' })}${B.btn('Load example data', 'example', { cls: 'sm ghost' })}</div>
      <details><summary>Paste readings from a plate reader or spreadsheet</summary><div>
        <label class="f" for="bc-paste"><span>One row per line, one column per replicate (tab, space or semicolon separated)</span><textarea id="bc-paste" rows="5" data-keep="0" spellcheck="false" placeholder="1.957&#9;1.911&#10;1.592&#9;1.641&#10;…"></textarea></label>
        <div class="bar">${B.btn('Fill standards (in table order)', 'pastestd', { cls: 'sm' })}${B.btn('Fill samples', 'pastesmp', { cls: 'sm' })}</div>
        <p class="note mut">For samples a text first column is used as the sample name.</p></div></details>
      <div class="out" id="bc-fo" aria-live="polite"><div id="bc-fs"></div><svg class="chart panelsvg" id="bc-svg" style="height:330px" role="img" aria-label="Standard curve with your samples marked"></svg></div>`, { cls: 'wide', sub: 'Pierce-style BCA: readings at 562 nm after 30 min at 37 °C. Blank-subtracted readings of all standards are fitted; each sample reading is then converted through the curve.' })}
    ${B.card('2 · Samples and real concentration', `<div class="row" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))">${B.sel('bc-dm', 'How did you dilute?', [['f', 'Dilution factor (e.g. 10×)'], ['v', 'Sample + diluent volumes'], ['n', 'Not diluted']], 'f')}
        <span class="df">${B.f('bc-dd', 'Default dilution factor (×)', '10', { hint: '10× means 1 part sample in 10 parts total' })}</span>
        <span class="dv">${B.f('bc-dda', 'Default: sample (µL)', '5')}</span><span class="dv">${B.f('bc-ddb', 'Default: diluent (µL)', '45')}</span>
        ${B.f('bc-mw', 'Protein MW (kDa), optional', '', { hint: 'Adds µM' })}</div>
      <p class="note mut">Rows left blank use the default dilution. Standards and samples get the same working reagent volume, so only your own pre-dilution needs correcting.</p>
      <div class="scroll"><table class="stack dense" id="bc-smt"><thead><tr><th>Sample</th><th class="cf">Dilution (×)</th><th class="cv">Sample (µL)</th><th class="cv">Diluent (µL)</th><th class="rc0">A₅₆₂ 1</th><th class="rc1">A₅₆₂ 2</th><th class="rc2">A₅₆₂ 3</th><th class="rc3">A₅₆₂ 4</th></tr></thead><tbody>${smpRows}</tbody></table></div>
      <div class="bar">${B.btn('Add sample', 'add', { cls: 'sm' })}${B.btn('Remove last', 'rem', { cls: 'sm ghost' })}<span class="sp"></span><span class="note mut" id="bc-cnt"></span></div>
      <div class="out" id="bc-res" aria-live="polite"></div>`, { cls: 'wide' })}
    ${B.card('3 · Western blot loading', `<div class="row r3">${B.f('bc-lt', 'Protein per lane (µg)', '20')}${B.f('bc-lv', 'Lane volume (µL)', '20')}${B.sel('bc-lb', 'Loading buffer', [['2', '2×'], ['3', '3×'], ['4', '4× Laemmli'], ['5', '5×'], ['6', '6×']], '4')}</div>
      <div class="out" id="bc-wb" aria-live="polite"></div>`, { cls: 'wide', sub: 'Uses the concentrations from step 2. The lysate, loading buffer and lysis buffer (or water) add up to one lane.' })}
    ${B.card('Working reagent', `<div class="row">${B.sel('bc-wf', 'Assay format', [['plate', 'Microplate'], ['tube', 'Test tube']], 'plate')}${B.f('bc-wn', 'Wells or tubes', '', { hint: 'Blank = counted from your data' })}${B.f('bc-wo', 'Extra (%)', '10')}</div>
      <div class="out" id="bc-wr" aria-live="polite"></div>`, { sub: 'Working reagent is 50 parts BCA Reagent A to 1 part Reagent B. Make it fresh.' })}
    ${B.card('Prepare the standards', `<div class="row r2">${B.f('bc-pk', 'BSA stock (µg/mL)', '2000', { hint: '2 mg/mL = 2000 µg/mL' })}${B.f('bc-pv', 'Volume of each standard (µL)', '300', { hint: 'Duplicates of 25 µL need about 60 µL' })}</div>
      <div class="out" id="bc-pp" aria-live="polite"></div>`, { sub: 'Follows the standards in table 1. Dilute with the same buffer as your samples.' })}
    </div>`;

    redraw = B.chart(B.el('bc-svg'), () => drawFit(B.el('bc-svg'), chartData));

    return () => {
      const an = analyse(), nrep = an.nrep, ns = an.ns, mode = an.mode;
      /* show only the columns and rows in use */
      for (let r = 0; r < MAXR; r++) B.$$('.rc' + r, root).forEach(e => { e.hidden = r >= nrep; });
      B.$$('.cf', root).forEach(e => { e.hidden = mode !== 'f'; }); B.$$('.cv', root).forEach(e => { e.hidden = mode !== 'v'; });
      B.$$('.df', root).forEach(e => { e.hidden = mode !== 'f'; }); B.$$('.dv', root).forEach(e => { e.hidden = mode !== 'v'; });
      for (let i = 0; i < NS; i++) B.el('bc-row' + i).hidden = i >= ns;
      B.html('bc-cnt', `${ns} of ${NS} rows`);

      /* example notice */
      const isEx = STD_RD.every((rr, i) => rr.every((v, r) => B.n(`bc-s${i}-${r}`) === v)) && SMP.every((e, i) => e[2].every((v, r) => B.n(`bc-r${i}-${r}`) === v));
      B.html('bc-ex', isEx ? '<b>Example readings are loaded</b> (made-up numbers so you can see how it works). Press “Clear readings” and type yours.' : '');
      B.el('bc-ex').className = 'note' + (isEx ? ' warn' : ''); B.el('bc-ex').hidden = !isEx;

      /* standards table output */
      an.std.forEach(s => {
        const set = (id, t) => { B.el(id + s.i).textContent = t; };
        set('bc-sm', !s.n ? '' : s.isBlank ? `${f3(s.mean)} blank` : f3(s.cmean));
        set('bc-scv', s.n > 1 && isFinite(s.cv) ? s.cv.toFixed(1) + ' %' : '');
        set('bc-srec', isFinite(s.rec) ? s.rec.toFixed(0) + ' %' : '');
        B.el('bc-srec' + s.i).style.color = isFinite(s.rec) && (s.rec < 85 || s.rec > 115) ? 'var(--warn)' : '';
        B.el('bc-scv' + s.i).style.color = s.cv > 10 ? 'var(--warn)' : '';
      });

      /* fit panel */
      const fl = [];
      const m = an.model;
      if (!m) {
        B.html('bc-fs', B.note(an.err || 'Enter the standard readings above.', 'mut'));
        chartData = null; redraw();
      } else {
        const nsd = an.std.filter(s => s.fit).length;
        const vertex = m.type === 'quad' && m.coef[2] < 0 ? -m.coef[1] / (2 * m.coef[2]) : NaN;
        if (m.r2 < 0.99) fl.push(B.flag('warn', `R² ${m.r2.toFixed(4)} is below 0.99: look for a pipetting error. You can switch a standard off in the Use column.`));
        else fl.push(B.flag('ok', `R² ${m.r2.toFixed(4)}: the curve fits the standards well.`));
        if (m.type === 'quad' && vertex > 0 && vertex < an.highC) fl.push(B.flag('warn', 'The quadratic bends back down inside the standard range. Switch off the top standard or use the 4-parameter fit.'));
        if (nsd < 5 && m.type !== 'linear') fl.push(B.flag('warn', `Only ${nsd} standards are in the fit. Pierce recommends the full 8-point series.`));
        const badRec = an.std.filter(s => isFinite(s.rec) && (s.rec < 85 || s.rec > 115));
        if (badRec.length) fl.push(B.flag('warn', `Standards read back outside 85–115 % of their value: ${badRec.map(s => F(s.c, 4)).join(', ')} µg/mL.`));
        const badCv = an.std.filter(s => s.cv > 10);
        if (badCv.length) fl.push(B.flag('warn', `Replicates differ by more than 10 % (CV) at ${badCv.map(s => F(s.c, 4)).join(', ')} µg/mL.`));
        if (an.sub && !an.blankRow) fl.push(B.flag('warn', 'No blank readings found (a 0 µg/mL standard). Readings are used as entered, without blank subtraction.'));
        let h = B.big('Standard curve', `R² ${m.r2.toFixed(4)}`, '', `<span>${FITNAME[m.type][0].toUpperCase() + FITNAME[m.type].slice(1)} fit to ${an.pts.length} readings</span>`);
        h += '<hr>' + B.kv([['Blank', an.blankRow && an.sub ? f3(an.blank) : '—', an.blankRow && an.sub ? 'A₅₆₂' : ''], ['Measuring range', `${F(an.lowC, 4)} – ${F(an.highC, 4)}`, 'µg/mL'], ['Standards in fit', nsd]]);
        h += `<p class="mono" style="font-size:13px;overflow-wrap:anywhere;margin-top:12px">${esc(m.eq)}</p><ul class="fls">${fl.join('')}</ul>`;
        B.html('bc-fs', h);
        const ys = [...an.pts.map(p => p.a), ...an.samples.map(s => s.amean)].filter(isFinite);
        const off = []; an.std.forEach(s => { if (s.n && !s.fit && !s.isBlank && isFinite(s.c)) s.corr.forEach(a => off.push({ c: s.c, a })); });
        chartData = { model: m, kind: m.type, pts: an.pts, off, xmax: an.highC * 1.06, ymax: Math.max(...ys, 0.1) * 1.08, smp: an.samples.filter(s => isFinite(s.amean)) };
        redraw();
      }

      /* sample results */
      const S = an.samples, hasMW = B.n('bc-mw') > 0, mw = B.n('bc-mw');
      lastTSV = '';
      if (!S.length) B.html('bc-res', B.note('Type the sample readings above to see their concentrations.', 'mut'));
      else if (!m) B.html('bc-res', B.note('The standard curve is needed first (step 1).', 'mut'));
      else {
        const rows = S.map(s => {
          const tags = [];
          if (s.status === 'high') tags.push(`<span class="tag r">Above range</span> dilute about ${s.extra}× more (total ≈ ${F(s.extra * (isFinite(s.fac) ? s.fac : 1), 3)}×)`);
          else if (s.status === 'low') tags.push(`<span class="tag w">Below range</span> use less dilution than ${isFinite(s.fac) ? F(s.fac, 3) + '×' : 'this'}, or concentrate`);
          else if (s.status === 'none') tags.push('<span class="tag w">Not detected</span> at or below the blank');
          else if (s.status === 'invalid') tags.push('<span class="tag r">Check reading</span> cannot be read off the curve');
          if (s.cv > 10 && s.status === 'ok') tags.push('<span class="tag w">Replicates differ</span>');
          if (!isFinite(s.fac)) tags.push('<span class="tag w">No dilution set</span>');
          if (!tags.length) tags.push('<span class="tag">In range</span>');
          s.note = tags.join(' ');
          const fac = s.fac, hasF = isFinite(fac);
          s.show = s.status === 'high' ? (hasF ? '> ' + F(an.highC * fac / 1000, 3) : '—') : s.status === 'low' ? (hasF ? '< ' + F(an.lowC * fac / 1000, 3) : '—') : s.status === 'ok' && isFinite(s.act) ? F(s.act, 3) : '—';
          const wellTxt = s.status === 'high' ? '> ' + F(an.highC, 4) : s.status === 'low' ? '< ' + F(an.lowC, 4) : isFinite(s.cwell) && s.status === 'ok' ? F(s.cwell, 3) : '—';
          s.wellTxt = wellTxt;
          const act = s.status === 'ok' && isFinite(s.act) ? `<b>${s.show}</b>${isFinite(s.actSD) ? ` <span style="color:var(--pmut)">± ${F(s.actSD, 2)}</span>` : ''}${hasMW ? `<br><span style="color:var(--pmut)">${F(s.act / mw * 1000, 3)} µM</span>` : ''}` : `<b>${s.show}</b>`;
          return `<tr><td class="name" data-l="Sample">${esc(s.name)}</td><td class="num" data-l="Mean A₅₆₂ − blank">${f3(s.amean)}</td><td class="num" data-l="In the well (µg/mL)">${wellTxt}</td><td class="num" data-l="Dilution">${isFinite(s.fac) ? F(s.fac, 3) + '×' : '—'}</td><td class="num" data-l="Real concentration (mg/mL)">${act}</td><td class="num" data-l="CV">${s.status === 'ok' && isFinite(s.cv) ? s.cv.toFixed(1) + ' %' : '—'}</td><td data-l="Check">${s.note}</td></tr>`;
        }).join('');
        let h = `<div class="scroll"><table class="stack"><thead><tr><th>Sample</th><th class="num">Mean A₅₆₂ − blank</th><th class="num">In the well (µg/mL)</th><th class="num">Dilution</th><th class="num">Real concentration (mg/mL)</th><th class="num">CV</th><th>Check</th></tr></thead><tbody>${rows}</tbody></table></div>`;
        h += `<p>mg/mL is the same as µg/µL and g/L.${hasMW ? ' µM = mg/mL ÷ kDa × 1000.' : ''}</p>`;
        h += `<div class="acts">${B.btn('Copy results for Excel', 'copyres', { cls: 'sm' })}</div>`;
        B.html('bc-res', h);
        lastTSV = ['Sample\tMean A562 (blank-subtracted)\tIn the well (ug/mL)\tDilution factor\tConcentration (mg/mL)\tSD (mg/mL)\tCV (%)' + (hasMW ? '\tuM' : '') + '\tCheck'].concat(S.map(s => [s.name, +s.amean.toFixed(4), s.wellTxt === '—' ? '' : s.wellTxt, isFinite(s.fac) ? +s.fac.toPrecision(4) : '', s.status === 'ok' && isFinite(s.act) ? +s.act.toPrecision(4) : s.show === '—' ? '' : s.show, s.status === 'ok' && isFinite(s.actSD) ? +s.actSD.toPrecision(2) : '', s.status === 'ok' && isFinite(s.cv) ? +s.cv.toFixed(1) : '', ...(hasMW ? [s.status === 'ok' && isFinite(s.act) ? +(s.act / mw * 1000).toPrecision(4) : ''] : []), s.note.replace(/<[^>]+>/g, '')].join('\t'))).join('\n');
      }

      /* Western loading */
      {
        const T = B.n('bc-lt'), V = B.n('bc-lv'), X = +B.v('bc-lb') || 4;
        B.check(['bc-lt', 'bc-lv']);
        if (!S.length || !m) B.html('bc-wb', B.note('Appears once the samples above have a concentration.', 'mut'));
        else if (!(T > 0) || !(V > 0)) B.html('bc-wb', B.note('Enter the amount of protein and the volume for one lane.', 'mut'));
        else {
          const buf = V / X;
          const rows = S.map(s => {
            if (s.status !== 'ok' || !isFinite(s.act) || !(s.act > 0)) return `<tr><td class="name" data-l="Sample">${esc(s.name)}</td><td class="num" data-l="mg/mL">${s.show || '—'}</td><td colspan="4" data-l="Note"><span class="tag ${s.status === 'low' || s.status === 'none' ? 'w' : 'r'}">Out of range</span> ${s.status === 'low' || s.status === 'none' ? 're-measure with less dilution first' : 're-measure at a higher dilution first'}</td></tr>`;
            const lys = T / s.act, fill = V - buf - lys;
            const tag = fill < -1e-9 ? `<span class="tag r">Too dilute</span> at most ${F(s.act * (V - buf), 3)} µg fits in ${F(V, 3)} µL` : lys < 1 ? '<span class="tag w">Under 1 µL</span> dilute the lysate first' : '<span class="tag">OK</span>';
            return `<tr><td class="name" data-l="Sample">${esc(s.name)}</td><td class="num" data-l="mg/mL">${F(s.act, 3)}</td><td class="num" data-l="Lysate (µL)"><b>${fill < -1e-9 ? '—' : f3(lys)}</b></td><td class="num" data-l="${X}× loading buffer (µL)">${f3(buf)}</td><td class="num" data-l="Lysis buffer or water (µL)">${fill < -1e-9 ? '—' : f3(Math.max(fill, 0))}</td><td data-l="Note">${tag}</td></tr>`;
          }).join('');
          B.html('bc-wb', `<div class="scroll"><table class="stack"><thead><tr><th>Sample</th><th class="num">mg/mL</th><th class="num">Lysate (µL)</th><th class="num">${X}× buffer (µL)</th><th class="num">Lysis buffer or water (µL)</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div><p>Each lane: ${F(T, 3)} µg in ${F(V, 3)} µL. Make a little extra for pipetting, and boil per your antibody’s protocol.</p>`);
        }
      }

      /* working reagent */
      {
        const fm = FORMATS[B.v('bc-wf')] || FORMATS.plate, extra = B.n('bc-wo');
        const used = an.std.filter(s => s.n).length;
        const auto = nrep * (used + S.length), nIn = B.n('bc-wn'), n = nIn > 0 ? nIn : auto;
        if (!(n > 0)) B.html('bc-wr', B.note('Enter your readings or the number of wells to see the volumes.', 'mut'));
        else {
          const ov = isFinite(extra) && extra >= 0 ? extra : 10, tot = n * fm.wr * (1 + ov / 100) / 1000;     // mL
          B.html('bc-wr', B.big('Working reagent', F(tot, 3), 'mL', `<span>${F(n, 4)} ${fm.unit}s × ${F(fm.wr, 4)} µL + ${F(ov, 3)} % extra${nIn > 0 ? '' : ' (counted from your data)'}</span>`) + '<hr>' + B.kv([['Reagent A', F(tot * 50 / 51, 3), 'mL'], ['Reagent B', F(tot / 51 * 1000, 3), 'µL'], [`Sample per ${fm.unit}`, F(fm.sample, 4), 'µL']]) + `<p>Mix well, add ${F(fm.wr, 4)} µL to ${F(fm.sample, 4)} µL of each standard and sample, shake for 30 s, cover, and incubate at 37 °C for 30 min. Cool to room temperature and read at 562 nm.</p>`);
        }
      }

      /* standards preparation */
      {
        const S0 = B.n('bc-pk'), V0 = B.n('bc-pv'); B.check(['bc-pk', 'bc-pv']);
        const concs = an.std.map(s => s.c).filter(c => isFinite(c) && c >= 0);
        if (!(S0 > 0) || !(V0 > 0) || !concs.length) B.html('bc-pp', B.note('Enter the stock concentration and the volume you want of each standard.', 'mut'));
        else {
          const pl = prepPlan(concs, S0, V0);
          const rows = pl.items.map(it => {
            if (it.blank) return `<tr><td class="name" data-l="Tube">${it.letter}</td><td class="num" data-l="µg/mL">0</td><td data-l="Take">—</td><td class="num" data-l="Diluent (µL)">${f3(it.dil)}</td><td class="num" data-l="Final (µL)">${f3(it.need)}</td></tr>`;
            if (it.err) return `<tr><td class="name" data-l="Tube">${it.letter}</td><td class="num" data-l="µg/mL">${F(it.c, 4)}</td><td colspan="3" data-l="Note"><span class="tag r">${it.err}</span></td></tr>`;
            const from = it.src.asis ? 'stock, undiluted' : it.src.stock ? 'stock' : `tube ${it.src.item.letter} (${F(it.src.item.c, 4)})`;
            return `<tr><td class="name" data-l="Tube">${it.letter}</td><td class="num" data-l="µg/mL">${F(it.c, 4)}</td><td data-l="Take">${f3(it.take)} µL from ${from}</td><td class="num" data-l="Diluent (µL)">${it.dil > 1e-9 ? f3(it.dil) : '—'}</td><td class="num" data-l="Final (µL)">${f3(it.need)}</td></tr>`;
          }).join('');
          B.html('bc-pp', `<div class="scroll"><table class="stack"><thead><tr><th>Tube</th><th class="num">µg/mL</th><th>Take</th><th class="num">Diluent (µL)</th><th class="num">Final (µL)</th></tr></thead><tbody>${rows}</tbody></table></div><p>Total: ${F(pl.stockUsed, 4)} µL of stock and ${F(pl.diluent, 4)} µL of diluent. Make the tubes in the order shown, mixing each before you draw from it.</p>`);
        }
      }
    };
  },
  act(name, el) {
    const nrep = +B.v('bc-nrep') || 2;
    if (name === 'copyres') { B.copy(lastTSV, el); return; }
    if (name === 'add') { B.set('bc-ns', Math.min(NS, B.get('bc-ns', DEF_NS) + 1)); setMany({}); return; }
    if (name === 'rem') { B.set('bc-ns', Math.max(1, B.get('bc-ns', DEF_NS) - 1)); setMany({}); return; }
    if (name === 'clear') {
      const o = {};
      for (let i = 0; i < NSTD; i++) for (let r = 0; r < MAXR; r++) o[`bc-s${i}-${r}`] = '';
      for (let i = 0; i < NS; i++) { o['bc-n' + i] = ''; o['bc-d' + i] = ''; o['bc-da' + i] = ''; o['bc-db' + i] = ''; for (let r = 0; r < MAXR; r++) o[`bc-r${i}-${r}`] = ''; }
      setMany(o); return;
    }
    if (name === 'example') {
      const o = { 'bc-nrep': '2', 'bc-fit': 'quad', 'bc-sub': true, 'bc-dm': 'f', 'bc-dd': '10', 'bc-ns': DEF_NS };
      for (let i = 0; i < NSTD; i++) { o['bc-sc' + i] = STD_C[i]; o['bc-su' + i] = true; for (let r = 0; r < MAXR; r++) o[`bc-s${i}-${r}`] = STD_RD[i][r] ?? ''; }
      for (let i = 0; i < NS; i++) { const e = SMP[i]; o['bc-n' + i] = e ? e[0] : ''; o['bc-d' + i] = e ? e[1] : ''; o['bc-da' + i] = ''; o['bc-db' + i] = ''; for (let r = 0; r < MAXR; r++) o[`bc-r${i}-${r}`] = e ? e[2][r] ?? '' : ''; }
      setMany(o); return;
    }
    if (name === 'pastestd' || name === 'pastesmp') {
      const lines = B.v('bc-paste').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const o = {}; let maxc = nrep, i = 0;
      for (const line of lines) {
        let tok = (/[\t;]/.test(line) ? line.split(/[\t;]/) : line.split(/\s+/)).map(t => t.trim()).filter(t => t !== '');
        if (!tok.length) continue;
        let label = null;
        if (!isFinite(B.num(tok[0])) && tok.length > 1) label = tok.shift();
        const vals = tok.map(B.num).filter(isFinite).slice(0, MAXR);
        if (!vals.length) continue;
        maxc = Math.max(maxc, vals.length);
        if (name === 'pastestd') { if (i >= NSTD) break; for (let r = 0; r < MAXR; r++) o[`bc-s${i}-${r}`] = vals[r] ?? ''; }
        else { if (i >= NS) break; if (label) o['bc-n' + i] = label; for (let r = 0; r < MAXR; r++) o[`bc-r${i}-${r}`] = vals[r] ?? ''; }
        i++;
      }
      if (maxc > nrep) o['bc-nrep'] = String(Math.min(MAXR, maxc));
      if (name === 'pastesmp' && i > B.get('bc-ns', DEF_NS)) o['bc-ns'] = Math.min(NS, i);
      setMany(o);
    }
  }
});
})(window);
