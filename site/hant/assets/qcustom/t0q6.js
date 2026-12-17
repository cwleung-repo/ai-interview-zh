window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var ds = k.slider("維度 d", 16, 128, 64, 16, function (v) { return v; });
  var bs = k.slider("base θ", 1000, 500000, 10000, 1000, function (v) { return v; });
  var pi = k.check("位置插值 PI（長度 ×2）", false);
  function draw() {
    var d = ds.value, base = bs.value, interp = pi.value ? 0.5 : 1;
    var pairsN = d / 2, rows = Math.min(8, pairsN), cols = 48;
    var svg = k.svgBox("RoPE 餘弦條紋：每行是一個維度對，頻率 θ^(-2i/d)");
    svg.appendChild(k.text(12, 22, "cos(pos·ω_i)，行 = 維度對 i，列 = 位置", { "font-size": 13, fill: "var(--ink)" }));
    var x0 = 56, cw = (k.W - x0 - 10) / cols, ch = 14;
    svg.appendChild(k.text(x0, 40, "位置 0 → " + (cols - 1), { "font-size": 10 }));
    for (var r = 0; r < rows; r++) {
      var i = Math.round(r * (pairsN - 1) / Math.max(1, rows - 1));
      var w0 = Math.pow(base, -2 * i / d) * interp;
      svg.appendChild(k.text(6, 54 + r * ch + 10, "i=" + i, { "font-size": 10 }));
      for (var c = 0; c < cols; c++) {
        var v = Math.cos(c * w0);
        svg.appendChild(k.S("rect", { x: x0 + c * cw, y: 50 + r * ch, width: cw - 1, height: ch - 2, fill: v >= 0 ? "var(--blueprint)" : "var(--lab-brown-1, #8a5a2b)", opacity: 0.15 + 0.8 * Math.abs(v) }));
      }
    }
    var top = 50 + rows * ch + 26;
    var wLo = Math.pow(base, -2 * (pairsN - 1) / d) * interp;
    var wHi = Math.pow(base, 0) * interp;
    var periodLo = 2 * Math.PI / wLo, periodHi = 2 * Math.PI / wHi;
    svg.appendChild(k.text(12, top, "最高頻週期 " + k.fmt(periodHi, 1) + " token · 最低頻週期 " + k.fmt(periodLo, 0) + " token", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, top + 22, "最低頻一圈覆蓋 " + k.fmt(periodLo, 0) + " 個位置：它負責長距離，base 調大就是把低頻拉長。", { "font-size": 11 }));
    svg.appendChild(k.text(12, top + 44, interp < 1 ? "PI 生效：位置壓回訓練區間，所有周期 ×2。" : "未插值：超出訓練長度的角度模型沒見過，外推會漂。", { "font-size": 11, fill: "var(--ink-soft)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("最高頻週期", k.fmt(periodHi, 1) + " tok");
    k.addStat("最低頻週期", k.fmt(periodLo, 0) + " tok");
    k.addStat("低頻圈數/48", k.fmt(48 / periodLo, 2));
    k.addStat("維度對", String(pairsN));
    k.note.textContent = "ω_i = θ^(-2i/d)，每對維度按不同頻率旋轉；條紋越密頻率越高。正弦式固定、可學習絕對編碼的弱點是沒有這種相對旋轉結構。";
  }
  ds.on(draw); bs.on(draw); pi.on(draw); draw();
};
