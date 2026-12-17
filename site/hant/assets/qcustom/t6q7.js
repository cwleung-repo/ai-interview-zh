window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var layer = k.slider("修補層", 1, 8, 4, 1, function (v) { return "L" + v; });
  var ablate = k.check("消融（ablate）而非替換", false);
  layer.on(draw); ablate.on(draw);

  function base(l) { return 0.08 + 0.84 / (1 + Math.exp(-(l - 4.6) / 0.75)); }
  var corrupt = 0.07;

  function draw() {
    var L = layer.value, mode = ablate.value;
    var patched = [];
    for (var l = 1; l <= 8; l++) patched.push(l < L ? corrupt : (mode ? 0.05 : base(l)));
    var finalP = patched[7];
    var delta = finalP - corrupt;

    var svg = k.svgBox("啟用修補：在 L" + L + (mode ? " 消融" : " 替換乾淨啟用") + " 後各層正確概念機率");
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
    svg.appendChild(k.text(ml, k.H - 10, "層（1 → 8）", { "font-size": 11 }));
    svg.appendChild(k.text(ml, 22, "p(正確概念)", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(ml + 74, 22, "虛線：乾淨基線", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(ml + 196, 22, "實線：干預後", { "font-size": 10, fill: "var(--blueprint)" }));
    k.show(svg);

    k.clearStats();
    k.addStat("修補層", "L" + L);
    k.addStat("末層機率", finalP.toFixed(2));
    k.addStat("相對損壞輸入", (delta >= 0 ? "+" : "") + delta.toFixed(2));
    k.addStat("相對乾淨基線", (finalP - base(8) >= 0 ? "+" : "") + (finalP - base(8)).toFixed(2));
    k.addStat("因果結論", delta > 0.4 ? "該層可恢復能力" : delta < -0.2 ? "該層被消融後能力丟失" : "影響有限，換層再試");
    k.note.textContent = "曲線是示意：修補越早，後續層會把資訊傳播下去；修補越晚，越接近 logit lens 的讀出。替換出正向恢復說明該層承載必要資訊，消融出負向下降是因果驗證，單看特徵標籤不算。";
  }
  draw();
};
