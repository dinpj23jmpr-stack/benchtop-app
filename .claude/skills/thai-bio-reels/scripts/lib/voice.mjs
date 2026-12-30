// Turns the checked script into one clean audio file per line, then measures them.
// Line starts and ends are exact (measured). Word times inside a line are exact only when the
// voice service returns them; otherwise the line's real length is shared out by word weight.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { SKILL, captions, weight, expandRepeat, width } from './thai.mjs';
import { hash, PACE } from './check.mjs';

const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a]);
export const seconds = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim();
// Trim the silence at both ends so a line starts on its first sound. 48 kHz mono.
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse';
const clean = (src, out, trim = true) => ff('-i', src, '-af', (trim ? TRIM + ',' : '') + 'aresample=48000', '-ac', '1', out);
const AUDIO = ['wav', 'mp3', 'm4a', 'aac', 'ogg', 'flac'];
const find = (dir, name) => AUDIO.map(e => path.join(dir, `${name}.${e}`)).find(f => fs.existsSync(f));

/* ---------- engines: each returns { file, chars? } for one line ---------- */

async function google(text, out, cfg) {
  const v = cfg.voice.google || {};
  const head = { 'content-type': 'application/json' };
  if (process.env.GOOGLE_TTS_KEY) head['x-goog-api-key'] = process.env.GOOGLE_TTS_KEY;
  const base = 'https://texttospeech.googleapis.com/v1';
  if (!v.name) {                                       // ask which Thai voices this key can use, best tier first
    const r = await fetch(`${base}/voices?languageCode=th-TH`, { headers: head });
    if (!r.ok) throw new Error(`Google voices list: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    const all = ((await r.json()).voices || []).map(x => x.name);
    v.name = ['Chirp3-HD', 'Neural2', 'Standard'].map(t => all.find(n => n.includes(t))).find(Boolean) || all[0];
    if (!v.name) throw new Error('Google returned no Thai voice for this key');
    console.log(`Google voice: ${v.name} (choices: ${all.join(', ')})`);
    cfg.voice.google = v;
  }
  const r = await fetch(`${base}/text:synthesize`, { method: 'POST', headers: head, body: JSON.stringify({
    input: { text }, voice: { languageCode: 'th-TH', name: v.name }, audioConfig: { audioEncoding: 'LINEAR16', speakingRate: v.rate || 1.05 } }) });
  if (!r.ok) throw new Error(`Google voice: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  const raw = out + '.raw.wav'; fs.writeFileSync(raw, Buffer.from((await r.json()).audioContent, 'base64'));
  clean(raw, out); fs.rmSync(raw); return { file: out };
}

async function elevenlabs(text, out, cfg) {
  const v = cfg.voice.elevenlabs || {};
  if (!v.voice_id) throw new Error('config.json: voice.elevenlabs.voice_id is empty');
  const head = { 'content-type': 'application/json' };
  if (process.env.ELEVENLABS_API_KEY) head['xi-api-key'] = process.env.ELEVENLABS_API_KEY;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.voice_id}/with-timestamps`, { method: 'POST', headers: head,
    body: JSON.stringify({ text, model_id: v.model || 'eleven_v3', language_code: 'th' }) });
  if (!r.ok) throw new Error(`ElevenLabs: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json(), raw = out + '.raw.mp3';
  fs.writeFileSync(raw, Buffer.from(j.audio_base64, 'base64'));
  clean(raw, out, false); fs.rmSync(raw);               // not trimmed: the times returned are for this exact audio
  const a = j.alignment || j.normalized_alignment;
  return { file: out, chars: a && { c: a.characters, t0: a.character_start_times_seconds, t1: a.character_end_times_seconds } };
}

/* Meta MMS Thai, run on this machine. Free and private, but robotic, and its licence is
   CC BY-NC 4.0: fine for checking timing and drawings, not for a page that earns money. */
const CACHE = path.join(os.homedir(), '.cache', 'thai-bio-reels');
function offlineReady() {
  const model = path.join(CACHE, 'vits-mms-tha', 'model.onnx'), py = path.join(CACHE, 'venv', 'bin', 'python');
  fs.mkdirSync(CACHE, { recursive: true });
  if (!fs.existsSync(model)) {
    console.log('Fetching the offline Thai draft voice (about 108 MB, once)…');
    const t = path.join(CACHE, 'mms.tar.bz2');
    execFileSync('curl', ['-fsSL', '-o', t, 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-mms-tha.tar.bz2']);
    execFileSync('tar', ['-xjf', t, '-C', CACHE]); fs.rmSync(t);
  }
  if (!fs.existsSync(py)) execFileSync('python3', ['-m', 'venv', path.join(CACHE, 'venv')]);
  if (spawnSync(py, ['-c', 'import sherpa_onnx']).status) execFileSync(py, ['-m', 'pip', '-q', 'install', 'sherpa-onnx', 'numpy']);
  return { py, dir: path.dirname(model) };
}
function offline(jobs, cfg) {
  const { py, dir } = offlineReady();
  const r = spawnSync(py, ['-I', path.join(SKILL, 'scripts/offline_tts.py'), dir, String(cfg.voice.offline?.rate || 1.0)],
    { input: JSON.stringify(jobs.map(j => ({ text: expandRepeat(j.text), out: j.out + '.raw.wav' }))), encoding: 'utf8' });
  if (r.status) throw new Error('offline voice: ' + r.stderr.slice(-400));
  for (const j of jobs) { clean(j.out + '.raw.wav', j.out); fs.rmSync(j.out + '.raw.wav'); }
}

/* Your own recording, or an export from any voice tool. One file per line (l1.mp3, l2.mp3 …),
   or one file called full.* that is cut at its longest pauses. */
function fromFiles(script, dir, vdir) {
  const src = path.join(dir, 'voice-in'); fs.mkdirSync(src, { recursive: true });
  const L = script.lines;
  if (L.every(l => find(src, l.id))) { for (const l of L) clean(find(src, l.id), path.join(vdir, l.id + '.wav')); return; }
  const full = find(src, 'full');
  if (!full) {
    fs.writeFileSync(path.join(src, 'say.txt'), L.map(l => l.say).join('\n\n') + '\n');
    const missing = L.filter(l => !find(src, l.id)).map(l => l.id).join(', ');
    throw new Error(`No recording yet. The text to read is in ${path.join(src, 'say.txt')}.\nPut the audio in ${src} as full.mp3 (leave about a second of silence between paragraphs) or one file per line (missing: ${missing}).`);
  }
  const log = spawnSync('ffmpeg', ['-hide_banner', '-i', full, '-af', 'silencedetect=noise=-38dB:d=0.18', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const st = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map(m => +m[1]), en = [...log.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
  const total = seconds(full);
  const gaps = st.map((a, i) => ({ a: Math.max(0, a), b: en[i] ?? total })).filter(g => g.a > 0.05 && g.b < total - 0.05);
  if (gaps.length < L.length - 1) throw new Error(`Found ${gaps.length + 1} spoken parts in ${path.basename(full)} but the script has ${L.length} lines. Leave a longer pause between lines, or export one file per line.`);
  const cuts = gaps.sort((x, y) => (y.b - y.a) - (x.b - x.a)).slice(0, L.length - 1).map(g => (g.a + g.b) / 2).sort((x, y) => x - y);
  const edge = [0, ...cuts, total];
  L.forEach((l, i) => {
    const part = path.join(vdir, l.id + '.part.wav');
    ff('-ss', String(edge[i]), '-to', String(edge[i + 1]), '-i', full, part);
    clean(part, path.join(vdir, l.id + '.wav')); fs.rmSync(part);
  });
  // a cut in the wrong place shows up as one line far faster and its neighbour far slower than the rest
  const rate = L.map(l => width(l.say) / seconds(path.join(vdir, l.id + '.wav')));
  const mid = [...rate].sort((a, b) => a - b)[rate.length >> 1];
  L.forEach((l, i) => { if (rate[i] > mid * 1.7 || rate[i] < mid / 1.7) console.log(`! ${l.id}: speaking speed is far from the other lines. Listen to ${l.id}.wav: the cut may be in the wrong place.`); });
}

/* ---------- build ---------- */

export async function voice(dir, script, cfg, engine) {
  const vdir = path.join(dir, 'build', 'voice'); fs.mkdirSync(vdir, { recursive: true });
  const metaF = path.join(vdir, 'meta.json');
  const meta = fs.existsSync(metaF) ? JSON.parse(fs.readFileSync(metaF, 'utf8')) : {};
  const wav = l => path.join(vdir, l.id + '.wav');
  if (engine === 'files') { fromFiles(script, dir, vdir); for (const l of script.lines) meta[l.id] = { key: 'files' }; }
  else if (engine === 'none') for (const l of script.lines) {
    ff('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', String(Math.max(0.9, width(l.say) / PACE)), wav(l)); meta[l.id] = { key: 'none' };
  } else {
    const opt = engine === 'google' ? { ...cfg.voice.google, name: cfg.voice.google?.name } : cfg.voice[engine];
    const todo = script.lines.map(l => ({ l, text: l.say, out: wav(l), key: hash([engine, opt, l.say]) }))
      .filter(j => !(meta[j.l.id]?.key === j.key && fs.existsSync(j.out)));      // unchanged lines are kept, so a remake only pays for its new hook
    if (engine === 'offline') { if (todo.length) offline(todo, cfg); for (const j of todo) meta[j.l.id] = { key: j.key }; }
    else for (const j of todo) {
      const fn = { google, elevenlabs }[engine];
      if (!fn) throw new Error(`unknown voice engine "${engine}"`);
      const r = await fn(j.text, j.out, cfg); meta[j.l.id] = { key: j.key, chars: r.chars };
    }
    console.log(`${todo.length} line(s) voiced, ${script.lines.length - todo.length} reused`);
  }
  meta.engine = engine;
  fs.writeFileSync(metaF, JSON.stringify(meta));
  return build(dir, script, cfg, meta);
}

function build(dir, script, cfg, meta) {
  const vdir = path.join(dir, 'build', 'voice');
  const lead = 0.12, lines = [], parts = []; let t = lead;
  for (const l of script.lines) {
    const file = path.join(vdir, l.id + '.wav'), d = seconds(file), caps = captions(l.show);
    const flat = caps.flat(), W = flat.map(weight), sum = W.reduce((a, b) => a + b, 0);
    let at; const ch = meta[l.id]?.chars;
    if (ch?.c?.length) {                                 // real times: walk the spoken characters in step with the shown words
      const cw = ch.c.map(c => weight(c)), cs = cw.reduce((a, b) => a + b, 0), acc = [0]; cw.forEach(x => acc.push(acc.at(-1) + x / cs));
      at = f => { let i = 0; while (i < cw.length - 1 && acc[i + 1] < f) i++; const k = (f - acc[i]) / (acc[i + 1] - acc[i] || 1); return ch.t0[i] + (ch.t1[i] - ch.t0[i]) * Math.min(1, Math.max(0, k)); };
    } else at = f => f * d;
    let run = 0; const timed = caps.map(c => c.map(w => { const a = at(run / sum); run += weight(w); return { w, t0: +(t + a).toFixed(3), t1: +(t + at(run / sum)).toFixed(3) }; }));
    lines.push({ id: l.id, scene: l.scene, cite: l.cite ?? null, t0: +t.toFixed(3), t1: +(t + d).toFixed(3), caps: timed });
    parts.push({ file, d, gap: l.pause ?? 0.15 });
    t += d + (l.pause ?? 0.15);
  }
  const tail = cfg.tail ?? 0.5, duration = +(t + tail).toFixed(3);
  const scenes = [];
  for (const l of lines) { if (scenes.at(-1)?.id === l.scene) continue; if (scenes.length) scenes.at(-1).t1 = l.t0 - 0.06; scenes.push({ id: l.scene, t0: scenes.length ? l.t0 - 0.06 : 0, t1: duration }); }
  const tl = { engine: meta.engine, duration, fps: cfg.fps, lines, scenes };
  fs.writeFileSync(path.join(dir, 'build', 'timeline.json'), JSON.stringify(tl, null, 1));
  // join the lines, then bring the whole track to -14 LUFS, the usual level for phone feeds
  const args = parts.flatMap(p => ['-i', p.file]);
  const graph = parts.map((p, i) => `[${i}]apad=pad_dur=${p.gap}[a${i}]`).join(';') + ';' + parts.map((_, i) => `[a${i}]`).join('') + `concat=n=${parts.length}:v=0:a=1,adelay=${lead * 1000},apad=pad_dur=${tail}` +
    (meta.engine === 'none' ? '' : ',loudnorm=I=-14:TP=-1.5:LRA=9') + ',aresample=48000[o]';
  ff(...args, '-filter_complex', graph, '-map', '[o]', path.join(dir, 'build', 'voice.wav'));
  return tl;
}
