window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q4"] = function (k) {
  k.ctrls.innerHTML = "";
  var spec = k.slider("query 具体度", 0, 100, 20, 5, function (v) { return v < 35 ? "口语短问" : v < 70 ? "半术语" : "术语精确"; });
  var hyde = k.check("HyDE 假想答案", true);
  var fuse = k.check("融合原 query（否则替换）", false);
  var exact = k.check("精确查询（错误码/型号）", false);
  var DOCS = [
    ["D1 余弦=归一化点积 top-k", [.9, .8, .7, .1, .05, 0]],
    ["D2 向量检索入门", [.2, .1, .15, .9, .2, 0]],
    ["D3 错误码 404 排障", [0, .05, .1, .15, .05, .95]],
    ["D4 口语随笔", [.1, .1, .2, .5, .8, 0]]
  ];
  var H = [.85, .75, .65, .15, .1, 0];
  function cos(a, b) { var d = 0, na = 0, nb = 0; for (var i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / (Math.sqrt(na) * Math.sqrt(nb) || 1); }
  function draw() {
    var x = spec.value / 100, q = [.05 + .65 * x, .02 + .58 * x, .05 + .55 * x, .1 - .05 * x, .9 - .8 * x, 0];
    if (exact.value) q = [0, 0, 0, 0, .05, .9];
    var vec = q, label = "原 query 向量";
    if (hyde.value) { vec = fuse.value ? q.map(function (v, i) { return .5 * v + .5 * H[i]; }) : q.map(function (v, i) { return .15 * v + .85 * H[i]; }); label = fuse.value ? "原 query + 假想答案融合" : "假想答案替换 query"; }
    var scores = DOCS.map(function (d, i) { return { name: d[0], score: cos(vec, d[1]), i: i }; }).sort(function (a, b) { return b.score - a.score; });
    var top = scores[0], second = scores[1], max = Math.max(top.score, .01);
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:4px">检索向量：' + label + (exact.value ? "（精确 token 信号强）" : "") + '</div>';
    if (hyde.value && !exact.value) html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">假想答案：余弦相似度 = 归一化点积，排序取 top-k。</div>';
    scores.forEach(function (d, i) {
      var w = Math.max(2, d.score / max * 100);
      html += '<div class="lab-bar-row"><span>' + d.name + '</span><div class="lab-bar thin"><i class="' + (i === 0 ? 'seg-b' : 'seg-a') + '" style="width:' + w.toFixed(1) + '%"></i></div><span>' + d.score.toFixed(2) + '</span></div>';
    });
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("Top-1", top.name);
    k.addStat("Top-1 余弦", top.score.toFixed(2));
    k.addStat("与第二名差距", (top.score - second.score).toFixed(2));
    k.addStat("模式", hyde.value ? (fuse.value ? "融合" : "替换") : "原 query");
    k.note.textContent = "6 维概念向量的余弦示意，不是实测嵌入；HyDE 把短问题映射到文档式语义，精确查询会被假想内容冲淡。";
  }
  spec.on(draw); hyde.on(draw); fuse.on(draw); exact.on(draw); draw();
};
