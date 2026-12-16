# UI/UX review — HEAD 5379271, build cdec3a10cfde, live :8787

Browser: Chromium (fresh profile), 390×844, 360×844, 1280×900, DOM/CSS measured. No screenshot/vision pass (image provider PII-blocked). Build frozen for the run.

## Verdict

Pass with residuals. The big structural fixes from the 5959241 audit held: home is 14,617px (not 111k), the catalogue is a closed `<details>`, the question page has one `h1` and a `本题` crumb, no horizontal overflow at 360/390/1280, header controls are 44×44, focus-visible works, light-theme contrast passes. The remaining problems are typographic hierarchy (section labels smaller than body text), sub-12px metadata at scale, and the answer block being fully collapsed. Mobile is usable; desktop carries the same hierarchy defects but no layout break.

## Top 5 remaining defects

### 1. Heading hierarchy is inverted on detail pages — P1
Evidence (computed at 390):
- `/companies/anthropic.html`: `<h2 class="iv-label">` "覆盖岗位 / 公开报道的面试流程 / 另外还要准备" render at **12.16px**, below the 14px body and far below the 24px group h2s on the same page.
- `/q/t4q4.html`: the five answer sub-headings (`h3` "NF4 为什么有效" …) render at **12.5px** next to a **17px** `.iv-answer-body`; the `h2` "答案/追问/系统学习" are 15px, also below the answer body.
- Result: headings read as captions; scanning an expanded answer is harder than reading it.

Fix (exact):
```css
.iv-answer-body h3 { font-size: 1.0625rem; line-height: 1.4; color: var(--ink); }
main h2.iv-label { font-size: 1rem; }            /* was .9375rem, and 12.16px in the company block */
```
(or demote the three company intro `h2.iv-label` to `<p class="iv-label">` and keep one real h2).

### 2. Sub-12px metadata is widespread — P1
Evidence: 390px, computed `font-size`:
- `/`: **782** elements `.iv-row-meta` at **11.52px** (all catalogue rows).
- `/companies/anthropic.html`: **140** leaf text elements <12px (11.2–11.8px tags/labels).
- `/topics/t4.html`: **61** such elements; `/q/t4q4.html`: "展开参考答案" 11.8px.

Fix:
```css
.iv-row-meta { font-size: 0.8125rem; }   /* .72rem = 11.52px -> 13px; line 1657 */
.iv-tag, .iv-kicker { font-size: 0.75rem; }  /* floor 12px */
@media (max-width:640px){ .iv-label { font-size: 0.95rem; } }
```

### 3. `/q/t4q4.html` answer is collapsed three times — P1
Evidence: 7 `<details>`, all closed; "答案" h2 at top **885** (below the 844 first screen), then 展开简短答案 / 展开完整回答（5 节）/ 展开要点清单, then 3 separate 参考答案 toggles. A first-time reader must click 3–5 times before seeing any answer text; the short answer duplicates the first part of the long answer.

Fix: render the short answer open and keep the rest closed —
```html
<details class="iv-answer" open> … 展开简短答案 … </details>
```
`.iv-answer[open]` styling already exists; add `main .iv-answer:first-of-type > summary { background: var(--bg-surface-hover); }` so the open state is obvious.

### 4. `/search.html` first paint is a stats hero, not a search box — P2
Evidence at 390: `#searchInput` top **613px** (358×45), while the hero + 4 `.iv-stats` tiles consume the first ~550px; results heading `h2` is 15px. The page's only action sits in the last third of the first screen and the results heading is visually weaker than the hero.

Fix (scoped to the utility page):
```css
@media (max-width:640px){
  main .iv-hero:has(+ .iv-controls) { padding-block: 18px; }
  main .iv-hero:has(+ .iv-controls) .iv-stats { display: none; }
  .iv-controls { margin-top: 0; }
}
```
Keep the stats on desktop.

### 5. Traditional-Chinese route is unreachable on mobile — P2
Evidence: at 390 and 360 the visible header is logo + 公司 + 搜索 + 实验 + ☾; `繁體` (`.lang-switch`) has width 0, and the footer nav on `/`, `/q/t4q4.html`, `/search.html` contains 目录/公司/搜索/关于/仓库/英文原版 but **no** `hant/` link. The 360 header ends at x=346 with 14px slack, so re-adding it to the header would overflow.

Fix: add to the footer nav in the generator (all templates):
```html
<a href="hant/index.html" hreflang="zh-Hant" lang="zh-Hant">繁體</a>
```
and give footer links a real target in CSS: `.footer-links a { min-height: 44px; display: inline-flex; align-items: center; }`.

## Also observed (not in top 5)
- `/topics/t4.html` breadcrumb prints the full topic name while the `h1` repeats it (h1 text occurs twice in `<main>`); set the crumb to `主题` as `/q/` does with `本题`.
- Mobile scroll is still long but within the 20k budget: home 14,617px, company 13,019px (65 closed details), topic 4,287px, q 2,963px.
- Desktop `.iv-page` is 1,240px wide but the q text column is 754px at 14px (~54 CJK chars/line) — wide, not broken.
- Theme toggle click measured light-body-after-0.6s, but this is the known background-tab CSS-transition freeze; with `localStorage=dark` + reload the page is fully dark (`body #0a0d1a`, icon ☀, aria 切换到亮色主题, answer body #e8e6dc on #131830). No dark-theme defect reported.

## Keep-list (verified working)
- No horizontal overflow: `scrollWidth == innerWidth` at 360, 390 and 1280 on all six pages; no element crosses the right edge.
- Header: 4 visible controls at 390 and 360, all **44×44**, right edge 346 at 360; 目录/关于 hidden correctly (logo/footer cover them); `aria-current` present.
- Focus: real Tab lands on skip link with `outline: 2px solid #3553ff`, offset 2px; `:focus-visible` rules exist for links and chip inputs.
- Light contrast (computed WCAG): h1 6.94, h2 5.10, body 8.46, meta 8.46, footer 5.10, summary 15.38, answer body 15.38, header links 16.62 — all pass AA.
- Figure at 390: 348×226, scale 0.87, 10 labels, min rendered type **12.2px**, 0 clipped/overlapping labels.
- Catalogue discoverability: `全部题目（782）` is a closed `<details>` with "展开 ↓" affordance; typing `LoRA` auto-opens it and shows `8 / 782 题`.
- `/search.html` functions: `DPO` returns `9 条结果`, 9 rows, 358px-wide row links.
- Heading order: no level skips on any of the six pages; one `h1` per page.
