window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var rule = k.slider("硬規則強度", 0, 100, 60, 5, function (v) { return v + "%"; });
  var desc = k.slider("工具描述覆蓋", 0, 100, 70, 5, function (v) { return v + "%"; });
  var cite = k.check("要求標註來源", false);
  rule.on(draw); desc.on(draw); cite.on(draw);

  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function bar(v, color) {
    return '<div style="flex:1 1 auto;min-width:0;height:12px;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
      '<i style="display:block;height:100%;width:' + (v * 100).toFixed(0) + '%;background:' + color + '"></i></div>';
  }

  function draw() {
    var r = rule.value / 100, c = desc.value / 100, ft = cite.value ? 1 : 0;
    var buckets = [
      { name: "時效", cnt: 40, miss: clamp(0.90 - 0.65 * r - 0.25 * c), over: 0 },
      { name: "私有", cnt: 30, miss: clamp(0.95 - 0.60 * r - 0.25 * c), over: 0 },
      { name: "常識", cnt: 20, miss: 0, over: clamp(0.50 - 0.55 * r + 0.20 * ft) },
      { name: "模糊", cnt: 10, miss: clamp(0.45 - 0.35 * r), over: clamp(0.45 - 0.35 * r) }
    ];
    var missRate = 0, overRate = 0, rows = "", i;
    for (i = 0; i < buckets.length; i++) {
      missRate += buckets[i].cnt * buckets[i].miss / 100;
      overRate += buckets[i].cnt * buckets[i].over / 100;
      rows += '<div style="display:flex;align-items:center;gap:6px;margin-top:7px">' +
        '<span style="flex:0 0 34px;font:11px var(--font-mono);color:var(--ink)">' + buckets[i].name + '</span>' +
        bar(buckets[i].miss, "var(--wrong, #b0344d)") +
        bar(buckets[i].over, "var(--lab-brown-1)") +
        '<span style="flex:0 0 74px;text-align:right;font:11px var(--font-mono);color:var(--ink-mute)">漏 ' +
        (buckets[i].miss * 100).toFixed(0) + " / 過 " + (buckets[i].over * 100).toFixed(0) + '</span></div>';
    }
    var acc = (1 - missRate - overRate) * 100;
    k.stage.innerHTML = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute)">按“該調 / 不該調”四類分桶，兩類錯誤分開統計</div>' +
      '<div style="display:flex;align-items:center;gap:6px;margin-top:6px;font:10px var(--font-mono);color:var(--ink-mute)">' +
      '<span style="flex:0 0 34px"></span><span style="flex:1">漏呼叫（紅）</span><span style="flex:1">過度呼叫（棕）</span><span style="flex:0 0 74px"></span></div>' +
      rows + '</div>';
    k.clearStats();
    k.addStat("漏呼叫率", (missRate * 100).toFixed(1) + "%");
    k.addStat("過度呼叫率", (overRate * 100).toFixed(1) + "%");
    k.addStat("總體正確率", acc.toFixed(1) + "%");
    k.note.textContent = "時效、私有、精確資料必須查工具，常識可直接答。漏呼叫加硬規則與觸發詞，過度呼叫加直答清單與呼叫成本；混在一起調會互相抵消，所以分桶看兩類錯誤。";
  }
  draw();
};
