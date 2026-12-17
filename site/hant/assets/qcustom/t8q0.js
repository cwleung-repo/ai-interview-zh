window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var docs = k.slider("文件數（百萬）", 1, 20, 10, 1, function (v) { return v + "M"; });
  var blocks = k.slider("每文件塊數", 1, 10, 5, 1, function (v) { return v; });
  var dim = k.slider("向量維度", 128, 1536, 1200, 16, function (v) { return v + " 維"; });
  var hnsw = k.check("HNSW 圖（約 +20%）", true);
  var replica = k.check("雙副本", true);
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
      '<div style="font:11px var(--font-mono);color:var(--ink-mute)">向量儲存估算：約 ' + cn(chunks) +
      ' 塊，每塊 ' + (kb / 1000).toFixed(1) + ' KB（fp32）</div>' +
      row("原始向量", raw, max, "var(--blueprint)") +
      row("HNSW 圖", graph, max, "var(--lab-brown-2)") +
      row("單副本", one, max, "var(--lab-brown-1)") +
      row("總佔用", total, max, "var(--lab-brown-3)") +
      '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("塊數", cn(chunks));
    k.addStat("原始向量", size(raw));
    k.addStat("含圖單副本", size(one));
    k.addStat("總量", size(total));
    k.note.textContent = "按答中估算：每篇 5 頁、每頁 500 token、每塊 500 token → 5 塊/篇；1200 維 fp32 約 4.8 KB/塊，原始向量約 240 GB。HNSW 約兩成、雙副本約 600 GB，決定分片與冷熱分層。";
  }
  draw();
};
