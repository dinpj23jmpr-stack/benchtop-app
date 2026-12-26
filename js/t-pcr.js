/* PCR program (conditional on Ta, amplicon length, polymerase, template) and reaction master mix */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const POL = Object.entries(M.PCR).map(([k, p]) => [k, p.name]);
const TPL = Object.entries(M.TEMPLATE).map(([k, t]) => [k, t.label]);
// [label, stock, final, unit]   unit is shown for the stock/final pair
const MIX = {
  q5: { vol: 50, rows: [['5× Q5 Reaction Buffer', 5, 1, '×'], ['dNTPs (10 mM each)', 10, 0.2, 'mM'], ['Forward primer', 10, 0.5, 'µM'], ['Reverse primer', 10, 0.5, 'µM'], ['Q5 High-Fidelity DNA Polymerase', 2, 0.02, 'U/µL']], opt: [['5× Q5 High GC Enhancer (optional)', 5, 1, '×']], tpl: 'genomic 1 ng–1 µg · plasmid 1 pg–1 ng' },
  phusion: { vol: 50, rows: [['5× Phusion HF Buffer', 5, 1, '×'], ['dNTPs (10 mM each)', 10, 0.2, 'mM'], ['Forward primer', 10, 0.5, 'µM'], ['Reverse primer', 10, 0.5, 'µM'], ['Phusion DNA Polymerase', 2, 0.02, 'U/µL']], opt: [['DMSO (optional)', 100, 3, '%']], tpl: 'genomic 50–250 ng · plasmid 1 pg–10 ng' },
  taq: { vol: 50, rows: [['10× Standard Taq Buffer', 10, 1, '×'], ['dNTPs (10 mM each)', 10, 0.2, 'mM'], ['Forward primer', 10, 0.2, 'µM'], ['Reverse primer', 10, 0.2, 'µM'], ['Taq DNA Polymerase', 5, 0.025, 'U/µL']], opt: [], tpl: 'genomic 1 ng–1 µg · plasmid 1 pg–1 ng' },
  onetaq: { vol: 50, rows: [['5× OneTaq Standard Reaction Buffer', 5, 1, '×'], ['dNTPs (10 mM each)', 10, 0.2, 'mM'], ['Forward primer', 10, 0.2, 'µM'], ['Reverse primer', 10, 0.2, 'µM'], ['OneTaq DNA Polymerase', 5, 0.025, 'U/µL']], opt: [['DMSO (optional)', 100, 3, '%']], tpl: 'genomic 1 ng–1 µg · plasmid 1 pg–1 ng' },
  taq72: { vol: 50, rows: [['10× PCR buffer (with MgCl₂)', 10, 1, '×'], ['dNTPs (10 mM each)', 10, 0.2, 'mM'], ['Forward primer', 10, 0.2, 'µM'], ['Reverse primer', 10, 0.2, 'µM'], ['Taq DNA Polymerase', 5, 0.025, 'U/µL']], opt: [['MgCl₂ (25 mM), extra', 25, 0.5, 'mM']], tpl: 'genomic 10–100 ng · plasmid 0.1–1 ng', note: 'Check the buffer’s Mg²⁺ content on your supplier’s datasheet.' },
  pfu: { vol: 50, rows: [['10× Pfu buffer', 10, 1, '×'], ['dNTPs (10 mM each)', 10, 0.2, 'mM'], ['Forward primer', 10, 0.4, 'µM'], ['Reverse primer', 10, 0.4, 'µM'], ['Pfu DNA Polymerase', 2.5, 0.05, 'U/µL']], opt: [['DMSO (optional)', 100, 3, '%']], tpl: 'genomic 100–250 ng · plasmid 10–50 ng' },
  sybr: { vol: 20, rows: [['2× SYBR Green master mix', 2, 1, '×'], ['Forward primer', 10, 0.4, 'µM'], ['Reverse primer', 10, 0.4, 'µM']], opt: [], tpl: 'cDNA 1–100 ng · plasmid standards 10²–10⁸ copies', note: 'Primer concentration and ROX depend on the master mix: follow its datasheet.' }
};
const num = v => String(+v.toPrecision(6));
const mmss = s => M.fmtTime(s);

