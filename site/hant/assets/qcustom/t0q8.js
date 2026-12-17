window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var cs = k.slider("算力 log10 C", 22, 25, 23.77, 0.01, function (v) { return "1e" + v.toFixed(2); });
  var over = k.check("推理最優：D/N 拉到 200", false);
  function draw() {
    var C = Math.pow(10, cs.value);
    var rOpt = 20, rNow = over.value ? 200 : 20;
    var nOpt = Math.sqrt(C / (6 * rOpt)), dOpt = rOpt * nOpt;
    var nNow = Math.sqrt(C / (6 * rNow)), dNow = rNow * nNow;
    var logD = Math.log10(dNow), logN = Math.log10(nNow);
    var x = function (ld) { return 48 + (ld - 9) / 4 * (k.W - 66); };
    var y = function (ln) { return k.H - 54 - (ln - 8) / 4 * (k.H - 86); };
    var svg = k.svgBox("等算力雙曲線 N·D = C/6");
    for (var g = 9; g <= 12; g++) {
      svg.appendChild(k.S("line", { x1: x(g), y1: 24, x2: x(g), y2: k.H - 46, stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(x(g), k.H - 32, "1e" + g, { "text-anchor": "middle", "font-size": 9 }));
    }
    for (var h = 8; h <= 11; h++) {
      svg.appendChild(k.S("line", { x1: 48, y1: y(h), x2: k.W - 18, y2: y(h), stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(44, y(h) + 4, "1e" + h, { "text-anchor": "end", "font-size": 9 }));
    }
    var lc = Math.log10(C / 6), pts = [];
    for (var ld = 9; ld <= 13; ld += 0.1) {
      var ln = lc - ld;
      if (ln >= 8 && ln <= 12) pts.push(x(ld) + "," + y(ln));
    }
    svg.appendChild(k.S("polyline", { points: pts.join(" "), fill: "none", stroke: "var(--blueprint)", "stroke-width": 2.5 }));
    for (var lr = 9; lr <= 13; lr += 0.2) {
      if (Math.abs(lr - Math.log10(dOpt)) < 0.12) svg.appendChild(k.text(x(lr), y(lc - lr) - 6, "D/N=20", { "font-size": 9, fill: "var(--lab-brown-1, #8a5a2b)" }));
    }
    svg.appendChild(k.S("circle", { cx: x(logD), cy: y(logN), r: 5, fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(x(logD) + 8, y(logN) - 8, "N=" + k.fmt(nNow / 1e9, 1) + "B D=" + k.fmt(dNow / 1e12, 2) + "T", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 20, "N（引數） × D（token） = C/6", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, k.H - 12, "Chinchilla 最優點：N_opt=D_opt=C^0.5，D/N≈20；今天常故意右移（過度訓練）。", { "font-size": 10 }));
    k.show(svg);
    k.clearStats();
    k.addStat("N_opt", k.fmt(nOpt / 1e9, 1) + " B");
    k.addStat("D_opt", k.fmt(dOpt / 1e12, 2) + " T");
    k.addStat("當前 N", k.fmt(nNow / 1e9, 1) + " B");
    k.addStat("當前 D", k.fmt(dNow / 1e12, 2) + " T");
    k.addStat("token/最優", k.fmt(dNow / dOpt, 1) + "×");
    k.addStat("6ND 校驗", k.fmt(6 * nNow * dNow / C, 2) + " C");
    k.note.textContent = "C≈6ND、D/N=20 時 N=sqrt(C/120)。預設 C=5.9e23 恰好回到 70B / 1.4T；勾選後變成小模型多喂資料，token 數升、引數降。";
  }
  cs.on(draw); over.on(draw); draw();
};
