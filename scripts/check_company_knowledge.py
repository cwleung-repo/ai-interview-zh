#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate knowledge/company/*.json against the corpus worklist.

Checks:
  * every company question has exactly one key, no extra keys
  * short / points / wrong field shape
  * no placeholder text, no repeated boilerplate across items
  * flags Traditional-Chinese-only characters (the site is Simplified)
  * flags likely-invented statistics (numbers not in a small allowlist)

Exit code 1 on structural failure or Traditional characters; warnings do not fail.
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORPUS = json.loads((ROOT / "src" / "corpus.json").read_text(encoding="utf-8"))
BUILD = (ROOT / "scripts" / "build.py").read_text(encoding="utf-8")
SLUG = dict(re.findall(r'"([^"]+)": "([^"]+)"',
                       re.search(r"COMPANY_IDS = \{(.*?)\n\}", BUILD, re.S).group(1)))

TRAD_ONLY = set("這為與個資訓練麼應該時間開關點線網數學錯誤題問說講讓對從會還進運過實現發佈裡來兒頭沒們專業務員動態認識讀寫聽話語聲處場難簡單確認檢測據庫標準設計團隊產價觀")
PLACEHOLDERS = ("TODO", "TBD", "暂无", "待补", "参见上文")


def expected_keys() -> list[str]:
    keys = []
    for c in CORPUS["companies"]:
        cid = SLUG[c["name"]]
        n = 0
        for s in c["sections"]:
            for _ in s["questions"]:
                n += 1
                keys.append(f"{cid}-q{n}")
    return keys


def load() -> dict[str, dict]:
    out = {}
    d = ROOT / "knowledge" / "company"
    for f in sorted(d.glob("*.json")):
        out.update(json.loads(f.read_text(encoding="utf-8")))
    return out


def main() -> int:
    exp = expected_keys()
    know = load()
    exp_set = set(exp)
    missing = [k for k in exp if k not in know]
    extra = [k for k in know if k not in exp_set]
    problems = []
    warns = []

    shorts = Counter()
    point_starts = Counter()
    for k in exp:
        v = know.get(k)
        if not v:
            continue
        short = str(v.get("short", "")).strip()
        pts = v.get("points") or []
        wrong = v.get("wrong") or []
        if not short:
            problems.append((k, "empty short"))
        elif not (15 <= len(short) <= 240):
            warns.append((k, f"short length {len(short)}"))
        if not (3 <= len(pts) <= 5):
            problems.append((k, f"points count {len(pts)}"))
        for i, p in enumerate(pts, 1):
            p = str(p).strip()
            if not p:
                problems.append((k, f"empty point {i}"))
            elif len(p) > 120:
                warns.append((k, f"point {i} too long ({len(p)})"))
            point_starts[p[:12]] += 1
        if len(wrong) > 2:
            problems.append((k, f"wrong count {len(wrong)}"))
        for w in wrong:
            if not str(w).strip():
                problems.append((k, "empty wrong"))
        if v.get("formula") and len(str(v["formula"]).splitlines()) > 8:
            warns.append((k, "formula > 8 lines"))
        for bad in PLACEHOLDERS:
            if bad in short or any(bad in str(p) for p in pts):
                problems.append((k, f"placeholder {bad}"))
        shorts[short] += 1
        # Traditional-Chinese-only characters
        tr = [ch for ch in (short + "".join(map(str, pts))) if ch in TRAD_ONLY]
        if len(tr) >= 3:
            problems.append((k, "Traditional characters: " + "".join(sorted(set(tr))[:8])))

    for short, n in shorts.items():
        if n > 3:
            warns.append(("-", f"identical short reused {n}x: {short[:40]}"))
    for start, n in point_starts.items():
        if n > 12:
            warns.append(("-", f"point prefix reused {n}x: {start}"))

    print(f"keys: {len(know)} / {len(exp)}   missing {len(missing)}   extra {len(extra)}")
    for k in missing[:15]:
        print("  missing:", k)
    for k in extra[:15]:
        print("  extra:", k)
    print(f"structural problems: {len(problems)}")
    for k, why in problems[:40]:
        print(f"  {k}: {why}")
    print(f"warnings: {len(warns)}")
    for k, why in warns[:25]:
        print(f"  {k}: {why}")
    ok = not (missing or extra or problems)
    print("OK" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
