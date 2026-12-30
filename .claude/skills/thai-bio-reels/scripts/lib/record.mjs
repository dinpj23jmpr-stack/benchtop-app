// Reads a real recording: phone, quiet room, uneven pauses, taps on the screen, any file name.
// Everything runs on this machine. The voice is not sent anywhere.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { captions, weight, width } from './thai.mjs';

const RATE = 16000, HOP = 160;                                       // one level reading every 10 ms
export const AUDIO = /\.(wav|mp3|m4a|m4b|aac|ogg|oga|opus|flac|webm|mp4|mov|3gp|amr|caf|qta|aiff?|wma)$/i;
const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

/** Loudness over time, and where the speech is. Levels are judged against this recording's own noise. */
export function listen(file) {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-af', 'highpass=f=80', '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  const s = new Int16Array(b.buffer, b.byteOffset, b.length >> 1), n = Math.floor(s.length / HOP), db = new Float32Array(n); let clipped = 0;
  for (let i = 0; i < n; i++) { let e = 0; for (let k = i * HOP; k < (i + 1) * HOP; k++) { e += s[k] * s[k]; if (Math.abs(s[k]) > 32700) clipped++; } db[i] = 10 * Math.log10(e / HOP / 1073741824 + 1e-10); }
  const heard = [...db].filter(x => x > -95).sort((a, b) => a - b); if (heard.length < 20) throw new Error(`${path.basename(file)} is silent`);
  const speech = pct(heard, .9), noise = Math.max(pct([...db].sort((a, b) => a - b), .06), speech - 60), limit = noise + Math.max(6, .35 * (speech - noise));
  let runs = []; for (let i = 0, a = -1; i <= n; i++) { const on = i < n && db[i] > limit; if (on && a < 0) a = i; if (!on && a >= 0) { runs.push([a, i]); a = -1; } }
  runs = runs.reduce((o, r) => { const p = o.at(-1); if (p && r[0] - p[1] < 12) p[1] = r[1]; else o.push([...r]); return o; }, []);   // a stop consonant is not a pause
  runs = runs.filter((r, i) => r[1] - r[0] >= 9 || (runs[i - 1] && r[0] - runs[i - 1][1] < 20) || (runs[i + 1] && runs[i + 1][0] - r[1] < 20)); // a tap on the phone is not a word
  return { runs: runs.map(([a, z]) => [a * HOP / RATE, z * HOP / RATE]), total: s.length / RATE, speech, noise, clipped: clipped / s.length };
}

/** Which stretch of the recording is which line. Uses how long each line should take as well as how long
    the pauses are, so a dramatic pause in the middle of a line is not mistaken for the next line. */
export function cut(runs, lines) {
  const N = lines.length, M = runs.length;
  if (M < N) throw new Error(`Heard ${M} separate parts but the script has ${N} lines. Leave a clear pause between lines, or record one file per line.`);
  const W = lines.map(l => width(l.say)), len = runs.map(r => r[1] - r[0]), acc = [0]; len.forEach(x => acc.push(acc.at(-1) + x));
  const per = acc[M] / W.reduce((a, b) => a + b, 0), gap = i => runs[i][0] - runs[i - 1][1], gs = runs.slice(1).map((_, i) => gap(i + 1)).sort((a, b) => a - b), big = N > 1 ? gs[Math.max(0, gs.length - (N - 1))] : 1;
  const best = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(Infinity)), from = best.map(r => r.map(() => 0)); best[0][0] = 0;
  for (let i = 1; i <= N; i++) for (let e = i; e <= M - (N - i); e++) for (let a = i - 1; a < e; a++) {
    if (best[i - 1][a] === Infinity) continue; const off = Math.log((acc[e] - acc[a]) / (W[i - 1] * per)), c = best[i - 1][a] + 5 * off * off - (a ? Math.min(1.5, gap(a) / big) : 0); if (c < best[i][e]) { best[i][e] = c; from[i][e] = a; } }
  const out = []; for (let i = N, e = M; i > 0; i--) { const a = from[i][e]; out.unshift({ id: lines[i - 1].id, t0: runs[a][0], t1: runs[e - 1][1], speed: W[i - 1] / (acc[e] - acc[a]) }); e = a; }
  return out;
}

/** Word times inside a line, held in place by the pauses the speaker really made.
    Returns at(fraction, 'start' | 'end'): seconds from the beginning of the line's audio. */
export function anchors(file, show) {
  const { runs, total } = listen(file), words = captions(show), flat = words.flat(), W = flat.map(weight), sum = W.reduce((a, b) => a + b, 0);
  const stops = []; { let f = 0, k = 0; for (const c of words) c.forEach((w, i) => { f += W[k++]; if (k < flat.length) stops.push({ f: f / sum, phrase: i === c.length - 1 }); }); }
  const parts = runs.reduce((o, r) => { const p = o.at(-1); if (p && r[0] - p[1] < .16) p[1] = r[1]; else o.push([...r]); return o; }, []);
  // Match the pauses heard to the places a pause makes sense, all together and in order: phrase ends first, other word ends if need be.
  const talk = parts.reduce((a, r) => a + r[1] - r[0], 0), G = parts.length - 1, Z = stops.length, SKIP = .3; let done = 0;
  const heard = parts.slice(0, -1).map(p => (done += p[1] - p[0]) / talk), cost = Array.from({ length: G + 1 }, () => new Array(Z + 1).fill(0)), how = cost.map(r => r.map(() => 0));
  for (let g = 1; g <= G; g++) for (let z = 0; z <= Z; z++) {
    let c = cost[g - 1][z] + SKIP, h = 1;                              // a pause that fits nowhere (a breath, a hesitation) is left out
    if (z && cost[g][z - 1] < c) { c = cost[g][z - 1]; h = 2; }
    if (z) { const m = cost[g - 1][z - 1] + Math.abs(stops[z - 1].f - heard[g - 1]) + (stops[z - 1].phrase ? 0 : .12); if (m < c) { c = m; h = 3; } }
    cost[g][z] = c; how[g][z] = h; }
  const pins = []; for (let g = G, z = Z; g > 0;) { const h = how[g][z]; if (h === 2) z--; else { if (h === 3) { pins.unshift({ f: stops[z - 1].f, end: parts[g - 1][1], start: parts[g][0] }); z--; } g--; } }
  const P = [{ f: 0, start: parts[0]?.[0] ?? 0 }, ...pins, { f: 1, end: parts.at(-1)?.[1] ?? total }];
  return (f, side) => { const p = pins.find(p => Math.abs(p.f - f) < 1e-6); if (p) return side === 'end' ? p.end : p.start;
    const i = Math.max(0, P.findLastIndex((p, k) => k < P.length - 1 && p.f <= f + 1e-9)), a = P[i], b = P[i + 1]; return a.start + (b.end - a.start) * Math.min(1, Math.max(0, (f - a.f) / (b.f - a.f || 1))); };
}

/** What to read. The screen text, because a person reads that more easily than the voice spelling. */
export const readAloud = lines => `อ่านทีละข้อ เว้นประมาณ 1 วินาทีระหว่างข้อ ไม่ต้องอ่านเลขข้อ\nถ้าอ่านผิด อ่านต่อจนจบได้เลย แล้วค่อยอัดเฉพาะข้อนั้นใหม่อีกไฟล์\n\n` + lines.map((l, i) => `${i + 1}. ${l.show.replace(/\s*\|\s*/g, ' ').trim()}`).join('\n\n') + '\n';

export const recordings = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => AUDIO.test(f) && !f.startsWith('.')) : [];
