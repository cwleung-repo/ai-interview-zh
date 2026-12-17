window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var cand = 60, len = 256, quant = false, late = false, thr = 0;

  var c = k.slider("候選數 N", 5, 200, 60, 5, function (v) { return v + ""; });
  var d = k.slider("文件長度 tokens", 128, 1024, 256, 64, function (v) { return v + ""; });
  var q = k.check("小模型/量化推理", false);
  var li = k.check("late interaction", false);
  var th = k.slider("拒答閾值", 0, 0.9, 0, 0.05, function (v) { return v ? v.toFixed(2) : "關"; });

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
    var storage = late ? len * 128 * 2 / 1024 : 0; // 每 token 128 維 fp16 的 late 向量（示意）
    // 閾值拒答：相關 query 分數近似 N(0.72,0.14)，不相關 N(0.30,0.16) 的示意分佈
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
      reject = 0.5 * relBelow + 0.5 * irrelBelow; // 兩類各半的示意混合
      reject = Math.min(0.95, reject * 100);
    }

    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">召回 → 重排 → 取前 ' + topN + '</div>' +
      bar("召回", recallStage, recallStage, "var(--ink-mute)", recallStage + " 條") +
      bar("參與重排", cand, recallStage, "var(--blueprint)", cand + " 條") +
      bar("交給生成", topN, recallStage, "var(--lab-brown-1,#8a5a2b)", topN + " 條") +
      '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' +
      bar("重排延遲", lat, 400, lat > 200 ? "var(--wrong,#b0344d)" : "var(--blueprint)", lat.toFixed(0) + " ms") +
      '</div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:8px">' +
      (late ? "late interaction：文件向量可預計算" : quant ? "量化/ONNX 小模型" : "cross-encoder 全精度") +
      ' · 每候選 ' + perCand.toFixed(2) + ' ms' + (storage ? ' · 每文件 ' + storage.toFixed(0) + ' KB 向量' : '') + '</div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("重排延遲", lat.toFixed(0) + " ms");
    k.addStat("單流 QPS", qps.toFixed(1));
    k.addStat("每候選", perCand.toFixed(2) + " ms");
    k.addStat("可否預計算", late ? "可（向量離線）" : "否（每候選過模型）");
    if (thr > 0) k.addStat("拒答率", reject.toFixed(0) + "%");
    if (late) k.addStat("向量儲存", storage.toFixed(0) + " KB/文件");
    k.note.textContent = "cross-encoder 把 query 與文件拼在一起過同一個模型，token 級互動更準，但每個候選都要一次完整前向，延遲隨候選數線性增長，所以只對召回後的幾十到上百條做。" +
      (late ? " late interaction 的文件 token 向量可以離線算，查詢時只做輕量互動，代價是每文件幾百個向量、儲存膨脹。" : "") +
      " 召回裡沒有的答案，重排永遠排不出來。";
  }
  c.on(draw); d.on(draw); q.on(draw); li.on(draw); th.on(draw); draw();
};
