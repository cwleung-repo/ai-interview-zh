window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var n = k.slider("向量数 N", 3, 9, 6, 0.5, function (v) { return (Math.pow(10, v) / 1e6).toFixed(1) + "M"; });
  var e = k.slider("efSearch", 16, 512, 128, 16, function (v) { return v; });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖动 N 与 efSearch，看 Flat、HNSW、IVF-PQ 的每次查询距离计算次数；HNSW 的 ef 直接换召回与延迟。";

  function compact(v) {
    if (v >= 1e9) return (v / 1e9).toFixed(1) + "B";
    if (v >= 1e6) return (v / 1e6).toFixed(1) + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(0) + "k";
    return v.toFixed(0);
  }

  function draw() {
    var exp = n.value, ef = e.value;
    var N = Math.pow(10, exp);
    var flat = N;
    var hnsw = Math.log(N) / Math.log(2) * ef;
    var ivf = 8 * Math.sqrt(N);
    var speed = flat / hnsw;
    var max = Math.max(flat, hnsw, ivf, 10);
    var W = 600, H = 300, x0 = 180, x1 = 540, top = 64, rowH = 52, bh = 24;
    var lg = function (v) { return Math.max(0, Math.log(v) / Math.log(max)); };
    var bx = function (v) { return x0 + lg(v) * (x1 - x0); };
    var title = "N=" + compact(N) + "：HNSW 只算 " + compact(hnsw) + " 次，Flat 要 " + compact(flat) + " 次";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "每次查询的距离计算次数（对数刻度；efSearch=" + ef + "）", { "font-size": 11, fill: "var(--ink-mute)" }));

    var ticks = [1e3, 1e6, 1e9].filter(function (t) { return t <= max * 1.2; });
    if (ticks.length < 2) ticks = [1e3, max];
    ticks.forEach(function (t) {
      var x = bx(t);
      svg.appendChild(k.S("line", { x1: x, y1: top - 10, x2: x, y2: top + rowH * 2 + bh + 12, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: top + rowH * 2 + bh + 12, x2: x, y2: top + rowH * 2 + bh + 17, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, top + rowH * 2 + bh + 32, compact(t), { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: top + rowH * 2 + bh + 12, x2: x1, y2: top + rowH * 2 + bh + 12, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, top + rowH * 2 + bh + 48, "距离计算次数（对数）", { "font-size": 10, fill: "var(--ink-mute)" }));

    var rows = [
      ["Flat · N", flat, "var(--ink-mute)"],
      ["HNSW · log₂N·ef", hnsw, "var(--blueprint)"],
      ["IVF-PQ · 8√N", ivf, "var(--lab-brown-1)"]
    ];
    rows.forEach(function (r, i) {
      var y = top + i * rowH;
      svg.appendChild(k.text(8, y + bh / 2 + 5, r[0], { "font-size": 12, fill: "var(--ink)" }));
      var w = Math.max(2, bx(r[1]) - x0);
      svg.appendChild(k.S("rect", { x: x0, y: y, width: w, height: bh, fill: r[2] }));
      svg.appendChild(k.text(x0 + w + 7, y + bh / 2 + 5, compact(r[1]), { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    });

    var ax = bx(hnsw) + 2, ay = top + rowH + bh / 2;
    svg.appendChild(k.S("line", { x1: ax, y1: ay, x2: bx(flat) - 2, y2: ay, stroke: "var(--blueprint)", "stroke-width": 1.4, "stroke-dasharray": "3 3" }));
    svg.appendChild(k.text(bx(flat) - 4, ay - 10, "少 ×" + Math.round(speed), { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("Flat 计算", compact(flat) + "/查询");
    k.addStat("HNSW 计算", compact(hnsw) + "/查询");
    k.addStat("加速", (speed >= 10 ? Math.round(speed) : speed.toFixed(1)) + "×");
    k.addStat("IVF-PQ 计算", compact(ivf) + "/查询");
    k.note.textContent = "按答案经验式：HNSW ≈ O(log N) 跳 × efSearch；IVF-PQ 查 8 个簇（nlist=√N）。召回越高 efSearch 越大，延迟越贵。";
  }
  n.on(draw); e.on(draw); draw();
};
