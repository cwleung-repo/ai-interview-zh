window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q13"] = function (k) {
  k.ctrls.innerHTML = "";
  var DW = 400, DH = 300;
  function box(label) {
    var s = k.S("svg", { viewBox: "0 0 " + DW + " " + DH, role: "img", "aria-label": label });
    var t = k.S("title", {}); t.textContent = label; s.appendChild(t);
    return s;
  }
  function rect(x, y, w, h, fill, stroke, extra) {
    var a = { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none", stroke: stroke || "none" };
    if (extra) Object.keys(extra).forEach(function (key) { a[key] = extra[key]; });
    return k.S("rect", a);
  }
  function line(x1, y1, x2, y2, color, dash) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "var(--ink-mute)", "stroke-width": 1 };
    if (dash) a["stroke-dasharray"] = dash;
    return k.S("line", a);
  }
  var pos = k.slider("歸一化位置", 0, 1, 1, 1, function (v) { return v ? "Pre-LN" : "Post-LN"; });
  var dep = k.slider("深度 L", 4, 64, 32, 4, k.fmt);
  var rms = k.check("RMSNorm", true);
  var fin = k.check("末尾 final norm", true);

  function draw() {
    var L = dep.value, pre = pos.value === 1, rmsOn = rms.value, finOn = fin.value;
    var norm = pre ? 1 + 0.06 * L : 1;
    var gain = pre ? 1 : Math.sqrt(L);
    var X0 = 52, X1 = 386, Y0 = 46, Y1 = 148, VMAX = 5.2;
    function yOf(v) { return Y1 - (Math.min(v, VMAX) / VMAX) * (Y1 - Y0); }
    function xOf(i) { return X0 + (i / L) * (X1 - X0); }
    var svg = box("Pre-LN 與 Post-LN 的殘差範數與底層梯度");
    svg.appendChild(k.text(8, 18, "殘差直通 vs 每步重歸一化", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(X0, 38, "殘差範數（相對初值）", { fill: "var(--ink-mute)" }));
    svg.appendChild(line(X0, Y0, X0, Y1, "var(--rule)"));
    svg.appendChild(line(X0, Y1, X1, Y1, "var(--rule)"));
    svg.appendChild(line(X0, yOf(1), X1, yOf(1), "var(--ink-mute)", "4 3"));
    svg.appendChild(k.text(X0 - 6, yOf(1) + 4, "1", { fill: "var(--ink-mute)", "text-anchor": "end" }));
    svg.appendChild(k.text(X0, Y1 + 16, "1", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(X1, Y1 + 16, String(L), { fill: "var(--ink-mute)", "text-anchor": "end" }));
    var pts = [], stepN = Math.max(1, Math.ceil(L / 16));
    for (var i = 0; i <= L; i += stepN) pts.push(xOf(i) + "," + yOf(pre ? 1 + 0.06 * i : 1));
    pts.push(X1 + "," + yOf(norm));
    svg.appendChild(k.S("polyline", { points: pts.join(" "), fill: "none", stroke: "var(--blueprint)", "stroke-width": 2.5 }));
    svg.appendChild(k.text(12, 184, "底層梯度增益（相對 1）", { fill: "var(--ink-mute)" }));
    var BY = 270, MH = 56, GMAX = 8;
    var gPre = 1, gPost = Math.sqrt(L);
    [[150, gPre, "Pre-LN", pre], [250, gPost, "Post-LN", !pre]].forEach(function (b) {
      var h = MH * Math.min(b[1], GMAX) / GMAX;
      svg.appendChild(rect(b[0], BY - h, 48, h, b[3] ? "var(--blueprint)" : "rgba(138,90,43,.55)", b[3] ? "var(--blueprint)" : "rgba(138,90,43,.55)"));
      svg.appendChild(k.text(b[0] + 24, BY - h - 7, k.fmt(b[1], 2) + "×", { fill: "var(--ink)", "text-anchor": "middle" }));
      svg.appendChild(k.text(b[0] + 24, BY + 16, b[2], { fill: b[3] ? "var(--ink)" : "var(--ink-mute)", "text-anchor": "middle" }));
    });
    svg.appendChild(line(132, BY - MH / GMAX, 322, BY - MH / GMAX, "var(--ink-mute)", "4 3"));
    svg.appendChild(k.text(328, BY - 3, "1×", { fill: "var(--ink-mute)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("末層殘差範數", k.fmt(norm, 2));
    k.addStat("底層梯度增益", k.fmt(gain, 2) + "×");
    k.addStat("輸出尺度", finOn ? "1.00（已歸一）" : k.fmt(norm, 2) + "（漂移）");
    k.addStat("歸一化", rmsOn ? "RMSNorm（省均值）" : "LayerNorm");
    k.note.textContent = "示意模型：每層增量固定，Pre-LN 殘差按層線性累積、Post-LN 每步重歸一化；Post-LN 的底層梯度按 √L 放大，正是要 warmup 的原因。取消 final norm，Pre-LN 的輸出尺度會隨深度漂移。";
  }
  pos.on(draw); dep.on(draw); rms.on(draw); fin.on(draw); draw();
};
