/* Primer Tm and annealing temperature for a primer pair */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;
const POL = Object.entries(M.POLY).map(([k, p]) => [k, p.name]);
const PCR_MAP = { q5: 'q5', phusion: 'phusion', phusiongc: 'phusion', taq: 'taq', onetaq: 'onetaq', onetaqgc: 'onetaq', custom: 'taq72' };
// a fixed pseudo-random demo template so the "check on template" card can be tried without a sequence
const demoTemplate = (fwd, rev) => { let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const gen = n => Array.from({ length: n }, () => 'ACGT'[Math.floor(rnd() * 4)]).join(''); return gen(120) + fwd + gen(540) + M.revComp(rev) + gen(90); };
const bad = s => [...new Set(s.replace(/[ACGT]/g, '').split(''))].join('');
const EX_F = 'ATGGTGAGCAAGGGCGAGGAG', EX_R = 'TTACTTGTACAGCTCGTCCATGCC';

function analyse() {
  const rawF = B.v('tm-f'), rawR = B.v('tm-r'), f = M.cleanSeq(rawF), r = M.cleanSeq(rawR);
  const pk = B.v('tm-pol'), poly = M.POLY[pk], custom = !!poly.custom;
  const conc = B.n('tm-conc'), salt = custom ? B.n('tm-salt') : poly.salt, mg = B.n('tm-mg'), dntp = B.n('tm-dntp'), dmso = B.n('tm-dmso') || 0, off = B.n('tm-off');
  for (const id of ['tm-salt', 'tm-mg', 'tm-dntp']) B.el(id).disabled = !custom;
  B.el('tm-off').disabled = !custom;
  const errs = [];
  const seqs = [['Forward', f], ['Reverse', r]].filter(x => x[1]);
  for (const [n, s] of seqs) { if (bad(s)) errs.push(`${n} primer contains ${bad(s)} — only A, C, G and T are used here.`); else if (s.length < 8) errs.push(`${n} primer is shorter than 8 nt.`); }
  if (!seqs.length) return { errs: [], none: true };
  if (!(conc > 0)) errs.push('Enter a primer concentration.');
  if (custom && !(salt > 0)) errs.push('Enter the monovalent salt concentration (mM).');
  if (errs.length) return { errs };
  const opts = { conc, salt, mg: isFinite(mg) ? mg : 0, dntp: isFinite(dntp) ? dntp * 4 / 1000 : 0, model: custom ? 'custom' : 'neb' };   // dntp: total mM
  const prim = seqs.map(([n, s]) => { const raw = M.primerTm(s, opts); const tm = custom ? raw : Math.round(raw); return { n, s, tm, raw, gc: M.gcFrac(s) * 100, basic: M.tmBasic(s), checks: M.primerChecks(s), mw: M.oligoMW(s) }; });
  let ta = null;
  if (prim.length === 2) ta = M.annealTa(prim[0].tm, prim[1].tm, prim[0].s.length, prim[1].s.length, poly, dmso, off);
  else ta = M.annealTa(prim[0].tm, prim[0].tm, prim[0].s.length, prim[0].s.length, poly, dmso, off);
  return { prim, ta, poly, pk, custom, dmso, opts, f, r };
}
function numberLine(a) {
  const pts = a.prim.map(p => p.tm).concat([a.ta.ta]);
  const lo = Math.floor((Math.min(...pts) - 7) / 5) * 5, hi = Math.ceil((Math.max(...pts, a.ta.ta + 4) + 4) / 5) * 5, span = hi - lo;
  const x = t => ((t - lo) / span * 100).toFixed(2) + '%';
  const g0 = Math.max(lo, a.ta.ta - 4), g1 = Math.min(hi, Math.min(a.ta.ta + 4, a.poly.cap));
  let h = `<div style="position:relative;height:78px;margin:6px 6px 0">`;
  h += `<div style="position:absolute;left:0;right:0;top:44px;height:2px;background:rgba(255,255,255,.35)"></div>`;
  h += `<div title="Suggested gradient" style="position:absolute;left:${x(g0)};width:calc(${x(g1)} - ${x(g0)});top:36px;height:18px;border-radius:5px;background:rgba(255,154,166,.28)"></div>`;
  for (let t = lo; t <= hi; t += 5) h += `<div style="position:absolute;left:${x(t)};top:50px;transform:translateX(-50%);font-size:11.5px;color:var(--pmut)">${t}</div><div style="position:absolute;left:${x(t)};top:40px;height:10px;width:1px;background:rgba(255,255,255,.35)"></div>`;
  a.prim.forEach((p, i) => { const up = i === 0 ? 0 : 1; h += `<div style="position:absolute;left:${x(p.tm)};top:${up ? 4 : 4}px;transform:translateX(-50%);text-align:center;font-size:12px;line-height:1.1"><div style="font-weight:600;color:#fff">${a.prim.length === 2 ? (i === 0 ? 'F' : 'R') : 'Primer'} ${p.tm}°</div><div style="width:2px;height:${up ? 26 : 26}px;background:#fff;margin:2px auto 0"></div></div>`; });
  h += `<div style="position:absolute;left:${x(a.ta.ta)};top:30px;transform:translateX(-50%)"><div style="width:14px;height:14px;border-radius:50%;background:var(--pacc);border:2px solid #17181c;box-shadow:0 0 0 2px var(--pacc)"></div></div>`;
  h += `</div><div style="display:flex;gap:16px;font-size:12.5px;color:var(--pmut);flex-wrap:wrap"><span><b style="color:var(--pacc)">●</b> annealing temperature</span><span style="display:flex;align-items:center;gap:6px"><i style="display:inline-block;width:20px;height:9px;border-radius:3px;background:rgba(255,154,166,.4)"></i> suggested gradient ${F(g0, 3)}–${F(g1, 3)} °C</span></div>`;
  return h;
}
const ruleText = (a) => {
  const p = a.poly; let t;
  if (p.rule === 'phusion') t = Math.min(...a.prim.map(x => x.s.length)) > 20 ? 'lower Tm + 3 °C (primers longer than 20 nt)' : 'lower Tm (primers of 20 nt or shorter)';
  else { const o = a.custom && isFinite(B.n('tm-off')) ? B.n('tm-off') : p.off; t = `lower Tm ${o >= 0 ? '+ ' : '− '}${Math.abs(o)} °C`; }
  if (a.ta.capped) t += `, limited to ${p.cap} °C`;
  if (a.dmso) t += `, − ${F(0.6 * a.dmso, 3)} °C for ${a.dmso} % DMSO`;
  return t;
};

