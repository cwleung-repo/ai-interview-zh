window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var pages = 12, thr = 0.85, tableFix = true, xcheck = true;

  var pg = k.slider("单文档页数", 2, 40, 12, 1, function (v) { return v + " 页"; });
  var th = k.slider("自动通过阈值", 0.50, 0.99, 0.85, 0.01, function (v) { return (v * 100).toFixed(0) + "%"; });
  var tf = k.check("表格结构还原", true);
  var xc = k.check("跨字段校验", true);

  function rnd(i) {
    var s = (i * 1103515245 + 12345) >>> 0;
    s = (s ^ (s >>> 15)) >>> 0;
    return ((s >>> 8) % 10000) / 10000;
  }

  function row(label, count, total, color, text) {
    var pct = total ? Math.max(1.5, count / total * 100) : 0;
    return '<div style="display:grid;grid-template-columns:minmax(48px,64px) minmax(0,1fr) minmax(48px,74px);gap:8px;align-items:center;min-height:26px;min-width:0;max-width:100%">' +
      '<span style="font:11px var(--mono);color:var(--ink-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0">' + label + '</span>' +
      '<div style="height:14px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden;min-width:0"><i style="display:block;height:100%;width:' + pct.toFixed(2) + '%;background:' + color + '"></i></div>' +
      '<span style="font:11px var(--mono);color:var(--ink);text-align:right;min-width:0;overflow-wrap:anywhere;line-height:1.15">' + text + '</span></div>';
  }

  function draw() {
    pages = pg.value; thr = th.value; tableFix = tf.value; xcheck = xc.value;

    var perPage = 6, total = pages * perPage;
    var auto = 0, review = 0, wrong = 0, machineCaught = 0, escaped = 0, humanFixed = 0, wrongAuto = 0;
    var catchRate = xcheck ? (tableFix ? 0.55 : 0.35) : 0;

    for (var i = 0; i < total; i++) {
      var isTable = (i % 3 === 1);
      var conf = 0.55 + 0.45 * Math.sqrt(rnd(i * 3 + 1));
      var pWrong = 0.06 * Math.exp(-5.2 * (conf - 0.82));
      if (isTable && !tableFix) pWrong *= 2.6;
      var bad = rnd(i * 7 + 5) < pWrong;
      if (bad) wrong++;
      if (conf >= thr) {
        auto++;
        if (bad) {
          wrongAuto++;
          if (rnd(i * 11 + 9) < catchRate) machineCaught++;
          else escaped++;
        }
      } else {
        review++;
        if (bad) humanFixed++;
      }
    }

    var nodes = [
      ["解析", "版面+OCR", true],
      ["分发", "按模板路由", true],
      ["抽取", "schema", true],
      ["校验", xcheck ? "跨字段开" : "已关闭", xcheck],
      ["人审", review ? "队列" : "空", review > 0],
      ["落库", "结构化", true]
    ];
    var nodeHtml = '<div style="display:flex;gap:4px;align-items:stretch">';
    nodes.forEach(function (n, i) {
      nodeHtml += '<div style="flex:1 1 0;min-width:0;border:1px solid var(--rule);border-top:3px solid ' +
        (n[2] ? "var(--blueprint)" : "var(--ink-mute)") + ';background:' + (n[2] ? "var(--bg-surface)" : "rgba(0,0,0,.03)") +
        ';padding:5px 4px;text-align:center">' +
        '<div style="font:11px var(--mono);color:var(--ink);white-space:nowrap;overflow:hidden">' + n[0] + '</div>' +
        '<div style="font:9px var(--mono);color:var(--ink-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + n[1] + '</div></div>';
    });
    nodeHtml += '</div>';

    var html = '<div style="padding:2px 0 0;min-width:0;max-width:100%;box-sizing:border-box">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">' +
      pages + ' 页 × 6 字段 = ' + total + ' 个字段 · 阈值 ' + (thr * 100).toFixed(0) + '%</div>' +
      nodeHtml +
      '<div style="margin-top:12px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' +
      row("自动落库", auto, total, "var(--blueprint)", auto + " / " + total) +
      row("进人审", review, total, "var(--lab-brown-1,#8a5a2b)", review + " / " + total) +
      row("校验拦截", machineCaught, total, "var(--ink-mute)", machineCaught + " 个") +
      row("漏过错值", escaped, total, "var(--wrong,#b0344d)", escaped + " 个") +
      '</div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:8px">错值 ' + wrong + ' 个/份（表格缺陷 ' + (tableFix ? "已还原" : "未还原") + '）· 人审修正 ' + humanFixed + ' 个</div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("自动通过率", (auto / total * 100).toFixed(0) + "%");
    k.addStat("人审字段/份", (review / pages).toFixed(1));
    k.addStat("漏错率", auto ? (escaped / auto * 100).toFixed(2) + "%" : "—");
    k.addStat("校验拦截/份", (machineCaught / pages).toFixed(1));
    k.addStat("错值/份", (wrong / pages).toFixed(2));
    k.note.textContent = "每页 6 个字段、置信度与错值分布为示意：阈值调高，人审队列变长；阈值调低，错值直接出门。" +
      (tableFix ? "表格结构还原让单元格与合计校验可用。" : "没有表格结构，OCR 文本丢掉行列关系，合计校验也无从做起。") +
      " 校验是第二道闸，它只能拦住能被规则表达的错误。";
  }
  pg.on(draw); th.on(draw); tf.on(draw); xc.on(draw); draw();
};
