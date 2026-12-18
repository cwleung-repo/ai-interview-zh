/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Lost in the Middle U-shaped recall curve across 5 relative document positions
 *   (Start, 25%, Middle 50%, 75%, End) comparing multi-doc distractor degradation vs needle overestimation
 *   vs rerank+truncate+recency-placement mitigation, grounded in knowledge/full/t0.json["t0q12"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q12"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var POS_D = ["开头 (0%)", "前部 (25%)", "正中 (50%)", "后部 (75%)", "结尾 (100%)"];
  var POS_M = ["0%", "25%", "50%", "75%", "100%"];

  var MODES = [
    {
      id: "uchart",
      shortM: "多文档U形谷底",
      shortD: "多文档 + 干扰项：经典两头高中间低 U 形曲线",
      vals: [88, 62, 42, 60, 86], // schematic % recall by position
      cause: "训练分布位置先验（首尾多关键信息）+ 长距位置分辨率下降",
      fix: "切勿按时间把十几篇文档硬堆进 Prompt，最相关常掉进中间!",
      warn: true,
      descD: "模型并非均匀利用窗口：训练分布里的位置先验（非 softmax 归一化主因）让关键文档落到中间 50% 时召回骤降。",
      descM1: "训练分布位置先验 + 长距位置编码分辨率下降，",
      descM2: "让放在上下文正中的关键文档召回大幅跌落。"
    },
    {
      id: "needle",
      shortM: "单针测试虚高!",
      shortD: "误区：只看 128k 单针 Needle 曲线（高估真实力）",
      vals: [98, 95, 93, 96, 98],
      cause: "单针只找一句显式事实，不测多跳整合与干扰项排除",
      fix: "标称支持窗口 ≠ 稳定可用长度！容量规划须按后者算",
      warn: true,
      descD: "单针检索靠局部匹配就能接近 100%，严重高估多文档整合与指代消解能力；上线须按实际可用长度建 SLO。",
      descM1: "单针测试靠局部匹配就能过，掩盖多跳推理失败；",
      descM2: "标称窗口 ≠ 稳定可用长度，SLO 须按后者规划。"
    },
    {
      id: "mitigate",
      shortM: "重排截断+放末",
      shortD: "缓解：重排截断 Top 几篇 + 关键指令放末尾",
      vals: [92, 86, 84, 88, 94],
      cause: "减少无关干扰文档 + 利用近因效应（末尾离生成最近）",
      fix: "给片段编号要求引用，必要时分段摘要再用原文核对",
      warn: false,
      descD: "最有效缓解是砍掉无关上下文：先重排截断只留 Top 几篇、按相关性排序、关键问题与指令放末尾，并编号强制引用。",
      descM1: "先重排截断只放 Top 几篇，问题与指令放末尾，",
      descM2: "再给片段编号要求引用，强迫模型逐段使用。"
    },
    {
      id: "eval",
      shortM: "分桶+拒答评测",
      shortD: "正确评测：按位置/长度/干扰数分桶 + 应拒答负样本",
      vals: [90, 74, 66, 75, 91],
      cause: "固定干扰项数量与位置分布，避免平均分掩盖中间盲区",
      fix: "必测“信息缺失应当拒答”负样本，防长文胡编",
      warn: false,
      descD: "只报总平均分毫无意义：须按位置、长度与干扰项数分桶画曲线，同时测“应当拒答”负样本防止缺信息时瞎编。",
      descM1: "报告平均分会拉平 U 形低谷，须按位置/长度分桶；",
      descM2: "同时加入“应当拒答”负样本，防止缺信息时编造。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0; // start on classic U-shape
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种场景（或 Tab + 方向键）：观察关键文档放在上下文 0%–100% 不同相对位置时的召回率 U 形曲线变化。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("Lost in the Middle：长上下文 U 形位置曲线与工程缓解");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "长上下文中段信息丢失 U 形召回曲线与缓解效果交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var edgeAvg = Math.round((cur.vals[0] + cur.vals[4]) / 2);
    var midVal = cur.vals[2];
    var dropPp = edgeAvg - midVal;
    btnEls = [];

    T(16, 24, mob ? "Lost in the Middle：U 形曲线" : "Lost in the Middle：关键文档位置 vs 召回率 U 形曲线（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 场景，看中段 50% 谷底与缓解后变化" : "点下方 4 种场景，对比多文档 U 形低谷、单针虚高与重排截断+近因放置后的曲线抬升", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Real 0-100% coordinate line chart
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var cL = mob ? 52 : 68, cR = W - (mob ? 28 : 42);
    var cT = pY + 40, cB = pY + (mob ? 174 : 158);
    var xPad = mob ? 22 : 34;
    var cW = (cR - xPad) - (cL + xPad), cH = cB - cT;
    function xOf(i) { return (cL + xPad) + (i / 4) * cW; }
    function yOf(v) { return cB - (v / 100) * cH; }

    T(cL, pY + 22, "答案召回率（% 示意 · 0% 诚实基线）", 11.5, { fill: MUTE, "font-weight": "600" });

    [0, 50, 100].forEach(function (tk) {
      var ty = yOf(tk);
      S("line", {
        x1: cL, y1: ty, x2: cR, y2: ty,
        stroke: tk === 0 ? INK : RULE, "stroke-width": tk === 0 ? 1.2 : 1,
        "stroke-dasharray": tk === 0 ? "none" : "3 3"
      });
      T(cL - 8, ty + 4, tk + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    });

    // Reference baseline U-curve (dashed gray) when showing mitigated/other modes
    if (sel !== 0) {
      var basePts = MODES[0].vals.map(function (v, i) { return xOf(i) + "," + yOf(v); }).join(" ");
      S("polyline", { points: basePts, fill: "none", stroke: "rgba(100,116,139,0.40)", "stroke-width": 1.6, "stroke-dasharray": "4 4" });
    }

    // Active curve
    var pts = cur.vals.map(function (v, i) { return xOf(i) + "," + yOf(v); }).join(" ");
    S("polyline", { points: pts, fill: "none", stroke: mainCol, "stroke-width": 2.6 });

    cur.vals.forEach(function (v, i) {
      var px = xOf(i), py = yOf(v);
      var isMid = i === 2;
      S("circle", { cx: px, cy: py, r: isMid ? 5.5 : 4.2, fill: isMid ? mainCol : "var(--bg)", stroke: mainCol, "stroke-width": 2 });
      // Put label below the valley point if middle is low, else above (stay inside chart bounds)
      var ly = (v > 88) ? (py + 18) : (py - 10);
      T(px, ly, v + "%", 11.5, { "text-anchor": "middle", fill: isMid ? mainCol : INK, "font-weight": "700" });
      T(px, cB + 18, mob ? POS_M[i] : POS_D[i], 11.5, { "text-anchor": "middle", fill: isMid ? mainCol : MUTE, "font-weight": isMid ? "700" : "400" });
    });

    if (!mob) {
      T(28, pY + 202, "机理：" + cur.cause, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 216, "首尾均 " + edgeAvg + "% vs 正中 " + midVal + "%（落差 -" + dropPp + "pp）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 240, "对策：" + cur.fix.slice(0, 22), 11.5, { fill: INK });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "首尾均值 " + edgeAvg + "% vs 正中 50% 位置 " + midVal + "%（中段落差 -" + dropPp + " pp）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "工程落地：" + cur.fix, 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦点：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "切勿以为把全部文档硬塞进窗口就胜过检索。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("首尾均值 vs 正中位置（示意）", edgeAvg + "% vs " + midVal + "%（落差 -" + dropPp + " pp）");
    k.addStat("核心成因/特性", cur.cause);
    k.addStat("工程实践建议", cur.fix);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "长上下文并非均匀利用：训练分布位置先验导致 U 形中间低谷，单针测试会高估真实多跳能力；最有效缓解是重排截断少塞无关文档、指令置末并编号引用。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
