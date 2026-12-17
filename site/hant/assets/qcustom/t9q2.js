window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var ctx = 2048, layers = 32;
  var c = k.slider("上下文 tokens", 256, 8192, 2048, 256, function (v) { return v; });
  var l = k.slider("層數", 8, 80, 32, 4, function (v) { return v; });

  function draw() {
    ctx = c.value; layers = l.value;
    var perTok = 2 * 8 * 128 * 2 * layers;          // 2(K,V)·H_kv·dh·2B·層數
    var total = perTok * ctx;
    var recompute = (ctx + 1) / 2;                  // sum_{t=1..T} t / T
    var cells = Math.ceil(ctx / 256);
    var rows = [], perRow = 8;

    for (var r = 0; r < cells; r += perRow) {
      var line = "";
      for (var i = 0; i < Math.min(perRow, cells - r); i++) {
        var filled = (r + i) < cells - 1;
        line += '<div style="height:18px;background:' + (filled ? "var(--blueprint)" : "var(--lab-brown-1,#8a5a2b)") + ';opacity:' + (filled ? .85 : 1) + '"></div>';
      }
      rows.push('<div style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:2px;margin-bottom:2px">' + line + '</div>');
    }

    k.stage.innerHTML =
      '<div style="font:11px var(--mono);color:var(--muted);margin-bottom:8px">KV 快取條：1 格 = 256 tokens，已寫入 ' + ctx + ' 位；棕格 = 本步寫入的新 token。</div>' +
      rows.join("") +
      '<div style="font:11px var(--mono);color:var(--ink-soft);margin-top:6px">形狀 [B, H_kv=8, max_len, dh=128] × ' + layers + ' 層 · fp16</div>' +
      '<div style="margin-top:10px;font:11px var(--mono);color:var(--ink-soft)">單步讀快取 vs 不快取重算整段字首（相對工作量）</div>' +
      '<div style="display:grid;grid-template-columns:70px minmax(0,1fr) 52px;gap:8px;align-items:center;margin-top:4px">' +
      '<span>有快取</span><span style="height:10px;background:var(--bg-surface);border:1px solid var(--rule-soft)"><i style="display:block;height:100%;width:100%;background:var(--blueprint)"></i></span><b style="font:11px var(--mono);text-align:right">1×</b>' +
      '<span>不快取</span><span style="height:10px;background:var(--bg-surface);border:1px solid var(--rule-soft)"><i style="display:block;height:100%;width:100%;background:var(--wrong,#b0344d)"></i></span><b style="font:11px var(--mono);text-align:right">' + recompute.toFixed(0) + '×</b></div>';

    k.clearStats();
    k.addStat("快取大小", (total / 1e6).toFixed(1) + " MB");
    k.addStat("每 token", (perTok / 1024).toFixed(0) + " KB");
    k.addStat("重算倍數", "≈" + (recompute >= 1000 ? (recompute / 1000).toFixed(1) + "k" : recompute.toFixed(0)) + "×");
    k.addStat("有效長度", ctx + " 位");
    k.note.textContent = "2·L·H_kv·dh·B·層數 個元素，fp16；快取後單步注意力只讀歷史 K/V（O(T)），不快取則每步重算整段字首（單步 O(T²)）。位置編碼用絕對位置 " + ctx;
  }
  c.on(draw); l.on(draw); draw();
};
