window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var wer = k.slider("整體 WER", 0, 25, 6, 0.5, function (v) { return v.toFixed(1) + "%"; });
  var entity = k.slider("實體/數字錯誤率", 0, 30, 12, 1, function (v) { return v + "%"; });
  var normalize = k.check("歸一化（去標點/數字轉寫）", false);
  var byEntity = k.check("按實體型別分層統計", true);
  wer.on(draw); entity.on(draw); normalize.on(draw); byEntity.on(draw);

  function draw() {
    var trueWer = wer.value;
    var shownWer = normalize.value ? trueWer * 0.82 : trueWer;
    var ent = entity.value;
    var shownSuccess = Math.max(0, 100 - shownWer * 0.85 - (byEntity.value ? ent * 1.35 : 0));
    var realSuccess = Math.max(0, 100 - trueWer * 0.85 - ent * 1.35);
    var ok = realSuccess >= 85 && ent <= 10;

    var svg = k.svgBox("ASR/TTS 評估：報告 WER、實體錯誤率與下游任務成功率");
    var x0 = 128, bw = k.W - x0 - 56;
    function row(y, label, val, max, color, text, hatched) {
      svg.appendChild(k.text(16, y + 19, label, { "font-size": 11 }));
      svg.appendChild(k.S("rect", { x: x0, y: y, width: bw, height: 26, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      if (!hatched) svg.appendChild(k.S("rect", { x: x0, y: y, width: Math.max(2, bw * Math.min(1, val / max)), height: 26, fill: color }));
      else svg.appendChild(k.S("rect", { x: x0, y: y, width: bw, height: 26, fill: "var(--wrong, #b0344d)", opacity: 0.10 }));
      svg.appendChild(k.text(k.W - 18, y + 18, text, { "text-anchor": "end", "font-size": 12, "font-weight": "700" }));
    }
    row(42, "報告 WER", shownWer, 30, "var(--blueprint)", shownWer.toFixed(1) + "%", false);
    row(100, "實體錯誤率", byEntity.value ? ent : 0, 30, "var(--lab-brown-1, #8a5a2b)", byEntity.value ? ent + "%" : "未統計", !byEntity.value);
    row(158, "下游成功率", shownSuccess, 100, shownSuccess >= 85 ? "var(--blueprint)" : "var(--wrong, #b0344d)", shownSuccess.toFixed(0) + "%", false);

    svg.appendChild(k.text(20, 218, normalize.value ? "歸一化把報告 WER 壓低，但真實錯誤沒變" : "WER 未經歸一化操控", { "font-size": 11 }));
    svg.appendChild(k.text(20, 242, "實際下游成功率 " + realSuccess.toFixed(0) + "% · 實體錯誤 " + ent + "%", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(20, 266, ok ? "判定：可用（實體錯誤與端到端成功率都過線）" : "判定：不可用（平均 WER 掩蓋了實體錯誤）", { "font-size": 12, "font-weight": "700", fill: ok ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));
    k.show(svg);

    k.clearStats();
    k.addStat("報告 WER", shownWer.toFixed(1) + "%");
    k.addStat("實際 WER", trueWer.toFixed(1) + "%");
    k.addStat("實體錯誤率", byEntity.value ? ent + "%" : "未統計");
    k.addStat("下游成功", realSuccess.toFixed(0) + "%");
    k.addStat("判定", ok ? "可用" : "不可用");
    k.note.textContent = "下游成功率是示意：實體錯一個的代價遠高於虛詞錯幾個。歸一化能改報告數字、改不了使用者聽到的結果；自動指標只適合篩選，驗收要成對比較加人工評分。";
  }
  draw();
};
