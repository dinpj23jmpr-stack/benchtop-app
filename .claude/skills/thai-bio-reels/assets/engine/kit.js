// Biology drawing kit. Every part is drawn around (0,0) and returned as an SVG string;
// place it with K.put(id, x, y, part, {s, r}). Runs in the browser page that renders the reel.
// Styles: "paper" (cut paper), "stick" (ink lines), "blocky" (3D blocks), "cat" (paper + the cat host).

export function makeKit(style, C) {
  const stick = style === 'stick';
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const jit = a => (rnd() - 0.5) * 2 * a;
  const n = v => +v.toFixed(1);
  const P = a => a.map(p => p.map(n).join(' ')).join(' L');
  const shade = (hex, k) => { const v = parseInt(hex.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); return '#' + [v >> 16, v >> 8 & 255, v & 255].map(c => f(c).toString(16).padStart(2, '0')).join(''); };
  const accents = new Set([C.coral, C.sun]);

  /* ---- base shapes ---- */
  // one piece of paper (or one inked outline)
  const piece = (d, fill, o = {}) => stick
    ? `<path d="${d}" fill="${o.solid || accents.has(fill) ? fill : '#fffdf7'}" stroke="${C.ink}" stroke-width="${o.sw || 7}" stroke-linejoin="round" stroke-linecap="round"/>`
    : `<path class="${o.flat ? '' : 'c'}" d="${d}" fill="${fill}"/>`;
  const smooth = pts => {                                   // closed curve through points
    const m = pts.length; let d = `M${P([pts[0]])}`;
    for (let i = 0; i < m; i++) { const a = pts[(i - 1 + m) % m], b = pts[i], c = pts[(i + 1) % m], e = pts[(i + 2) % m];
      d += ` C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }
    return d + 'Z';
  };
  const blobPath = (rx, ry = rx, wob = 0.03, k = 14, cx = 0, cy = 0) => smooth(Array.from({ length: k }, (_, i) => { const a = i / k * 2 * Math.PI, q = 1 + jit(wob); return [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]; }));
  const blob = (rx, ry, fill, o = {}) => piece(blobPath(rx, ry, o.wob ?? 0.03, o.k ?? 14, o.x || 0, o.y || 0), fill, o);
  const poly = (pts, fill, o = {}) => piece('M' + P(pts.map(([x, y]) => [x + jit(o.wob ?? 2), y + jit(o.wob ?? 2)])) + 'Z', fill, o);
  const rect = (x, y, w, h, fill, o = {}) => poly([[x, y], [x + w / 2, y + jit(3)], [x + w, y], [x + w, y + h], [x + w / 2, y + h + jit(3)], [x, y + h]], fill, o);
  const line = (pts, color = C.ink, w = 8, o = {}) => `<path ${o.id ? `id="${o.id}"` : ''} d="M${P(pts)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
  const curve = (d, color = C.ink, w = 8, o = {}) => `<path ${o.id ? `id="${o.id}"` : ''} d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
  const dot = (x, y, r, fill, o) => blob(r, r, fill, { k: 9, wob: 0.04, x, y, ...o });
  const g = (...a) => `<g>${a.flat().join('')}</g>`;
  const at = (x, y, s, o = {}) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${o.r || 0}) scale(${o.sx ?? o.s ?? 1} ${o.sy ?? o.s ?? 1})">${s}</g>`;
  const put = (id, x, y, s, o = {}) => at(x, y, `<g id="${id}">${s}</g>`, o);

  /* ---- words on the drawing ---- */
  const cv = document.createElement('canvas').getContext('2d');
  const FONT = stick ? 'Mali' : 'Kanit';
  const tw = (t, size, w = 600) => { cv.font = `${w} ${size}px ${FONT}`; return cv.measureText(t).width; };
  const text = (t, x, y, o = {}) => `<text class="t" x="${x}" y="${y}" font-family="${FONT}" font-size="${o.size || 44}" font-weight="${o.w || 600}" fill="${o.fill || C.ink}" text-anchor="${o.anchor || 'middle'}">${t}</text>`;
  // a paper tag with an optional pointer to the thing it names: label('แวคิวโอล', x, y, {to: [px, py]})
  const label = (t, x, y, o = {}) => { const size = o.size || 42, w = tw(t, size) + 44, h = size * 1.72, fill = o.fill || '#fffdf7';
    return (o.to ? line([[x, y], o.to], o.line || C.ink, 6) + `<circle cx="${o.to[0]}" cy="${o.to[1]}" r="10" fill="${o.line || C.ink}"/>` : '') +
      rect(x - w / 2, y - h / 2, w, h, fill, { solid: true, sw: 5, wob: 1.5 }) + text(t, x, y + size * 0.35, { size, fill: o.color || C.ink }); };
  const arrow = (x1, y1, x2, y2, o = {}) => { const c = o.color || C.ink, w = o.w || 12, b = o.bend || 0, mx = (x1 + x2) / 2 - (y2 - y1) * b, my = (y1 + y2) / 2 + (x2 - x1) * b, a = Math.atan2(y2 - my, x2 - mx), h = w * 2.6;
    return `<g ${o.id ? `id="${o.id}"` : ''}>` + curve(`M${n(x1)} ${n(y1)} Q${n(mx)} ${n(my)} ${n(x2 - Math.cos(a) * h * .7)} ${n(y2 - Math.sin(a) * h * .7)}`, c, w, o) +
      `<path d="M${n(x2)} ${n(y2)} L${n(x2 - Math.cos(a - .5) * h)} ${n(y2 - Math.sin(a - .5) * h)} L${n(x2 - Math.cos(a + .5) * h)} ${n(y2 - Math.sin(a + .5) * h)}Z" fill="${c}"/></g>`; };
  const cross = (r = 60, c = C.coral) => line([[-r, -r], [r, r]], c, r / 3) + line([[r, -r], [-r, r]], c, r / 3);
  const burst = (r = 120, fill = C.sun, k = 11) => poly(Array.from({ length: k * 2 }, (_, i) => { const a = i / (k * 2) * 2 * Math.PI, q = i % 2 ? r * .62 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), fill);

  /* ---- backdrops (1080 x 1920) ---- */
  const bg = color => `<rect x="-60" y="-60" width="1200" height="2040" fill="${stick ? '#fffdf7' : color}"/>`;
  const hill = (y, fill, amp = 40) => { const p = [[-80, 2000]]; for (let x = -80; x <= 1160; x += 124) p.push([x, y + jit(amp)]); p.push([1160, 2000]); let d = `M${P([p[0]])} L${P([p[1]])}`; for (let i = 1; i < p.length - 2; i++) { const a = p[i], b = p[i + 1]; d += ` Q${n(a[0] + 62)} ${n(a[1])} ${n((a[0] + b[0]) / 2 + 31)} ${n((a[1] + b[1]) / 2)}`; } return piece(d + ` L1160 ${n(p.at(-2)[1])} L1160 2000Z`, fill); };
  const table = (y = 1150, fill = C.sun) => rect(-80, y, 1240, 900, fill, { wob: 4 });

  /* ---- molecules ---- */
  const ball = (x, y, r, fill) => dot(x, y, r, fill);
  const molecule = (fill = C.sun, fill2 = C.coral) => line([[-38, 14], [0, -14], [40, 12]], C.ink, 9) + ball(-40, 16, 24, fill) + ball(0, -16, 29, fill2) + ball(42, 14, 22, fill);
  // an enzyme with a pocket; a substrate wedge that fits it is K.substrate()
  const enzyme = (fill = C.leaf, r = 90, name = '') => { const p = []; for (let i = 0; i <= 22; i++) { const a = (32 + i / 22 * 296) * Math.PI / 180; p.push([Math.cos(a) * r * (1 + jit(.03)), Math.sin(a) * r * (1 + jit(.03))]); } p.push([r * .12, 0]); return piece('M' + P(p) + 'Z', fill) + (name ? text(name, -r * .3, r * .2, { size: r * .42, fill: stick ? C.ink : '#fffdf7' }) : ''); };
  const substrate = (fill = C.sun, r = 90) => poly([[r * .22, 0], [r * .98, -r * .5], [r * 1.12, 0], [r * .98, r * .5]], fill);
  // phospholipid bilayer: heads on both outer faces, tails meeting in the middle
  const membrane = (w = 1000, head = C.coral, tail = C.sun, r = 20) => { let t = '', h = ''; for (let x = -w / 2 + r; x < w / 2; x += r * 2.25) { for (const q of [-1, 1]) { for (const e of [-7, 7]) t += line([[x + e, q * r * 3.3], [x + e + jit(4), q * r * 1.9], [x + e + jit(4), q * r * .45]], stick ? C.ink : tail, 6); h += ball(x, q * r * 3.9, r, head); } } return t + h; };

  // B-form DNA is a RIGHT-handed helix: upright, the strands in front climb from lower left to upper right ("/").
  const dna = (o = {}) => { const h = o.h || 620, w = (o.w || 150) / 2, turns = o.turns || 2, k = Math.round(turns * 26), off = 2.4;
    const pt = (i, ph) => { const th = i / k * turns * 2 * Math.PI + ph; return [w * Math.cos(th), h / 2 - i / k * h, Math.sin(th)]; };
    const A = o.a || C.coral, B = o.b || C.sky, bases = [C.sun, C.leaf, C.blush, C.plum]; let back = '', rung = '', front = '';
    const strand = (ph, col) => { let run = [], was = null; const end = () => { if (run.length > 1) was ? front += (stick ? '' : line(run, 'rgba(20,24,36,.22)', 33)) + line(run, col, 24) : back += line(run, shade(col, -.35), 18); };
      for (let i = 0; i <= k; i++) { const a = pt(i, ph), f = Math.sin((i + .5) / k * turns * 2 * Math.PI + ph) < 0; run.push(a.slice(0, 2)); if (was === null) was = f; if (f !== was || i === k) { end(); run = [a.slice(0, 2)]; was = f; } } };
    strand(0, A); strand(off, B);
    for (let i = 1; i < k; i += 2.6) { const a = pt(i, 0), b = pt(i, off), m = [(a[0] + b[0]) / 2, a[1]], j = Math.floor(i / 2.6) % 4; rung += line([a.slice(0, 2), m], bases[j], 11) + line([m, b.slice(0, 2)], bases[j ^ 1], 11); }
    return back + rung + front; };
  const chromosome = (a = C.coral) => [-1, 1].map(q => piece(`M${q * 12} -10 C${q * 40} -70 ${q * 30} -150 ${q * 62} -190 C${q * 100} -200 ${q * 118} -160 ${q * 96} -120 C${q * 80} -80 ${q * 66} -40 ${q * 60} 0 C${q * 70} 60 ${q * 100} 120 ${q * 104} 170 C${q * 100} 214 ${q * 50} 214 ${q * 44} 170 C${q * 34} 110 ${q * 40} 60 ${q * 12} 10Z`, q < 0 ? a : shade(a, stick ? 0 : -.12))).join('') + dot(0, 0, 24, C.ink, { solid: true });

  /* ---- cells and what is inside them ---- */
  const nucleus = (r = 90, fill = C.plum) => blob(r, r * .95, fill) + blob(r * .34, r * .32, shade(fill, stick ? 0 : -.35), { x: r * .22, y: -r * .1 });
  const mito = (fill = C.coral) => blob(120, 62, fill) + blob(100, 45, shade(fill, .55), { flat: true }) + curve('M-84 6 C-74 -46 -58 -46 -54 4 S-34 48 -26 2 S-6 -46 2 2 S22 48 30 2 S50 -44 58 2 S76 34 84 0', stick ? C.ink : fill, 11);
  const chloroplast = () => blob(130, 74, C.leaf) + [-68, 0, 68].map(x => [-26, -8, 10, 28].map(y => piece(`M${x - 25} ${y - 7} h50 a8 8 0 0 1 0 15 h-50 a8 8 0 0 1 0 -15Z`, shade(C.leaf, .45), { sw: 4 })).join('')).join('');
  const ribosome = () => blob(40, 26, C.sky, { y: 16 }) + blob(28, 19, shade(C.sky, .3), { y: -18 });
  const animalCell = (fill = C.blush, r = 260) => blob(r, r * .92, fill, { wob: .05 }) + blob(r * .92, r * .84, shade(fill, .5), { wob: .04, flat: true });
  // plant cells have a wall, a membrane inside it, and one large vacuole
  const plantCell = (w = 420, h = 520, o = {}) => rect(-w / 2, -h / 2, w, h, o.wall || C.leaf, { wob: 5 }) + rect(-w / 2 + 26, -h / 2 + 26, w - 52, h - 52, o.fill || shade(C.leaf, .72), { wob: 4, flat: true }) + (o.vacuole === false ? '' : blob(w * .31, h * .27, o.vac || shade(C.sky, .45), { x: -w * .03, y: h * .08 })) + at(w * .24, -h * .33, nucleus(w * .11));
  const redCell = () => blob(78, 74, C.coral) + blob(42, 39, shade(C.coral, stick ? 0 : -.2), { flat: true });      // human red cells: no nucleus
  const face = (mood = 'happy', y = 0) => { const e = mood === 'sleep' ? curve(`M-44 ${y} q14 14 28 0`, C.ink, 7) + curve(`M16 ${y} q14 14 28 0`, C.ink, 7) : dot(-30, y, 11, C.ink, { solid: true, flat: true }) + dot(30, y, 11, C.ink, { solid: true, flat: true });
    const m = { happy: `M-22 ${y + 26} q22 26 44 0`, sad: `M-20 ${y + 40} q20 -22 40 0`, angry: `M-20 ${y + 36} h40`, wow: '', sleep: `M-10 ${y + 32} q10 8 20 0` }[mood];
    return e + (mood === 'wow' ? dot(0, y + 36, 14, C.ink, { solid: true, flat: true }) : curve(m, C.ink, 7)) + (mood === 'angry' ? line([[-50, y - 34], [-16, y - 20]], C.ink, 8) + line([[50, y - 34], [16, y - 20]], C.ink, 8) : ''); };
  const whiteCell = (mood = 'happy', r = 140) => blob(r, r * .96, '#fdf9ee', { wob: .09, k: 18 }) + at(0, r * .42, blob(r * .46, r * .26, shade(C.plum, .45), { wob: .12 })) + at(0, -r * .36, face(mood));
  const neuron = (fill = C.sky) => { let d = ''; for (const a of [150, 190, 230, 275, 318]) { const r = a * Math.PI / 180, x = Math.cos(r), y = Math.sin(r); d += line([[x * 60, y * 60], [x * 150, y * 150]], fill, 20) + line([[x * 150, y * 150], [x * 205 - y * 42, y * 205 + x * 42]], fill, 12) + line([[x * 150, y * 150], [x * 205 + y * 42, y * 205 - x * 42]], fill, 12); }
    d += line([[60, 30], [560, 130]], fill, 18); for (let i = 0; i < 4; i++) d += at(150 + i * 105, 48 + i * 21, piece('M-42 -22 h84 a22 22 0 0 1 0 44 h-84 a22 22 0 0 1 0 -44Z', C.sun), { r: 11.3 });
    for (const q of [-46, 0, 46]) d += line([[560, 130], [630, 144 + q]], fill, 11) + dot(638, 144 + q, 16, fill); return d + blob(82, 76, fill) + dot(4, 2, 30, shade(fill, stick ? 0 : -.35)); };

  /* ---- microbes and immunity ---- */
  const bacterium = (fill = C.leaf, mood = 'happy') => [0, 1, 2].map(i => curve(`M150 ${-26 + i * 26} q34 -26 62 0 t62 0 t54 ${i * 6 - 6}`, stick ? C.ink : shade(fill, -.3), 7)).join('') + piece('M-110 -72 H110 A72 72 0 0 1 110 72 H-110 A72 72 0 0 1 -110 -72Z', fill) + at(-20, -14, face(mood));
  const virus = (fill = C.coral, mood = '', r = 92) => { let s = ''; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a); s += line([[x * r * .9, y * r * .9], [x * r * 1.32, y * r * 1.32]], stick ? C.ink : shade(fill, -.3), 11) + dot(x * r * 1.38, y * r * 1.38, 15, shade(fill, stick ? 0 : -.3)); } return s + blob(r, r, fill) + (mood ? at(0, -12, face(mood)) : ''); };
  // T4-type phage: icosahedral head, collar, sheath, base plate, SIX long tail fibres
  const phage = (fill = C.sky) => { let legs = ''; for (const [kx, fx] of [[-150, -190], [-104, -112], [-52, -44], [52, 44], [104, 112], [150, 190]]) legs += line([[fx * .16, 152], [kx, 76], [fx, 250]], stick ? C.ink : shade(fill, -.3), 9);
    return legs + rect(-24, 0, 48, 150, shade(fill, .35)) + [28, 56, 84, 112].map(y => line([[-22, y], [22, y]], shade(fill, stick ? -.6 : -.25), 6)).join('') + rect(-44, 146, 88, 22, fill) + rect(-36, -14, 72, 18, shade(fill, -.25)) + poly([[0, -210], [86, -160], [86, -66], [0, -14], [-86, -66], [-86, -160]], fill) + (stick ? '' : `<path d="M0 -210 L0 -112 L86 -66 M0 -112 L-86 -66" stroke="${shade(fill, -.3)}" stroke-width="5" fill="none"/>`); };
  // IgG: two heavy chains (stem + arm) and two light chains on the OUTSIDE of the arms; the tips bind
  const antibody = (heavy = C.sky, light = C.sun) => [-1, 1].map(q => line([[q * 15, 118], [q * 15, 6], [q * 92, -104]], stick ? C.ink : heavy, 25) + line([[q * 58, -6], [q * 126, -100]], light, 21)).join('') + line([[-15, 30], [15, 30]], C.ink, 7);

  /* ---- people, eyes, kitchen, lab ---- */
  const eye = (o = {}) => { const lid = o.lid || 0, skin = o.skin || C.blush, w = 230, h = 118 * (1 - lid);
    return `<path d="M${-w} 0 Q0 ${-h * 2} ${w} 0 Q0 ${h * 1.75} ${-w} 0Z" fill="#fffdf7" ${stick ? `stroke="${C.ink}" stroke-width="7"` : 'class="c"'}/>` + (o.red ? [[-190, -4, -120, -18], [-184, 8, -128, 20], [190, -4, 122, -20], [184, 8, 126, 18]].map(v => curve(`M${v[0]} ${v[1]} Q${(v[0] + v[2]) / 2} ${v[1] - 12} ${v[2]} ${v[3]}`, C.coral, 5)).join('') : '') +
      (lid < .8 ? blob(88, Math.min(88, h * .98), o.iris || C.sky, { x: o.look || 0 }) + dot(o.look || 0, 0, 42, C.ink, { solid: true, flat: true }) + dot((o.look || 0) + 26, -26, 15, '#fffdf7', { flat: true }) : '') +
      curve(`M${-w - 6} 2 Q0 ${-h * 2 - 8} ${w + 6} 2`, C.ink, 17) + [-150, -92, -30, 34, 96, 154].map(x => { const y = -h * (1 - (x / w) ** 2) - 8; return line([[x, y], [x * 1.17, y - 44]], C.ink, 11); }).join(''); };
  const tear = (s = 1) => at(0, 0, piece('M0 -56 C14 -24 40 0 40 28 A40 40 0 0 1 -40 28 C-40 0 -14 -24 0 -56Z', shade(C.sky, .35)) + (stick ? '' : `<path d="M-18 26 a18 18 0 0 0 14 20" stroke="#fffdf7" stroke-width="7" fill="none" stroke-linecap="round"/>`), { s });
  const person = (o = {}) => { const m = o.mood || 'happy', skin = o.skin || '#f0b98f', hair = C.ink; return blob(168, 176, hair, { y: -40, wob: .04 }) + rect(-46, 120, 92, 110, shade(skin, stick ? 0 : -.12)) + piece('M-250 420 C-240 250 -120 200 0 200 S240 250 250 420Z', o.shirt || C.leaf) + blob(134, 156, skin, { wob: .015 }) + piece('M-138 -34 C-130 -170 120 -190 140 -30 C90 -62 60 -98 34 -112 C-10 -64 -80 -50 -138 -34Z', hair) + at(0, 14, m === 'cry' ? curve('M-66 0 q22 -20 44 0', C.ink, 9) + curve('M22 0 q22 -20 44 0', C.ink, 9) + curve('M-26 66 q26 -30 52 0', C.ink, 9) : at(0, 0, face(m), { s: 1.35 })); };
  const onion = () => piece('M0 -190 C10 -140 34 -120 80 -96 C170 -52 190 40 140 108 C104 156 50 170 0 172 C-50 170 -104 156 -140 108 C-190 40 -170 -52 -80 -96 C-34 -120 -10 -140 0 -190Z', C.plum) + [-1, 1].map(q => curve(`M${q * 6} -150 C${q * 30} -90 ${q * 112} -40 ${q * 92} 90`, shade(C.plum, stick ? 0 : .3), 7) + curve(`M${q * 3} -140 C${q * 10} -80 ${q * 48} -30 ${q * 38} 130`, shade(C.plum, stick ? 0 : .3), 7)).join('') + [-24, -8, 8, 24].map(x => line([[x * .5, 170], [x * 1.3, 200]], shade(C.sun, -.3), 6)).join('');
  const onionHalf = () => piece('M0 -176 C10 -130 40 -112 84 -88 C170 -44 182 44 134 108 C100 150 50 162 0 164 C-50 162 -100 150 -134 108 C-182 44 -170 -44 -84 -88 C-40 -112 -10 -130 0 -176Z', C.plum) + [.86, .66, .46, .26].map((k, i) => blob(150 * k, 128 * k, i % 2 ? shade(C.plum, .72) : '#fff6ee', { y: 26, wob: .02, flat: i > 0 })).join('');
  const knife = () => piece('M-300 -14 L150 -44 L150 44 L-120 50 C-220 46 -280 20 -300 -14Z', '#dfe5e6') + (stick ? '' : `<path d="M-290 -8 L150 26 L150 44 L-120 50 C-220 46 -276 20 -290 -8Z" fill="#b9c4c6"/>`) + rect(146, -46, 220, 78, C.ink, { solid: true }) + [200, 256, 312].map(x => dot(x, -8, 9, C.sun, { flat: true })).join('');
  const flask = (fill = C.leaf) => piece('M-34 -170 H34 V-56 L122 116 A28 28 0 0 1 98 156 H-98 A28 28 0 0 1 -122 116 L-34 -56Z', '#eef3f1') + piece('M-72 26 H72 L112 118 A20 20 0 0 1 94 146 H-94 A20 20 0 0 1 -112 118Z', fill, { flat: true }) + rect(-46, -186, 92, 24, C.ink, { solid: true }) + dot(-20, 86, 15, shade(fill, .5), { flat: true }) + dot(30, 62, 10, shade(fill, .5), { flat: true });
  const syringe = (fill = C.leaf) => line([[-250, 0], [-120, 0]], '#8d9a9d', 9) + rect(-120, -38, 230, 76, '#eef3f1') + rect(-116, -30, 140, 60, fill, { flat: true }) + rect(106, -54, 18, 108, C.ink, { solid: true }) + rect(120, -10, 96, 20, C.ink, { solid: true }) + rect(212, -42, 18, 84, C.ink, { solid: true }) + [-70, -30, 10, 50].map(x => line([[x, -36], [x, -16]], C.ink, 5)).join('');
  const pill = (a = C.coral, b = '#fffdf7') => piece('M0 -46 H70 A46 46 0 0 1 70 46 H0Z', b) + piece('M0 -46 H-70 A46 46 0 0 0 -70 46 H0Z', a);
  const brain = () => piece('M-150 30 C-190 -20 -160 -90 -110 -96 C-90 -140 -20 -150 10 -124 C60 -150 130 -124 138 -76 C186 -60 190 10 150 34 C140 84 70 96 40 74 C0 104 -60 98 -76 70 C-116 80 -146 60 -150 30Z', C.blush) + ['M-110 -40 q34 -34 62 0 t58 -6', 'M-96 30 q30 -30 58 -4 t60 -6 t60 -2', 'M20 -96 q-8 40 34 46 t62 22'].map(d => curve(d, shade(C.coral, stick ? -.5 : -.05), 9)).join('') + piece('M34 70 C40 110 30 130 26 158 H66 C66 120 80 100 78 74Z', shade(C.blush, stick ? 0 : -.15));
  const gland = () => blob(74, 46, C.blush, { wob: .12, k: 10 }) + [-34, 0, 34].map(x => dot(x, -4, 15, shade(C.coral, .3), { flat: true })).join('');
  const clock = (h = 3, m = 0) => blob(120, 120, '#fffdf7', { wob: .01 }) + blob(104, 104, stick ? '#fffdf7' : C.paper, { wob: .01, flat: true }) + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return line([[Math.sin(a) * 84, -Math.cos(a) * 84], [Math.sin(a) * 96, -Math.cos(a) * 96]], C.ink, 6); }).join('') + [[(h % 12 + m / 60) / 12, 50, 13], [m / 60, 76, 9]].map(([f, r, w]) => line([[0, 0], [Math.sin(f * 2 * Math.PI) * r, -Math.cos(f * 2 * Math.PI) * r]], C.coral, w)).join('') + dot(0, 0, 10, C.ink, { solid: true });
  const sun = (r = 90) => burst(r * 1.5, C.sun, 14) + dot(0, 0, r, shade(C.sun, .25));
  const moon = (r = 80) => piece(`M${r * .3} ${-r} A${r} ${r} 0 1 0 ${r} ${r * .3} A${r * .8} ${r * .8} 0 0 1 ${r * .3} ${-r}Z`, C.sun);
  const leafShape = () => piece('M0 150 C-120 90 -120 -60 0 -170 C120 -60 120 90 0 150Z', C.leaf) + line([[0, 190], [0, -130]], shade(C.leaf, stick ? -.5 : -.35), 9) + [-70, -20, 30, 80].map(y => line([[0, y + 30], [-52, y - 8]], shade(C.leaf, -.3), 6) + line([[0, y + 30], [52, y - 8]], shade(C.leaf, -.3), 6)).join('');
  const gas = (fill = C.sun, r = 60) => blob(r, r * .72, fill, { wob: .14, k: 9 });

  /* ---- the host: a Siamese cat (วิเชียรมาศ) in a lab coat ---- */
  const cat = (o = {}) => { const m = o.mood || 'happy', cream = '#f6ead2', dark = '#4a352c', blue = '#4aa3d8';
    const ear = q => piece(`M${q * 40} -120 L${q * 128} -214 L${q * 146} -72Z`, dark) + piece(`M${q * 74} -124 L${q * 116} -174 L${q * 124} -96Z`, C.blush, { flat: true, sw: 4 });
    const eyes = m === 'sleep' || m === 'cry' ? [-1, 1].map(q => curve(`M${q * 62 - 28} -20 q28 ${m === 'cry' ? -26 : 24} 56 0`, stick ? C.ink : '#fffdf7', 10)).join('') : [-1, 1].map(q => blob(33, m === 'wow' ? 40 : 34, stick ? '#fffdf7' : blue, { x: q * 62, y: -20, flat: true, wob: .02 }) + `<ellipse cx="${q * 62 + (o.look || 0)}" cy="-20" rx="${m === 'wow' ? 18 : 11}" ry="25" fill="${C.ink}"/><circle cx="${q * 62 + 9}" cy="-32" r="7" fill="#fffdf7"/>`).join('');
    const head = ear(-1) + ear(1) + blob(158, 134, cream, { wob: .015, k: 18, y: -10 }) + piece('M0 -96 C70 -92 122 -58 112 -6 C104 50 52 84 0 86 C-52 84 -104 50 -112 -6 C-122 -58 -70 -92 0 -96Z', dark, { flat: true }) + eyes + piece('M-15 22 H15 L0 40Z', C.blush, { flat: true, sw: 4 }) + curve(m === 'sad' || m === 'cry' ? 'M-24 66 q24 -20 48 0' : m === 'wow' ? 'M-10 60 a10 12 0 1 0 20 0 a10 12 0 1 0 -20 0' : 'M-28 50 q14 18 28 0 q14 18 28 0', stick ? C.ink : cream, 7) + [-1, 1].map(q => [0, 1].map(i => line([[q * 92, 30 + i * 20], [q * 176, 18 + i * 34]], stick ? C.ink : '#fffdf7', 4)).join('')).join('');
    if (o.head) return head;
    return curve('M150 400 C260 380 270 250 210 210', stick ? C.ink : dark, stick ? 14 : 34) + piece('M-150 430 C-160 250 -110 120 0 118 S160 250 150 430Z', '#fdfdf9') + piece('M-46 126 L0 250 L46 126 C20 112 -20 112 -46 126Z', cream, { flat: true, sw: 4 }) + line([[0, 250], [0, 428]], '#c9d2d0', 5) + rect(48, 268, 60, 54, '#e9eeec', { flat: true, sw: 4 }) + line([[66, 262], [66, 290]], C.coral, 9) + [-1, 1].map(q => blob(40, 26, dark, { x: q * 74, y: 424 })).join('') + `<g id="${o.id || 'cathead'}">${head}</g>`; };

  /* ---- blocks: 3D shapes from a function of (x,y,z) that returns a colour or null ---- */
  const vox = (f, N, u = 18) => { const F = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N ? f(x - (N - 1) / 2, y - (N - 1) / 2, z - (N - 1) / 2) : null; const cx = u * .866, cy = u * .5; let s = '';
    const q = (pts, c) => { s += `<path d="M${P(pts)}Z" fill="${c}" stroke="${c}" stroke-width="1"/>`; };
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) { const c = F(x, y, z); if (!c) continue; const X = (x - y) * cx, Y = (x + y - N) * cy - (z - N / 2) * u;
      if (!F(x, y, z + 1)) q([[X, Y - u], [X + cx, Y - u + cy], [X, Y - u + 2 * cy], [X - cx, Y - u + cy]], shade(c, .22));
      if (!F(x, y + 1, z)) q([[X - cx, Y - u + cy], [X, Y - u + 2 * cy], [X, Y + 2 * cy], [X - cx, Y + cy]], c);
      if (!F(x + 1, y, z)) q([[X + cx, Y - u + cy], [X, Y - u + 2 * cy], [X, Y + 2 * cy], [X + cx, Y + cy]], shade(c, -.24)); } return s; };
  const blockVirus = (c = C.coral, u = 18) => vox((x, y, z) => { const r = Math.hypot(x, y, z); if (r < 4.6) return c; const a = [x, y, z].map(Math.abs).sort((p, q) => q - p); return (a[1] < .9 && a[0] < 7.2) || (a[2] < .9 && Math.abs(a[0] - a[1]) < .9 && r < 7) ? shade(c, -.35) : null; }, 15, u);
  const blockCell = (c = C.blush, u = 16) => vox((x, y, z) => { const r = Math.hypot(x, y, z); if (r > 8.2 || (x > 0 && y > 0 && z > -1)) return null; return Math.hypot(x, y, z + 0) < 3.6 ? C.plum : r > 7 ? c : shade(c, .45); }, 17, u);
  const blockBacterium = (c = C.leaf, u = 18) => vox((x, y, z) => Math.hypot(Math.max(0, Math.abs(x) - 4), y, z) < 3.3 ? ((Math.round(x) + Math.round(y)) % 4 ? c : shade(c, .18)) : (Math.abs(y) < .6 && Math.abs(z - Math.sin(x)) < .8 && x < -6 && x > -9 ? shade(c, -.3) : null), 17, u);
  const box = (w, d, h, c) => { const a = .866, X = w * a, D = d * a; return poly([[0, -h], [X, -h + w / 2], [X - D, -h + (w + d) / 2], [-D, -h + d / 2]], shade(c, .22), { wob: 0, flat: true }) + poly([[-D, -h + d / 2], [X - D, -h + (w + d) / 2], [X - D, (w + d) / 2], [-D, d / 2]], c, { wob: 0, flat: true }) + poly([[X, -h + w / 2], [X - D, -h + (w + d) / 2], [X - D, (w + d) / 2], [X, w / 2]], shade(c, -.24), { wob: 0, flat: true }); };

  return { style, C, shade, rnd, piece, blob, poly, rect, line, curve, dot, g, at, put, text, label, arrow, cross, burst, bg, hill, table, ball, molecule, enzyme, substrate, membrane, dna, chromosome, nucleus, mito, chloroplast, ribosome, animalCell, plantCell, redCell, whiteCell, neuron, bacterium, virus, phage, antibody, face, eye, tear, person, onion, onionHalf, knife, flask, syringe, pill, brain, gland, clock, sun, moon, leaf: leafShape, gas, cat, vox, box, blockVirus, blockCell, blockBacterium };
}
