# Stage 3: make the video

Order: style, voice, drawings, frame check, render, cover and caption. Voice comes before drawings, because
the drawings are timed to spoken words.

## Style

| `style` | Looks like | Good for |
|---|---|---|
| `paper` | cut paper with shadows and grain | the default; anything |
| `cat` | the same paper, told by the Siamese cat in a lab coat (`K.cat`) | friendly, funny, myth-busting |
| `stick` | hand-inked lines that wobble | quick explanations, exam topics |
| `blocky` | 3D blocks | one big object: a virus, a cell, a bacterium |

`blocky` only changes what is built from blocks: `K.blockVirus`, `K.blockCell`, `K.blockBacterium`, `K.box`, and your
own shapes with `K.vox((x,y,z) => colour or null, size)`. Other parts still look like flat paper, so build a blocky
reel around those. A new style is a reason to tell the owner, since it makes results in stage 5 harder to compare.

## Voice

`reel.mjs voice <reel> --engine …`

| Engine | What it needs | Notes |
|---|---|---|
| `files` | the owner's own recording, or an export from their voice tool | **The default.** See below |
| `google` | a Google Cloud Text-to-Speech key (`GOOGLE_TTS_KEY`, or injected by the environment) | Picks a Thai voice from the live list and prints the choices |
| `elevenlabs` | `ELEVENLABS_API_KEY` and `voice.elevenlabs.voice_id` | Returns real character times. Check that the chosen model speaks Thai well before relying on it |
| `offline` | nothing; downloads about 108 MB once | **Draft only.** Robotic, and its licence (CC BY-NC 4.0) does not allow a page that earns money |
| `none` | nothing | Silence of about the right length, for drawing first |

### The owner's own recording

1. **Ask for it as soon as stage 2 passes**, not after the drawings. Run `voice <reel>`: with no recording it writes `voice-in/read-aloud.txt`.
   Paste that text into the chat, numbered, ready to read from a phone, with the two words most likely to be mispronounced and how to say them.
2. **Do not wait idle.** Run `voice <reel> --engine none` and draw the scenes against the silent version. Cues tied to spoken words move to the
   right place by themselves when the real voice arrives. Cues written as plain seconds do not, so look at those again.
3. **Take what they send.** Any audio or video format and any file name: put it in the reel's `voice-in/` and run `voice <reel> --engine files`. It
   evens the level, lowers hum and hiss, cuts the recording into lines by expected length and pauses, and places captions on the real pauses.
4. **One slip, one line.** They read on after a mistake and send only that line again: save it as `l4.m4a` beside the full take, and it replaces line 4.
5. **Read every `!` it prints.** "Much faster" or "much slower" usually means a skipped or repeated line, and the lines beside it are then cut wrongly
   too. Ask for that line again. Do not render over a warning.
6. **If they changed the wording**, the captions no longer match and the fact check no longer covers what is said. Change `show` and `say` to what they
   said, run `check` again, then `voice`.

Recording advice worth passing on once: a small room with soft things in it, fan and air conditioner off, phone a hand's width from the mouth and slightly
to the side, about a second of silence between the numbered lines, and the energy of telling a friend. The recording is processed on this machine
only. Their voice goes in the reel folder: do not commit `voice-in/` or `build/` to a public repository.

### All engines

Use a cloned voice only if it is the owner's own or they have that person's permission. Never ask for a key in chat.
Line starts and ends are measured from the audio. Inside a line, words are spread between the pauses really heard, unless the service returns
exact times. A phrase run into the next one without a breath can be a few tenths of a second off: shorter lines, or a small pause, fix it.

You cannot hear the result. Say so, and ask the owner to listen for the words you are least sure of; name them.

## Drawings: `scenes.js`

Run `parts <out.png> <style>` and look at the picture before drawing. One entry per scene id used in `script.json`:

```js
export default K => { const C = K.C; return {
  s3: { bg: 'sky',                                   // a colour name from config.json, or any hex
    enter: 'slide',                                  // slide (default), cut, fade
    camera: { from: 1, to: 1.05 },                   // slow push in; on: [x, y] sets the centre
    art: K.hill(1300, C.leaf) + K.put('mt', 540, 880, K.mito(), { s: 1.8 }) + K.put('lb', 540, 620, K.label('ไมโทคอนเดรีย', 0, 0, { to: [0, 200] })),
    move: [{ el: 'mt', do: 'pop', at: 0 }, { el: 'lb', do: 'pop', at: 'ไมโทคอนเดรีย' }, { el: 'mt', loop: 1.2, by: { r: 4 } }] },
}; };
```

