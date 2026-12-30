// Thai text helpers. Thai is written without spaces between words, so word
// splitting (captions), width and typo checks all need more than string.split.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SKILL = path.resolve(HERE, '../..');

export const glossary = fs.readFileSync(path.join(SKILL, 'assets/glossary.tsv'), 'utf8')
  .split('\n').filter(l => l.trim() && !l.startsWith('#'))
  .map(l => { const [show, say, en, note] = l.split('\t'); return { show, say, en, note: note || '' }; });

// Longest first, so ไมโทคอนเดรีย is kept whole before anything shorter matches inside it.
const KEEP = [...new Set(glossary.flatMap(g => [g.show, g.say]).filter(w => /[฀-๿]/.test(w) && w.length > 3))]
  .sort((a, b) => b.length - a.length);
/** Words this reel never splits in its captions (script.json: keep). */
export const keep = list => { for (const w of list || []) if (!KEEP.includes(w)) KEEP.push(w); KEEP.sort((a, b) => b.length - a.length); };

const COMBINING = /[ัิ-ฺ็-๎]/g;          // vowels and tone marks that sit above/below
const seg = new Intl.Segmenter('th', { granularity: 'word' });

/** Characters that take horizontal space. Tone marks and upper/lower vowels do not. */
export const width = s => s.replace(COMBINING, '').length;

/** Split into words, keeping glossary terms whole. Spaces come back as ' ' tokens. */
export function words(text) {
  const out = [];
  const push = s => { for (const { segment } of seg.segment(s)) out.push(segment); };
  let rest = text;
  while (rest) {
    let best = null;
    for (const w of KEEP) { const i = rest.indexOf(w); if (i >= 0 && (!best || i < best.i || (i === best.i && w.length > best.w.length))) best = { i, w }; }
    if (!best) { push(rest); break; }
    if (best.i) push(rest.slice(0, best.i));
    out.push(best.w);
    rest = rest.slice(best.i + best.w.length);
  }
  // ๆ, punctuation and closing quotes belong to the word before; opening quotes to the word after.
  const glued = [];
  let carry = '';
  for (const t of out) {
    if (/^[“(‘]$/.test(t)) { carry += t; continue; }
    if (/^[ๆฯ?!.,:;”’)…%°]+$/.test(t) && glued.length && glued.at(-1) !== ' ') { glued[glued.length - 1] += t; continue; }
    glued.push(/^\s+$/.test(t) ? ' ' : carry + t); if (!/^\s+$/.test(t)) carry = '';
  }
  return glued;
}

/** Rough speaking weight of a word: used only to share a line's real duration between its words. */
export function weight(w) {
  if (w === ' ') return 0.8;
  let n = 0;
  for (const m of w.replace(COMBINING, '').matchAll(/[A-Za-z]+|\d|[฀-๿]/g)) {
    if (/^[A-Z]{2,}/.test(m[0])) n += m[0].length * 2.4;        // DNA is spelled out: ดีเอ็นเอ
    else if (/^[A-Za-z]/.test(m[0])) n += m[0].length * 0.9;
    else if (/^\d/.test(m[0])) n += 2.6;
    else if (/[เแโใไะาๅ]/.test(m[0])) n += 0.6;
    else n += 1;
  }
  return Math.max(n + (w.includes('ๆ') ? n : 0), 0.6);
}

const LEANS = /^(ก็|ของ|กับ|ที่|ใน|และ|แต่|จะ|ไม่|ให้|เป็น|คือ|จาก|โดย|ถูก|ทำให้|หรือ|เพราะ|แล้ว|พอ|ถ้า|การ|ความ|ยัง|ได้)$/;   // reads on into the next word
const STICKY = /^(ครับ|ค่ะ|คะ|นะ|จ้า|เลย|ไหม|มั้ย|ล่ะ|หรอก|ด้วย|แล้ว|ๆ)/;   // never start a caption with these

/** Group a line into on-screen captions. A "|" written by the script agent always wins. */
export function captions(show, max = 15) {
  if (show.includes('|')) return show.split('|').map(s => s.trim()).filter(Boolean).map(s => words(s).filter((w, i, a) => !(w === ' ' && (i === 0 || i === a.length - 1))));
  const out = []; let cur = [];
  const w = a => width(a.join(''));
  for (const t of words(show.trim())) {
    if (t === ' ') { if (w(cur) >= max * 0.4) { out.push(cur); cur = []; } else if (cur.length) cur.push(t); continue; }
    if (cur.length && w([...cur, t]) > max && !STICKY.test(t)) {
      const next = cur.length > 1 && LEANS.test(cur.at(-1)) ? [cur.pop()] : [];
      out.push(cur); cur = next;
    }
    cur.push(t);
  }
  if (cur.length) out.push(cur);
  // a last caption of one short word looks like a mistake: give it back to the one before
  if (out.length > 1 && w(out.at(-1)) < 4 && w(out.at(-2)) + w(out.at(-1)) <= max + 4) { const l = out.pop(); out.at(-1).push(...l); }
  return out.map(c => { while (c.at(-1) === ' ') c.pop(); return c; }).filter(c => c.length);
}

/** Typing mistakes that look right on screen but break fonts, search, captions or the voice. */
export function typos(text) {
  const bad = [];
  const hit = (re, msg) => { const m = text.match(re); if (m) bad.push(`${msg}: “${text.slice(Math.max(0, m.index - 6), m.index + 8)}”`); };
  hit(/เเ/, 'two เ typed instead of แ');
  hit(/ํ[่-๋]?า/, 'ำ typed as two characters');
  hit(/[่-๋][ัิ-ูํ]/, 'tone mark typed before the vowel');
  hit(/([ัิ-ฺ็-๎])\1/, 'the same mark typed twice');
  hit(/[่-๋]{2}/, 'two tone marks on one letter');
  hit(/(^|[\s(])”|“(?=[\s).,]|$)/, 'quotation marks are the wrong way round (use “…”)');
  hit(/นะค่ะ/, 'นะค่ะ should be นะคะ');
  hit(/[​‎‏﻿]/, 'invisible character');
  return bad;
}

/** What a Thai voice will probably misread: digits, Latin letters, symbols. */
export function unspeakable(say) {
  return [...new Set((say.match(/[A-Za-z][A-Za-z0-9₀-₉⁰-⁹.-]*|\d[\d,.]*|[%°₀-₉⁰-⁹→+=<>×/&@#]/g) || []))];
}

/** Repeat words marked with ๆ, for voices that do not know the sign. */
export function expandRepeat(say) {
  return words(say).map(w => w.includes('ๆ') ? w.replace(/ๆ/g, '') + w.replace(/ๆ/g, '') : w).join('');
}
