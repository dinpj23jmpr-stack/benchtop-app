// Draws every frame in a headless browser and joins them with the voice.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { SKILL } from './thai.mjs';

function chromium() {
  const from = [process.cwd() + '/x.js', import.meta.url, ...(process.env.NODE_PATH || '').split(':').filter(Boolean).map(p => p + '/x.js')];
  for (const f of from) for (const m of ['playwright', 'playwright-core']) try { return createRequire(f)(m).chromium; } catch {}
  throw new Error('Playwright is not installed. Run: npm i playwright && npx playwright install chromium');
}
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

export async function open(dir, cfg, pages = 1) {
  const roots = { '/engine/': path.join(SKILL, 'assets/engine'), '/fonts/': path.join(SKILL, 'assets/fonts'), '/reel/': path.resolve(dir) };
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/config.json') { r.writeHead(200, { 'content-type': TYPE['.json'] }); return r.end(JSON.stringify(cfg)); }
    const k = Object.keys(roots).find(k => u.startsWith(k)), f = k && path.join(roots[k], u.slice(k.length));
    if (!f || !f.startsWith(roots[k]) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await chromium().launch({ args: ['--no-sandbox', '--force-color-profile=srgb', '--font-render-hinting=none'] });
  const mk = async () => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }); const err = [];
    p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && err.push(m.text()));
    await p.goto(`http://127.0.0.1:${srv.address().port}/engine/stage.html`);
    await p.waitForFunction(() => window.ready || window.failed, null, { timeout: 30000 }).catch(() => {});
    const bad = await p.evaluate(() => window.failed || (window.ready ? null : 'the stage did not start')); if (bad) throw new Error(bad + '\n' + err.join('\n'));
    return p;
  };
  return { pages: await Promise.all(Array.from({ length: pages }, mk)), close: async () => { await b.close(); srv.close(); } };
}

const tlOf = dir => JSON.parse(fs.readFileSync(path.join(dir, 'build/timeline.json'), 'utf8'));

/** Problems a script can find: missing ids, words that are never spoken, text cut off or covered. */
export async function lint(dir, cfg) {
  const s = await open(dir, cfg), p = s.pages[0], tl = tlOf(dir), out = new Set(await p.evaluate(() => window.problems));
  for (const l of tl.lines) for (const c of l.caps) { const t = (c[0].t0 + c.at(-1).t1) / 2; for (const m of await p.evaluate(t => window.lint(t), t)) out.add(`${l.id} (${t.toFixed(1)} s): ${m}`); }
  await s.close(); return [...out];
}

/** One picture of the whole reel, for the frame check: two moments per line, with times. */
export async function sheet(dir, cfg, only) {
  const s = await open(dir, cfg), p = s.pages[0], tl = tlOf(dir), tmp = path.join(dir, 'build/sheet'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const at = tl.lines.filter(l => !only || only.includes(l.id)).flatMap(l => [l.t0 + (l.t1 - l.t0) * .35, l.t1 - .08].map(t => ({ t, id: l.id })));
  for (const [i, a] of at.entries()) { await p.evaluate(t => window.seek(t), a.t); await p.evaluate(a => { let d = document.querySelector('#tick'); if (!d) { d = document.createElement('div'); d.id = 'tick'; d.style.cssText = 'position:absolute;left:0;top:0;font:700 60px monospace;background:#ff0;color:#000;padding:6px 20px;z-index:9'; document.querySelector('#stage').append(d); } d.textContent = `${a.id} ${a.t.toFixed(1)}s`; }, a); await p.screenshot({ path: path.join(tmp, String(i).padStart(3, '0') + '.png') }); }
  await s.close();
  const cols = only ? Math.min(4, at.length) : 6, per = cols * (only ? 1 : 2), out = [], w = only ? 480 : 330;
  for (let k = 0; k * per < at.length; k++) { const f = path.join(dir, `build/sheet${k + 1}.png`), n = Math.min(per, at.length - k * per); execFileSync('ffmpeg', ['-v', 'error', '-y', '-start_number', String(k * per), '-i', path.join(tmp, '%03d.png'), '-frames:v', '1', '-vf', `scale=${w}:-1,tile=${cols}x${Math.ceil(n / cols)}:nb_frames=${n}:padding=8`, f]); out.push(f); }
  return out;
}

export async function render(dir, cfg, out) {
  const tl = tlOf(dir), step = cfg.draw_fps, total = Math.round(tl.duration * step), N = Math.max(1, Math.min(6, os.cpus().length));
  const s = await open(dir, cfg, N), ready = new Map(); let next = 0, sent = 0;
  const f = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(step), '-i', '-', '-i', path.join(dir, 'build/voice.wav'),
    '-r', String(cfg.fps), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', String(tl.duration), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => f.on('close', c => c ? no(new Error('ffmpeg stopped')) : ok()));
  const flush = async () => { while (ready.has(sent)) { const b = ready.get(sent); ready.delete(sent); sent++; if (!f.stdin.write(b)) await new Promise(r => f.stdin.once('drain', r)); if (sent % 150 === 0) console.log(`  ${sent}/${total} frames`); } };
  let lock = Promise.resolve();
  await Promise.all(s.pages.map(async p => { while (next < total) { const i = next++; await p.evaluate(t => window.seek(t), i / step); ready.set(i, await p.screenshot({ type: 'jpeg', quality: 96 })); await (lock = lock.then(flush)); } }));
  await lock; f.stdin.end(); await done; await s.close(); return { frames: total, seconds: tl.duration };
}

/** Cover: a moment from the reel with a larger title and no caption. */
export async function cover(dir, cfg, t, title, out, top = 300) {
  const s = await open(dir, cfg), p = s.pages[0];
  await p.evaluate(([t, title, top]) => { window.seek(t); document.querySelector('#cap').remove(); document.querySelector('#cite').remove(); const h = document.querySelector('#title'); h.style.fontSize = '112px'; h.style.top = top + 'px';
    if (title) { const st = h.querySelector('span').getAttribute('style'); h.innerHTML = title.split('|').map(x => `<span style="${st}">${x.trim()}</span>`).join('<br>'); }
    h.style.whiteSpace = 'nowrap'; h.style.left = h.style.right = '0'; const w = Math.max(...[...h.querySelectorAll('span')].map(e => e.getBoundingClientRect().width)); if (w > 960) h.style.fontSize = Math.floor(112 * 960 / w) + 'px'; }, [t, title, top]);
  const wide = await p.evaluate(() => [...document.querySelectorAll('#title span')].some(e => { const r = e.getBoundingClientRect(); return r.left < 50 || r.right > 1030; }));
  await p.screenshot({ path: out, type: 'jpeg', quality: 94 }); await s.close(); if (wide) console.log('! The cover title is too wide. Add a | to break it, or shorten it.');
}
