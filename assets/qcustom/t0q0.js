window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var TOK = ["貓", "坐", "墊", "上"], n = 4, selected = 1;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點上方任一個 token 當 query；看 Q 如何與每個 K 點積、softmax，再用權重乘 V。";
  function cells(svg, x, y, name, vals, color) {
    svg.appendChild(k.text(x, y - 6, name, { "font-size": 10, "font-weight": 700, fill: "var(--ink)" }));
    vals.forEach(function (v, i) {
      svg.appendChild(k.S("rect", { x: x + i * 15, y: y, width: 13, height: 13, fill: color, opacity: 0.2 + 0.6 * v, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
  }
  function draw() {
    var W = 640, H = 500, x0 = 160, col = 112, yTok = 64, yK = 104, yS = 170, yW = 238, yV = 300;
    var svg = k.svgBox("query " + TOK[selected] + "：Q 與每個 K 點積 → softmax → 加權 V");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "query「" + TOK[selected] + "」的注意力計算", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "Q 與每個 K 做點積；未來位置被遮罩；softmax 權重乘上每個 V。", { "font-size": 11, fill: "var(--ink-mute)" }));

    TOK.forEach(function (t, j) {
      var x = x0 + j * col;
      svg.appendChild(k.text(x + 32, yTok, t, { "text-anchor": "middle", "font-size": 12, "font-weight": j === selected ? 700 : 400, fill: j === selected ? "var(--blueprint)" : "var(--ink)", cursor: "pointer" }));
      var hit = k.S("rect", { x: x - 12, y: yTok - 20, width: 88, height: 28, fill: "transparent", cursor: "pointer" });
      hit.setAttribute("data-token", j); svg.appendChild(hit);
    });

    cells(svg, 24, yK, "Q", [0.9, 0.5, 0.2, 0.7], "var(--blueprint)");
    var masked = [];
    TOK.forEach(function (t, j) {
      var x = x0 + j * col;
      var visible = j <= selected;
      masked.push(!visible);
      cells(svg, x, yK, "K", [0.2 + j * 0.18, 0.8 - j * 0.1, 0.6, 0.3 + j * 0.12], "var(--ink-mute)");
      svg.appendChild(k.S("line", { x1: 116, y1: yK + 7, x2: x - 4, y2: yK + 7, stroke: visible ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1, "stroke-dasharray": visible ? "none" : "3 3" }));
      var scoreH = visible ? 32 + 10 * j : 0;
      svg.appendChild(k.S("rect", { x: x + 8, y: yS + 34 - scoreH, width: 48, height: Math.max(1, scoreH), fill: visible ? "var(--blueprint)" : "var(--bg-surface)", opacity: visible ? 0.55 : 1, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      var wh = visible ? 22 + 12 * (n - j) : 0;
      svg.appendChild(k.S("rect", { x: x + 8, y: yW + 30 - wh, width: 48, height: Math.max(1, wh), fill: visible ? "var(--blueprint)" : "var(--bg-surface)", opacity: visible ? 0.9 : 1, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      cells(svg, x, yV, "V", [0.3 + j * 0.15, 0.7, 0.2 + j * 0.1, 0.8], "var(--lab-brown-1, #8a5a2b)");
    });

    svg.appendChild(k.text(24, yS + 50, "score", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(24, yW + 44, "softmax", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(24, yV + 25, "V", { "font-size": 10, fill: "var(--ink-mute)" }));

    var mx = x0 + (n - 1) * col + 64;
    svg.appendChild(k.S("line", { x1: mx, y1: yS + 10, x2: mx + 18, y2: yS + 10, stroke: "var(--wrong,#b0344d)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(mx + 22, yS + 14, "遮罩", { "font-size": 10, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));

    var outX = 24, outY = 372;
    svg.appendChild(k.S("rect", { x: outX, y: outY, width: 44, height: 18, fill: "var(--blueprint)", opacity: 0.9 }));
    svg.appendChild(k.text(outX + 54, outY + 14, "Σ softmax(QKᵀ/√d_k) · V", { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.S("line", { x1: outX + 22, y1: outY - 4, x2: outX + 22, y2: outY - 18, stroke: "var(--blueprint)", "stroke-width": 1 }));
    svg.appendChild(k.text(12, 424, "點上方 token 換 query；只亮它可見的 K/V。", { "font-size": 10, fill: "var(--ink-mute)" }));

    svg.addEventListener("click", function (e) {
      var t = e.target.getAttribute && e.target.getAttribute("data-token");
      if (t == null) return; selected = Number(t); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("query", TOK[selected]);
    k.addStat("可見 K/V", selected + 1 + " / 4");
    k.addStat("遮罩", n - selected - 1 + " / 4");
    k.note.textContent = "點上方 token；Q 與每個可見 K 點積，softmax 後乘 V。遮罩把未來位置的 logit 設成 −∞。";
  }
  draw();
};
