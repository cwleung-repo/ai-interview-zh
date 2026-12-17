window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var PAIRS = [
    { id: "P1", x: .18, y: .12, ok: true },
    { id: "P2", x: .24, y: .20, ok: true },
    { id: "P3", x: .34, y: .16, ok: true },
    { id: "P4", x: .42, y: .10, ok: true }
  ], sel = 2;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一個偏好對：看它的 chosen/rejected log-ratio 是否越過 margin；越過越多，DPO 的更新越強。";
  function draw() {
    var W = 720, H = 430, x0 = 92, x1 = 590, y0 = 54, y1 = 320;
    var svg = k.svgBox("DPO：chosen 的 log-ratio 要越過 rejected 的 margin");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "DPO：偏好對的 log-ratio 平面", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "右上區域 = chosen 比 rejected 更受偏好；斜線 = margin", { "font-size": 11, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(x1 - 4, y1 + 22, "chosen log π/πref →", { "text-anchor": "end", "font-size": 11, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(x0 + 8, y0 + 8, "rejected log π/πref ↑", { "text-anchor": "start", "font-size": 11, fill: "var(--ink-mute)" }));
    var sx = function (v) { return x0 + v * (x1 - x0); }, sy = function (v) { return y1 - v * (y1 - y0); };
    [0.1, 0.2, 0.3, 0.4].forEach(function (t) {
      svg.appendChild(k.S("line", { x1: sx(t), y1: y0, x2: sx(t), y2: y1, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x0, y1: sy(t), x2: x1, y2: sy(t), stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(sx(t), y1 + 16, t.toFixed(1), { "text-anchor": "middle", "font-size": 9, fill: "var(--ink-mute)" }));
    });
    var mx = sx(.28), my = sy(.28);
    svg.appendChild(k.S("line", { x1: mx - 60, y1: my + 60, x2: mx + 60, y2: my - 60, stroke: "var(--blueprint)", "stroke-width": 1.2, "stroke-dasharray": "4 3" }));
    svg.appendChild(k.text(mx + 52, my - 58, "margin", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));
    PAIRS.forEach(function (p, i) {
      var cx = sx(p.x), cy = sy(p.y);
      var c = k.S("circle", { cx: cx, cy: cy, r: i === sel ? 9 : 6, fill: i === sel ? "var(--blueprint)" : "var(--lab-brown-1)", opacity: i === sel ? 0.95 : .55, cursor: "pointer" });
      c.setAttribute("data-pair", i); svg.appendChild(c);
      svg.appendChild(k.text(cx + 12, cy - 6, p.id, { "font-size": 10, "font-weight": i === sel ? 700 : 400, fill: i === sel ? "var(--blueprint)" : "var(--ink-mute)" }));
    });
    var p = PAIRS[sel];
    svg.appendChild(k.S("line", { x1: sx(p.x), y1: sy(p.y), x2: sx(p.x), y2: sy(p.x), stroke: "var(--blueprint)", "stroke-width": 1, "stroke-dasharray": "2 3" }));
    svg.appendChild(k.text(sx(p.x) + 12, sy(p.x) + 5, "margin " + (p.x - p.y > 0 ? "越過" : "不足"), { "font-size": 10, "font-weight": 700, fill: p.x - p.y > 0 ? "var(--blueprint)" : "var(--wrong,#b0344d)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-pair");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中對", p.id);
    k.addStat("chosen−rejected", (p.x - p.y).toFixed(2));
    k.addStat("margin", "0.10");
    k.note.textContent = "點偏好對；chosen 的 log-ratio 要高出 rejected 至少 margin，DPO 才會把這對推開。圖是示意平面，不是模型輸出。";
  }
  draw();
};
