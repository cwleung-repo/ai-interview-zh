/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Exact 4-stage sampling pipeline (Raw -> Temp T=1.4 -> Top-k k=4 -> Top-p p=0.85)
 *   executed live on disclosed logits z = [3.6, 2.9, 2.2, 1.4, 0.4, -0.3], grounded in knowledge/full/t9.json["t9q4"].
 * - Proves visually why order matters (Temp -> Top-k -> Top-p -> renorm) and why Temp preserves rank order.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var TOKENS = [
    { name: "是", z: 3.6 },
    { name: "為", z: 2.9 },
    { name: "可", z: 2.2 },
    { name: "能", z: 1.4 },
    { name: "但", z: 0.4 },
    { name: "且", z: -0.3 }
  ];
  var TEMP = 1.4, TOP_K = 4, TOP_P = 0.85;

  function softmaxArr(arr) {
    var mx = -Infinity, i;
    for (i = 0; i < arr.length; i++) if (arr[i] > mx) mx = arr[i];
    var exps = [], sum = 0;
    for (i = 0; i < arr.length; i++) {
      var e = arr[i] === -Infinity ? 0 : Math.exp(arr[i] - mx);
      exps.push(e);
      sum += e;
    }
    return exps.map(function (e) { return sum > 0 ? e / sum : 0; });
  }

  /* Execute the exact canonical 4-step pipeline from knowledge/full/t9.json["t9q4"] */
  function runStage(stageIdx) {
    var rawZ = TOKENS.map(function (t) { return t.z; });
    if (stageIdx === 0) {
      var p0 = softmaxArr(rawZ);
      return { probs: p0, kept: [true, true, true, true, true, true], maskedMass: 0, renormX: 1.0 };
    }
    var scaled = rawZ.map(function (z) { return z / TEMP; });
    var pT = softmaxArr(scaled);
    if (stageIdx === 1) {
      return { probs: pT, kept: [true, true, true, true, true, true], maskedMass: 0, renormX: 1.0 };
    }
    /* Step 3: Top-k (k = 4), mask rest to -inf and renormalize */
    var zK = scaled.map(function (v, idx) { return idx < TOP_K ? v : -Infinity; });
    var pK = softmaxArr(zK);
    var keptK = scaled.map(function (_, idx) { return idx < TOP_K; });
    var maskedK = 0;
    for (var i = 0; i < pT.length; i++) if (!keptK[i]) maskedK += pT[i];
    if (stageIdx === 2) {
      return { probs: pK, kept: keptK, maskedMass: maskedK, renormX: 1 / (1 - maskedK) };
    }
    /* Step 4: Top-p (p = 0.85) on renormalized post-top-k probs: mask where (cum - prob) > p */
    var cum = 0, keptP = [], zP = [], maskedP = 0;
    for (var j = 0; j < pK.length; j++) {
      var keep = keptK[j] && (cum <= TOP_P);
      keptP.push(keep);
      zP.push(keep ? zK[j] : -Infinity);
      if (keptK[j] && !keep) maskedP += pK[j];
      cum += pK[j];
    }
    var pP = softmaxArr(zP);
    var keptMassFromT = 0;
    for (var m = 0; m < pT.length; m++) if (keptP[m]) keptMassFromT += pT[m];
    return { probs: pP, kept: keptP, maskedMass: 1 - keptMassFromT, renormX: 1 / keptMassFromT, cumAfterK: pK };
  }

  var STAGES = [
    { id: "raw", name: "① 原始 T=1.0", mobName: "① T=1.0" },
    { id: "temp", name: "② 溫度 T=1.4", mobName: "② T=1.4" },
    { id: "topk", name: "③ Top-k (k=4)", mobName: "③ k=4" },
    { id: "topp", name: "④ Top-p (0.85)", mobName: "④ p=0.85" }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // default: final stage showing surviving nucleus + masked ghosts
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點四步流水線（或 Tab 後按方向鍵）：嚴格按 溫度 → top-k → top-p → 重歸一 順序執行，觀察候選截斷與品質重分配。";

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
    var x0 = mob ? 46 : 68;
    var x1 = mob ? 344 : 684;
    var y0 = mob ? 148 : 134;
    var y1 = mob ? 330 : 316;

    function Y(p) { return y1 - (p / 0.70) * (y1 - y0); }

    svg = k.svgBox("溫度、Top-k 與 Top-p 取樣順序：過濾後必須重新歸一化");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "取樣流水線機率圖：在 6 個固定 logits 上依次執行溫度 T=1.4、top-k=4、top-p=0.85 與重新歸一化，展示被遮蔽候選與重歸一倍率。");

    if (mob) {
      T(12, 24, "取樣流水線：溫度 → top-k → top-p", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "溫度不改排序，每步過濾須重歸一", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "6 詞 logits [3.6, 2.9, 2.2, 1.4, 0.4, −0.3]", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "取樣順序：溫度 → top-k → top-p → 重歸一（溫度不改排序）", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "在固定 6 詞 logits [3.6, 2.9, 2.2, 1.4, 0.4, −0.3] 上逐步執行，虛線空框表示被置 −∞ 的遮蔽候選", 12.5, { fill: MUTE });
    }

    els = { chips: [], bars: [], vals: [], dynG: null, read: [], Y: Y, x0: x0, x1: x1, y0: y0, y1: y1 };

    /* 4 stage chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 3) / 4;

    for (var i = 0; i < STAGES.length; i++) {
      var stg = STAGES[i];
      var res = runStage(i);
      var keptCnt = res.kept.filter(function (b) { return b; }).length;
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? stg.mobName : stg.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, keptCnt + "/6 存活", 11.5, {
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
      hit.setAttribute("data-stage", stg.id);
      hit.setAttribute("aria-label", stg.name + "：保留 " + keptCnt + "/6 候選，首 token 機率 " + (res.probs[0] * 100).toFixed(1) + "%");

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
            e.preventDefault(); select(Math.min(STAGES.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(STAGES.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Y grid & ticks (0..60%) */
    var yTicks = [0, 0.2, 0.4, 0.6];
    for (var yi = 0; yi < yTicks.length; yi++) {
      var yv = yTicks[yi];
      var yy = Y(yv);
      LN(x0, yy, x1, yy, { stroke: yv === 0 ? INK : RULE, "stroke-width": yv === 0 ? 1.3 : 1 });
      T(x0 - 8, yy + 4, Math.round(yv * 100) + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    }
    T(x0, y0 - 8, "重歸一後取樣機率", 11.5, { fill: MUTE });
    LN(x0, y0, x0, y1, { stroke: INK, "stroke-width": 1.2 });

    /* 6 token bars */
    var nT = TOKENS.length;
    var slotW = (x1 - x0) / nT;
    var barW = Math.min(mob ? 34 : 64, slotW * 0.62);
    els.centers = [];

    for (var ti = 0; ti < nT; ti++) {
      var tk = TOKENS[ti];
      var bxC = x0 + (ti + 0.5) * slotW;
      els.centers.push(bxC);
      var bar = R(bxC - barW / 2, y1, barW, 1, { fill: BP, opacity: 0.85, rx: 2, "pointer-events": "none" });
      var val = T(bxC, y1 - 6, "", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": 700 });
      T(bxC, y1 + 17, "“" + tk.name + "”", 12, { "text-anchor": "middle", fill: INK, "font-weight": 700 });
      T(bxC, y1 + 33, (tk.z >= 0 ? "+" : "") + tk.z.toFixed(1), 11.5, { "text-anchor": "middle", fill: MUTE });
      els.bars.push(bar);
      els.vals.push(val);
    }

    /* Dynamic cutoff marker + pointed annotation */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Bottom readout */
    var rY = y1 + (mob ? 58 : 56);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "T=0 直接 argmax 防除零；重複懲罰放在溫度前。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "邊界細節：T=0 必須直接 argmax（否則 logits/0 得 NaN）；重複懲罰應作用在溫度之前，batch 內需按行構造 mask。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(STAGES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var stg = STAGES[sel];
    var res = runStage(sel);
    var pBase = runStage(1).probs; // post-temperature reference for ghost outlines
    var keptCnt = res.kept.filter(function (b) { return b; }).length;
    var Y = els.Y, y0 = els.y0, y1 = els.y1;

    for (var i = 0; i < STAGES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      c.box.style.stroke = on ? BP : RULE;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? "rgba(53,83,255,.08)" : "none";
      c.t1.style.fill = on ? BP : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    for (var ti = 0; ti < TOKENS.length; ti++) {
      var p = res.probs[ti];
      var keep = res.kept[ti];
      if (keep) {
        var topY = Y(p);
        els.bars[ti].setAttribute("y", topY.toFixed(1));
        els.bars[ti].setAttribute("height", Math.max(2, y1 - topY).toFixed(1));
        els.bars[ti].style.fill = BP;
        els.bars[ti].setAttribute("fill-opacity", ti === 0 ? "0.92" : "0.68");
        els.bars[ti].style.stroke = "none";
        els.bars[ti].removeAttribute("stroke-dasharray");
        els.vals[ti].textContent = (p * 100).toFixed(1) + "%";
        els.vals[ti].setAttribute("y", Math.max(y0 + 12, topY - 6).toFixed(1));
        els.vals[ti].style.fill = BP;
      } else {
        /* Ghost outline showing pre-mask probability mass cut to -inf */
        var ghostY = Y(pBase[ti]);
        els.bars[ti].setAttribute("y", ghostY.toFixed(1));
        els.bars[ti].setAttribute("height", Math.max(6, y1 - ghostY).toFixed(1));
        els.bars[ti].style.fill = "none";
        els.bars[ti].style.stroke = BROWN;
        els.bars[ti].setAttribute("stroke-width", "1.4");
        els.bars[ti].setAttribute("stroke-dasharray", "3 2");
        els.vals[ti].textContent = "−∞";
        els.vals[ti].setAttribute("y", Math.max(y0 + 12, ghostY - 6).toFixed(1));
        els.vals[ti].style.fill = BROWN;
      }
    }

    /* One pointed annotation for the active stage */
    var annX, annY, annStr, annAnchor = "middle", annCol = BP;
    if (sel === 0) {
      annX = els.centers[0]; annY = Math.max(y0 + 18, Y(res.probs[0]) - 24);
      annStr = "原始首詞 " + (res.probs[0] * 100).toFixed(1) + "%";
      annAnchor = "start"; annX = els.centers[0] - 10;
    } else if (sel === 1) {
      annX = els.centers[0] - 10; annY = Math.max(y0 + 18, Y(res.probs[0]) - 24);
      annStr = "T=1.4 拉平：首詞降為 " + (res.probs[0] * 100).toFixed(1) + "%，排序不變";
      annAnchor = "start";
    } else {
      var cutIdx = sel === 2 ? TOP_K : keptCnt;
      var cutX = (els.centers[cutIdx - 1] + els.centers[cutIdx]) / 2;
      dg.appendChild(k.S("line", {
        x1: cutX, y1: y0 + 20, x2: cutX, y2: y1,
        stroke: BROWN, "stroke-width": 1.6, "stroke-dasharray": "4 3"
      }));
      annX = mob ? (els.x1 - 2) : cutX;
      annAnchor = mob ? "end" : "middle";
      annY = y0 + 14;
      annCol = BROWN;
      annStr = sel === 2
        ? ("Top-k 截斷線：丟棄 " + (res.maskedMass * 100).toFixed(1) + "% → 重歸一 ×" + res.renormX.toFixed(2))
        : ("Top-p=0.85 截斷：剩 " + keptCnt + " 詞 → 重歸一 ×" + res.renormX.toFixed(2));
    }
    var at = k.text(annX, annY, annStr, { "text-anchor": annAnchor, fill: annCol, "font-weight": 700 });
    at.style.setProperty("font-size", (mob ? 11.5 : 12.5) + "px", "important");
    at.style.pointerEvents = "none";
    dg.appendChild(at);

    var dLines = [
      {
        d: "原始分佈（T=1.0）：6 詞全部存活，首詞“是”佔 " + (res.probs[0] * 100).toFixed(1) + "%，作為後續變換的對照基線。",
        m: ["6 詞全存活，首詞佔 " + (res.probs[0] * 100).toFixed(1) + "%，", "作為後續溫度與截斷的基線。"]
      },
      {
        d: "除以 T=1.4 後分布更平緩，首詞降到 " + (res.probs[0] * 100).toFixed(1) + "%，但 6 個詞的相對排序嚴格不變（單調變換）。",
        m: ["T=1.4 把首詞拉低至 " + (res.probs[0] * 100).toFixed(1) + "%，", "但 6 詞相對排序嚴格不變。"]
      },
      {
        d: "Top-k (k=4) 把第 5、6 詞置 −∞（遮蔽 " + (res.maskedMass * 100).toFixed(1) + "% 品質），剩餘 4 詞重新歸一化放大 " + res.renormX.toFixed(2) + "×。",
        m: ["k=4 遮蔽後 2 詞（" + (res.maskedMass * 100).toFixed(1) + "% 品質），", "剩餘 4 詞重歸一放大 " + res.renormX.toFixed(2) + "×。"]
      },
      {
        d: "在 Top-k 重歸一後的機率上再按 cum−probs > 0.85 截斷：僅保留 " + keptCnt + " 詞，總計遮蔽 " + (res.maskedMass * 100).toFixed(1) + "% 品質。",
        m: ["按重歸一後累計和截斷至 p=0.85：", "僅留 " + keptCnt + " 詞，總放大 " + res.renormX.toFixed(2) + "×。"]
      }
    ][sel];

    if (mob) {
      els.read[0].textContent = stg.name + "：" + keptCnt + "/6 存活 · 首詞 " + (res.probs[0] * 100).toFixed(1) + "%";
      els.read[1].textContent = dLines.m[0];
      els.read[2].textContent = dLines.m[1];
    } else {
      els.read[0].textContent =
        stg.name + "：保留 " + keptCnt + "/6 候選 · 首詞機率 " + (res.probs[0] * 100).toFixed(1) +
        "% · 重歸一倍率 ×" + res.renormX.toFixed(2);
      els.read[1].textContent = dLines.d;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("當前階段", stg.name);
    k.addStat("存活候選數", keptCnt + " / 6");
    k.addStat("首詞機率 p₁", (res.probs[0] * 100).toFixed(1) + "%（排序不變）");
    k.addStat("累計遮蔽 / 重歸一", (res.maskedMass * 100).toFixed(1) + "% · ×" + res.renormX.toFixed(2));
  }

  k.note.textContent = "在 6 詞演示 logits 上按 溫度 → top-k → top-p → 重歸一 即時計算；top-p 必須基於重歸一後的機率算 cumsum，否則閾值含義會隨 k 改變而漂移。";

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
