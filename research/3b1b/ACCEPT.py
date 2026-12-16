#!/usr/bin/env python3
"""Lint a 3B1B-research report. Usage: ACCEPT.py file.md"""
import re, sys, pathlib

def check(path):
    text = pathlib.Path(path).read_text(encoding="utf-8")
    issues = []
    for h in ("## 结论", "## 规则", "## 对静态 SVG 的动作", "## 来源"):
        if h not in text:
            issues.append(f"missing heading {h}")
    rules = len(re.findall(r"规则 R\d+", text))
    if rules < 6:
        issues.append(f"rules {rules} < 6")
    actions = text.split("## 对静态 SVG 的动作", 1)[-1].split("## 来源", 1)[0]
    if len(re.findall(r"(?:- |### [A-Z]\.)", actions)) < 5:
        issues.append("actions < 5")
    sources = text.split("## 来源", 1)[-1]
    urls = set(re.findall(r"https?://[^\s)）]+", sources))
    if len(urls) < 5:
        issues.append(f"distinct sources {len(urls)} < 5")
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    if len(text) < 700:
        issues.append(f"chars {len(text)} < 700")
    if cjk < 200:
        issues.append(f"CJK {cjk} < 200")
    if not re.search(r"\b(PASS|ISSUES|BLOCKED)\b", text):
        issues.append("no verdict token")
    return issues

if __name__ == "__main__":
    issues = check(sys.argv[1])
    print(("PASS" if not issues else "ISSUES") + (": " + "; ".join(issues) if issues else ""))
    sys.exit(0 if not issues else 1)
