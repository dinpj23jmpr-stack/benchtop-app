// A picture of every part in the kit, so the scene author can see what exists before drawing.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { open } from './render.mjs';
const LIST = [['cat', 'K.cat({mood:"happy"})', .5], ['cat cry', 'K.cat({mood:"cry",head:1})', .62], ['person', 'K.person({mood:"happy"})', .42], ['person cry', 'K.person({mood:"cry"})', .42], ['eye', 'K.eye({red:1})', .5], ['tear', 'K.tear()', 1.4], ['brain', 'K.brain()', .72], ['gland', 'K.gland()', 1.2],
  ['animalCell', 'K.animalCell()', .48], ['plantCell', 'K.plantCell()', .46], ['nucleus', 'K.nucleus()', 1.1], ['mito', 'K.mito()', 1], ['chloroplast', 'K.chloroplast()', .95], ['ribosome', 'K.ribosome()', 2], ['membrane(400)', 'K.membrane(400)', .68], ['redCell', 'K.redCell()', 1.3],
  ['whiteCell', 'K.whiteCell("happy")', .85], ['neuron', 'K.neuron()', .3], ['dna', 'K.dna()', .4], ['chromosome', 'K.chromosome()', .62], ['bacterium', 'K.bacterium()', .7], ['virus', 'K.virus(K.C.coral,"angry")', .95], ['phage', 'K.phage()', .52], ['antibody', 'K.antibody()', 1],
  ['enzyme + substrate', 'K.enzyme(K.C.leaf,90,"E")+K.put("s",18,0,K.substrate())', 1.1], ['molecule', 'K.molecule()', 2], ['gas', 'K.gas()', 1.7], ['burst', 'K.burst()', 1], ['onion', 'K.onion()', .62], ['onionHalf', 'K.onionHalf()', .68], ['knife', 'K.knife()', .38], ['flask', 'K.flask()', .7],
  ['syringe', 'K.syringe()', .5], ['pill', 'K.pill()', 1.05], ['clock(3,0)', 'K.clock(3,0)', .95], ['leaf', 'K.leaf()', .65], ['sun', 'K.sun()', .85], ['moon', 'K.moon()', 1.2], ['label', 'K.label("เยื่อหุ้มเซลล์",0,-50,{to:[70,70]})', .9], ['cross', 'K.cross()', 1.2],
  ['blockVirus', 'K.blockVirus()', .62], ['blockCell', 'K.blockCell()', .62], ['blockBacterium', 'K.blockBacterium()', .62], ['arrow', 'K.arrow(-100,40,100,-30,{bend:.3})', 1]];
export async function parts(out, style, cfg) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'parts-')); fs.mkdirSync(path.join(d, 'build'));
  fs.writeFileSync(path.join(d, 'script.json'), JSON.stringify({ style, title: '', lines: [], claims: [] })); fs.writeFileSync(path.join(d, 'build/timeline.json'), JSON.stringify({ duration: 1, lines: [], scenes: [{ id: 'a', t0: 0, t1: 1 }] }));
  const cols = 6, art = LIST.map(([n, c, s], i) => { const x = 90 + (i % cols) * 180, y = 120 + Math.floor(i / cols) * 236; return `K.at(${x},${y},${c},{s:${s * .72}})+K.text(${JSON.stringify(n)},${x},${y + 128},{size:21})`; }).join('+');
  fs.writeFileSync(path.join(d, 'scenes.js'), `export default K=>({a:{enter:'cut',bg:'paper',camera:{from:1,to:1},art:${art}}})`);
  const s = await open(d, cfg); await s.pages[0].evaluate(() => window.seek(.9)); await s.pages[0].screenshot({ path: out }); await s.close(); fs.rmSync(d, { recursive: true });
}
