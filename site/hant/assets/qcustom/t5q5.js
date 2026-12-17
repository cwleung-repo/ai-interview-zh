window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var ngram = k.slider("n-gram 長度", 5, 20, 13, 1, function (v) { return v + "-gram"; });
  var threshold = k.slider("重疊判定閾值", 10, 60, 30, 2, function (v) { return v + "%"; });
  var timeSplit = k.check("時間切分（訓練截止後釋出）", false);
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

    var svg = k.svgBox("汙染檢測：閾值與 n-gram 長度的檢出/誤報權衡");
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
    svg.appendChild(k.text(ml, k.H - 14, "重疊閾值（10% → 60%）", { "font-size": 11 }));
    svg.appendChild(k.text(ml, 22, "題目的檢出率 / 誤報率", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: ml, y: k.H - 38, width: 9, height: 9, fill: "var(--blueprint)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(ml + 14, k.H - 30, "汙染題被檢出", { "font-size": 10 }));
    svg.appendChild(k.S("rect", { x: ml + 110, y: k.H - 38, width: 9, height: 9, fill: "var(--wrong, #b0344d)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(ml + 124, k.H - 30, "乾淨題誤報", { "font-size": 10 }));
    k.show(svg);

    k.clearStats();
    k.addStat("汙染被檢出", (det * 100).toFixed(0) + "%");
    k.addStat("乾淨題誤報", (fp * 100).toFixed(1) + "%");
    k.addStat("漏檢佔全部", (missed * 100).toFixed(1) + "%");
    k.addStat("分數虛高", "+" + inflation.toFixed(1) + " pp");
    k.addStat("報分", missed <= 0.015 && fp <= 0.10 ? "可報（附檢查結果）" : "先人工複核");
    k.note.textContent = "曲線是正態近似的示意，不是榜單實測；13-gram 是常用折中——短 n-gram 大量誤報，過長則抓不住改寫。時間切分讓訓練截止後的題不可能被背到，是成本最低的防線。";
  }
  draw();
};
