window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var ss = k.slider("SFT 示范条数", 1000, 50000, 10000, 1000, function (v) { return v; });
  var ps = k.slider("偏好对比对数", 1000, 200000, 20000, 1000, function (v) { return v; });
  var mask = k.check("loss 只算 assistant token", true);
  var order = k.check("先 SFT 再偏好优化", true);
  function draw() {
    var nS = ss.value, nP = ps.value, m = mask.value, ordered = order.value;
    var uTok = 300, aTok = 390;
    var sup = m ? aTok : uTok + aTok;
    var svg = k.svgBox("三阶段：数据、目标与监督 token");
    var stages = [
      { n: "预训练", d: "海量无标注语料", o: "p(x_t | x_<t)", w: 1, c: "var(--blueprint)" },
      { n: "SFT", d: k.fmt(nS / 1000, 0) + "k 条示范", o: m ? "只在回答上算 CE" : "整段算 CE（会学复述提问）", w: 0.55, c: "var(--lab-brown-1, #8a5a2b)" },
      { n: "偏好优化", d: k.fmt(nP / 1000, 0) + "k 对 chosen/rejected", o: "相对偏好 + KL", w: 0.34, c: "var(--blueprint)" }
    ];
    if (!ordered) { var tmp = stages[1]; stages[1] = stages[2]; stages[2] = tmp; }
    stages.forEach(function (s, i) {
      var y = 32 + i * 56;
      svg.appendChild(k.S("rect", { x: 12, y: y, width: k.W - 24, height: 44, fill: "var(--bg-surface)", stroke: ordered ? "var(--rule-strong)" : "var(--wrong, #b0344d)" }));
      svg.appendChild(k.S("rect", { x: 12, y: y, width: (k.W - 24) * s.w, height: 44, fill: s.c, opacity: 0.14 }));
      svg.appendChild(k.text(20, y + 18, s.n, { "font-size": 13, fill: "var(--ink)" }));
      svg.appendChild(k.text(20, y + 35, s.d, { "font-size": 10 }));
      svg.appendChild(k.text(k.W - 20, y + 28, s.o, { "text-anchor": "end", "font-size": 10, fill: "var(--ink-soft)" }));
    });
    var y3 = 206;
    svg.appendChild(k.text(12, y3, "一条示例样本的 token 归属（示意长度 300 + 390）", { "font-size": 11, fill: "var(--ink)" }));
    var x = 12, full = k.W - 24, uw = full * uTok / (uTok + aTok), aw = full - uw;
    svg.appendChild(k.S("rect", { x: x, y: y3 + 8, width: uw, height: 22, fill: m ? "var(--bg-surface)" : "var(--wrong, #b0344d)", opacity: m ? 1 : 0.2, stroke: "var(--rule-soft)" }));
    svg.appendChild(k.text(x + 6, y3 + 23, "user 300" + (m ? "（mask）" : "（计入 loss）"), { "font-size": 10, fill: m ? "var(--ink-mute)" : "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x + uw, y: y3 + 8, width: aw, height: 22, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(x + uw + 6, y3 + 23, "assistant 390（监督）", { "font-size": 10, fill: "#fff" }));
    svg.appendChild(k.text(12, k.H - 12, ordered ? "顺序：预训练 → SFT → 偏好优化；反了就没有格式与任务遵循。" : "顺序错误：偏好优化接在预训练后，格式与指令遵循都不稳。", { "font-size": 10, fill: ordered ? "var(--ink-soft)" : "var(--wrong, #b0344d)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("每条监督 token", String(sup));
    k.addStat("SFT 总监督", k.fmt(sup * nS / 1e6, 2) + " M");
    k.addStat("mask 掉", m ? "300 / 条" : "0 / 条");
    k.addStat("偏好/SFT", k.fmt(nP / nS, 2) + "×");
    k.addStat("顺序", ordered ? "正确" : "错误");
    k.note.textContent = "SFT loss 只算 assistant 回复；user 与 padding 要 mask，否则模型学会复述问题。偏好优化学的是相对偏好，不是新知识。";
  }
  ss.on(draw); ps.on(draw); mask.on(draw); order.on(draw); draw();
};
