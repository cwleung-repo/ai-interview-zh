window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var docs = k.slider("文件數（萬）", 1, 100, 10, 1, function (v) { return v + " 萬"; });
  var rate = k.slider("日變更比例", 0.1, 10, 2, 0.1, function (v) { return v.toFixed(1) + "%"; });
  var blocks = k.slider("每文件塊數", 1, 20, 5, 1, function (v) { return v; });
  var bchg = k.slider("單文件內塊變更比例", 5, 100, 30, 5, function (v) { return v + "%"; });
  var blockHash = k.check("塊級雜湊去重", true);
  docs.on(draw); rate.on(draw); blocks.on(draw); bchg.on(draw); blockHash.on(draw);

  function cn(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(0) + "k";
    return String(Math.round(n));
  }
  function bar(label, pct, val, color) {
    return '<div style="display:flex;align-items:center;gap:8px;margin-top:6px">' +
      '<span style="flex:0 0 76px;font:11px var(--font-mono);color:var(--ink-mute)">' + label + '</span>' +
      '<div style="flex:1 1 auto;min-width:0;height:18px;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
      '<i style="display:block;height:100%;width:' + Math.max(1, pct) + '%;background:' + color + '"></i></div>' +
      '<span style="flex:0 0 62px;text-align:right;font:11px var(--font-mono)">' + val + '</span></div>';
  }

  function draw() {
    var N = docs.value * 10000;
    var changedDocs = N * rate.value / 100;
    var perDoc = blocks.value;
    var frac = blockHash.value ? bchg.value / 100 : 1;
    var changedBlocks = changedDocs * perDoc * frac;
    var full = N * perDoc;
    var save = full ? (1 - changedBlocks / full) * 100 : 0;
    var html = '<div style="padding:4px 0">';
    html += '<div style="font:11px var(--font-mono);color:var(--ink-mute)">每日需要重算的嵌入量</div>';
    html += bar("全量重建", 100, cn(full), "var(--lab-brown-1)");
    html += bar("增量重嵌", full ? changedBlocks / full * 100 : 1, cn(changedBlocks), "var(--blueprint)");
    html += '<div style="margin-top:14px;font:11px var(--font-mono);color:var(--ink-mute)">一篇文章變更後：只有內容變化的塊重嵌</div>';
    html += '<div style="display:flex;gap:3px;margin-top:6px">';
    var changedInDoc = Math.max(1, Math.round(perDoc * frac));
    for (var i = 0; i < perDoc; i++) {
      html += '<i style="flex:1 1 0;min-width:0;height:22px;border:1px solid var(--rule-soft);background:' +
        (i < changedInDoc ? "var(--blueprint)" : "var(--bg-surface)") + '"></i>';
    }
    html += '</div><div style="font:11px var(--font-mono);color:var(--ink-mute);margin-top:4px">重嵌 ' +
      changedInDoc + ' / ' + perDoc + ' 塊' + (blockHash.value ? "" : "（未按塊雜湊：整篇全重嵌）") + '</div></div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("變更文件/日", cn(changedDocs));
    k.addStat("需重嵌塊/日", cn(changedBlocks));
    k.addStat("全量重建塊/日", cn(full));
    k.addStat("節省", save.toFixed(1) + "%");
    k.note.textContent = "文件級雜湊不變就整體跳過；變了再按塊雜湊只重嵌受影響的塊。刪除與撤權另需 tombstone 和定期對賬，全量重建不是新鮮度方案。";
  }
  draw();
};
