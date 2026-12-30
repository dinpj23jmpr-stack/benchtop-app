# Stage 5: learn from it

## Import the numbers

Reels need at least 3 days (`wait_days`) before their views mean anything. Import often anyway: some data plans only look back 30 days, and
`posts-log.json` is what remembers.

From the Windsor Instagram connector, ask for one row per post with: `media_id, timestamp, media_type, media_caption, media_views, media_reach,
media_like_count, media_comments_count, media_shares, media_saved, media_reel_avg_watch_time, media_reel_skip_rate`. Check the names with the fields tool
first. Save the rows as JSON, then:

```
reel.mjs import-posts <workspace> rows.json      adds new reels, updates known ones
reel.mjs verdict <workspace>
```

For TikTok, YouTube, or numbers read off a screenshot, make rows with `id, posted, caption, views, likes, shares, saves, comments`. Give each
platform its own subfolder (`reels/tiktok/`) and run both commands on that, because a normal TikTok and a normal Reel are different sizes. Follows per reel are not available for reels from this
connector: say that they are missing.

## Hit or flop

Normal is the median of this page's other reels, needing at least 5 that are old enough. HIT is 2x or more, FLOP 0.5x or less. These cut-offs are this
skill's own: the source video gives only examples (6x and 0.4x). Change them in `config.json` if nearly everything, or nothing, is a hit.

Views say whether the platform spread it. Read the others for the reason:

| Sign | Usually means | Next time |
|---|---|---|
| high skip rate | the first 3 seconds failed | new hook, same reel |
| low skip, short watch time | the middle sagged | turn earlier, fewer steps |
| many shares for its views | people wanted a friend to see it | same topic, new hook, even if views were low |
| many saves | useful for study or life | a series |

**Small numbers fool people.** On a page with a few hundred views per reel, one lucky share can make a 4x. Call one result a hint and two or three in the same
direction a lesson. Before crediting the hook, look for a reel with the same hook and a different topic: if that one did nothing, it was the topic.

## Hit: remake it

Same reel, three new openings. `reel.mjs remix <reel> A` (then B, C) copies it; change only the hook line, its scene and the title. Unchanged lines keep
their voice, so only the opening is made again. Use three different hook types from the bank, not three wordings of one. Then `check`, `voice`, `render`
and the owner's yes, for each.

Post them days apart, and best as Trial Reels if the account has them, since those go to non-followers first and do not repeat themselves to
followers. If one wins clearly, record its hook type in the bank with this page's own `x`.

## Flop: one lesson

Write one line in `lessons.md`, no more, in this form:

```
2027-01-08  FLOP 0.3x  กาฬโรค (story hook)  skip 68%  → Story hooks lost to question hooks 3 times out of 3. Open with a question. [hint|lesson]
```

One line that changes tomorrow's reel beats a page of analysis. If a later result contradicts a lesson, edit the old line instead of adding a second that
disagrees. When a topic flopped but its shares were high, put it back in the content map as an `idea` with a different hook.

Then fill `result` in `content-map.json`. Stage 1 starts from both files.

## Reporting

Ranked list, the one hint or lesson, and what you suggest making next. Give the number of reels behind each statement.
