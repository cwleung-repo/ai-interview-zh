window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var docs = k.slider("文档数（百万）", 1, 20, 10, 1, function (v) { return v + "M"; });
  var blocks = k.slider("每文档块数", 1, 10, 5, 1, function (v) { return v; });
  var dim = k.slider("向量维度", 128, 1536, 1200, 16, function (v) { return v + " 维"; });
  var hnsw = k.check("HNSW 图（约 +20%）", true);
  var replica = k.check("双副本", true);
  docs.on(draw); blocks.on(draw); dim.on(draw); hnsw.on(draw); replica.on(draw);

  function size(gb) { return gb >= 1000 ? (gb / 1000).toFixed(1) + " TB" : gb.toFixed(0) + " GB"; }
  function cn(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
    return String(Math.round(n));
  }
  function row(label, gb, max, color) {
    return '<div style="display:flex;align-items:center;gap:8px;margin-top:6px">' +
      '<span style="flex:0 0 78px;font:11px var(--font-mono);color:var(--ink-mute)">' + label + '</span>' +
      '<div style="flex:1 1 auto;min-width:0;height:18px;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
      '<i style="display:block;height:100%;width:' + (max ? Math.max(1, gb / max * 100) : 1) + '%;background:' + color + '"></i></div>' +
      '<span style="flex:0 0 52px;text-align:right;font:11px var(--font-mono)">' + size(gb) + '</span></div>';
  }

  function draw() {
    var chunks = docs.value * 1e6 * blocks.value;
    var kb = 4 * dim.value;
    var raw = chunks * kb / 1e9;
    var graph = hnsw.value ? raw * 0.2 : 0;
    var one = raw + graph;
    var total = replica.value ? one * 2 : one;
    var max = Math.max(total, 1);
    var html = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute)">向量存储估算：约 ' + cn(chunks) +
      ' 块，每块 ' + (kb / 1000).toFixed(1) + ' KB（fp32）</div>' +
      row("原始向量", raw, max, "var(--blueprint)") +
      row("HNSW 图", graph, max, "var(--lab-brown-2)") +
      row("单副本", one, max, "var(--lab-brown-1)") +
      row("总占用", total, max, "var(--lab-brown-3)") +
      '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("块数", cn(chunks));
    k.addStat("原始向量", size(raw));
    k.addStat("含图单副本", size(one));
    k.addStat("总量", size(total));
    k.note.textContent = "按答中估算：每篇 5 页、每页 500 token、每块 500 token → 5 块/篇；1200 维 fp32 约 4.8 KB/块，原始向量约 240 GB。HNSW 约两成、双副本约 600 GB，决定分片与冷热分层。";
  }
  draw();
};
