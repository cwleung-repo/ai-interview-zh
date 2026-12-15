# Figure audit — AI interview zh site (119 question pages + 10 topic pages)

Scope: `knowledge/viz/*.json` (129 files: t0q0–t9q11 = 119, topic-t0–t9 = 10), rendered site at localhost:8787, HEAD bb03384 / BUILD_ID bc6f34032525.
Method: structural parse of **all 129** SVGs (labels, font sizes/weights, accent counts, hard-coded fills, coordinates, captions) + Chromium DOM measurement at 390 px and 1000 px viewports on 16 pages (t6q6 t6q5 t9q7 t7q4 t4q7 t3q8 t5q8 t7q9 t3q3 t4q11 t8q5 t9q1 t0q5 t9q3 t8q7 t1q7). Screenshot inspection was blocked by the provider's image guard, so findings below are measured geometry/typography facts, not aesthetic guesses; each defect names a qid and a countable symptom.

## Overall verdict

**Structurally sound, typographically inconsistent.** The corpus is split into two generations. The 8 recently rebuilt figures (t6q6 t6q5 t9q7 t7q4 t4q7 t3q8 t5q8 t3q3 t4q11 t8q5) use the class palette (`ink/mute/accent/box/line`), 8–9 labels, and conclusion titles — they pass the DESIGN.md rules. The untouched earlier batch (t0q*, t8q*, t9q*) still carries: hard-coded `#111111` fills (invisible in dark theme), 17–27 labels, 14 px/400 titles, and `accent=0`.

Where geometry could be checked against its claim it usually **does** encode it honestly — t9q1's 132-unit GQA group spans exactly 4 Q heads above it ("组 = 4" is true), t6q5 pairs render/network/log into three rows as the caption claims, t0q11's four small multiples share one distribution baseline. The failures are not lying charts; they are **hierarchy and label-economy failures** that make the correct chart unreadable at a glance.

Scores (1–5, 5 best): truthfulness 4, archetype fit 4, label economy 2, hierarchy/contrast 2, arrow semantics 3, mobile legibility 2.

## Top 5 remaining defects

### 1. Dark theme erases 16 figures (contrast ≈1.1:1)
**Evidence:** 462 hard-coded `fill="#..."`/`stroke="#..."` attributes across 16 figures — t8q7 70, t9q0 59, t9q3 38, t9q1 39 (`fill="#111111"`, `fill="#6b6b6b"`, `stroke="#ffffff"`). `assets/site.css` dark theme sets `--bg:#0a0d1a`, `--ink:#e8e6dc`; #111111 on #0a0d1a is ~1.1:1, so all labels in t9q1/t9q3/t9q0/t8q7/t8q9/t9q2/t9q5 vanish when the theme toggle is on. Countable: `grep -c 'fill="#'` per file.
**Exact fix:** strip every presentation `fill`/`stroke`/`stroke-width` from those 16 SVGs and rely on classes — text `ink` (secondary `mute`), boxes `box`, rules `line`/`dash`, arrows `ink`. Keep `fill="none"` only on paths. Add a build check in `check_viz.py`: fail if `re.search(r'(fill|stroke)="#', svg)`.

### 2. Label budget blown in the old batch — 99/129 over 9 labels
**Evidence:** median 9, but 99 figures exceed the 9-label rule and 22 exceed 16. Worst: t9q1 27, t2q9 26, t1q2 25, t1q5 25, t0q5 24, t6q8 24, t5q3 23, t9q3 23. t9q1 spends 16 labels on `q0…q7` and `kv0…kv7`; t9q3 prints each merge cell. Rule 3 in DESIGN.md caps at 1 title + ≤4 groups.
**Exact fix:** t9q1 — delete `q0…q7`, replace `kv0…kv7` with the two existing group labels, keep `Q 8 头 / MHA 8KV / GQA 2KV / 组 = 4 / 一个 KV 头服务 4 个 Q 头` → 9 labels, no geometry change. t9q3 — collapse per-merge labels into 4 stage labels. General: any figure >9 labels, drop the per-element names first, keep group names.

