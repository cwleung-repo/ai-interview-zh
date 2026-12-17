window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q4"] = function (k) {
  k.ctrls.innerHTML = "";
  var sel = 8;
  var mob = window.innerWidth <= 640;
  var ZMIN = -3.4, ZMAX = 3.4;

  /* Standard normal inverse CDF (Acklam). Levels are the 16 equal-mass
     quantile midpoints: Phi^-1((i+0.5)/16); band edges are Phi^-1(k/16). */
  function invNorm(p) {
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var pl = 0.02425, ph = 1 - pl, q, r;
    if (p < pl) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
             ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= ph) {
      q = p - 0.5; r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
             (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  var LEVELS = [], BOUNDS = [ZMIN], i;
  for (i = 0; i < 16; i++) LEVELS.push(invNorm((i + 0.5) / 16));
  for (i = 1; i < 16; i++) BOUNDS.push(invNorm(i / 16));
  BOUNDS.push(ZMAX);
  var TAIL_GAP = LEVELS[1] - LEVELS[0];
  var CORE_GAP = LEVELS[8] - LEVELS[7];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一質量帶看它對應的電平：NF4 把 16 個電平放在標準常態的 1/16 質量分位點，所以中央密、尾端寬。";

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }
  function znum(v) { return (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(3); }

  function draw() {
    var W = mob ? 360 : 720, H = mob ? 480 : 430;
    var x0 = mob ? 28 : 52, x1 = mob ? W - 16 : W - 20;
    var top = mob ? 108 : 88, base = mob ? 352 : 292;
    var head = mob ? 56 : 44;
    var K = base - top - head;
    var x = function (z) { return x0 + (z - ZMIN) / (ZMAX - ZMIN) * (x1 - x0); };
    var y = function (z) { return base - Math.exp(-0.5 * z * z) * K; };

    var svg = k.svgBox("NF4：16 個量化電平按標準常態的等質量分位點放置");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "NF4 電平圖：16 個可選的 1/16 質量帶。鍵盤 Tab 聚焦、左右鍵切換、Enter 選取。");

    if (mob) {
      addT(16, 26, "16 個電平、16 塊等質量", 18, { fill: "var(--ink)", "font-weight": 700 });
      addT(16, 51, "NF4 按常態分位點放置", 18, { fill: "var(--ink)", "font-weight": 700 });
      addT(16, 74, "曲線 = 標準常態密度（示意）", 13, { fill: "var(--ink-mute)" });
      addT(16, 93, "陰影 = 每塊 1/16 質量；豎線 = 16 個電平", 13, { fill: "var(--ink-mute)" });
    } else {
      addT(16, 27, "16 個電平、16 塊等質量：NF4 按常態分位點放置", 18, { fill: "var(--ink)", "font-weight": 700 });
      addT(16, 49, "曲線 = 標準常態密度（示意）；陰影 = 16 塊各 1/16 質量；豎線 = 16 個量化電平", 13, { fill: "var(--ink-mute)" });
    }

    var bandEls = [], lineEls = [], hitEls = [];
    function addT(xx, yy, s, size, extra) {
      var t = T(xx, yy, s, size, extra);
      svg.appendChild(t);
      return t;
    }

    /* 16 shaded bands, each Phi^-1(k/16)..Phi^-1((k+1)/16): equal mass 1/16. */
    for (i = 0; i < 16; i++) {
      var a = BOUNDS[i], c = BOUNDS[i + 1];
      var d = "M" + x(a).toFixed(1) + " " + base;
      for (var j = 0; j <= 40; j++) {
        var zz = a + (c - a) * j / 40;
        d += " L" + x(zz).toFixed(1) + " " + y(zz).toFixed(1);
      }
      d += " L" + x(c).toFixed(1) + " " + base + " Z";
      var bp = k.S("path", { d: d, fill: "var(--blueprint)", "fill-opacity": i === sel ? "0.30" : (i % 2 ? "0.09" : "0.18"), stroke: "none", "pointer-events": "none" });
      bandEls.push(bp); svg.appendChild(bp);
    }

    /* Density curve. */
    var cd = "";
    for (i = 0; i <= 120; i++) {
      var zc = ZMIN + (ZMAX - ZMIN) * i / 120;
      cd += (i ? " L" : "M") + x(zc).toFixed(1) + " " + y(zc).toFixed(1);
    }
    svg.appendChild(k.S("path", { d: cd, fill: "none", stroke: "var(--ink)", "stroke-width": 1.7, opacity: .85, "pointer-events": "none" }));

    /* Axis and ticks. */
    svg.appendChild(k.S("line", { x1: x0, y1: base, x2: x1, y2: base, stroke: "var(--ink)", "stroke-width": 1.2, "pointer-events": "none" }));
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (t) {
      var tx = x(t);
      svg.appendChild(k.S("line", { x1: tx, y1: base, x2: tx, y2: base + 5, stroke: "var(--ink-mute)", "stroke-width": 1, "pointer-events": "none" }));
      addT(tx, base + 19, (t < 0 ? "\u2212" : "") + Math.abs(t), 12.5, { "text-anchor": "middle", fill: "var(--ink-mute)" });
    });

    /* 16 level lines at the quantile midpoints. */
    for (i = 0; i < 16; i++) {
      var lx = x(LEVELS[i]);
      var ln = k.S("line", { x1: lx, y1: base, x2: lx, y2: y(LEVELS[i]) + 1, stroke: "var(--lab-brown-1)", "stroke-width": 1.4, opacity: .78, "pointer-events": "none" });
      lineEls.push(ln); svg.appendChild(ln);
      svg.appendChild(k.S("circle", { cx: lx, cy: y(LEVELS[i]), r: 2, fill: "var(--lab-brown-1)", opacity: .85, "pointer-events": "none" }));
    }

    /* Transparent full-height hit rect per band; keyboard reachable. */
    for (i = 0; i < 16; i++) {
      var bx0 = x(BOUNDS[i]), bx1 = x(BOUNDS[i + 1]);
      var r = k.S("rect", { x: bx0, y: top, width: Math.max(2, bx1 - bx0), height: base - top,
        fill: "#000", "fill-opacity": 0.001, "pointer-events": "all", cursor: "pointer" });
      r.setAttribute("data-level", i);
      r.setAttribute("tabindex", "0");
      r.setAttribute("role", "button");
      r.setAttribute("aria-pressed", i === sel ? "true" : "false");
      r.setAttribute("aria-label", "第 " + (i + 1) + " 級，電平 z 約 " + znum(LEVELS[i]) + "，質量 1/16");
      svg.appendChild(r);
      hitEls.push(r);
      bindBand(r, i);
    }

    /* Selected marker, callout, and the one pointed annotation. */
    var marker = k.S("line", { x1: 0, y1: top + 30, x2: 0, y2: base, stroke: "var(--blueprint)", "stroke-width": 2, "pointer-events": "none" });
    svg.appendChild(marker);
    var dot = k.S("circle", { cx: 0, cy: 0, r: 4, fill: "var(--blueprint)", stroke: "var(--bg, #fff)", "stroke-width": 1.5, "pointer-events": "none" });
    svg.appendChild(dot);
    var call = addT(0, top + 22, "", 14, { fill: "var(--blueprint)", "font-weight": 700, "pointer-events": "none" });

    function bracket(a, c, lab) {
      var xa = x(a), xc = x(c), yy = base + 34;
      svg.appendChild(k.S("line", { x1: xa, y1: yy, x2: xc, y2: yy, stroke: "var(--lab-brown-1)", "stroke-width": 1.3, "pointer-events": "none" }));
      svg.appendChild(k.S("line", { x1: xa, y1: yy - 4, x2: xa, y2: yy + 4, stroke: "var(--lab-brown-1)", "stroke-width": 1.3, "pointer-events": "none" }));
      svg.appendChild(k.S("line", { x1: xc, y1: yy - 4, x2: xc, y2: yy + 4, stroke: "var(--lab-brown-1)", "stroke-width": 1.3, "pointer-events": "none" }));
      addT((xa + xc) / 2, yy + 16, lab, 12.5, { "text-anchor": "middle", fill: "var(--lab-brown-1)", "font-weight": 700 });
    }
    bracket(LEVELS[0], LEVELS[1], znum(TAIL_GAP));
    bracket(LEVELS[7], LEVELS[8], znum(CORE_GAP));

    addT(x0, base + 74, "每塊同為 1/16 質量；尾端級距是中央的 " + (TAIL_GAP / CORE_GAP).toFixed(1) + "×", 13, { fill: "var(--lab-brown-1)", "font-weight": 700 });
    addT(x0, mob ? base + 104 : base + 100, "電平 z = Φ⁻¹((k+0.5)/16)，k = 0…15", mob ? 11.5 : 12, { fill: "var(--ink-mute)" });

    function update() {
      for (var q = 0; q < 16; q++) {
        bandEls[q].setAttribute("fill-opacity", q === sel ? "0.30" : (q % 2 ? "0.09" : "0.18"));
        bandEls[q].style.stroke = q === sel ? "var(--blueprint)" : "none";
        bandEls[q].style.strokeWidth = q === sel ? "1.2" : "0";
        lineEls[q].setAttribute("opacity", q === sel ? "0.25" : "0.78");
        lineEls[q].setAttribute("stroke-width", q === sel ? "2" : "1.4");
        hitEls[q].setAttribute("aria-pressed", q === sel ? "true" : "false");
      }
      var lv = LEVELS[sel], lx2 = x(lv), ly2 = y(lv);
      marker.setAttribute("x1", lx2); marker.setAttribute("x2", lx2);
      dot.setAttribute("cx", lx2); dot.setAttribute("cy", ly2);
      var txt = "第 " + (sel + 1) + " 級 · z " + zfmtsigned(lv);
      var anc = "middle", cx = lx2;
      if (lx2 < W * 0.36) { anc = "start"; cx = lx2 + 8; }
      else if (lx2 > W * 0.64) { anc = "end"; cx = lx2 - 8; }
      call.setAttribute("x", cx);
      call.setAttribute("text-anchor", anc);
      call.textContent = txt;
      k.clearStats();
      k.addStat("量化", "NF4 · 4-bit");
      k.addStat("選中", "第 " + (sel + 1) + " 級 / 16");
      k.addStat("電平", "z ≈ " + znum(lv));
      k.addStat("機率質量", "6.25% = 1/16");
    }
    function zfmtsigned(v) { return (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2); }

    function select(v) {
      v = Math.max(0, Math.min(15, v));
      if (sel === v) return;
      sel = v;
      update();
    }
    function bindBand(rect, id) {
      rect.addEventListener("click", function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        select(id);
      });
      rect.addEventListener("focus", function () { if (sel !== id) { sel = id; update(); } });
      rect.addEventListener("keydown", function (e) {
        var n = -1;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(id); return; }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") n = id + (e.key === "ArrowLeft" ? -1 : 1);
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = 15;
        if (n >= 0 && n <= 15) { e.preventDefault(); if (sel !== n) { sel = n; update(); } hitEls[n].focus(); }
      });
    }

    svg.addEventListener("focusin", function (e) {
      var id = e.target && e.target.getAttribute && e.target.getAttribute("data-level");
      if (id != null && +id !== sel) { sel = +id; update(); }
    });
    svg.addEventListener("click", function (e) {
      if (e.target && e.target.getAttribute && e.target.getAttribute("data-level") != null) return;
      var box = svg.getBoundingClientRect();
      if (!box.width) return;
      var sc = box.width / W;
      var px = (e.clientX - box.left) / sc, py = (e.clientY - box.top) / sc;
      if (py < top || py > base || px < x0 || px > x1) return;
      var zv = ZMIN + (px - x0) / (x1 - x0) * (ZMAX - ZMIN);
      var best = 0, bd = Infinity;
      for (var q = 0; q < 16; q++) { var dd = Math.abs(LEVELS[q] - zv); if (dd < bd) { bd = dd; best = q; } }
      select(best);
    });

    k.show(svg);
    update();
    k.note.textContent = "曲線是標準常態密度（示意）；電平取 Φ⁻¹((k+0.5)/16)，每帶質量 1/16；圖以標準常態 z 表示，實際使用時權重先縮放到 [−1,1]，再對應到這 16 個分位電平。" +
      "bitsandbytes 的 NF4 碼本保留 0 且左右不對稱，數值與此標準常態分位點略有不同；量化只作用在凍結的 4-bit 基座，LoRA 介面卡仍以 bf16 訓練。" +
      "鍵盤：Tab 聚焦、←/→ 切換、Enter 選取。";
  }

  draw();
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var m = window.innerWidth <= 640;
      if (m !== mob) { mob = m; draw(); }
    }, 150);
  });
};
