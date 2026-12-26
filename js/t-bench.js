/* Bench helpers: centrifuge rpm <-> xg, and persistent multi-timers */
(function (g) {
'use strict';
const B = g.Bench, M = B.math, F = B.fmt, esc = B.esc;

/* ───────── centrifuge ───────── */
const USES = [['Pellet mammalian cells', 300], ['Pellet yeast', 1500], ['Pellet E. coli from a culture', 4000], ['Spin down tubes, plates, a quick spin', 1000], ['Clear a lysate or protein extract', 14000], ['Plasmid miniprep columns and PCR clean-up', 13000], ['Pellet DNA or RNA precipitates', 16000]];

B.tool({
  id: 'rcf', group: 'Cells & bench', title: 'Centrifuge: rpm ↔ ×g',
  blurb: 'Convert between rpm and relative centrifugal force for your rotor radius, so a protocol written in ×g works on any centrifuge.',
  kw: 'rcf g-force xg rpm rotor radius spin speed microcentrifuge relative centrifugal force',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('Convert', `<div class="row r3">${B.f('rc-r', 'Rotor radius (cm)', '8', { hint: 'Axis to tube bottom, from the rotor’s manual' })}${B.sel('rc-m', 'Convert', [['rpm', 'rpm → ×g'], ['g', '×g → rpm']], 'rpm')}${B.f('rc-v', 'Value', '13000')}</div>
      <div class="out" id="rc-out" aria-live="polite"></div>`, { sub: 'RCF = 1.118 × 10⁻⁵ × radius (cm) × rpm²' })}
    ${B.card('Common spins at your radius', `<div class="scroll"><table class="stack" id="rc-t"><thead><tr><th>Typical use</th><th class="num">×g</th><th class="num">rpm</th></tr></thead><tbody></tbody></table></div><p class="note mut">Typical values only: always follow your own protocol and your tubes’ rated maximum speed.</p>`)}
    </div>`;
    return () => {
      const r = B.n('rc-r'), v = B.n('rc-v'), toG = B.v('rc-m') === 'rpm';
      B.check(['rc-r', 'rc-v']);
      if (!(r > 0)) { B.html('rc-out', B.note('Enter the rotor radius in cm.', 'mut')); B.$('#rc-t tbody', root).innerHTML = ''; return; }
      if (!(v > 0)) B.html('rc-out', '');
      else if (toG) { const x = M.rcfFromRpm(v, r); B.html('rc-out', B.big('Relative centrifugal force', F(x, 5), '× g', `<span>${F(v, 6)} rpm at ${F(r, 4)} cm</span>`)); }
      else { const x = M.rpmFromRcf(v, r); B.html('rc-out', B.big('Speed', F(Math.round(x), 5), 'rpm', `<span>${F(v, 6)} × g at ${F(r, 4)} cm (≈ ${F(x, 4)} rpm)</span>`)); }
      B.$('#rc-t tbody', root).innerHTML = USES.map(([u, gg]) => `<tr><td data-l="Use">${esc(u)}</td><td class="num" data-l="×g">${F(gg, 5)}</td><td class="num" data-l="rpm">${F(Math.round(M.rpmFromRcf(gg, r) / 10) * 10, 5)}</td></tr>`).join('');
    };
  }
});

/* ───────── timers ───────── */
const PRESETS = [['30 s', 30], ['1 min', 60], ['5 min', 300], ['10 min', 600], ['15 min', 900], ['30 min', 1800], ['1 h', 3600], ['2 h', 7200]];
const list = () => { const l = B.get('tmr', []); return Array.isArray(l) ? l : []; };
/* Inside the Android app, hand each running timer to the system clock as well, so it rings
   with the app closed or the screen off. In a browser there is no bridge and these do nothing. */
const NAT = (() => { try { return g.BenchNative && g.BenchNative.available && g.BenchNative.available() ? g.BenchNative : null; } catch (e) { return null; } })();
const alarmSet = t => { if (NAT && t && !t.paused && !t.done) { try { NAT.schedule(t.id, t.end, t.label); } catch (e) { /* ignore */ } } };
const alarmOff = id => { if (NAT && id) { try { NAT.cancel(id); } catch (e) { /* ignore */ } } };
const save = l => { B.set('tmr', l); B.flush(); };
const clock = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const remaining = t => (t.paused ? t.rem : (t.end - Date.now()) / 1000);
let ac = null;
function unlockAudio() { try { ac = ac || new (g.AudioContext || g.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { /* no audio */ } }
function chime() {
  try { navigator.vibrate && navigator.vibrate([200, 100, 200, 100, 200]); } catch (e) { /* ignore */ }
  if (!ac) return;
  const t0 = ac.currentTime;
  [0, 0.28, 0.56, 1.0, 1.28, 1.56].forEach((d, i) => {
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = 'sine'; o.frequency.value = i < 3 ? 880 : 1175;
    gn.gain.setValueAtTime(0.0001, t0 + d); gn.gain.exponentialRampToValueAtTime(0.35, t0 + d + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.22);
    o.connect(gn).connect(ac.destination); o.start(t0 + d); o.stop(t0 + d + 0.25);
  });
}
function paint() {
  const box = document.getElementById('tmr-list'); if (!box) return;
  const l = list();
  if (!l.length) { box.innerHTML = '<p class="note mut">No timers yet. Choose a time above and press Start.</p>'; return; }
  box.innerHTML = l.map(t => {
    const rem = remaining(t), pct = t.total ? Math.min(100, Math.max(0, (1 - rem / t.total) * 100)) : 100;
    return `<div class="tcard${t.done ? ' done' : ''}" data-id="${t.id}"><div class="tt"><span class="tl">${esc(t.label)}</span><span class="tm">${t.done ? 'finished ' + new Date(t.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : t.paused ? 'paused' : 'ends ' + new Date(t.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
      <div class="clock${t.done ? ' done' : ''}" id="tmr-c${t.id}">${t.done ? 'Done' : clock(rem)}</div>
      <div class="bar-track" aria-hidden="true"><i id="tmr-p${t.id}" style="width:${pct}%"></i></div>
      <div class="bar">${t.done ? `<button type="button" class="btn sm" data-act="dismiss" data-id="${t.id}">Dismiss</button><button type="button" class="btn sm ghost" data-act="again" data-id="${t.id}">Run again</button>` : `<button type="button" class="btn sm" data-act="pause" data-id="${t.id}">${t.paused ? 'Resume' : 'Pause'}</button><button type="button" class="btn sm ghost" data-act="plus" data-id="${t.id}">+1 min</button><button type="button" class="btn sm ghost" data-act="dismiss" data-id="${t.id}">Delete</button>`}</div></div>`;
  }).join('');
}
function tick() {
  const l = list(); let changed = false, soonest = Infinity;
  l.forEach(t => {
    if (t.done) return;
    const rem = remaining(t);
    if (!t.paused && rem <= 0) {
      t.done = true; changed = true; alarmOff(t.id);
      if (Date.now() - t.end < 8000) { chime(); B.notify && B.notify(`${t.label}: time is up`); }
    } else if (!t.paused) soonest = Math.min(soonest, rem);
    const c = document.getElementById('tmr-c' + t.id), p = document.getElementById('tmr-p' + t.id);
    if (c && !t.done) c.textContent = clock(rem);
    if (p && t.total) p.style.width = Math.min(100, Math.max(0, (1 - rem / t.total) * 100)) + '%';
  });
  if (changed) { save(l); paint(); }
  const base = document.title.replace(/^⏱ \S+ · /, '');
  document.title = soonest < Infinity ? `⏱ ${clock(soonest)} · ${base}` : base;
}
setInterval(tick, 250);

B.tool({
  id: 'timers', group: 'Cells & bench', title: 'Bench timers',
  blurb: 'Several countdown timers at once for incubations, washes and spins. They keep running if you switch calculators or reload the page, and chime when time is up.',
  kw: 'timer countdown incubation stopwatch alarm wash blocking antibody minutes chime',
  render(root) {
    root.innerHTML = `<div class="grid">
    ${B.card('New timer', `<div class="chips" role="group" aria-label="Quick times">${PRESETS.map(([n, s]) => `<button type="button" data-act="pre" data-s="${s}">${n}</button>`).join('')}</div>
      <div class="row" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,110px),1fr))">${B.f('tmr-h', 'Hours', '0')}${B.f('tmr-m', 'Minutes', '10')}${B.f('tmr-s', 'Seconds', '0')}${B.f('tmr-l', 'Label', '', { type: 'text', hint: 'e.g. Primary antibody', cls: 'grow' })}</div>
      <div class="bar">${B.btn('Start timer', 'start', { cls: 'red' })}<span class="note mut" id="tmr-n"></span></div>`, { cls: 'wide' })}
    ${B.card('Running timers', `<div id="tmr-list" class="tlist"></div>`, { cls: 'wide', sub: 'A chime plays and a notification is shown when a timer ends, if your browser or the app allows it. Keep this window open for the sound.' })}
    </div>`;
    paint();
    return () => { B.check(['tmr-h', 'tmr-m', 'tmr-s']); };
  },
  onShow() { paint(); },
  act(name, el) {
    const l = list(), id = el.dataset.id, t = id && l.find(x => x.id === id);
    if (name === 'pre') { const s = +el.dataset.s; B.put('tmr-h', Math.floor(s / 3600)); B.put('tmr-m', Math.floor(s % 3600 / 60)); B.put('tmr-s', s % 60); return; }
    if (name === 'start') {
      const h = B.n('tmr-h') || 0, m = B.n('tmr-m') || 0, s = B.n('tmr-s') || 0, total = h * 3600 + m * 60 + s;
      if (!(total > 0) || !isFinite(total)) { B.html('tmr-n', 'Enter a time above zero.'); return; }
      B.html('tmr-n', ''); unlockAudio(); B.askNotify && B.askNotify();
      const t2 = { id: Date.now().toString(36) + Math.floor(Math.random() * 1e3), label: B.v('tmr-l').trim() || 'Timer ' + clock(total), total, end: Date.now() + total * 1000, paused: false, done: false };
      l.push(t2); alarmSet(t2);
      save(l); paint(); return;
    }
    if (!t) return;
    if (name === 'pause') { if (t.paused) { t.paused = false; t.end = Date.now() + t.rem * 1000; alarmSet(t); } else { t.rem = Math.max(0, (t.end - Date.now()) / 1000); t.paused = true; alarmOff(t.id); } unlockAudio(); }
    else if (name === 'plus') { if (t.paused) t.rem += 60; else { t.end += 60000; alarmSet(t); } t.total += 60; }
    else if (name === 'dismiss') { alarmOff(t.id); l.splice(l.indexOf(t), 1); }
    else if (name === 'again') { t.done = false; t.paused = false; t.end = Date.now() + t.total * 1000; alarmSet(t); unlockAudio(); }
    save(l); paint();
  }
});
})(window);
