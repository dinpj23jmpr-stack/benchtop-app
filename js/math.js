/* Benchtop — pure scientific maths (no DOM). Every function here is unit-tested in tests/math.test.js */
(function (g) {
'use strict';
const B = g.Bench = g.Bench || {};
const M = B.math = {};

/* ───────────── units ───────────── */
// concentration → base units. Molar class in mol/L, mass class in g/L
M.molar = { 'M': 1, 'mM': 1e-3, 'µM': 1e-6, 'nM': 1e-9, 'pM': 1e-12, 'fM': 1e-15 };
M.mass = { 'g/L': 1, 'mg/mL': 1, 'µg/mL': 1e-3, 'ng/mL': 1e-6, 'µg/µL': 1, 'ng/µL': 1e-3, 'pg/µL': 1e-6, 'mg/L': 1e-3, '% (w/v)': 10 };
M.vol = { 'L': 1, 'mL': 1e-3, 'µL': 1e-6 };
M.massAbs = { 'g': 1, 'mg': 1e-3, 'µg': 1e-6, 'ng': 1e-9, 'pg': 1e-12 };
M.moles = { 'mol': 1, 'mmol': 1e-3, 'µmol': 1e-6, 'nmol': 1e-9, 'pmol': 1e-12, 'fmol': 1e-15 };

/* ───────────── sequences ───────────── */
const COMP = { A: 'T', T: 'A', G: 'C', C: 'G', U: 'A', R: 'Y', Y: 'R', K: 'M', M: 'K', S: 'S', W: 'W', B: 'V', V: 'B', D: 'H', H: 'D', N: 'N' };
M.cleanSeq = s => String(s || '').replace(/^\s*>.*$/gm, '').replace(/[^A-Za-z]/g, '').toUpperCase();
M.complement = s => [...s].map(c => COMP[c] || 'N').join('');
M.revComp = s => M.complement(s).split('').reverse().join('');
M.gcFrac = s => { if (!s.length) return 0; let n = 0; for (const c of s) if (c === 'G' || c === 'C' || c === 'S') n++; return n / s.length; };
M.isACGT = s => /^[ACGT]+$/.test(s);
M.counts = s => { const o = {}; for (const c of s) o[c] = (o[c] || 0) + 1; return o; };

/* ───────────── melting temperature ───────────── */
// SantaLucia 1998 unified nearest-neighbour parameters: [ΔH kcal/mol, ΔS cal/mol/K]
const NN = {
  AA: [-7.9, -22.2], TT: [-7.9, -22.2], AT: [-7.2, -20.4], TA: [-7.2, -21.3],
  CA: [-8.5, -22.7], TG: [-8.5, -22.7], GT: [-8.4, -22.4], AC: [-8.4, -22.4],
  CT: [-7.8, -21.0], AG: [-7.8, -21.0], GA: [-8.2, -22.2], TC: [-8.2, -22.2],
  CG: [-10.6, -27.2], GC: [-9.8, -24.4], GG: [-8.0, -19.9], CC: [-8.0, -19.9]
};
const INIT = { GC: [0.1, -2.8], AT: [2.3, 4.1] };   // per terminal base pair
const R = 1.987;                                     // cal / (mol K)
M.nnThermo = seq => {
  let H = 0, S = 0;
  for (let i = 0; i < seq.length - 1; i++) { const p = NN[seq.slice(i, i + 2)]; H += p[0]; S += p[1]; }
  for (const c of [seq[0], seq[seq.length - 1]]) { const t = (c === 'G' || c === 'C') ? INIT.GC : INIT.AT; H += t[0]; S += t[1]; }
  return { H, S };
};
// Tm at 1 M Na+ with primer in excess over template: Ct is the primer concentration (M)
M.tm1M = (seq, primerM) => { const { H, S } = M.nnThermo(seq); return H * 1000 / (S + R * Math.log(primerM)) - 273.15; };
// Owczarzy 2004 monovalent-salt correction
M.owcz04 = (tm, seq, monoM) => {
  const f = M.gcFrac(seq), L = Math.log(monoM);
  const corr = (4.29e-5 * f - 3.95e-5) * L + 9.40e-6 * L * L;
  return 1 / (1 / (tm + 273.15) + corr) - 273.15;
};
// von Ahsen 2001: free Mg2+ after dNTP chelation (all in mol/L), Ka = 3e4 /M
M.mgFree = (mg, dntp) => {
  if (mg <= 0) return 0;
  const ka = 3e4, q = ka * dntp - ka * mg + 1;
  return (-q + Math.sqrt(q * q + 4 * ka * mg)) / (2 * ka);
};
// Owczarzy 2008 monovalent + Mg2+ correction (mol/L inputs)
M.owcz08 = (tm, seq, monoM, mgM) => {
  if (!(mgM > 0)) return M.owcz04(tm, seq, monoM);
  const mon = Math.max(monoM, 0), ratio = mon > 0 ? Math.sqrt(mgM) / mon : Infinity;
  if (ratio < 0.22) return M.owcz04(tm, seq, mon);
  const f = M.gcFrac(seq), N = seq.length, Lm = Math.log(mgM);
  let a = 3.92e-5, b = -9.11e-6, c = 6.26e-5, d = 1.42e-5, e = -4.82e-4, ff = 5.25e-4, gg = 8.31e-5;
  if (ratio < 6) {
    const Lo = Math.log(mon);
    a = 3.92e-5 * (0.843 - 0.352 * Math.sqrt(mon) * Lo);
    d = 1.42e-5 * (1.279 - 4.03e-3 * Lo - 8.03e-3 * Lo * Lo);
    gg = 8.31e-5 * (0.486 - 0.258 * Lo + 5.25e-3 * Lo * Lo * Lo);
  }
  const corr = a + b * Lm + f * (c + d * Lm) + (1 / (2 * (N - 1))) * (e + ff * Lm + gg * Lm * Lm);
  return 1 / (1 / (tm + 273.15) + corr) - 273.15;
};
// simple rules of thumb
M.tmBasic = seq => {
  const gc = (seq.match(/[GC]/g) || []).length, at = seq.length - gc;
  return seq.length < 14 ? 2 * at + 4 * gc : 64.9 + 41 * (gc - 16.4) / seq.length;
};

/* Effective monovalent salt (mM) and default primer concentration (nM) used by NEB-style Tm for each polymerase buffer.
   Ta rule: offset from the LOWER primer Tm, optional ceiling. Values follow NEB's public guidance and its Tm Calculator behaviour. */
M.POLY = {
  q5:       { name: 'Q5 High-Fidelity (NEB)',          salt: 150, conc: 500, cap: 72, rule: 'offset', off: 1,  ext: 72, note: 'Q5 prefers a higher Ta than the primers’ plain Tm; NEB’s calculator already includes this (≈ lower Tm + 1 °C, max 72 °C).' },
  phusion:  { name: 'Phusion HF buffer (NEB)',         salt: 222, conc: 500, cap: 72, rule: 'phusion', ext: 72, note: 'NEB: for primers > 20 nt anneal ≈ 3 °C above the lower Tm; for shorter primers use the lower Tm. Above 72 °C use a 2-step program.' },
  phusiongc:{ name: 'Phusion GC buffer (NEB)',         salt: 222, conc: 500, cap: 72, rule: 'phusion', ext: 72, note: 'As Phusion HF; GC buffer helps GC-rich or structured templates.' },
  taq:      { name: 'Taq, Standard buffer (NEB)',      salt: 55,  conc: 200, cap: 68, rule: 'offset', off: -5, ext: 68, note: 'NEB: anneal ≈ 5 °C below the lower Tm (range 45–68 °C).' },
  onetaq:   { name: 'OneTaq, Standard buffer (NEB)',   salt: 54,  conc: 200, cap: 68, rule: 'offset', off: -5, ext: 68, note: 'NEB: anneal ≈ 5 °C below the lower Tm.' },
  onetaqgc: { name: 'OneTaq, GC buffer (NEB)',         salt: 80,  conc: 200, cap: 68, rule: 'offset', off: -5, ext: 68, note: 'NEB: anneal ≈ 5 °C below the lower Tm.' },
  custom:   { name: 'Other polymerase / custom salts', salt: 50,  conc: 400, cap: 72, rule: 'offset', off: -5, ext: 72, note: 'Uses your own salt, Mg²⁺ and dNTP values (Owczarzy 2008). Ta = lower Tm − 5 °C unless you change the offset.', custom: true }
};
// returns {tm, tmBasic, len, gc}
M.primerTm = (seq, o) => {
  const conc = o.conc * 1e-9;
  const raw = M.tm1M(seq, conc);
  let tm;
  if (o.model === 'custom') {
    const mg = M.mgFree(o.mg * 1e-3, o.dntp * 1e-3);
    tm = M.owcz08(raw, seq, o.salt * 1e-3, mg);
  } else tm = M.owcz04(raw, seq, o.salt * 1e-3);
  return tm;
};
M.annealTa = (tmA, tmB, lenA, lenB, p, dmso, customOff) => {
  const lo = Math.min(tmA, tmB), minLen = Math.min(lenA, lenB);
  let ta;
  if (p.rule === 'phusion') ta = minLen > 20 ? lo + 3 : lo;
  else {
    const off = (p.custom && isFinite(customOff)) ? customOff : p.off;
    ta = minLen >= 8 ? lo + off : lo;
  }
  const raw = ta;
  ta = Math.min(ta, p.cap) - 0.6 * (dmso || 0);
  return { ta, capped: raw > p.cap, lo };
};

/* ───────────── primer quality heuristics ───────────── */
M.maxRun = s => { let m = 1, c = 1; for (let i = 1; i < s.length; i++) { c = s[i] === s[i - 1] ? c + 1 : 1; if (c > m) m = c; } return s.length ? m : 0; };
M.dinucRepeat = s => { let best = 1; for (let i = 0; i + 3 < s.length; i++) { const d = s.slice(i, i + 2); if (d[0] === d[1]) continue; let k = 1; while (s.slice(i + 2 * k, i + 2 * k + 2) === d) k++; if (k > best) best = k; } return best; };
// longest stretch of a that can pair antiparallel with b; also whether it ends at the 3' end of a
M.pairScan = (a, b) => {
  const rb = M.revComp(b); let best = 0, end3 = 0;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < rb.length; j++) {
    let k = 0; while (i + k < a.length && j + k < rb.length && a[i + k] === rb[j + k]) k++;
    if (k > best) best = k;
    if (i + k === a.length && k > end3) end3 = k;
  }
  return { best, end3 };
};
M.hairpin = s => {
  const n = s.length;
  for (let k = Math.min(8, Math.floor((n - 3) / 2)); k >= 4; k--) for (let i = 0; i + k <= n; i++) {
    const stem = s.slice(i, i + k), rc = M.revComp(stem);
    const j = s.indexOf(rc, i + k + 3);
    if (j >= 0) return { stem: k, at3: j + k === n || i + k === n };
  }
  return null;
};
M.primerChecks = (s) => {
  const out = [];
  const L = s.length, gc = M.gcFrac(s) * 100;
  out.push(L < 18 ? ['warn', `Short (${L} nt) — may bind non-specifically`] : L > 35 ? ['warn', `Long (${L} nt) — anneals slowly`] : ['ok', `Length ${L} nt`]);
  out.push(gc < 40 || gc > 60 ? ['warn', `GC ${gc.toFixed(0)} % — aim for 40–60 %`] : ['ok', `GC ${gc.toFixed(0)} %`]);
  const clamp = (s.slice(-5).match(/[GC]/g) || []).length;
  out.push(clamp === 0 ? ['warn', 'No G/C in the last 5 bases at the 3′ end'] : clamp > 3 ? ['warn', `${clamp} G/C in the last 5 bases — 3′ end too sticky`] : ['ok', `3′ GC clamp ${clamp}/5`]);
  const run = M.maxRun(s);
  if (run >= 4) out.push(['warn', `Run of ${run} identical bases`]);
  const rep = M.dinucRepeat(s);
  if (rep >= 4) out.push(['warn', `Dinucleotide repeat ×${rep}`]);
  const sd = M.pairScan(s, s), tail = s.slice(-sd.end3), tailGC = (tail.match(/[GC]/g) || []).length;
  if (sd.end3 >= 5 || (sd.end3 === 4 && tailGC >= 3)) out.push(['warn', `3′ end can pair with itself (${sd.end3} nt) — self-dimer risk`]);
  else if (sd.best >= 8) out.push(['warn', `Self-complementary stretch of ${sd.best} nt`]);
  const hp = M.hairpin(s);
  if (hp && (hp.stem >= 5 || (hp.stem === 4 && hp.at3))) out.push(['warn', `Possible hairpin (${hp.stem}-bp stem${hp.at3 ? ', involves 3′ end' : ''})`]);
  return out;
};

/* ───────────── oligos & nucleic acids ───────────── */
const DNA_MW = { A: 313.21, C: 289.18, G: 329.21, T: 304.20 }, RNA_MW = { A: 329.21, C: 305.18, G: 345.21, U: 306.17 };
M.oligoMW = (s, rna) => { const t = rna ? RNA_MW : DNA_MW; let m = -61.96; for (const c of s) { if (!(c in t)) return NaN; m += t[c]; } return m; };
// nearest-neighbour ε260 (M⁻¹cm⁻¹) for single-stranded DNA, Cantor-type table
const EPS_NN = { AA: 27400, AC: 21200, AG: 25000, AT: 22800, CA: 21200, CC: 14600, CG: 18000, CT: 15200, GA: 25200, GC: 17600, GG: 21600, GT: 20000, TA: 23800, TC: 16200, TG: 19000, TT: 16800 };
const EPS_MONO = { A: 15400, C: 7400, G: 11500, T: 8700 };
M.oligoEps260 = s => {
  if (s.length === 1) return EPS_MONO[s] || NaN;
  let e = 0; for (let i = 0; i < s.length - 1; i++) { const v = EPS_NN[s.slice(i, i + 2)]; if (!v) return NaN; e += v; }
  for (let i = 1; i < s.length - 1; i++) e -= EPS_MONO[s[i]];
  return e;
};
// 1 OD260 unit = 1 mL of solution with A260 = 1 (1 cm), so nmol = OD × 10⁶ / ε
M.nmolFromOd = (od, eps) => od * 1e6 / eps;
M.odFromNmol = (nmol, eps) => nmol * eps / 1e6;
M.resuspendUL = (nmol, uM) => nmol / uM * 1000;       // nmol ÷ µM = mL-equivalents of 10⁻³ L → ×1000 gives µL
M.BP_MW = 660;                        // g/mol per bp, dsDNA (NEB convention)
M.NT_MW = { ssDNA: 330, RNA: 340 };
// copies from mass (ng) and length: dsDNA
M.AVO = 6.02214076e23;
M.pmolFromNg = (ng, bp, perBp = M.BP_MW) => ng * 1000 / (perBp * bp);        // pmol
M.ngFromPmol = (pmol, bp, perBp = M.BP_MW) => pmol * perBp * bp / 1000;
M.copiesFromNg = (ng, bp, perBp = M.BP_MW) => ng * 1e-9 / (perBp * bp) * M.AVO;

/* ───────────── protein ───────────── */
const AA_MW = { G: 57.0519, A: 71.0788, S: 87.0782, P: 97.1167, V: 99.1326, T: 101.1051, C: 103.1388, L: 113.1594, I: 113.1594, N: 114.1038, D: 115.0886, Q: 128.1307, K: 128.1741, E: 129.1155, M: 131.1926, H: 137.1411, F: 147.1766, R: 156.1875, Y: 163.1760, W: 186.2132 };
M.cleanProt = s => String(s || '').replace(/^\s*>.*$/gm, '').replace(/[^A-Za-z]/g, '').toUpperCase();
M.protMW = s => { let m = 18.01524; for (const c of s) { if (!(c in AA_MW)) return NaN; m += AA_MW[c]; } return m; };
M.protEps = s => { const c = M.counts(s); const w = c.W || 0, y = c.Y || 0, cys = c.C || 0;
  return { reduced: w * 5500 + y * 1490, oxidized: w * 5500 + y * 1490 + Math.floor(cys / 2) * 125, W: w, Y: y, C: cys }; };
// isoelectric point (EMBOSS pK set), bisection on net charge
M.protPI = s => {
  const c = M.counts(s);
  const pos = [[8.6, 1], [10.8, c.K || 0], [12.5, c.R || 0], [6.5, c.H || 0]];
  const neg = [[3.6, 1], [3.9, c.D || 0], [4.1, c.E || 0], [8.5, c.C || 0], [10.1, c.Y || 0]];
  const charge = pH => { let q = 0; for (const [k, n] of pos) q += n / (1 + Math.pow(10, pH - k)); for (const [k, n] of neg) q -= n / (1 + Math.pow(10, k - pH)); return q; };
  let lo = 0, hi = 14; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (charge(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
};
const CODON = (() => { const b = 'TCAG', aa = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'; const t = {}; let i = 0; for (const x of b) for (const y of b) for (const z of b) t[x + y + z] = aa[i++]; return t; })();
M.translate = (dna, frame = 0) => { let p = ''; for (let i = frame; i + 3 <= dna.length; i += 3) p += CODON[dna.slice(i, i + 3)] || 'X'; return p; };

/* ───────────── regression & curve fitting ───────────── */
M.mean = a => a.reduce((s, v) => s + v, 0) / a.length;
M.sd = a => { if (a.length < 2) return NaN; const m = M.mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };
M.solveLinear = (A, b) => {           // Gaussian elimination with partial pivoting
  const n = b.length, m = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
    if (Math.abs(m[p][i]) < 1e-300) return null;
    [m[i], m[p]] = [m[p], m[i]];
    for (let r = i + 1; r < n; r++) { const f = m[r][i] / m[i][i]; for (let c = i; c <= n; c++) m[r][c] -= f * m[i][c]; }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = m[i][n]; for (let c = i + 1; c < n; c++) s -= m[i][c] * x[c]; x[i] = s / m[i][i]; }
  return x;
};
M.polyfit = (xs, ys, deg) => {
  const n = deg + 1, A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
  for (let k = 0; k < xs.length; k++) for (let i = 0; i < n; i++) { b[i] += ys[k] * xs[k] ** i; for (let j = 0; j < n; j++) A[i][j] += xs[k] ** (i + j); }
  const c = M.solveLinear(A, b); return c;       // c[0] + c[1] x + c[2] x² …
};
M.r2 = (ys, pred) => { const m = M.mean(ys); let ss = 0, st = 0; for (let i = 0; i < ys.length; i++) { ss += (ys[i] - pred[i]) ** 2; st += (ys[i] - m) ** 2; } return st === 0 ? 1 : 1 - ss / st; };
// four-parameter logistic y = d + (a-d)/(1+(x/c)^b), Levenberg–Marquardt
M.fit4pl = (xs, ys) => {
  const f = (p, x) => p[3] + (p[0] - p[3]) / (1 + Math.pow(x / p[2], p[1]));
  const ymin = Math.min(...ys), ymax = Math.max(...ys), xs2 = [...xs].sort((a, b) => a - b);
  let p = [ymin - 0.05 * (ymax - ymin), 1, xs2[Math.floor(xs2.length / 2)] || 1, ymax + 0.5 * (ymax - ymin)];
  const sse = q => xs.reduce((s, x, i) => { const v = f(q, x); return s + (isFinite(v) ? (ys[i] - v) ** 2 : 1e9); }, 0);
  let lam = 1e-2, cur = sse(p);
  for (let it = 0; it < 400; it++) {
    const J = xs.map(x => { const e = 1e-6; return p.map((_, j) => { const q = p.slice(); const h = Math.max(Math.abs(q[j]) * e, 1e-9); q[j] += h; return (f(q, x) - f(p, x)) / h; }); });
    const res = xs.map((x, i) => ys[i] - f(p, x));
    const JTJ = p.map((_, i) => p.map((_, j) => J.reduce((s, r) => s + r[i] * r[j], 0))), JTr = p.map((_, i) => J.reduce((s, r, k) => s + r[i] * res[k], 0));
    let improved = false;
    for (let tries = 0; tries < 12; tries++) {
      const A = JTJ.map((r, i) => r.map((v, j) => v + (i === j ? lam * (v || 1) : 0)));
      const d = M.solveLinear(A, JTr); if (!d) { lam *= 10; continue; }
      const q = p.map((v, i) => v + d[i]); if (q[1] <= 0.05 || q[2] <= 0) { lam *= 10; continue; }
      const s = sse(q); if (s < cur) { const rel = (cur - s) / (cur || 1); p = q; cur = s; lam = Math.max(lam / 5, 1e-12); improved = true; if (rel < 1e-12) it = 1e9; break; } lam *= 10;
    }
    if (!improved) break;
  }
  return { p, f: x => f(p, x), inv: y => { const [a, b, c, d] = p; const t = (a - d) / (y - d) - 1; return t > 0 ? c * Math.pow(t, 1 / b) : NaN; } };
};
// Fit a standard curve. type: 'linear' | 'quad' | '4pl'. xs=conc, ys=absorbance → returns model with predict(x), inverse(y)
const eqHead = v => (v < 0 ? '−' : '') + Math.abs(v).toPrecision(4), eqTerm = (v, d) => (v < 0 ? '− ' : '+ ') + Math.abs(v).toPrecision(d);
M.stdCurve = (xs, ys, type) => {
  if (type === 'linear' || xs.length < 3 && type !== '4pl') {
    const c = M.polyfit(xs, ys, 1); if (!c) return null;
    const pred = xs.map(x => c[0] + c[1] * x);
    return { type: 'linear', coef: c, f: x => c[0] + c[1] * x, inv: y => (y - c[0]) / c[1], r2: M.r2(ys, pred), eq: `A = ${eqHead(c[0])} ${eqTerm(c[1], 4)}·c` };
  }
  if (type === 'quad') {
    const c = M.polyfit(xs, ys, 2); if (!c) return null;
    const f = x => c[0] + c[1] * x + c[2] * x * x, pred = xs.map(f), xmax = Math.max(...xs);
    const inv = y => {
      const [k, b, a] = c;
      if (Math.abs(a) < 1e-15) return (y - k) / b;
      const D = b * b - 4 * a * (k - y); if (D < 0) return NaN;
      const r1 = (-b + Math.sqrt(D)) / (2 * a), r2 = (-b - Math.sqrt(D)) / (2 * a);
      // pick the root on the physically sensible (monotonic, near-linear) branch
      const ok = r => r >= -1e-9 && r <= xmax * 3; const c1 = ok(r1), c2 = ok(r2);
      if (c1 && c2) return Math.min(r1, r2);   // both in range: take the lower-concentration root
      return c1 ? r1 : c2 ? r2 : NaN;
    };
    return { type: 'quad', coef: c, f, inv, r2: M.r2(ys, pred), eq: `A = ${eqHead(c[0])} ${eqTerm(c[1], 4)}·c ${eqTerm(c[2], 3)}·c²` };
  }
  const m = M.fit4pl(xs, ys); const pred = xs.map(m.f);
  return { type: '4pl', coef: m.p, f: m.f, inv: m.inv, r2: M.r2(ys, pred), eq: `A = d + (a − d)/(1 + (c/c₀)^b);  a=${m.p[0].toPrecision(3)}, b=${m.p[1].toPrecision(3)}, c₀=${m.p[2].toPrecision(3)}, d=${m.p[3].toPrecision(3)}` };
};

/* ───────────── restriction digest ───────────── */
// [name, site, top-strand cut offset t from site start (in the orientation written), bottom-strand cut offset b (palindromes: len-t)]
M.ENZYMES = [
  ['EcoRI', 'GAATTC', 1], ['BamHI', 'GGATCC', 1], ['HindIII', 'AAGCTT', 1], ['XhoI', 'CTCGAG', 1], ['NotI', 'GCGGCCGC', 2],
  ['XbaI', 'TCTAGA', 1], ['SalI', 'GTCGAC', 1], ['SacI', 'GAGCTC', 5], ['KpnI', 'GGTACC', 5], ['PstI', 'CTGCAG', 5],
  ['SmaI', 'CCCGGG', 3], ['XmaI', 'CCCGGG', 1], ['NcoI', 'CCATGG', 1], ['NdeI', 'CATATG', 2], ['NheI', 'GCTAGC', 1],
  ['SpeI', 'ACTAGT', 1], ['EcoRV', 'GATATC', 3], ['ApaI', 'GGGCCC', 5], ['BglII', 'AGATCT', 1], ['ClaI', 'ATCGAT', 2],
  ['MluI', 'ACGCGT', 1], ['SphI', 'GCATGC', 5], ['AgeI', 'ACCGGT', 1], ['BsrGI', 'TGTACA', 1], ['PvuI', 'CGATCG', 4],
  ['PvuII', 'CAGCTG', 3], ['ScaI', 'AGTACT', 3], ['StuI', 'AGGCCT', 3], ['HpaI', 'GTTAAC', 3], ['DraI', 'TTTAAA', 3],
  ['AvrII', 'CCTAGG', 1], ['AscI', 'GGCGCGCC', 2], ['PacI', 'TTAATTAA', 5], ['BstBI', 'TTCGAA', 2], ['NsiI', 'ATGCAT', 5],
  ['BspEI', 'TCCGGA', 1], ['BclI', 'TGATCA', 1], ['SnaBI', 'TACGTA', 3], ['AatII', 'GACGTC', 5], ['ApaLI', 'GTGCAC', 1],
  ['Acc65I', 'GGTACC', 1], ['EagI', 'CGGCCG', 1], ['NaeI', 'GCCGGC', 3], ['SwaI', 'ATTTAAAT', 4], ['FseI', 'GGCCGGCC', 6],
  ['AluI', 'AGCT', 2], ['HaeIII', 'GGCC', 2], ['MspI', 'CCGG', 1], ['TaqI', 'TCGA', 1], ['RsaI', 'GTAC', 2], ['HhaI', 'GCGC', 3],
  ['MboI', 'GATC', 0], ['NlaIII', 'CATG', 4],
  ['HincII', 'GTYRAC', 3], ['SfiI', 'GGCCNNNNNGGCC', 8], ['BglI', 'GCCNNNNNGGC', 7], ['XmnI', 'GAANNNNTTC', 5],
  ['BsaI', 'GGTCTC', 7, 11], ['BsmBI', 'CGTCTC', 7, 11], ['BbsI', 'GAAGAC', 8, 12], ['SapI', 'GCTCTTC', 8, 11]
];
const IUPAC = { A: 'A', C: 'C', G: 'G', T: 'T', R: '[AG]', Y: '[CT]', K: '[GT]', M: '[AC]', S: '[CG]', W: '[AT]', B: '[CGT]', D: '[AGT]', H: '[ACT]', V: '[ACG]', N: '[ACGT]' };
const siteRegex = s => new RegExp([...s].map(c => IUPAC[c]).join(''), 'g');
// top-strand cut boundaries (index i means cut between base i-1 and i, 0-based; may be ≤0 or ≥n for linear → dropped)
M.cutSites = (seq, enz, circular) => {
  const [, site, t, bIn] = enz, L = site.length, n = seq.length, b = bIn != null ? bIn : L - t;
  const rcSite = M.revComp(site);
  const isPal = rcSite === site;
  const text = circular ? seq + seq.slice(0, L - 1) : seq;
  const cuts = [], hits = [];
  const scan = (rx, fwd) => { rx.lastIndex = 0; let m; while ((m = rx.exec(text))) { const p = m.index; if (p >= n) break; hits.push(p); let c = fwd ? p + t : p + L - b; if (circular) c = ((c % n) + n) % n; if (circular || (c > 0 && c < n)) cuts.push(c); rx.lastIndex = p + 1; } };
  scan(siteRegex(site), true);
  if (!isPal) scan(siteRegex(rcSite), false);
  cuts.sort((a, b2) => a - b2);
  return { cuts: [...new Set(cuts)], sites: hits.length };
};
M.fragments = (cuts, n, circular) => {
  const c = [...new Set(cuts)].sort((a, b) => a - b);
  if (!c.length) return [n];
  const f = []; for (let i = 0; i < c.length - 1; i++) f.push(c[i + 1] - c[i]);
  if (circular) f.push(n - c[c.length - 1] + c[0]); else { f.unshift(c[0]); f.push(n - c[c.length - 1]); }
  return f.sort((a, b) => b - a);
};
// find primers on a template (exact match) → amplicon info
M.findAmplicon = (tpl, fwd, rev) => {
  const rrc = M.revComp(rev), f = [], r = [];
  let i = -1; while ((i = tpl.indexOf(fwd, i + 1)) >= 0) f.push(i);
  i = -1; while ((i = tpl.indexOf(rrc, i + 1)) >= 0) r.push(i);
  const prods = [];
  for (const a of f) for (const b of r) if (b + rrc.length > a) prods.push({ start: a, end: b + rrc.length, len: b + rrc.length - a });
  return { f, r, prods };
};

/* ───────────── PCR program ───────────── */
M.PCR = {
  q5:      { name: 'Q5 High-Fidelity (NEB)', init: [98, 30], den: [98, 10], annT: 20, ext: 72, rate: { simple: 20, complex: 30, long: 40 }, minExt: 10, final: [72, 120], cycles: 30, cap: 72, twoStepAt: 72, maxKb: 20 },
  phusion: { name: 'Phusion (NEB)', init: [98, 30], den: [98, 10], annT: 20, ext: 72, rate: { simple: 15, complex: 30, long: 30 }, minExt: 10, final: [72, 600], cycles: 30, cap: 72, twoStepAt: 72, maxKb: 20 },
  taq:     { name: 'Taq (NEB, Standard buffer)', init: [95, 30], den: [95, 30], annT: 30, ext: 68, rate: { simple: 60, complex: 60, long: 60 }, minExt: 20, final: [68, 300], cycles: 30, cap: 68, twoStepAt: 66, maxKb: 5 },
  onetaq:  { name: 'OneTaq (NEB)', init: [94, 30], den: [94, 30], annT: 30, ext: 68, rate: { simple: 60, complex: 60, long: 60 }, minExt: 20, final: [68, 300], cycles: 30, cap: 68, twoStepAt: 66, maxKb: 6 },
  taq72:   { name: 'Generic Taq (72 °C extension)', init: [95, 180], den: [95, 30], annT: 30, ext: 72, rate: { simple: 60, complex: 60, long: 60 }, minExt: 30, final: [72, 420], cycles: 30, cap: 72, twoStepAt: 70, maxKb: 4 },
  pfu:     { name: 'Pfu-type proofreading', init: [95, 120], den: [95, 30], annT: 30, ext: 72, rate: { simple: 120, complex: 120, long: 120 }, minExt: 30, final: [72, 600], cycles: 30, cap: 72, twoStepAt: 70, maxKb: 10 },
  sybr:    { name: 'SYBR Green qPCR (2× mix)', init: [95, 180], den: [95, 10], annT: 30, ext: 60, rate: { simple: 0, complex: 0, long: 0 }, minExt: 0, final: null, cycles: 40, cap: 65, twoStepAt: 0, maxKb: 0.5, qpcr: true }
};
M.TEMPLATE = { plasmid: { label: 'Plasmid / purified DNA', complex: false, cycles: 25 }, colony: { label: 'Colony / crude lysate', complex: false, cycles: 30 }, cdna: { label: 'cDNA', complex: false, cycles: 35 }, genomic: { label: 'Genomic DNA', complex: true, cycles: 32 } };
M.fmtTime = s => { s = Math.round(s); if (s >= 3600) return `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} min`; if (s >= 60) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; return `${s} s`; };
M.pcrProgram = o => {
  const p = M.PCR[o.poly], tpl = M.TEMPLATE[o.tpl], kb = o.len / 1000, notes = [];
  let ta = o.ta, steps = [], warn = [];
  const rateKey = (p.rate.long && kb > 6 && (o.poly === 'q5')) ? 'long' : (tpl.complex ? 'complex' : 'simple');
  const rate = isFinite(o.rate) && o.rate > 0 ? o.rate : p.rate[rateKey];
  let ext = Math.max(p.minExt, Math.ceil(kb * rate / 5) * 5);          // rounded up to 5 s
  if (!p.qpcr && kb * rate < p.minExt) notes.push(`Short amplicon: extension set to the ${p.minExt} s minimum.`);
  const denT = o.gc && o.poly !== 'sybr' ? Math.max(p.den[0], p.ext >= 72 ? 98 : p.den[0]) : p.den[0];
  const initTime = o.gc ? Math.max(p.init[1], 60) : p.init[1];
  const cycles = Math.max(1, Math.round(o.cycles));
  if (!isFinite(ta)) { warn.push('Enter an annealing temperature.'); ta = p.ext - 10; }
  const useTwoStep = !p.qpcr && ta >= p.twoStepAt;
  let taUse = ta;
  if (!p.qpcr && ta > p.cap) { taUse = p.cap; warn.push(`Ta ${ta.toFixed(0)} °C is above this program’s ${p.cap} °C ceiling — combined anneal/extend at ${p.ext} °C.`); }
  const annT = o.annTime > 0 ? o.annTime : p.annT;
  steps.push({ name: 'Initial denaturation', T: p.init[0], t: initTime });
  const cyc = [];
  if (p.qpcr) {
    cyc.push({ name: 'Denature', T: p.den[0], t: p.den[1] }, { name: 'Anneal + extend (read)', T: taUse, t: o.annTime > 0 ? o.annTime : 30 });
  } else {
    cyc.push({ name: 'Denature', T: denT, t: p.den[1] });
    if (useTwoStep) cyc.push({ name: 'Anneal + extend (2-step)', T: p.ext, t: ext });
    else { cyc.push({ name: 'Anneal', T: taUse, t: annT }); cyc.push({ name: 'Extend', T: p.ext, t: ext }); }
  }
  let td = null;
  if (o.touchdown && !p.qpcr && !useTwoStep) {
    const n = 10, top = Math.min(taUse + 10, p.cap);
    td = { from: top, to: taUse, cycles: n, step: n > 1 ? (top - taUse) / (n - 1) : 0 };
    if (top - taUse < 5) notes.push('Touchdown range is squeezed by the polymerase’s temperature ceiling.');
  }
  if (!p.qpcr) { if (kb > p.maxKb) warn.push(`${o.len} bp is long for ${p.name.split(' (')[0]} — consider a long-range polymerase or a different enzyme.`); }
  else if (o.len > 300) warn.push('qPCR amplicons are best at 70–200 bp.');
  if (!p.qpcr && taUse < 50) warn.push('Low annealing temperature — expect non-specific bands; try touchdown or redesign primers.');
  if (o.gc && !p.qpcr) notes.push('GC-rich mode: longer initial denaturation' + (p.ext >= 72 ? ', denaturation at 98 °C' : '') + '. Add the polymerase’s GC enhancer or ≈3 % DMSO and lower Ta by ≈0.6 °C per 1 % DMSO.');
  if (useTwoStep) notes.push(`Ta ≥ ${p.twoStepAt} °C: annealing and extension are combined at ${p.ext} °C (2-step PCR).`);
    const mainCycles = td ? Math.max(10, cycles - td.cycles) : cycles;
  const prog = { steps, cyc, cycles: mainCycles, totalCycles: mainCycles + (td ? td.cycles : 0), td, final: p.final ? { name: 'Final extension', T: p.final[0], t: p.final[1] } : null, hold: p.qpcr ? null : { name: 'Hold', T: 4, t: 0 }, ta: taUse, twoStep: useTwoStep, ext, rate, notes, warn, p, qpcr: !!p.qpcr };
  // run-time estimate with a 3 °C/s ramp
  const seq = [steps[0], ...Array(prog.totalCycles).fill(cyc).flat(), ...(prog.final ? [prog.final] : [])];
  let t = 0, last = 25; for (const s of seq) { t += Math.abs(s.T - last) / 3 + s.t; last = s.T; }
  prog.runTime = t;
  return prog;
};

/* ───────────── qPCR ───────────── */
M.qpcrEfficiency = (logq, ct) => { const c = M.polyfit(logq, ct, 1); if (!c) return null; const slope = c[1]; return { slope, intercept: c[0], r2: M.r2(ct, logq.map(x => c[0] + slope * x)), E: Math.pow(10, -1 / slope) - 1 }; };

/* ───────────── misc bench maths ───────────── */
M.rcfFromRpm = (rpm, rcm) => 1.118e-5 * rcm * rpm * rpm;
M.rpmFromRcf = (rcf, rcm) => Math.sqrt(rcf / (1.118e-5 * rcm));
M.doublingTime = (n0, n, t) => t * Math.log(2) / Math.log(n / n0);

})(typeof window !== 'undefined' ? window : globalThis);
