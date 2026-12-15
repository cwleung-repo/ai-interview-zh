#!/usr/bin/env python3
"""Validate the independent per-question SVG figures."""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIZ = ROOT / "knowledge" / "viz"
CORPUS = json.loads((ROOT / "src" / "corpus.json").read_text(encoding="utf-8"))

qids = [f"t{t}q{i}" for t in range(10) for i in range(len(CORPUS["cross_topics"][t]["questions"]))]
topic_ids = [f"topic-t{t}" for t in range(10)]
required = qids + topic_ids
missing, bad, hashes = [], [], {}
for qid in required:
    f = VIZ / f"{qid}.json"
    if not f.exists():
        missing.append(qid)
        continue
    try:
        data = json.loads(f.read_text(encoding="utf-8"))
        svg = data.get("svg", "")
        if "<svg" not in svg or "viewBox" not in svg:
            bad.append((qid, "no svg/viewBox"))
            continue
        low = svg.lower()
        low = low.replace('xmlns="http://www.w3.org/2000/svg"', "")
        for token in ("<script", "http://", "https://", "<input", "<button", "@media"):
            if token in low:
                bad.append((qid, token))
        texts = len(re.findall(r"<text", svg))
        if texts < 3:
            bad.append((qid, f"only {texts} labels"))
        if not re.search(r'<text[^>]*font-size="1[6-9]"', svg):
            bad.append((qid, "no 16+ in-canvas title"))
        allowed_hex = {"#111111", "#ffffff", "#fff", "#6b6b6b", "#3553ff", "#b0344d", "#8a5a2b"}
        used_hex = set(re.findall(r'(?:fill|stroke)="(#[0-9a-fA-F]{3,6})"', svg))
        unknown_hex = sorted(used_hex - allowed_hex)
        if unknown_hex:
            bad.append((qid, "hardcoded palette: " + ",".join(unknown_hex)))
        h = hashlib.sha1(re.sub(r"\s+", "", svg).encode()).hexdigest()
        if h in hashes:
            bad.append((qid, "duplicate of " + hashes[h]))
        hashes[h] = qid
    except Exception as e:
        bad.append((qid, f"json: {e}"))

print(f"required: {len(required)}  found: {len(required) - len(missing)}  missing: {len(missing)}  bad: {len(bad)}")
if missing:
    print("MISSING:", " ".join(missing[:20]))
for row in bad[:20]:
    print("BAD:", row)
print("OK" if not missing and not bad else "CHECK ABOVE")
sys.exit(0 if not missing and not bad else 1)
