window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var ne = k.slider("庫規模 10^N", 3, 6, 5, 1, function (v) { var s = Math.pow(10, v); return s >= 1e6 ? "1M" : s >= 1e3 ? (s / 1000) + "k" : s; });
  var d = k.slider("維度 d", 64, 1024, 384, 64, function (v) { return v; });
  var kk = k.slider("top-k", 1, 8, 5, 1, function (v) { return v; });
  var nz = k.check("入庫統一歸一化", true);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "切換 top-k 預設或歸一化開關，看 D4 的長向量是否被壓下去；上方掃描量隨庫規模與維度增長。";
  var DOCS = [["D1", .82, 1], ["D2", .78, 1.6], ["D3", .74, 3.2], ["D4", .69, 5.8], ["D5", .61, 1.2], ["D6", .55, 2.4], ["D7", .48, 7], ["D8", .42, 1]];
  function draw() {
    var N = Math.pow(10, ne.value), dim = d.value, K = kk.value;
    var ops = 2 * N * dim;
    var scores = DOCS.map(function (x, i) {
      var s = nz.value ? x[1] : x[1] * x[2];
      return { i: i, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
    var max = Math.max(scores[0].s, .01);
    var pct = Math.min(100, Math.max(3, (Math.log(ops) / Math.LN10 - 6) / (Math.log(4e10) / Math.LN10 - 6) * 100));
    var W = 600, H = 300, x0 = 96, x1 = 540, yTop = 76, yDocs = 132;
    var title = "1M × 384 維：每次查詢 " + ops.toExponential(1) + " 次乘加；top-" + K + " 餘弦 " + scores[0].s.toFixed(2) + " → " + scores[K - 1].s.toFixed(2);
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, "cosine = 歸一化點積；暴力檢索 O(N·d)" + (nz.value ? "" : "；未歸一化，模長大者佔優"), { "font-size": 13, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "上方：每查詢掃描量（對數）；下方：8 篇候選的餘弦分數", { "font-size": 11, fill: "var(--ink-mute)" }));

    var lmin = 1e6, lmax = 1e11;
    var lx = function (v) { return x0 + (Math.log(v) - Math.log(lmin)) / (Math.log(lmax) - Math.log(lmin)) * (x1 - x0); };
    [1e6, 1e8, 1e10].forEach(function (v) {
      var x = lx(v);
      svg.appendChild(k.S("line", { x1: x, y1: yTop - 8, x2: x, y2: yTop + 28, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: yTop + 28, x2: x, y2: yTop + 33, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, yTop + 47, v === 1e6 ? "1M" : v === 1e8 ? "100M" : "10B", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: yTop + 28, x2: x1, y2: yTop + 28, stroke: "var(--ink)", "stroke-width": 1.2 }));
    var ow = Math.max(2, lx(Math.min(ops, lmax)) - x0);
    svg.appendChild(k.S("rect", { x: x0, y: yTop + 2, width: ow, height: 20, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(8, yTop + 16, "掃描量", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(Math.min(x1 - 4, x0 + ow + 6), yTop + 16, ops.toExponential(1) + " ops", { "text-anchor": x0 + ow > x1 - 70 ? "end" : "start", "font-size": 10, "font-weight": 700, fill: "var(--ink)" }));

    [0, 0.5, 1].forEach(function (t) {
      var x = x0 + t * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: yDocs - 8, x2: x, y2: yDocs + 8 * 17 + 4, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, yDocs + 8 * 17 + 20, t.toFixed(1), { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    scores.forEach(function (x, i) {
      var y = yDocs + i * 17, hot = i < K;
      svg.appendChild(k.text(8, y + 12, "D" + (x.i + 1) + (x.i === 3 ? " 長向量" : ""), { "font-size": 10, fill: "var(--ink)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y + 2, width: Math.max(2, x.s * (x1 - x0)), height: 12, fill: hot ? "var(--blueprint)" : "var(--ink-mute)", opacity: hot ? 0.9 : 0.35 }));
      svg.appendChild(k.text(Math.min(x1 - 4, x0 + x.s * (x1 - x0) + 5), y + 12, x.s.toFixed(2), { "text-anchor": x0 + x.s * (x1 - x0) > x1 - 45 ? "end" : "start", "font-size": 9, "font-weight": hot ? 700 : 400, fill: hot ? "var(--blueprint)" : "var(--ink-mute)" }));
    });
    var cy = yDocs + K * 17;
    svg.appendChild(k.S("line", { x1: x0, y1: cy, x2: x1, y2: cy, stroke: "var(--lab-brown-1)", "stroke-width": 1.3, "stroke-dasharray": "3 3" }));
    svg.appendChild(k.text(x1 - 4, cy - 4, "top-" + K + " 截斷", { "text-anchor": "end", "font-size": 10, fill: "var(--lab-brown-1)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("掃描量/查詢", ops.toExponential(1) + " 次乘加");
    k.addStat("top-1", "D" + (scores[0].i + 1));
    k.addStat("top-k 平均", (scores.slice(0, K).reduce(function (a, x) { return a + x.s; }, 0) / K).toFixed(2));
    k.addStat("歸一化", nz.value ? "餘弦可比" : "點積不可比");
    k.note.textContent = "cosine = 歸一化點積；暴力檢索 O(N·d)，生產要 ANN + hybrid + rerank，語義相似不等於任務相關。";
  }
  ne.on(draw); d.on(draw); kk.on(draw); nz.on(draw); draw();
};
