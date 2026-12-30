// Plays a reel at any exact moment: window.seek(seconds) draws that moment and nothing else,
// so every frame is reproducible and can be rendered in any order.
import { makeKit } from '/engine/kit.js';

const j = async u => (await fetch(u)).json();
const $ = s => document.querySelector(s);
const EASE = { linear: p => p, out: p => 1 - (1 - p) ** 3, in: p => p ** 3, inout: p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2,
  back: p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2 };
const DO = { pop: { from: { s: 0, o: 0 }, ease: 'back', for: .45 }, fade: { from: { o: 0 }, for: .35 }, rise: { from: { y: 140, o: 0 }, for: .5 }, drop: { from: { y: -260, o: 0 }, for: .5 },
  left: { from: { x: -900 }, for: .6 }, right: { from: { x: 900 }, for: .6 }, out: { to: { o: 0 }, for: .3 }, shrink: { to: { s: 0, o: 0 }, for: .35, ease: 'in' }, draw: { draw: true, for: .8, ease: 'inout' } };
const REST = { x: 0, y: 0, s: 1, r: 0, o: 1 };
const problems = [];

(async () => {
  const [script, tl, cfg] = await Promise.all([j('/reel/script.json'), j('/reel/build/timeline.json'), j('/config.json')]);
  const C = cfg.colors, style = script.style || cfg.style;
  document.body.className = style;
  await Promise.all(['400', '600', '800'].flatMap(w => [`${w} 40px Kanit`, `${w} 40px Mali`].map(f => document.fonts.load(f, 'กขคน้ำabc'))));
  await document.fonts.ready;
  const K = makeKit(style, C);
  const defs = (await import('/reel/scenes.js')).default(K, script);

  // paper grain, made once
  const cv = document.createElement('canvas'); cv.width = cv.height = 360; const x = cv.getContext('2d'), im = x.createImageData(360, 360);
  let s = 11; for (let i = 0; i < im.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = 214 + (s % 42); im.data[i] = v; im.data[i + 1] = v - 2; im.data[i + 2] = v - 6; im.data[i + 3] = 255; }
  x.putImageData(im, 0, 0); $('#grain').style.background = `url(${cv.toDataURL()})`;

  $('#title').innerHTML = (script.title || '').split('|').filter(t => t.trim()).map(t => `<span style="background:${C.titleBg};color:${C.titleText}">${t.trim()}</span>`).join('<br>');

  const allWords = tl.lines.flatMap(l => l.caps.flat().map(w => ({ ...w, scene: l.scene })));
  const scenes = tl.scenes.map((sc, idx) => {
    const d = defs[sc.id]; if (!d) throw new Error(`scenes.js has no scene "${sc.id}"`);
    const el = document.createElement('div'); el.className = 'scene' + (idx && (d.enter || 'slide') === 'slide' ? ' edge' : '');
    el.innerHTML = `<svg viewBox="0 0 1080 1920"><defs><filter id="boil${idx}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="1"/><feDisplacementMap in="SourceGraphic" scale="${style === 'stick' ? 9 : 0}"/></filter></defs>${d.bg ? K.bg(C[d.bg] || d.bg) : ''}<g class="cam" ${style === 'stick' ? `filter="url(#boil${idx})"` : ''}>${d.art}</g></svg>`;
    $('#scenes').append(el);
    // a time can be a number (seconds into the scene) or a word: 'เซลล์แตก' = the moment that word is spoken
    const when = v => { if (typeof v === 'number') return sc.t0 + v; if (v == null) return sc.t0;
      const m = String(v).match(/^(.*?)(?:#(\d+))?([+-][\d.]+)?$/); let hits = allWords.filter(w => w.scene === sc.id && w.t0 >= sc.t0 - .01 && w.t0 < sc.t1);
      const line = tl.lines.filter(l => l.scene === sc.id && l.t0 >= sc.t0 - .01 && l.t0 < sc.t1); let t = null, k = +(m[2] || 1);
      for (const l of line) { const ws = l.caps.flat(), str = ws.map(w => w.w).join(''); let from = 0, i; while (t === null && (i = str.indexOf(m[1], from)) >= 0) { if (--k === 0) { let n = 0; for (const w of ws) { if (n + w.w.length > i) { t = w.t0; break; } n += w.w.length; } } from = i + 1; } if (t !== null) break; }
      if (t === null) { problems.push(`scene ${sc.id}: the word "${m[1]}" is not spoken in this scene`); return sc.t0; } return t + (+m[3] || 0); };
    const by = new Map();
    for (const mv of d.move || []) for (const id of [].concat(mv.el)) {
      const n = el.querySelector('#' + CSS.escape(id)); if (!n) { problems.push(`scene ${sc.id}: nothing has id "${id}"`); continue; }
      const c = { ...(DO[mv.do] || {}), ...mv }; c.t = when(mv.at); c.n = n; if (!by.has(id)) by.set(id, []); by.get(id).push(c);
      if (c.draw) for (const p of (n.matches('path') ? [n] : n.querySelectorAll('path'))) { const L = p.getTotalLength(); p.dataset.len = L; }
    }
    for (const a of by.values()) a.sort((p, q) => p.t - q.t);
    return { ...sc, d, el, cam: el.querySelector('.cam'), turb: el.querySelector('feTurbulence'), by, idx };
  });

  const cite = Object.fromEntries((script.claims || []).map(c => [c.id, c.cite]));
  const lineOf = Object.fromEntries(script.lines.map(l => [l.id, l]));
  let last = '';
  window.seek = t => {
    for (const sc of scenes) {
      const nx = scenes[sc.idx + 1], ent = sc.d.enter || (sc.idx ? 'slide' : 'cut'), T = ent === 'cut' ? 0 : .38;
      const on = t >= sc.t0 && (!nx || t < nx.t0 + .4);
      sc.el.style.visibility = on ? 'visible' : 'hidden'; if (!on) continue;
      const p = T ? EASE.out(Math.min(1, (t - sc.t0) / T)) : 1;
      sc.el.style.transform = ent === 'slide' && p < 1 ? `translateX(${((1 - p) * 1100).toFixed(1)}px)` : ''; sc.el.style.opacity = ent === 'fade' ? p : 1;
      const cam = { from: 1, to: 1.05, ...(sc.d.camera || {}) }, q = Math.min(1, Math.max(0, (t - sc.t0) / (sc.t1 - sc.t0)));
      sc.cam.style.transform = `scale(${(cam.from + (cam.to - cam.from) * q).toFixed(4)})`; if (cam.on) sc.cam.style.transformOrigin = `${cam.on[0]}px ${cam.on[1]}px`;
      if (document.body.className === 'stick') sc.turb.setAttribute('seed', 1 + Math.floor(t * 6) % 4);          // the "boiling line" of hand-drawn animation
      for (const cues of sc.by.values()) {
        const v = { ...REST }, seen = new Set(), loop = { x: 0, y: 0, r: 0, s: 0 }; let n = cues[0].n;
        for (const c of cues) {
          if (c.loop) { if (t >= c.t && (!c.until || t < c.t + c.until)) { const w = Math.sin((t - c.t) / c.loop * 2 * Math.PI + (c.phase || 0)); for (const k in c.by) loop[k] += c.by[k] * w; } continue; }
          const p = EASE[c.ease || 'out'](Math.min(1, Math.max(0, (t - c.t) / (c.for ?? .5))));
          if (c.draw) { for (const e of (n.matches('path') ? [n] : n.querySelectorAll('path'))) { e.style.strokeDasharray = e.dataset.len; e.style.strokeDashoffset = e.dataset.len * (1 - p); } if (t < c.t) v.o = 0; else v.o = 1; continue; }
          for (const k of new Set([...Object.keys(c.from || {}), ...Object.keys(c.to || {})])) {
            const a = c.from?.[k] ?? v[k], b = c.to?.[k] ?? REST[k];
            if (t < c.t) { if (!seen.has(k) && c.from && k in c.from) v[k] = a; } else v[k] = a + (b - a) * p; seen.add(k); }
        }
        n.style.transform = `translate(${(v.x + loop.x).toFixed(2)}px,${(v.y + loop.y).toFixed(2)}px) rotate(${(v.r + loop.r).toFixed(2)}deg) scale(${Math.max(0, v.s + loop.s).toFixed(4)})`;
        n.style.opacity = Math.min(1, Math.max(0, v.o)).toFixed(3);
      }
    }
    // captions: spoken words dark, the current one coloured, the rest grey
    const ln = tl.lines.findLast(l => t >= l.t0 - .05), cap = ln && (ln.caps.findLast(c => t >= c[0].t0 - .05) || ln.caps[0]);
    let html = ''; if (cap) html = '<div>' + cap.map(w => `<span style="color:${t >= w.t1 ? '#16181f' : t >= w.t0 - .02 ? C.accent : '#b3b3b3'}">${w.w}</span>`).join('') + '</div>';
    const c = ln && (lineOf[ln.id].claims || []).map(i => cite[i]).filter(Boolean); const ch = c?.length && cfg.show_cites !== false ? `<span>อ้างอิง: ${[...new Set(c)].join(' · ')}</span>` : '';
    if (html + ch !== last) { $('#cap').innerHTML = html; $('#cite').innerHTML = ch; last = html + ch;
      const d = $('#cap div'); if (d && d.offsetWidth > 960) d.style.fontSize = Math.max(50, Math.floor(parseFloat(getComputedStyle(d).fontSize) * 960 / d.offsetWidth)) + 'px'; }
  };

  // things a person would only notice after posting: text cut off, or hidden behind the caption or the title
  window.lint = t => {
    window.seek(t); const out = [], box = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 8 && b.left < a.right - 8 && a.top < b.bottom - 8 && b.top < a.bottom - 8;
    const cap = $('#cap div') && box($('#cap div')), ti = [...document.querySelectorAll('#title span')].map(box), sc = scenes.findLast(s => t >= s.t0);
    if (cap && (cap.left < 40 || cap.right > 1040)) out.push('the caption is wider than the screen');
    for (const r of ti) if (r.left < 40 || r.right > 1040) out.push('the title is wider than the screen');
    if ($('#cite span') && (box($('#cite span')).left < 30)) out.push('the citation is wider than the screen');
    const vis = e => { for (let n = e; n && n !== sc.el; n = n.parentElement) if (+getComputedStyle(n).opacity < .6) return false; return true; };
    const texts = [...sc.el.querySelectorAll('text')].filter(vis).map(e => ({ e, r: box(e) })).filter(o => o.r.width > 20);
    for (const { e, r } of texts) { const w = e.textContent; if (r.left < 24 || r.right > 1056) out.push(`"${w}" runs off the side`); if (cap && hit(r, cap)) out.push(`"${w}" is behind the caption`); if (ti.some(b => hit(r, b))) out.push(`"${w}" is behind the title`); }
    texts.forEach((a, i) => texts.slice(i + 1).forEach(b => { if (hit(a.r, b.r)) out.push(`"${a.e.textContent}" and "${b.e.textContent}" overlap`); }));
    return out;
  };
  window.problems = problems; window.seek(0); window.ready = true;
})().catch(e => { window.failed = String(e.stack || e); });
