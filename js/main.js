/* Benchtop — app shell: navigation, search, install, about, gift note */
(function (g) {
'use strict';
const B = g.Bench, $ = B.$, esc = B.esc;
const GROUPS = ['Solutions', 'DNA & PCR', 'Protein', 'Cells & bench'];
const VERSION = '1.0';
let current = null;

/* ── navigation ── */
const nav = $('#nav'), main = $('#main');
function buildNav(filter = '') {
  const q = filter.trim().toLowerCase();
  let h = '', any = false;
  for (const grp of GROUPS) {
    const list = B.tools.filter(t => t.group === grp && (!q || (t.title + ' ' + t.blurb + ' ' + (t.kw || '')).toLowerCase().includes(q)));
    if (!list.length) continue; any = true;
    h += `<div class="gh">${esc(grp)}</div>` + list.map(t => `<button class="nb" type="button" data-t="${t.id}"${t.id === current ? ' aria-current="page"' : ''}>${esc(t.title)}</button>`).join('');
  }
  nav.innerHTML = h || '<div class="none">No calculator matches that.</div>';
  return any;
}
const mounted = {};
function mount(t) {
  if (mounted[t.id]) return;
  const sec = document.createElement('section');
  sec.id = 't-' + t.id; sec.className = 'tool'; sec.hidden = true;
  sec.innerHTML = `<div class="thead"><h1>${esc(t.title)}</h1><p>${esc(t.blurb)}</p></div><div class="body"></div>`;
  main.append(sec);
  const body = sec.querySelector('.body');
  let update = null;
  try { update = t.render(body); } catch (e) { console.error('render failed: ' + t.id, e); body.innerHTML = '<p class="note warn">This calculator failed to load.</p>'; }
  B.restore(body);
  const run = () => { try { update && update(); } catch (e) { console.error('update failed: ' + t.id, e); } };
  body.addEventListener('input', e => { if (e.target.dataset.noupd !== '1') run(); });
  body.addEventListener('change', run);
  body.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && t.act) { t.act(b.dataset.act, b, body); } });
  body.__run = run; mounted[t.id] = { sec, run };
  run();
}
function show(id, push) {
  const t = B.tools.find(x => x.id === id) || B.tools[0]; if (!t) return;
  current = t.id; mount(t);
  for (const k in mounted) mounted[k].sec.hidden = k !== t.id;
  buildNav($('#q').value);
  B.set('last', t.id);
  document.title = t.title + ' · Benchtop';
  if (push !== false) { try { if (location.hash !== '#' + t.id) history.replaceState(null, '', '#' + t.id); } catch (e) { /* sandboxed frame */ } }
  window.scrollTo(0, 0);
  const cur = nav.querySelector('[aria-current]'); if (cur && nav.scrollWidth > nav.clientWidth) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (t.onShow) t.onShow();
  // redraw charts that were hidden while sized 0
  window.dispatchEvent(new Event('resize'));
}
B.go = id => show(id);
nav.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); });
$('#home').addEventListener('click', () => show(B.tools[0].id));
g.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== current && B.tools.some(t => t.id === id)) show(id, false); });

/* ── search ── */
const q = $('#q');
q.addEventListener('input', () => buildNav(q.value));
q.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const f = nav.querySelector('[data-t]'); if (f) { show(f.dataset.t); q.blur(); } }
  if (e.key === 'Escape') { q.value = ''; buildNav(); q.blur(); }
});
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || e.target.isContentEditable;
  if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); q.focus(); q.select(); }
});