function buildMix(k) {
  const m = MIX[k] || MIX.q5; let i = 0;
  const row = (r, opt) => { const n = i++; return `<tr${opt ? ' class="opt"' : ''}><td class="name">${opt ? `<label class="chk" style="min-height:34px"><input type="checkbox" id="pm-o${n}" aria-label="Include ${esc(r[0])}"><span>${esc(r[0])}</span></label>` : esc(r[0])}</td><td><span class="vu"><input id="pm-s${n}" inputmode="decimal" value="${num(r[1])}" aria-label="Stock of ${esc(r[0])}" autocomplete="off"><span class="u">${r[3]}</span></span></td><td><span class="vu"><input id="pm-f${n}" inputmode="decimal" value="${num(r[2])}" aria-label="Final of ${esc(r[0])}" autocomplete="off"><span class="u">${r[3]}</span></span></td><td class="num" id="pm-v${n}"></td><td class="num" id="pm-m${n}"></td></tr>`; };
  return m.rows.map(r => row(r, false)).join('') + m.opt.map(r => row(r, true)).join('');
}
function drawProfile(svg, prog) {
  const w = svg.clientWidth || 600, h = svg.clientHeight || 250, L = 40, Rr = 10, T = 58, Bm = 28, pw = w - L - Rr, ph = h - T - Bm;
  const items = [{ ...prog.steps[0], k: 'init' }];
  const cycStart = items.length;
  if (prog.td) items.push({ name: 'Touchdown', T: prog.td.from, t: 0, k: 'td', to: prog.td.to });
  prog.cyc.forEach(c => items.push({ ...c, k: 'cyc' }));
  const cycEnd = items.length - 1;
  if (prog.final) items.push({ ...prog.final, k: 'fin' });
  if (prog.hold) items.push({ ...prog.hold, k: 'hold' });
  const ymax = Math.max(100, ...items.map(i => i.T)) + 2, ymin = 0;
  const y = T0 => T + ph - (T0 - ymin) / (ymax - ymin) * ph;
  const n = items.length, cw = pw / n, xs = i => L + i * cw;
  let s = '';
  for (const t of [4, 25, 50, 75, 100]) s += `<line class="gr" x1="${L}" x2="${w - Rr}" y1="${y(t)}" y2="${y(t)}" stroke="rgba(255,255,255,.12)"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${t}°</text>`;
  const first = xs(cycStart), last = xs(cycEnd + 1);
  s += `<rect x="${first + 2}" y="${T - 30}" width="${last - first - 4}" height="${ph + 30}" rx="8" fill="rgba(255,154,166,.09)" stroke="rgba(255,154,166,.5)" stroke-dasharray="4 4"/>`;
  s += `<text x="${(first + last) / 2}" y="${T - 38}" text-anchor="middle" style="fill:var(--pacc);font-weight:600;font-size:12.5px">${prog.td ? `${prog.td.cycles}× touchdown, then ` : ''}${prog.cycles}× cycles</text>`;
  let d = ''; let px = null, py = null;
  items.forEach((it, i) => {
    const x0 = xs(i) + 6, x1 = xs(i + 1) - 6, yy = y(it.T);
    if (it.k === 'td') { const y2 = y(it.to); d += `${i ? 'L' : 'M'}${x0},${yy} L${x1},${y2} `; s += `<text x="${(x0 + x1) / 2}" y="${Math.min(yy, y2) - 8}" text-anchor="middle" style="fill:var(--pink);font-size:12px">${F(it.T, 3)}→${F(it.to, 3)}°C</text>`; return; }
    d += `${d ? 'L' : 'M'}${x0},${yy} L${x1},${yy} `;
    const lab = it.k === 'hold' ? '4 °C ∞' : `${F(it.T, 3)} °C`;
    s += `<text x="${(x0 + x1) / 2}" y="${yy - 18}" text-anchor="middle" style="fill:var(--pink);font-weight:600;font-size:12.5px">${lab}</text>`;
    if (it.k !== 'hold') s += `<text x="${(x0 + x1) / 2}" y="${yy - 5}" text-anchor="middle" style="font-size:11.5px">${mmss(it.t)}</text>`;
    s += `<text x="${(x0 + x1) / 2}" y="${h - 8}" text-anchor="middle" style="font-size:11.5px">${esc(({ init: 'Initial', cyc: it.name.replace('Anneal + extend', 'Anneal+extend'), fin: 'Final ext.', hold: 'Hold', td: '' })[it.k])}</text>`;
  });
  s += `<path d="${d}" fill="none" stroke="var(--pacc)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  svg.innerHTML = s;
}

B.tool({
  id: 'pcr', group: 'DNA & PCR', title: 'PCR program & mix',
  blurb: 'Enter the annealing temperature and amplicon length: get a cycling program that adapts to your polymerase and template, plus a master mix for the number of reactions.',
  kw: 'thermocycler cycling extension time annealing touchdown master mix reaction q5 phusion taq qpcr sybr cycles',
  render(root) {
    const p0 = B.get('pc-poly', 'q5'), k0 = MIX[p0] ? p0 : 'q5';
    root.innerHTML = `<div class="grid">
    ${B.card('Your reaction', `<div class="row" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr))">${B.sel('pc-poly', 'Polymerase', POL, 'q5')}${B.sel('pc-tpl', 'Template', TPL, 'plasmid')}${B.f('pc-ta', 'Annealing temperature (°C)', '62')}${B.f('pc-len', 'Amplicon length (bp)', '720')}</div>
      <details><summary>More conditions</summary><div>
        ${B.chk('pc-gc', 'GC-rich template or difficult secondary structure', false)}${B.chk('pc-td', 'Touchdown PCR (start 10 °C above Ta, −1 °C per cycle)', false)}
        <div class="row r3">${B.f('pc-cyc', 'Cycles', '', { hint: '<span id="pc-cyc-h"></span>' })}${B.f('pc-rate', 'Extension rate (s per kb)', '', { hint: 'Blank = the polymerase’s recommendation' })}${B.f('pc-at', 'Annealing time (s)', '', { hint: 'Blank = recommended' })}</div></div></details>
      <div class="bar">${B.btn('Get Ta from the primer calculator →', 'totm', { cls: 'sm ghost' })}</div>`, { cls: 'wide' })}
    ${B.card('Cycling program', `<div class="out" id="pc-out" aria-live="polite"></div>`, { cls: 'wide' })}
    ${B.card('Reaction mix', `<div class="row">${B.f('pm-v', 'Reaction volume (µL)', MIX[k0].vol)}${B.f('pm-n', 'Number of reactions', '4')}${B.f('pm-ov', 'Extra (%)', '10', { hint: 'Pipetting overage' })}${B.f('pm-t', 'Template per reaction (µL)', '1')}</div>
      <div class="scroll"><table id="pm-table"><thead><tr><th>Component</th><th>Stock</th><th>Final</th><th class="num">Per reaction</th><th class="num">Master mix</th></tr></thead><tbody id="pm-body">${buildMix(k0)}<tr id="pm-tpl"><td class="name">Template DNA</td><td></td><td></td><td class="num" id="pm-tv"></td><td class="num mut">add to each tube</td></tr><tr id="pm-wr"><td class="name">Nuclease-free water</td><td></td><td></td><td class="num" id="pm-wv"></td><td class="num" id="pm-wm"></td></tr><tr><td class="name"><b>Total</b></td><td></td><td></td><td class="num" id="pm-tot"></td><td class="num" id="pm-mt"></td></tr></tbody></table></div>
      <p class="note mut" id="pm-note"></p><div class="out" id="pm-out"></div><div class="bar">${B.copyBtn('#pm-table', 'Copy table')}</div>`, { cls: 'wide', sub: 'Stock and final concentrations are editable. Master mix holds everything except the template.' })}
    </div>`;
    let built = k0, last = null;
    new ResizeObserver(() => { const svg = B.el('pc-svg'); if (svg && last) drawProfile(svg, last); }).observe(B.el('pc-out'));
    const rebuild = k => {
      B.forget('pm-s'); B.forget('pm-f'); B.forget('pm-o');
      const body = B.el('pm-body'), keep = [B.el('pm-tpl'), B.el('pm-wr'), body.lastElementChild];
      built = k; body.innerHTML = buildMix(k); keep.forEach(r => body.append(r));
      B.put('pm-v', MIX[k].vol);
    };
    return () => {
      const pk = B.v('pc-poly'), P = M.PCR[pk]; if (!P) return;
      if (built !== pk) rebuild(pk);
      const tpl = M.TEMPLATE[B.v('pc-tpl')];
      const recCyc = P.qpcr ? P.cycles : tpl.cycles;
      B.html('pc-cyc-h', `Recommended: ${recCyc}`); B.el('pc-cyc').placeholder = String(recCyc);
      const ta = B.n('pc-ta'), len = B.n('pc-len'), cycIn = B.n('pc-cyc'), cyc = isFinite(cycIn) && cycIn > 0 ? cycIn : recCyc;
      if (!B.check(['pc-ta', 'pc-len']) || !(len > 0) || !isFinite(ta)) B.html('pc-out', B.note('Enter an annealing temperature and an amplicon length.', 'mut'));
      else {
        const prog = M.pcrProgram({ poly: pk, ta, len, tpl: B.v('pc-tpl'), cycles: cyc, gc: B.on('pc-gc'), touchdown: B.on('pc-td'), rate: B.n('pc-rate'), annTime: B.n('pc-at') });
        const st = (nm, T, t, cls = '') => `<div class="step ${cls}"><span>${esc(nm)}</span><b>${F(T, 3)} °C</b><i>${mmss(t)}</i></div>`;
        let h = `<div class="steps">${st('Initial denaturation', prog.steps[0].T, prog.steps[0].t)}</div>`;
        if (prog.td) h += `<p><strong>Touchdown, ${prog.td.cycles} cycles:</strong> denature ${prog.cyc[0].T} °C ${mmss(prog.cyc[0].t)} · anneal from ${F(prog.td.from, 3)} down to ${F(prog.td.to, 3)} °C (−${F(prog.td.step, 2)} °C per cycle) · extend ${prog.p.ext} °C ${mmss(prog.ext)}</p>`;
        h += `<p style="margin-top:4px"><strong>${prog.cycles} cycles${prog.td ? ' at the final temperature' : ''}:</strong></p><div class="steps">${prog.cyc.map(c => st(c.name, c.T, c.t, 'cy')).join('')}</div>`;
        h += `<div class="steps">${prog.final ? st('Final extension', prog.final.T, prog.final.t) : ''}${prog.hold ? `<div class="step"><span>Hold</span><b>4 °C</b><i>∞</i></div>` : ''}</div>`;
        if (prog.qpcr) h += `<p>Then a melt curve: 65 → 95 °C in 0.5 °C steps (about 5 s each) to check for a single product.</p>`;
        h += `<svg class="chart panelsvg" id="pc-svg" role="img" aria-label="Temperature profile of the cycling program"></svg>`;
        h += '<hr>' + B.kv([['Extension time', mmss(prog.ext), '', 'hl'], ['Rate used', F(prog.rate, 3) + ' s/kb'], ['Total cycles', prog.totalCycles], ['Run time (≈)', M.fmtTime(prog.runTime)]]);
        const notes = [...prog.warn.map(x => B.flag('warn', esc(x))), ...prog.notes.map(x => B.flag('ok', esc(x)))];
        if (!prog.qpcr && len < 100) notes.push(B.flag('warn', 'Products under 100 bp run near the primers on a gel: use a high-percentage gel.'));
        if (notes.length) h += `<ul class="fls">${notes.join('')}</ul>`;
        h += `<div class="acts">${B.copyBtn('#pc-out')}</div>`;
        B.html('pc-out', h);
        last = prog; drawProfile(B.el('pc-svg'), prog);
      }
      /* master mix */
      const m = MIX[pk], V = B.n('pm-v'), N = B.n('pm-n'), ov = B.n('pm-ov') || 0, tv = B.n('pm-t') || 0;
      const rows = m.rows.length + m.opt.length; let sum = 0, bad = false;
      const ok = B.check(['pm-v', 'pm-n']) && V > 0 && N > 0; const mult = N * (1 + ov / 100);
      for (let i = 0; i < rows; i++) {
        const isOpt = i >= m.rows.length, on = !isOpt || B.on('pm-o' + i), s = B.n('pm-s' + i), f = B.n('pm-f' + i), vc = B.el('pm-v' + i), mc = B.el('pm-m' + i);
        if (!ok || !on || !(s > 0) || !(f >= 0)) { vc.textContent = on ? '' : '—'; mc.textContent = on ? '' : '—'; continue; }
        const v = V * f / s; sum += v; vc.textContent = F(v, 3) + ' µL'; mc.textContent = F(v * mult, 3) + ' µL';
      }
      if (ok) {
        B.el('pm-tv').textContent = F(tv, 3) + ' µL'; const wv = V - sum - tv;
        const wc = B.el('pm-wv'), wm = B.el('pm-wm'); wc.textContent = F(Math.max(wv, 0), 3) + ' µL'; wm.textContent = F(Math.max(wv, 0) * mult, 3) + ' µL';
        B.el('pm-tot').textContent = F(V, 3) + ' µL'; B.el('pm-mt').textContent = F((V - tv) * mult, 4) + ' µL';
        B.el('pm-wr').className = wv < -1e-9 ? 'bad' : '';
        B.html('pm-out', wv < -1e-9 ? B.note('The components add up to more than the reaction volume — use more concentrated stocks, a larger volume or less template.', 'warn') : B.kv([['Master mix for', `${N} + ${ov} %`, 'reactions'], ['Dispense per tube', F(V - tv, 4), 'µL'], ['Then add template', F(tv, 3), 'µL']]));
        B.html('pm-note', `Typical template for this setup: ${m.tpl}.${m.note ? ' ' + m.note : ''}`);
      } else B.html('pm-out', '');
    };
  },
  act(a) { if (a === 'totm') B.go('tm'); }
});
})(window);
