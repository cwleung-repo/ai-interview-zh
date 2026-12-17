window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var s = k.slider("记忆层级", 1, 3, 2, 1, function (v) { return ["工作记忆", "情节记忆", "语义记忆"][v - 1]; });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖动层级，看检索范围从当前上下文扩到事件与知识库；层级越高，覆盖越广，一致性成本也越高。";
  function draw() {
    var depth = s.value;
    var names = ["工作记忆", "情节记忆", "语义记忆"];
    var scope = [1, 2, 3], cost = [1, 3, 9];
    var W = 600, H = 300, x0 = 130, x1 = 540, top = 70, rowH = 46;
    var svg = k.svgBox("检索范围随记忆层级扩大，成本更快上升");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, "当前：" + names[depth - 1] + "（覆盖 " + scope[depth - 1] + " 层）", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "每层覆盖范围（相对；条形长度不是延迟测量）", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 1, 2, 3].forEach(function (t) {
      var x = x0 + t / 3 * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: top - 8, x2: x, y2: top + rowH * 2 + 20, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: top + rowH * 2 + 20, x2: x, y2: top + rowH * 2 + 25, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, top + rowH * 2 + 39, t + "", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: top + rowH * 2 + 20, x2: x1, y2: top + rowH * 2 + 20, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, top + rowH * 2 + 56, "覆盖层级数", { "font-size": 10, fill: "var(--ink-mute)" }));

    for (var i = 0; i < 3; i++) {
      var y = top + i * rowH, on = i < depth;
      svg.appendChild(k.text(8, y + 18, names[i], { "font-size": 12, fill: on ? "var(--ink)" : "var(--ink-mute)" }));
      var w = (x1 - x0) * scope[i] / 3;
      svg.appendChild(k.S("rect", { x: x0, y: y + 3, width: w, height: 22, fill: on ? "var(--blueprint)" : "var(--ink-mute)", opacity: on ? 0.92 : 0.2 }));
      svg.appendChild(k.text(i === 2 ? x1 - 6 : x0 + w + 6, y + 18, "覆盖 " + scope[i] + " 层", { "text-anchor": i === 2 ? "end" : "start", "font-size": 10, fill: on ? "var(--ink)" : "var(--ink-mute)" }));
    }

    var ax = x0 + (x1 - x0) * scope[depth - 1] / 3;
    svg.appendChild(k.S("line", { x1: ax, y1: top - 8, x2: ax, y2: top - 30, stroke: "var(--blueprint)", "stroke-width": 1.3 }));
    svg.appendChild(k.text(ax, top - 35, "成本 ≈ " + cost[depth - 1] + "×", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("层级", depth + " / 3");
    k.addStat("覆盖", ["当前上下文", "当前 + 近期事件", "当前 + 事件 + 知识库"][depth - 1]);
    k.addStat("相对成本", cost[depth - 1] + "×");
    k.note.textContent = "层级越高，覆盖越广，检索与一致性成本也越高；这是范围示意，不是延迟实测。";
  }
  s.on(draw); draw();
};
