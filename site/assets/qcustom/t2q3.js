/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RAG 2x2 Diagnostic Attribution Quadrant (Retrieval Recall × Generation Faithfulness)
 *   grounded strictly in knowledge/full/t2.json["t2q3"] (先把两段拆开 / 检索怎么标 / 生成看忠实度 / 线上补离线).
 * - Interactive 4-quadrant selector directly exposing the core diagnostic law:
 *   High Faithfulness + Low Correctness => Retrieval fault; High Recall + Low Faithfulness => Generation hallucination.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var QUADS = [
    {
      r: 0, c: 0, tag: "检索错了（最隐蔽）", sub: "忠实但答错", ok: false,
      fixLayer: "修检索层（切块/混合检索/困难负样本）",
      offline: "Recall@k ↓ · nDCG/MRR ↓ · 忠实度 ↑",
      online: "无答案率↑ / 追问率↑ / 引用点击后流失",
      descD: "答案忠实于引文但最终答错：几乎一定是检索没找回正确片段，狂改 Prompt 或换大模型毫无作用。",
      descM: ["忠实度高但正确性低 → 必是检索错了，", "狂改 Prompt 治标不治本，先修召回与排序。"]
    },
    {
      r: 0, c: 1, tag: "健康达标区", sub: "找得准且答得忠实", ok: true,
      fixLayer: "持续监控 + 线上行为信号防分布漂移",
      offline: "Recall@k ↑ · MRR ↑ · 主张核验忠实度 ↑",
      online: "盯引用点击率、追问率、拒答正确率分桶",
      descD: "两段均达标：离线用固定评分细则 + 交换顺序校准评委一致性，线上按 query 分桶盯追问率与点击率。",
      descM: ["检索与生成双达标；离线校准评委偏差，", "线上按 query 类型分桶监控追问与点击。"]
    },
    {
      r: 1, c: 0, tag: "双段失效（先修检索）", sub: "没找回还胡编", ok: false,
      fixLayer: "强制顺序：① 先修检索召回 → ② 再收紧生成拒答",
      offline: "Recall@k ↓ · 拒答正确率 ↓ · 主张支持率 ↓",
      online: "高差评 + 虚假引用点击后立刻中止会话",
      descD: "既没召回又编造流畅废话：切勿先调生成模型润色！必须先拉高 Recall@k，再要求无证据时明确拒答。",
      descM: ["检索漏召 + 模型胡编：必须先拉高 Recall@k，", "再要求无证据时拒答，绝不能用流畅度遮丑。"]
    },
    {
      r: 1, c: 1, tag: "生成幻觉 / 漏关键点", sub: "找回了却答歪", ok: false,
      fixLayer: "修生成层（主张级引用校验 / 压缩上下文噪声）",
      offline: "Recall@k ↑ · 主张级忠实度 ↓ · 完整性 ↓",
      online: "引用与正文矛盾，用户追问「原文没这么说」",
      descD: "正确片段已在上下文但模型忽视或编造：按主张逐条核验是否被所引片段支持，压缩无关 chunk 干扰。",
      descM: ["证据已在上下文里却答歪或脑补：", "把回答拆成主张逐条核验，并压缩无关片段。"]
    }
  ];

  var cur = 0; // start on "检索错了" (the exact signature rule in t2q3!)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 2×2 诊断象限，把端到端失败拆成「检索层」与「生成层」独立归因。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var q = QUADS[cur];

    var svg = k.svgBox("RAG 评估归因：拆开检索层与生成层的 2×2 诊断象限");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 评估检索召回与生成忠实度二维诊断象限交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "RAG 评估：先拆检索层与生成层" : "RAG 评估铁律：把端到端黑盒拆成「检索层 × 生成层」独立归因", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "点选象限定位该修哪一段与看什么指标" : "纵轴 = 生成忠实度（主张被所引片段支持），横轴 = 检索召回质量（Recall@k / MRR）", 11.5, { fill: MUTE }));

    // 2x2 Quadrant Grid
    var gTop = 64;
    var yLabW = mob ? 56 : 92;
    var gap = 10;
    var gridW = W - padX * 2 - yLabW;
    var cellW = (gridW - gap) / 2;
    var cellH = mob ? 104 : 96;

    // Y-axis labels
    svg.appendChild(T(padX + yLabW - 8, gTop + cellH / 2 + 4, mob ? "忠实高" : "生成忠实度高", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BP }));
    svg.appendChild(T(padX + yLabW - 8, gTop + cellH + gap + cellH / 2 + 4, mob ? "忠实低" : "生成忠实度低", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BROWN }));

    // X-axis headers at bottom of grid
    var xLabY = gTop + cellH * 2 + gap + 20;
    svg.appendChild(T(padX + yLabW + cellW / 2, xLabY, "检索召回低（Recall@k ↓）", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));
    svg.appendChild(T(padX + yLabW + cellW + gap + cellW / 2, xLabY, "检索召回高（Recall@k ↑）", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BP }));

    QUADS.forEach(function (item, idx) {
      var x = padX + yLabW + item.c * (cellW + gap);
      var y = gTop + item.r * (cellH + gap);
      var active = idx === cur;
      var baseCol = item.ok ? BP : BROWN;

      svg.appendChild(k.S("rect", {
        x: x, y: y, width: cellW, height: cellH, rx: 8,
        fill: active ? baseCol : (item.ok ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)"),
        stroke: active ? baseCol : (item.ok ? BP : RULE),
        "stroke-width": active ? 2.4 : 1.2
      }));
      svg.appendChild(T(x + cellW / 2, y + (mob ? 38 : 38), item.tag, mob ? 12 : 13.5, {
        "text-anchor": "middle", "font-weight": 700, fill: active ? "var(--on-accent)" : (item.ok ? BP : BROWN)
      }));
      svg.appendChild(T(x + cellW / 2, y + (mob ? 62 : 62), item.sub, 11.5, {
        "text-anchor": "middle", fill: active ? "var(--on-accent-soft)" : MUTE
      }));
      svg.appendChild(T(x + cellW / 2, y + (mob ? 84 : 82), item.ok ? "持续监控" : (item.c === 0 ? "优先修检索" : "优先修生成"), 11.5, {
        "text-anchor": "middle", "font-weight": 600, fill: active ? "var(--on-accent)" : INK
      }));

      var hit = k.S("rect", {
        x: x, y: y, width: cellW, height: cellH, rx: 8,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.tag + "（" + item.sub + "）：" + item.fixLayer
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        var nr = item.r, nc = item.c;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); return; }
        if (e.key === "ArrowRight") nc = 1 - nc;
        else if (e.key === "ArrowLeft") nc = 1 - nc;
        else if (e.key === "ArrowDown") nr = 1 - nr;
        else if (e.key === "ArrowUp") nr = 1 - nr;
        else return;
        e.preventDefault();
        cur = nr * 2 + nc;
        draw(true);
      });
      svg.appendChild(hit);
    });

    // Bottom detail panel
    var detY = xLabY + 14;
    var detH = H - detY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: detY, width: W - padX * 2, height: detH, rx: 8,
      fill: q.ok ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: q.ok ? BP : BROWN, "stroke-width": 1.3
    }));
    svg.appendChild(T(padX + 12, detY + 24, q.tag + "  →  " + (mob ? q.fixLayer.slice(0, 16) : q.fixLayer), 12, {
      "font-weight": 700, fill: q.ok ? BP : BROWN
    }));

    if (mob) {
      svg.appendChild(T(padX + 12, detY + 48, q.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, detY + 69, q.descM[1], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, detY + 95, "离线：" + q.offline, 11.5, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 12, detY + 118, "线上：" + q.online, 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, detY + 142, "评委校准：随机换序 + 人工标注算一致性。", 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, detY + 52, "诊断归因：" + q.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, detY + 80, "离线特征：" + q.offline + "  ｜  线上行为信号：" + q.online, 11.5, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 14, detY + 108, "评委防偏：固定评分细则、随机交换候选顺序、用人工子集算一致性，且跨版本不换裁判模型。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("优先修复层", q.fixLayer.split("（")[0]);
    k.addStat("离线指标特征", q.offline);
    k.addStat("线上补位信号", q.online.split(" / ")[0]);
    k.note.textContent = "点选或用方向键遍历 4 个象限：牢记「忠实高而正确低必是检索错」，先拆层定位再动手优化。";

    if (restoreFocus) {
      var el = svg.querySelector('[data-idx="' + cur + '"]');
      if (el) el.focus();
    }
  }

  draw(false);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(false); }
  });
};
