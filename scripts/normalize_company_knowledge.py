#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Normalise knowledge/company/*.json produced by parallel authors.

* map common field-name variants onto short / points / wrong / formula
* turn a string into a one-item list where a list is required
* strip Markdown code fences from formula blocks
* trim whitespace, drop empty wrong items
* rewrite only when something changed
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "knowledge" / "company"

ALIASES = {
    "approach": "short", "answer": "short", "summary": "short", "brief": "short",
    "key_points": "points", "checkpoints": "points", "bullets": "points", "outline": "points",
    "traps": "wrong", "mistakes": "wrong", "pitfalls": "wrong", "common_wrong": "wrong",
    "code": "formula", "snippet": "formula", "complexity": "formula",
}


def clean(v):
    if isinstance(v, str):
        v = v.strip()
        if v.startswith("```"):
            v = re.sub(r"^```[^\n]*\n", "", v)
            v = re.sub(r"\n```$", "", v).strip()
        return v
    if isinstance(v, list):
        return [clean(x) for x in v if clean(x)]
    return v


def normalise_entry(v):
    """Return a canonical entry dict, or None if the shape is unrecognised."""
    if isinstance(v, list):
        if len(v) == 4:
            v = {"short": v[0], "points": v[1], "wrong": v[2], "formula": v[3]}
        elif len(v) == 3:
            v = {"short": v[0], "points": v[1], "wrong": v[2]}
        elif len(v) == 2:
            v = {"short": v[0], "points": v[1]}
        else:
            return None
    if not isinstance(v, dict):
        return None
    e = {ALIASES.get(fld, fld): val for fld, val in v.items()}
    if "short" not in e and "points" not in e:
        return None
    for fld in ("short", "formula"):
        if fld in e:
            e[fld] = clean(e[fld])
    for fld in ("points", "wrong"):
        if fld in e and isinstance(e[fld], str):
            e[fld] = [clean(e[fld])]
        elif fld in e:
            e[fld] = clean(e[fld])
    if isinstance(e.get("points"), list):
        e["points"] = [p for p in e["points"] if p]
    return {x: e[x] for x in ("short", "points", "wrong", "formula") if e.get(x)}


def main():
    changed = 0
    unreadable = 0
    for f in sorted(DIR.glob("*.json")):
        data = json.loads(f.read_text(encoding="utf-8"))
        new = {}
        for k, v in data.items():
            e = normalise_entry(v)
            if e is None:
                unreadable += 1
                e = v  # keep the original rather than silently dropping it
            new[k] = e
        if new != data:
            f.write_text(json.dumps(new, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            changed += 1
            print(f"normalised {f.name}: {len(new)} entries")
    print(f"files changed: {changed}, entries with unrecognised shape kept as-is: {unreadable}")


if __name__ == "__main__":
    main()
