// "Normal" is always a median: one viral reel would drag an average up and hide the next one.
import fs from 'node:fs';
export const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const DAY = 864e5;

export function readRows(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  if (/^\s*[[{]/.test(raw)) { const j = JSON.parse(raw); return Array.isArray(j) ? j : j.data || j.result || []; }
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < raw.length; i++) { const c = raw[i]; if (q) { if (c === '"') { if (raw[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [h, ...b] = rows.filter(r => r.some(x => x.trim())); return b.map(r => Object.fromEntries(h.map((k, i) => [k.trim().toLowerCase(), (r[i] ?? '').trim()])));
}
// "1.2M", "84.2K", "1,389", and Thai "1.2 ล้าน", "8.4 หมื่น", "3 แสน", "5 พัน"
export const count = v => { if (typeof v === 'number') return v; const m = String(v ?? '').replace(/,/g, '').match(/([\d.]+)\s*(k|m|พัน|หมื่น|แสน|ล้าน)?/i); return m ? +m[1] * ({ k: 1e3, m: 1e6, 'พัน': 1e3, 'หมื่น': 1e4, 'แสน': 1e5, 'ล้าน': 1e6 }[(m[2] || '').toLowerCase()] || 1) : NaN; };

/** Niche reels that beat their own account's normal. rows: account, title, views, url, date */
export function outliers(rows, cfg) {
  const by = new Map(); for (const r of rows) { const v = count(r.views); if (!r.account || !Number.isFinite(v)) continue; if (!by.has(r.account)) by.set(r.account, []); by.get(r.account).push({ ...r, views: v }); }
  const found = [], near = [], thin = [];
  for (const [acc, all] of by) {
    if (all.length < 8) { thin.push(`${acc} (${all.length} reels)`); continue; }
    for (const p of all) { const normal = median(all.filter(x => x !== p).map(x => x.views)), x = p.views / normal; const o = { ...p, normal, x: +x.toFixed(1) };
      if (p.views < cfg.min_views) continue; if (x >= cfg.outlier) found.push(o); else if (x >= cfg.outlier / 2) near.push(o); }
  }
  const s = (a, b) => b.x - a.x; return { accounts: by.size, found: found.sort(s), near: near.sort(s), thin };
}

/** Your own posts, from the Windsor Instagram connector. Merged into a log because the source forgets. */
export function mergePosts(log, rows, now = new Date()) {
  const by = new Map(log.map(p => [p.id, p])); let added = 0;
  for (const r of rows) {
    if (r.media_type && !/REEL|VIDEO/i.test(r.media_type)) continue;
    const id = r.media_id || r.timestamp || r.id; if (!id) continue; const same = [...by.values()].find(p => p.id === id || (r.timestamp && p.posted === r.timestamp));
    const p = { id: same?.id || id, posted: r.timestamp || r.posted, caption: (r.media_caption ?? r.caption ?? '').split('\n')[0].slice(0, 140), views: r.media_views ?? r.views, reach: r.media_reach ?? r.reach, likes: r.media_like_count ?? r.likes, shares: r.media_shares ?? r.shares, saves: r.media_saved ?? r.saves, comments: r.media_comments_count ?? r.comments, watch: r.media_reel_avg_watch_time != null ? +(r.media_reel_avg_watch_time / 1000).toFixed(1) : r.watch, skip: r.media_reel_skip_rate ?? r.skip, read: now.toISOString() };
    if (!same) added++; by.set(p.id, { ...same, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) });
  }
  return { log: [...by.values()].sort((a, b) => new Date(a.posted) - new Date(b.posted)), added };
}

export function verdicts(log, cfg) {
  const age = p => (new Date(p.read) - new Date(p.posted)) / DAY, ripe = log.filter(p => age(p) >= cfg.wait_days && p.views > 0);
  return log.map(p => {
    const rest = ripe.filter(x => x.id !== p.id).slice(-30), out = { id: p.id, posted: p.posted, caption: p.caption, views: p.views, shares: p.shares, saves: p.saves, skip: p.skip, watch: p.watch, age: +age(p).toFixed(1) };
    if (rest.length < 5) return { ...out, call: 'not enough reels yet' };
    out.normal = median(rest.map(x => x.views)); out.x = +(p.views / out.normal).toFixed(1);
    const rate = x => 1000 * (x.shares || 0) / x.views, ms = median(rest.map(rate)); if ((p.shares || 0) >= 5 && rate(p) >= Math.max(3 * ms, 20)) out.note = `shared unusually often: ${p.shares} shares from ${p.views} views`;
    out.call = age(p) < cfg.wait_days ? 'too early' : out.x >= cfg.hit ? 'HIT' : out.x <= cfg.flop ? 'FLOP' : 'normal'; return out;
  });
}
