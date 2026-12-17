window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var TOK = ["貓", "坐", "墊", "上"], n = 4, selected = n - 1;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一行：看這個 query 只能看見哪些 key；灰色上三角是未來位置。";
  function draw() {
    var W = 600, H = 360, x0 = 118, y0 = 64, c = 64;
    var svg = k.svgBox(TOK[selected] + " 只能看前文");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "因果注意力：" + TOK[selected] + " 只能看前文", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "列 = key（被看的 token）；行 = query；灰色 = 未來位置被遮罩", { "font-size": 11, fill: "var(--ink-mute)" }));
    TOK.forEach(function (t, i) {
      svg.appendChild(k.text(x0 + i * c + c / 2, y0 - 10, t, { "text-anchor": "middle", "font-size": 12, fill: "var(--ink)" }));
      svg.appendChild(k.text(x0 - 12, y0 + i * c + c / 2 + 4, t, { "text-anchor": "end", "font-size": 12, fill: "var(--ink)" }));
    });
    for (var r = 0; r < n; r++) {
      for (var q = 0; q < n; q++) {
        var masked = q > r;
        var op = masked ? 1 : 0.12 + 0.25 * (q + 1) / n;
        var rect = k.S("rect", { x: x0 + q * c, y: y0 + r * c, width: c - 3, height: c - 3, fill: masked ? "var(--bg-surface)" : "var(--blueprint)", opacity: masked ? 1 : op, stroke: "var(--rule-soft)", "stroke-width": 1, cursor: "pointer" });
        rect.setAttribute("data-row", r);
        svg.appendChild(rect);
      }
    }
    svg.appendChild(k.S("rect", { x: x0, y: y0 + selected * c, width: n * c - 3, height: c - 3, fill: "none", stroke: "var(--blueprint)", "stroke-width": 1.6 }));
    var cx = x0 + n * c + 8, cy = y0 + selected * c + c / 2;
    svg.appendChild(k.S("line", { x1: cx - 2, y1: cy, x2: cx + 30, y2: cy, stroke: "var(--blueprint)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(cx + 34, cy + 4, "只能看前文", { "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));
    svg.addEventListener("click", function (e) {
      var row = e.target.getAttribute && e.target.getAttribute("data-row");
      if (row == null) return;
      selected = Number(row);
      draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中 row", TOK[selected]);
    k.addStat("可見 key", selected + 1 + " / 4");
    k.addStat("遮罩未來", n - selected - 1 + " / 4");
    k.note.textContent = "點一行；藍色越深表示這個 query 分給該 key 的權重越大。遮罩不是把權重調小，而是把未來位置的 logit 設成 −∞。";
  }
  draw();
};
