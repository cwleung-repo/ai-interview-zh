window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q1"] = function (k) {
  k.ctrls.innerHTML = "";

  var MARGIN = 0.10;           // schematic threshold, not a model measurement
  var DOMAIN = 0.50;           // both axes share 0..0.50 and the same pixel scale
  var PAIRS = [
    { id: "P1", x: 0.18, y: 0.12 },  // Δ 0.06
    { id: "P2", x: 0.24, y: 0.20 },  // Δ 0.04
    { id: "P3", x: 0.34, y: 0.16 },  // Δ 0.18
    { id: "P4", x: 0.42, y: 0.10 }   // Δ 0.32
  ];
  var sel = 2;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點圓點或按 Tab／Enter 選偏好對；Δ = chosen − rejected 的 log-ratio，點線上下方（Δ > 0.10，示意）才算越過。";

  function delta(p) { return p.x - p.y; }
  function passed(p) { return delta(p) > MARGIN + 1e-9; }
  function round2(v) { return Math.round(v * 100) / 100; }
  function fmt(v) { return round2(v).toFixed(2); }
  function signed(v) {
    var n = round2(v);
    var s = n > 0 ? "+" : n < 0 ? "−" : "±";
    return s + Math.abs(n).toFixed(2);
  }

  var passCount = PAIRS.filter(passed).length;

  function draw(focusAfter) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 468 : 442;
    var x0 = mob ? 52 : 80;
    var y0 = mob ? 66 : 68;
    var S  = mob ? 252 : 320;
    var x1 = x0 + S, y1 = y0 + S;
    var pxPerUnit = S / DOMAIN;            // identical for x and y

    function X(v) { return x0 + v * pxPerUnit; }
    function Y(v) { return y1 - v * pxPerUnit; }

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      return t;
    }

    var label = "DPO log-ratio 平面：" + PAIRS.length + " 對示意點中 " + passCount + " 對越過 margin；線下方為 chosen 較受偏好";
    var svg = k.svgBox(label);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", label);

    var fsTitle = mob ? 17 : 18;
    var fsSub = 13;
    var fsTick = 12.5;
    var fsAxis = 13;
    var fsPlot = mob ? 13 : 13.5;

    /* title and equal-unit disclosure */
    svg.appendChild(T(16, mob ? 24 : 28,
      PAIRS.length + " 對示意點，" + passCount + " 對越過 margin",
      fsTitle, { fill: "var(--ink)", "font-weight": 700 }));
    svg.appendChild(T(16, mob ? 46 : 50,
      "兩軸同單位（每格 0.10）· 線下方＝Δ > 0.10（示意）",
      fsSub, { fill: "var(--ink-mute)" }));

    /* grid at the same 0.10 step on both axes */
    [0.1, 0.2, 0.3, 0.4].forEach(function (v) {
      svg.appendChild(k.S("line", { x1: X(v), y1: y0, x2: X(v), y2: y1,
        stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x0, y1: Y(v), x2: x1, y2: Y(v),
        stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });

    /* chosen-preferred region: y < x - 0.10, i.e. the lower-right side */
    var regionPts = X(MARGIN) + "," + Y(0) + " " +
      X(DOMAIN) + "," + Y(0) + " " +
      X(DOMAIN) + "," + Y(DOMAIN - MARGIN);
    svg.appendChild(k.S("polygon", { points: regionPts,
      fill: "rgba(53,83,255,.07)", stroke: "none" }));

    /* constant-margin locus y = x - 0.10; endpoints come from that equation */
    svg.appendChild(k.S("line", {
      x1: X(MARGIN), y1: Y(0),
      x2: X(DOMAIN), y2: Y(DOMAIN - MARGIN),
      stroke: "var(--blueprint)", "stroke-width": 2.2,
      "stroke-linecap": "round"
    }));

    /* axes, ticks and labels */
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1,
      stroke: "var(--ink)", "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1,
      stroke: "var(--ink)", "stroke-width": 1.3 }));

    [0, 0.1, 0.2, 0.3, 0.4, 0.5].forEach(function (v) {
      var tick = v === 0 ? "0" : v.toFixed(1);
      svg.appendChild(k.S("line", { x1: X(v), y1: y1, x2: X(v), y2: y1 + 5,
        stroke: "var(--ink-mute)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x0 - 5, y1: Y(v), x2: x0, y2: Y(v),
        stroke: "var(--ink-mute)", "stroke-width": 1 }));
      svg.appendChild(T(X(v), y1 + 16, tick, fsTick,
        { "text-anchor": "middle", fill: "var(--ink-mute)" }));
      svg.appendChild(T(x0 - 8, Y(v) + 4, tick, fsTick,
        { "text-anchor": "end", fill: "var(--ink-mute)" }));
    });

    svg.appendChild(T(x1, y1 + (mob ? 38 : 40),
      "chosen log(π/πref) →", fsAxis,
      { "text-anchor": "end", fill: "var(--ink-mute)" }));
    var yMid = (y0 + y1) / 2;
    var yTitleX = mob ? 23 : 22;
    svg.appendChild(T(yTitleX, yMid,
      "rejected log(π/πref) ↑", fsAxis,
      { "text-anchor": "middle", fill: "var(--ink-mute)",
        transform: "rotate(-90 " + yTitleX + " " + yMid + ")" }));

    /* margin line label, explicitly schematic */
    svg.appendChild(T(X(DOMAIN) - 8, Y(DOMAIN - MARGIN) - 10,
      "margin 線：y = x − 0.10（示意）", fsPlot,
      { "text-anchor": "end", fill: "var(--blueprint)", "font-weight": 700 }));

    /* direct label inside the valid region */
    svg.appendChild(T(X(0.485), Y(0.04),
      "chosen 較受偏好（Δ > 0.10）", fsPlot,
      { "text-anchor": "end", fill: "var(--ink)", "font-weight": 700 }));

    /* selected pair: signed vertical gap to the margin line = Δ - 0.10 */
    var p = PAIRS[sel];
    var d = delta(p);
    var gap = round2(d - MARGIN);
    var crossY = p.x - MARGIN;
    if (crossY >= 0 && crossY <= DOMAIN) {
      svg.appendChild(k.S("line", {
        x1: X(p.x), y1: Y(p.y), x2: X(p.x), y2: Y(crossY),
        stroke: "var(--blueprint)", "stroke-width": 1.4,
        "stroke-dasharray": "4 4", opacity: .9
      }));
      svg.appendChild(k.S("circle", {
        cx: X(p.x), cy: Y(crossY), r: 3.2, fill: "none",
        stroke: "var(--blueprint)", "stroke-width": 1.2
      }));
    }

    /* one transparent hit circle per pair; real click + keyboard targets */
    PAIRS.forEach(function (q, i) {
      var cx = X(q.x), cy = Y(q.y);
      var isSel = i === sel;
      if (isSel) {
        svg.appendChild(k.S("circle", { cx: cx, cy: cy, r: 12,
          fill: "var(--blueprint)", opacity: .10, "pointer-events": "none" }));
      }

      var ring = k.S("circle", { cx: cx, cy: cy, r: 24,
        fill: "none", stroke: "var(--blueprint)", "stroke-width": 2,
        "stroke-dasharray": "4 3", "stroke-opacity": 0,
        "pointer-events": "none" });

      var hit = k.S("circle", { cx: cx, cy: cy, r: 21,
        fill: "transparent", stroke: "none", cursor: "pointer",
        tabindex: 0, role: "button",
        "aria-pressed": isSel ? "true" : "false",
        "aria-label": q.id + "：x " + fmt(q.x) + "，y " + fmt(q.y) +
          "，Δ " + fmt(delta(q)) + "，" +
          (passed(q) ? "已越過" : "未越過") + " margin 0.10；按 Enter 或空白鍵選取"
      });
      hit.setAttribute("data-pair", i);

      var dot = k.S("circle", { cx: cx, cy: cy,
        r: isSel ? 7.5 : 5.5,
        fill: isSel ? "var(--blueprint)" : "var(--lab-brown-1, #8a5a2b)",
        "fill-opacity": isSel ? 1 : .55,
        stroke: isSel ? "var(--ink)" : "none",
        "stroke-width": 1.2, "pointer-events": "none" });

      var lx, ly, anchor;
      if (i === 0) { lx = cx - 11; ly = cy + 4; anchor = "end"; }
      else if (i === 1) { lx = cx + 11; ly = cy - 9; anchor = "start"; }
      else if (i === 2) { lx = cx + 12; ly = cy + 4; anchor = "start"; }
      else { lx = cx + 11; ly = cy - 9; anchor = "start"; }

      var idText = T(lx, ly, q.id, fsPlot,
        { "text-anchor": anchor,
          fill: isSel ? "var(--blueprint)" : "var(--ink-mute)",
          "font-weight": isSel ? 700 : 500,
          "pointer-events": "none" });

      hit.addEventListener("focus", function () {
        ring.setAttribute("stroke-opacity", "1");
      });
      hit.addEventListener("blur", function () {
        ring.setAttribute("stroke-opacity", "0");
      });
      hit.addEventListener("click", function (e) {
        e.stopPropagation();
        sel = i;
        draw(true);
      });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          sel = i;
          draw(true);
        }
      });

      svg.appendChild(ring);
      svg.appendChild(hit);
      svg.appendChild(dot);
      svg.appendChild(idText);
    });

    /* in-figure selected-pair readout: crossing verdict + gradient direction */
    if (mob) {
      svg.appendChild(T(16, 384, "選中 " + p.id + " · Δ = " + fmt(d),
        15, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(16, 406,
        (passed(p) ? "✓ 已越過 margin" : "✗ 未越過 margin") +
        "；Δ − 0.10 = " + signed(gap),
        13, { fill: passed(p) ? "var(--blueprint)" : "var(--lab-brown-1, #8a5a2b)",
          "font-weight": 700 }));
      svg.appendChild(T(16, 428,
        "Δ 越大 → σ(−βΔ) 越小；越過越多 ≠ 更新強",
        13, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(16, 450,
        "0.10 與 P1–P4 皆為示意，非模型輸出",
        12.5, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(k.S("line", { x1: 416, y1: 88, x2: 416, y2: 352,
        stroke: "var(--rule-soft)", "stroke-width": 1 }));

      svg.appendChild(T(432, 96, "選中 " + p.id,
        17, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(432, 124, "x（chosen）＝ " + fmt(p.x),
        13, { fill: "var(--ink-soft)" }));
      svg.appendChild(T(432, 146, "y（rejected）＝ " + fmt(p.y),
        13, { fill: "var(--ink-soft)" }));
      svg.appendChild(T(432, 176, "Δ ＝ " + fmt(d),
        15, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(432, 200, "Δ − 0.10 ＝ " + signed(gap),
        12.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(432, 230,
        passed(p) ? "✓ 已越過 margin" : "✗ 未越過 margin",
        15, { fill: passed(p) ? "var(--blueprint)" : "var(--lab-brown-1, #8a5a2b)",
          "font-weight": 700 }));

      svg.appendChild(k.S("line", { x1: 432, y1: 252, x2: 700, y2: 252,
        stroke: "var(--rule-soft)", "stroke-width": 1 }));

      svg.appendChild(T(432, 282, "梯度權重 σ(−βΔ)",
        14, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(432, 304, "Δ 越大 → 權重越小",
        14, { fill: "var(--ink)" }));
      svg.appendChild(T(432, 326, "越過越多 ≠ 更新越強",
        13, { fill: "var(--lab-brown-1, #8a5a2b)", "font-weight": 700 }));
      svg.appendChild(T(432, 356, "0.10 與 P1–P4 皆為示意，非模型輸出",
        12.5, { fill: "var(--ink-mute)" }));
    }

    k.show(svg);
    if (focusAfter) {
      setTimeout(function () {
        var h = svg.querySelector('[data-pair="' + sel + '"]');
        if (h && h.focus) { try { h.focus(); } catch (e) {} }
      }, 0);
    }

    k.clearStats();
    k.addStat("選中（示意）", p.id);
    k.addStat("x / y", fmt(p.x) + " / " + fmt(p.y));
    k.addStat("Δ = x − y", fmt(d));
    k.addStat("margin", "0.10（示意）");
    k.addStat("判定", passed(p) ? "Δ > 0.10 ✓" : "Δ ≤ 0.10");

    k.note.textContent = "P1–P4 是示意點，不是模型輸出；Δ 由座標相減算出，0.10 是示意門檻。點在 margin 線下方（Δ > 0.10）才算 chosen 較受偏好；Δ 越大，DPO 的 σ(−βΔ) 梯度權重越小，不是更新越強。";
  }

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { draw(false); }, 150);
  });

  draw(false);
};
