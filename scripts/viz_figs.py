"""Static intuitive figures for every question page.

No controls, no JS, no computed experiment. Each figure is a labelled mechanism
diagram derived from the question's topic and its answer section headings.
"""
from __future__ import annotations

import html
import re
from types import SimpleNamespace
from pathlib import Path
import json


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


_ROOT = Path(__file__).resolve().parent.parent
_CUSTOM: dict[str, dict] = {}


def _custom(qid: str):
    if qid not in _CUSTOM:
        f = _ROOT / "knowledge" / "viz" / f"{qid}.json"
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            svg = str(data.get("svg", ""))
            probe = svg.lower().replace('xmlns="http://www.w3.org/2000/svg"', "")
            if "<svg" not in svg or "<script" in probe or "http://" in probe or "https://" in probe:
                data = None
            _CUSTOM[qid] = data
        except Exception:
            _CUSTOM[qid] = None
    return _CUSTOM[qid]


def _tidy_svg(svg: str) -> str:
    """Drop long bottom-band prose that duplicates the figcaption."""
    def repl(m):
        attrs, txt = m.group(1), m.group(2)
        if "transform" in attrs:
            return m.group(0)
        ym = re.search(r'y="([0-9.]+)"', attrs)
        if not ym:
            return m.group(0)
        y = float(ym.group(1))
        plain = re.sub(r"<[^>]+>", "", txt)
        if y >= 168 and len(plain.strip()) >= 18:
            return ""
        return m.group(0)
    return re.sub(r"<text([^>]*)>(.*?)</text>", repl, svg, flags=re.S)


def _custom_figure(qid: str):
    data = _custom(qid)
    if not data:
        return ""
    return f"""<figure class="qfig qfig-custom qfig-poster">
<h2 class="iv-label">结论图</h2>
<div class="qfig-stage">{_tidy_svg(data.get("svg", ""))}</div>
<figcaption><b>{esc(data.get("title", "机制图示"))}。</b>{esc(data.get("caption", ""))}</figcaption>
</figure>"""


def _wrap(title: str, sub: str, body: str, cap: str) -> str:
    return f'''<figure class="qfig">
<h2 class="iv-label">图示</h2>
<p class="qfig-sub">{esc(sub)}</p>
<div class="qfig-stage">{body}</div>
<figcaption><b>{esc(title)}。</b>{esc(cap)}</figcaption>
</figure>'''


def figure(q, root: str = "../") -> str:
    """Return one static figure for a question page."""
    custom = _custom_figure(q.id)
    if custom:
        return custom
    tid = q.topic_id
    headings = _headings(q)
    cap = _caption(q)
    note = ""
    accent = -1

    if q.id in ("t0q1", "t0q2", "t0q3"):
        body = _flow(["token 1", "写 K/V", "KV 缓存栈", "batch × 上下文", "显存"], accent=2,
                     note="每个 token 在每层、每个 KV 头都留一份 K/V；上下文和并发一起乘上去。")
        return _wrap("KV 缓存", "历史 token 的 K/V 不再重算，但要在显存里常驻。", body, cap)
    if q.id in ("t1q0", "t1q9"):
        body = _lanes([("带宽斜线", 100), ("算力平台", 62), ("ridge 点", 18)]) + _flow(["小 batch", "带宽受限", "大 batch", "算力受限"], accent=1, note="roofline 的交点就是 ridge；左边加 batch 涨得快，右边加 batch 只涨算力。")
        return _wrap("Roofline", "横轴算术强度，纵轴 token/s；先看卡在斜线还是平台。", body, cap)
    if q.id in ("t4q8", "t1q7", "t4q4"):
        body = _stack([("权重", 78, "bf16 / 4-bit"), ("KV", 34, "随上下文"), ("激活", 20, "batch"), ("优化器", 54, "仅训练"), ("碎片", 10, "预留")])
        return _wrap("显存构成", "先把权重、KV、激活、优化器分开算，再决定量化或卸载。", body, cap)
    if q.id == "t8q6":
        body = _flow(["数千张表", "schema 检索", "shortlist k", "SQL 生成", "执行校验"], accent=2,
                     note="全量 schema 塞不进上下文；先检索几十张候选表，再生成 SQL。")
        return _wrap("Text-to-SQL", "schema linking 决定上限，SQL 生成只是后半段。", body, cap)
    if q.id == "t2q8":
        body = _flow(["向量", "flat 精确", "HNSW 图", "IVF-PQ 桶", "recall / p99"], accent=2,
                     note="索引越省内存/越快，recall 越可能掉；flat 是质量上界，不是默认答案。")
        return _wrap("向量索引", "在 recall、延迟和内存之间选，不是在三种索引里选一个名字。", body, cap)
    if q.id == "t9q5":
        body = _loop(["get / put", "命中?", "移到头部", "淘汰尾部", "TTL 检查"], "哈希表 + 双向链表给 O(1)；TTL 是第二维状态。")
        return _wrap("LRU", "最近使用顺序就是数据结构本身。", body, cap)
    if q.id == "t9q6":
        body = _flow(["请求", "取 token", "桶空?", "等待/拒绝", "补充 token"], accent=2,
                     note="桶容量限制突发，补充速率限制长期平均；分布式要共享计数或接受近似。")
        return _wrap("令牌桶", "先看桶里有没有 token，再看补充速率。", body, cap)
    if q.id == "t5q0":
        body = _flow(["样本", "judge 打分", "位置/长度偏差", "校准", "人工对齐"], accent=2,
                     note="judge 分不是真值；位置偏差、长度偏差和分数刻度都要校正。")
        return _wrap("LLM-as-judge", "先证明 judge 与人工一致，再让它进评估。", body, cap)
    if q.id == "t0q5":
        body = _flow(["原始文本", "字符", "BPE merge", "token", "词表"], accent=2,
                     note="merge 从高频对开始；数字、代码、非拉丁文字常被切碎。")
        return _wrap("BPE 分词", "词表是 merge 的结果，不是语言理解。", body, cap)
    if q.id == "t0q6":
        body = _flow(["位置", "正弦/可学习", "RoPE 旋转", "相对位置", "外推"], accent=2,
                     note="RoPE 把位置写成旋转；外推靠插值/YaRN 改频率，不是免费加长度。")
        return _wrap("位置编码", "位置不是 token 的内容，是 attention 的相对几何。", body, cap)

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
    custom = _custom_figure("topic-" + t["id"])
    if custom:
        return custom
    fake = SimpleNamespace(topic_id=t["id"], id="topic-" + t["id"], know={"short": t.get("desc", ""), "full": []})
    return figure(fake)


