window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var wer = k.slider("整体 WER", 0, 25, 6, 0.5, function (v) { return v.toFixed(1) + "%"; });
  var entity = k.slider("实体/数字错误率", 0, 30, 12, 1, function (v) { return v + "%"; });
  var normalize = k.check("归一化（去标点/数字转写）", false);
  var byEntity = k.check("按实体类型分层统计", true);
  wer.on(draw); entity.on(draw); normalize.on(draw); byEntity.on(draw);

  function draw() {
    var trueWer = wer.value;
    var shownWer = normalize.value ? trueWer * 0.82 : trueWer;
    var ent = entity.value;
    var shownSuccess = Math.max(0, 100 - shownWer * 0.85 - (byEntity.value ? ent * 1.35 : 0));
    var realSuccess = Math.max(0, 100 - trueWer * 0.85 - ent * 1.35);
    var ok = realSuccess >= 85 && ent <= 10;

    var svg = k.svgBox("ASR/TTS 评估：报告 WER、实体错误率与下游任务成功率");
    var x0 = 128, bw = k.W - x0 - 56;
    function row(y, label, val, max, color, text, hatched) {
      svg.appendChild(k.text(16, y + 19, label, { "font-size": 11 }));
      svg.appendChild(k.S("rect", { x: x0, y: y, width: bw, height: 26, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      if (!hatched) svg.appendChild(k.S("rect", { x: x0, y: y, width: Math.max(2, bw * Math.min(1, val / max)), height: 26, fill: color }));
      else svg.appendChild(k.S("rect", { x: x0, y: y, width: bw, height: 26, fill: "var(--wrong, #b0344d)", opacity: 0.10 }));
      svg.appendChild(k.text(k.W - 18, y + 18, text, { "text-anchor": "end", "font-size": 12, "font-weight": "700" }));
    }
    row(42, "报告 WER", shownWer, 30, "var(--blueprint)", shownWer.toFixed(1) + "%", false);
    row(100, "实体错误率", byEntity.value ? ent : 0, 30, "var(--lab-brown-1, #8a5a2b)", byEntity.value ? ent + "%" : "未统计", !byEntity.value);
    row(158, "下游成功率", shownSuccess, 100, shownSuccess >= 85 ? "var(--blueprint)" : "var(--wrong, #b0344d)", shownSuccess.toFixed(0) + "%", false);

    svg.appendChild(k.text(20, 218, normalize.value ? "归一化把报告 WER 压低，但真实错误没变" : "WER 未经归一化操控", { "font-size": 11 }));
    svg.appendChild(k.text(20, 242, "实际下游成功率 " + realSuccess.toFixed(0) + "% · 实体错误 " + ent + "%", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(20, 266, ok ? "判定：可用（实体错误与端到端成功率都过线）" : "判定：不可用（平均 WER 掩盖了实体错误）", { "font-size": 12, "font-weight": "700", fill: ok ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));
    k.show(svg);

    k.clearStats();
    k.addStat("报告 WER", shownWer.toFixed(1) + "%");
    k.addStat("实际 WER", trueWer.toFixed(1) + "%");
    k.addStat("实体错误率", byEntity.value ? ent + "%" : "未统计");
    k.addStat("下游成功", realSuccess.toFixed(0) + "%");
    k.addStat("判定", ok ? "可用" : "不可用");
    k.note.textContent = "下游成功率是示意：实体错一个的代价远高于虚词错几个。归一化能改报告数字、改不了用户听到的结果；自动指标只适合筛选，验收要成对比较加人工评分。";
  }
  draw();
};
