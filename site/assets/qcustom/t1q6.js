window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var DW = 400, DH = 300;
  function box(label) {
    var s = k.S("svg", { viewBox: "0 0 " + DW + " " + DH, role: "img", "aria-label": label });
    var t = k.S("title", {}); t.textContent = label; s.appendChild(t);
    return s;
  }
  function rect(x, y, w, h, fill, stroke) {
    return k.S("rect", { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none", stroke: stroke || "none" });
  }
  function line(x1, y1, x2, y2, color, dash) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "var(--ink-mute)", "stroke-width": 1 };
    if (dash) a["stroke-dasharray"] = dash;
    return k.S("line", a);
  }
  var pp = k.slider("PP 段数 p", 1, 8, 4, 1, k.fmt);
  var mb = k.slider("微批数 m", 1, 32, 8, 1, k.fmt);
  var tp = k.slider("TP 度", 1, 8, 4, 1, k.fmt);
  var dp = k.slider("DP 度", 1, 8, 2, 1, k.fmt);

  function draw() {
    var P = pp.value, M = mb.value, TP = tp.value, DP = dp.value;
    var slots = M + P - 1, bubble = (P - 1) / slots;
    var total = P * TP * DP, perStage = Math.ceil(32 / P);
    var X0 = 54, X1 = 388, TOP = 44;
    var rowH = Math.min(24, 150 / P), cw = (X1 - X0) / slots;
    var svg = box("1F1B 流水时间线与气泡");
    svg.appendChild(k.text(8, 18, "1F1B：气泡来自填充与排空", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(8, 36, "时间槽 →", { fill: "var(--ink-mute)" }));
    for (var s = 0; s < P; s++) {
      var y = TOP + s * rowH;
      svg.appendChild(k.text(X0 - 8, y + rowH / 2 + 5, "段" + s, { fill: "var(--ink-mute)", "text-anchor": "end" }));
      for (var t = 0; t < slots; t++) {
        var busy = t >= s && t < s + M;
        svg.appendChild(rect(X0 + t * cw, y + 1, Math.max(1, cw - 1), Math.max(3, rowH - 4),
          busy ? "var(--blueprint)" : "rgba(176,52,77,.10)", busy ? "none" : "rgba(176,52,77,.30)"));
      }
    }
    svg.appendChild(k.text(8, 214, "32 层切到 " + P + " 段", { fill: "var(--ink-mute)" }));
    var seg = (X1 - X0) / P;
    for (var i = 0; i < P; i++) {
      var a = Math.floor(32 * i / P) + 1, b = Math.floor(32 * (i + 1) / P);
      svg.appendChild(rect(X0 + i * seg, 222, Math.max(1, seg - 2), 20, i % 2 ? "rgba(138,90,43,.45)" : "rgba(53,83,255,.35)", "var(--rule-soft)"));
      if (seg > 30) svg.appendChild(k.text(X0 + i * seg + seg / 2, 236, a + "-" + b, { fill: "var(--ink)", "text-anchor": "middle" }));
    }
    svg.appendChild(k.text(8, 266, "气泡 = p-1 个空槽；m 越大占比越低", { fill: "var(--ink-mute)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("总卡数", String(total));
    k.addStat("每卡层数", String(perStage));
    k.addStat("PP 气泡", k.fmt(bubble * 100, 1) + "%");
    k.addStat("TP 通信域", TP <= 8 ? "单机 NVLink" : "跨机风险");
    k.note.textContent = "TP 每层两次 all-reduce、通信最重，一般不超过单机 8 卡；PP 跨节点可接受但有气泡；DP 复制模型、同步梯度，放最外层。";
  }
  pp.on(draw); mb.on(draw); tp.on(draw); dp.on(draw); draw();
};
