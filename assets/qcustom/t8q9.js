window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var dau = k.slider("DAU（百万）", 10, 300, 100, 10, function (v) { return v + "M"; });
  var mpg = k.slider("人均消息/天", 2, 30, 10, 1, function (v) { return v + " 条"; });
  var peak = k.slider("峰值倍数", 2, 8, 4, 1, function (v) { return v + "×"; });
  var tps = k.slider("峰值 token/s", 10000, 200000, 50000, 10000, function (v) { return (v / 1000) + "k"; });
  var perCard = k.slider("每卡 token/s", 500, 2000, 1000, 100, function (v) { return v + ""; });
  var red = k.check("2× 冗余", true);
  var degrade = k.check("过载降级开关", true);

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

    var svg = k.svgBox("消费级聊天服务栈五层负载与推理卡架");
    svg.appendChild(k.text(12, 20, "五层服务栈 · 相对基准负载（1.0 = 1 亿 DAU / 10 条 / 4× / 100 卡）", { "font-size": 10.5, fill: "var(--ink)", "font-weight": "700" }));
    var x0 = 74, bw = k.W - x0 - 92;
    var layers = [
      { n: "接入", v: pk, idx: idxAccess, tag: qps(pk) + " QPS" },
      { n: "会话/鉴权", v: D, idx: idxSess, tag: (D / 1e6).toFixed(0) + "M 用户" },
      { n: "编排", v: pk, idx: idxOrch, tag: "路由/安全" },
      { n: "推理池", v: cards, idx: idxInf, tag: cards + " 卡" },
      { n: "数据", v: D * M, idx: idxData, tag: (D / 1e6 * M / 10).toFixed(1) + "× 历史" }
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
    svg.appendChild(k.text(12, ry - 6, "推理卡架：" + cards + " 卡（" + cardsBase + " × " + (red.value ? "2" : "1") + "），单卡负载 " + (load * 100).toFixed(0) + "%", { "font-size": 9.5, fill: "var(--ink)" }));
    var shown = Math.min(cards, 200);
    for (var c = 0; c < shown; c++) {
      var cx = 12 + (c % cols) * (sq + gapx), cy = ry + Math.floor(c / cols) * (sq + gapx);
      svg.appendChild(k.S("rect", { x: cx, y: cy, width: sq, height: sq, fill: "var(--blueprint)", stroke: "none", opacity: red.value ? 0.75 : 1 }));
    }
    if (cards > 200) svg.appendChild(k.text(12 + 20 * (sq + gapx) + 4, ry + 14, "+" + (cards - 200), { "font-size": 8 }));

    svg.appendChild(k.S("rect", { x: 12, y: 262, width: k.W - 24, height: 24, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
    svg.appendChild(k.text(20, 278, degrade.value ? "过载：先降级（小模型 / 缩短上下文 / 排队），不直接 500" : "过载：无降级，直接 500；热门模型切换时长尾请求集体超时",
      { "font-size": 9, fill: degrade.value ? "var(--ink)" : "var(--wrong, #b0344d)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("平均 QPS", qps(avg));
    k.addStat("峰值 QPS", qps(pk));
    k.addStat("推理卡", cards + " 卡");
    k.addStat("单卡负载", (load * 100).toFixed(0) + "%");
    k.addStat("最大层负载", maxIdx.toFixed(1) + "×");
    k.addStat("降级", degrade.value ? "开" : "关");
    k.note.textContent = "容量从假设开始：1 亿 DAU × 10 条/天 → 平均 " + qps(avg) + " QPS，峰值 " + PK + "× → " + qps(pk) +
      "；卡数由峰值 token/s 与每卡吞吐定，" + (red.value ? "再留 2× 冗余。" : "当前没留冗余，单池故障或突发就会打满。") +
      " QPS 与 token/s 是两个单位：前者定接入与队列，后者定推理卡，别用 QPS 直接推卡数。" +
      " 五层各自扩缩容：无状态网关 + 有状态会话；推理按模型分池、连续批处理、前缀缓存、P/D 分离。" +
      " 过载降级为小模型/缩短上下文/限并发，并有开关与指标驱动，不能靠值班临场判断。";
  }
  dau.on(draw); mpg.on(draw); peak.on(draw); tps.on(draw); perCard.on(draw); red.on(draw); degrade.on(draw);
  draw();
};
