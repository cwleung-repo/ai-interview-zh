window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var cand = 60, len = 256, quant = false, late = false, thr = 0;

  var c = k.slider("候选数 N", 5, 200, 60, 5, function (v) { return v + ""; });
  var d = k.slider("文档长度 tokens", 128, 1024, 256, 64, function (v) { return v + ""; });
  var q = k.check("小模型/量化推理", false);
  var li = k.check("late interaction", false);
  var th = k.slider("拒答阈值", 0, 0.9, 0, 0.05, function (v) { return v ? v.toFixed(2) : "关"; });

  function bar(label, val, max, color, text) {
    return '<div style="display:grid;grid-template-columns:70px minmax(0,1fr) 84px;gap:8px;align-items:center;height:26px">' +
      '<span style="font:10px var(--mono);color:var(--ink-mute)">' + label + '</span>' +
      '<div style="height:13px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden"><i style="display:block;height:100%;width:' +
      Math.max(0.8, val / max * 100).toFixed(2) + '%;background:' + color + '"></i></div>' +
      '<span style="font:10px var(--mono);text-align:right;white-space:nowrap">' + text + '</span></div>';
  }

  function draw() {
    cand = c.value; len = d.value; quant = q.value; late = li.value; thr = th.value;

    var perCand = late ? 0.15 + len / 4096 : quant ? 0.25 * (len / 256) : 0.6 * (len / 256);
    var lat = cand * perCand;
    var qps = 1000 / Math.max(1, lat);
    var recallStage = 300, topN = 5;
    var storage = late ? len * 128 * 2 / 1024 : 0; // 每 token 128 维 fp16 的 late 向量（示意）
    // 阈值拒答：相关 query 分数近似 N(0.72,0.14)，不相关 N(0.30,0.16) 的示意分布
    function NF(x, mu, sd) {
      function erf(z) {
        var t = Math.abs(z), s = z < 0 ? -1 : 1;
        var p = 0.3275911;
        var a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429;
        var y = 1 / (1 + p * t);
        var e = 1 - (((((a5 * y + a4) * y) + a3) * y + a2) * y + a1) * y * Math.exp(-t * t) * s;
        return e * s;
      }
      return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2)));
    }
    var reject = 0;
    if (thr > 0) {
      var relBelow = NF(thr, 0.72, 0.14), irrelBelow = NF(thr, 0.30, 0.16);
      reject = 0.5 * relBelow + 0.5 * irrelBelow; // 两类各半的示意混合
      reject = Math.min(0.95, reject * 100);
    }

    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">召回 → 重排 → 取前 ' + topN + '</div>' +
      bar("召回", recallStage, recallStage, "var(--ink-mute)", recallStage + " 条") +
      bar("参与重排", cand, recallStage, "var(--blueprint)", cand + " 条") +
      bar("交给生成", topN, recallStage, "var(--lab-brown-1,#8a5a2b)", topN + " 条") +
      '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' +
      bar("重排延迟", lat, 400, lat > 200 ? "var(--wrong,#b0344d)" : "var(--blueprint)", lat.toFixed(0) + " ms") +
      '</div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:8px">' +
      (late ? "late interaction：文档向量可预计算" : quant ? "量化/ONNX 小模型" : "cross-encoder 全精度") +
      ' · 每候选 ' + perCand.toFixed(2) + ' ms' + (storage ? ' · 每文档 ' + storage.toFixed(0) + ' KB 向量' : '') + '</div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("重排延迟", lat.toFixed(0) + " ms");
    k.addStat("单流 QPS", qps.toFixed(1));
    k.addStat("每候选", perCand.toFixed(2) + " ms");
    k.addStat("可否预计算", late ? "可（向量离线）" : "否（每候选过模型）");
    if (thr > 0) k.addStat("拒答率", reject.toFixed(0) + "%");
    if (late) k.addStat("向量存储", storage.toFixed(0) + " KB/文档");
    k.note.textContent = "cross-encoder 把 query 与文档拼在一起过同一个模型，token 级交互更准，但每个候选都要一次完整前向，延迟随候选数线性增长，所以只对召回后的几十到上百条做。" +
      (late ? " late interaction 的文档 token 向量可以离线算，查询时只做轻量交互，代价是每文档几百个向量、存储膨胀。" : "") +
      " 召回里没有的答案，重排永远排不出来。";
  }
  c.on(draw); d.on(draw); q.on(draw); li.on(draw); th.on(draw); draw();
};
