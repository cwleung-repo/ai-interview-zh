window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var n = 3, couples = 60;
  var a = k.slider("agent 數", 1, 8, 3, 1, function (v) { return v; });
  var c = k.slider("耦合度 / 共享狀態", 0, 100, 60, 5, function (v) { return v + "%"; });

  function draw() {
    n = a.value; couples = c.value;
    var p = (100 - couples) / 100;
    var speed = 1 / (1 - p + p / n);
    var tokens = 4 * n;                              // 單 agent 約 4× 對話，各 agent 重讀上下文
    var sync = 1 - 4 / tokens;
    var svg = k.svgBox("星型編排：" + n + " 個 worker，耦合度 " + couples + "%");
    var ox = k.W / 2, oy = 26;
    svg.appendChild(k.S("rect", { x: ox - 62, y: oy, width: 124, height: 30, fill: "var(--blueprint-tint-strong, rgba(53,83,255,.18))", stroke: "var(--blueprint)" }));
    svg.appendChild(k.text(ox - 36, oy + 19, "Orchestrator", { "font-size": 10, fill: "var(--ink)" }));
    var wy = 105, wSpace = (k.W - 40) / n, ww = Math.min(64, wSpace - 10);
    for (var i = 0; i < n; i++) {
      var wx = 20 + wSpace * i + (wSpace - ww) / 2;
      var col = couples >= 60 ? "var(--wrong,#b0344d)" : "var(--blueprint)";
      svg.appendChild(k.S("line", { x1: ox, y1: oy + 30, x2: wx + ww / 2, y2: wy, stroke: col, "stroke-width": couples >= 60 ? 2 : 1 }));
      svg.appendChild(k.S("rect", { x: wx, y: wy, width: ww, height: 34, fill: "var(--bg-surface)", stroke: col }));
      svg.appendChild(k.text(wx + 6, wy + 21, "W" + (i + 1), { "font-size": 10 }));
    }
    if (couples >= 60) {
      svg.appendChild(k.S("line", { x1: 20, y1: wy + 46, x2: k.W - 20, y2: wy + 46, stroke: "var(--wrong,#b0344d)", "stroke-dasharray": "4 3" }));
      svg.appendChild(k.text(k.W / 2 - 62, wy + 62, "高耦合：反覆搬運共享狀態", { "font-size": 10, fill: "var(--wrong,#b0344d)" }));
    }
    svg.appendChild(k.text(18, 190, "token 成本 " + tokens + "× 對話", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: 18, y: 198, width: Math.min(k.W - 36, tokens / 32 * (k.W - 36)), height: 10, fill: "var(--lab-brown-1,#8a5a2b)" }));
    svg.appendChild(k.text(18, 232, "並行加速 " + speed.toFixed(2) + "×（p=" + p.toFixed(2) + "）", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: 18, y: 240, width: Math.min(k.W - 36, speed / 8 * (k.W - 36)), height: 10, fill: "var(--blueprint)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("token 成本", tokens + "× 對話");
    k.addStat("通訊邊數", (n - 1) + " 條");
    k.addStat("協調開銷", (sync * 100).toFixed(0) + "%");
    k.addStat("理論加速", speed.toFixed(2) + "×");
    k.note.textContent = "答案引用：多 agent token 約為聊天 15 倍、單 agent 約 4 倍；這裡按每個 agent 重讀共享上下文線性外推，加速用 Amdahl 式上限。耦合越高，通訊與錯誤傳播吃掉並行收益。";
  }
  a.on(draw); c.on(draw); draw();
};
