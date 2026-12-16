# 3B1B visual-language study — swarm brief

Repo under study: `/Users/derekleung/Documents/ai-interview-zh-site` (static 400×260 SVG figures on question pages). Do **not** edit the repo.

## Done predicate

Nine evidence reports exist, each with at least 6 decision rules, 5 verified source URLs, a `## 规则` section, a `## 对静态 SVG 的动作` section and a `## 来源` section; the parent then writes `DESIGN-3B1B.md` with 10 transferable rules and 5 concrete redraw prescriptions. A rule is only admissible if it can survive without motion, audio or a 16:9 player.

## What to study

3Blue1Brown's explanatory visual language, as evidenced by his videos, Manim source/docs and published writeups — not a vibe from memory. Extract *mechanisms*, not adjectives:
- camera moves, zoom, coordinate systems, object continuity
- colour as semantic identity and emphasis (dim, highlight, isolate)
- progressive disclosure and pacing; one conceptual change at a time
- geometry-first explanation (axes, vectors, curves, number lines, matrices) instead of labelled boxes
- annotation timing, LaTeX labels, units, direct labelling
- transforms that prove equivalence (morph A into B; ghost the previous state)
- negative space, framing and focal hierarchy
- what does *not* transfer to a static 400×260 reference figure

Each worker must cite real URLs it fetched (HTTP 200) and quote/describe a specific scene, code primitive or documented technique. No invented video timestamps. Where video transcripts are inaccessible, use Manim docs/source and published episode notes, and say so.

## Output contract

Write exactly one file, in this shape:

```
# <slice title>
## 结论
## 规则
- 规则 R1 ...（做法 / 理由 / 来源）
... at least 6
## 对静态 SVG 的动作
... at least 5 concrete 400×260 actions
## 来源
- https://...
... at least 5 distinct real URLs
```

Minimum 700 characters total, at least 200 CJK characters. No repo writes, no build, no git.
Verdict at the end: `PASS`, `ISSUES` (with evidence), or `BLOCKED`.

## Worker model

All children inherit `delegation.model: deepseek-v4.1-flash-eco`, `provider: opendesign`, `reasoning_effort: max`. No per-worker model race.
