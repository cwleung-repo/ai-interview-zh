"""Static intuitive figures for every question page.

No controls, no JS, no computed experiment. Each figure is a labelled mechanism
diagram derived from the question's topic and its answer section headings.
"""
from __future__ import annotations

import html
import re
from types import SimpleNamespace


def esc(s: str) -> str:
    return html.escape(str(s), quote=False)


def _clip(s: str, n: int = 28) -> str:
    s = re.sub(r"\s+", " ", str(s)).strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def _headings(q) -> list[str]:
    out = []
    for sec in (q.know or {}).get("full", []) or []:
        h = sec.get("h") if isinstance(sec, dict) else None
        if h:
            out.append(_clip(h, 22))
    return out[:7]


def _flow(nodes: list[str], accent: int = -1, note: str = "") -> str:
    parts = []
    for i, n in enumerate(nodes):
        cls = "dg-node is-accent" if i == accent else "dg-node"
        parts.append(f'<div class="{cls}"><b>{i + 1:02d}</b>{esc(n)}</div>')
        if i < len(nodes) - 1:
            parts.append('<div class="dg-arrow" aria-hidden="true"></div>')
    body = '<div class="dg-flow">' + "".join(parts) + "</div>"
    if note:
        body += f'<p class="dg-note">{esc(note)}</p>'
    return body


def _matrix() -> str:
    rows = []
    rows.append('<div class="dg-axis"></div>' + "".join(
        f'<div class="dg-axis">K{j + 1}</div>' for j in range(6)
    ))
    for i in range(6):
        rows.append(f'<div class="dg-axis">Q{i + 1}</div>')
        for j in range(6):
            cls = "dg-cell is-on" if j <= i else "dg-cell"
            rows.append(f'<div class="{cls}"></div>')
    return (
        '<div class="dg-matrix" role="img" aria-label="因果注意力矩阵：行是 query，列是 key，右上三角被 mask">'
        + "".join(rows)
        + "</div>"
        + '<p class="dg-note">行 = query，列 = key；右上三角是未来 token，因果掩码把它压成 0。缩放 1/√d_k 控制 softmax 的锐度。</p>'
    )


def _stack(items: list[tuple[str, int, str]]) -> str:
    rows = []
    for i, (label, width, note) in enumerate(items):
        rows.append(
            f'<div class="dg-bar"><span>{esc(label)}</span>'
            f'<i class="{"b" + str(i + 1) if i else ""}" style="width:{width}%"></i>'
            f'<em>{esc(note)}</em></div>'
        )
    return '<div class="dg-stack" role="img" aria-label="显存构成">' + "".join(rows) + "</div>"


def _lanes(items: list[tuple[str, int]]) -> str:
    return '<div class="dg-lanes" role="img" aria-label="阶段预算">' + "".join(
        f'<div class="dg-lane"><span>{esc(a)}</span><i style="width:{b}%"></i></div>' for a, b in items
    ) + "</div>"


def _loop(nodes: list[str], note: str) -> str:
    return (
        '<div class="dg-loop" role="img" aria-label="Agent 循环">'
        + "".join(f'<div class="dg-node"><b>{i + 1:02d}</b>{esc(n)}</div>' for i, n in enumerate(nodes[:6]))
        + "</div>"
        + f'<p class="dg-note">{esc(note)}</p>'
    )


def _caption(q) -> str:
    short = (q.know or {}).get("short", "")
    return _clip(short, 220)


