/* t1q14 — P/D 分離：KV 傳輸能不能藏住，決定這筆賬劃不划算 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q14"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  var LAYERS = 8;                     // 示意：8 層，每層計算等量
  var RATIOS = [0.25, 0.5, 1, 2, 4];  // 每層 KV 傳輸 / 每層計算（相對）
  var sel = 1, ratio = RATIOS[sel];

  function fmt(v) {
    var s = (Math.round(v * 100) / 100).toFixed(2);
    return s.replace(/\.00$/, "").replace(/(\.[0-9])0$/, "$1");
  }

  // 一層算完就發該層 KV；多層走同一條鏈路，所以傳送序列。
  function schedule(t) {
    var end = 0, i, start, blocks = [];
    for (i = 0; i < LAYERS; i++) {
      start = Math.max(i + 1, end);
      end = start + t;
      blocks.push({ s: start, e: end });
    }
    var total = Math.max(LAYERS, end);
    return { total: total, exp: total - LAYERS, blocks: blocks };
  }

  function draw(refocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 420 : 396;
    var x0 = mob ? 58 : 74;
    var x1 = W - (mob ? 12 : 22);
    var laneH = mob ? 17 : 19;

    var aTitle = mob ? 94 : 92;
    var aC = aTitle + 12;
    var aT = aC + laneH + 3;
    var bTitle = aT + laneH + 21;
    var bC = bTitle + 12;
    var bT = bC + laneH + 3;
    var yAxis = bT + laneH + 15;

    var A = { total: LAYERS + LAYERS * ratio, exp: LAYERS * ratio };
    var B = schedule(ratio);
    var Tmax = Math.max(A.total, B.total);

    function xOf(t) { return x0 + (t / Tmax) * (x1 - x0); }

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      svg.appendChild(t);
      return t;
    }

    var svg = k.svgBox("P/D 分離後 KV 傳輸的外露時間：整段傳 vs 按層流水");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");

    /* 標題與讀圖結論 */
    var title = "KV 傳輸藏不住，P/D 分離就不划算";
    T(8, mob ? 24 : 26, title, mob ? 17 : 18, { fill: "var(--ink)", "font-weight": 700 });

    if (mob) {
      T(8, 42, "算完再傳：傳輸全程外露。", 11, { fill: "var(--ink-mute)" });
      T(8, 58, "算一層傳一層：只露最後一層。", 11, { fill: "var(--ink-mute)" });
    } else {
      T(8, 46, "同一段 prefill：算完再傳，傳輸全程外露；算一層傳一層，只露最後一層。", 12, { fill: "var(--ink-mute)" });
    }

    var head = ratio <= 1
      ? "傳輸 ≤ 計算：流水只露最後一塊（" + fmt(B.exp) + " 單位）"
      : "傳輸 > 計算：傳送排隊，外露 " + fmt(B.exp) + " 單位";
    T(8, mob ? 78 : 66, head, mob ? 11 : 12, { fill: "var(--blueprint)", "font-weight": 700 });

    /* 行標題 + 兩行各自的外露讀數 */
    T(8, aTitle, "① 整段算完再傳", mob ? 12 : 13, { fill: "var(--ink)", "font-weight": 700 });
    T(x1, aTitle, "外露 " + fmt(A.exp) + " 單位", mob ? 10 : 11, { "text-anchor": "end", fill: "var(--lab-brown-1, #8a5a2b)", "font-weight": 700 });
    T(8, bTitle, mob ? "② 按層流水：算一層發一層" : "② 按層流水：算一層就發該層的 KV", mob ? 12 : 13, { fill: "var(--ink)", "font-weight": 700 });
    T(x1, bTitle, "外露 " + fmt(B.exp) + " 單位", mob ? 10 : 11, { "text-anchor": "end", fill: "var(--lab-brown-1, #8a5a2b)", "font-weight": 700 });

    /* 四條泳道底 */
    [aC, aT, bC, bT].forEach(function (y) {
      svg.appendChild(k.S("rect", { x: x0, y: y, width: x1 - x0, height: laneH, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
    T(8, aC + laneH / 2 + 4, "計算", 10, { fill: "var(--ink)" });
    T(8, aT + laneH / 2 + 4, "傳輸", 10, { fill: "var(--ink)" });
    T(8, bC + laneH / 2 + 4, "計算", 10, { fill: "var(--ink)" });
    T(8, bT + laneH / 2 + 4, "傳輸", 10, { fill: "var(--ink)" });

    /* prefill 結束後只剩傳輸的區域 */
    var pEnd = xOf(LAYERS);
    svg.appendChild(k.S("rect", { x: pEnd, y: aC, width: Math.max(0, x1 - pEnd), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.07 }));
    svg.appendChild(k.S("rect", { x: pEnd, y: bC, width: Math.max(0, x1 - pEnd), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.07 }));

    /* 豎向網格 */
    var step = Tmax <= 12 ? 2 : (Tmax <= 24 ? 4 : 8);
    for (var g = 0; g <= Tmax; g += step) {
      var gx = xOf(g);
      svg.appendChild(k.S("line", { x1: gx, y1: aC, x2: gx, y2: bT + laneH, stroke: "var(--rule-soft)", "stroke-width": 1, opacity: 0.55 }));
    }

    /* 計算：8 個格子，一個格子 = 一層 */
    var i, cx2, cw;
    for (i = 0; i < LAYERS; i++) {
      cx2 = xOf(i); cw = xOf(i + 1) - cx2;
      svg.appendChild(k.S("rect", { x: cx2 + 0.6, y: aC, width: Math.max(1, cw - 1.2), height: laneH, fill: "var(--blueprint)" }));
      svg.appendChild(k.S("rect", { x: cx2 + 0.6, y: bC, width: Math.max(1, cw - 1.2), height: laneH, fill: "var(--blueprint)" }));
    }

    /* ① 整段：全部算完再一次性傳 */
    var ax0 = xOf(LAYERS), ax1 = xOf(LAYERS + A.exp);
    svg.appendChild(k.S("rect", { x: ax0, y: aT, width: Math.max(1, ax1 - ax0), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.92 }));
    if (ax1 - ax0 > 96) {
      T((ax0 + ax1) / 2, aT + laneH / 2 + 4, "整段 KV", 10, { "text-anchor": "middle", fill: "var(--bg)" });
    }

    /* ② 逐層：算完一層就發一層，傳輸序列排隊 */
    B.blocks.forEach(function (b) {
      var bx0 = xOf(b.s), bx1 = xOf(b.e);
      svg.appendChild(k.S("rect", { x: bx0 + 0.5, y: bT, width: Math.max(1, bx1 - bx0 - 1), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.92 }));
    });

    /* 流水尾巴露出來的那一塊 */
    var tail = xOf(B.total) - pEnd;
    if (tail > 70) {
      T(pEnd + tail / 2, bT + laneH / 2 + 4, "外露", 10, { "text-anchor": "middle", fill: "var(--bg)", "font-weight": 700 });
    }

    /* prefill 結束線 */
    svg.appendChild(k.S("line", { x1: pEnd, y1: aC - 3, x2: pEnd, y2: bT + laneH, stroke: "var(--ink-mute)", "stroke-width": 1, "stroke-dasharray": "3 3" }));
    var pfLab = "prefill 結束";
    if (pEnd + 64 < x1 - 66) {
      T(pEnd + 6, aC - 6, pfLab, 10, { fill: "var(--ink-mute)" });
    } else {
      T(pEnd - 6, aC - 6, pfLab, 10, { "text-anchor": "end", fill: "var(--ink-mute)" });
    }

    /* 時間軸 */
    var tickY = yAxis + 15, unitY = yAxis + 30;
    svg.appendChild(k.S("line", { x1: x0, y1: yAxis, x2: x1, y2: yAxis, stroke: "var(--ink)", "stroke-width": 1.2 }));
    for (g = 0; g <= Tmax; g += step) {
      var tx = xOf(g);
      svg.appendChild(k.S("line", { x1: tx, y1: yAxis, x2: tx, y2: yAxis + 4, stroke: "var(--ink)", "stroke-width": 1 }));
      T(tx, tickY, String(g), 10, { "text-anchor": "middle", fill: "var(--ink-mute)" });
    }
    T(x0, unitY, "1 單位 = 一層計算", 10, { fill: "var(--ink-mute)" });

    /* 圖例 */
    T(x1, unitY, "KV 傳輸", 10, { "text-anchor": "end", fill: "var(--ink-mute)" });
    svg.appendChild(k.S("rect", { x: x1 - 47, y: unitY - 8, width: 8, height: 8, fill: "var(--lab-brown-1, #8a5a2b)" }));
    T(x1 - 55, unitY, "計算（" + LAYERS + " 層）", 10, { "text-anchor": "end", fill: "var(--ink-mute)" });
    svg.appendChild(k.S("rect", { x: x1 - 122, y: unitY - 8, width: 8, height: 8, fill: "var(--blueprint)" }));

    /* 比例選擇 */
    var selY = unitY + 28;
    var chipY = selY + 12;
    var chipH = mob ? 44 : 36;
    var chipW = mob ? 62 : 116;
    var chipGap = mob ? 6 : 14;
    var chipX = (W - (chipW * RATIOS.length + chipGap * (RATIOS.length - 1))) / 2;

    T(8, selY, mob
      ? "每層傳輸 / 每層計算 = " + fmt(ratio) + "×"
      : "每層 KV 傳輸 / 每層計算 = " + fmt(ratio) + "×　點選，或按 ← → 切換", 11, { fill: "var(--ink)" });

    RATIOS.forEach(function (r, idx) {
      var on = idx === sel;
      var cxp = chipX + idx * (chipW + chipGap);
      svg.appendChild(k.S("rect", {
        x: cxp, y: chipY, width: chipW, height: chipH, rx: 3,
        fill: on ? "rgba(138,90,43,0.10)" : "var(--bg-surface)",
        stroke: on ? "var(--lab-brown-1, #8a5a2b)" : "var(--rule-soft)",
        "stroke-width": on ? 1.8 : 1
      }));
      T(cxp + chipW / 2, chipY + chipH / 2 + (mob ? 5 : 4), fmt(r) + "×", mob ? 12 : 13, {
        "text-anchor": "middle",
        fill: on ? "var(--lab-brown-1, #8a5a2b)" : "var(--ink)",
        "font-weight": on ? 700 : 400
      });
      var ring = k.S("rect", { x: cxp + 3, y: chipY + 3, width: chipW - 6, height: chipH - 6, rx: 2, fill: "none", stroke: "var(--ink)", "stroke-width": 1.6, opacity: 0 });
      svg.appendChild(ring);

      var hit = k.S("rect", {
        x: cxp, y: chipY, width: chipW, height: chipH, fill: "transparent",
        "pointer-events": "all", tabindex: "0", role: "button",
        "aria-label": "每層 KV 傳輸取每層計算的 " + fmt(r) + " 倍",
        "aria-pressed": on ? "true" : "false"
      });
      hit.setAttribute("data-idx", String(idx));
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { pick(idx, true); });
      hit.addEventListener("focus", function () { ring.setAttribute("opacity", 1); });
      hit.addEventListener("blur", function () { ring.setAttribute("opacity", 0); });
      hit.addEventListener("keydown", function (e) {
        var key = e.key;
        if (key === "Enter" || key === " " || key === "Spacebar") { e.preventDefault(); pick(idx, true); }
        else if (key === "ArrowRight") { e.preventDefault(); pick(idx + 1, true); }
        else if (key === "ArrowLeft") { e.preventDefault(); pick(idx - 1, true); }
      });
      svg.appendChild(hit);
    });

    /* 比例刻度說明 */
    var qualY = chipY + chipH + (mob ? 18 : 16);
    if (mob) {
      T(8, qualY, "左：傳輸 ≪ 計算（高速互聯）", 10, { fill: "var(--ink-mute)" });
      T(8, qualY + 14, "右：傳輸 ≥ 計算（普通乙太網 → 新瓶頸）", 10, { fill: "var(--ink-mute)" });
    } else {
      T(8, qualY, "左：傳輸遠小於計算 —— NVLink / IB / RDMA 這類高速互聯讓每層傳輸變小；右：傳輸 ≥ 計算 —— 普通乙太網，傳輸成為新瓶頸。", 10, { fill: "var(--ink-mute)" });
    }
    var noteY = qualY + (mob ? 34 : 22);
    if (mob) {
      T(8, noteY, "陰影 = prefill 結束後只有傳輸在跑。", 10, { fill: "var(--ink-mute)" });
      T(8, noteY + 14, "8 層示意，各層 KV 序列傳送。", 10, { fill: "var(--ink-mute)" });
    } else {
      T(8, noteY, "陰影 = prefill 結束後只有傳輸在跑；8 層示意，每層計算等量，各層 KV 走同一條鏈路序列傳送。", 10, { fill: "var(--ink-mute)" });
    }

    k.show(svg);
    if (refocus) {
      var target = svg.querySelector('[data-idx="' + sel + '"]');
      if (target && target.focus) target.focus();
    }

    k.clearStats();
    k.addStat("整段外露", fmt(A.exp) + " 單位");
    k.addStat("流水外露", fmt(B.exp) + " 單位");
    k.addStat("外露下降", (100 - (B.exp / A.exp) * 100).toFixed(1) + "%");
    k.addStat("判定", ratio <= 1 ? "傳輸藏得住" : "傳輸成為新瓶頸");
    k.note.textContent = "8 層、每層計算 1 個單位都是示意；每層 KV 傳輸取你點選的比例，各層 KV 走同一條鏈路序列傳送。外露 = prefill 結束後 decode 只能等的傳輸時間；跨節點的額外一跳與排隊沒有畫進來。";
  }

  function pick(i, focus) {
    if (i < 0) i = 0;
    if (i > RATIOS.length - 1) i = RATIOS.length - 1;
    sel = i; ratio = RATIOS[i];
    draw(focus);
  }

  var rz;
  window.addEventListener("resize", function () {
    clearTimeout(rz);
    rz = setTimeout(function () { draw(false); }, 120);
  });

  pick(sel, false);
};
