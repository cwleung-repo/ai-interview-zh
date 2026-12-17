window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var MODES = ["全量", "LoRA", "Prefix", "Prompt"], sel = 1;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一種方法：看它把可訓練引數放在 Transformer 層的哪個位置；全量更新 W，LoRA 加低秩旁路，Prefix 加 K/V，Prompt 只加輸入。";
  function draw() {
    var W = 720, H = 430, lx = 96, ly = 70, lw = 460, lh = 250;
    var svg = k.svgBox("同一層 Transformer：四種微調方法把引數放在哪裡");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "四種微調：引數放在哪", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "點上方方法；層內的藍色 = 可訓練，灰色 = 凍結。", { "font-size": 11, fill: "var(--ink-mute)" }));
    MODES.forEach(function (m, i) {
      var x = 110 + i * 130;
      var b = k.S("rect", { x: x, y: 56, width: 104, height: 26, fill: i === sel ? "var(--blueprint)" : "var(--bg)", opacity: i === sel ? .9 : 1, stroke: i === sel ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1, cursor: "pointer" });
      b.setAttribute("data-mode", i); svg.appendChild(b);
      svg.appendChild(k.text(x + 52, 74, m, { "text-anchor": "middle", "font-size": 11, "font-weight": i === sel ? 700 : 400, fill: i === sel ? "#fff" : "var(--ink)" }));
    });
    svg.appendChild(k.S("rect", { x: lx, y: ly, width: lw, height: lh, fill: "none", stroke: "var(--rule-soft)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(lx, ly - 8, "Transformer block", { "font-size": 11, "fill": "var(--ink-mute)" }));
    [[lx + 20, ly + 24, "attention W", 0], [lx + 20, ly + 132, "MLP W", 1]].forEach(function (g) {
      for (var r = 0; r < 5; r++) for (var c = 0; c < 7; c++) {
        var on = sel === 0 || (sel === 1 && g[3] === 0) || (sel === 3 && g[3] === 0 && r < 1);
        svg.appendChild(k.S("rect", { x: g[0] + c * 18, y: g[1] + r * 12, width: 15, height: 9, fill: on ? "var(--blueprint)" : "var(--bg-surface)", opacity: on ? .8 : .7, stroke: "var(--rule-soft)", "stroke-width": 0.5 }));
      }
      svg.appendChild(k.text(g[0], g[1] + 78, g[2], { "font-size": 10, fill: "var(--ink)" }));
    });
    if (sel === 1) {
      svg.appendChild(k.S("rect", { x: 430, y: 110, width: 12, height: 58, fill: "var(--blueprint)", opacity: .75 }));
      svg.appendChild(k.S("rect", { x: 450, y: 110, width: 48, height: 58, fill: "var(--blueprint)", opacity: .35 }));
      svg.appendChild(k.text(430, 186, "A (r×d)", { "font-size": 9 }));
      svg.appendChild(k.text(450, 186, "B (d×r)", { "font-size": 9 }));
      svg.appendChild(k.text(430, 204, "W + BA", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));
    }
    if (sel === 2) {
      svg.appendChild(k.S("rect", { x: 150, y: 100, width: 46, height: 26, fill: "var(--blueprint)", opacity: .75 }));
      svg.appendChild(k.S("rect", { x: 150, y: 140, width: 46, height: 26, fill: "var(--blueprint)", opacity: .75 }));
      svg.appendChild(k.text(206, 116, "prefix K", { "font-size": 10, "font-weight": 700 }));
      svg.appendChild(k.text(206, 156, "prefix V", { "font-size": 10, "font-weight": 700 }));
    }
    if (sel === 3) {
      svg.appendChild(k.S("rect", { x: 54, y: 120, width: 40, height: 30, fill: "var(--blueprint)", opacity: .55 }));
      svg.appendChild(k.text(54, 170, "soft prompt", { "font-size": 9, "font-weight": 700, fill: "var(--blueprint)" }));
    }
    svg.appendChild(k.text(12, 382, sel === 0 ? "全量：所有 W 都訓，容量最大、成本最高。" : sel === 1 ? "LoRA：凍結 W，只訓 B·A 低秩旁路，可合併。" : sel === 2 ? "Prefix：每層 K/V 前拼可訓練向量，推論佔 KV 位。" : "Prompt：只加輸入軟提示，不改層內引數。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-mode");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中", MODES[sel]);
    k.addStat("可訓練位置", sel === 0 ? "全部 W" : sel === 1 ? "低秩旁路 B·A" : sel === 2 ? "每層 K/V" : "輸入 soft prompt");
    k.addStat("合併", sel === 1 ? "可合併，零額外延遲" : "不可完全合併");
    k.note.textContent = "點上方方法；LoRA 把增量放在旁路、可合併；prefix 佔 KV；prompt 只改輸入。";
  }
  draw();
};