/* ── about ── */
const dlg = $('#about');
function about() {
  dlg.innerHTML = `<div class="in"><h2>Benchtop ${VERSION}</h2>
  <p>Fifteen bench calculators in one place. Everything runs on this computer — no sign-in, no uploads. What you type is remembered here so it is waiting for you next time.</p>
  <h3 style="font-size:16px">Where the numbers come from</h3>
  <ul>
  <li><b>Tm &amp; annealing:</b> SantaLucia 1998 nearest-neighbour thermodynamics with Owczarzy 2004 (monovalent) or 2008 (Mg²⁺) salt corrections and von Ahsen dNTP–Mg²⁺ chelation. Annealing offsets and extension rates follow NEB’s published guidance for Q5, Phusion, Taq and OneTaq.</li>
  <li><b>BCA:</b> Thermo Fisher Pierce BCA protocol — 50:1 working reagent, 25 µL sample + 200 µL reagent, 37 °C for 30 min, read at 562 nm; blank-corrected standards fitted with a linear, quadratic or four-parameter curve.</li>
  <li><b>Protein:</b> residue masses; ε₂₈₀ from Trp, Tyr and cystine (Pace et al. 1995). <b>Oligos:</b> nearest-neighbour ε₂₆₀. <b>qPCR:</b> Livak &amp; Schmittgen 2001, Pfaffl 2001.</li>
  </ul>
  <p class="note warn">These are estimates to plan an experiment, not a substitute for your kit insert or lab protocol. Tm values are good to about ±2 °C: run a gradient the first time you use a new primer pair.</p>
  <div class="bar"><button class="btn pri" id="aboutClose" type="button">Close</button><button class="btn" id="clearAll" type="button">Clear saved entries</button></div></div>`;
  dlg.showModal();
  $('#aboutClose').onclick = () => dlg.close();
  $('#clearAll').onclick = () => { if ($('#clearAll').dataset.sure) { B.store = {}; try { localStorage.removeItem('benchtop.v1'); } catch (e) { /* none */ } location.reload(); } else { $('#clearAll').dataset.sure = 1; $('#clearAll').textContent = 'Press again to clear everything'; } };
}
$('#aboutBtn').addEventListener('click', about);
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* ── gift note ── */
function gift() {
  const c = g.BenchConfig || {};
  if (B.get('giftSeen')) return;
  const el = document.createElement('div'); el.className = 'gift';
  const msg = c.message || 'Every calculator you need between the freezer and the bench, in one place. It works offline and remembers what you type. May your bands be sharp and your negatives clean.';
  el.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M32 6v52M6 32h52M14 14l36 36M50 14L14 50"/></g><g fill="#fff"><circle cx="32" cy="32" r="4.5"/></g><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M32 6l-5 5M32 6l5 5M32 58l-5-5M32 58l5-5M6 32l5-5M6 32l5 5M58 32l-5-5M58 32l-5 5"/></g></svg>
  <div><h2>${c.to ? 'Merry Christmas, ' + esc(c.to) : 'Merry Christmas'}</h2><p>${esc(msg)}${c.from ? ' — ' + esc(c.from) : ''}</p></div>
  <button class="x" id="giftX" type="button" aria-label="Dismiss">×</button>`;
  main.prepend(el);
  const close = () => { el.remove(); B.set('giftSeen', 1); };
  el.querySelector('#giftX').onclick = close;
}

/* ── notifications (desktop app, installed PWA, Electron) ── */
let desk = null;
B.askNotify = async () => {
  try {
    if (desk && desk.permissions && desk.notification) { if ((await desk.permissions.state('notifications')) === 'prompt') await desk.permissions.request(['notifications']); return; }
    if ('Notification' in g && Notification.permission === 'default') await Notification.requestPermission();
  } catch (e) { /* not available */ }
};
B.notify = async body => {
  try {
    if (desk && desk.notification && (await desk.permissions.state('notifications')) === 'granted') return void (await desk.notification.show({ body }));
    if ('Notification' in g && Notification.permission === 'granted') new Notification('Benchtop', { body });
  } catch (e) { /* silent */ }
};

/* ── install: Claude desktop app capability, or the browser's own PWA prompt ── */
function appIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#b3202f'; x.beginPath(); x.roundRect(0, 0, 256, 256, 58); x.fill();
  x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = 17;
  const s = 256 / 64; x.save(); x.scale(s, s); x.lineWidth = 4.4; x.strokeStyle = '#fff';
  x.beginPath(); x.moveTo(14, 8); x.bezierCurveTo(14, 20, 50, 20, 50, 32); x.bezierCurveTo(50, 44, 14, 44, 14, 56); x.stroke();
  x.beginPath(); x.moveTo(50, 8); x.bezierCurveTo(50, 20, 14, 20, 14, 32); x.bezierCurveTo(14, 44, 50, 44, 50, 56); x.stroke();
  x.globalAlpha = .6; x.lineWidth = 3; for (const y of [14, 26, 38, 50]) { x.beginPath(); x.moveTo(20, y); x.lineTo(44, y); x.stroke(); } x.restore();
  return c.toDataURL('image/png');
}
const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || g.navigator.standalone === true;
const native = () => / BenchtopApp\//.test(navigator.userAgent);     // the Android app's own WebView

/* step-by-step instructions, for browsers that have no install button of their own (Safari, iPhone, iPad) */
function howto() {
  const ua = navigator.userAgent, h = $('#howto');
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(ua);
  const file = location.protocol === 'file:';
  const steps = file
    ? ['This copy is a file on your device, so the browser cannot install it.',
       'It still works exactly like the app: bookmark this page, or put a shortcut to the file on your desktop.',
       'To get the installable version, open the link your friend sent you (one that starts with https) and use this button again.']
    : iOS ? [safari
       ? 'Tap the Share button at the bottom of Safari (a square with an arrow pointing up).'
       : 'Open this page in <b>Safari</b> first — on an iPhone or iPad, only Safari can add an app to the Home Screen. Then tap the Share button.',
       'Scroll down the list and tap <b>Add to Home Screen</b>.',
       'Tap <b>Add</b>. Benchtop then has its own icon and opens without the browser bars, and works with no signal.']
    : android ? ['Tap the <b>⋮</b> menu at the top right of Chrome.',
       'Tap <b>Add to Home screen</b> (sometimes <b>Install app</b>), then <b>Install</b>.',
       'Benchtop then sits with your other apps and works offline, in flight mode or in a basement lab.']
    : ['In Chrome or Edge, click the install icon at the right of the address bar (a screen with an arrow), or open the <b>⋮</b> menu and choose <b>Install Benchtop</b>.',
       'In Safari on a Mac, choose <b>File → Add to Dock</b>.',
       'The app then opens in its own window, with no address bar, and works offline.'];
  h.innerHTML = `<div class="in"><h2>Put Benchtop on your ${iOS || android ? 'Home Screen' : 'desktop'}</h2>
  <ol style="padding-left:20px;display:flex;flex-direction:column;gap:10px;margin:4px 0 0">${steps.map(t => `<li>${t}</li>`).join('')}</ol>
  <p class="note mut">Everything stays on your device either way: there is no account and nothing is uploaded.</p>
  <div class="bar"><button class="btn pri" id="howtoClose" type="button">Got it</button></div></div>`;
  h.showModal(); $('#howtoClose').onclick = () => h.close();
}
$('#howto').addEventListener('click', e => { if (e.target === $('#howto')) $('#howto').close(); });

async function setupInstall() {
  const btn = $('#instBtn');
  let deferred = null;
  const showHelp = () => { btn.textContent = 'Install app'; btn.hidden = false; btn.onclick = howto; };
  g.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;
    btn.textContent = 'Install app'; btn.hidden = false;
    btn.onclick = async () => { deferred.prompt(); const r = await deferred.userChoice; deferred = null; if (r && r.outcome === 'accepted') btn.hidden = true; else showHelp(); };
  });
  g.addEventListener('appinstalled', () => { btn.hidden = true; });
  try {
    if (g.claude && g.claude.use) {
      desk = await g.claude.use('desktop');
      if (desk) {
        if (desk.app && desk.app.dock) { desk.app.dock.setIcon(appIcon()).catch(() => {}); return; }
        if (desk.install) {
          const offer = state => {
            if (state === 'opened' || state === 'cancelled') return;
            const open = state === 'installed' && desk.install.open;
            if (open || state === 'available') { btn.textContent = open ? 'Open app' : 'Install app'; btn.hidden = false; btn.onclick = () => desk.install[open ? 'open' : 'request']().then(offer, () => {}); } else btn.hidden = true;
          };
          offer(await desk.install.state()); return;
        }
      }
      return;                                             // inside Claude, but without the desktop capability
    }
  } catch (e) { /* capability unavailable */ }
  /* a plain browser: Chrome and Edge fire beforeinstallprompt above; everyone else gets the instructions */
  if (!standalone() && !native()) setTimeout(() => { if (btn.hidden) showHelp(); }, 1200);
}

/* ── boot ── */
function start(data) {
  B.load();
  if (data && typeof data === 'object' && Object.keys(data).length && !Object.keys(B.store).length) B.store = data;
  try { if (g.claude && g.claude.hot && g.claude.hot.snapshot) g.claude.hot.snapshot(() => B.store); } catch (e) { /* none */ }
  B.remember();
  const hash = location.hash.slice(1), last = B.get('last');
  const first = [hash, last].find(id => id && B.tools.some(t => t.id === id)) || B.tools[0].id;
  buildNav(); show(first, false); gift(); setupInstall();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !g.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
}
const hot = g.claude && g.claude.hot;
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})(window);
