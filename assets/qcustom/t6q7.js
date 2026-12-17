window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var layer = k.slider("修补层", 1, 8, 4, 1, function (v) { return "L" + v; });
  var ablate = k.check("消融（ablate）而非替换", false);
  layer.on(draw); ablate.on(draw);

  function base(l) { return 0.08 + 0.84 / (1 + Math.exp(-(l - 4.6) / 0.75)); }
  var corrupt = 0.07;

  function draw() {
    var L = layer.value, mode = ablate.value;
    var patched = [];
    for (var l = 1; l <= 8; l++) patched.push(l < L ? corrupt : (mode ? 0.05 : base(l)));
    var finalP = patched[7];
    var delta = finalP - corrupt;

    var svg = k.svgBox("激活修补：在 L" + L + (mode ? " 消融" : " 替换干净激活") + " 后各层正确概念概率");
    var ml = 48, mr = 14, mt = 36, mb = 46;
    var x = function (l) { return ml + (l - 1) / 7 * (k.W - ml - mr); };
    var y = function (v) { return k.H - mb - v * (k.H - mt - mb); };
    [0, 0.25, 0.5, 0.75, 1].forEach(function (g) {
      svg.appendChild(k.S("line", { x1: ml, y1: y(g), x2: k.W - mr, y2: y(g), stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(ml - 7, y(g) + 4, g.toFixed(2), { "text-anchor": "end", "font-size": 10 }));
    });
    var bp = [], pp = [];
    for (var i = 1; i <= 8; i++) { bp.push(x(i) + "," + y(base(i))); pp.push(x(i) + "," + y(patched[i - 1])); }
    svg.appendChild(k.S("polyline", { points: bp.join(" "), fill: "none", stroke: "var(--ink-mute)", "stroke-width": 2, "stroke-dasharray": "5 4" }));
    svg.appendChild(k.S("polyline", { points: pp.join(" "), fill: "none", stroke: "var(--blueprint)", "stroke-width": 2.5 }));
    for (var j = 1; j <= 8; j++) {
      svg.appendChild(k.text(x(j), k.H - mb + 18, String(j), { "text-anchor": "middle", "font-size": 9 }));
    }
    svg.appendChild(k.S("line", { x1: x(L), y1: mt, x2: x(L), y2: k.H - mb, stroke: "var(--lab-brown-1, #8a5a2b)", "stroke-dasharray": "4 3" }));
    svg.appendChild(k.S("circle", { cx: x(L), cy: y(patched[L - 1]), r: 4, fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(ml, k.H - 10, "层（1 → 8）", { "font-size": 11 }));
    svg.appendChild(k.text(ml, 22, "p(正确概念)", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(ml + 74, 22, "虚线：干净基线", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(ml + 196, 22, "实线：干预后", { "font-size": 10, fill: "var(--blueprint)" }));
    k.show(svg);

    k.clearStats();
    k.addStat("修补层", "L" + L);
    k.addStat("末层概率", finalP.toFixed(2));
    k.addStat("相对损坏输入", (delta >= 0 ? "+" : "") + delta.toFixed(2));
    k.addStat("相对干净基线", (finalP - base(8) >= 0 ? "+" : "") + (finalP - base(8)).toFixed(2));
    k.addStat("因果结论", delta > 0.4 ? "该层可恢复能力" : delta < -0.2 ? "该层被消融后能力丢失" : "影响有限，换层再试");
    k.note.textContent = "曲线是示意：修补越早，后续层会把信息传播下去；修补越晚，越接近 logit lens 的读出。替换出正向恢复说明该层承载必要信息，消融出负向下降是因果验证，单看特征标签不算。";
  }
  draw();
};
