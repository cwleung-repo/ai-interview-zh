window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var ctx = 2048, layers = 32;
  var c = k.slider("上下文 tokens", 256, 8192, 2048, 256, function (v) { return v; });
  var l = k.slider("层数", 8, 80, 32, 4, function (v) { return v; });

  function draw() {
    ctx = c.value; layers = l.value;
    var perTok = 2 * 8 * 128 * 2 * layers;          // 2(K,V)·H_kv·dh·2B·层数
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
      '<div style="font:11px var(--mono);color:var(--muted);margin-bottom:8px">KV 缓存条：1 格 = 256 tokens，已写入 ' + ctx + ' 位；棕格 = 本步写入的新 token。</div>' +
      rows.join("") +
      '<div style="font:11px var(--mono);color:var(--ink-soft);margin-top:6px">形状 [B, H_kv=8, max_len, dh=128] × ' + layers + ' 层 · fp16</div>' +
      '<div style="margin-top:10px;font:11px var(--mono);color:var(--ink-soft)">单步读缓存 vs 不缓存重算整段前缀（相对工作量）</div>' +
      '<div style="display:grid;grid-template-columns:70px minmax(0,1fr) 52px;gap:8px;align-items:center;margin-top:4px">' +
      '<span>有缓存</span><span style="height:10px;background:var(--bg-surface);border:1px solid var(--rule-soft)"><i style="display:block;height:100%;width:100%;background:var(--blueprint)"></i></span><b style="font:11px var(--mono);text-align:right">1×</b>' +
      '<span>不缓存</span><span style="height:10px;background:var(--bg-surface);border:1px solid var(--rule-soft)"><i style="display:block;height:100%;width:100%;background:var(--wrong,#b0344d)"></i></span><b style="font:11px var(--mono);text-align:right">' + recompute.toFixed(0) + '×</b></div>';

    k.clearStats();
    k.addStat("缓存大小", (total / 1e6).toFixed(1) + " MB");
    k.addStat("每 token", (perTok / 1024).toFixed(0) + " KB");
    k.addStat("重算倍数", "≈" + (recompute >= 1000 ? (recompute / 1000).toFixed(1) + "k" : recompute.toFixed(0)) + "×");
    k.addStat("有效长度", ctx + " 位");
    k.note.textContent = "2·L·H_kv·dh·B·层数 个元素，fp16；缓存后单步注意力只读历史 K/V（O(T)），不缓存则每步重算整段前缀（单步 O(T²)）。位置编码用绝对位置 " + ctx;
  }
  c.on(draw); l.on(draw); draw();
};
