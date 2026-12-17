window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var docs = k.slider("文档数（百万）", 1, 20, 10, 1, function (v) { return v + "M"; });
  var blocks = k.slider("每文档块数", 1, 10, 5, 1, function (v) { return v; });
  var dim = k.slider("向量维度", 128, 1536, 1200, 16, function (v) { return v + " 维"; });
  var hnsw = k.check("HNSW 图（约 +20%）", true);
  var replica = k.check("双副本", true);
  [docs, blocks, dim, hnsw, replica].forEach(function (c) { c.on(draw); });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖动文档数或维度，看原始向量、HNSW 图与双副本如何叠加；勾掉双副本，看总量是否减半。";

  function size(gb) { return gb >= 1000 ? (gb / 1000).toFixed(1) + " TB" : gb.toFixed(0) + " GB"; }
  function cn(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
    return String(Math.round(n));
  }

  function draw() {
    var chunks = docs.value * 1e6 * blocks.value;
    var kb = 4 * dim.value;
    var raw = chunks * kb / 1e9;
    var graph = hnsw.value ? raw * 0.2 : 0;
    var one = raw + graph;
    var total = replica.value ? one * 2 : one;
    var max = Math.max(total, raw, 1);
    var W = 600, H = 300, x0 = 70, x1 = 560, y0 = 60, rowH = 52, bh = 26;
    var lg = function (v) { return Math.log(Math.max(v, 1)) / Math.log(1000); };
    var bx = function (v) { return x0 + lg(v) * (x1 - x0); };
    var title = replica.value ? "双副本把 " + size(one) + " 撑到 " + size(total) : "单副本只要 " + size(one) + "，双副本会翻倍";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "向量存储（对数刻度；fp32，约 " + cn(chunks) + " 块）", { "font-size": 11, fill: "var(--ink-mute)" }));

    var ticks = [1, 10, 100, 1000];
    ticks.forEach(function (t) {
      var x = bx(t);
      svg.appendChild(k.S("line", { x1: x, y1: y0 - 8, x2: x, y2: y0 + rowH * 3 + 16, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: y0 + rowH * 3 + 16, x2: x, y2: y0 + rowH * 3 + 21, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, y0 + rowH * 3 + 37, t >= 1000 ? "1 TB" : t + " GB", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y0 + rowH * 3 + 16, x2: x1, y2: y0 + rowH * 3 + 16, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 + rowH * 3 + 54, "容量（对数）", { "font-size": 10, fill: "var(--ink-mute)" }));

    var rows = [
      ["原始向量", raw, "var(--blueprint)"],
      ["单副本", one, "var(--lab-brown-1)"],
      ["总占用", total, "var(--lab-brown-3)"]
    ];
    rows.forEach(function (r, i) {
      var y = y0 + i * rowH;
      svg.appendChild(k.text(8, y + bh / 2 + 5, r[0], { "font-size": 12, fill: "var(--ink)" }));
      var w = Math.max(2, bx(r[1]) - x0);
      svg.appendChild(k.S("rect", { x: x0, y: y, width: w, height: bh, fill: r[2], opacity: i === 0 ? 0.55 : 0.95 }));
      svg.appendChild(k.text(x0 + w + 8, y + bh / 2 + 5, size(r[1]), { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    });

    var annX = bx(one), annY = y0 + 2 * rowH + bh / 2;
    svg.appendChild(k.S("line", { x1: annX + 2, y1: annY, x2: bx(total) - 2, y2: annY, stroke: "var(--blueprint)", "stroke-width": 1.5, "stroke-dasharray": "3 3" }));
    svg.appendChild(k.text(bx(total) - 4, annY - 10, replica.value ? "×2 副本" : "副本关闭", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("块数", cn(chunks));
    k.addStat("原始向量", size(raw));
    k.addStat("含图单副本", size(one));
    k.addStat("总量", size(total));
    k.note.textContent = "按答中估算：每篇 5 页、每页 500 token、每块 500 token → 5 块/篇；1200 维 fp32 约 4.8 KB/块，原始向量约 240 GB。HNSW 约两成、双副本约 600 GB。";
  }
  draw();
};
