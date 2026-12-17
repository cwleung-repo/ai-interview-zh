window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var TOK = ["貓", "坐", "在", "墊", "子", "上"], n = 6, selected = 4;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點矩陣任一行：上方是 6×6 因果矩陣，下方是該 query 的 Q/K/V、score、softmax 與加權 V。";
  function cells(svg, x, y, name, vals, color) {
    svg.appendChild(k.text(x, y - 6, name, { "font-size": 10, "font-weight": 700, fill: "var(--ink)" }));
    vals.forEach(function (v, i) {
      svg.appendChild(k.S("rect", { x: x + i * 15, y: y, width: 13, height: 13, fill: color, opacity: 0.2 + 0.7 * v, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
  }
  function draw() {
    var W = 760, H = 690, mx = 214, my = 64, mc = 54;
    var x0 = 214, col = 76, yK = 454, yS = 512, yW = 572, yV = 632;
    var svg = k.svgBox("query「" + TOK[selected] + "」：6×6 因果矩陣 + Q/K/V 加權");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "query「" + TOK[selected] + "」的注意力：6×6 矩陣與 Q/K/V", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "上：行 query × 列 key；下：Q 與可見 K 點積、softmax，再乘 V。", { "font-size": 11, fill: "var(--ink-mute)" }));

    TOK.forEach(function (t, i) {
      svg.appendChild(k.text(mx + i * mc + mc / 2, my - 10, t, { "text-anchor": "middle", "font-size": 13, fill: "var(--ink)" }));
      svg.appendChild(k.text(mx - 14, my + i * mc + mc / 2 + 5, t, { "text-anchor": "end", "font-size": 13, fill: i === selected ? "var(--blueprint)" : "var(--ink)" }));
    });
    var maskedCount = 0;
    for (var r = 0; r < n; r++) for (var q = 0; q < n; q++) {
      var masked = q > r; if (masked) maskedCount++;
      var op = masked ? 0 : 0.12 + 0.25 * (q + 1) / n;
      var cell = k.S("rect", { x: mx + q * mc, y: my + r * mc, width: mc - 2, height: mc - 2, fill: masked ? "var(--bg-surface)" : "var(--blueprint)", opacity: masked ? 1 : op, stroke: "var(--rule-soft)", "stroke-width": 1, cursor: "pointer" });
      cell.setAttribute("data-row", r); svg.appendChild(cell);
    }
    svg.appendChild(k.S("rect", { x: mx, y: my + selected * mc, width: n * mc - 2, height: mc - 2, fill: "none", stroke: "var(--blueprint)", "stroke-width": 1.6 }));
    svg.appendChild(k.S("line", { x1: mx + n * mc + 8, y1: my + selected * mc + mc / 2, x2: mx + n * mc + 38, y2: my + selected * mc + mc / 2, stroke: "var(--blueprint)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(mx + n * mc + 42, my + selected * mc + mc / 2 + 4, "query 行", { "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));

    TOK.forEach(function (t, j) {
      var x = x0 + j * col;
      svg.appendChild(k.text(x + 22, 440, t, { "text-anchor": "middle", "font-size": 11, "font-weight": j === selected ? 700 : 400, fill: j === selected ? "var(--blueprint)" : "var(--ink)" }));
      var hit = k.S("rect", { x: x - 8, y: 422, width: 60, height: 24, fill: "transparent", cursor: "pointer" });
      hit.setAttribute("data-token", j); svg.appendChild(hit);
    });
    cells(svg, 40, yK, "Q", [0.9, 0.5, 0.2, 0.7], "var(--blueprint)");
    var maskedKeys = 0;
    TOK.forEach(function (t, j) {
      var x = x0 + j * col, visible = j <= selected;
      if (!visible) maskedKeys++;
      cells(svg, x, yK, "K", [0.2 + j * .12, .8 - j * .08, .6, .3 + j * .1], "var(--ink-mute)");
      svg.appendChild(k.S("line", { x1: 116, y1: yK + 6, x2: x - 3, y2: yK + 6, stroke: visible ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1, "stroke-dasharray": visible ? "none" : "3 3" }));
      var sh = visible ? 20 + 5 * (n - j) : 1;
      svg.appendChild(k.S("rect", { x: x + 1, y: yS + 34 - sh, width: 46, height: sh, fill: visible ? "var(--blueprint)" : "var(--bg-surface)", opacity: visible ? .55 : 1, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      var wh = visible ? 18 + 6 * (n - j) : 1;
      svg.appendChild(k.S("rect", { x: x + 1, y: yW + 34 - wh, width: 46, height: wh, fill: visible ? "var(--blueprint)" : "var(--bg-surface)", opacity: visible ? .9 : 1, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      cells(svg, x, yV, "V", [0.3 + j * .1, .7, .2 + j * .1, .8], "var(--lab-brown-1)");
    });
    svg.appendChild(k.text(40, yS + 52, "score = Q·K", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(40, yW + 52, "softmax", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(40, yV + 16, "V", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(40, 664, "Σ softmax(QKᵀ/√d_k) · V", { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 684, "點上方矩陣行或 token 換 query；只亮它可見的 K/V。", { "font-size": 9, fill: "var(--ink-mute)" }));

    svg.addEventListener("click", function (e) {
      var row = e.target.getAttribute && e.target.getAttribute("data-row");
      var tok = e.target.getAttribute && e.target.getAttribute("data-token");
      if (row != null) selected = Number(row); else if (tok != null) selected = Number(tok); else return;
      draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("query", TOK[selected]);
    k.addStat("可見 K/V", selected + 1 + " / 6");
    k.addStat("遮罩", maskedKeys + " / 6");
    k.note.textContent = "點矩陣行或 token；Q 與可見 K 點積，softmax 後乘 V。灰色上三角是未來位置，被設成 −∞。";
  }
  draw();
};
