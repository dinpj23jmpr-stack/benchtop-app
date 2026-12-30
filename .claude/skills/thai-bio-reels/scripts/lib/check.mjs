// The "Passes?" gate. Nothing is voiced or drawn until this is clean, because a wrong
// fact is cheap to fix in text and expensive to fix once it is on camera, or posted.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { typos, unspeakable, width, captions, keep } from './thai.mjs';

export const hash = s => crypto.createHash('sha256').update(typeof s === 'string' ? s : JSON.stringify(s)).digest('hex').slice(0, 16);
export const factKey = script => hash([script.lines.map(l => [l.show, l.say, l.kind, l.claims]), script.claims]);

const FREE = new Set(['hook', 'question', 'cta', 'joke', 'bridge']);
const ABSOLUTE = /100\s?%|ทุกคน|ไม่มีทาง|เสมอ|หายขาด|ดีที่สุด|ร้ายแรงที่สุด|เท่านั้น|แน่นอน|ตลอดไป/;
const MEDICAL = /รักษา|ป้องกันโรค|ลดความเสี่ยง|อาการ|ยา(?!ว|ก|ม|ย)|วัคซีน|โรค|ผู้ป่วย|แพทย์|มะเร็ง|แพ้/;
const PREPRINT = /biorxiv|medrxiv|10\.1101\//i;

/** Width units spoken per second, for estimates before voicing. The draft voice measured 9.7 at normal
    speed; a lively presenter is faster. The real length replaces this as soon as there is audio. */
export const PACE = 10.5;

export function check(dir, cfg) {
  const s = JSON.parse(fs.readFileSync(path.join(dir, 'script.json'), 'utf8')); keep(s.keep);
  const stop = [], look = [];
  const claims = new Map((s.claims || []).map(c => [c.id, c]));
  const used = new Set();
  let secs = 0;

  if (!s.lines?.length) stop.push('script has no lines');
  if (s.lines?.[0]?.kind !== 'hook') stop.push('the first line must be kind "hook"');
  if (!s.hook?.type) look.push('hook.type is empty, so the learn stage cannot compare hook types');

  for (const l of s.lines || []) {
    const at = `line ${l.id}`;
    if (!l.show || !l.say) { stop.push(`${at}: needs both "show" (screen) and "say" (voice)`); continue; }
    if (!l.scene) stop.push(`${at}: no scene`);
    for (const t of [...typos(l.show), ...typos(l.say)]) stop.push(`${at}: ${t}`);
    const un = unspeakable(l.say);
    if (un.length) stop.push(`${at}: "say" has text a Thai voice will misread, write it as Thai sounds: ${un.join(' ')}`);
    const ids = l.claims || [];
    ids.forEach(i => used.add(i));
    for (const i of ids) if (!claims.has(i)) stop.push(`${at}: claim ${i} is not in claims[]`);
    if (!ids.length && !FREE.has(l.kind)) stop.push(`${at}: states something but cites no claim (or mark its kind: ${[...FREE].join(', ')})`);
    if (!ids.length && /\d/.test(l.show)) stop.push(`${at}: has a number but no claim`);
    if (ABSOLUTE.test(l.show)) look.push(`${at}: absolute wording "${l.show.match(ABSOLUTE)[0]}": does the source really say that?`);
    for (const c of captions(l.show)) if (width(c.join('')) > 22) look.push(`${at}: caption "${c.join('')}" is long, add a |`);
    secs += width(l.say) / PACE + (l.pause ?? 0.15);
  }

  for (const c of s.claims || []) {
    const at = `claim ${c.id}`;
    if (!used.has(c.id)) look.push(`${at}: no line uses it`);
    if (c.status !== 'supported') stop.push(`${at}: status is "${c.status || 'empty'}". Rewrite the line to what the source supports, or cut it`);
    if (!(c.doi || c.pmid || c.url)) stop.push(`${at}: no doi, pmid or url`);
    if (!c.evidence) stop.push(`${at}: no evidence (what the source actually says, in its own terms)`);
    if (!c.cite) stop.push(`${at}: no short citation for the screen, e.g. "Imai 2002, Nature"`);
    if (PREPRINT.test(`${c.doi} ${c.url}`) && !c.preprint_said) stop.push(`${at}: preprint. Say on screen that it is not peer reviewed (then set preprint_said: true), or find a reviewed source`);
    if (/mouse|mice|rat|animal|in vitro|หนู|สัตว์ทดลอง|หลอดทดลอง/i.test(c.species || '') && !/human|คน|มนุษย์/i.test(c.species) && !c.species_said) look.push(`${at}: shown in ${c.species}; the script should not imply it was shown in people`);
  }

  const cap = s.caption || '';
  if (cap) {
    for (const t of typos(cap)) stop.push(`caption: ${t}`);
    const tags = cap.match(/#[^\s#]+/g) || [];
    if (tags.length > 5) stop.push(`caption: ${tags.length} hashtags, Instagram allows 5`);
    if (cap.length > 2200) stop.push(`caption: ${cap.length} characters, the limit is 2200`);
    const all = s.lines.map(l => l.show).join(' ');
    if (MEDICAL.test(all) && !/เพื่อการศึกษา|ปรึกษาแพทย์/.test(cap)) look.push('caption: health topic without the "ข้อมูลทั่วไปเพื่อการศึกษา" line');
  }

  const target = s.seconds || cfg.seconds;
  if (secs > target * 1.15) look.push(`about ${secs.toFixed(0)} s of speech for a ${target} s reel: cut ${(secs - target).toFixed(0)} s`);

  const ok = !stop.length;
  const res = { ok, key: factKey(s), seconds: +secs.toFixed(1), stop, look };
  fs.writeFileSync(path.join(dir, 'check.json'), JSON.stringify(res, null, 1));
  return res;
}

export function mustPass(dir) {
  const s = JSON.parse(fs.readFileSync(path.join(dir, 'script.json'), 'utf8')); keep(s.keep);
  const f = path.join(dir, 'check.json');
  const c = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  if (!c?.ok) throw new Error('The fact check has not passed. Run: reel.mjs check ' + dir);
  if (c.key !== factKey(s)) throw new Error('The script or its claims changed after the fact check. Run: reel.mjs check ' + dir);
  return s;
}
