window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var exp = 6, ef = 128;
  var n = k.slider("向量数 N", 3, 9, 6, 0.5, function (v) { return (Math.pow(10, v) / 1e6).toFixed(1) + "M"; });
  var e = k.slider("efSearch", 16, 512, 128, 16, function (v) { return v; });

  function compact(v) {
    if (v >= 1e9) return (v / 1e9).toFixed(1) + "B";
    if (v >= 1e6) return (v / 1e6).toFixed(1) + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(0) + "k";
    return v.toFixed(0);
  }

  function draw() {
    exp = n.value; ef = e.value;
    var N = Math.pow(10, exp);
    var flat = N;
    var hnsw = Math.log(N) / Math.log(2) * ef;
    var ivf = 8 * Math.sqrt(N);                     // nlist=√N，nprobe=8
    var speed = flat / hnsw;
    var max = flat;
    var rows = [
      { n: "Flat · N", v: flat, c: "var(--blueprint)" },
      { n: "HNSW · log₂N·ef", v: hnsw, c: "var(--lab-brown-1,#8a5a2b)" },
      { n: "IVF-PQ · 8√N", v: ivf, c: "var(--ink-mute)" }
    ];
    var html = '<div style="font:11px var(--mono);color:var(--muted);margin-bottom:8px">每次查询的距离计算次数（对数宽度）；IVF-PQ 是压缩码上的 ADC，单次更便宜。</div>';
    rows.forEach(function (r) {
      var w = Math.max(4, Math.log(r.v) / Math.log(max) * 100);
      html += '<div style="display:grid;grid-template-columns:112px minmax(0,1fr) 52px;gap:8px;align-items:center;min-height:32px">' +
        '<span style="font:10px var(--mono);white-space:nowrap">' + r.n + '</span>' +
        '<span style="height:12px;background:var(--bg-surface);border:1px solid var(--rule-soft);min-width:0"><i style="display:block;height:100%;width:' + w.toFixed(1) + '%;background:' + r.c + '"></i></span>' +
        '<b style="font:10px var(--mono);text-align:right">' + compact(r.v) + '</b></div>';
    });
    html += '<div style="margin-top:8px;font:11px var(--mono);color:var(--ink-soft)">HNSW 比 Flat 少 ' + compact(flat / hnsw) + ' 次距离计算；efSearch 直接换召回与延迟。</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("Flat 计算", compact(flat) + "/查询");
    k.addStat("HNSW 计算", compact(hnsw) + "/查询");
    k.addStat("加速", (flat / hnsw >= 10 ? Math.round(flat / hnsw) : (flat / hnsw).toFixed(1)) + "×");
    k.addStat("IVF-PQ 计算", compact(ivf) + "/查询");
    k.note.textContent = "按答案的两个经验式：HNSW ≈ O(log N) 跳 × efSearch 次距离计算；IVF-PQ 查 nprobe=8 个簇（nlist=√N）。召回越高 efSearch 越大、延迟越贵；<100 万向量 HNSW，十亿级看 IVF-PQ/DiskANN。";
  }
  n.on(draw); e.on(draw); draw();
};
