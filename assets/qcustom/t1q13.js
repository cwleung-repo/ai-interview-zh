window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q13"] = function (k) {
  k.ctrls.innerHTML = "";
  var prompt = 32768, budget = 2048, decodeSlots = 256;

  var p = k.slider("prompt tokens", 4096, 32768, 32768, 4096, function (v) { return (v / 1024) + "k"; });
  var b = k.slider("每步 token 预算", 512, 8192, 2048, 512, function (v) { return v; });

  function draw() {
    prompt = p.value; budget = b.value;
    var chunkTok = Math.max(64, budget - decodeSlots);
    var chunks = Math.ceil(prompt / chunkTok);
    var prefillMs = prompt / 10000 * 1000;          // 10k tok/s 示意
    var chunkMs = chunkTok / 10000 * 1000 + 8;      // 块时间 + 8ms decode 基线
    var ttftMs = prefillMs + chunks * 2;            // 每块 2ms 调度开销
    var shown = Math.min(chunks, 48);
    var rows = [];
    var perRow = 8;

    for (var r = 0; r < shown; r += perRow) {
      var cells = "";
      var end = Math.min(perRow, shown - r);
      for (var c = 0; c < end; c++) {
        cells += '<div style="flex:1 1 0;min-width:0;height:22px;display:flex;overflow:hidden;border:1px solid var(--rule-soft)">' +
          '<i style="display:block;width:' + (decodeSlots / budget * 100).toFixed(1) + '%;background:var(--lab-brown-1,#8a5a2b)"></i>' +
          '<i style="display:block;flex:1 1 auto;background:var(--blueprint)"></i></div>';
      }
      rows.push('<div style="display:flex;gap:3px;margin-bottom:3px">' + cells + '</div>');
    }

    k.stage.innerHTML =
      '<div style="font:11px var(--mono);color:var(--muted);margin-bottom:8px">每步一批：' +
      '<span style="color:var(--lab-brown-1,#8a5a2b)">棕 = decode 槽</span>，' +
      '<span style="color:var(--blueprint)">蓝 = 本步 prefill 块</span>；块跨步完成，KV 分块写入。</div>' +
      rows.join("") +
      (chunks > shown ? '<div style="font:11px var(--mono);color:var(--muted)">… 另 ' + (chunks - shown) + ' 步未画出</div>' : "") +
      '<div style="margin-top:12px;font:11px var(--mono);color:var(--ink-soft)">' +
      '<div style="display:flex;justify-content:space-between"><span>不分块：一个请求独占 GPU</span><b>' + k.fmt(prefillMs, 0) + ' ms</b></div>' +
      '<div style="height:9px;background:var(--bg-surface);border:1px solid var(--rule-soft);margin:3px 0 8px"><i style="display:block;height:100%;width:100%;background:var(--wrong,#b0344d)"></i></div>' +
      '<div style="display:flex;justify-content:space-between"><span>分块后：最长 ITL 尖刺</span><b>' + k.fmt(chunkMs, 0) + ' ms</b></div>' +
      '<div style="height:9px;background:var(--bg-surface);border:1px solid var(--rule-soft);margin:3px 0"><i style="display:block;height:100%;width:' +
      Math.max(2, chunkMs / prefillMs * 100).toFixed(1) + '%;background:var(--blueprint)"></i></div>' +
      '</div>';

    k.clearStats();
    k.addStat("分块数", chunks + " 块");
    k.addStat("最长 ITL 尖刺", k.fmt(chunkMs, 0) + " ms");
    k.addStat("TTFT", k.fmt(ttftMs / 1000, 2) + " s");
    k.addStat("不分块尖刺", k.fmt(prefillMs, 0) + " ms");
    k.note.textContent = "按 prefill 10k tok/s、每块 2ms 调度开销估算：预算越小，ITL 越平，但 TTFT 与 kernel 启动次数上升；预算是 token 数，不是请求数。";
  }
  p.on(draw); b.on(draw); draw();
};