### 3. No focal point — 17 figures have `accent` count 0
**Evidence:** accent=0 in t1q12, t2q11, t3q11, t3q2, t3q5, **t3q8**, t5q5, **t8q2**, **t8q7**, **t9q0**, t9q11, t9q5, t9q8, topic-t3/t4/t6/t8. t3q8 ("四类预算，触顶即停") draws four equal meters and no accent, so the "any one hitting the ceiling stops the run" claim has no visual landing point. t9q0 accents nothing in a mask/softmax chain.
**Exact fix:** promote exactly one element to `accent` — t3q8 the shared "任一触顶" node (the four meters stay `ink`); t9q0 the causal-mask triangle (or the softmax row) and demote the shape chain to `mute`. Add `check_viz.py` assertion `svg.count('class="accent"') >= 1` for every figure.

### 4. Mobile type below the 12 CSS px floor
**Evidence (measured, Chromium 390×844):** `.qfig svg` renders **332 px** wide → scale 0.83. A 14-unit label = **11.6 CSS px**; the 12-unit sublabels used in t6q5/t6q6 = **10.0 px**; t7q9's 10-unit axis note = **8.3 px**. Desktop (1000 px viewport) renders 560 px → 14-unit = 19.6 px, so the defect only exists under 640 px. 55 figures use 12-unit or smaller text.
**Exact fix:** change the viewBox from `0 0 400 260` to `0 0 360 234` for all figures (332 px render → 0.92 scale; 14-unit = 12.9 px, 12-unit = 11 px), or globally raise 12→14 and 10→12 with a `getBBox()` overflow re-check. t7q9's 10-unit labels must go to 12 minimum.

### 5. Half the corpus has no in-canvas title hierarchy
**Evidence:** 59/129 figures have their topmost text at **14 px / weight 400** — e.g. t0q0 "一行 query 对所有 key 打分", t0q1, t0q2, t0q11. The only bold element is the page's `<h2 class="iv-label">图示</h2>` outside the SVG, so inside the canvas the title competes with body labels at the same size. The newer batch correctly uses 16 px/700 (t7q4, t6q6, t9q7).
**Exact fix:** add `.qfig svg .fig-title { font-size:16px; font-weight:700 }` and put class `fig-title` on the first text element of those 59; or mechanically set `font-size="16" font-weight="700"` on the topmost text node during generation. Do not re-word — most titles are already conclusions; they only lack weight and size.

## Also found (not top 5)

- **t4q7 overrides the size cap:** inline `style="max-width:100%;height:auto"` beats `.qfig svg {max-width:560px}`, so it alone renders **742 px** at a 756 px viewport (scale 1.85) while every other figure is 560. Fix: drop the inline style and the `width`/`height` attributes; keep `viewBox`.
- **topic-t9 clips:** text at x=102 with ~311 units of width ends at x≈413 > 400 viewBox.
- **Captions over budget:** t3q9 274 chars, t2q7 205; rest median 98. Cut t3q9 to ≤150 (two sentences, cause + tradeoff).
- **Red dilution:** 69 figures use `red`; t7q9 uses red 6 times for categories, not errors — red is supposed to encode failure only (rule 11).
- **Arrow heads:** 49 figures contain connector lines with no `<polygon>` head; some are legitimate axes/rules, but any line touching a box edge needs a head or must become a plain rule — audit those individually.

## Keep-list (do not touch)

- **t7q4** — dual-track cascade vs native S2S, 9 labels, conclusion title, clean contrast; best archetype fit in the set.
- **t6q6** — three paths with deletion fan-out to index/cache/vector/backup; 9 labels, accent lands on the delete request.
- **t6q5** — six channels grouped into render/network/log rows; the row pairing is true to the caption (keep the 3 px boundary at x=170).
- **t3q3** — host/client/server containment, 8 labels, no box-in-box misuse.
- **t9q7** — bounded queue + backpressure loop, 9 labels, arrows have heads.
- **t4q11**, **t5q8**, **t8q5** — 8–9 labels, class palette, readable left-to-right causality.
- **t9q1 geometry** — the 8 Q / 2×132-unit KV grouping is quantitatively honest; only its labels and palette need work.
