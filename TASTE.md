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

This file is the taste. If a proposed visual breaks one line here, it is not ready.
