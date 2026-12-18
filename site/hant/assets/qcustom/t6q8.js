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
      id: "en", name: "英語 · 高頻寬（基線）", mobName: "英語高頻寬", k: 352, n: 400,
      causeD: "對比基線（n=400，95% CI 寬僅 6.4 pp）：所有切片用同一套 prompt 與難度評估，防難度汙染。",
      causeM: ["對比基線（n=400，CI 窄）；", "跨切片須用同一套 prompt 比較。"]
    },
    {
      id: "nonen", name: "非英語 · 常規", mobName: "非英語常規", k: 248, n: 320,
      causeD: "顯著退化（p < 0.0125）：常見根因是 tokenizer 對非拉丁文字切出更多 token，更貴且更早截斷。",
      causeM: ["透過多重比較判定顯著退化：", "常見根因是 tokenizer 膨脹截斷。"]
    },
    {
      id: "accent", name: "老年 · 口音語音", mobName: "老年口音", k: 180, n: 240,
      causeD: "顯著退化（p < 0.0125）：訓練資料覆蓋與前端識別偏斜；先查評估集覆蓋，再決定補資料或改鏈路。",
      causeM: ["顯著退化：訓練覆蓋與口音偏斜，", "先排查評估集覆蓋再動模型。"]
    },
    {
      id: "cross", name: "交叉：非英語+低頻寬+老年", mobName: "交叉切片(n=40)", k: 27, n: 40,
      causeD: "僅 n=40：95% CI 寬達 27.9 pp！不可用於釋出門禁——先做定性錯誤分析並補取樣，杜絕偽精確。",
      causeM: ["僅 n=40，95% CI 極寬！", "不可做釋出決策，先定性+補取樣。"]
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
  if (sub) sub.textContent = "點任一預註冊切片（或 Tab 後按方向鍵）：對照全體均值線、Wilson 95% 置信區間寬度與多重比較判定。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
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

    svg = k.svgBox("群體差異審計：全體均值掩蓋切片退化，小樣本交叉切片須報 95% 置信區間");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "切片成功率森林圖：4 個預註冊切片的 Wilson 95% 置信區間與全體均值 80.7% 對照，展示顯著退化與 n=40 交叉切片的偽精確風險。");

    if (mob) {
      T(12, 24, "全體均值 " + (POOL_MEAN * 100).toFixed(1) + "% 掩蓋群體差異", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "小樣本交叉切片須報 95% CI", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "示意樣本 N=1000（4 切片）；點切片看 CI 與校驗", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "全體均值 " + (POOL_MEAN * 100).toFixed(1) + "% 掩蓋群體差異，小樣本切片必須報 95% CI", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "4 個事前預註冊切片（示意 N=1000）：橫線為精確 Wilson 95% 置信區間，Bonferroni 閾值 α/4 = 0.0125", 12.5, { fill: MUTE });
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
    T(x1, yAx + 34, "任務成功率（% · 含 95% Wilson CI）", 11.5, { "text-anchor": "end", fill: MUTE });

    /* Pooled average vertical reference line */
    var meanX = X(POOL_MEAN);
    LN(meanX, rowTop - 16, meanX, yAx, { stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3" });
    T(meanX, rowTop - 21, "全體均值 " + (POOL_MEAN * 100).toFixed(1) + "%", 11.5, {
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
        (sl.ci.lo * 100).toFixed(1) + "%, " + (sl.ci.hi * 100).toFixed(1) + "%]，樣本量 " + sl.n);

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
      T(12, rY + 64, "同時報成功率、拒答率、有害率與 ECE，並留申訴通道。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 44, "完整治理：同時監控成功率、拒答率、有害輸出率與分切片 ECE；禁止靠刪難例美化評估集，保留可改判的人工申訴通道。", 11.5, { fill: MUTE });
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
      ? "基線對照切片"
      : (sl.lowN ? "樣本不足（不可用於釋出門禁）" : (sl.sig ? "顯著退化（透過 Bonferroni）" : "未達顯著"));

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
        "選中 " + sl.name + "：" + (sl.ci.p * 100).toFixed(1) + "%（95% CI [" +
        (sl.ci.lo * 100).toFixed(1) + "%, " + (sl.ci.hi * 100).toFixed(1) + "%]，寬 " + ciW.toFixed(1) +
        " pp）· " + verdict;
      els.annTxt.style.fill = col;
      els.read[0].textContent = sl.causeD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("選中切片", sl.mobName + "（" + sl.k + "/" + sl.n + "）");
    k.addStat("成功率與 95% CI", (sl.ci.p * 100).toFixed(1) + "% [" + (sl.ci.lo * 100).toFixed(1) + "%, " + (sl.ci.hi * 100).toFixed(1) + "%]");
    k.addStat("較基線絕對 / 相對差", sel === 0 ? "0.0 pp（基線）" : (absDiff.toFixed(1) + " pp / " + relDiff.toFixed(1) + "%"));
    k.addStat("判定（Bonferroni α/4）", verdict);
  }

  k.note.textContent = "採用公開示意樣本量（4 切片共 N=1000）即時計算精確 Wilson 95% 置信區間與雙比例 z 檢驗（Bonferroni 校正 α/4=0.0125），演示為何必須事前定義切片且不對幾十條樣本做偽精確釋出決策。";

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