- `K.put(id, x, y, part, {s, r})` places something that moves. `K.at(x, y, part, {s, r})` places something that does not.
- Shapes: `piece(path, fill)`, `blob(rx, ry, fill)`, `rect`, `poly`, `line(points, colour, width)`, `curve(path, colour, width, {id})`, `dot`,
  `text`, `label(text, x, y, {to, fill, size})`, `arrow(x1, y1, x2, y2, {bend})`, `cross`, `burst`, `hill(y, fill)`, `table(y)`, `shade(hex, -1 to 1)`.
- `do`: `pop fade rise drop left right` bring in; `out shrink` take away; `draw` traces a line.
- Or write the movement: `from`, `to` with `x y s r o` (offset, scale, degrees, opacity), `for` seconds, `ease` of `linear in out inout back`.
- `loop: seconds, by: {…}` sways for ever; add `until` to stop and `phase` to put several out of step.
- `at` is seconds into the scene, or **a word spoken in it**: `'แตก'`, `'แตก+0.25'`, `'เซลล์#2'` for the second time it is said. Prefer
  words: they stay right when the voice changes.
- Several lines may share a scene. If the kit lacks a part, draw it from the shapes above, checking a reference for its real structure first.

**Where things go** (1080 × 1920): title from y 282, caption at 1262, citation at 1430. Keep the subject between **y 520 and 1230** and x 60 to
1020. The app's own buttons and text cover the right edge and roughly the bottom 350 px, so nothing important there, but continue the
background down or the lower third looks empty.

**What makes it hold attention**: something moves in the first half second. Something changes on screen every 2 to 3 seconds, on the word
that names it. One subject per scene, large. Two to four labels at most. If the sound is off, the drawing should still tell the story.

## Frame check

Run `lint` (text cut off, covered or overlapping; cues that name a word nobody says), then `sheet <reel>` and look at the picture, then
`sheet <reel> l3,l4` for a large view of anything doubtful. The source workflow looks for six-fingered hands. In a biology reel the
equivalent is a drawing that teaches something false:

- DNA is right-handed: front strands rise from lower left to upper right. Bases sit inside, backbones outside.
- Mature human red cells have no nucleus. Bacteria have no nucleus and no mitochondria.
- Mitochondria have two membranes; the folds (cristae) belong to the inner one. Plants have mitochondria too.
- Membranes: heads out, tails in. Antibody: two heavy chains, two light chains on the outside of the arms, binding at the tips.
- An unreplicated chromosome is a single rod; the X shape exists only after copying.
- Viruses are far smaller than bacteria, and bacteria than human cells. If a scene breaks scale, a label says so.
- Hearts, livers and stomachs are on the correct side for a body facing the viewer. Neurons: signal leaves along the axon.
- Arrows point the way things go. Colours keep one meaning through the reel.
- Labels are spelled as in the glossary, point at the right thing, and state only what a claim supports.
- No scene is a likeness of a real person, and none imitates a photo or a micrograph.

Fix and look again until a full pass finds nothing. Then `render`. A 32 s reel takes about a minute on four or more cores.
Check the finished file as well: length, sound, and a few frames taken from the MP4 itself.

## Cover and caption

`cover <reel> --at <seconds> --title "บรรทัดหนึ่ง|บรรทัดสอง" --top <y>` (or `cover: {at, title, top}` in `script.json`). Choose a moment with a face or one
clear object and put the title where it hides neither. The profile grid crops the cover to its middle, so keep the title between y 260 and 1660.

The caption goes in `script.json: caption`:

```
[hook อีกแบบ ไม่ใช่ประโยคเดียวกับในคลิป]

[สรุป 2-3 ประโยค อ่านแล้วเข้าใจโดยไม่ต้องดูคลิป]

📚 อ้างอิง
1. [ผู้เขียน et al. วารสาร. ปี;เล่ม:หน้า. doi:…]

[คำถามที่คนอยากตอบ]
#แท็กไม่เกิน5
```

Match how the owner already writes captions if they have earlier posts. Instagram accepts at most 5 hashtags. Run `check` again after
writing the caption. If a machine made the voice or the pictures, set the platform's AI label in stage 4.
