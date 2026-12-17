window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var norm = k.check("屬性規範化", true);
  var bm25 = k.check("BM25 召回", true);
  var cat = k.check("類目/行為召回", true);
  var filter = k.check("硬約束走 filter", true);
  var depth = k.slider("每路召回 k", 10, 50, 50, 10, function (v) { return v + " 條"; });
  function draw() {
    var K = depth.value, paths = [];
    if (bm25.value) paths.push(["BM25 精確匹配", K]);
    paths.push(["向量語義召回", K]);
    if (cat.value) paths.push(["類目導航 + 行為協同", K]);
    var total = paths.reduce(function (a, p) { return a + p[1]; }, 0);
    var six = norm.value && filter.value ? 6 : 0;
    var results = filter.value ? (norm.value ? Math.min(6, total) : 0) : total;
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:4px">query：' + (norm.value ? '紅色 · 32G · 防水 · 手機' : '大紅 · 32g · 防潑水 · 手機') + '</div>';
    html += '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">' + (norm.value ? '規範化：大紅→紅色，32g→32GB，防潑水→防水' : '未規範化：字面不匹配，屬性無法組成約束') + '</div>';
    paths.forEach(function (p) {
      html += '<div class="lab-bar-row"><span>' + p[0] + '</span><div class="lab-bar thin"><i class="seg-a" style="width:' + (p[1] / Math.max(K, 1) * 100).toFixed(0) + '%"></i></div><span>' + p[1] + '</span></div>';
    });
    html += '<div style="border-top:1px solid var(--rule);margin-top:8px;padding-top:8px;font:12px var(--font-mono)">' + (filter.value ? "硬過濾 AND（紅色∧32G∧防水）" : "未做硬過濾：組合約束沒執行") + ' · 示意目錄 200 條，三條件同時滿足 6 條</div>';
    html += '<div style="font:13px var(--font-mono);color:' + (results ? "var(--lab-ok)" : "var(--wrong)") + ';margin-top:6px">' + (results ? "結果 " + results + " 條" + (results === 6 ? "，6 條精確命中" : "，含不滿足組合約束的候選") : "零結果 → 拼寫糾正/同義擴充套件/放寬屬性") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("候選總數", total);
    k.addStat("過濾後結果", results);
    k.addStat("組合約束命中", six + "/6");
    k.addStat("零結果", results ? "否" : "是");
    k.note.textContent = "多路各取幾十條再融合；純向量無法表達「紅色 32G 防水」的 must-have 組合，屬性要結構化後走 filter。";
  }
  norm.on(draw); bm25.on(draw); cat.on(draw); filter.on(draw); depth.on(draw); draw();
};
