# Stage 1: find what works

Read `lessons.md` and `content-map.json` first. They are why today should go better than yesterday.

## Research: the last 30 reels of about 10 accounts

Look for **outliers**: reels with at least 10 times the views that the same account normally gets. The
comparison is with that account, not between accounts, because a big page's ordinary reel beats a small page's
best one and teaches nothing. Normal is the median of the account's other reels.

Get up to 30 recent reels for each account in `config.json: niche_accounts`, as rows of
`account, title, views, url, date`, then run `reel.mjs outliers <workspace> <file>`. View counts such as
84.2K and 1.2 ล้าน are understood. An account with fewer than 8 reels is reported as too thin to judge.

Where the rows can come from, in order of preference:

1. **The owner**: a pasted table, a spreadsheet, or screenshots of an account's Reels tab, which shows the
   views on each thumbnail. Read screenshots carefully and say how many you could not read.
2. **YouTube Data API** for Shorts from Thai science channels (`www.googleapis.com/youtube/v3`: `channels` for the
   uploads playlist, `playlistItems`, then `videos` with `part=snippet,statistics,contentDetails`). Needs a key.
3. **A browser session of the owner's**, if one is connected: look at the public Reels tab of each account, at
   human speed. No bulk scraping, no logging in on their behalf.

The Windsor Instagram connector reads only the owner's own account. It cannot supply this step. If none of
the sources is available, say that the outlier step was skipped, and pick the topic from the owner's own
hits, the lessons and what is in the news, labelled as a judgement rather than as measured demand.

If nothing reaches 10x, report the 5x to 10x list as "close". Do not lower the bar silently.

Suggest accounts if the list is empty: Thai science and health pages, a few large English biology pages
(format ideas travel; topics may not), and two or three from outside science that the same audience follows.

## Hooks: save how each outlier starts

For each outlier, write down the first line, spoken and on screen, and why it works. Add to `hook-bank.json`:

```json
{ "id": "h012", "hook": "ทำไมคุณถึงเหนื่อยตลอดเวลา?", "type": "question", "shape": "ทำไมคุณถึง [อาการที่คนเป็นบ่อย]?",
  "account": "…", "url": "…", "x": 14, "used": [], "seen": "2027-01-04" }
```

`shape` is what gets reused. The original sentence belongs to someone else: borrow the pattern, never the
wording, the footage or the drawing. Types, so that stage 5 can compare them:

| type | shape in Thai |
|---|---|
| question | ทำไม [สิ่งที่ทุกคนเคยเจอ] ถึง [เรื่องแปลก]? |
| myth | [ความเชื่อ] ไม่ใช่เพราะ [เหตุที่คนคิด] |
| story | [ปี/คน/แล็บ] แล้ววันหนึ่ง … |
| list | 3 อย่างที่ [ร่างกาย/เซลล์] ทำตอนคุณ [หลับ/กิน/เครียด] |
| process | [เรื่องใหญ่] ทำงานยังไง ใน 60 วินาที |
| warning | อย่าเพิ่ง [ทำสิ่งนี้] ถ้ายังไม่รู้ว่า … |

## Strategy: choose today's topic

Choose a topic that worked for others, or for this page, that this page has not made. Weigh, in order: a lesson
that points to it; how strong the outlier was; whether a Thai viewer has met it this week (weather, food, a
holiday, exam season, news); whether it can be drawn; whether good sources exist. Drop a topic whose best source
is one preprint or one press release.

Tell the owner the choice with one reason and one runner-up. Record it in `content-map.json`:

```json
{ "topic": "หั่นหัวหอมทำไมน้ำตาไหล", "for_them": 14, "you": "today", "hook": "h012", "reel": "2027-01-04-onion", "result": null }
```

`you` moves through `idea`, `today`, `made`. `result` is filled in by stage 5.
