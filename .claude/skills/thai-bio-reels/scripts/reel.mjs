#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { check, mustPass, PACE } from './lib/check.mjs';
import { captions, keep, width } from './lib/thai.mjs';

const HELP = `reel.mjs <command>
  init <folder>                      start a workspace (settings, hook bank, content map, lessons, log)
  import-posts <folder> <rows.json>  add your own reel numbers to the log
  verdict <folder>                   hit, flop or normal, against your own median
  outliers <folder> <rows.csv|json>  niche reels that beat their own account's normal
  new <folder> <slug>                start a reel
  remix <reel> <A|B|C>               copy a reel to test another hook (unchanged lines keep their voice)
  captions <reel>                    show how the lines break into captions
  check <reel>                       the fact and language gate; voice and render refuse without it
  voice <reel> [--engine files|google|elevenlabs|offline|none]
  lint <reel>                        text cut off, covered or overlapping; bad cues
  sheet <reel> [l3,l4]               contact sheet to look at (whole reel, or large for some lines)
  render <reel>                      build/reel.mp4
  cover <reel> [--at seconds] [--title "บรรทัดหนึ่ง|บรรทัดสอง"] [--top 300]
  parts <out.png> [style]            picture of every part in the drawing kit`;

const DEFAULTS = {
  handle: '', particle: 'ครับ', audience: 'คนไทยทั่วไปที่สนใจวิทยาศาสตร์', style: 'paper', seconds: 35, fps: 30, draw_fps: 30, tail: 0.5, show_cites: true, ai_label: true,
  outlier: 10, min_views: 10000, hit: 2, flop: 0.5, wait_days: 3, post_time: '19:00', timezone: 'Asia/Bangkok', niche_accounts: [],
  voice: { engine: 'files', google: { name: '', rate: 1.05 }, elevenlabs: { voice_id: '', model: 'eleven_v3' }, offline: { rate: 1.0 } },
  colors: { ink: '#1b2536', paper: '#f5ecd9', coral: '#e4572e', leaf: '#2f7f5f', sun: '#f2b035', sky: '#3c87a5', blush: '#f0a58e', plum: '#7a3e63', night: '#16233a', accent: '#d9481f', titleBg: '#fffefb', titleText: '#1b2536' }
};
const [cmd, ...rest] = process.argv.slice(2), flags = {}, args = [];
for (let i = 0; i < rest.length; i++) rest[i].startsWith('--') ? flags[rest[i].slice(2)] = rest[++i] : args.push(rest[i]);
const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), save = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + '\n');
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k] || {}, b[k]) : b[k]; return o; };
const conf = dir => { for (let d = path.resolve(dir); ; d = path.dirname(d)) { const f = path.join(d, 'config.json'); if (fs.existsSync(f)) return merge(DEFAULTS, json(f)); if (d === path.dirname(d)) return DEFAULTS; } };
const need = (v, what) => { if (!v) { console.error(`Missing ${what}\n\n${HELP}`); process.exit(2); } return v; };
const today = tz => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());

