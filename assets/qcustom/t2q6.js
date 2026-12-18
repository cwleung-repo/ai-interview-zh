/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 2D cosine-similarity embedding plane (schematic) illustrating Semantic Drift
 *   grounded strictly in knowledge/full/t2.json["t2q6"] (近邻不等于相关 / 成因 / 缓解与版本管理).
 * - Exact vector cosine computation from disclosed 2D angles (示意): cos(theta_q - theta_d)
 *   comparing True Answer (d+) vs High-Cosine Distractor (d-) across drift causes & hybrid rerank.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q6"] = function (k) {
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

  // Angles in degrees relative to Query vector q at 0 deg (示意几何)
  var CASES = [
    {
      id: "normal", label: "正常对齐", mobLab: "正常",
      aTrue: 14, aTrap: 46, rerankBoost: 0,
      trueLab: "真答案文档", trapLab: "困难负样本",
      causeD: "语料与模型分布一致：真答案落在最近邻区，困难负样本被推远。",
      causeM: ["语料与模型分布一致：", "真答案最近，干扰项距离足够远。"],
      fix: "基准状态：保留困难负样本回归集"
    },
    {
      id: "term", label: "领域术语混淆", mobLab: "术语漂移",
      aTrue: 39, aTrap: 16, rerankBoost: 0,
      trueLab: "业务真答案", trapLab: "通用词伪近邻",
      causeD: "专有术语被当成通用词：高分伪近邻抢占 Top-1，真答案掉出前排。",
      causeM: ["领域术语被当成通用词：", "高分伪近邻抢占 Top-1 导致误召回。"],
      fix: "实体扩展 + 领域困难负样本对比微调"
    },
    {
      id: "pool", label: "长文档平均池化", mobLab: "长文池化",
      aTrue: 44, aTrap: 21, rerankBoost: 0,
      trueLab: "5 主题均值文档", trapLab: "单主题宽泛页",
      causeD: "长文混杂五个主题，平均池化后向量偏离任一主题，检索呈随机性。",
      causeM: ["长文 5 主题平均成大杂烩向量：", "离每个主题都远，召回随机波动。"],
      fix: "按语义切块 + 限制单块主题数"
    },
    {
      id: "silent", label: "静默升级模型", mobLab: "静默换模",
      aTrue: 68, aTrap: 26, rerankBoost: 0,
      trueLab: "旧索引真答案", trapLab: "旧索引偶然近邻",
      causeD: "只升级查询侧模型未重建索引，新旧向量空间错位，相关性断崖下跌。",
      causeM: ["只升查询模型未重建旧索引：", "新旧向量空间错位，相关性骤降。"],
      fix: "双写影子索引 + 全量重嵌后切流量"
    },
    {
      id: "hybrid", label: "混合检索+重排", mobLab: "混检纠偏",
      aTrue: 39, aTrap: 16, rerankBoost: 0.24,
      trueLab: "词面+重排拉回", trapLab: "语义伪近邻降权",
      causeD: "向量仍漂移，但 BM25 精确词面与交叉重排加权后，把真答案拉回 Top-1。",
      causeM: ["短期止血：BM25 词面 + 重排纠偏，", "把漂移的真答案重新拉回 Top-1。"],
      fix: "短期混合检索+重排，中期分索引/微调"
    }
  ];

  var cur = 1; // start on drift so problem is immediately visible
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同漂移成因与纠偏方案，对比真答案与伪近邻的余弦相似度（示意）。";

  function cosDeg(deg) { return Math.cos(deg * Math.PI / 180); }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CASES[cur];

    var cosTrue = cosDeg(c.aTrue);
    var cosTrap = cosDeg(c.aTrap);
    var scoreTrue = Math.min(0.99, cosTrue + c.rerankBoost);
    var scoreTrap = c.rerankBoost > 0 ? Math.max(0.50, cosTrap - 0.14) : cosTrap;
    var hitTop1 = scoreTrue >= scoreTrap;
    var delta = scoreTrue - scoreTrap;

    var svg = k.svgBox("语义漂移：近邻不等于相关（示意向量空间）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "嵌入空间语义漂移成因与混合重排纠偏交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "近邻 ≠ 相关：语义漂移（示意）" : "近邻不等于相关：向量空间漂移与纠偏机制（示意）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "余弦由夹角算得；重排加权标为示意" : "相似度由单位圆夹角 cos θ 实算（示意）；对比真答案 d+ 与高分伪近邻 d−", 11.5, { fill: MUTE }));

    // Buttons (desktop 1 row of 5; mobile 3 + 2)
    var btnH = 32, gap = 6;
    CASES.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var row = idx < 3 ? 0 : 1;
        var col = idx < 3 ? idx : idx - 3;
        var cols = row === 0 ? 3 : 2;
        bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        bx = padX + col * (bw + gap);
        by = 54 + row * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 4) / 5;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobLab : item.label, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.label + "：真答案余弦 " + cosDeg(item.aTrue).toFixed(2)
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % CASES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + CASES.length - 1) % CASES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Main visual area: Left/Top = 2D vector fan from origin; Right/Bottom = Ranking comparison bar
    var panelY = mob ? 132 : 100;
    var leftW = mob ? (W - padX * 2) : 344;
    var leftH = mob ? 194 : 268;
    svg.appendChild(k.S("rect", { x: padX, y: panelY, width: leftW, height: leftH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, panelY + 20, "向量夹角平面（原点 O → 单位圆，示意）", 11.5, { "font-weight": 600, fill: INK }));

    var ox = padX + (mob ? 34 : 44);
    var oy = panelY + leftH - (mob ? 24 : 30);
    var R = mob ? 132 : 196;

    // Quarter arc & angle ticks
    var arcPath = "M " + (ox + R) + " " + oy + " A " + R + " " + R + " 0 0 0 " + ox + " " + (oy - R);
    svg.appendChild(k.S("path", { d: arcPath, fill: "none", stroke: RULE, "stroke-width": 1.2, "stroke-dasharray": "4,3" }));
    svg.appendChild(k.S("line", { x1: ox, y1: oy, x2: ox + R + 12, y2: oy, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(k.S("line", { x1: ox, y1: oy, x2: ox, y2: oy - R - 8, stroke: RULE, "stroke-width": 1 }));

    // Query vector q at 0 deg (horizontal right)
    svg.appendChild(k.S("line", { x1: ox, y1: oy, x2: ox + R, y2: oy, stroke: INK, "stroke-width": 2.4 }));
    svg.appendChild(k.S("circle", { cx: ox + R, cy: oy, r: 4.5, fill: INK }));
    svg.appendChild(T(ox + R - 4, oy + 16, "查询 q (0°)", 11.5, { "text-anchor": "end", "font-weight": 700, fill: INK }));

    // Draw vector helper
    function drawVec(deg, color, label, isDashed, labelDy) {
      var rad = deg * Math.PI / 180;
      var vx = ox + R * Math.cos(rad);
      var vy = oy - R * Math.sin(rad);
      svg.appendChild(k.S("line", {
        x1: ox, y1: oy, x2: vx, y2: vy,
        stroke: color, "stroke-width": 2.4,
        "stroke-dasharray": isDashed ? "5,3" : ""
      }));
      svg.appendChild(k.S("circle", { cx: vx, cy: vy, r: 5.5, fill: BG, stroke: color, "stroke-width": 2.2 }));
      var anchor = vx > padX + leftW - 95 ? "end" : "start";
      var tx = anchor === "end" ? vx - 8 : vx + 8;
      var ty = Math.max(panelY + 38, vy + (labelDy || 4));
      svg.appendChild(T(tx, ty, label + " " + deg + "°", 11.5, { "text-anchor": anchor, "font-weight": 700, fill: color }));
    }

    drawVec(c.aTrap, BROWN, "d−", false, c.aTrap < c.aTrue ? 4 : -8);
    drawVec(c.aTrue, BP, "d+", c.id === "silent", c.aTrue < c.aTrap ? 4 : -8);

    // Right / Bottom panel: Effective retrieval score & Top-1 verdict
    var rx = mob ? padX : (padX + leftW + 14);
    var ry = mob ? (panelY + leftH + 12) : panelY;
    var rW = mob ? (W - padX * 2) : (W - padX - rx);
    var rH = mob ? 142 : leftH;
    svg.appendChild(k.S("rect", { x: rx, y: ry, width: rW, height: rH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(rx + 12, ry + 21, c.rerankBoost > 0 ? "融合排序分（余弦 + 词面重排）" : "纯向量检索得分（cos θ）", 12, { "font-weight": 700, fill: INK }));

    var bL = rx + 12, bMaxW = rW - 24;
    var bar1Y = ry + 42, bar2Y = ry + (mob ? 86 : 114);
    var items = [
      { y: bar1Y, name: "d+ " + c.trueLab, score: scoreTrue, raw: cosTrue, col: BP },
      { y: bar2Y, name: "d− " + c.trapLab, score: scoreTrap, raw: cosTrap, col: BROWN }
    ];
    items.forEach(function (it) {
      svg.appendChild(T(bL, it.y, it.name, 11.5, { "font-weight": 600, fill: it.col }));
      svg.appendChild(T(bL + bMaxW, it.y, it.score.toFixed(2) + (c.rerankBoost > 0 ? "（原 " + it.raw.toFixed(2) + "）" : ""), 11.5, { "text-anchor": "end", "font-weight": 700, fill: it.col }));
      svg.appendChild(k.S("rect", { x: bL, y: it.y + 6, width: bMaxW, height: 14, rx: 3, fill: "var(--svg-track)" }));
      svg.appendChild(k.S("rect", { x: bL, y: it.y + 6, width: Math.max(4, it.score * bMaxW), height: 14, rx: 3, fill: it.col }));
    });

    // Verdict pill inside right panel (desktop) or below bars
    var vY = mob ? (ry + rH - 22) : (ry + 190);
    var vText = hitTop1 ? "Top-1 命中真答案（Δ = +" + delta.toFixed(2) + "）" : "Top-1 误召回伪近邻（Δ = " + delta.toFixed(2) + "）";
    if (!mob) {
      svg.appendChild(k.S("rect", { x: bL, y: vY, width: bMaxW, height: 34, rx: 6, fill: hitTop1 ? "var(--svg-tint-blue)" : "var(--svg-tint-brown-hi)", stroke: hitTop1 ? BP : BROWN, "stroke-width": 1.2 }));
      svg.appendChild(T(bL + bMaxW / 2, vY + 21, vText, 12, { "text-anchor": "middle", "font-weight": 700, fill: hitTop1 ? BP : BROWN }));
      svg.appendChild(T(bL, vY + 56, "建议：" + c.fix, 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(bL, vY + 8, vText, 11.5, { "font-weight": 700, fill: hitTop1 ? BP : BROWN }));
    }

    // Bottom takeaway strip
    var botY = mob ? (ry + rH + 12) : (panelY + leftH + 14);
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 21, c.causeM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 41, c.causeM[1], 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, botY + 28, "机制诊断：" + c.causeD, 12, { fill: INK }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("真答案 d+ 得分", scoreTrue.toFixed(3) + "（cos " + c.aTrue + "° = " + cosTrue.toFixed(3) + "）");
    k.addStat("伪近邻 d− 得分", scoreTrap.toFixed(3) + "（cos " + c.aTrap + "° = " + cosTrap.toFixed(3) + "）");
    k.addStat("排序间隔 Δ(d+ − d−)", (delta >= 0 ? "+" : "") + delta.toFixed(3) + " → " + (hitTop1 ? "Top-1 命中" : "Top-1 漂移"));
    k.note.textContent = "点选不同漂移成因或「混合检索+重排」：观察夹角增大如何把真答案挤出 Top-1，以及词面重排的纠偏效果。";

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
