window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var YMAX = 1.9, N = 48;

  var sStep = k.slider("最佳化步數", 0, 3000, 1000, 100, function (v) { return v; });
  var sBias = k.slider("長度偏置", 0, 100, 60, 5, function (v) { return v + "%"; });
  var sBeta = k.slider("KL 係數 β", 0, 1, 0.2, 0.05, function (v) { return v.toFixed(2); });
  var sRM = k.slider("獎勵模型整合數", 1, 4, 1, 1, function (v) { return v + " 個"; });
  var cNorm = k.check("長度歸一化", false);
  [sStep, sBias, sBeta, sRM, cNorm].forEach(function (c) { c.on(draw); });

  function curve(bias, beta, nRM, norm) {
    var out = [];
    for (var i = 0; i <= N; i++) {
      var x = i / N;
      var q = 1 - Math.exp(-5 * x);
      var len = 1 + 1.5 * bias * x * (norm ? 0.5 : 1);
      var hack = (0.28 * bias * len + 0.10 * x) / Math.sqrt(nRM);
      hack *= (1 - 0.35 * beta);
      var kl = 0.06 * beta * Math.pow(x, 1.2);
      out.push({ x: x, proxy: q + hack, truth: q - hack - kl, len: len });
    }
    return out;
  }

  function draw() {
    var bias = sBias.value / 100, beta = sBeta.value, nRM = sRM.value, norm = cNorm.value;
    var t = sStep.value, pts = curve(bias, beta, nRM, norm);
    var peak = 0;
    pts.forEach(function (p, i) { if (p.truth > pts[peak].truth) peak = i; });
    var cur = Math.min(N, Math.round(t / 3000 * N));
    var W = k.W, HH = k.H, ml = 70, mr = 22, mt = 32, mb = 48;
    var X = function (x) { return ml + x * (W - ml - mr); };
    var Y = function (v) { return HH - mb - (Math.min(v, YMAX) / YMAX) * (HH - mt - mb); };

    var svg = k.svgBox("獎勵駭客：代理獎勵持續上升，真實品質先升後降");
    for (var g = 0; g <= 3; g++) {
      var gv = YMAX * g / 3;
      svg.appendChild(k.S("line", { x1: ml, y1: Y(gv), x2: W - mr, y2: Y(gv), stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(ml - 8, Y(gv) + 5, gv.toFixed(1), { "text-anchor": "end" }));
    }
    // 代理與真值之間的差距 = 被獎勵駭客吃掉的部分
    var gap = pts.map(function (p) { return X(p.x) + "," + Y(p.proxy); }).join(" ");
    var back = pts.slice().reverse().map(function (p) { return X(p.x) + "," + Y(p.truth); }).join(" ");
    svg.appendChild(k.S("polygon", { points: gap + " " + back, fill: "var(--wrong)", opacity: 0.13, stroke: "none" }));
    svg.appendChild(k.S("polyline", { points: pts.map(function (p) { return X(p.x) + "," + Y(p.proxy); }).join(" "),
      fill: "none", stroke: "var(--blueprint)", "stroke-width": 2, "stroke-dasharray": "6 4" }));
    svg.appendChild(k.S("polyline", { points: pts.map(function (p) { return X(p.x) + "," + Y(p.truth); }).join(" "),
      fill: "none", stroke: "var(--ink)", "stroke-width": 2.6 }));
    svg.appendChild(k.S("line", { x1: X(pts[peak].x), y1: mt, x2: X(pts[peak].x), y2: HH - mb, stroke: "var(--lab-brown-1)", "stroke-dasharray": "3 4" }));
    svg.appendChild(k.S("line", { x1: X(pts[cur].x), y1: mt, x2: X(pts[cur].x), y2: HH - mb, stroke: "var(--ink-mute)", "stroke-dasharray": "2 3" }));
    svg.appendChild(k.S("circle", { cx: X(pts[cur].x), cy: Y(pts[cur].proxy), r: 5, fill: "var(--blueprint)", stroke: "var(--ink)" }));
    svg.appendChild(k.S("circle", { cx: X(pts[cur].x), cy: Y(pts[cur].truth), r: 5, fill: "var(--ink)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(W - mr, Y(pts[N].proxy) - 10, "代理獎勵", { "text-anchor": "end", fill: "var(--blueprint)" }));
    svg.appendChild(k.text(W - mr, Y(pts[N].truth) + 20, "真實品質", { "text-anchor": "end", fill: "var(--ink)" }));
    svg.appendChild(k.text(ml, HH - 14, "0", { "text-anchor": "middle" }));
    svg.appendChild(k.text(X(0.5), HH - 14, "1500", { "text-anchor": "middle" }));
    svg.appendChild(k.text(W - mr, HH - 14, "3000 步", { "text-anchor": "end" }));
    k.show(svg);

    var curP = pts[cur], best = Math.round(pts[peak].x * 3000);
    k.clearStats();
    k.addStat("代理獎勵", curP.proxy.toFixed(2));
    k.addStat("真實品質", curP.truth.toFixed(2));
    k.addStat("代理−真值", (curP.proxy - curP.truth).toFixed(2));
    k.addStat("最優早停", best + " 步");
    k.addStat("長度", "×" + curP.len.toFixed(2));
    k.note.textContent = "代理獎勵單調上升，真實品質在 " + best + " 步附近見頂後回落——這就是過最佳化曲線。長度偏置製造最廉價的駭客路徑；整合與長度歸一化壓低它，KL 只是減速器，不能當剎車。";
  }
  draw();
};