def figure(q, root: str = "../") -> str:
    """Return one static figure for a question page."""
    tid = q.topic_id
    headings = _headings(q)
    cap = _caption(q)
    note = ""
    accent = -1

    if tid == "t0":
        body = _matrix()
        # customise the surrounding explanation with this question's sections
        if headings:
            body += f'<p class="dg-note">本题拆成：{esc(" · ".join(headings))}</p>'
        title = "注意力在做什么"
        sub = "一行 query 对所有 key 打分，softmax 后加权求和；右上角是未来 token 的 mask。"
    elif tid == "t1":
        body = _stack([
            ("权重", 72, "bf16"),
            ("KV cache", 38, "随上下文"),
            ("激活", 22, "batch"),
            ("碎片", 9, "预留"),
        ]) + _lanes([("prefill", 55), ("decode", 100)])
        if headings:
            body += f'<p class="dg-note">本题拆成：{esc(" · ".join(headings))}</p>'
        title = "显存与两个阶段"
        sub = "prefill 一次并行吃 prompt（算力受限）；decode 每步只出一个 token，主要等显存带宽。"
    elif tid == "t2":
        nodes = headings if 4 <= len(headings) <= 7 else ["文档", "分块", "索引", "检索", "重排", "生成"]
        body = _flow(nodes, accent=min(3, len(nodes) - 1), note="ACL 过滤必须在检索前发生；否则越权片段会进入上下文。")
        title = "检索链路"
        sub = "文档先切块再进索引；查询走召回、过滤、重排，最后才拼上下文。"
    elif tid == "t3":
        nodes = headings if 4 <= len(headings) <= 6 else ["请求", "计划", "工具", "观察", "校验", "回答"]
        body = _loop(nodes, "循环直到终止条件；步数、成本或校验失败都能让循环停下。")
        title = "Agent 循环"
        sub = "模型决定下一步动作，工具返回观察，结果再回到模型；没有终止条件就会一直烧钱。"
    elif tid == "t4":
        if q.id == "t4q2":
            body = _flow(["同一 prompt", "G 条采样", "组内奖励", "均值 / std", "优势", "策略更新"], accent=4,
                         note="GRPO 用组内均值做 baseline，不再训练 critic；G 太小，均值和方差都会抖。")
            title = "GRPO 的组内比较"
            sub = "一道题采样 G 个回答，奖励减组均值再除以 std，得到每个回答的优势。"
        else:
            nodes = ["预训练", "SFT", "奖励模型", "偏好优化", "KL 约束"] if q.id == "t4q0" else ["数据", "模型", "奖励", "更新", "约束"]
            body = _flow(nodes, accent=3, note="偏好优化只动最后一段；KL 约束把策略拉在参考模型附近。")
            title = "后训练链路"
            sub = "预训练学知识，SFT 学格式，偏好优化学取舍；每一步解决的是不同问题。"
    elif tid == "t5":
        body = _flow(["评估集", "模型输出", "judge / 指标", "置信区间", "门禁"], accent=3,
                     note="样本越少，区间越宽；没有区间的分数不能用来决定上线。")
        title = "评估链路"
        sub = "先定义样本与指标，再看区间和门禁；单次分数不是结论。"
    elif tid == "t6":
        body = _flow(["输入", "输入过滤", "模型", "输出过滤", "用户"], accent=2,
                     note="每一层都只能降低概率；层数不是安全证明，相关失败会一起漏。")
        title = "护栏分层"
        sub = "输入和输出都要过滤；工具权限与数据边界是另一条独立防线。"
    elif tid == "t7":
        body = _flow(["麦克风", "VAD", "ASR", "LLM", "TTS", "扬声器"], accent=2,
                     note="VAD 尾点常是最大延迟项；打断要求 TTS 能立刻停。")
        title = "语音链路"
        sub = "声音先过 VAD 和 ASR，再进模型，最后 TTS 出声；每一段都加延迟。"
    elif tid == "t8":
        nodes = headings if 4 <= len(headings) <= 6 else ["客户端", "网关", "检索", "模型", "工具", "响应"]
        body = _flow(nodes, accent=2, note="把权限、缓存、限流、故障转移画在同一条链路上，才能看出瓶颈。")
        title = "系统链路"
        sub = "请求从入口进来，经过检索与模型，再带着引用和审计出去。"
    elif tid == "t9":
        body = _flow(["输入", "数据结构", "操作", "状态", "输出"], accent=2,
                     note="先画状态和不变量，再写代码；边界条件就是图上的分叉。")
        title = "代码里的状态"
        sub = "把输入、状态变化和输出画出来，再决定数据结构与复杂度。"
    else:
        body = _flow(["输入", "机制", "输出"], accent=1)
        title = "机制图示"
        sub = "把这道题的机制画成一张图。"

    return f'''<figure class="qfig">
<h2 class="iv-label">图示</h2>
<p class="qfig-sub">{esc(sub)}</p>
<div class="qfig-stage">{body}</div>
<figcaption><b>{esc(title)}。</b>{esc(cap)}</figcaption>
</figure>'''


def topic_figure(t: dict) -> str:
    fake = SimpleNamespace(topic_id=t["id"], id="topic-" + t["id"], know={"short": t.get("desc", ""), "full": []})
    return figure(fake)
