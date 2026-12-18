# TASTE — how a figure is built here

Locked direction: **Distill grammar + one intuitive direct action, no parameter sliders**.
A figure is an argument, not a dashboard.

## One sentence
One claim, one coordinate system, one accent, one annotation, one caption that says **what to change and what to notice**.

## Anatomy
1. **Claim title** — states the result, with the number. `MLA 把每 token 缓存从 64 KB 压到 1.1 KB`, not `KV 缓存图`.
2. **Chart stage** — SVG only for quantities: baseline, axis lines, 3–5 ticks, unit labels; direct labels at the marks.
3. **One accent** — blue for the focal series; brown only for a genuine second dimension; everything else ink/mute.
4. **One annotation** — a short leader line and `−98%`, `×392`, `30 条下限`, or `越权 3 条`. No annotation-free charts.
5. **Caption below** — imperative: `拖动 r，看 …；再切到 q/k/v/o，看 …`. Never a disclaimer pretending to be a caption.
6. **One direct action minimum** — click a mark, node, or preset that reveals/compares; no range sliders. The figure must still read without interacting. Dead clicks are defects.

## Typography and colour
- Article: serif (`Source Serif 4 / Songti / Georgia`), 18–19px, 1.65 line height.
- Chart labels: sans, 12–14px; axes 10–11px; tabular numerals.
- Paper `#fafaf5`; ink `#1a1a1a`; mute `#6b6b69`; accent `#3553ff`; secondary `#8a5a2b`; error `#b0344d`.
- No gradients, drop shadows, rounded cards, pills, KPI tiles, or fake 3D.

## Geometry rules
- A quantity comparison is **shared axes + baseline + lengths**, never equal nested rectangles.
- A distribution is a bar/dot plot on a probability axis; never eight equal boxes with percentages glued on.
- A process is a directed graph or a step timeline with labelled stages; never a list of six equal rows.
- A page layout is a page diagram with numbered reading order; an axis appears only when a quantity exists.

## Acceptance gate
For every question page:
- `.qviz-stage` contains `<svg>` (except a genuinely structural page diagram).
- ≥1 axis line, ≥3 numeric ticks and a unit label on any quantity chart.
- ≥1 direct label at a mark and exactly one pointed annotation.
- A claim title with a number; an imperative caption naming the control.
- One accent + at most one secondary hue.
- 390px and 1280px: `scrollWidth === viewport`, no clipped text, no overlap.
- Every direct action changes the highlighted mark and at least one readout; no range sliders on question figures.

## Reject list
- HTML `div` bars, card grids, status-row lists, KPI tiles, legends that repeat direct labels.
- `0.00 / 0% / 1 / 全量 / 请求` as a figure title.
- Placeholder caption `拖动控件，图上的量会重算。`
- A range slider as the only way to understand a quantity.
- A shared engine reused on materially different questions without changing its x-axis and controlled variable.

## Calibration goal lock (2026-12-17)

**Goal:** rebuild the 10 longest-answer question pages in Traditional Chinese, each with one bespoke schematic chosen by its concept, not a template. No figure on questions with no natural spatial structure. A figure must be readable without its caption. Click-to-focus is the default interaction; no range sliders. Preserve technical conclusions and numbers while rewriting the answer.

**Calibration qids:** `t8q0`, `t4q1`, `t0q0`, `t4q2`, `t8q9`, `t4q0`, `t4q4`, `t2q0`, `t0q1`, `t4q5`.

**Boundary:** only these 10 hant question pages; do not touch index, topic pages, labs, company pages, search, about, or the other 109 questions. Shared `qviz` shell may change because the final 119 will use it.

**Done:** each of the 10 has a bespoke figure that passes the owner's subjective read; a page with no natural structure is explicitly left without a figure. Progress and acceptance state are appended here. Local commits only; no push before the owner approves.

**Budgets/stop rule:** no time cap; iterate until the owner approves. A failed figure is replaced, not polished indefinitely.

**Reporting:** this section plus per-qid rows below; preview links are handed over in chat.

This file is the taste. If a proposed visual breaks one line here, it is not ready.

## Calibration status

| qid | bespoke figure | status |
|---|---|---|
| t0q0 | 6×6 真 softmax 矩陣 + Q·K/√d_k → softmax → 加權 V | rebuilt; 390/1280 clean; awaiting owner approval |
| t0q1 | 每層 × 每 token 的 K/V + 320 KiB/token、10 GiB@32k | rebuilt; 390/1280 clean; awaiting owner approval |
| t2q0 | H1→H2→4 個葉子；只有葉子切塊 | rebuilt; 390/1280 clean; awaiting owner approval |
| t4q0 | 同一 token strip：8/8、4/8、0/8 監督 | rebuilt; 390/1280 clean; awaiting owner approval |
| t4q1 | DPO Δ 平面：y=x−0.10 邊界與梯度權重 | rebuilt; 390/1280 clean; awaiting owner approval |
| t4q2 | GRPO Â=(r−μ)/σ，4 對 2 錯，正負優勢分軌 | rebuilt; 390/1280 clean; awaiting owner approval |
| t4q4 | NF4 真正 16 個等機率質量分位電平 | rebuilt; 390/1280 clean; awaiting owner approval |
| t4q5 | 全量 / LoRA / Prefix / Prompt 的參數位置 | rebuilt; 390/1280 clean; awaiting owner approval |
| t8q0 | 兩條管道：入庫寫 ACL；查詢先過閘門 | rebuilt; 390/1280 clean; awaiting owner approval |
| t8q9 | 請求 / CDN 靜態支線 / SSE 回程 / WS 雙工 | rebuilt; 390/1280 clean; awaiting owner approval |

## 119 build progress (2026-12-17)

- Wave 1: `t0q7, t0q11, t1q0, t1q1, t1q3, t1q5, t1q7, t1q8, t1q9` integrated and 390/1280 audited; 0 sliders, 0 text overlap/overflow.
- Wave 2: `t1q12, t1q14, t2q1, t2q3, t2q5, t3q1, t3q4, t3q9, t3q10` integrated; 390/1280 audited; fixed t2q1 header collision.
