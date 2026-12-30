---
name: thai-bio-reels
description: Makes Thai-language biology and life-science Reels, TikToks and Shorts from start to finish, as a team of agents that finds what works in the niche, keeps a hook bank, picks a topic, writes the Thai script, fact-checks every claim against papers, draws and voices the video with word-synced Thai captions, checks the frames, makes the cover and caption, posts after the owner says yes, then learns from the numbers. Use this whenever the user wants a reel, short or vertical video about biology, medicine or science in Thai (ทำรีล, ทำคลิป, คลิปชีวะ, รีลชีววิทยา, สคริปต์ภาษาไทย), asks what to post today, wants hooks, outliers or topic ideas for a science page, wants a hit reel remade with new hooks, or asks how their reels are doing, even if they only name a topic such as "ทำคลิปเรื่องไมโทคอนเดรีย".
---

# Thai biology reels

One reel goes through five stages. Each stage is a set of roles ("agents"); play them in order, and
read the stage's file when you get there, not before.

| Stage | Roles | Read | Leaves behind |
|---|---|---|---|
| 1 Find what works | research, hook, strategy | `references/1-find.md` | `outliers.json`, `hook-bank.json`, a topic in `content-map.json` |
| 2 Write it | script, fact check | `references/2-write.md`, `references/thai.md` | `script.json` that passes `check` |
| 3 Make the video | style, video, frame check, cover + caption | `references/3-make.md` | `build/reel.mp4`, `build/cover.jpg` |
| 4 Post it | owner's yes, post, reply | `references/4-post.md` | a live post, logged |
| 5 Learn | analytics, remake or lesson | `references/5-learn.md` | `lessons.md`, which stage 1 reads tomorrow |

Start where the request starts. "ทำคลิปเรื่อง X" already has its topic: go to stage 2. "What should I
post?" starts at 1. "How did it do?" is stage 5. An audio file from the owner is the recording for the latest reel
without one: go to "The owner's own recording" in `references/3-make.md`.

## Three rules that hold in every stage

**Nothing false goes on screen.** The audience cannot check a paper; the page's name is what they trust.
So every factual line, and every label in a drawing, rests on a source you opened in this session. The
tool refuses to voice or render a script whose claims are not all marked supported, or that changed
after the check. Do not mark a claim supported to get past it: rewrite the line to what the source says.

**Nothing is posted, replied to or deleted without the owner's yes for that exact item.** A yes for one
reel is not a yes for the next one. Show the video, cover, caption, platform and time together, then ask.

**No invented numbers.** View counts, "10x", "most people": measured, or left out. If a stage has no data
source today, say so and carry on with what is known, labelled as a guess.

## The tool

`node <this skill>/scripts/reel.mjs <command>` (needs Node 20+, ffmpeg, and Playwright with Chromium).

```
init <workspace>                 settings, hook bank, content map, lessons, log
new <workspace> <slug>           start a reel folder
captions <reel>                  see how the Thai lines break into captions
check <reel>                     fact and language gate
voice <reel> --engine files|google|elevenlabs|offline|none
lint <reel>   sheet <reel>       layout problems; contact sheet to look at
render <reel>   cover <reel>     the video; the cover
import-posts / verdict / outliers / remix      stages 1 and 5
parts <out.png> [style]          picture of every drawing part
```

To see how this compares with the reel it was modelled on, read `references/source.md`.

`assets/example/` is a complete finished reel (why onions make you cry). Read its `script.json` and
`scenes.js` before writing your first one: it shows the format faster than any description.

## The workspace

Everything the page remembers lives in one folder, by default `reels/` in the working directory. Look for
an existing one (`config.json` beside `hook-bank.json`) before making another. If there is none, run `init`,
then fill `config.json` with the owner: page handle, ครับ or ค่ะ, how the voice is made, default style. Take
these from the connected account's bio and recent captions where you can, and ask only for what is missing.
If the account already has reels, also do the first import in `references/5-learn.md`, and enter their topics
in the content map as `made`, so that the strategy role does not repeat them.

A cloud session is wiped when it ends. Keep the workspace in a git repository and commit it after each stage,
or hand the owner the files. It holds account numbers, so if the repository is public, say so and ask before
committing the workspace there.

## Finishing a run

Report in the owner's language: what was made, which claims the fact check changed and why, what you are not
sure of, and the one decision you need. Send the video itself, not a path to it.

## Running it every day

Only set this up when asked. The source workflow starts at 06:00 and posts at 19:00. With a scheduled task,
use a fresh session each morning, Bangkok time, and a prompt that stands alone, for example: "Use the
thai-bio-reels skill on the workspace in <repo>. Do stages 5, 1 and 2, draw the scenes against a silent
voice, and commit. Then send me the text to read aloud and the fact list." The owner records and sends the audio; the
reel is finished and shown for a yes. With a machine voice, the morning run can go as far as the finished video.
Posting stays a separate step that follows a yes.
