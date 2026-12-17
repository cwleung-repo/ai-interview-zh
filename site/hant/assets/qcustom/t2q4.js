window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q4"] = function (k) {
  k.ctrls.innerHTML = "";
  var spec = k.slider("query 具體度", 0, 100, 20, 5, function (v) { return v < 35 ? "口語短問" : v < 70 ? "半術語" : "術語精確"; });
  var hyde = k.check("HyDE 假想答案", true);
  var fuse = k.check("融合原 query（否則替換）", false);
  var exact = k.check("精確查詢（錯誤碼/型號）", false);
  var DOCS = [
    ["D1 餘弦=歸一化點積 top-k", [.9, .8, .7, .1, .05, 0]],
    ["D2 向量檢索入門", [.2, .1, .15, .9, .2, 0]],
    ["D3 錯誤碼 404 排障", [0, .05, .1, .15, .05, .95]],
    ["D4 口語隨筆", [.1, .1, .2, .5, .8, 0]]
  ];
  var H = [.85, .75, .65, .15, .1, 0];
  function cos(a, b) { var d = 0, na = 0, nb = 0; for (var i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / (Math.sqrt(na) * Math.sqrt(nb) || 1); }
  function draw() {
    var x = spec.value / 100, q = [.05 + .65 * x, .02 + .58 * x, .05 + .55 * x, .1 - .05 * x, .9 - .8 * x, 0];
    if (exact.value) q = [0, 0, 0, 0, .05, .9];
    var vec = q, label = "原 query 向量";
    if (hyde.value) { vec = fuse.value ? q.map(function (v, i) { return .5 * v + .5 * H[i]; }) : q.map(function (v, i) { return .15 * v + .85 * H[i]; }); label = fuse.value ? "原 query + 假想答案融合" : "假想答案替換 query"; }
    var scores = DOCS.map(function (d, i) { return { name: d[0], score: cos(vec, d[1]), i: i }; }).sort(function (a, b) { return b.score - a.score; });
    var top = scores[0], second = scores[1], max = Math.max(top.score, .01);
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:4px">檢索向量：' + label + (exact.value ? "（精確 token 訊號強）" : "") + '</div>';
    if (hyde.value && !exact.value) html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">假想答案：餘弦相似度 = 歸一化點積，排序取 top-k。</div>';
    scores.forEach(function (d, i) {
      var w = Math.max(2, d.score / max * 100);
      html += '<div class="lab-bar-row"><span>' + d.name + '</span><div class="lab-bar thin"><i class="' + (i === 0 ? 'seg-b' : 'seg-a') + '" style="width:' + w.toFixed(1) + '%"></i></div><span>' + d.score.toFixed(2) + '</span></div>';
    });
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("Top-1", top.name);
    k.addStat("Top-1 餘弦", top.score.toFixed(2));
    k.addStat("與第二名差距", (top.score - second.score).toFixed(2));
    k.addStat("模式", hyde.value ? (fuse.value ? "融合" : "替換") : "原 query");
    k.note.textContent = "6 維概念向量的餘弦示意，不是實測嵌入；HyDE 把短問題對映到文件式語義，精確查詢會被假想內容沖淡。";
  }
  spec.on(draw); hyde.on(draw); fuse.on(draw); exact.on(draw); draw();
};
