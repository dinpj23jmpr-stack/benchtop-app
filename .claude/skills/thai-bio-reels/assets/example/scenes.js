// One entry per scene. art = SVG from the kit. move = what happens when; a time can be a spoken word.
// Keep the point of the picture between y 520 and y 1230: the title sits above, the caption below.
export default K => {
  const C = K.C;
  const cellArt = K.plantCell(600, 580, { wall: C.plum, fill: K.shade(C.plum, .78), vac: K.shade(C.sky, .5) });
  const tissue = Array.from({ length: 5 }, (_, r) => Array.from({ length: 4 }, (_, i) => K.rect(-190 + i * 380 + (r % 2) * 190, -60 + r * 400, 366, 386, K.shade(C.plum, .84), { wob: 5, flat: true })).join('')).join('');   // onion skin: cells like bricks
  const half = (id, side) => `<clipPath id="k${id}"><path d="M0 -330 L-14 -200 L16 -90 L-12 20 L14 130 L-10 240 L0 330 L${side * 400} 330 L${side * 400} -330Z"/></clipPath><g id="${id}"><g clip-path="url(#k${id})">${cellArt}</g></g>`;
  const drops = (id, cx, cy, n, far) => `<g id="${id}">${Array.from({ length: n }, (_, i) => { const a = -Math.PI * (.12 + .76 * (i + .5) / n), r = far * (.62 + .38 * ((i * 7) % 5) / 4); return K.dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 9 + (i % 3) * 4, K.shade(C.sky, .35)); }).join('')}</g>`;
  return {
    s1: { bg: 'sky',
      art: K.put('me', 540, 800, K.person({ mood: 'cry', shirt: C.leaf }) + [[-46, 0], [46, 1]].map(([x, i]) => K.put('t' + i, x, 46, K.tear(), { s: .5 })).join(''), { s: 1.25 }) +
        K.table(1150, '#c98a4b') + K.rect(130, 1190, 820, 560, K.shade(C.sun, .55), { wob: 6 }) + K.put('on', 330, 1150, K.onionHalf(), { s: .72 }) + K.put('kn', 700, 1150, K.knife(), { s: .8, r: -14 }) + [[260, 1560, .3], [430, 1620, .36], [610, 1570, .3], [790, 1630, .34]].map(([x, y, s]) => K.at(x, y, K.onionHalf(), { s })).join(''),
      move: [{ el: 'me', loop: .9, by: { y: 7 } }, { el: 'kn', loop: .45, by: { r: 7, y: 9 } }, { el: 't0', at: .1, for: .9, from: { y: -20, s: 0 }, to: { y: 120 }, ease: 'in' }, { el: 't1', at: .7, for: .9, from: { y: -20, s: 0 }, to: { y: 120 }, ease: 'in' }] },

    s2: { bg: 'sun',
      art: K.put('ray', 540, 900, K.burst(400, K.shade(C.sun, .45), 16)) + K.hill(1210, C.leaf) + K.put('on', 540, 890, K.onion() + K.at(0, 20, K.face('angry'), { s: 1.35 }), { s: 1.6 }) + K.hill(1500, K.shade(C.leaf, -.25)),
      move: [{ el: 'on', do: 'pop', at: 0 }, { el: 'on', loop: .5, by: { r: 2.5 }, at: .5 }, { el: 'ray', loop: 6, by: { r: 16 } }, { el: 'ray', do: 'pop', at: 'ป้องกัน' }] },

    s3: { bg: K.shade(C.plum, .68),
      art: tissue + K.put('cell', 540, 880, cellArt) + [[-60, -28, 20], [40, 30, 130], [-50, 95, 250]].map(([x, y, r], i) => K.put('e' + i, 540 + x, 895 + y, K.enzyme(C.leaf, 44), { r })).join('') +
        [[-215, -190], [215, 170], [-205, 205]].map(([x, y], i) => K.put('m' + i, 540 + x, 880 + y, K.molecule(), { s: .78 })).join('') +
        K.put('lv', 540, 1104, K.label('แวคิวโอล', 0, 0, { fill: K.shade(C.sky, .72) })) + K.put('le', 560, 640, K.label('เอนไซม์', 0, 0, { to: [-80, 215] })),
      move: [{ el: 'cell', do: 'pop', at: .1 }, { el: ['e0', 'e1', 'e2'], do: 'pop', at: 'เอนไซม์' }, { el: 'le', do: 'pop', at: 'เอนไซม์' }, { el: 'lv', do: 'pop', at: 'แวคิวโอล' }, { el: ['m0', 'm1', 'm2'], do: 'fade', at: .5 }, ...[0, 1, 2].map(i => ({ el: 'e' + i, loop: 1.3, by: { x: 9, r: 10 }, phase: i * 2 }))] },

    s4: { bg: K.shade(C.plum, .68), enter: 'cut', camera: { from: 1.05, to: 1.1 },
      art: tissue + K.at(540, 880, half('hl', -1) + half('hr', 1)) + [[-60, -28, 20, -4], [40, 30, 130, 4], [-50, 95, 250, -3]].map(([x, y, r], i) => K.put('e' + i, 540 + x, 895 + y, K.enzyme(C.leaf, 44), { r })).join('') +
        [[-215, -190], [215, 170], [-205, 205]].map(([x, y], i) => K.put('m' + i, 540 + x, 880 + y, K.molecule(), { s: .78 })).join('') +
        K.put('hit', 540, 890, K.burst(150, C.coral)) + K.put('kn', 640, 750, K.knife(), { s: 1.05, r: -78 }) + K.put('ls', 770, 980, K.label('สารตั้งต้น', 0, 0)) ,
      move: [{ el: 'kn', at: 0, for: .5, from: { y: -900 }, to: { y: 60 }, ease: 'in' }, { el: 'kn', at: 'แตก+0.25', for: .4, to: { y: -1200 }, ease: 'in' }, { el: 'hl', at: 'แตก', for: .5, to: { x: -86, r: -5 }, ease: 'back' }, { el: 'hr', at: 'แตก', for: .5, to: { x: 86, r: 5 }, ease: 'back' },
        { el: 'hit', at: 'แตก', for: .3, from: { s: 0, o: 0 }, ease: 'back' }, { el: 'hit', at: 'แตก+0.45', do: 'out' },
        { el: 'e0', at: 'หลุด', for: .9, to: { x: -92, y: -150, r: 200 }, ease: 'inout' }, { el: 'e1', at: 'หลุด', for: .9, to: { x: 112, y: 128, r: -90 }, ease: 'inout' }, { el: 'e2', at: 'หลุด', for: .9, to: { x: -92, y: 96, r: 120 }, ease: 'inout' },
        ...[0, 1, 2].map(i => ({ el: 'm' + i, at: 'เจอ', for: .35, to: { s: 1.18 }, ease: 'back' })), { el: 'ls', do: 'pop', at: 'สารตั้งต้น' }] },

    s5: { bg: 'night',
      art: Array.from({ length: 16 }, (_, i) => K.dot((i * 397) % 1080, 60 + (i * 733) % 1840, 14 + (i % 4) * 9, K.shade(C.night, .1), { flat: true })).join('') + K.put('en', 400, 880, K.enzyme(C.sky, 230)) + K.put('su', 418, 880, K.substrate(C.coral, 230)) + [[700, 800, .9], [830, 660, 1.2], [880, 880, 1], [745, 1000, .8]].map(([x, y, s], i) => K.put('g' + i, x, y, K.gas(C.sun, 62), { s })).join('') +
        K.put('l1', 340, 1175, K.label('เอนไซม์ LFS', 0, 0)) + K.put('l2', 810, 1130, K.label('สารระเหย', 0, 0, { fill: C.sun })),
      move: [{ el: 'en', do: 'pop', at: 0 }, { el: 'l1', do: 'pop', at: 'ที่สอง' }, { el: 'su', at: .2, for: .8, from: { x: 520, r: 60 }, ease: 'inout' }, { el: 'su', do: 'shrink', at: 'เปลี่ยน' }, { el: 'en', at: 'เปลี่ยน', loop: .28, until: .56, by: { r: 5 } },
        ...[0, 1, 2, 3].flatMap(i => [{ el: 'g' + i, at: `สาร+${(i * .12).toFixed(2)}`, for: .7, from: { x: -260, y: 60, s: 0, o: 0 }, ease: 'out' }, { el: 'g' + i, loop: 1.6, by: { y: 12, s: .05 }, phase: i }]), { el: 'l2', do: 'pop', at: 'ระเหย' }] },

    s6: { bg: K.shade(C.blush, .55),
      art: K.put('br', 850, 650, K.brain(), { s: .82 }) + K.curve('M748 930 C830 930 866 860 862 772', C.ink, 13, { id: 'nv' }) + K.put('ey', 430, 930, K.eye({ red: 1 }), { s: 1.45 }) +
        [[150, 1150, 0], [40, 1010, 1], [70, 810, 2]].map(([x, y, i]) => K.put('g' + i, x, y, K.gas(C.sun, 56))).join('') + K.put('hit', 430, 930, K.burst(120, C.coral)) + K.put('lc', 300, 640, K.label('กระจกตา', 0, 0, { to: [112, 255] })) + K.put('p', 748, 930, K.dot(0, 0, 21, C.coral)),
      move: [...[0, 1, 2].map(i => ({ el: 'g' + i, at: .15 + i * .2, for: 1.3, from: { x: -260, o: 0 }, to: { x: [290, 380, 340][i], y: [-210, -80, 120][i], s: .5 }, ease: 'inout' })), ...[0, 1, 2].map(i => ({ el: 'g' + i, do: 'out', at: 'โดน+0.35' })),
        { el: 'lc', do: 'pop', at: 'กระจกตา' }, { el: 'hit', at: 'โดน+0.2', for: .25, from: { s: 0, o: 0 }, ease: 'back' }, { el: 'hit', do: 'out', at: 'โดน+0.6' }, { el: 'nv', do: 'draw', at: 'ปลายประสาท', for: .7 }, { el: 'br', do: 'pop', at: 'ประสาท' },
        { el: 'p', at: 'ส่ง', for: .6, from: { o: 1, s: 1 }, to: { x: 112, y: -130, s: 1 }, ease: 'inout' }, { el: 'br', at: 'สัญญาณ+0.2', loop: .3, until: .6, by: { s: .06 } }] },

    s7: { bg: K.shade(C.blush, .55), enter: 'cut',
      art: K.put('ey', 540, 930, K.eye({ red: 1 }), { s: 1.6 }) + K.put('gl', 235, 745, K.gland(), { s: 1.35, r: -24 }) + K.curve('M268 796 C288 822 300 836 316 852', C.sky, 13, { id: 'duct' }) + K.put('lg', 330, 590, K.label('ต่อมน้ำตา', 0, 0, { to: [-85, 130] })) +
        [340, 540, 730].map((x, i) => K.put('t' + i, x, 1080, K.tear(), { s: .95 })).join('') + K.piece('M-80 1500 C200 1450 380 1550 560 1500 S920 1450 1160 1510 V2000 H-80Z', K.shade(C.sky, .3)),
      move: [{ el: 'gl', do: 'pop', at: 0 }, { el: 'lg', do: 'pop', at: .15 }, { el: 'gl', loop: .7, by: { s: .07 }, at: .6 }, { el: 'duct', do: 'draw', at: 'ปล่อย', for: .5 }, ...[0, 1, 2].flatMap(i => [{ el: 't' + i, at: `ปล่อย+${(.25 + i * .22).toFixed(2)}`, for: .3, from: { s: 0 }, ease: 'back' }, { el: 't' + i, at: `ปล่อย+${(.6 + i * .22).toFixed(2)}`, for: 1, to: { y: 420 }, ease: 'in' }])] },

    s8: { bg: 'paper',
      art: K.rect(540, -80, 640, 2100, K.shade(C.leaf, .66), { wob: 0 }) + K.table(1170, '#c98a4b') + K.rect(60, 1200, 440, 520, K.shade(C.sun, .55), { wob: 6 }) + K.rect(580, 1200, 440, 520, K.shade(C.sun, .55), { wob: 6 }) +
        K.put('o1', 280, 1120, K.onionHalf(), { s: .84 }) + K.put('o2', 800, 1120, K.onionHalf(), { s: .84 }) + K.put('k1', 300, 950, K.knife(), { s: .64, r: -8 }) + K.put('k2', 820, 950, K.knife(), { s: .64, r: -8 }) + drops('d1', 280, 960, 18, 250) + drops('d2', 800, 940, 4, 130) +
        K.put('a1', 275, 625, K.label('มีดทื่อ หั่นเร็ว', 0, 0, { size: 40 })) + K.put('a2', 805, 625, K.label('มีดคม หั่นช้า', 0, 0, { size: 40, fill: C.sun })),
      move: [{ el: 'k1', loop: .32, by: { y: 34 } }, { el: 'k2', loop: 1.5, by: { y: 30 } }, { el: 'd1', at: .35, for: .4, from: { s: .1, o: 0 }, ease: 'back' }, { el: 'd1', at: .8, loop: .32, by: { s: .07 } }, { el: 'a1', do: 'pop', at: .1 }, { el: 'a2', do: 'pop', at: 'มีดคม' }, { el: 'd2', at: 'มีดคม+0.3', for: .4, from: { s: .1, o: 0 }, ease: 'back' }] },

    s9: { bg: 'leaf',
      art: K.hill(1330, K.shade(C.leaf, -.25)) + K.put('cat', 420, 930, K.cat({ mood: 'happy' }), { s: 1.12 }) + K.put('on', 810, 1090, K.onion() + K.at(0, 30, K.face('happy'), { s: 1.3 }), { s: .85 }) + K.put('sv', 820, 760, K.piece('M-70 -100 H70 V110 L0 48 L-70 110Z', C.sun), { s: 1.15 }),
      move: [{ el: 'cat', do: 'rise', at: 0 }, { el: 'cathead', loop: 1.1, by: { r: 4 } }, { el: 'sv', do: 'pop', at: 'เซฟ' }, { el: 'sv', loop: .8, by: { y: 10 }, at: .6 }, { el: 'on', do: 'pop', at: .4 }] },
  };
};
