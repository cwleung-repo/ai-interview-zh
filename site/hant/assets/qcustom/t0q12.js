window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q12"] = function (k) {
  k.ctrls.innerHTML = "";
  var ps = k.slider("關鍵文件位置", 0, 100, 50, 1, function (v) { return v + "%"; });
  var ns = k.slider("文件數", 4, 24, 12, 1, function (v) { return v; });
  var rr = k.check("先檢索重排再截斷", false);
  var qe = k.check("問題放在 prompt 末尾", false);
  function draw() {
    var pos = ps.value / 100, n = ns.value, rerank = rr.value, qEnd = qe.value;
    var nEff = rerank ? 4 : n;
    var lo = Math.max(0.3, 0.6 - 0.07 * Math.log2(nEff / 4));
    var hi = 0.95;
    var recall = function (p) {
      var edge = Math.pow(2 * Math.abs(p - 0.5), 1.4);
      var r = lo + (hi - lo) * edge;
      if (qEnd) r = Math.min(0.99, r + 0.04 + 0.03 * (p > 0.9 ? 1 : 0));
      return r;
    };
    var cur = recall(pos), mid = recall(0.5), edgeAvg = (recall(0) + recall(1)) / 2;
    var x = function (p) { return 42 + p * (k.W - 62); };
    var y = function (v) { return k.H - 58 - (v - 0.2) / 0.85 * (k.H - 96); };
    var svg = k.svgBox("lost-in-the-middle：召回率隨文件位置呈 U 形");
    [0.4, 0.6, 0.8, 1.0].forEach(function (g) {
      svg.appendChild(k.S("line", { x1: 42, y1: y(g), x2: k.W - 20, y2: y(g), stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(38, y(g) + 4, k.fmt(g * 100, 0) + "%", { "text-anchor": "end", "font-size": 9 }));
    });
    var pts = [];
    for (var i = 0; i <= 40; i++) pts.push(x(i / 40) + "," + y(recall(i / 40)));
    svg.appendChild(k.S("polyline", { points: pts.join(" "), fill: "none", stroke: "var(--blueprint)", "stroke-width": 2.5 }));
    svg.appendChild(k.S("circle", { cx: x(pos), cy: y(cur), r: 5, fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(x(pos) + 7, y(cur) - 8, k.fmt(cur * 100, 0) + "%", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.text(42, k.H - 36, "開頭", { "font-size": 10 }));
    svg.appendChild(k.text((k.W - 20) / 2, k.H - 36, "位置", { "text-anchor": "middle", "font-size": 10 }));
    svg.appendChild(k.text(k.W - 20, k.H - 36, "結尾", { "text-anchor": "end", "font-size": 10 }));
    svg.appendChild(k.S("line", { x1: 42, y1: k.H - 46, x2: k.W - 20, y2: k.H - 46, stroke: "var(--ink)" }));
    svg.appendChild(k.text(42, k.H - 12, qEnd ? "問題在末尾：近因效應把整條曲線上抬，尾部最高。" : "首尾高、中間低的 U 形：關鍵文件在中間最容易被忽略。", { "font-size": 10, fill: "var(--ink-soft)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("當前位置", k.fmt(cur * 100, 0) + "%");
    k.addStat("中間最低", k.fmt(mid * 100, 0) + "%");
    k.addStat("首尾平均", k.fmt(edgeAvg * 100, 0) + "%");
    k.addStat("U 形落差", k.fmt((edgeAvg - mid) * 100, 0) + " pp");
    k.addStat("有效文件", String(nEff));
    k.note.textContent = "合成 U 形模型：位置越靠中間越低，文件越多中間越差；重排後有效文件降到 4，曲線變平。真實召回必須按位置分桶實測。";
  }
  ps.on(draw); ns.on(draw); rr.on(draw); qe.on(draw); draw();
};
