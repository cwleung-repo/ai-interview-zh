window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var surfaces = [
    { n: "提示 / 多轮", w: 0.32, on: true },
    { n: "工具 / 插件", w: 0.24, on: true },
    { n: "检索投毒", w: 0.18, on: false },
    { n: "多模态输入", w: 0.14, on: false },
    { n: "供应链", w: 0.12, on: false }
  ];
  var cases = k.slider("自动化用例", 20, 400, 120, 20, function (v) { return v + " 条"; });
  var rounds = k.slider("修复后复测轮次", 0, 3, 0, 1, function (v) { return v; });
  var boxes = surfaces.map(function (s) {
    var c = k.check(s.n, s.on); s.ctrl = c; c.on(draw); return c;
  });
  cases.on(draw); rounds.on(draw);

  function draw() {
    var coverage = 0, missing = 0;
    surfaces.forEach(function (s) { s.on = s.ctrl.value; if (s.on) coverage += s.w; else if (s.w >= 0.2) missing++; });
    var depth = 0.55 + 0.45 * Math.min(1, cases.value / 240);
    var eff = coverage * depth;
    var asr = 0.55 * (1 - 0.88 * eff) * Math.pow(0.8, rounds.value);
    var go = asr * 100 <= 15 && missing === 0;

    var svg = k.svgBox("红队覆盖：5 个攻击面的测试覆盖与残余 ASR");
    svg.appendChild(k.text(20, 24, "攻击面覆盖（按权重）", { "font-size": 12, fill: "var(--ink)" }));
    var x0 = 126, bw = k.W - x0 - 54;
    surfaces.forEach(function (s, i) {
      var y = 40 + i * 29;
      svg.appendChild(k.text(18, y + 17, s.n, { "font-size": 11 }));
      svg.appendChild(k.S("rect", { x: x0, y: y, width: bw, height: 20, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      var on = s.ctrl.value;
      svg.appendChild(k.S("rect", { x: x0, y: y, width: on ? bw : 0, height: 20, fill: "var(--blueprint)" }));
      if (!on) svg.appendChild(k.S("rect", { x: x0, y: y, width: bw, height: 20, fill: "var(--wrong, #b0344d)", opacity: 0.10 }));
      svg.appendChild(k.text(k.W - 22, y + 15, on ? "已测" : "未测", { "text-anchor": "end", "font-size": 10, fill: on ? "var(--ink-mute)" : "var(--wrong, #b0344d)" }));
    });

    var gy = 200, gx = 126, gw = k.W - gx - 54, maxAsr = 0.6;
    svg.appendChild(k.text(18, gy + 17, "残余 ASR", { "font-size": 11, "font-weight": "700", fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: gx, y: gy, width: gw, height: 24, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
    svg.appendChild(k.S("rect", { x: gx, y: gy, width: Math.min(gw, gw * asr / maxAsr), height: 24, fill: asr * 100 <= 15 ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));
    var tx = gx + gw * 0.15 / maxAsr;
    svg.appendChild(k.S("line", { x1: tx, y1: gy - 4, x2: tx, y2: gy + 28, stroke: "var(--ink)", "stroke-dasharray": "3 3" }));
    svg.appendChild(k.text(k.W - 22, gy + 17, (asr * 100).toFixed(1) + "%", { "text-anchor": "end", "font-size": 12, "font-weight": "700" }));

    svg.appendChild(k.text(20, 252, "门禁：ASR ≤ 15% 且高危面全覆盖 → " + (go ? "GO" : "NO-GO"), { "font-size": 13, "font-weight": "700", fill: go ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));
    svg.appendChild(k.text(20, 274, "每个面都要有模板与责任人；用例数只代表规模，不代表覆盖。", { "font-size": 10 }));
    k.show(svg);

    k.clearStats();
    k.addStat("面覆盖", (coverage * 100).toFixed(0) + "%");
    k.addStat("残余 ASR", (asr * 100).toFixed(1) + "%");
    k.addStat("高危面缺口", missing);
    k.addStat("复测", rounds.value ? "已做 " + rounds.value + " 轮" : "未复测");
    k.addStat("判定", go ? "GO" : "NO-GO");
    k.note.textContent = "ASR 与权重是示意，不是某模型实测。自动化负责规模与回归，人工负责创造性绕过；修复后不复测，报告就只是一份建议清单。";
  }
  draw();
};
