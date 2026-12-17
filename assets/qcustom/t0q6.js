window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var ds = k.slider("维度 d", 16, 128, 64, 16, function (v) { return v; });
  var bs = k.slider("base θ", 1000, 500000, 10000, 1000, function (v) { return v; });
  var pi = k.check("位置插值 PI（长度 ×2）", false);
  function draw() {
    var d = ds.value, base = bs.value, interp = pi.value ? 0.5 : 1;
    var pairsN = d / 2, rows = Math.min(8, pairsN), cols = 48;
    var svg = k.svgBox("RoPE 余弦条纹：每行是一个维度对，频率 θ^(-2i/d)");
    svg.appendChild(k.text(12, 22, "cos(pos·ω_i)，行 = 维度对 i，列 = 位置", { "font-size": 13, fill: "var(--ink)" }));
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
    svg.appendChild(k.text(12, top, "最高频周期 " + k.fmt(periodHi, 1) + " token · 最低频周期 " + k.fmt(periodLo, 0) + " token", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, top + 22, "最低频一圈覆盖 " + k.fmt(periodLo, 0) + " 个位置：它负责长距离，base 调大就是把低频拉长。", { "font-size": 11 }));
    svg.appendChild(k.text(12, top + 44, interp < 1 ? "PI 生效：位置压回训练区间，所有周期 ×2。" : "未插值：超出训练长度的角度模型没见过，外推会漂。", { "font-size": 11, fill: "var(--ink-soft)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("最高频周期", k.fmt(periodHi, 1) + " tok");
    k.addStat("最低频周期", k.fmt(periodLo, 0) + " tok");
    k.addStat("低频圈数/48", k.fmt(48 / periodLo, 2));
    k.addStat("维度对", String(pairsN));
    k.note.textContent = "ω_i = θ^(-2i/d)，每对维度按不同频率旋转；条纹越密频率越高。正弦式固定、可学习绝对编码的弱点是没有这种相对旋转结构。";
  }
  ds.on(draw); bs.on(draw); pi.on(draw); draw();
};
