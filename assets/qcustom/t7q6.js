window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var mixed = 5, hours = 20;
  var m = k.slider("混合语料占比", 0, 40, 5, 1, function (v) { return v + "%"; });
  var h = k.slider("真实口音数据", 0, 200, 20, 10, function (v) { return v + " h"; });

  function draw() {
    mixed = m.value; hours = h.value;
    var plain = 8.0;
    var cs = 8 + 22 * Math.exp(-mixed / 10);
    var a1 = 12 + 20 * Math.exp(-hours / 40);
    var a2 = 13 + 24 * Math.exp(-hours / 45);
    var avg = 0.5 * plain + 0.2 * cs + 0.15 * a1 + 0.15 * a2;
    var maxW = Math.max(plain, cs, a1, a2);
    var worst = maxW === cs ? "语码转换" : (maxW === a1 ? "口音 A" : "口音 B");
    var bars = [
      { n: "普通话", v: plain }, { n: "语码转换", v: cs },
      { n: "口音 A", v: a1 }, { n: "口音 B", v: a2 }
    ];
    var svg = k.svgBox("各分桶 WER：最差桶 " + worst + " " + maxW.toFixed(1) + "%");
    var baseY = k.H - 52, topY = 46, maxY = Math.max(30, Math.ceil(maxW / 10) * 10);
    var bw = (k.W - 70) / 4 - 14, x0 = 42;
    [0, maxY / 2, maxY].forEach(function (v) {
      var y = baseY - v / maxY * (baseY - topY);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: k.W - 16, y2: y, stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(x0 - 8, y + 4, v.toFixed(0) + "%", { "text-anchor": "end", "font-size": 9 }));
    });
    bars.forEach(function (b, i) {
      var x = x0 + i * ((k.W - 70) / 4) + 4;
      var hgt = b.v / maxY * (baseY - topY);
      svg.appendChild(k.S("rect", { x: x, y: baseY - hgt, width: bw, height: hgt, fill: b.v === maxW ? "var(--lab-brown-1,#8a5a2b)" : "var(--blueprint)" }));
      svg.appendChild(k.text(x + bw / 2, baseY - hgt - 5, b.v.toFixed(1) + "%", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink)" }));
      svg.appendChild(k.text(x + bw / 2, baseY + 14, b.n, { "text-anchor": "middle", "font-size": 9 }));
    });
    var ya = baseY - avg / maxY * (baseY - topY);
    svg.appendChild(k.S("line", { x1: x0, y1: ya, x2: k.W - 16, y2: ya, stroke: "var(--ink-mute)", "stroke-dasharray": "5 4" }));
    svg.appendChild(k.text(k.W - 16, ya - 4, "平均 " + avg.toFixed(1) + "%", { "text-anchor": "end", "font-size": 9 }));
    k.show(svg);
    k.clearStats();
    k.addStat("平均 WER", avg.toFixed(1) + "%");
    k.addStat("最差桶", worst + " " + maxW.toFixed(1) + "%");
    k.addStat("实体错误率", (cs * 1.6).toFixed(1) + "%");
    k.addStat("语码转换", cs.toFixed(1) + "%");
    k.note.textContent = "示意：混合语料与语言边界缓解语码转换，真实口音数据（非合成）缓解口音桶；平均 WER 会被普通话桶拉低，掩盖最差桶。按口音/语言对分桶报告。";
  }
  m.on(draw); h.on(draw); draw();
};
