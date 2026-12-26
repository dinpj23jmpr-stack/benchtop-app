/* Benchtop — core helpers: formatting, form builders, persistence, copy */
(function (g) {
'use strict';
const B = g.Bench = g.Bench || {};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
B.$ = $; B.$$ = $$;
B.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* numbers */
B.num = v => {
  if (typeof v === 'number') return v;
  let s = String(v == null ? '' : v).trim().replace(/\s+/g, '');
  if (!s) return NaN;
  if (s.includes(',') && !s.includes('.')) s = /^[+-]?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'); else s = s.replace(/,/g, '');
  s = s.replace(/×10\^?/, 'e').replace(/^([+-]?[\d.]+)x10\^?/i, '$1e');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? parseFloat(s) : NaN;
};
const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
B.fmt = (x, sig = 4) => {
  if (x == null || !isFinite(x)) return '—';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e7 || a < 1e-3) { const [m, e] = x.toExponential(sig - 1).split('e'); return `${String(parseFloat(m))} × 10${String(+e).split('').map(c => SUP[c]).join('')}`; }
  return Number(x.toPrecision(sig)).toLocaleString('en-US', { maximumFractionDigits: 12 });
};
B.fmtFixed = (x, d = 1) => isFinite(x) ? x.toFixed(d) : '—';
// pick a convenient unit for a quantity in base units: table = {unit: factor}
B.best = (val, table, prefer) => {
  if (!isFinite(val) || val === 0) return { v: 0, u: prefer || Object.keys(table)[0] };
  const ents = Object.entries(table).filter(([, f]) => f > 0).sort((a, b) => b[1] - a[1]);
  for (const [u, f] of ents) if (Math.abs(val) / f >= 1) return { v: val / f, u };
  const [u, f] = ents[ents.length - 1]; return { v: val / f, u };
};
B.fmtQ = (val, table, sig = 3) => { const b = B.best(val, table); return `${B.fmt(b.v, sig)} ${b.u}`; };

/* form builders (return HTML strings) */
const opt = (o, val) => {
  if (o && o.g) return `<optgroup label="${B.esc(o.g)}">${o.items.map(i => opt(i, val)).join('')}</optgroup>`;
  const [v, l] = Array.isArray(o) ? o : [o, o];
  return `<option value="${B.esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${B.esc(l)}</option>`;
};
B.opts = (list, val) => list.map(o => opt(o, val)).join('');
B.f = (id, label, val = '', o = {}) => `<label class="f ${o.cls || ''}" for="${id}"><span>${label}</span><input id="${id}" type="${o.type || 'text'}" ${o.type ? '' : 'inputmode="decimal"'} value="${B.esc(val)}" autocomplete="off" spellcheck="false" ${o.attrs || ''}>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
B.sel = (id, label, list, val, o = {}) => `<label class="f ${o.cls || ''}" for="${id}"><span>${label}</span><select id="${id}">${B.opts(list, val)}</select>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
B.vu = (id, label, val, units, u, o = {}) => `<label class="f ${o.cls || ''}" for="${id}"><span>${label}</span><span class="vu"><input id="${id}" inputmode="decimal" value="${B.esc(val)}" autocomplete="off" spellcheck="false" ${o.attrs || ''}><select id="${id}-u" aria-label="${B.esc(label)} unit">${B.opts(units, u)}</select></span>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
B.chk = (id, label, on) => `<label class="chk" for="${id}"><input id="${id}" type="checkbox"${on ? ' checked' : ''}><span>${label}</span></label>`;
B.ta = (id, label, val = '', o = {}) => `<label class="f ${o.cls || ''}" for="${id}"><span>${label}</span><textarea id="${id}" rows="${o.rows || 4}" spellcheck="false" autocomplete="off" placeholder="${B.esc(o.ph || '')}">${B.esc(val)}</textarea>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
B.card = (title, inner, o = {}) => `<section class="card ${o.cls || ''}"${o.id ? ` id="${o.id}"` : ''}>${title ? `<h3>${title}</h3>` : ''}${o.sub ? `<p class="sub">${o.sub}</p>` : ''}${inner}</section>`;
B.btn = (label, act, o = {}) => `<button type="button" class="btn ${o.cls || ''}" data-act="${act}"${o.id ? ` id="${o.id}"` : ''}>${label}</button>`;
B.kv = (items) => `<div class="kv">${items.map(([k, v, u, cls]) => `<div class="${cls || ''}"><span>${k}</span><b>${v}${u ? `<i>${u}</i>` : ''}</b></div>`).join('')}</div>`;
B.big = (label, v, u, extra = '') => `<div class="bigv"><span>${label}</span><b>${v}${u ? `<i>${u}</i>` : ''}</b>${extra}</div>`;
B.note = (html, kind = '') => `<p class="note ${kind}">${html}</p>`;
B.flag = (kind, text) => `<li class="fl ${kind}"><span aria-hidden="true">${kind === 'ok' ? '✓' : kind === 'bad' ? '✕' : '!'}</span>${text}</li>`;

/* reading inputs */
B.el = id => document.getElementById(id);
B.n = id => { const e = B.el(id); return e ? B.num(e.value) : NaN; };
B.v = id => { const e = B.el(id); return e ? e.value : ''; };
B.u = id => { const e = B.el(id + '-u'); return e ? e.value : ''; };
B.nu = (id, table) => B.n(id) * (table[B.u(id)] ?? NaN);
B.on = id => { const e = B.el(id); return !!(e && e.checked); };
B.html = (id, h) => { const e = B.el(id); if (e) e.innerHTML = h; };
B.mark = (id, ok) => { const e = B.el(id); if (e) { e.setAttribute('aria-invalid', ok ? 'false' : 'true'); } };
// mark any numeric fields (given ids) that don't parse
B.check = ids => ids.every(id => { const ok = isFinite(B.n(id)); B.mark(id, ok || B.v(id).trim() === ''); return ok; });

/* persistence: everything typed is remembered; also handed to the host page's hot-reload snapshot */
B.store = {};
let timer = 0;
const write = () => { try { localStorage.setItem('benchtop.v1', JSON.stringify(B.store)); } catch (e) { /* storage unavailable */ } };
B.save = () => { clearTimeout(timer); timer = setTimeout(write, 250); };
B.flush = () => { clearTimeout(timer); write(); };                 // used when the page is being hidden or closed
window.addEventListener('pagehide', B.flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') B.flush(); });
B.get = (k, d) => (k in B.store ? B.store[k] : d);
B.set = (k, v) => { B.store[k] = v; B.save(); };
B.load = () => { try { const s = JSON.parse(localStorage.getItem('benchtop.v1') || 'null'); if (s && typeof s === 'object') B.store = s; } catch (e) { /* ignore */ } };
B.restore = root => {
  $$('input[id],select[id],textarea[id]', root).forEach(e => {
    if (!(e.id in B.store)) return;
    const v = B.store[e.id];
    if (e.type === 'checkbox') e.checked = !!v;
    else { e.value = v; if (e.tagName === 'SELECT' && e.value !== String(v)) e.selectedIndex = 0; }
  });
};
B.forget = prefix => { Object.keys(B.store).forEach(k => { if (k.startsWith(prefix)) delete B.store[k]; }); B.save(); };
B.remember = () => {
  const h = e => { const t = e.target; if (!t || !t.id || !/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.dataset.keep === '0') return; B.set(t.id, t.type === 'checkbox' ? t.checked : t.value); };
  document.addEventListener('input', h); document.addEventListener('change', h);
};
// put a value into a field (rendered or not) from another tool
B.put = (id, v) => {
  B.set(id, v); const e = B.el(id);
  if (e) { if (e.type === 'checkbox') e.checked = !!v; else e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }
};

/* clipboard */
B.copy = async (text, btn) => {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch (_) { /* no clipboard */ }
  }
  if (btn) { const o = btn.dataset.l || (btn.dataset.l = btn.textContent); btn.textContent = ok ? 'Copied ✓' : 'Copy not available'; setTimeout(() => (btn.textContent = o), 1400); }
  return ok;
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-copy]'); if (!b) return;
  const t = b.dataset.copy === 'self' ? b.dataset.text : (document.querySelector(b.dataset.copy) || {}).innerText;
  B.copy(String(t || '').trim(), b);
});
B.copyBtn = (sel, label = 'Copy') => `<button type="button" class="btn sm" data-copy="${sel}">${label}</button>`;

/* tiny SVG chart helper: draws into an <svg> at its pixel width and redraws on resize */
B.chart = (svg, draw) => {
  const run = () => { const w = svg.clientWidth || 600, h = svg.clientHeight || 300; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); draw(w, h); };
  const ro = new ResizeObserver(run); ro.observe(svg); run(); return run;
};
B.niceTicks = (min, max, n = 5) => {
  const span = max - min || 1, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p, out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toPrecision(12));
  return out;
};
B.tools = [];
B.tool = t => B.tools.push(t);
})(window);
