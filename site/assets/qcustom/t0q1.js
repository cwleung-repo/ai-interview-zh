window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var layers = ["L1", "L2", "L3", "L4"], toks = ["t1", "t2", "t3", "t4"], sel = 3;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點一層：看這一層為每個 token 保留的 K/V；快取只隨上下文增長，不會自動縮小。";
  function draw() {
    var W = 600, H = 340, x0 = 108, y0 = 64, c = 58, n = 4;
    var svg = k.svgBox("KV 快取：每層、每個 token 各存一份 K/V");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "KV 快取：每層、每個 token 各存一份 K/V", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "行 = 層；列 = 上下文位置；點一層看它的快取", { "font-size": 11, fill: "var(--ink-mute)" }));
    toks.forEach(function (t, j) { svg.appendChild(k.text(x0 + j * c + c / 2, y0 - 10, t, { "text-anchor": "middle", "font-size": 11, fill: "var(--ink)" })); });
    layers.forEach(function (l, i) {
      svg.appendChild(k.text(x0 - 12, y0 + i * c + c / 2 + 4, l, { "text-anchor": "end", "font-size": 11, fill: i === sel ? "var(--blueprint)" : "var(--ink)" }));
      for (var j = 0; j < n; j++) {
        var rect = k.S("rect", { x: x0 + j * c, y: y0 + i * c, width: c - 3, height: c - 3, fill: "var(--blueprint)", opacity: i === sel ? 0.82 : 0.18, stroke: "var(--rule-soft)", "stroke-width": 1, cursor: "pointer" });
        rect.setAttribute("data-layer", i); svg.appendChild(rect);
      }
    });
    var cx = x0 + n * c + 8, cy = y0 + sel * c + c / 2;
    svg.appendChild(k.S("line", { x1: cx - 2, y1: cy, x2: cx + 30, y2: cy, stroke: "var(--blueprint)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(cx + 34, cy + 4, "這一層的 K/V", { "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));
    svg.addEventListener("click", function (e) {
      var l = e.target.getAttribute && e.target.getAttribute("data-layer");
      if (l == null) return; sel = Number(l); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中層", layers[sel]);
    k.addStat("每層快取", "4 份 K/V");
    k.addStat("上下文", "只增不減");
    k.note.textContent = "點一層；每新增一個 token，所有層都追加一份 K/V。這是生成時重複利用歷史的記憶體成本。";
  }
  draw();
};
