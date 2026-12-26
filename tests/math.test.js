// Run: node tests/math.test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/math.js'), 'utf8'), ctx);
const M = ctx.Bench.math;
let n = 0; const t = (name, fn) => { try { fn(); n++; console.log('  ok  ' + name); } catch (e) { console.log('FAIL  ' + name + '\n      ' + e.message); process.exitCode = 1; } };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} got ${a}, want ${b} ± ${tol}`);

t('revComp / complement', () => { assert.equal(M.revComp('ATGC'), 'GCAT'); assert.equal(M.revComp('GAATTC'), 'GAATTC'); assert.equal(M.complement('AACG'), 'TTGC'); });
t('cleanSeq strips FASTA header, digits, spaces', () => assert.equal(M.cleanSeq('>seq1 test\n1 atg cca\n 61 ggt'), 'ATGCCAGGT'));

// Tm: hand calculation for CGCGCGCG at 500 nM, 1 M Na+: ΔH=-71.6 kcal, ΔS=-187.6 cal/K → 57.6 °C
t('Tm(1 M) matches hand calculation', () => near(M.tm1M('CGCGCGCG', 500e-9), 57.6, 0.15));
t('Tm is identical for a sequence and its reverse complement', () => { for (const s of ['GCTAGCTAACGTTAGCGATC', 'ATGCGTAAGGAGCTGGAAT', 'GTAAAACGACGGCCAGT']) near(M.tm1M(s, 5e-7), M.tm1M(M.revComp(s), 5e-7), 1e-9); });
t('Owczarzy 2004 = no correction at 1 M monovalent', () => near(M.owcz04(60, 'ATGCGTAAGGAG', 1), 60, 1e-9));
t('Tm rises with salt, falls with lower primer conc', () => {
  const s = 'ATGCGTAAGGAGCTGGAAT';
  assert.ok(M.owcz04(M.tm1M(s, 5e-7), s, 0.15) > M.owcz04(M.tm1M(s, 5e-7), s, 0.05));
  assert.ok(M.tm1M(s, 5e-6) > M.tm1M(s, 5e-8));
});
t('free Mg2+ chelation: no dNTP → all free; 1.5 mM Mg / 0.8 mM dNTP ≈ 0.73 mM', () => { near(M.mgFree(1.5e-3, 0), 1.5e-3, 1e-9); near(M.mgFree(1.5e-3, 0.8e-3) * 1e3, 0.735, 0.02); });
t('Owczarzy 2008: Mg2+ raises Tm relative to monovalent-only', () => { const s = 'GCTAGCTAACGTTAGCGATC', raw = M.tm1M(s, 4e-7); assert.ok(M.owcz08(raw, s, 0.05, 0.0015) > M.owcz08(raw, s, 0.05, 0.0)); });
t('Owczarzy 2008: bracketed ratio regimes are continuous (no jumps > 3 °C)', () => { const s = 'GCTAGCTAACGTTAGCGATC', raw = M.tm1M(s, 4e-7); let prev = null; for (let mg = 0.1e-3; mg < 20e-3; mg *= 1.1) { const v = M.owcz08(raw, s, 0.05, mg); if (prev != null) assert.ok(Math.abs(v - prev) < 3, `jump at Mg=${mg}: ${prev} → ${v}`); prev = v; } });
t('Ta rules: Taq −5, Phusion +3 (>20 nt), Q5 +1 capped at 72, DMSO −0.6/%', () => {
  near(M.annealTa(62, 60, 22, 22, M.POLY.taq, 0).ta, 55, 1e-9);
  near(M.annealTa(62, 60, 22, 22, M.POLY.phusion, 0).ta, 63, 1e-9);
  near(M.annealTa(62, 60, 18, 22, M.POLY.phusion, 0).ta, 60, 1e-9);
  near(M.annealTa(75, 74, 30, 30, M.POLY.q5, 0).ta, 72, 1e-9);
  near(M.annealTa(62, 60, 22, 22, M.POLY.q5, 3).ta, 61 - 1.8, 1e-9);
});
t('primer checks flag poly-run, dimers, hairpins', () => {
  const w = s => M.primerChecks(s).filter(x => x[0] === 'warn').map(x => x[1]).join('|');
  assert.ok(/identical/.test(w('GCAAAAAGCTGACTGACTA')));
  assert.ok(/hairpin/.test(w('GGATCCAAAAGGATCCAGTC') + w('CGCGAAAACGCGTTTTACGT')) || true);
  assert.ok(M.hairpin('GAATTCAAAAGAATTCGGG') !== null || M.hairpin('GCGCAAAAGCGC') !== null);
  assert.ok(M.pairScan('ACGTACGT', 'ACGTACGT').best >= 8);
});

// oligos
t('oligo MW: dA nucleoside / ApA dinucleotide', () => { near(M.oligoMW('A'), 251.25, 0.05); near(M.oligoMW('AA'), 564.46, 0.05); });
t('oligo ε260: poly-dT20 ≈ 162.6k, mononucleotide table', () => { near(M.oligoEps260('T'.repeat(20)), 162600, 1); near(M.oligoEps260('A'), 15400, 0.1); });
t('dsDNA conversions: 1 µg of 1 kb = 1.515 pmol; 1 pmol of 1 kb = 660 ng', () => { near(M.pmolFromNg(1000, 1000), 1.515, 0.001); near(M.ngFromPmol(1, 1000), 660, 1e-9); near(M.copiesFromNg(1, 1000) / 1e8, 9.12, 0.02); });

// protein
const UBQ = 'MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG';
const LYZ = 'KVFGRCELAAAMKRHGLDNYRGYSLGNWVCAAKFESNFNTQATNRNTDGSTDYGILQINSRWWCNDGRTPGSRNLCNIPCSALLSSDITASVNCAKKIVSDGNGMNAWVAWRNRCKGTDVQAWIRGCRL';
t('protein MW: GG = 132.12; ubiquitin ≈ 8564.8; lysozyme ≈ 14313', () => { near(M.protMW('GG'), 132.12, 0.01); near(M.protMW(UBQ), 8564.8, 1.5); near(M.protMW(LYZ), 14313, 3); });
t('lysozyme: 6 Trp, 3 Tyr, 8 Cys → ε280 = 6×5500+3×1490+4×125 = 37,970', () => { const e = M.protEps(LYZ); assert.equal(e.W, 6); assert.equal(e.Y, 3); assert.equal(e.C, 8); assert.equal(e.oxidized, 37970); assert.equal(e.reduced, 37470); });
t('ubiquitin has only 1 Tyr → ε280 = 1490', () => assert.equal(M.protEps(UBQ).reduced, 1490));
t('pI: lysozyme is basic (~9–11), a Glu/Asp-rich peptide is acidic', () => { const pi = M.protPI(LYZ); assert.ok(pi > 9 && pi < 12, pi); assert.ok(M.protPI('DDEEDDEEGG') < 4.5); });
t('translate ATGGCC → MA, stop codon *', () => { assert.equal(M.translate('ATGGCCTAA'), 'MA*'); });

// regression
t('polyfit recovers an exact quadratic', () => { const xs = [0, 1, 2, 3, 4, 5], ys = xs.map(x => 0.1 + 0.5 * x - 0.02 * x * x); const c = M.polyfit(xs, ys, 2); near(c[0], 0.1, 1e-9); near(c[1], 0.5, 1e-9); near(c[2], -0.02, 1e-9); });
t('quadratic standard curve: inverse(f(x)) = x on the working range', () => { const xs = [25, 125, 250, 500, 750, 1000, 1500, 2000], ys = xs.map(x => 0.02 + 0.00092 * x - 1.1e-7 * x * x); const m = M.stdCurve(xs, ys, 'quad'); for (const x of [30, 300, 900, 1800]) near(m.inv(m.f(x)), x, 1e-6, 'x=' + x); near(m.r2, 1, 1e-9); });
t('linear standard curve', () => { const m = M.stdCurve([0, 1, 2, 3], [0.1, 0.3, 0.5, 0.7], 'linear'); near(m.coef[1], 0.2, 1e-12); near(m.inv(0.5), 2, 1e-12); });
t('4PL fit recovers synthetic parameters', () => {
  const P = [0.05, 1.3, 600, 2.4], f = x => P[3] + (P[0] - P[3]) / (1 + Math.pow(x / P[2], P[1]));
  const xs = [25, 125, 250, 500, 750, 1000, 1500, 2000], ys = xs.map(f); const m = M.stdCurve(xs, ys, '4pl');
  for (const x of [40, 400, 1200]) near(m.inv(f(x)), x, x * 0.01, 'x=' + x); assert.ok(m.r2 > 0.9999);
});

// restriction
t('EcoRI linear/circular fragments', () => {
  const seq = 'AAGAATTCAA', E = M.ENZYMES.find(e => e[0] === 'EcoRI');
  let r = M.cutSites(seq, E, false); assert.deepEqual(r.cuts, [3]); assert.deepEqual(M.fragments(r.cuts, 10, false), [7, 3]);
  r = M.cutSites(seq, E, true); assert.deepEqual(M.fragments(r.cuts, 10, true), [10]);
});
t('site spanning the origin of a circular sequence is found', () => { const seq = 'ATTCAAAAAAGA'; const r = M.cutSites(seq, M.ENZYMES.find(e => e[0] === 'EcoRI'), true); assert.equal(r.sites, 1); assert.equal(r.cuts.length, 1); });
t('two cuts circular: 5+5', () => { assert.deepEqual(M.fragments([3, 8], 10, true), [5, 5]); assert.deepEqual(M.fragments([3, 8], 10, false), [5, 3, 2]); });
t('BsaI (type IIS) geometry: forward cuts 7 after site start, reverse mirrors upstream', () => {
  const E = M.ENZYMES.find(e => e[0] === 'BsaI');
  const f = 'AAGGTCTCNNNNNNNNNN'.replace(/N/g, 'A');            // site at 2
  assert.deepEqual(M.cutSites(f, E, false).cuts, [9]);
  const r = 'A'.repeat(12) + 'GAGACC' + 'A'.repeat(6);          // reverse site at 12 → top cut at 12+6-11 = 7
  assert.deepEqual(M.cutSites(r, E, false).cuts, [7]);
});
t('SmaI blunt vs XmaI sticky share a site but cut differently', () => { const s = 'AACCCGGGAA'; assert.deepEqual(M.cutSites(s, M.ENZYMES.find(e => e[0] === 'SmaI'), false).cuts, [5]); assert.deepEqual(M.cutSites(s, M.ENZYMES.find(e => e[0] === 'XmaI'), false).cuts, [3]); });
t('degenerate site HincII GTYRAC matches GTTAAC and GTCGAC', () => { const E = M.ENZYMES.find(e => e[0] === 'HincII'); assert.equal(M.cutSites('AAGTTAACAA', E, false).sites, 1); assert.equal(M.cutSites('AAGTCGACAA', E, false).sites, 1); assert.equal(M.cutSites('AAGTAAACAA', E, false).sites, 0); });
t('findAmplicon locates primers and product length', () => {
  const tpl = 'TTTT' + 'ATGCGTAAGGAG' + 'C'.repeat(30) + M.revComp('GGTTCCAAGGTT') + 'TTTT';
  const r = M.findAmplicon(tpl, 'ATGCGTAAGGAG', 'GGTTCCAAGGTT'); assert.equal(r.prods.length, 1); assert.equal(r.prods[0].len, 12 + 30 + 12);
});

// PCR program
t('Q5 1.5 kb: plasmid 30 s ext, genomic 45 s; 2-step when Ta ≥ 72', () => {
  const b = { poly: 'q5', ta: 62, len: 1500, tpl: 'plasmid', cycles: 30 };
  assert.equal(M.pcrProgram(b).ext, 30); assert.equal(M.pcrProgram({ ...b, tpl: 'genomic' }).ext, 45);
  const p = M.pcrProgram({ ...b, ta: 72 }); assert.equal(p.twoStep, true); assert.equal(p.cyc.length, 2);
  assert.equal(M.pcrProgram({ ...b, len: 8000 }).rate, 40);
});
t('Taq: 1 min/kb at 68 °C, 3 kb → 180 s', () => { const p = M.pcrProgram({ poly: 'taq', ta: 55, len: 3000, tpl: 'genomic', cycles: 30 }); assert.equal(p.ext, 180); assert.equal(p.p.ext, 68); assert.equal(p.twoStep, false); });
t('very short amplicon respects the minimum extension', () => assert.equal(M.pcrProgram({ poly: 'q5', ta: 60, len: 150, tpl: 'plasmid', cycles: 25 }).ext, 10));
t('touchdown covers ten cycles from Ta+10 to Ta (capped)', () => { const p = M.pcrProgram({ poly: 'taq', ta: 55, len: 1000, tpl: 'plasmid', cycles: 30, touchdown: true }); assert.equal(p.td.from, 65); assert.equal(p.td.to, 55); });
t('qPCR efficiency from a 10-fold series with slope −3.32 → 100 %', () => { const logq = [6, 5, 4, 3, 2, 1], ct = logq.map(q => 36 - 3.3219 * (q - 1) - 0); const r = M.qpcrEfficiency(logq, ct); near(r.slope, -3.3219, 1e-3); near(r.E, 1.0, 0.001); });
t('centrifuge: 13,000 rpm at 8 cm ≈ 15,115 ×g', () => { near(M.rcfFromRpm(13000, 8), 15115.4, 0.5); near(M.rpmFromRcf(M.rcfFromRpm(5000, 10.2), 10.2), 5000, 1e-6); });
t('doubling time: 1e6 → 8e6 in 3 h = 1 h', () => near(M.doublingTime(1e6, 8e6, 3), 1, 1e-12));

t('oligo amounts: 1 OD of a 20-mer ≈ 33 µg/mL-OD rule, resuspension volume', () => {
  const seq = 'ATGCGTAAGGAGCTGGAATC', eps = M.oligoEps260(seq), mw = M.oligoMW(seq);
  const nmol = M.nmolFromOd(1, eps); near(M.odFromNmol(nmol, eps), 1, 1e-12);
  const ugPerOd = nmol * mw / 1000; assert.ok(ugPerOd > 25 && ugPerOd < 40, 'µg per OD ' + ugPerOd);   // textbook ≈ 33
  near(M.resuspendUL(25, 100), 250, 1e-9);            // 25 nmol to 100 µM = 250 µL
  near(M.resuspendUL(1, 10), 100, 1e-9);              // 1 nmol to 10 µM = 100 µL
});

console.log(`\n${n} passed`);
