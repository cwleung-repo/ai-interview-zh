/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Quantitative classifier risk-score triage axis (s in [0, 1]) splitting 100 illustrative
 *   items into Fast Pass, Grey-Zone LLM Review, and Fast Block, grounded in knowledge/full/t8.json["t8q4"].
 * - Disclosed 10-bin score histogram sums to 100 (schematic distribution, not production traffic).
 *   Moving thresholds recomputes exact fast-path %, LLM grey-zone %, and structured-evidence coverage live.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* Disclosed 10-bin illustrative traffic distribution across classifier risk score [0.0..1.0], sum = 100 */
  var BINS = [
    { lo: 0.0, hi: 0.1, n: 44 },
    { lo: 0.1, hi: 0.2, n: 22 },
    { lo: 0.2, hi: 0.3, n: 9 },
    { lo: 0.3, hi: 0.4, n: 5 },
    { lo: 0.4, hi: 0.5, n: 3 },
    { lo: 0.5, hi: 0.6, n: 2 },
    { lo: 0.6, hi: 0.7, n: 2 },
    { lo: 0.7, hi: 0.8, n: 3 },
    { lo: 0.8, hi: 0.9, n: 4 },
    { lo: 0.9, hi: 1.0, n: 6 }
  ];
  var TOTAL = 100;

  var PRESETS = [
    {
      id: "bal", name: "1. 均衡分層 [0.3, 0.7]", mobName: "[0.3, 0.7]", lo: 0.3, hi: 0.7,
      descD: "88% 明確樣本走毫秒級分類器（75% 直通 + 13% 直攔），僅 12% 語義灰區升級 LLM 輸出結構化證據。",
      descM: ["88% 走毫秒級分類器（直通+直攔），", "僅 12% 灰區升級 LLM 給政策與證據。"]
    },
    {
      id: "wide", name: "2. 寬灰區 [0.2, 0.8]", mobName: "[0.2, 0.8]", lo: 0.2, hi: 0.8,
      descD: "把灰區放寬到 [0.2, 0.8]：LLM 複核升至 24%，進一步壓低誤殺/漏放，但算力與尾延遲翻倍。",
      descM: ["LLM 複核升至 24%，進一步降誤殺，", "但算力預算與尾延遲同步翻倍。"]
    },
    {
      id: "all", name: "3. 全量 LLM [0.0, 1.0]", mobName: "全量 LLM", lo: 0.0, hi: 1.0,
      descD: "反面模式：100% 流量直喂 LLM，成本與延遲撐不住，且大模型對已知模板違規並不比蒸餾分類器更穩。",
      descM: ["反面：100% 流量走 LLM 成本爆炸，", "且模板違規並不比小分類器準。"]
    }
  ];

  function tally(lo, hi) {
    var pass = 0, llm = 0, block = 0;
    for (var i = 0; i < BINS.length; i++) {
      var mid = (BINS[i].lo + BINS[i].hi) / 2;
      if (mid < lo) pass += BINS[i].n;
      else if (mid > hi) block += BINS[i].n;
      else llm += BINS[i].n;
    }
    return { pass: pass, llm: llm, block: block, fast: pass + block };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // default: balanced tiering [0.3, 0.7]
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種灰區閾值（或 Tab 後按方向鍵）：分類器消化兩頭確定流量，LLM 只審中間灰區並輸出政策條目與證據。";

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
    var H = mob ? 500 : 446;
    var x0 = mob ? 44 : 66;
    var x1 = mob ? 344 : 684;
    var y0 = mob ? 148 : 134;
    var y1 = mob ? 326 : 312;

    function X(s) { return x0 + s * (x1 - x0); }
    function Y(v) { return y1 - (v / 50) * (y1 - y0); }

    svg = k.svgBox("分級內容稽核：毫秒級分類器消化兩頭，LLM 專攻中間灰區");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "分類器風險分直方圖與分級路由：100 條示意樣本按風險分劃分為低風險直通、灰區升級 LLM 與高風險直攔三段。");

    if (mob) {
      T(12, 24, "分級稽核：分類器消化兩頭", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "LLM 只審語義複雜的灰區難例", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "100 條示意風險分分佈；切灰區閾值重算佔比", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "分級稽核：毫秒級分類器消化兩頭確定流量，LLM 專攻中間語義灰區", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "以 100 條示意樣本的風險分分佈演示分層路由（真實閾值須由離線標註集校準，不可照抄）", 12.5, { fill: MUTE });
    }

    els = { chips: [], bars: [], dynG: null, read: [], X: X, Y: Y, x0: x0, x1: x1, y0: y0, y1: y1 };

    /* 3 preset chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < PRESETS.length; i++) {
      var pr = PRESETS[i];
      var tl = tally(pr.lo, pr.hi);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? pr.mobName : pr.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "LLM 佔 " + tl.llm + "%", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-preset", pr.id);
      hit.setAttribute("aria-label", pr.name + "：快速分類器處理 " + tl.fast + "%，LLM 灰區 " + tl.llm + "%");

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
          } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault(); select(Math.min(2, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(2, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Y grid & ticks */
    var yTicks = [0, 15, 30, 45];
    for (var yi = 0; yi < yTicks.length; yi++) {
      var yv = yTicks[yi];
      var yy = Y(yv);
      LN(x0, yy, x1, yy, { stroke: yv === 0 ? INK : RULE, "stroke-width": yv === 0 ? 1.3 : 1 });
      T(x0 - 8, yy + 4, yv + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    }
    T(x0, y0 - 8, "示意樣本佔比", 11.5, { fill: MUTE });
    LN(x0, y0, x0, y1, { stroke: INK, "stroke-width": 1.2 });

    /* X axis ticks (0.0 .. 1.0) */
    var xTicks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
    for (var xi = 0; xi < xTicks.length; xi++) {
      var xv = xTicks[xi];
      var xx = X(xv);
      LN(xx, y1, xx, y1 + 4, { stroke: INK, "stroke-width": 1 });
      T(xx, y1 + 17, xv.toFixed(1), 11.5, {
        "text-anchor": xi === xTicks.length - 1 ? "end" : (xi === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    T(x1, y1 + 33, "分類器風險分 s（0=安全 → 1=高危）", 11.5, { "text-anchor": "end", fill: MUTE });

    /* Dynamic grey-zone shading + 10 histogram bars + threshold lines */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = y1 + (mob ? 56 : 54);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "LLM 輸出 policy+證據片段；人審與申訴迴流再蒸餾。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "閉環要點：LLM 輸出政策條目+嚴重級+證據片段+置信度（非一句違規）；高曝光/申訴進人審並回流蒸餾分類器。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(PRESETS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var pr = PRESETS[sel];
    var tl = tally(pr.lo, pr.hi);
    var isAnti = sel === 2;
    var X = els.X, Y = els.Y, y0 = els.y0, y1 = els.y1;

    for (var i = 0; i < PRESETS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? RED : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(176,52,77,.08)" : "rgba(53,83,255,.08)") : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    /* Grey-zone band shading */
    var gx0 = X(pr.lo), gx1 = X(pr.hi);
    dg.appendChild(k.S("rect", {
      x: gx0, y: y0, width: Math.max(2, gx1 - gx0), height: y1 - y0,
      fill: isAnti ? RED : BP, opacity: 0.075, "pointer-events": "none"
    }));

    /* 10 score histogram bars */
    var slotW = (els.x1 - els.x0) / BINS.length;
    var barW = slotW - (mob ? 4 : 8);
    for (var bi = 0; bi < BINS.length; bi++) {
      var b = BINS[bi];
      var mid = (b.lo + b.hi) / 2;
      var bx = X(b.lo) + (slotW - barW) / 2;
      var by = Y(b.n);
      var zone = mid < pr.lo ? "pass" : (mid > pr.hi ? "block" : "llm");
      var bCol = zone === "llm" ? (isAnti ? RED : BP) : (zone === "block" ? BROWN : MUTE);
      dg.appendChild(k.S("rect", {
        x: bx, y: by, width: barW, height: Math.max(2, y1 - by), rx: 1.5,
        fill: bCol, opacity: zone === "pass" ? 0.45 : 0.85
      }));
    }

    /* Threshold vertical lines + pointed annotation */
    if (!isAnti) {
      dg.appendChild(k.S("line", { x1: gx0, y1: y0, x2: gx0, y2: y1, stroke: BP, "stroke-width": 1.6, "stroke-dasharray": "4 3" }));
      dg.appendChild(k.S("line", { x1: gx1, y1: y0, x2: gx1, y2: y1, stroke: BROWN, "stroke-width": 1.6, "stroke-dasharray": "4 3" }));
      dt((gx0 + gx1) / 2, y0 + 18, "灰區升級 LLM：" + tl.llm + "%", mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: BP, "font-weight": 700
      });
      dt(X(pr.hi) + 4, y0 + 44, "直攔 " + tl.block + "%", 11.5, { fill: BROWN, "font-weight": 700 });
    } else {
      dt(X(0.55), y0 + 22, "全量 100% 走 LLM（成本與延遲失控）", mob ? 11.5 : 13, {
        "text-anchor": "middle", fill: RED, "font-weight": 700
      });
    }

    if (mob) {
      els.read[0].textContent = pr.mobName + "：分類器 " + tl.fast + "% · LLM " + tl.llm + "%";
      els.read[0].style.fill = isAnti ? RED : BP;
      els.read[1].textContent = pr.descM[0];
      els.read[2].textContent = pr.descM[1];
    } else {
      els.read[0].textContent =
        pr.name + "：直通 " + tl.pass + "% · 灰區 LLM " + tl.llm + "% · 直攔 " + tl.block + "%（快速分類器消化 " + tl.fast + "%）";
      els.read[0].style.fill = isAnti ? RED : BP;
      els.read[1].textContent = pr.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("灰區閾值 [lo, hi]", "[" + pr.lo.toFixed(1) + ", " + pr.hi.toFixed(1) + "]");
    k.addStat("快速分類器（直通+直攔）", tl.fast + "%（" + tl.pass + "% + " + tl.block + "%）");
    k.addStat("升級 LLM 灰區", tl.llm + "%");
    k.addStat("LLM 輸出契約", "政策條目 + 嚴重級 + 證據 + 置信度");
  }

  k.note.textContent = "直方圖採用公開 100 條示意風險分分佈（非線上真實比例）；生產中須先做諧音/拆字/OCR 歸一化，並用離線標註集校準閾值與分檔混淆矩陣。";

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
