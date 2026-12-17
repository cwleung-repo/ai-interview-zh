#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the Traditional Chinese (zh-Hant) edition as a mirror of site/ under site/hant/.

The Simplified build is the source of truth: build it first with scripts/build.py,
then run this script. It copies the whole tree, converts every text file with
OpenCC s2twp (Taiwan vocabulary), rewrites page-language attributes, adds a
language switch to both editions, and subsets the pixel font for the hant glyphs.

Idempotent: the hant tree is deleted and rebuilt on every run.
"""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

import opencc
from fontTools import subset as ftsubset

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "site"
OUT = SRC / "hant"
FONT_SRC = ROOT / "assets" / "fonts" / "source" / "fusion-pixel-zh_hans.woff2"
CONVERTER = opencc.OpenCC("s2twp")

TEXT_SUFFIXES = {".html", ".json", ".js", ".css", ".txt", ".xml", ".svg"}
LANG_RE = re.compile(r'<a class="lang-switch".*?</a>\n?')

# s2twp is aggressive with a few software terms; Taiwan UI wording is 權限/連接器.
HANT_FIXES = (
    ("許可權", "權限"),
    ("聯結器", "連接器"),
    ("投影后", "投影後"),
    ("60 天后", "60 天後"),
    ("出戏", "出戲"),
    ("影象", "影像"),
    ("實時", "即時"),
    ("反饋", "回饋"),
    ("例項", "實例"),
    ("網絡卡", "網路卡"),
    ("質量", "品質"),
    ("占上下文", "佔上下文"),
    ("采樣", "採樣"),
)


def copy_tree() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    for dirpath, dirnames, filenames in __import__("os").walk(SRC):
        if Path(dirpath) == SRC and "hant" in dirnames:
            dirnames.remove("hant")
        rel = Path(dirpath).relative_to(SRC)
        target = OUT / rel
        target.mkdir(parents=True, exist_ok=True)
        for name in filenames:
            src = Path(dirpath) / name
            dst = target / name
            shutil.copy2(src, dst)


def convert_tree() -> None:
    for path in sorted(OUT.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        text = path.read_text(encoding="utf-8")
        if path.suffix.lower() == ".html":
            text = LANG_RE.sub("", text, count=1)
            text = insert_switch(text, simplified_href(path.relative_to(OUT)), "简体", "zh-Hans")
            text = CONVERTER.convert(text)
            text = text.replace('lang="zh-CN"', 'lang="zh-Hant"')
            text = text.replace('"inLanguage": "zh-CN"', '"inLanguage": "zh-Hant"')
        elif path.suffix.lower() in {".json", ".js", ".css", ".txt", ".xml", ".svg"}:
            text = CONVERTER.convert(text)
        text = apply_hant_fixes(text)
        path.write_text(text, encoding="utf-8")


MASS_TERMS = ("機率質量", "等質量", "質量帶", "1/16 質量", "質量 1/16", "每帶質量", "質量分位")

def apply_hant_fixes(text: str) -> str:
    # Keep probability-mass wording; the generic 質量→品質 rule is for quality.
    tokens = {}
    for i, term in enumerate(MASS_TERMS):
        key = "\u0000MASS%d\u0000" % i
        tokens[key] = term
        text = text.replace(term, key)
    for old, new in HANT_FIXES:
        text = text.replace(old, new)
    for key, term in tokens.items():
        text = text.replace(key, term)
    return text


def simplified_href(rel: Path) -> str:
    """Link from a hant page back to its Simplified counterpart."""
    depth = len(rel.parts) - 1  # hant itself is one extra level
    return "../" * (depth + 1) + "/".join(rel.parts)


def hant_href(rel: Path) -> str:
    """Link from a Simplified page to its hant counterpart."""
    depth = len(rel.parts) - 1
    return "../" * depth + "hant/" + "/".join(rel.parts)


def insert_switch(html: str, href: str, label: str, hreflang: str) -> str:
    nav = html.find('<nav class="header-nav"')
    if nav == -1:
        return html
    about = html.find(">关于</a>", nav)
    if about == -1:
        return html
    end = about + len(">关于</a>")
    anchor = (f'<a class="lang-switch" href="{href}" hreflang="{hreflang}" '
              f'lang="{hreflang}">{label}</a>')
    return html[:end] + "\n" + anchor + html[end:]


def add_switches_to_simplified() -> int:
    count = 0
    for path in sorted(SRC.rglob("*.html")):
        if "hant" in path.parts:
            continue
        rel = path.relative_to(SRC)
        html = path.read_text(encoding="utf-8")
        if 'class="lang-switch"' in html:
            continue
        html = insert_switch(html, hant_href(rel), "繁體", "zh-Hant")
        path.write_text(html, encoding="utf-8")
        count += 1
    return count


def subset_font() -> int:
    chars = set()
    for f in OUT.rglob("*.html"):
        chars |= set(f.read_text(encoding="utf-8"))
    text = "".join(sorted(c for c in chars if c.isprintable() or c in "\n\t"))
    tmp = OUT / "assets" / "fonts" / "_chars-hant.txt"
    tmp.write_text(text, encoding="utf-8")
    out_font = OUT / "assets" / "fonts" / "fusion-pixel-zh.woff2"
    ftsubset.main([
        str(FONT_SRC),
        f"--text-file={tmp}",
        "--flavor=woff2",
        "--layout-features=*",
        f"--output-file={out_font}",
    ])
    tmp.unlink()
    return out_font.stat().st_size


def main() -> None:
    copy_tree()
    convert_tree()
    switched = add_switches_to_simplified()
    size = subset_font()
    meta = json.loads((OUT / "build-meta.json").read_text(encoding="utf-8"))
    meta["lang"] = "zh-Hant"
    (OUT / "build-meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    pages = len(list(OUT.rglob("*.html")))
    print(f"hant pages: {pages}")
    print(f"language switches added to simplified pages: {switched}")
    print(f"hant font subset: {size // 1024} KB")


if __name__ == "__main__":
    main()