const run = {
  init() {
    const d = need(args[0], 'folder'); fs.mkdirSync(d, { recursive: true });
    const put = (f, v) => { const p = path.join(d, f); if (!fs.existsSync(p)) typeof v === 'string' ? fs.writeFileSync(p, v) : save(p, v); };
    put('config.json', DEFAULTS); put('hook-bank.json', []); put('content-map.json', []); put('posts-log.json', []);
    put('lessons.md', '# Lessons\n\nOne line per flop or hit. The strategy and script steps read this first.\n\n');
    console.log(`Workspace ready in ${d}. Set handle, particle and voice in config.json.`);
  },
  async 'import-posts'() {
    const d = need(args[0], 'folder'), { readRows, mergePosts } = await import('./lib/stats.mjs'), f = path.join(d, 'posts-log.json');
    const r = mergePosts(fs.existsSync(f) ? json(f) : [], readRows(need(args[1], 'rows file'))); save(f, r.log); console.log(`${r.added} new, ${r.log.length} reels in the log`);
  },
  async verdict() {
    const d = need(args[0], 'folder'), { verdicts } = await import('./lib/stats.mjs'); const v = verdicts(json(path.join(d, 'posts-log.json')), conf(d));
    for (const p of v) console.log(`${p.call.padEnd(9)} ${p.x == null ? '' : (p.x + 'x').padStart(6)}  ${String(p.views).padStart(7)} views  skip ${p.skip == null ? '-' : Math.round(p.skip * 100) + '%'}  ${p.posted.slice(0, 10)}  ${p.caption}${p.note ? '\n            ↳ ' + p.note : ''}`);
    save(path.join(d, 'verdicts.json'), v);
  },
  async outliers() {
    const d = need(args[0], 'folder'), { readRows, outliers } = await import('./lib/stats.mjs'), c = conf(d), r = outliers(readRows(need(args[1], 'rows file')), c);
    const show = a => a.forEach(o => console.log(`  ${(o.x + 'x').padStart(7)}  ${o.views} views (normal ${Math.round(o.normal)})  ${o.account}  ${o.title || ''}  ${o.url || ''}`));
    console.log(`${r.accounts} accounts. ${r.found.length} outliers at ${c.outlier}x or more:`); show(r.found);
    if (r.near.length) { console.log(`Close (${c.outlier / 2}x to ${c.outlier}x):`); show(r.near); } if (r.thin.length) console.log(`Too few reels to know their normal (need 8): ${r.thin.join(', ')}`);
    save(path.join(d, 'outliers.json'), r);
  },
  new() {
    const w = need(args[0], 'folder'), c = conf(w), id = `${today(c.timezone)}-${need(args[1], 'slug')}`, d = path.join(w, id); if (fs.existsSync(d)) throw new Error(d + ' already exists'); fs.mkdirSync(d, { recursive: true });
    save(path.join(d, 'script.json'), { id, topic: '', style: c.style, seconds: c.seconds, title: '', hook: { type: '', from: '' }, lines: [{ id: 'l1', kind: 'hook', scene: 's1', show: '', say: '', claims: [] }], claims: [{ id: 'c1', text: '', cite: '', doi: '', evidence: '', status: '' }], caption: '' });
    fs.writeFileSync(path.join(d, 'scenes.js'), 'export default K => ({\n  s1: { bg: "sky", art: "", move: [] },\n});\n'); console.log(d);
  },
  remix() {
    const d = need(args[0], 'reel').replace(/\/$/, ''), v = need(args[1], 'A, B or C'), out = `${d}-${v}`; if (fs.existsSync(out)) throw new Error(out + ' already exists');
    fs.cpSync(d, out, { recursive: true, filter: f => !/\.(mp4|jpg)$|\/sheet/.test(f) }); fs.rmSync(path.join(out, 'check.json'), { force: true });
    const s = json(path.join(out, 'script.json')); s.id += '-' + v; s.remix_of = path.basename(d); save(path.join(out, 'script.json'), s); console.log(`${out}: now change the hook line, its scene and the title, then check, voice, render.`);
  },
  captions() { const s = json(path.join(need(args[0], 'reel'), 'script.json')); keep(s.keep); for (const l of s.lines) console.log(`${l.id}  ${captions(l.show).map(c => c.join('')).join('  |  ')}   (${(width(l.say) / PACE).toFixed(1)} s)`); },
  check() {
    const d = need(args[0], 'reel'), r = check(d, conf(d)); r.stop.forEach(x => console.log('STOP  ' + x)); r.look.forEach(x => console.log('LOOK  ' + x));
    console.log(r.ok ? `PASS  about ${r.seconds} s of speech` : `FAIL  ${r.stop.length} to fix`); if (!r.ok) process.exitCode = 1;
  },
  async voice() { const d = need(args[0], 'reel'), c = conf(d), s = mustPass(d), { voice } = await import('./lib/voice.mjs'), t = await voice(d, s, c, flags.engine || c.voice.engine); console.log(`${t.duration.toFixed(1)} s, ${t.lines.length} lines, voice: ${t.engine}`); },
  async lint() { const d = need(args[0], 'reel'), r = await import('./lib/render.mjs'), o = await r.lint(d, conf(d)); o.forEach(x => console.log('FIX   ' + x)); console.log(o.length ? `${o.length} to fix` : 'Layout is clean'); if (o.length) process.exitCode = 1; },
  async sheet() { const d = need(args[0], 'reel'), r = await import('./lib/render.mjs'); console.log((await r.sheet(d, conf(d), args[1]?.split(','))).join('\n')); },
  async render() { const d = need(args[0], 'reel'); mustPass(d); const r = await import('./lib/render.mjs'), out = path.join(d, 'build/reel.mp4'), t0 = Date.now(), x = await r.render(d, conf(d), out); console.log(`${out}: ${x.seconds.toFixed(1)} s, ${x.frames} drawn frames, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, took ${((Date.now() - t0) / 1000).toFixed(0)} s`); },
  async cover() { const d = need(args[0], 'reel'), r = await import('./lib/render.mjs'), s = json(path.join(d, 'script.json')), out = path.join(d, 'build/cover.jpg'); await r.cover(d, conf(d), +(flags.at ?? s.cover?.at ?? 1.5), flags.title ?? s.cover?.title, out, +(flags.top ?? s.cover?.top ?? 300)); console.log(out); },
  async parts() { const { parts } = await import('./lib/parts.mjs'); await parts(need(args[0], 'output png'), args[1] || 'paper', DEFAULTS); console.log(args[0]); },
};
if (!run[cmd]) { console.log(HELP); process.exit(cmd ? 2 : 0); }
try { await run[cmd](); } catch (e) { console.error('Error: ' + (process.env.DEBUG ? e.stack : e.message)); process.exit(1); }
