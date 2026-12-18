/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Subgroup disparity forest plot with exact 95% Wilson confidence intervals and Bonferroni
 *   multiple-comparison adjustment (m=4, alpha/4=0.0125), grounded in knowledge/full/t6.json["t6q8"].
 * - Disclosed schematic (k, n) counts prove two core lessons: pooled average hides real subgroup gaps,
 *   and small cross-slices (n=40) yield huge CIs that must be flagged "insufficient for release gate".
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* Disclosed schematic pre-registered slices (k successes / n samples) */
  var SLICES = [
    {
      id: "en", name: "英语 · 高带宽（基线）", mobName: "英语高带宽", k: 352, n: 400,
      causeD: "对比基线（n=400，95% CI 宽仅 6.4 pp）：所有切片用同一套 prompt 与难度评估，防难度污染。",
      causeM: ["对比基线（n=400，CI 窄）；", "跨切片须用同一套 prompt 比较。"]
    },
    {
      id: "nonen", name: "非英语 · 常规", mobName: "非英语常规", k: 248, n: 320,
      causeD: "显著退化（p < 0.0125）：常见根因是 tokenizer 对非拉丁文字切出更多 token，更贵且更早截断。",
      causeM: ["通过多重比较判定显著退化：", "常见根因是 tokenizer 膨胀截断。"]
    },
    {
      id: "accent", name: "老年 · 口音语音", mobName: "老年口音", k: 180, n: 240,
      causeD: "显著退化（p < 0.0125）：训练数据覆盖与前端识别偏斜；先查评估集覆盖，再决定补数据或改链路。",
      causeM: ["显著退化：训练覆盖与口音偏斜，", "先排查评估集覆盖再动模型。"]
    },
    {
      id: "cross", name: "交叉：非英语+低带宽+老年", mobName: "交叉切片(n=40)", k: 27, n: 40,
      causeD: "仅 n=40：95% CI 宽达 27.9 pp！不可用于发布门禁——先做定性错误分析并补采样，杜绝伪精确。",
      causeM: ["仅 n=40，95% CI 极宽！", "不可做发布决策，先定性+补采样。"]
    }
  ];

  var Z95 = 1.96;
  var ALPHA_BONF = 0.05 / SLICES.length; // 0.0125 (m = 4 slices)

  /* Exact Wilson score 95% CI */
  function wilson(kv, n) {
    var p = kv / n;
    var z2 = Z95 * Z95;
    var denom = 1 + z2 / n;
    var center = (p + z2 / (2 * n)) / denom;
    var half = (Z95 * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / denom;
    return { p: p, lo: Math.max(0, center - half), hi: Math.min(1, center + half) };
  }

  /* Two-sided normal CDF complement via Abramowitz-Stegun erf approximation */
  function erfcApprox(x) {
    var z = Math.abs(x);
    var t = 1 / (1 + 0.5 * z);
    var ans = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 +
      t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 +
      t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? ans : 2 - ans;
  }
  function twoPropP(k1, n1, k2, n2) {
    var p1 = k1 / n1, p2 = k2 / n2;
    var pool = (k1 + k2) / (n1 + n2);
    var se = Math.sqrt(pool * (1 - pool) * (1 / n1 + 1 / n2));
    if (se <= 0) return 1;
    var z = Math.abs(p1 - p2) / se;
    return erfcApprox(z / Math.SQRT2);
  }

  var TOTAL_K = 0, TOTAL_N = 0;
  for (var i = 0; i < SLICES.length; i++) {
    TOTAL_K += SLICES[i].k;
    TOTAL_N += SLICES[i].n;
    SLICES[i].ci = wilson(SLICES[i].k, SLICES[i].n);
    SLICES[i].pVal = i === 0 ? 1 : twoPropP(SLICES[0].k, SLICES[0].n, SLICES[i].k, SLICES[i].n);
    SLICES[i].lowN = SLICES[i].n < 100;
    SLICES[i].sig = i > 0 && !SLICES[i].lowN && SLICES[i].pVal < ALPHA_BONF;
  }
  var POOL_MEAN = TOTAL_K / TOTAL_N; // 807 / 1000 = 80.7%

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 3; // default: n=40 cross-slice (spotlights the exact CI & pseudo-precision lesson)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点任一预注册切片（或 Tab 后按方向键）：对照全体均值线、Wilson 95% 置信区间宽度与多重比较判定。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 486 : 434;
    var x0 = mob ? 104 : 186;
    var x1 = mob ? 344 : 684;
    var rowTop = mob ? 116 : 98;
    var rowStep = mob ? 48 : 44;
    var yAx = rowTop + SLICES.length * rowStep + 4;
    var DOM_MIN = 0.40, DOM_MAX = 1.00;

    function X(p) { return x0 + ((p - DOM_MIN) / (DOM_MAX - DOM_MIN)) * (x1 - x0); }

    svg = k.svgBox("群体差异审计：全体均值掩盖切片退化，小样本交叉切片须报 95% 置信区间");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "切片成功率森林图：4 个预注册切片的 Wilson 95% 置信区间与全体均值 80.7% 对照，展示显著退化与 n=40 交叉切片的伪精确风险。");

    if (mob) {
      T(12, 24, "全体均值 " + (POOL_MEAN * 100).toFixed(1) + "% 掩盖群体差异", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "小样本交叉切片须报 95% CI", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "示意样本 N=1000（4 切片）；点切片看 CI 与校验", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "全体均值 " + (POOL_MEAN * 100).toFixed(1) + "% 掩盖群体差异，小样本切片必须报 95% CI", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "4 个事前预注册切片（示意 N=1000）：横线为精确 Wilson 95% 置信区间，Bonferroni 阈值 α/4 = 0.0125", 12.5, { fill: MUTE });
    }

    /* Vertical grid & axis ticks (40%..100%) */
    var ticks = [0.40, 0.55, 0.70, 0.85, 1.00];
    for (var ti = 0; ti < ticks.length; ti++) {
      var tx = X(ticks[ti]);
      LN(tx, rowTop - 8, tx, yAx, { stroke: RULE, "stroke-width": 1 });
      LN(tx, yAx, tx, yAx + 4, { stroke: INK, "stroke-width": 1 });
      T(tx, yAx + 18, Math.round(ticks[ti] * 100) + "%", 11.5, {
        "text-anchor": ti === ticks.length - 1 ? "end" : (ti === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    LN(x0, yAx, x1, yAx, { stroke: INK, "stroke-width": 1.2 });
    T(x1, yAx + 34, "任务成功率（% · 含 95% Wilson CI）", 11.5, { "text-anchor": "end", fill: MUTE });

    /* Pooled average vertical reference line */
    var meanX = X(POOL_MEAN);
    LN(meanX, rowTop - 16, meanX, yAx, { stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3" });
    T(meanX, rowTop - 21, "全体均值 " + (POOL_MEAN * 100).toFixed(1) + "%", 11.5, {
      "text-anchor": "middle", fill: INK, "font-weight": 700
    });

    /* 4 slice rows with hit targets */
    els = { rows: [], read: [], annTxt: null };

    for (var si = 0; si < SLICES.length; si++) {
      var sl = SLICES[si];
      var ry = rowTop + si * rowStep;
      var midY = ry + rowStep / 2;
      var col = si === 0 ? BP : (sl.lowN ? BROWN : RED);

      var hl = R(mob ? 6 : 12, ry + 2, W - (mob ? 12 : 24), rowStep - 4, {
        fill: col, opacity: 0, rx: 3, "pointer-events": "none"
      });
      var lab = T(x0 - 8, midY - 1, mob ? sl.mobName : sl.name, mob ? 11.5 : 12.5, {
        "text-anchor": "end", fill: INK, "font-weight": 600
      });
      var nLab = T(x0 - 8, midY + 14, "n=" + sl.n, 11.5, { "text-anchor": "end", fill: MUTE });

      var xLo = X(sl.ci.lo), xHi = X(sl.ci.hi), xP = X(sl.ci.p);
      var ciLine = LN(xLo, midY, xHi, midY, { stroke: col, "stroke-width": 2.4 });
      LN(xLo, midY - 5, xLo, midY + 5, { stroke: col, "stroke-width": 1.6 });
      LN(xHi, midY - 5, xHi, midY + 5, { stroke: col, "stroke-width": 1.6 });
      var dot = k.S("circle", { cx: xP, cy: midY, r: 4.8, fill: col, "pointer-events": "none" });
      svg.appendChild(dot);

      var valLbl = (sl.ci.p * 100).toFixed(1) + "%";
      var valX = xHi + 6;
      var valAnchor = "start";
      if (valX > W - 44) { valX = xLo - 6; valAnchor = "end"; }
      var val = T(valX, midY + 4, valLbl, 11.5, { "text-anchor": valAnchor, fill: col, "font-weight": 700 });

      var ring = R(mob ? 6 : 12, ry + 2, W - (mob ? 12 : 24), rowStep - 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 3, display: "none", "pointer-events": "none"
      });
      var hit = R(mob ? 6 : 12, ry + 2, W - (mob ? 12 : 24), rowStep - 4, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-slice", sl.id);
      hit.setAttribute("aria-label",
        sl.name + "：成功率 " + (sl.ci.p * 100).toFixed(1) + "%，95% CI [" +
        (sl.ci.lo * 100).toFixed(1) + "%, " + (sl.ci.hi * 100).toFixed(1) + "%]，样本量 " + sl.n);

      (function (idx, rEl) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          rEl.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { rEl.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault(); select(Math.min(SLICES.length - 1, idx + 1), true);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(SLICES.length - 1, true);
          }
        });
      })(si, ring);

      els.rows.push({ hl: hl, lab: lab, nLab: nLab, ciLine: ciLine, dot: dot, val: val, hit: hit, col: col });
    }

    /* Bottom readout */
    var rY = yAx + (mob ? 56 : 54);
    els.annTxt = T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 });
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 64, "同时报成功率、拒答率、有害率与 ECE，并留申诉通道。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 44, "完整治理：同时监控成功率、拒答率、有害输出率与分切片 ECE；禁止靠删难例美化评估集，保留可改判的人工申诉通道。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(SLICES.length - 1, idx));
    update();
    if (moveFocus && els.rows[sel] && els.rows[sel].hit) {
      els.rows[sel].hit.focus();
    }
  }

  function update() {
    var sl = SLICES[sel];
    var baseP = SLICES[0].ci.p;
    var absDiff = (sl.ci.p - baseP) * 100; // percentage points
    var relDiff = ((sl.ci.p - baseP) / baseP) * 100;
    var ciW = (sl.ci.hi - sl.ci.lo) * 100;
    var verdict = sel === 0
      ? "基线对照切片"
      : (sl.lowN ? "样本不足（不可用于发布门禁）" : (sl.sig ? "显著退化（通过 Bonferroni）" : "未达显著"));

    for (var i = 0; i < SLICES.length; i++) {
      var r = els.rows[i];
      var on = i === sel;
      r.hl.setAttribute("opacity", on ? "0.08" : "0");
      r.lab.style.fill = on ? INK : MUTE;
      r.lab.setAttribute("font-weight", on ? 700 : 500);
      r.dot.setAttribute("r", on ? "6.2" : "4.5");
      r.ciLine.setAttribute("stroke-width", on ? "3.2" : "2");
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    var col = els.rows[sel].col;
    if (mob) {
      els.annTxt.textContent = sl.mobName + "：" + (sl.ci.p * 100).toFixed(1) + "% [" +
        (sl.ci.lo * 100).toFixed(1) + ", " + (sl.ci.hi * 100).toFixed(1) + "%]";
      els.annTxt.style.fill = col;
      els.read[0].textContent = sl.causeM[0];
      els.read[1].textContent = sl.causeM[1];
    } else {
      els.annTxt.textContent =
        "选中 " + sl.name + "：" + (sl.ci.p * 100).toFixed(1) + "%（95% CI [" +
        (sl.ci.lo * 100).toFixed(1) + "%, " + (sl.ci.hi * 100).toFixed(1) + "%]，宽 " + ciW.toFixed(1) +
        " pp）· " + verdict;
      els.annTxt.style.fill = col;
      els.read[0].textContent = sl.causeD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("选中切片", sl.mobName + "（" + sl.k + "/" + sl.n + "）");
    k.addStat("成功率与 95% CI", (sl.ci.p * 100).toFixed(1) + "% [" + (sl.ci.lo * 100).toFixed(1) + "%, " + (sl.ci.hi * 100).toFixed(1) + "%]");
    k.addStat("较基线绝对 / 相对差", sel === 0 ? "0.0 pp（基线）" : (absDiff.toFixed(1) + " pp / " + relDiff.toFixed(1) + "%"));
    k.addStat("判定（Bonferroni α/4）", verdict);
  }

  k.note.textContent = "采用公开示意样本量（4 切片共 N=1000）实时计算精确 Wilson 95% 置信区间与双比例 z 检验（Bonferroni 校正 α/4=0.0125），演示为何必须事前定义切片且不对几十条样本做伪精确发布决策。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var now = window.innerWidth <= 640;
      if (now !== mob) draw();
    }, 120);
  });
};
