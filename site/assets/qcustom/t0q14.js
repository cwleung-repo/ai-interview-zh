window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q14"] = function (k) {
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
  function line(x1, y1, x2, y2, color) {
    return k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "var(--ink-mute)", "stroke-width": 1 });
  }
  var ratio = k.slider("d_ff / d", 1, 4, 2.6667, 0.08333, function (v) { return k.fmt(v, 2) + "×"; });
  var width = k.slider("模型宽度 d", 1024, 8192, 4096, 1024, k.fmt);
  var gate = k.check("门控 SwiGLU", true);

  function draw() {
    var r = ratio.value, d = width.value, on = gate.value;
    var dff = on ? r * d : 4 * d;
    var params = on ? 3 * d * dff : 8 * d * d;
    var base = 8 * d * d;
    var CY = 128, svg = box("SwiGLU 门控前馈层的矩阵形状与参数量");
    svg.appendChild(k.text(8, 18, "SwiGLU：门控支路 × 线性支路", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(8, 38, on ? "FFN(x) = (Swish(xW₁) ⊙ xW₃) W₂" : "GELU MLP：d_ff = 4d，两个矩阵", { fill: "var(--ink-mute)" }));
    svg.appendChild(rect(14, CY - 15, 40, 30, "var(--bg-surface)", "var(--rule)"));
    svg.appendChild(k.text(34, CY + 5, "x", { fill: "var(--ink)", "text-anchor": "middle" }));
    svg.appendChild(line(54, CY, 80, CY, "var(--ink)"));
    if (on) {
      var h = 14 + 58 * (r / 4);
      svg.appendChild(rect(82, CY - 8 - h, 102, h, "rgba(53,83,255,.16)", "var(--blueprint)"));
      svg.appendChild(rect(82, CY + 8, 102, h, "rgba(138,90,43,.14)", "var(--lab-brown-1, #8a5a2b)"));
      svg.appendChild(k.text(133, CY - 8 - h / 2 + 5, "W₁·Swish", { fill: "var(--ink)", "text-anchor": "middle" }));
      svg.appendChild(k.text(133, CY + 8 + h / 2 + 5, "W₃", { fill: "var(--ink)", "text-anchor": "middle" }));
      svg.appendChild(line(184, CY - 8 - h / 2, 198, CY - 10, "var(--ink)"));
      svg.appendChild(line(184, CY + 8 + h / 2, 198, CY + 10, "var(--ink)"));
    } else {
      svg.appendChild(rect(82, CY - 40, 102, 80, "rgba(138,90,43,.14)", "var(--lab-brown-1, #8a5a2b)"));
      svg.appendChild(k.text(133, CY + 5, "W₁ → 4d", { fill: "var(--ink)", "text-anchor": "middle" }));
      svg.appendChild(line(184, CY, 198, CY, "var(--ink)"));
    }
    svg.appendChild(k.S("circle", { cx: 214, cy: CY, r: 15, fill: "none", stroke: "var(--rule)" }));
    svg.appendChild(k.text(214, CY + 7, "⊙", { fill: "var(--ink)", "text-anchor": "middle", "font-size": 20 }));
    svg.appendChild(line(229, CY, 240, CY, "var(--ink)"));
    svg.appendChild(rect(240, CY - 17, 62, 34, "rgba(53,83,255,.10)", "var(--rule)"));
    svg.appendChild(k.text(248, CY + 5, "W₂", { fill: "var(--ink)" }));
    svg.appendChild(line(302, CY, 330, CY, "var(--ink)"));
    svg.appendChild(k.text(336, CY + 5, "y", { fill: "var(--ink)" }));
    svg.appendChild(k.text(14, 218, "每层参数量", { fill: "var(--ink-mute)" }));
    [[86, 228, params, "SwiGLU", "var(--blueprint)"], [86, 258, base, "4d MLP", "rgba(138,90,43,.6)"]].forEach(function (b) {
      var w = 200 * b[2] / (1.6 * base);
      svg.appendChild(k.text(14, b[1] + 10, b[3], { fill: "var(--ink-mute)" }));
      svg.appendChild(rect(b[0], b[1], w, 13, b[4], "none"));
      svg.appendChild(k.text(388, b[1] + 11, k.fmt(b[2] / 1e6, 0) + " M", { fill: "var(--ink)", "text-anchor": "end" }));
    });
    k.show(svg);
    k.clearStats();
    k.addStat("d_ff", k.fmt(dff, 0));
    k.addStat("每层参数", k.fmt(params / 1e6, 0) + " M");
    k.addStat("相对 4d MLP", k.fmt(params / base, 2) + "×");
    k.note.textContent = on
      ? "SwiGLU 用三个矩阵：3·d·d_ff。取 d_ff = 8/3·d 时与 4d GELU 的 8d² 持平；取 4d 会多 50% 参数。"
      : "普通 MLP 只有两个矩阵：d→4d→d，共 8d²。门控支路要多一个投影，所以必须同步收窄 d_ff。";
  }
  ratio.on(draw); width.on(draw); gate.on(draw); draw();
};
