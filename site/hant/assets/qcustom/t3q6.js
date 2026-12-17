window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var s = k.slider("記憶層級", 1, 3, 2, 1, function (v) { return ["工作記憶", "情節記憶", "語義記憶"][v - 1]; });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動層級，看檢索範圍從當前上下文擴到事件與知識庫；層級越高，覆蓋越廣，一致性成本也越高。";
  function draw() {
    var depth = s.value;
    var names = ["工作記憶", "情節記憶", "語義記憶"];
    var scope = [1, 2, 3], cost = [1, 3, 9];
    var W = 600, H = 300, x0 = 130, x1 = 540, top = 70, rowH = 46;
    var svg = k.svgBox("檢索範圍隨記憶層級擴大，成本更快上升");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, "當前：" + names[depth - 1] + "（覆蓋 " + scope[depth - 1] + " 層）", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "每層覆蓋範圍（相對；條形長度不是延遲測量）", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 1, 2, 3].forEach(function (t) {
      var x = x0 + t / 3 * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: top - 8, x2: x, y2: top + rowH * 2 + 20, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: top + rowH * 2 + 20, x2: x, y2: top + rowH * 2 + 25, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, top + rowH * 2 + 39, t + "", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: top + rowH * 2 + 20, x2: x1, y2: top + rowH * 2 + 20, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, top + rowH * 2 + 56, "覆蓋層級數", { "font-size": 10, fill: "var(--ink-mute)" }));

    for (var i = 0; i < 3; i++) {
      var y = top + i * rowH, on = i < depth;
      svg.appendChild(k.text(8, y + 18, names[i], { "font-size": 12, fill: on ? "var(--ink)" : "var(--ink-mute)" }));
      var w = (x1 - x0) * scope[i] / 3;
      svg.appendChild(k.S("rect", { x: x0, y: y + 3, width: w, height: 22, fill: on ? "var(--blueprint)" : "var(--ink-mute)", opacity: on ? 0.92 : 0.2 }));
      svg.appendChild(k.text(i === 2 ? x1 - 6 : x0 + w + 6, y + 18, "覆蓋 " + scope[i] + " 層", { "text-anchor": i === 2 ? "end" : "start", "font-size": 10, fill: on ? "var(--ink)" : "var(--ink-mute)" }));
    }

    var ax = x0 + (x1 - x0) * scope[depth - 1] / 3;
    svg.appendChild(k.S("line", { x1: ax, y1: top - 8, x2: ax, y2: top - 30, stroke: "var(--blueprint)", "stroke-width": 1.3 }));
    svg.appendChild(k.text(ax, top - 35, "成本 ≈ " + cost[depth - 1] + "×", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("層級", depth + " / 3");
    k.addStat("覆蓋", ["當前上下文", "當前 + 近期事件", "當前 + 事件 + 知識庫"][depth - 1]);
    k.addStat("相對成本", cost[depth - 1] + "×");
    k.note.textContent = "層級越高，覆蓋越廣，檢索與一致性成本也越高；這是範圍示意，不是延遲實測。";
  }
  s.on(draw); draw();
};
