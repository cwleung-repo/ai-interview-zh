# UI/UX verification — 2026-12-15

Build `5959241` → fixes applied after audit. Browser: Chromium, 390×844 and 1280×900.

## Fixed

| Issue | Before | After |
|---|---|---|
| Homepage DOM height at 390px | 111,312px (all 782 rows open) | 14,617px; `全部题目（782）` is a native `<details>` |
| Question repeated | breadcrumb + `h1` + `题目` body | breadcrumb `本题`, one `h1`, no duplicate section |
| Mobile header tap width | 31px | 44px on 公司/搜索/实验/繁體/主题; `目录` removed because logo is home |
| Theme affordance | `N` / `D` | `☾` / `☀`, aria-label switches with state |
| Helper text | 12.16px | 13.76px |
| Meta copy | `1 家公司出现` | `出现于 1 家公司` |

## Verified

- 390px: `documentElement.scrollWidth = 390`; 360px also no overflow.
- Header at 390px: 5 visible controls, all 44px wide, right edge 376.
- Homepage search still works while collapsed: query `LoRA` opens the index, shows `8 / 782 题`.
- Focus: keyboard Tab produces a visible 2px blueprint outline.
- Contrast (computed, WCAG): h1 6.94:1; h2 5.10:1; body 8.46:1; pagination 16.62:1; skip link 5.23:1.
- 119 figure pages at 390px: 0 clipped labels, 0 overlaps, 0 horizontal scroll; minimum rendered type 12.2px.
- 129/129 figures valid; 360-page h1/link gates pass.

## Remaining

- 26 figures still exceed 15 labels; worst `t2q9` (26), `t1q2` (25), `t1q5`/`t6q8` (24). Content-dense tables/token ladders; not yet reduced.
- 13 figures still lack one accent focus.
- Screenshot inspection was blocked by the image provider's PII guard; verification above is computed from DOM/CSS geometry, not a visual opinion.

## Reviewer round 2

Reviewer verdict: pass with residuals. The five named residuals were actioned:

| Reviewer finding | Action | Verification |
|---|---|---|
| Detail-page headings smaller than body | `h2.iv-label` 17px/600; answer `h3` 18px/600; company note `h2` 16px | computed at 390: 17 / 18 / 17 body |
| Sub-12px metadata | raised row meta, tags, pager labels, q-answer summaries, spec `dt`, qfig node captions | six page types: 0 leaf text <12px |
| Answer collapsed 3–5 times | first short answer now `open`; other sections stay closed | `details.iv-answer` open=true on `/q/t4q4.html` |
| Search action below hero | utility hero hides stats on mobile, h1 44px; input top moved 613→356px | `#searchInput` at 356 on 390px |
| 繁體 unreachable on mobile | selector corrected so the language switch is not hidden with `目录`; 繁體 is 44px and links `hant/index.html` | `/`, `/hant/index.html`, `/hant/q/t4q4.html` all expose 44px switch |

No horizontal overflow at 360/390; heading levels never skip; one `h1` per page; keyboard focus outline remains.
