window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var ngram = k.slider("n-gram 长度", 5, 20, 13, 1, function (v) { return v + "-gram"; });
  var threshold = k.slider("重叠判定阈值", 10, 60, 30, 2, function (v) { return v + "%"; });
  var timeSplit = k.check("时间切分（训练截止后发布）", false);
  ngram.on(draw); threshold.on(draw); timeSplit.on(draw);

  function sig(z) { return 1 / (1 + Math.exp(-z)); }

  function draw() {
    var n = ngram.value, thr = threshold.value / 100;
    var muC = 0.62 + (n - 13) * 0.025;
    var muG = 0.16 - (n - 13) * 0.012;
    var det = sig((muC - thr) / 0.085);
    var fp = sig((muG - thr) / 0.07);
    var prev = timeSplit.value ? 0.30 * 0.35 : 0.30;
    var missed = prev * (1 - det);
    var inflation = 6 * (1 - det);

    var svg = k.svgBox("污染检测：阈值与 n-gram 长度的检出/误报权衡");
    var ml = 54, mr = 14, mt = 34, mb = 58;
    var x = function (t) { return ml + (t - 0.1) / 0.5 * (k.W - ml - mr); };
    var y = function (v) { return k.H - mb - v * (k.H - mt - mb); };
    [0, 0.25, 0.5, 0.75, 1].forEach(function (g) {
      svg.appendChild(k.S("line", { x1: ml, y1: y(g), x2: k.W - mr, y2: y(g), stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(ml - 8, y(g) + 4, (g * 100).toFixed(0) + "%", { "text-anchor": "end", "font-size": 10 }));
    });
    function curve(mu, s, color, width) {
      var pts = [];
      for (var i = 0; i <= 50; i++) { var t = 0.1 + i / 50 * 0.5; pts.push(x(t) + "," + y(sig((mu - t) / s))); }
      svg.appendChild(k.S("polyline", { points: pts.join(" "), fill: "none", stroke: color, "stroke-width": width }));
    }
    curve(muC, 0.085, "var(--blueprint)", 2.5);
    curve(muG, 0.07, "var(--wrong, #b0344d)", 2);
    svg.appendChild(k.S("line", { x1: x(thr), y1: mt, x2: x(thr), y2: k.H - mb, stroke: "var(--lab-brown-1, #8a5a2b)", "stroke-dasharray": "4 3" }));
    svg.appendChild(k.S("circle", { cx: x(thr), cy: y(det), r: 4, fill: "var(--blueprint)", stroke: "var(--ink)" }));
    svg.appendChild(k.S("circle", { cx: x(thr), cy: y(fp), r: 4, fill: "var(--wrong, #b0344d)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(ml, k.H - 14, "重叠阈值（10% → 60%）", { "font-size": 11 }));
    svg.appendChild(k.text(ml, 22, "题目的检出率 / 误报率", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: ml, y: k.H - 38, width: 9, height: 9, fill: "var(--blueprint)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(ml + 14, k.H - 30, "污染题被检出", { "font-size": 10 }));
    svg.appendChild(k.S("rect", { x: ml + 110, y: k.H - 38, width: 9, height: 9, fill: "var(--wrong, #b0344d)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(ml + 124, k.H - 30, "干净题误报", { "font-size": 10 }));
    k.show(svg);

    k.clearStats();
    k.addStat("污染被检出", (det * 100).toFixed(0) + "%");
    k.addStat("干净题误报", (fp * 100).toFixed(1) + "%");
    k.addStat("漏检占全部", (missed * 100).toFixed(1) + "%");
    k.addStat("分数虚高", "+" + inflation.toFixed(1) + " pp");
    k.addStat("报分", missed <= 0.015 && fp <= 0.10 ? "可报（附检查结果）" : "先人工复核");
    k.note.textContent = "曲线是正态近似的示意，不是榜单实测；13-gram 是常用折中——短 n-gram 大量误报，过长则抓不住改写。时间切分让训练截止后的题不可能被背到，是成本最低的防线。";
  }
  draw();
};
