/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Accent & Code-Switching bucketed WER chart exposing how aggregate average WER masks
 *   severe worst-bucket failure across 4 progressive interventions, grounded in knowledge/full/t7.json["t7q6"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic bucket traffic shares summing to 1.00 (explicitly disclosed as 示意)
  var BUCKETS = [
    { nameD: "标准单语（60%）", nameM: "标准单语", w: 0.60 },
    { nameD: "中英专名切换（20%）", nameM: "语码切换", w: 0.20 },
    { nameD: "地域口音 A（12%）", nameM: "口音 A", w: 0.12 },
    { nameD: "重口音/远场 B（8%）", nameM: "重口音 B", w: 0.08 }
  ];

  // Schematic WER (%) per bucket across 4 interventions
  var STAGES = [
    {
      id: "base",
      shortM: "仅看均值基线",
      shortD: "基线：单语模型（只报均值）",
      wers: [5, 24, 28, 42],
      entRisk: "专名/金额常切碎（致命）",
      warn: true,
      descD: "单语流量占 60% 拉低了总体均值，完全掩盖重口音组与中英切换专名的严重崩坏。",
      descM1: "大比例单语流量拉低了总均值 WER，",
      descM2: "完全掩盖重口音与语码切换专名的崩坏。"
    },
    {
      id: "synth",
      shortM: "仅合成加噪",
      shortD: "仅加合成加噪/变速扰动",
      wers: [5, 23, 25, 38],
      entRisk: "真实口音结构偏差未解",
      warn: true,
      descD: "重采样、变速、加噪只是辅助：真实口音存在系统性音素替换与韵律差异，合成扰动泛化很弱。",
      descM1: "真实口音偏差是有结构的，不是随机噪声，",
      descM2: "仅靠合成加噪与变速在真实口音上改善极小。"
    },
    {
      id: "bilingual",
      shortM: "混合语料+词表",
      shortD: "混合语料 + 共享子词 + 专名加权",
      wers: [5, 11, 21, 32],
      entRisk: "专名切碎显著下降",
      warn: false,
      descD: "加入带语言边界标注的混合语料、共享多语言子词表与领域专名解码加权，语码切换桶大幅改善。",
      descM1: "混合语料+语言边界标注+专名解码加权，",
      descM2: "显著止住语码切换点把专名切碎的问题。"
    },
    {
      id: "adapter",
      shortM: "口音适配+兜底",
      shortD: "真实口音适配器 + 实体确认兜底",
      wers: [5, 10, 12, 16],
      entRisk: "最差桶压降 + 关键实体可编辑",
      warn: false,
      descD: "用真实口音数据训轻量适配器（防灾难性遗忘），配产品侧关键实体回读/编辑确认，守住最差桶。",
      descM1: "真实口音轻量适配器压低最差桶 WER，",
      descM2: "配合关键实体可回读/编辑确认快速止损。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个优化阶段（或 Tab + 方向键）：对比各口音/语码分桶 WER 与加权均值，看为什么上限要盯“最差桶”。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function S(tag, attrs) {
    var el = k.S(tag, attrs || {});
    svg.appendChild(el);
    return el;
  }

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 516 : 450;

    svg = k.svgBox("语码转换与口音评估：分桶 WER 与最差桶防掩盖");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "语码转换与口音分桶 WER 柱状图：展示加权平均 WER 与最差桶 WER 的差距");

    var cur = STAGES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    // Compute exact weighted average & worst bucket from disclosed constants
    var weighted = 0, worst = 0, worstIdx = 0;
    for (var i = 0; i < BUCKETS.length; i++) {
      weighted += BUCKETS[i].w * cur.wers[i];
      if (cur.wers[i] > worst) { worst = cur.wers[i]; worstIdx = i; }
    }
    var avgVal = Math.round(weighted * 10) / 10;
    var gapVal = Math.round((worst - avgVal) * 10) / 10;

    T(16, 24, mob ? "口音与语码转换：盯最差桶而非均值" : "语码转换与口音鲁棒性：分桶 WER 与最差桶防掩盖（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 阶段（流量权重 60/20/12/8% 示意）" : "点下方 4 阶段（示意流量权重 60%/20%/12%/8%），虚线为加权均值 WER，棕柱为最差桶", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STAGES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-stage": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STAGES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-stage": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Real vertical bar chart with honest 0-baseline (0% to 50% WER)
    var cTop = mob ? 150 : 108;
    var cBot = mob ? 356 : 302;
    var cLeft = mob ? 50 : 62;
    var cRight = W - 24;
    var cH = cBot - cTop;
    var maxW = 50; // 50% WER top of y-axis

    function yOf(val) { return cBot - (val / maxW) * cH; }

    // Gridlines and Y-axis ticks (0%, 25%, 50%)
    [0, 25, 50].forEach(function (tick) {
      var ty = yOf(tick);
      S("line", {
        x1: cLeft, y1: ty, x2: cRight, y2: ty,
        stroke: tick === 0 ? INK : RULE,
        "stroke-width": tick === 0 ? 1.3 : 1,
        "stroke-dasharray": tick === 0 ? "none" : "3 3"
      });
      T(cLeft - 8, ty + 4, tick + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    });
    T(cLeft, cTop - 8, "分桶 WER（% 示意，越低越好）", 11.5, { fill: MUTE });

    // Bars
    var slotW = (cRight - cLeft) / BUCKETS.length;
    var barW = Math.min(mob ? 44 : 84, slotW * 0.56);
    BUCKETS.forEach(function (b, idx) {
      var val = cur.wers[idx];
      var bx = cLeft + idx * slotW + (slotW - barW) / 2;
      var by = yOf(val);
      var isWorst = idx === worstIdx;
      var col = isWorst ? BROWN : BP;
      S("rect", {
        x: bx, y: by, width: barW, height: Math.max(2, cBot - by), rx: 3,
        fill: col, opacity: isWorst ? "0.88" : "0.72"
      });
      T(bx + barW / 2, by - 7, val + "%", 12, {
        "text-anchor": "middle", fill: col, "font-weight": "700"
      });
      T(bx + barW / 2, cBot + 18, mob ? b.nameM : b.nameD, 11.5, {
        "text-anchor": "middle", fill: isWorst ? BROWN : INK, "font-weight": isWorst ? "700" : "500"
      });
    });

    // Weighted average reference line
    var avgY = yOf(avgVal);
    S("line", {
      x1: cLeft, y1: avgY, x2: cRight, y2: avgY,
      stroke: BP, "stroke-width": 1.6, "stroke-dasharray": "6 4"
    });
    // Place average badge safely on left above first short bar (standard monolingual is always 5%)
    var badgeY = Math.min(avgY - 6, yOf(5) - 24);
    T(cLeft + 6, badgeY, "加权均值 " + avgVal + "%", 11.5, { fill: BP, "font-weight": "700" });

    // Bottom readout (guaranteed >= 22px below x-axis labels)
    var rY = mob ? 398 : 344;
    var rH = mob ? 104 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "均值 " + avgVal + "% vs 最差桶 " + worst + "%（相差 +" + gapVal + " pp）｜实体风险：" + cur.entRisk, 12, {
        fill: mainCol, "font-weight": "700"
      });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "排障准则：增该口音数据后若仍不降，多半是发音词典或解码约束问题；小样本桶须报置信区间。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "均值 " + avgVal + "% vs 最差桶 " + worst + "%（+" + gapVal + "pp）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "实体状态：" + cur.entRisk, 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("加权均值 WER（示意）", avgVal + "%");
    k.addStat("最差桶 WER（重口音 B）", worst + "%（高于均值 " + gapVal + " pp）");
    k.addStat("关键专名与兜底", cur.entRisk);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "总体平均 WER 会被大比例单语流量拉低而掩盖少数口音与语码切换专名的严重退化；上限须盯最差桶、配真实口音适配器与实体确认兜底。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
