/* t1q14 — P/D 分离：KV 传输能不能藏住，决定这笔账划不划算 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q14"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  var LAYERS = 8;                     // 示意：8 层，每层计算等量
  var RATIOS = [0.25, 0.5, 1, 2, 4];  // 每层 KV 传输 / 每层计算（相对）
  var sel = 1, ratio = RATIOS[sel];

  function fmt(v) {
    var s = (Math.round(v * 100) / 100).toFixed(2);
    return s.replace(/\.00$/, "").replace(/(\.[0-9])0$/, "$1");
  }

  // 一层算完就发该层 KV；多层走同一条链路，所以发送串行。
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

    var svg = k.svgBox("P/D 分离后 KV 传输的外露时间：整段传 vs 按层流水");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");

    /* 标题与读图结论 */
    var title = "KV 传输藏不住，P/D 分离就不划算";
    T(8, mob ? 24 : 26, title, mob ? 17 : 18, { fill: "var(--ink)", "font-weight": 700 });

    if (mob) {
      T(8, 42, "算完再传：传输全程外露。", 11, { fill: "var(--ink-mute)" });
      T(8, 58, "算一层传一层：只露最后一层。", 11, { fill: "var(--ink-mute)" });
    } else {
      T(8, 46, "同一段 prefill：算完再传，传输全程外露；算一层传一层，只露最后一层。", 12, { fill: "var(--ink-mute)" });
    }

    var head = ratio <= 1
      ? "传输 ≤ 计算：流水只露最后一块（" + fmt(B.exp) + " 单位）"
      : "传输 > 计算：传送排队，外露 " + fmt(B.exp) + " 单位";
    T(8, mob ? 78 : 66, head, mob ? 11 : 12, { fill: "var(--blueprint)", "font-weight": 700 });

    /* 行标题 + 两行各自的外露读数 */
    T(8, aTitle, "① 整段算完再传", mob ? 12 : 13, { fill: "var(--ink)", "font-weight": 700 });
    T(x1, aTitle, "外露 " + fmt(A.exp) + " 单位", mob ? 10 : 11, { "text-anchor": "end", fill: "var(--lab-brown-1, #8a5a2b)", "font-weight": 700 });
    T(8, bTitle, mob ? "② 按层流水：算一层发一层" : "② 按层流水：算一层就发该层的 KV", mob ? 12 : 13, { fill: "var(--ink)", "font-weight": 700 });
    T(x1, bTitle, "外露 " + fmt(B.exp) + " 单位", mob ? 10 : 11, { "text-anchor": "end", fill: "var(--lab-brown-1, #8a5a2b)", "font-weight": 700 });

    /* 四条泳道底 */
    [aC, aT, bC, bT].forEach(function (y) {
      svg.appendChild(k.S("rect", { x: x0, y: y, width: x1 - x0, height: laneH, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
    T(8, aC + laneH / 2 + 4, "计算", 10, { fill: "var(--ink)" });
    T(8, aT + laneH / 2 + 4, "传输", 10, { fill: "var(--ink)" });
    T(8, bC + laneH / 2 + 4, "计算", 10, { fill: "var(--ink)" });
    T(8, bT + laneH / 2 + 4, "传输", 10, { fill: "var(--ink)" });

    /* prefill 结束后只剩传输的区域 */
    var pEnd = xOf(LAYERS);
    svg.appendChild(k.S("rect", { x: pEnd, y: aC, width: Math.max(0, x1 - pEnd), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.07 }));
    svg.appendChild(k.S("rect", { x: pEnd, y: bC, width: Math.max(0, x1 - pEnd), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.07 }));

    /* 竖向网格 */
    var step = Tmax <= 12 ? 2 : (Tmax <= 24 ? 4 : 8);
    for (var g = 0; g <= Tmax; g += step) {
      var gx = xOf(g);
      svg.appendChild(k.S("line", { x1: gx, y1: aC, x2: gx, y2: bT + laneH, stroke: "var(--rule-soft)", "stroke-width": 1, opacity: 0.55 }));
    }

    /* 计算：8 个格子，一个格子 = 一层 */
    var i, cx2, cw;
    for (i = 0; i < LAYERS; i++) {
      cx2 = xOf(i); cw = xOf(i + 1) - cx2;
      svg.appendChild(k.S("rect", { x: cx2 + 0.6, y: aC, width: Math.max(1, cw - 1.2), height: laneH, fill: "var(--blueprint)" }));
      svg.appendChild(k.S("rect", { x: cx2 + 0.6, y: bC, width: Math.max(1, cw - 1.2), height: laneH, fill: "var(--blueprint)" }));
    }

    /* ① 整段：全部算完再一次性传 */
    var ax0 = xOf(LAYERS), ax1 = xOf(LAYERS + A.exp);
    svg.appendChild(k.S("rect", { x: ax0, y: aT, width: Math.max(1, ax1 - ax0), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.92 }));
    if (ax1 - ax0 > 96) {
      T((ax0 + ax1) / 2, aT + laneH / 2 + 4, "整段 KV", 10, { "text-anchor": "middle", fill: "var(--bg)" });
    }

    /* ② 逐层：算完一层就发一层，传输串行排队 */
    B.blocks.forEach(function (b) {
      var bx0 = xOf(b.s), bx1 = xOf(b.e);
      svg.appendChild(k.S("rect", { x: bx0 + 0.5, y: bT, width: Math.max(1, bx1 - bx0 - 1), height: laneH, fill: "var(--lab-brown-1, #8a5a2b)", opacity: 0.92 }));
    });

    /* 流水尾巴露出来的那一块 */
    var tail = xOf(B.total) - pEnd;
    if (tail > 70) {
      T(pEnd + tail / 2, bT + laneH / 2 + 4, "外露", 10, { "text-anchor": "middle", fill: "var(--bg)", "font-weight": 700 });
    }

    /* prefill 结束线 */
    svg.appendChild(k.S("line", { x1: pEnd, y1: aC - 3, x2: pEnd, y2: bT + laneH, stroke: "var(--ink-mute)", "stroke-width": 1, "stroke-dasharray": "3 3" }));
    var pfLab = "prefill 结束";
    if (pEnd + 64 < x1 - 66) {
      T(pEnd + 6, aC - 6, pfLab, 10, { fill: "var(--ink-mute)" });
    } else {
      T(pEnd - 6, aC - 6, pfLab, 10, { "text-anchor": "end", fill: "var(--ink-mute)" });
    }

    /* 时间轴 */
    var tickY = yAxis + 15, unitY = yAxis + 30;
    svg.appendChild(k.S("line", { x1: x0, y1: yAxis, x2: x1, y2: yAxis, stroke: "var(--ink)", "stroke-width": 1.2 }));
    for (g = 0; g <= Tmax; g += step) {
      var tx = xOf(g);
      svg.appendChild(k.S("line", { x1: tx, y1: yAxis, x2: tx, y2: yAxis + 4, stroke: "var(--ink)", "stroke-width": 1 }));
      T(tx, tickY, String(g), 10, { "text-anchor": "middle", fill: "var(--ink-mute)" });
    }
    T(x0, unitY, "1 单位 = 一层计算", 10, { fill: "var(--ink-mute)" });

    /* 图例 */
    T(x1, unitY, "KV 传输", 10, { "text-anchor": "end", fill: "var(--ink-mute)" });
    svg.appendChild(k.S("rect", { x: x1 - 47, y: unitY - 8, width: 8, height: 8, fill: "var(--lab-brown-1, #8a5a2b)" }));
    T(x1 - 55, unitY, "计算（" + LAYERS + " 层）", 10, { "text-anchor": "end", fill: "var(--ink-mute)" });
    svg.appendChild(k.S("rect", { x: x1 - 122, y: unitY - 8, width: 8, height: 8, fill: "var(--blueprint)" }));

    /* 比例选择 */
    var selY = unitY + 28;
    var chipY = selY + 12;
    var chipH = mob ? 44 : 36;
    var chipW = mob ? 62 : 116;
    var chipGap = mob ? 6 : 14;
    var chipX = (W - (chipW * RATIOS.length + chipGap * (RATIOS.length - 1))) / 2;

    T(8, selY, mob
      ? "每层传输 / 每层计算 = " + fmt(ratio) + "×"
      : "每层 KV 传输 / 每层计算 = " + fmt(ratio) + "×　点选，或按 ← → 切换", 11, { fill: "var(--ink)" });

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
        "aria-label": "每层 KV 传输取每层计算的 " + fmt(r) + " 倍",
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

    /* 比例刻度说明 */
    var qualY = chipY + chipH + (mob ? 18 : 16);
    if (mob) {
      T(8, qualY, "左：传输 ≪ 计算（高速互联）", 10, { fill: "var(--ink-mute)" });
      T(8, qualY + 14, "右：传输 ≥ 计算（普通以太网 → 新瓶颈）", 10, { fill: "var(--ink-mute)" });
    } else {
      T(8, qualY, "左：传输远小于计算 —— NVLink / IB / RDMA 这类高速互联让每层传输变小；右：传输 ≥ 计算 —— 普通以太网，传输成为新瓶颈。", 10, { fill: "var(--ink-mute)" });
    }
    var noteY = qualY + (mob ? 34 : 22);
    if (mob) {
      T(8, noteY, "阴影 = prefill 结束后只有传输在跑。", 10, { fill: "var(--ink-mute)" });
      T(8, noteY + 14, "8 层示意，各层 KV 串行发送。", 10, { fill: "var(--ink-mute)" });
    } else {
      T(8, noteY, "阴影 = prefill 结束后只有传输在跑；8 层示意，每层计算等量，各层 KV 走同一条链路串行发送。", 10, { fill: "var(--ink-mute)" });
    }

    k.show(svg);
    if (refocus) {
      var target = svg.querySelector('[data-idx="' + sel + '"]');
      if (target && target.focus) target.focus();
    }

    k.clearStats();
    k.addStat("整段外露", fmt(A.exp) + " 单位");
    k.addStat("流水外露", fmt(B.exp) + " 单位");
    k.addStat("外露下降", (100 - (B.exp / A.exp) * 100).toFixed(1) + "%");
    k.addStat("判定", ratio <= 1 ? "传输藏得住" : "传输成为新瓶颈");
    k.note.textContent = "8 层、每层计算 1 个单位都是示意；每层 KV 传输取你点选的比例，各层 KV 走同一条链路串行发送。外露 = prefill 结束后 decode 只能等的传输时间；跨节点的额外一跳与排队没有画进来。";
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
