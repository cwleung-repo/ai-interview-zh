window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var ss = k.slider("SFT 示範條數", 1000, 50000, 10000, 1000, function (v) { return v; });
  var ps = k.slider("偏好對比對數", 1000, 200000, 20000, 1000, function (v) { return v; });
  var mask = k.check("loss 只算 assistant token", true);
  var order = k.check("先 SFT 再偏好最佳化", true);
  function draw() {
    var nS = ss.value, nP = ps.value, m = mask.value, ordered = order.value;
    var uTok = 300, aTok = 390;
    var sup = m ? aTok : uTok + aTok;
    var svg = k.svgBox("三階段：資料、目標與監督 token");
    var stages = [
      { n: "預訓練", d: "海量無標註語料", o: "p(x_t | x_<t)", w: 1, c: "var(--blueprint)" },
      { n: "SFT", d: k.fmt(nS / 1000, 0) + "k 條示範", o: m ? "只在回答上算 CE" : "整段算 CE（會學複述提問）", w: 0.55, c: "var(--lab-brown-1, #8a5a2b)" },
      { n: "偏好最佳化", d: k.fmt(nP / 1000, 0) + "k 對 chosen/rejected", o: "相對偏好 + KL", w: 0.34, c: "var(--blueprint)" }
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
    svg.appendChild(k.text(12, y3, "一條示例樣本的 token 歸屬（示意長度 300 + 390）", { "font-size": 11, fill: "var(--ink)" }));
    var x = 12, full = k.W - 24, uw = full * uTok / (uTok + aTok), aw = full - uw;
    svg.appendChild(k.S("rect", { x: x, y: y3 + 8, width: uw, height: 22, fill: m ? "var(--bg-surface)" : "var(--wrong, #b0344d)", opacity: m ? 1 : 0.2, stroke: "var(--rule-soft)" }));
    svg.appendChild(k.text(x + 6, y3 + 23, "user 300" + (m ? "（mask）" : "（計入 loss）"), { "font-size": 10, fill: m ? "var(--ink-mute)" : "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x + uw, y: y3 + 8, width: aw, height: 22, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(x + uw + 6, y3 + 23, "assistant 390（監督）", { "font-size": 10, fill: "#fff" }));
    svg.appendChild(k.text(12, k.H - 12, ordered ? "順序：預訓練 → SFT → 偏好最佳化；反了就沒有格式與任務遵循。" : "順序錯誤：偏好最佳化接在預訓練後，格式與指令遵循都不穩。", { "font-size": 10, fill: ordered ? "var(--ink-soft)" : "var(--wrong, #b0344d)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("每條監督 token", String(sup));
    k.addStat("SFT 總監督", k.fmt(sup * nS / 1e6, 2) + " M");
    k.addStat("mask 掉", m ? "300 / 條" : "0 / 條");
    k.addStat("偏好/SFT", k.fmt(nP / nS, 2) + "×");
    k.addStat("順序", ordered ? "正確" : "錯誤");
    k.note.textContent = "SFT loss 只算 assistant 回覆；user 與 padding 要 mask，否則模型學會複述問題。偏好最佳化學的是相對偏好，不是新知識。";
  }
  ss.on(draw); ps.on(draw); mask.on(draw); order.on(draw); draw();
};
