window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var dau = k.slider("DAU（百萬）", 10, 300, 100, 10, function (v) { return v + "M"; });
  var mpg = k.slider("人均訊息/天", 2, 30, 10, 1, function (v) { return v + " 條"; });
  var peak = k.slider("峰值倍數", 2, 8, 4, 1, function (v) { return v + "×"; });
  var tps = k.slider("峰值 token/s", 10000, 200000, 50000, 10000, function (v) { return (v / 1000) + "k"; });
  var perCard = k.slider("每卡 token/s", 500, 2000, 1000, 100, function (v) { return v + ""; });
  var red = k.check("2× 冗餘", true);
  var degrade = k.check("過載降級開關", true);

  function qps(v) { return v >= 1000 ? (v / 1000).toFixed(1) + "k" : String(Math.round(v)); }

  function draw() {
    var D = dau.value * 1e6, M = mpg.value, PK = peak.value, T = tps.value, PC = perCard.value;
    var avg = D * M / 86400, pk = avg * PK;
    var cardsBase = Math.ceil(T / PC), cards = cardsBase * (red.value ? 2 : 1);
    var load = T / (cards * PC);
    var baseQPS = 1e8 * 10 / 86400;
    var idxAccess = pk / (baseQPS * 4);
    var idxSess = (dau.value / 100) * (M / 10);
    var idxOrch = pk / (baseQPS * 4);
    var idxInf = cards / 100;
    var idxData = (dau.value / 100) * (M / 10);
    var maxIdx = Math.max(idxAccess, idxSess, idxOrch, idxInf, idxData);

    var svg = k.svgBox("消費級聊天服務棧五層負載與推理卡架");
    svg.appendChild(k.text(12, 20, "五層服務棧 · 相對基準負載（1.0 = 1 億 DAU / 10 條 / 4× / 100 卡）", { "font-size": 10.5, fill: "var(--ink)", "font-weight": "700" }));
    var x0 = 74, bw = k.W - x0 - 92;
    var layers = [
      { n: "接入", v: pk, idx: idxAccess, tag: qps(pk) + " QPS" },
      { n: "會話/鑑權", v: D, idx: idxSess, tag: (D / 1e6).toFixed(0) + "M 使用者" },
      { n: "編排", v: pk, idx: idxOrch, tag: "路由/安全" },
      { n: "推理池", v: cards, idx: idxInf, tag: cards + " 卡" },
      { n: "資料", v: D * M, idx: idxData, tag: (D / 1e6 * M / 10).toFixed(1) + "× 歷史" }
    ];
    layers.forEach(function (L, i) {
      var y = 32 + i * 28;
      svg.appendChild(k.text(12, y + 13, L.n, { "font-size": 9.5 }));
      svg.appendChild(k.S("rect", { x: x0, y: y, width: bw, height: 17, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      var w = Math.min(1, L.idx / 3) * bw;
      svg.appendChild(k.S("rect", { x: x0, y: y, width: Math.max(1, w), height: 17,
        fill: L.idx > 2 ? "var(--wrong, #b0344d)" : "var(--blueprint)" }));
      svg.appendChild(k.text(x0 + bw + 6, y + 12, L.tag, { "font-size": 9 }));
    });

    var ry = 182, cols = 20, sq = 6, gapx = 2;
    svg.appendChild(k.text(12, ry - 6, "推理卡架：" + cards + " 卡（" + cardsBase + " × " + (red.value ? "2" : "1") + "），單卡負載 " + (load * 100).toFixed(0) + "%", { "font-size": 9.5, fill: "var(--ink)" }));
    var shown = Math.min(cards, 200);
    for (var c = 0; c < shown; c++) {
      var cx = 12 + (c % cols) * (sq + gapx), cy = ry + Math.floor(c / cols) * (sq + gapx);
      svg.appendChild(k.S("rect", { x: cx, y: cy, width: sq, height: sq, fill: "var(--blueprint)", stroke: "none", opacity: red.value ? 0.75 : 1 }));
    }
    if (cards > 200) svg.appendChild(k.text(12 + 20 * (sq + gapx) + 4, ry + 14, "+" + (cards - 200), { "font-size": 8 }));

    svg.appendChild(k.S("rect", { x: 12, y: 262, width: k.W - 24, height: 24, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
    svg.appendChild(k.text(20, 278, degrade.value ? "過載：先降級（小模型 / 縮短上下文 / 排隊），不直接 500" : "過載：無降級，直接 500；熱門模型切換時長尾請求集體超時",
      { "font-size": 9, fill: degrade.value ? "var(--ink)" : "var(--wrong, #b0344d)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("平均 QPS", qps(avg));
    k.addStat("峰值 QPS", qps(pk));
    k.addStat("推理卡", cards + " 卡");
    k.addStat("單卡負載", (load * 100).toFixed(0) + "%");
    k.addStat("最大層負載", maxIdx.toFixed(1) + "×");
    k.addStat("降級", degrade.value ? "開" : "關");
    k.note.textContent = "容量從假設開始：1 億 DAU × 10 條/天 → 平均 " + qps(avg) + " QPS，峰值 " + PK + "× → " + qps(pk) +
      "；卡數由峰值 token/s 與每卡吞吐定，" + (red.value ? "再留 2× 冗餘。" : "當前沒留冗餘，單池故障或突發就會打滿。") +
      " QPS 與 token/s 是兩個單位：前者定接入與佇列，後者定推理卡，別用 QPS 直接推卡數。" +
      " 五層各自擴縮容：無狀態閘道器 + 有狀態會話；推理按模型分池、連續批處理、字首快取、P/D 分離。" +
      " 過載降級為小模型/縮短上下文/限併發，並有開關與指標驅動，不能靠值班臨場判斷。";
  }
  dau.on(draw); mpg.on(draw); peak.on(draw); tps.on(draw); perCard.on(draw); red.on(draw); degrade.on(draw);
  draw();
};
