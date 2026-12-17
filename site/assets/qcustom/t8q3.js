window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var norm = k.check("属性规范化", true);
  var bm25 = k.check("BM25 召回", true);
  var cat = k.check("类目/行为召回", true);
  var filter = k.check("硬约束走 filter", true);
  var depth = k.slider("每路召回 k", 10, 50, 50, 10, function (v) { return v + " 条"; });
  function draw() {
    var K = depth.value, paths = [];
    if (bm25.value) paths.push(["BM25 精确匹配", K]);
    paths.push(["向量语义召回", K]);
    if (cat.value) paths.push(["类目导航 + 行为协同", K]);
    var total = paths.reduce(function (a, p) { return a + p[1]; }, 0);
    var six = norm.value && filter.value ? 6 : 0;
    var results = filter.value ? (norm.value ? Math.min(6, total) : 0) : total;
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:4px">query：' + (norm.value ? '红色 · 32G · 防水 · 手机' : '大红 · 32g · 防泼水 · 手机') + '</div>';
    html += '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">' + (norm.value ? '规范化：大红→红色，32g→32GB，防泼水→防水' : '未规范化：字面不匹配，属性无法组成约束') + '</div>';
    paths.forEach(function (p) {
      html += '<div class="lab-bar-row"><span>' + p[0] + '</span><div class="lab-bar thin"><i class="seg-a" style="width:' + (p[1] / Math.max(K, 1) * 100).toFixed(0) + '%"></i></div><span>' + p[1] + '</span></div>';
    });
    html += '<div style="border-top:1px solid var(--rule);margin-top:8px;padding-top:8px;font:12px var(--font-mono)">' + (filter.value ? "硬过滤 AND（红色∧32G∧防水）" : "未做硬过滤：组合约束没执行") + ' · 示意目录 200 条，三条件同时满足 6 条</div>';
    html += '<div style="font:13px var(--font-mono);color:' + (results ? "var(--lab-ok)" : "var(--wrong)") + ';margin-top:6px">' + (results ? "结果 " + results + " 条" + (results === 6 ? "，6 条精确命中" : "，含不满足组合约束的候选") : "零结果 → 拼写纠正/同义扩展/放宽属性") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("候选总数", total);
    k.addStat("过滤后结果", results);
    k.addStat("组合约束命中", six + "/6");
    k.addStat("零结果", results ? "否" : "是");
    k.note.textContent = "多路各取几十条再融合；纯向量无法表达「红色 32G 防水」的 must-have 组合，属性要结构化后走 filter。";
  }
  norm.on(draw); bm25.on(draw); cat.on(draw); filter.on(draw); depth.on(draw); draw();
};