def company_figure(c: dict) -> str:
    nodes = [s.get("name", "板块") for s in c.get("sections", [])][:7]
    if not nodes:
        nodes = ["公司专属题"]
    body = _flow(nodes, accent=0, note="按公开报道的板块分组；同一板块内的题共享背景，但不共享答案。")
    return _wrap(c.get("short", "公司"), "这家公司的专属题版面：先看板块，再进入具体题。", body,
                 f"{c.get('nq', 0)} 道公司专属题，覆盖 {c.get('ntopics', 0)} 个主题；不把公司内部流程写进图里。")


def index_figure() -> str:
    nodes = ["LLM 内部", "推理服务", "RAG", "Agent", "后训练", "评估", "安全", "多模态", "系统设计", "编码"]
    return _wrap("题库地图", "十个主题按依赖顺序排列：先机制，再服务、检索、Agent 与对齐。",
                 _flow(nodes, accent=4, note="从左边的基础机制往右读；每个主题页都有独立图示。"),
                 "782 道题分成 119 道通用题和 663 道公司专属题；先按主题建立骨架，再用公司页补场景。")


def about_figure() -> str:
    return _wrap("内容来源", "题目、原文链接和中文要点是三样东西，不能混成一条。",
                 _flow(["公开面经", "题目", "原文链接", "中文要点", "面试表达"], accent=3,
                       note="原文归原作者；中文要点是本站整理，不是官方答案。"),
                 "引用原文、标注整理、允许纠错，是这页的边界。")


def search_figure() -> str:
    return _wrap("搜索路径", "关键词只在本地过滤，不上传。",
                 _flow(["输入关键词", "本地索引", "题目结果", "主题 / 公司页"], accent=1,
                       note="结果指向题目页；从题目页再回到主题或公司页补上下文。"),
                 "搜索是入口，不是答案；最终仍要回到具体题目和来源。")


def companies_figure() -> str:
    return _wrap("公司索引", "按公司类别分组，每个公司页只写公开报道的岗位、板块和题。",
                 _flow(["公司", "类别", "板块", "专属题", "公司页"], accent=1,
                       note="类别不是公司内部组织；它只是本索引的浏览路径。"),
                 "先选公司，再进公司页；不要从公司名推断团队或面试轮次。")


def topic_figure(tid: str) -> str:
    """One static SVG per topic, reused as the interactive probe source."""
    fig = _custom_figure(f"topic-{tid}")
    if fig:
        return fig
    return _wrap("主题地图", "这个主题的题按依赖顺序排。",
                 _flow(["概念", "机制", "取舍", "失败模式"], accent=1), "")


def labs_figure() -> str:
    return _wrap("五个交互实验", "每个实验只改一个机制，拖参数看曲线怎么重算。",
                 _flow(["KV 缓存", "微调显存", "采样", "Roofline", "注意力"], accent=2,
                       note="实验之间不共享结论；先估算，再拖动验证。"),
                 "五个小工具覆盖推理、训练和采样；数字是估算，假设写在每个实验底部。")
