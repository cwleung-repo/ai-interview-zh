window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q1"] = function (k) {
  k.ctrls.innerHTML = "";

  var mob = window.innerWidth <= 640;
  var W = mob ? 360 : 720;
  var H = mob ? 566 : 470;

  // 公開的結構常數：80 層、8 個 KV 頭、head_dim 128、fp16 每元素 2 B
  var NLAYER = 80, HKV = 8, DHEAD = 128, BYTES = 2, CTX = 32768;
  var cellB = 2 * HKV * DHEAD * BYTES;   // 2 = 一份 K + 一份 V
  var tokB = cellB * NLAYER;
  var ctxB = tokB * CTX;

  function num(v, d) {
    var s = Number(v).toFixed(d);
    if (s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }
  function by(n) {
    if (n >= 1e9) return num(n / 1073741824, 2) + " GiB";
    if (n >= 1048576) return num(n / 1048576, 2) + " MiB";
    if (n >= 1024) return num(n / 1024, 0) + " KiB";
    return String(n) + " B";
  }
  function grp(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  var x0 = mob ? 64 : 104;
  var y0 = mob ? 132 : 100;
  var CELL = mob ? 60 : 56;
  var lx = mob ? 14 : 404;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點一格、列首或行首：每一格是「一層 × 一個上下文位置」的 K 加 V；同一列是同一層，同一行是同一個上下文位置。";

  var svg = k.svgBox("KV 快取：4 層 × 4 位置示意，每格 4 KiB；每 token 320 KiB，32k 單條 10 GiB");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "KV 快取示意圖：4 層 × 4 個上下文位置，每格 4 KiB；每 token 80 層共 320 KiB；32k 單條 10 GiB");
  var ttl = svg.querySelector("title");
  if (ttl && ttl.parentNode) ttl.parentNode.removeChild(ttl);

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  if (mob) {
    T(14, 24, "KV 快取：每 token 320 KiB", 16, { fill: "var(--ink)", "font-weight": 700 });
    T(14, 45, "32k 上下文單條 10 GiB", 16, { fill: "var(--ink)", "font-weight": 700 });
    T(14, 68, "2 × 80 層 × 8 KV 頭 × 128 維 × 2 B", 12, { fill: "var(--ink-mute)" });
    T(14, 86, "= 327,680 B / token = 320 KiB（fp16）", 12, { fill: "var(--ink-mute)" });
  } else {
    T(14, 29, "KV 快取：每 token 320 KiB；32k 單條 10 GiB", 18, { fill: "var(--ink)", "font-weight": 700 });
    T(14, 51, "2 × 80 層 × 8 KV 頭 × 128 維 × 2 B = 327,680 B / token = 320 KiB（fp16，未乘 batch）", 12, { fill: "var(--ink-mute)" });
  }

  // 直軸與橫軸標題
  T(x0, y0 - 28, "上下文位置（示意 4 個 token）→", 12, { fill: "var(--ink-mute)" });
  T(x0 - 50, y0 + 2 * CELL, "層（示意 4 / 80）", 12, { fill: "var(--ink-mute)", "text-anchor": "middle", transform: "rotate(-90 " + (x0 - 50) + " " + (y0 + 2 * CELL) + ")" });

  var cells = [], cellTxt = [], rowHit = [], rowTxt = [], colHit = [], colTxt = [];
  var selR = 1, selC = 3, focusKey = "";

  function bind(node, key, label, fn) {
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", label);
    node.setAttribute("pointer-events", "all");
    node.addEventListener("click", function (e) { e.preventDefault(); fn(); });
    node.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); fn(); }
    });
    node.addEventListener("focus", function () { focusKey = key; update(); });
    node.addEventListener("blur", function () { if (focusKey === key) focusKey = ""; update(); });
  }

  // 行首（token）
  for (var c = 0; c < 4; c++) {
    var hx = k.S("rect", { x: x0 + c * CELL, y: y0 - 26, width: CELL, height: 24, fill: "transparent", stroke: "none", "stroke-width": 1.6 });
    svg.appendChild(hx); colHit.push(hx);
    bind(hx, "k" + c, "選擇第 " + (c + 1) + " 個上下文位置（示意 token）", (function (cc) { return function () { selC = cc; update(); }; })(c));
    var ct = T(x0 + c * CELL + CELL / 2, y0 - 10, "t" + (c + 1), 13, { "text-anchor": "middle", fill: "var(--ink)" });
    colTxt.push(ct);
  }

  // 列首（layer）
  for (var r = 0; r < 4; r++) {
    var ry = y0 + r * CELL;
    var hr = k.S("rect", { x: x0 - 42, y: ry, width: 36, height: CELL, fill: "transparent", stroke: "none", "stroke-width": 1.6 });
    svg.appendChild(hr); rowHit.push(hr);
    bind(hr, "r" + r, "選擇第 " + (r + 1) + " 層（示意；實際 80 層）", (function (rr) { return function () { selR = rr; update(); }; })(r));
    var rt = T(x0 - 12, ry + CELL / 2 + 5, "L" + (r + 1), 13, { "text-anchor": "end", fill: "var(--ink)" });
    rowTxt.push(rt);
  }

  // 4×4 方格：每格 = 一層 × 一個位置的 K 加 V
  for (var i = 0; i < 4; i++) {
    for (var j = 0; j < 4; j++) {
      var cx = x0 + j * CELL, cy = y0 + i * CELL;
      var rect = k.S("rect", { x: cx + 1.5, y: cy + 1.5, width: CELL - 3, height: CELL - 3, fill: "var(--blueprint)", opacity: 0.1, stroke: "var(--rule-soft)", "stroke-width": 1 });
      svg.appendChild(rect); cells.push(rect);
      bind(rect, "c" + i + "," + j, "第 " + (i + 1) + " 層（示意）、第 " + (j + 1) + " 個上下文位置：K 加 V 共 4 KiB", (function (ii, jj) { return function () { selR = ii; selC = jj; update(); }; })(i, j));
      var tx = T(cx + CELL / 2, cy + CELL / 2 + 4, "4 KiB", 12, { "text-anchor": "middle", fill: "var(--ink)" });
      cellTxt.push(tx);
    }
  }

  // 逐級乘上去：格 → 示意層 → 80 層 → 32k
  if (mob) {
    T(14, 392, "↑ 每多 1 個 token，80 層各多一格：+320 KiB", 12, { fill: "var(--blueprint)", "font-weight": 700 });
    T(14, 416, "1 格 4 KiB → 4 示意層 16 KiB / token", 12, { fill: "var(--ink)" });
    T(14, 436, "× 20 → 80 層：320 KiB / token", 12.5, { fill: "var(--ink)", "font-weight": 700 });
    T(14, 456, "× " + grp(CTX) + " → 32k 單條：10 GiB", 12.5, { fill: "var(--blueprint)", "font-weight": 700 });
  } else {
    T(lx, 96, "同一條序列，逐級乘上去", 11.5, { fill: "var(--ink-mute)" });
    T(lx, 124, "1 格 = 1 層 × 1 token", 12.5, { fill: "var(--ink)" });
    T(lx, 152, by(cellB), 24, { fill: "var(--blueprint)", "font-weight": 700 });
    T(lx, 182, "× 4 示意層 → " + by(cellB * 4) + " / token", 12.5, { fill: "var(--ink)" });
    T(lx, 210, "× 20 → 80 層：" + by(tokB) + " / token", 12.5, { fill: "var(--ink)", "font-weight": 700 });
    T(lx, 238, "× " + grp(CTX) + " → 32k：" + by(ctxB) + " / 條", 12.5, { fill: "var(--blueprint)", "font-weight": 700 });
    T(x0, 342, "↑ 每多 1 個 token，80 層各多一格：+320 KiB", 12, { fill: "var(--blueprint)", "font-weight": 700 });
  }

  // 成長：上下文 4k → 32k，線性
  (function chart() {
    var xa = mob ? 34 : 104, xb = mob ? 326 : 660;
    var base = mob ? 546 : 442, top = mob ? 492 : 386;
    var ymax = 12 * 1073741824;
    var xs = [4096, 8192, 16384, 32768];
    var X = function (t) { return xa + (t / CTX) * (xb - xa); };
    var Y = function (b) { return base - (b / ymax) * (base - top); };
    T(14, mob ? 480 : 366, "單條序列：上下文越長，KV 越大（GiB）", 12, { fill: "var(--ink-mute)" });
    svg.appendChild(k.S("line", { x1: xa, y1: base, x2: xb, y2: base, stroke: "var(--ink)", "stroke-width": 1.2 }));
    xs.forEach(function (t, idx) {
      var x = X(t);
      svg.appendChild(k.S("line", { x1: x, y1: base, x2: x, y2: base + 4, stroke: "var(--ink)", "stroke-width": 1 }));
      T(x, base + 15, (t / 1024) + "k", 12, { "text-anchor": idx === 3 ? "end" : "middle", fill: "var(--ink-mute)" });
    });
    var pts = xs.map(function (t) { return X(t) + "," + Y(t * tokB); }).join(" ");
    svg.appendChild(k.S("polyline", { points: pts, fill: "none", stroke: "var(--blueprint)", "stroke-width": 2 }));
    xs.forEach(function (t, idx) {
      var x = X(t), y = Y(t * tokB);
      svg.appendChild(k.S("circle", { cx: x, cy: y, r: 3.2, fill: "var(--blueprint)" }));
      T(x, y - 8, num(t * tokB / 1073741824, 2), 12, { "text-anchor": idx === 3 ? "end" : "middle", fill: "var(--ink)" });
    });
  })();

  function update() {
    var idx = 0;
    for (var r2 = 0; r2 < 4; r2++) {
      for (var c2 = 0; c2 < 4; c2++) {
        var rect2 = cells[idx], tx2 = cellTxt[idx];
        var isSel = (r2 === selR && c2 === selC);
        var inLine = (r2 === selR || c2 === selC);
        var isFocus = focusKey === ("c" + r2 + "," + c2);
        rect2.setAttribute("opacity", isSel ? 0.9 : (inLine ? 0.22 : 0.1));
        rect2.style.stroke = (isSel || isFocus) ? "var(--blueprint)" : "var(--rule-soft)";
        rect2.setAttribute("stroke-width", isFocus ? 2.2 : (isSel ? 1.6 : 1));
        tx2.style.fill = isSel ? "#fff" : "var(--ink)";
        idx++;
      }
      rowTxt[r2].style.fill = (r2 === selR) ? "var(--blueprint)" : "var(--ink)";
      rowTxt[r2].style.fontWeight = (r2 === selR) ? "700" : "400";
      rowHit[r2].style.fill = (focusKey === ("r" + r2)) ? "rgba(53,83,255,.10)" : "transparent";
      rowHit[r2].style.stroke = (focusKey === ("r" + r2)) ? "var(--blueprint)" : "none";
    }
    for (var c3 = 0; c3 < 4; c3++) {
      colTxt[c3].style.fill = (c3 === selC) ? "var(--blueprint)" : "var(--ink)";
      colTxt[c3].style.fontWeight = (c3 === selC) ? "700" : "400";
      colHit[c3].style.fill = (focusKey === ("k" + c3)) ? "rgba(53,83,255,.10)" : "transparent";
      colHit[c3].style.stroke = (focusKey === ("k" + c3)) ? "var(--blueprint)" : "none";
    }
    k.clearStats();
    k.addStat("選中格", "L" + (selR + 1) + " × t" + (selC + 1) + "（示意）");
    k.addStat("單格 K+V", by(cellB));
    k.addStat("4 位置 × 1 層（示意）", by(cellB * 4));
    k.addStat("1 token × 80 層", by(tokB));
    k.addStat("32k 單條", by(ctxB));
  }

  k.show(svg);
  update();
  k.note.textContent = "每格 = 該層該位置的一份 K 加一份 V：2 × 8 KV 頭 × 128 維 × 2 B = 4 KiB。4 個示意層乘 20 就是 80 層，每 token 327,680 B（320 KiB）；32k 單條 = 320 KiB × 32,768 = 10 GiB。圖示只畫 4 層 × 4 位置（示意），快取只隨上下文變長而增加、不會縮小，也未乘 batch。";
};
