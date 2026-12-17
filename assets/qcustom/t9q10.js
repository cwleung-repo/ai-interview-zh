window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var ne = k.slider("库规模 10^N", 3, 6, 5, 1, function (v) { var s = Math.pow(10, v); return s >= 1e6 ? "1M" : s >= 1e3 ? (s / 1000) + "k" : s; });
  var d = k.slider("维度 d", 64, 1024, 384, 64, function (v) { return v; });
  var kk = k.slider("top-k", 1, 8, 5, 1, function (v) { return v; });
  var nz = k.check("入库统一归一化", true);
  var DOCS = [["D1", .82, 1], ["D2", .78, 1.6], ["D3", .74, 3.2], ["D4", .69, 5.8], ["D5", .61, 1.2], ["D6", .55, 2.4], ["D7", .48, 7], ["D8", .42, 1]];
  function draw() {
    var N = Math.pow(10, ne.value), dim = d.value, K = kk.value;
    var ops = 2 * N * dim;
    var scores = DOCS.map(function (x, i) {
      var s = nz.value ? x[1] : x[1] * x[2];
      return { i: i, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
    var max = Math.max(scores[0].s, .01);
    var pct = Math.min(100, Math.max(3, (Math.log(ops) / Math.LN10 - 6) / (Math.log(4e10) / Math.LN10 - 6) * 100));
    var html = '<div class="lab-bar-row"><span>暴力扫描 2·N·d</span><div class="lab-bar thin"><i class="seg-b" style="width:' + pct.toFixed(1) + '%"></i></div><span>' + ops.toExponential(1) + ' ops</span></div>';
    html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin:10px 0 4px">每查询对 ' + N.toLocaleString() + ' 条 × ' + dim + ' 维算相似度' + (nz.value ? '；余弦 = 归一化点积' : '；未归一化，模长大者占优') + '</div>';
    scores.forEach(function (x, i) {
      var w = Math.max(2, x.s / max * 100), hot = i < K;
      html += '<div class="lab-bar-row"><span>D' + (x.i + 1) + (x.i === 3 ? '（长向量）' : '') + '</span><div class="lab-bar thin"><i class="' + (hot ? 'seg-b' : 'seg-a') + '" style="width:' + w.toFixed(1) + '%;' + (hot ? '' : 'opacity:.35;') + '"></i></div><span>' + x.s.toFixed(2) + (hot ? ' · top' : '') + '</span></div>';
    });
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("扫描量/查询", ops.toExponential(1) + " 次乘加");
    k.addStat("top-1", "D" + (scores[0].i + 1));
    k.addStat("top-k 平均", (scores.slice(0, K).reduce(function (a, x) { return a + x.s; }, 0) / K).toFixed(2));
    k.addStat("归一化", nz.value ? "余弦可比" : "点积不可比");
    k.note.textContent = "cosine = 归一化点积；暴力检索 O(N·d)，生产要 ANN + hybrid + rerank，语义相似不等于任务相关。";
  }
  ne.on(draw); d.on(draw); kk.on(draw); nz.on(draw); draw();
};
