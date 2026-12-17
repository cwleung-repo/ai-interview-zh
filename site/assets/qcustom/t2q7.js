window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var N = 24;

  var sK = k.slider("top-k", 1, 12, 6, 1, function (v) { return v; });
  var sRatio = k.slider("有权文档比例", 10, 90, 50, 5, function (v) { return v + "%"; });
  var cPre = k.check("检索层前置过滤（pre-filter）", true);
  var cPart = k.check("强制租户分区", true);
  [sK, sRatio, cPre, cPart].forEach(function (c) { c.on(draw); });

  function draw() {
    var topK = sK.value, ratio = sRatio.value / 100, pre = cPre.value, part = cPart.value;
    var docs = [];
    for (var i = 0; i < N; i++) {
      docs.push({ i: i, score: ((i * 53 + 17) % 89) / 89, acl: ((i * 37 + 11) % 100) / 100 < ratio });
    }
    var ranked = docs.slice().sort(function (a, b) { return b.score - a.score; });
    var allowedIdx = ranked.map(function (d, i) { return d.acl ? i : -1; }).filter(function (i) { return i >= 0; });
    var ret = {}, leak = {}, miss = {}, depth = topK;
    if (pre) {
      var take = allowedIdx.slice(0, topK);
      take.forEach(function (i) { ret[i] = 1; });
      depth = take.length ? take[take.length - 1] + 1 : 0;
    } else {
      ranked.forEach(function (d, i) { if (i < topK) { if (d.acl) ret[i] = 1; else leak[i] = 1; } });
      var need = topK - Object.keys(ret).length;
      allowedIdx.filter(function (i) { return i >= topK; }).slice(0, need).forEach(function (i) { miss[i] = 1; });
    }
    var retN = Object.keys(ret).length, leakN = Object.keys(leak).length, missN = Object.keys(miss).length;

    var cells = ranked.map(function (d, i) {
      var st;
      if (ret[i]) st = "background:var(--blueprint);border-color:var(--ink)";
      else if (leak[i]) st = "background:rgba(176,52,77,.18);border-color:var(--wrong);color:var(--wrong)";
      else if (miss[i]) st = "background:var(--bg);border:2px dashed var(--blueprint);color:var(--blueprint)";
      else if (d.acl) st = "background:rgba(53,83,255,.10);border-color:var(--rule-soft)";
      else st = "background:var(--bg-surface);border-color:var(--rule-soft);color:var(--ink-mute)";
      var win = i < topK ? "outline:2px solid var(--ink);outline-offset:-2px;" : "";
      var glyph = ret[i] ? "" : (leak[i] ? "×" : (miss[i] ? "!" : (d.acl ? "" : "×")));
      return '<div title="rank ' + (i + 1) + ' · ' + (d.acl ? "有权" : "无权") + '" style="aspect-ratio:1;border:1px solid;display:flex;align-items:center;justify-content:center;font:11px/1 var(--font-mono);' + st + ';' + win + '">' + glyph + '</div>';
    }).join("");

    var legend = [["var(--blueprint)", "已返回"], ["rgba(176,52,77,.18)", "越权进上下文"], ["var(--blueprint)", "漏召回"], ["var(--bg-surface)", "无权"]];
    var leg = legend.map(function (l, i) {
      return '<span style="display:inline-flex;align-items:center;gap:5px;margin-right:10px"><i style="width:10px;height:10px;background:' + l[0] + ';border:1px solid var(--rule-soft);' + (i === 2 ? "border:2px dashed var(--blueprint)" : "") + '"></i>' + l[1] + '</span>';
    }).join("");

    k.stage.innerHTML =
      '<div style="display:flex;justify-content:space-between;font:10px/1.4 var(--font-mono);color:var(--ink-mute);margin-bottom:5px"><span>rank 1（最相关）</span><span>黑框 = top-' + topK + ' 窗口</span><span>rank 24</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px">' + cells + '</div>' +
      '<div style="font:9px/1.6 var(--font-mono);color:var(--ink-mute);margin:6px 0 2px">' + leg + '</div>' +
      '<div style="margin-top:8px;font:11px/1.6 var(--font-mono);color:' + (leakN ? "var(--wrong)" : "var(--ink-soft)") + '">' +
      (pre ? "前置过滤：只在有权集合里检索，扫到 rank " + depth + " 才凑满 top-" + topK + "；无权内容从未进入候选。"
        : "后置过滤：先取 top-" + topK + " 再剔除，返回 " + retN + " 条、漏 " + missN + " 条、越权 " + leakN + " 条——每个被剔除的文档都占掉了本可给有权文档的名额。") +
      '</div>' +
      '<div style="margin-top:6px;font:11px/1.5 var(--font-mono);color:' + (part ? "var(--ink-soft)" : "var(--wrong)") + '">' +
      (part ? "租户分区已强制，缓存与日志按同一套 ACL 规则。" : "未强制租户分区：前缀缓存/会话历史/trace 可能跨租户残留，过滤条件靠调用方自觉。") + '</div>';

    k.clearStats();
    k.addStat("返回", retN + " / " + topK);
    k.addStat("漏召回", missN + " 条");
    k.addStat("越权", leakN + " 条");
    k.addStat("扫描深度", "rank " + depth);
    k.addStat("召回@k", (retN / topK * 100).toFixed(0) + "%");
    k.addStat("租户隔离", part ? "强制分区" : "未强制");
    k.note.textContent = "24 篇文档按固定相关性打分排序，ACL 权限按 " + Math.round(ratio * 100) + "% 散布。前置过滤要扫得更深，但越权为 0；后置过滤便宜，却把无权内容先拉进内存与日志，还漏掉排在第 k+1 名的有权文档。";
  }
  draw();
};
