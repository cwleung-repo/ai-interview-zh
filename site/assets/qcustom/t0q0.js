window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var TOK = ["貓", "坐", "墊", "上"], n = 4, selected = 1;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點矩陣任一行或上方 token：左邊看因果矩陣，右邊看 Q/K/V、點積、softmax 與加權 V。";
  function cells(svg, x, y, name, vals, color) {
    svg.appendChild(k.text(x, y - 5, name, { "font-size": 9, "font-weight": 700, fill: "var(--ink)" }));
    vals.forEach(function (v, i) {
      svg.appendChild(k.S("rect", { x: x + i * 12, y: y, width: 10, height: 10, fill: color, opacity: 0.2 + 0.7 * v, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
  }
  function draw() {
    var W = 640, H = 420, mx = 74, my = 64, mc = 34;
    var x0 = 332, col = 74, yTok = 64, yK = 92, yS = 142, yW = 194, yV = 246;
    var svg = k.svgBox("query " + TOK[selected] + "：因果矩陣 + Q/K/V 計算");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "query「" + TOK[selected] + "」：矩陣遮罩 + Q/K/V 加權", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "左：行 query × 列 key；右：Q 與 K 點積、softmax、加權 V。", { "font-size": 10, fill: "var(--ink-mute)" }));

    TOK.forEach(function (t, i) {
      svg.appendChild(k.text(mx + i * mc + mc / 2, my - 9, t, { "text-anchor": "middle", "font-size": 10, fill: "var(--ink)" }));
      svg.appendChild(k.text(mx - 10, my + i * mc + mc / 2 + 3, t, { "text-anchor": "end", "font-size": 10, fill: i === selected ? "var(--blueprint)" : "var(--ink)" }));
    });
    for (var r = 0; r < n; r++) for (var q = 0; q < n; q++) {
      var masked = q > r;
      var op = masked ? 0 : 0.12 + 0.25 * (q + 1) / n;
      var cell = k.S("rect", { x: mx + q * mc, y: my + r * mc, width: mc - 2, height: mc - 2, fill: masked ? "var(--bg-surface)" : "var(--blueprint)", opacity: masked ? 1 : op, stroke: "var(--rule-soft)", "stroke-width": 1, cursor: "pointer" });
      cell.setAttribute("data-row", r); svg.appendChild(cell);
    }
    svg.appendChild(k.S("rect", { x: mx, y: my + selected * mc, width: n * mc - 2, height: mc - 2, fill: "none", stroke: "var(--blueprint)", "stroke-width": 1.5 }));

    TOK.forEach(function (t, j) {
      var x = x0 + j * col;
      svg.appendChild(k.text(x + 22, yTok, t, { "text-anchor": "middle", "font-size": 11, "font-weight": j === selected ? 700 : 400, fill: j === selected ? "var(--blueprint)" : "var(--ink)", cursor: "pointer" }));
      var hit = k.S("rect", { x: x - 8, y: yTok - 18, width: 60, height: 24, fill: "transparent", cursor: "pointer" });
      hit.setAttribute("data-token", j); svg.appendChild(hit);
    });
    cells(svg, 262, yK, "Q", [0.9, 0.5, 0.2, 0.7], "var(--blueprint)");
    var maskedKeys = 0;
    TOK.forEach(function (t, j) {
      var x = x0 + j * col, visible = j <= selected;
      if (!visible) maskedKeys++;
      cells(svg, x, yK, "K", [0.2 + j * 0.18, 0.8 - j * 0.1, 0.6, 0.3 + j * 0.12], "var(--ink-mute)");
      svg.appendChild(k.S("line", { x1: 312, y1: yK + 6, x2: x - 3, y2: yK + 6, stroke: visible ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1, "stroke-dasharray": visible ? "none" : "3 3" }));
      var sh = visible ? 22 + 8 * (n - j) : 1;
      svg.appendChild(k.S("rect", { x: x + 2, y: yS + 30 - sh, width: 42, height: sh, fill: visible ? "var(--blueprint)" : "var(--bg-surface)", opacity: visible ? 0.55 : 1, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      var wh = visible ? 20 + 9 * (n - j) : 1;
      svg.appendChild(k.S("rect", { x: x + 2, y: yW + 30 - wh, width: 42, height: wh, fill: visible ? "var(--blueprint)" : "var(--bg-surface)", opacity: visible ? 0.9 : 1, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      cells(svg, x, yV, "V", [0.3 + j * 0.15, 0.7, 0.2 + j * 0.1, 0.8], "var(--lab-brown-1)");
    });
    svg.appendChild(k.text(262, yS + 42, "score", { "font-size": 9, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(262, yW + 42, "softmax", { "font-size": 9, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(262, yV + 16, "V", { "font-size": 9, fill: "var(--ink-mute)" }));

    var cx = x0 + (n - 1) * col + 48, cy = yS + 8;
    svg.appendChild(k.S("line", { x1: cx - 44, y1: cy, x2: cx, y2: cy, stroke: "var(--wrong,#b0344d)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(cx - 48, cy + 4, "遮罩 " + maskedKeys, { "text-anchor": "end", "font-size": 9, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));
    svg.appendChild(k.S("rect", { x: 262, y: 312, width: 34, height: 16, fill: "var(--blueprint)", opacity: 0.9 }));
    svg.appendChild(k.text(304, 325, "Σ softmax(QKᵀ/√d_k) · V", { "font-size": 11, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 382, "點左邊任一行或上方 token；只亮該 query 可見的 K/V。", { "font-size": 9, fill: "var(--ink-mute)" }));

    svg.addEventListener("click", function (e) {
      var t = e.target.getAttribute && e.target.getAttribute("data-token");
      var row = e.target.getAttribute && e.target.getAttribute("data-row");
      if (t != null) selected = Number(t);
      else if (row != null) selected = Number(row);
      else return;
      draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("query", TOK[selected]);
    k.addStat("可見 K/V", selected + 1 + " / 4");
    k.addStat("遮罩", maskedKeys + " / 4");
    k.note.textContent = "點矩陣任一行或上方 token；Q 與可見 K 點積、softmax，再乘 V。遮罩把未來位置設成 −∞。";
  }
  draw();
};
