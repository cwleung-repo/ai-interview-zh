# Reference lock

**Canonical reference:** https://aiengineeringfromscratch.com/interviews
**Locked:** 2026-12-15
**Page set:** `/interviews` index, `/interviews/<category>` category page, `/interviews/<category>/<item>` item page, `style.css`, `interviews.css`.

## Acceptance deviations (deliberate)

- **Chinese typography:** body 18px/1.62, labels 15px/meta 14px, H1 44px desktop / 32px mobile. The reference’s 16/1.55 and 11.52px labels do not fit CJK glyph density.
- **Missing fields:** the corpus has no L1–L4 level, question type or minutes. Never invent them for parity; `park: needs-source`.
- **Company/topic pages:** keep folded answers rather than the reference’s pure link rows, because company questions have no individual item pages.
- **Visualisations:** five separate interactive labs (KV cache, fine-tuning memory, sampling, roofline, attention). Every question links to the lab index; question-level diagrams are a future format wave, not a current defect.
- **Accessibility:** keep darker `--ink-mute` and `--rule-strong` borders where the reference uses low-alpha rules, to hold ≥3:1 contrast.

## Change rule

A reference change voids every prior review wave. Re-lock this file, archive the old build, and do not merge findings earned against the previous reference. Format changes that exceed a conformance delta (≤2 builders, ≤80 lines) are gated by the user before implementation.

## Freezing a review wave

Run `./scripts/freeze.sh /tmp/frozen/<label>` after every build. It runs all gates, hashes `HEAD + scripts + knowledge + assets + src` into a 12-char `BUILD_ID`, copies the built site to the frozen directory, and writes `BUILD_ID` there. Every reviewer must cite that ID; findings against any other build are rejected as stale.
