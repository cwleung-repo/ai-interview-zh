#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate knowledge/full/*.json (long-form layer) against knowledge/t*.json.

Checks: every general qid covered exactly once, 3-5 sections, section titles and
paragraph lengths, 2-3 follow-ups with question+answer, no duplicated paragraph
inside one entry, Simplified Chinese, no placeholder text.
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TRAD = set("這為與個資訓練麼應該時間開關點線網數學錯誤題問說講讓對從會還進運過實現發佈裡來兒頭沒們專業務員動態認識讀寫聽話語聲處場難簡單確認檢測據庫標準設計團隊產價觀")
PLACE = ("TODO", "TBD", "暂无", "待补", "参见上文")


def main() -> int:
    base = {}
    for f in sorted((ROOT / "knowledge").glob("t*.json")):
        base.update(json.loads(f.read_text(encoding="utf-8")))
    full = {}
    for f in sorted((ROOT / "knowledge" / "full").glob("t*.json")):
        full.update(json.loads(f.read_text(encoding="utf-8")))

    missing = [k for k in base if k not in full]
    extra = [k for k in full if k not in base]
    problems = []
    dups = []
    for k in base:
        v = full.get(k)
        if not v:
            continue
        secs = v.get("full") or []
        if not (3 <= len(secs) <= 5):
            problems.append((k, f"full sections {len(secs)}"))
        paras = []
        for s in secs:
            h, p = str(s.get("h", "")).strip(), str(s.get("p", "")).strip()
            if not h or not p:
                problems.append((k, "empty section"))
            if len(h) > 20:
                problems.append((k, f"long section title {len(h)}"))
            if not (100 <= len(p) <= 320):
                problems.append((k, f"paragraph length {len(p)}"))
            paras.append(p[:40])
            if any(bad in p for bad in PLACE):
                problems.append((k, "placeholder"))
            tr = [c for c in (h + p) if c in TRAD]
            if len(tr) >= 3:
                problems.append((k, "Traditional: " + "".join(sorted(set(tr))[:6])))
        c = Counter(paras)
        for prefix, n in c.items():
            if n > 1:
                dups.append((k, prefix))
        fu = v.get("followups") or []
        if not (2 <= len(fu) <= 3):
            problems.append((k, f"followups {len(fu)}"))
        for f in fu:
            if not str(f.get("q", "")).strip() or not str(f.get("a", "")).strip():
                problems.append((k, "empty followup"))
            elif len(str(f["a"])) > 220:
                problems.append((k, f"followup answer {len(str(f['a']))}"))
            else:
                a = str(f["a"])
                if len(a) > 40 and a.count(a[:20]) > 1:
                    problems.append((k, "self-repeating followup answer"))
        for w in v.get("wrong") or []:
            w = str(w)
            if len(w) > 40 and w.count(w[:20]) > 1:
                problems.append((k, "self-repeating wrong claim"))
        if v.get("wrong") and len(v["wrong"]) > 2:
            problems.append((k, "wrong >2"))

    print(f"full keys: {len(full)} / {len(base)}  missing {len(missing)}  extra {len(extra)}")
    for k in missing[:10]:
        print("  missing", k)
    for k in extra[:10]:
        print("  extra", k)
    print(f"structural problems: {len(problems)}")
    for k, why in problems[:30]:
        print(f"  {k}: {why}")
    print(f"duplicate paragraphs inside an entry: {len(dups)}")
    for k, p in dups[:10]:
        print(f"  {k}: {p}")
    ok = not (missing or extra or problems or dups)
    print("OK" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