B.tool({
  id: 'tm', group: 'DNA & PCR', title: 'Primer Tm & annealing',
  blurb: 'Melting temperature of each primer, the annealing temperature to use for the pair with your polymerase, a quick quality check and a gradient to run.',
  kw: 'primer melting temperature ta tm annealing nearest neighbor q5 phusion taq onetaq gradient gc dimer hairpin',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('Primer pair', `
      <div class="row r2">${B.f('tm-fn', 'Forward name', 'EGFP-F', { type: 'text' })}${B.f('tm-f', 'Forward 5′→3′', EX_F, { type: 'text', attrs: 'class="mono" placeholder="ATGGTG…"' })}</div>
      <div class="row r2">${B.f('tm-rn', 'Reverse name', 'EGFP-R', { type: 'text' })}${B.f('tm-r', 'Reverse 5′→3′', EX_R, { type: 'text', attrs: 'class="mono" placeholder="TTACTT…"' })}</div>
      <p class="note mut">Enter only the part that binds the template, without restriction sites or tails. Example primers for the start and end of EGFP.</p>
      <div class="row r2">${B.sel('tm-pol', 'Polymerase & buffer', POL, 'q5')}${B.f('tm-conc', 'Primer concentration (nM)', '500')}</div>
      <details><summary>Salt, Mg²⁺ and DMSO</summary><div>
        <div class="row">${B.f('tm-salt', 'Monovalent (mM)', '150', { hint: 'Na⁺ + K⁺ + ½ Tris' })}${B.f('tm-mg', 'Mg²⁺ (mM)', '1.5')}${B.f('tm-dntp', 'Each dNTP (µM)', '200')}${B.f('tm-dmso', 'DMSO (%)', '0')}${B.f('tm-off', 'Ta below lower Tm (°C)', '-5', { hint: 'Custom only; −5 means 5 °C below' })}</div>
        <p class="note mut">NEB polymerases use their buffer’s fixed effective salt, so those fields unlock only for “Other polymerase”.</p></div></details>`, { cls: 'wide' })}
    ${B.card('Result', `<div class="out" id="tm-out" aria-live="polite"></div><div id="tm-msg"></div>`, { cls: 'wide' })}
    ${B.card('Check the primers on a template', `${B.ta('tm-t', 'Template (optional)', '', { rows: 5, ph: 'Paste the template DNA (plain or FASTA)…', hint: 'Exact-match search for the forward primer and the reverse complement of the reverse primer.' })}
      <div class="bar">${B.btn('Insert a demo template', 'demo', { cls: 'sm' })}${B.btn('Clear', 'cleart', { cls: 'sm ghost' })}</div>
      <div class="out" id="tm-tout" aria-live="polite"></div>`, { cls: 'wide' })}
    <details class="wide" style="grid-column:1/-1"><summary>How these numbers are calculated</summary><div>
      <p><b>Tm</b> uses the SantaLucia (1998) nearest-neighbour model with the primer in large excess over the template, so the primer concentration is the strand concentration. Salt is corrected with Owczarzy (2004) using the buffer’s effective monovalent concentration (NEB polymerases) or with Owczarzy (2008) for monovalent plus free Mg²⁺ after dNTP chelation (von Ahsen, 2001) for “Other polymerase”.</p>
      <p><b>Annealing temperature</b>: Taq and OneTaq anneal about 5 °C below the lower primer Tm; Phusion about 3 °C above it for primers over 20 nt; Q5 about 1 °C above it, never above 72 °C. DMSO lowers Ta by about 0.6 °C per 1 %.</p>
      <p>Treat the result as a starting point accurate to roughly ±2 °C. For a new primer pair, run a gradient. NEB’s own Tm Calculator accounts for buffer details this offline tool approximates, so a 1–2 °C difference from it is normal.</p></div></details>
    </div>`;
    root.addEventListener('change', e => {
      if (e.target.id !== 'tm-pol') return;
      const p = M.POLY[e.target.value]; B.put('tm-conc', p.conc); B.put('tm-salt', p.salt);
      if (p.custom) { B.put('tm-mg', 1.5); B.put('tm-dntp', 200); B.put('tm-off', -5); }
    });
    return () => {
      const a = analyse(), tmsg = B.el('tm-msg');
      if (a.none) { B.html('tm-out', B.note('Enter at least one primer sequence.', 'mut')); }
      else if (a.errs && a.errs.length) { B.html('tm-out', a.errs.map(e => B.note(e, 'warn')).join('')); }
      else {
        const { prim, ta, poly } = a, two = prim.length === 2;
        prim[0].n = B.v('tm-fn').trim() || 'Forward'; if (two) prim[1].n = B.v('tm-rn').trim() || 'Reverse';
        if (!two) prim[0].n = M.cleanSeq(B.v('tm-f')) ? (B.v('tm-fn').trim() || 'Forward') : (B.v('tm-rn').trim() || 'Reverse');
        const dT = two ? Math.abs(prim[0].tm - prim[1].tm) : 0, t = v => F(v, 3);
        let h = B.big('Annealing temperature', Math.abs(ta.ta - Math.round(ta.ta)) < 0.05 ? String(Math.round(ta.ta)) : ta.ta.toFixed(1), '°C', `<span>${two ? '' : 'single primer — '}${ruleText(a)}</span>`);
        h += '<hr>' + B.kv([...prim.map(p => [`Tm ${esc(p.n)}`, a.custom ? p.tm.toFixed(1) : p.tm, '°C']), ...(two ? [['Difference', dT.toFixed(a.custom ? 1 : 0), '°C', dT > 5 ? 'hl' : '']] : []), ['Suggested gradient', `${t(Math.max(0, ta.ta - 4))}–${t(Math.min(ta.ta + 4, poly.cap))}`, '°C']]);
        h += numberLine(a);
        const cross = two ? M.pairScan(prim[0].s, prim[1].s) : null, cross2 = two ? M.pairScan(prim[1].s, prim[0].s) : null;
        const fl = [];
        if (two) fl.push(dT <= 3 ? B.flag('ok', `Primers are well matched (ΔTm ${dT.toFixed(a.custom ? 1 : 0)} °C).`) : dT <= 5 ? B.flag('warn', `ΔTm is ${dT.toFixed(a.custom ? 1 : 0)} °C — acceptable; the lower-Tm primer sets Ta.`) : B.flag('bad', `ΔTm is ${dT.toFixed(a.custom ? 1 : 0)} °C — redesign so both Tm values are within 5 °C.`));
        if (two) { const e3 = Math.max(cross.end3, cross2.end3); fl.push(e3 >= 4 ? B.flag('warn', `3′ end of one primer can anneal to the other (${e3} nt) — primer-dimer risk.`) : cross.best >= 7 ? B.flag('warn', `Primers share a ${cross.best}-nt complementary stretch.`) : B.flag('ok', 'No strong complementarity between the two primers.')); }
        if (ta.ta < 50) fl.push(B.flag('warn', 'Annealing below 50 °C invites non-specific products; consider touchdown PCR or longer primers.'));
        if (ta.capped) fl.push(B.flag('warn', `Calculated Ta exceeds ${poly.cap} °C: use a 2-step PCR (anneal + extend together at ${poly.ext} °C).`));
        h += `<ul class="fls">${fl.join('')}</ul>`;
        h += '<hr><div class="scroll"><table class="stack"><thead><tr><th>Primer</th><th class="num">Length</th><th class="num">GC</th><th class="num">Tm</th><th class="num">Basic Tm*</th><th class="num">MW</th><th>Quality</th></tr></thead><tbody>' +
          prim.map(p => `<tr><td class="name" data-l="Primer">${esc(p.n)}</td><td class="num" data-l="Length">${p.s.length} nt</td><td class="num" data-l="GC">${p.gc.toFixed(0)} %</td><td class="num" data-l="Tm"><b>${a.custom ? p.tm.toFixed(1) : p.tm} °C</b></td><td class="num" data-l="Basic Tm*">${p.basic.toFixed(0)} °C</td><td class="num" data-l="MW">${F(p.mw, 5)}</td><td data-l="Quality">${p.checks.filter(c => c[0] === 'warn').length ? `<span class="tag w">${p.checks.filter(c => c[0] === 'warn').length} to check</span>` : '<span class="tag">looks good</span>'}</td></tr>`).join('') + '</tbody></table></div><p class="note mut" style="color:var(--pmut)">*Quick rule of thumb (2 °C per A/T, 4 °C per G/C; %GC formula for 14 nt or more) for comparison only.</p>';
        h += prim.map(p => `<details style="background:transparent;border-color:rgba(255,255,255,.18)"><summary style="color:#fff">${esc(p.n)} — details</summary><div><ul class="fls">${p.checks.map(c => B.flag(c[0], esc(c[1]))).join('')}</ul></div></details>`).join('');
        h += `<div class="acts">${B.btn('Use this in PCR setup →', 'topcr', { cls: 'sm' })}${B.copyBtn('#tm-out')}</div>`;
        B.html('tm-out', h);
        B.html('tm-msg', '');
      }
      /* template check */
      {
        const t = M.cleanSeq(B.v('tm-t')), f = M.cleanSeq(B.v('tm-f')), r = M.cleanSeq(B.v('tm-r'));
        if (!t) { B.html('tm-tout', ''); return; }
        if (bad(t)) { B.html('tm-tout', B.note(`The template contains ${bad(t)} — only A, C, G and T are searched.`, 'warn')); return; }
        if (!f || !r || bad(f) || bad(r)) { B.html('tm-tout', B.note('Enter both primers above to look for the product.', 'mut')); return; }
        const res = M.findAmplicon(t, f, r);
        let h = '';
        if (!res.f.length) h += B.flag('bad', 'Forward primer not found on the template (exact match).');
        else h += B.flag(res.f.length > 1 ? 'warn' : 'ok', `Forward primer binds at position ${res.f.map(x => x + 1).join(', ')}${res.f.length > 1 ? ' — more than one site' : ''}.`);
        if (!res.r.length) h += B.flag('bad', 'Reverse primer not found (its reverse complement is not in the template).');
        else h += B.flag(res.r.length > 1 ? 'warn' : 'ok', `Reverse primer binds at position ${res.r.map(x => x + M.cleanSeq(B.v('tm-r')).length).join(', ')}${res.r.length > 1 ? ' — more than one site' : ''}.`);
        let out = `<ul class="fls">${h}</ul>`;
        if (res.prods.length) {
          const p = res.prods[0], seq = t.slice(p.start, p.end);
          out = B.big('Amplicon', F(p.len, 6), 'bp', `<span>positions ${p.start + 1}–${p.end} · GC ${(M.gcFrac(seq) * 100).toFixed(0)} %${res.prods.length > 1 ? ' · ' + res.prods.length + ' possible products' : ''}</span>`) + out + `<div class="acts">${B.btn('Use this length in PCR setup →', 'toplen', { cls: 'sm' })}</div>`;
        }
        B.html('tm-tout', out);
      }
    };
  },
  act(a) {
    if (a === 'demo') { B.put('tm-t', demoTemplate(M.cleanSeq(B.v('tm-f')) || EX_F, M.cleanSeq(B.v('tm-r')) || EX_R)); }
    if (a === 'cleart') B.put('tm-t', '');
    if (a === 'topcr' || a === 'toplen') {
      const an = analyse();
      if (a === 'topcr' && an.ta) { B.put('pc-poly', PCR_MAP[an.pk] || 'taq'); B.put('pc-ta', Math.round(an.ta.ta)); }
      if (a === 'toplen') { const res = M.findAmplicon(M.cleanSeq(B.v('tm-t')), M.cleanSeq(B.v('tm-f')), M.cleanSeq(B.v('tm-r'))); if (res.prods.length) B.put('pc-len', res.prods[0].len); }
      B.go('pcr');
    }
  }
});
})(window);
