# Stage 2: write it, then try to break it

## Script

Run `reel.mjs new <workspace> <slug>`, then fill in `script.json`. Read `thai.md` for the language.

A 30 to 35 second reel is 7 to 10 lines. One idea per line, one picture per line:

1. **Hook** (under 3 seconds): a hook shape from the bank. People decide here; `skip` in stage 5 measures it.
2. **The turn**: the short answer or the surprise. Do not save it for the end.
3. **How it works**: 3 to 5 steps, each causing the next. "พอ…ก็…เลย…" keeps the chain audible.
4. **So what**: something the viewer can do, notice or tell a friend.
5. **Ask**: one thing only. A save for useful reels, a comment for debatable ones.

Each line has two texts. `show` is the caption; `say` is the same sentence as a voice should hear it
(`DNA` on screen, `ดีเอ็นเอ` for the voice). Put `|` in `show` where a caption should change; aim for one
short phrase each. `keep` lists topic words that captions must never split. `title` stays on screen all through,
so that someone arriving at second 10 still knows what this is.

`kind` is `hook`, `fact`, `question`, `cta`, `joke` or `bridge`. Anything that states something about the world is `fact`,
even when it sounds like a joke, and it needs a claim. A hook that contains a fact needs one too.

## Fact check

This is a second role with a different aim: to find what is wrong. Someone who just wrote the script reads what
they meant, not what it says. If you can start a subagent, give the check to a fresh one with only `script.json`
and this section. If not, do it yourself as a separate pass, from the sources to the lines, not the other way.

For every claim, open the source and write in `evidence` what it says, in its own terms. Then ask:

- **Is it as strong as the source?** "ลด" is not "ป้องกัน". "ส่วนหนึ่ง" is not "ทั้งหมด". Linked with is not caused by.
- **Who was it shown in?** Cells, mice, plants or people. Fill in `species`. Do not let a mouse result sound human.
- **Did they measure this thing**, or something near it?
- **Is it still true?** Look for a later paper that disagrees, especially for textbook facts.
- **What kind of source?** Prefer reviews, guidelines and primary papers. A preprint is not peer reviewed: say so on
  screen or leave it out. News, Wikipedia and other reels are leads, not sources.

Use whatever literature tools the session has (PubMed, Elicit, Consensus, bioRxiv) and web search for WHO, Thai DDC,
คณะแพทย์ and textbook-level facts. Then set `status`: `supported`, `partly` or `unsupported`. Only `supported` passes. Anything else goes back
to the script role to be rewritten, and what changed is noted in `changed`. After three rounds, cut the line.

Two real cases from the example reel:

| First draft | Source says | Now |
|---|---|---|
| เอนไซม์ถูกเก็บแยกจากสารตั้งต้น | Some alliinase already works in the cytosol (Cho 2024) | เอนไซม์**ส่วนหนึ่ง**ถูกขังไว้ในแวคิวโอล |
| ใช้มีดคมแล้วน้ำตาไม่ไหล | They counted droplets, not tears (Wu 2025) | **ละออง**กระเด็นน้อยลง |

Then run `reel.mjs check <reel>`. STOP lines must be fixed. LOOK lines need a decision, not always a change.
It catches missing sources, numbers without claims, Thai typing errors and text a voice will misread. It
cannot tell whether a claim is true. That is your job, and passing the tool is not evidence of it.

**Health topics**: explain how the body works; do not advise treatment, doses or stopping a medicine. Add
"ข้อมูลทั่วไปเพื่อการศึกษา หากมีอาการควรปรึกษาแพทย์" to the caption. In Thailand, advertising a drug, food or medical
product with health claims is regulated, so a sponsored reel needs the owner to check with the sponsor first.
