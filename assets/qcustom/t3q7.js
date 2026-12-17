window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var rule = k.slider("硬规则强度", 0, 100, 60, 5, function (v) { return v + "%"; });
  var desc = k.slider("工具描述覆盖", 0, 100, 70, 5, function (v) { return v + "%"; });
  var cite = k.check("要求标注来源", false);
  rule.on(draw); desc.on(draw); cite.on(draw);

  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function bar(v, color) {
    return '<div style="flex:1 1 auto;min-width:0;height:12px;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
      '<i style="display:block;height:100%;width:' + (v * 100).toFixed(0) + '%;background:' + color + '"></i></div>';
  }

  function draw() {
    var r = rule.value / 100, c = desc.value / 100, ft = cite.value ? 1 : 0;
    var buckets = [
      { name: "时效", cnt: 40, miss: clamp(0.90 - 0.65 * r - 0.25 * c), over: 0 },
      { name: "私有", cnt: 30, miss: clamp(0.95 - 0.60 * r - 0.25 * c), over: 0 },
      { name: "常识", cnt: 20, miss: 0, over: clamp(0.50 - 0.55 * r + 0.20 * ft) },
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
        (buckets[i].miss * 100).toFixed(0) + " / 过 " + (buckets[i].over * 100).toFixed(0) + '</span></div>';
    }
    var acc = (1 - missRate - overRate) * 100;
    k.stage.innerHTML = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute)">按“该调 / 不该调”四类分桶，两类错误分开统计</div>' +
      '<div style="display:flex;align-items:center;gap:6px;margin-top:6px;font:10px var(--font-mono);color:var(--ink-mute)">' +
      '<span style="flex:0 0 34px"></span><span style="flex:1">漏调用（红）</span><span style="flex:1">过度调用（棕）</span><span style="flex:0 0 74px"></span></div>' +
      rows + '</div>';
    k.clearStats();
    k.addStat("漏调用率", (missRate * 100).toFixed(1) + "%");
    k.addStat("过度调用率", (overRate * 100).toFixed(1) + "%");
    k.addStat("总体正确率", acc.toFixed(1) + "%");
    k.note.textContent = "时效、私有、精确数据必须查工具，常识可直接答。漏调用加硬规则与触发词，过度调用加直答清单与调用成本；混在一起调会互相抵消，所以分桶看两类错误。";
  }
  draw();
};
