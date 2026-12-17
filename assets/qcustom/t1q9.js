window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* 题面常量：70B 权重（bf16 每 token 读 140 GB）、H100 HBM 3.35 TB/s、拐点约 295 FLOP/Byte。
     tok/s = 带宽 ÷ 每 token 字节；算力屋顶 = 拐点 × 带宽 ÷（2 FLOP/参数 × 70B）。 */
  var P = 70e9, BW = 3.35e12, KNEE = 295;
  var CEIL = KNEE * BW / (2 * P);
  var STATES = [
    { name: "bf16", b: 2 },
    { name: "int8", b: 1 },
    { name: "int4", b: 0.5 }
  ];
  var BLUE = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var SOFT = "var(--ink-soft)";
  var RULE = "var(--rule-soft)";

  var XMIN = 0.5, XMAX = 1000, YMIN = 10, YMAX = 20000;
  var LX0 = Math.log(XMIN) / Math.LN10, LX1 = Math.log(XMAX) / Math.LN10;
  var LY0 = Math.log(YMIN) / Math.LN10, LY1 = Math.log(YMAX) / Math.LN10;

  var mob = window.innerWidth <= 640;
  var sel = 0;
  var svg, lx, ly, lastW = 0;
  var dotEl = [], tagEl = [], hitEl = [], haloEl = [], ringEl = [];
  var rowBg = [], rowAcc = [], rowName = [], rowBar = [], rowGB = [], rowTok = [], rowMult = [], rowGlyph = [];
  var hrLine, hrText;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点 bf16 / int8 / int4：字节减半，理论 tok/s 就翻倍，点沿带宽屋顶右移。";

  function bytesOf(s) { return P * s.b; }          /* 每 token 读入的权重字节 */
  function tokOf(s) { return BW / bytesOf(s); }     /* 带宽除法 */
  function aiOf(s) { return 2 / s.b; }              /* 2 FLOP/参数 ÷ 每参数字节 */
  function fGB(v) { return (v / 1e9).toFixed(0) + " GB"; }
  function fTps(v) { return "≈" + Math.round(v); }
  function fMs(v) { return (1000 / v).toFixed(1) + " ms"; }

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.setAttribute("pointer-events", "none");
    return t;
  }
  function tickLabel(v) {
    return v === 1000 ? "1k" : String(v);
  }

  function draw() {
    /* 桌面宽度按 stage 实际宽度取 600–720，避免 641–759px 处 720 视框被压到 0.82 倍、字变小 */
    var stageW = k.stage ? k.stage.clientWidth : 0;
    var W = mob ? 360 : (stageW ? Math.max(600, Math.min(720, Math.round(stageW))) : 720);
    var H = mob ? 520 : 490;
    lastW = W;
    var x0 = mob ? 40 : 58, x1 = mob ? 350 : W - 14;
    var yT = mob ? 104 : 80, yB = mob ? 356 : 332;
    var stripTop = mob ? 432 : 408, rowH = 26;
    var PLW = x1 - x0, PLH = yB - yT;
    var fsTitle = mob ? 16.5 : 18, fsLab = 10.5;
    var fsAxis = 11;

    lx = function (a) { return x0 + (Math.log(a) / Math.LN10 - LX0) / (LX1 - LX0) * PLW; };
    ly = function (v) { return yB - (Math.log(v) / Math.LN10 - LY0) / (LY1 - LY0) * PLH; };

    dotEl = []; tagEl = []; hitEl = []; haloEl = []; ringEl = [];
    rowBg = []; rowAcc = []; rowName = []; rowBar = []; rowGB = []; rowTok = []; rowMult = []; rowGlyph = [];

    svg = k.svgBox("batch=1 的 decode：三个精度都落在同一条带宽屋顶上");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "roofline 图：batch=1 的 decode，bf16 / int8 / int4 三个精度都贴在带宽屋顶上，算力屋顶在拐点之后；点圆点或按 Tab 选精度。");

    /* ---------- header ---------- */
    svg.appendChild(T(x0, mob ? 26 : 28, "batch=1 的 decode 都落在带宽屋顶上", fsTitle, { fill: INK, "font-weight": "700" }));
    if (mob) {
      svg.appendChild(T(x0, 47, "tok/s ≈ 3.35 TB/s ÷ 每 token 读取字节", fsAxis, { fill: MUTE }));
      svg.appendChild(T(x0, 64, "70B 权重，bf16 = 140 GB", fsAxis, { fill: MUTE }));
      svg.appendChild(T(x0, 96, "可达 tok/s（对数）", fsAxis, { fill: MUTE }));
    } else {
      svg.appendChild(T(x0, 50, "tok/s ≈ 3.35 TB/s ÷ 每 token 读取字节；70B 权重，bf16 = 140 GB", 11.5, { fill: MUTE }));
      svg.appendChild(T(x0, 72, "可达 tok/s（对数）", fsAxis, { fill: MUTE }));
    }

    /* ---------- axes + grid ---------- */
    svg.appendChild(k.S("line", { x1: x0, y1: yB, x2: x1, y2: yB, stroke: INK, "stroke-width": 1 }));
    svg.appendChild(k.S("line", { x1: x0, y1: yT, x2: x0, y2: yB, stroke: INK, "stroke-width": 1 }));
    [100, 1000].forEach(function (v) {
      svg.appendChild(k.S("line", { x1: x0, y1: ly(v), x2: x1, y2: ly(v), stroke: RULE, "stroke-width": 1 }));
    });
    [10, 100, 1000].forEach(function (v) {
      svg.appendChild(T(x0 - 6, ly(v) + 3.5, tickLabel(v), fsLab, { fill: MUTE, "text-anchor": "end" }));
    });
    [1, 10, 100, 1000].forEach(function (v) {
      svg.appendChild(T(lx(v), yB + 14, tickLabel(v), fsLab, { fill: MUTE, "text-anchor": v === 1000 ? "end" : "middle" }));
    });
    svg.appendChild(T(x0, yB + 30, "算术强度 FLOP/Byte（对数）→", fsAxis, { fill: MUTE }));

    /* ---------- roofs ---------- */
    var roofPts = [
      lx(XMIN) + "," + ly(BW * XMIN / (2 * P)),
      lx(KNEE) + "," + ly(CEIL),
      x1 + "," + ly(CEIL)
    ].join(" ");
    svg.appendChild(k.S("polyline", { points: roofPts, fill: "none", stroke: BLUE, "stroke-width": mob ? 2.2 : 2.5, "stroke-linejoin": "round" }));
    svg.appendChild(k.S("line", { x1: lx(KNEE), y1: yB, x2: lx(KNEE), y2: ly(CEIL), stroke: BLUE, "stroke-width": 1, "stroke-dasharray": "3 4", opacity: .5 }));
    svg.appendChild(T(lx(KNEE) - 5, yB - 6, "拐点 295", fsLab, { fill: MUTE, "text-anchor": "end" }));
    svg.appendChild(T(lx(KNEE) - 6, ly(CEIL) - 10, "算力屋顶 ≈7.1k tok/s", fsLab, { fill: SOFT, "text-anchor": "end" }));
    if (mob) {
      svg.appendChild(T(156, 271, "带宽屋顶 = 3.35 TB/s", fsAxis, { fill: SOFT }));
      svg.appendChild(T(156, 287, "÷ 每 token 读取字节", fsAxis, { fill: SOFT }));
    } else {
      svg.appendChild(T(lx(KNEE) - 8, 240, "带宽屋顶 = 3.35 TB/s ÷ 每 token 字节", fsAxis, { fill: SOFT, "text-anchor": "end" }));
    }

    /* ---------- measured band at bf16 (题面：实测 15–20 tok/s） ---------- */
    var bx = lx(1);
    var m1 = ly(15), m2 = ly(20);
    svg.appendChild(k.S("line", { x1: bx, y1: m1, x2: bx, y2: m2, stroke: MUTE, "stroke-width": 3, "stroke-linecap": "round", opacity: .55 }));
    svg.appendChild(k.S("line", { x1: bx - 2.5, y1: m1, x2: bx + 2.5, y2: m1, stroke: MUTE, "stroke-width": 1, opacity: .7 }));
    svg.appendChild(k.S("line", { x1: bx - 2.5, y1: m2, x2: bx + 2.5, y2: m2, stroke: MUTE, "stroke-width": 1, opacity: .7 }));
    svg.appendChild(T(bx + 7, (m1 + m2) / 2 + 3.5, "实测 15–20", 10.5, { fill: MUTE }));

    /* ---------- headroom line (updated on selection) ---------- */
    hrLine = k.S("line", { x1: bx, y1: ly(24), x2: bx, y2: ly(CEIL), stroke: BROWN, "stroke-width": 1.2, "stroke-dasharray": "2 4", opacity: .5, "pointer-events": "none" });
    svg.appendChild(hrLine);
    hrText = T(bx + 7, ly(CEIL) + 13, "", 10.5, { fill: BROWN });
    svg.appendChild(hrText);

    /* ---------- operating points ---------- */
    STATES.forEach(function (s, i) {
      var dx = lx(aiOf(s)), dy = ly(tokOf(s));
      var halo = k.S("circle", { cx: dx, cy: dy, r: mob ? 10 : 11, fill: "none", stroke: BROWN, "stroke-width": 1.2, opacity: 0, "pointer-events": "none" });
      var dot = k.S("circle", { cx: dx, cy: dy, r: mob ? 4 : 4.5, fill: BLUE, "pointer-events": "none" });
      var tag = T(dx - 6, dy - 9, s.name, 10.5, { fill: MUTE, "text-anchor": "end" });
      svg.appendChild(halo); svg.appendChild(dot); svg.appendChild(tag);
      haloEl.push(halo); dotEl.push(dot); tagEl.push(tag);
    });

    /* ---------- byte → tok/s strip ---------- */
    svg.appendChild(k.S("line", { x1: x0, y1: stripTop - 28, x2: x1, y2: stripTop - 28, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(x0, stripTop - 12, "每 token 读取字节 → 理论 tok/s → 相对 bf16", 10.5, { fill: MUTE }));
    var gx = mob ? 24 : 66, nameX = gx + 11;
    var barX = mob ? 64 : 130, barW = mob ? 88 : 160;
    var gbX = barX + barW + 9, tokX = mob ? 218 : 372;
    STATES.forEach(function (s, i) {
      var top = stripTop + i * rowH;
      var bg = k.S("rect", { x: 6, y: top, width: W - 12, height: rowH - 2, fill: BROWN, opacity: 0, "pointer-events": "none" });
      var acc = k.S("rect", { x: 6, y: top, width: 2.5, height: rowH - 2, fill: BROWN, opacity: 0, "pointer-events": "none" });
      var track = k.S("rect", { x: barX, y: top + 9, width: barW, height: 11, fill: "none", stroke: RULE, "stroke-width": 1, "pointer-events": "none" });
      var bar = k.S("rect", { x: barX, y: top + 9, width: barW * s.b / 2, height: 11, fill: BLUE, "pointer-events": "none" });
      var glyph = k.S("circle", { cx: gx, cy: top + 14, r: 4, fill: BLUE, "pointer-events": "none" });
      var name = T(nameX, top + 19, s.name, mob ? 11 : 11.5, { fill: INK, "font-weight": "700" });
      var gbt = T(gbX, top + 19, fGB(bytesOf(s)), mob ? 10.5 : 11, { fill: MUTE });
      var tokt = T(tokX, top + 19, fTps(tokOf(s)) + " tok/s", mob ? 11 : 12, { fill: INK });
      var mult = T(x1, top + 19, "×" + (2 / s.b), mob ? 10.5 : 11, { fill: MUTE, "text-anchor": "end" });
      var hit = k.S("rect", { x: 6, y: top, width: W - 12, height: rowH - 2, fill: "transparent", "pointer-events": "all", "data-p": String(i) });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { pick(i); });
      svg.appendChild(bg); svg.appendChild(acc); svg.appendChild(track); svg.appendChild(bar);
      svg.appendChild(glyph); svg.appendChild(name); svg.appendChild(gbt); svg.appendChild(tokt);
      svg.appendChild(mult); svg.appendChild(hit);
      rowBg.push(bg); rowAcc.push(acc); rowBar.push(bar); rowGlyph.push(glyph);
      rowName.push(name); rowGB.push(gbt); rowTok.push(tokt); rowMult.push(mult);
    });

    /* ---------- keyboard / pointer targets on the dots ---------- */
    STATES.forEach(function (s, i) {
      var dx = lx(aiOf(s)), dy = ly(tokOf(s));
      var ring = k.S("circle", { cx: dx, cy: dy, r: mob ? 13 : 14, fill: "none", stroke: BLUE, "stroke-width": 1.3, "stroke-dasharray": "3 3", opacity: 0, "pointer-events": "none" });
      var hit = k.S("circle", { cx: dx, cy: dy, r: mob ? 15 : 16, fill: "transparent", "pointer-events": "all", tabindex: "0", role: "button",
        "aria-label": s.name + "：每 token 读 " + fGB(bytesOf(s)) + "，理论上限 " + fTps(tokOf(s)) + " tok/s，算术强度 " + aiOf(s) + " FLOP/Byte",
        "aria-pressed": "false", "data-p": String(i) });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function (e) { e.preventDefault(); pick(i); });
      hit.addEventListener("focus", function () { showRing(i); });
      hit.addEventListener("focusin", function () { showRing(i); });
      hit.addEventListener("blur", function () { showRing(-1); });
      hit.addEventListener("keydown", function (e) {
        var n = null;
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") n = i;
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % STATES.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i + STATES.length - 1) % STATES.length;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = STATES.length - 1;
        if (n === null) return;
        e.preventDefault();
        if (n !== sel) pick(n);
        hitEl[n].focus();
        showRing(n);
      });
      svg.appendChild(ring);
      svg.appendChild(hit);
      hitEl.push(hit);
      ringEl.push(ring);
    });

    k.show(svg);
    update();
  }

  function pick(i) {
    if (i === sel) return;
    sel = i;
    update();
  }

  function showRing(i) {
    ringEl.forEach(function (r, j) { r.setAttribute("opacity", j === i ? ".9" : "0"); });
  }

  function update() {
    var s = STATES[sel];
    var dx = lx(aiOf(s)), dy = ly(tokOf(s));
    var ratio = Math.round(CEIL / tokOf(s));

    hrLine.setAttribute("x1", dx);
    hrLine.setAttribute("x2", dx);
    hrLine.setAttribute("y1", dy);
    hrLine.setAttribute("y2", ly(CEIL));
    hrText.setAttribute("x", dx + 7);
    hrText.textContent = "算力余量 " + ratio + "×";

    STATES.forEach(function (st, i) {
      var on = i === sel;
      dotEl[i].setAttribute("r", on ? (mob ? 6 : 6.5) : (mob ? 4 : 4.5));
      dotEl[i].style.fill = on ? BROWN : BLUE;
      haloEl[i].setAttribute("opacity", on ? ".3" : "0");
      tagEl[i].style.fill = on ? BROWN : MUTE;
      tagEl[i].setAttribute("font-weight", on ? "700" : "400");
      hitEl[i].setAttribute("aria-pressed", on ? "true" : "false");

      rowBg[i].setAttribute("opacity", on ? ".1" : "0");
      rowAcc[i].setAttribute("opacity", on ? "1" : "0");
      rowBar[i].style.fill = on ? BROWN : BLUE;
      rowGlyph[i].style.fill = on ? BROWN : BLUE;
      rowName[i].style.fill = on ? BROWN : INK;
      rowTok[i].style.fill = on ? BROWN : INK;
      rowTok[i].setAttribute("font-weight", on ? "700" : "400");
      rowMult[i].style.fill = on ? BROWN : MUTE;
    });

    k.clearStats();
    k.addStat("每 token 读取", fGB(bytesOf(s)));
    k.addStat("算术强度", aiOf(s) + " FLOP/Byte");
    k.addStat("理论上限", fTps(tokOf(s)) + " tok/s");
    k.addStat("每 token 时间", fMs(tokOf(s)));
    k.addStat("算力余量", ratio + "×");

    k.note.textContent = "点圆点或下方一行（Tab + Enter / ←→ 也行）：每 token 读取字节减半，理论 tok/s 翻倍，点沿带宽屋顶右移一格；" +
      "算力屋顶 ≈7.1k tok/s（= 拐点 295 × 3.35 TB/s ≈ 988 TFLOP/s ÷ 2×70B FLOP/token），比选中的点高 74–295×。" +
      "只有 batch 大到越过拐点 295 才转为算力受限，之后再加 batch 只增延迟；实测 bf16 约 15–20 tok/s，量化实测收益通常小于理论值（反量化与 kernel 实现）。";
  }

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var m = window.innerWidth <= 640;
      var w = m ? 360 : Math.max(600, Math.min(720, Math.round(k.stage ? k.stage.clientWidth : 720) || 720));
      if (m !== mob || Math.abs(w - lastW) > 2) { mob = m; draw(); }
    }, 150);
  });
};
