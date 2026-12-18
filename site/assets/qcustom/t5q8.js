/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Online A/B Testing Repeated-Peeking False Positive Rate (FPR) Inflation Curve
 *   + User-Hash Bucketing & Hard Guardrail Checklist grounded in knowledge/full/t5.json["t5q8"].
 * - Exact mathematical theorem: Armitage-McPherson-Rowe (1969) repeated two-sided normal significance
 *   tests at nominal alpha=0.05 across k equal-spaced looks (k=1:5.0%, 2:8.3%, 5:14.2%, 10:19.3%, 20:24.8%).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q8"] = function (k) {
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

  // Exact two-sided repeated-significance-test Type-I error at nominal alpha = 0.05
  // (Armitage, McPherson & Rowe 1969, equal-spaced cumulative looks under H0)
  var ALPHA = 0.05;
  var POINTS = [
    {
      k: 1, fpr: 0.050, tag: "固定周期（合规）",
      descD: "只在预先算好样本量的实验结束时检一次：假阳性率严格守住名义 α = 5.0%。",
      descM: ["仅在预设周期结束时检验一次，", "假阳性率严格控制在 5.0%。"]
    },
    {
      k: 2, fpr: 0.083, tag: "中途偷看 1 次",
      descD: "中途看一次显著就停，零假设下假阳性率已从 5.0% 膨至 8.3%（1.66×）。",
      descM: ["中途偷看一次显著就提前停，", "假阳性率立刻涨至 8.3%（1.7×）。"]
    },
    {
      k: 5, fpr: 0.142, tag: "每天偷看（5 天）",
      descD: "连看 5 次见绿即停：真实无差异的新模型也有 14.2% 概率被误判为「显著上涨」。",
      descM: ["连看 5 天见显著就停实验，", "无提升模型有 14.2% 被误判胜出。"]
    },
    {
      k: 10, fpr: 0.193, tag: "高频偷看（10 次）",
      descD: "偷看 10 次后假阳性率接近 1/5（19.3%），实验结论已基本失真，必须改用预注册序贯检验。",
      descM: ["偷看 10 次假阳性率逼近 20%，", "结论严重失真，应改用序贯边界。"]
    },
    {
      k: 20, fpr: 0.248, tag: "实时盯盘（20 次）",
      descD: "实时刷看板一见显著就上线：假阳性率飙至 24.8%（近 5 倍），上线后必然回撤。",
      descM: ["实时盯盘 20 次假阳性率达 24.8%，", "近 5 倍膨胀，上线大概率翻车。"]
    }
  ];

  var cur = 2; // default k=5 to show peeking hazard immediately
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选实验期间的检验次数 k，看反复偷看提前停如何让假阳性率从 5% 飙升至 25%。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var pt = POINTS[cur];
    var mult = pt.fpr / ALPHA;
    var safe = pt.k === 1;

    var svg = k.svgBox("在线 A/B 实验：反复偷看导致假阳性率飙升（α = 0.05）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "在线 A/B 实验反复偷看次数与实际假阳性率关系交互曲线图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "反复偷看提前停：假阳性率飙升" : "在线 A/B 陷阱：反复偷看提前停导致假阳性率（Type-I Error）飙升", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "名义 α = 5%，等间隔双侧检验理论值" : "零假设 H₀ 成立、名义 α = 5% 下，等间隔反复检验 k 次见显著即停的实际假阳性率", 11.5, { fill: MUTE }));

    // 5 k-selector buttons
    var btnH = 32, gap = 6;
    POINTS.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var r = idx < 3 ? 0 : 1, c = idx < 3 ? idx : idx - 3, cols = r === 0 ? 3 : 2;
        bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        bx = padX + c * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 4) / 5;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var col = item.k === 1 ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, "k = " + item.k + " 次", 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": "检验 " + item.k + " 次，实际假阳性率 " + (item.fpr * 100).toFixed(1) + "%"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % POINTS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + POINTS.length - 1) % POINTS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Plot area: Y = 0% to 30%, X = evenly spaced categories for k = 1, 2, 5, 10, 20
    var pY = mob ? 132 : 100;
    var pH = mob ? 236 : 226;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 46 : 62), cR = W - padX - (mob ? 18 : 28);
    var cT = pY + 26, cB = pY + pH - 36;
    var cW = cR - cL, cH = cB - cT;
    var xPad = mob ? 24 : 44;
    function px(i) { return cL + xPad + (i / (POINTS.length - 1)) * (cW - xPad * 2); }
    function py(v) { return cB - (v / 0.30) * cH; }

    // Y gridlines 0%, 5%, 10%, 20%, 30%
    [0, 0.10, 0.20, 0.30].forEach(function (v) {
      svg.appendChild(k.S("line", { x1: cL, y1: py(v), x2: cR, y2: py(v), stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, py(v) + 4, Math.round(v * 100) + "%", 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    // Nominal 5% baseline dashed line
    svg.appendChild(k.S("line", { x1: cL, y1: py(0.05), x2: cR, y2: py(0.05), stroke: BP, "stroke-width": 1.4, "stroke-dasharray": "5,3" }));
    svg.appendChild(T(cR - 4, py(0.05) - 6, "名义 α = 5% 红线", 11.5, { "text-anchor": "end", "font-weight": 600, fill: BP }));

    // Axes
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "实际假阳性率 FPR", 11.5, { "font-weight": 600, fill: INK }));

    // Polyline connecting points
    var pathD = POINTS.map(function (item, idx) { return (idx === 0 ? "M " : "L ") + px(idx) + " " + py(item.fpr); }).join(" ");
    svg.appendChild(k.S("path", { d: pathD, fill: "none", stroke: BROWN, "stroke-width": 2.6 }));

    // Points & labels
    POINTS.forEach(function (item, idx) {
      var x = px(idx), y = py(item.fpr);
      var active = idx === cur;
      var col = item.k === 1 ? BP : BROWN;
      svg.appendChild(k.S("circle", { cx: x, cy: y, r: active ? 7 : 4.5, fill: active ? col : BG, stroke: col, "stroke-width": 2.2 }));
      svg.appendChild(T(x, cB + 16, "k=" + item.k, 11.5, { "text-anchor": "middle", "font-weight": active ? 700 : 400, fill: active ? col : MUTE }));
      if (active || idx === 0 || idx === POINTS.length - 1) {
        svg.appendChild(T(x, y - 12, (item.fpr * 100).toFixed(1) + "%", 11.5, {
          "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? col : MUTE
        }));
      }
    });
    svg.appendChild(T(cL + cW / 2, cB + 31, "实验期间偷看次数 k（见显著即停）", 11.5, { "text-anchor": "middle", fill: INK }));

    // 3 Hard Experiment Discipline Pills (from t5q8)
    var ruleY = pY + pH + 10;
    var pills = ["分流：按用户/会话哈希", "指标：唯一主指标+硬护栏", "防偏：隐式信号+人工抽检"];
    var pillM = ["用户哈希分流", "硬护栏触线即停", "补隐式信号防偏"];
    var pGap = 6, pillW = (W - padX * 2 - pGap * 2) / 3;
    pills.forEach(function (pl, pi) {
      var bx = padX + pi * (pillW + pGap);
      svg.appendChild(k.S("rect", { x: bx, y: ruleY, width: pillW, height: 28, rx: 5, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
      svg.appendChild(T(bx + pillW / 2, ruleY + 18, mob ? pillM[pi] : pl, 11.5, { "text-anchor": "middle", "font-weight": 600, fill: BP }));
    });

    // Bottom diagnosis
    var botY = ruleY + 38;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: safe ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)", stroke: safe ? BP : BROWN, "stroke-width": 1.1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, pt.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, pt.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "注：护栏（延迟/成本/安全）触线立刻停实验。", 11.5, { fill: BROWN }));
    } else {
      svg.appendChild(T(padX + 14, botY + 25, pt.tag + "：" + pt.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "上线铁律：按用户哈希分流（忌按请求跳变），护栏触线即停，失败样本必须回流离线评估集。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("实际假阳性率 FPR", (pt.fpr * 100).toFixed(1) + "%（名义 α = 5.0%）");
    k.addStat("误判风险膨胀倍数", mult.toFixed(2) + "×");
    k.addStat("实验纪律判定", safe ? "合格：固定周期单次检验" : "超标：需停偷看或用预注册序贯检验");
    k.note.textContent = "点选不同偷看次数 k：观察见显著就提前停如何把假阳性率推高近 5 倍，并对照三条在线实验硬纪律。";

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
