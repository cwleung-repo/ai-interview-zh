window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var pages = 12, thr = 0.85, tableFix = true, xcheck = true;

  var pg = k.slider("單文件頁數", 2, 40, 12, 1, function (v) { return v + " 頁"; });
  var th = k.slider("自動透過閾值", 0.50, 0.99, 0.85, 0.01, function (v) { return (v * 100).toFixed(0) + "%"; });
  var tf = k.check("表格結構還原", true);
  var xc = k.check("跨欄位校驗", true);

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
      ["分發", "按模板路由", true],
      ["抽取", "schema", true],
      ["校驗", xcheck ? "跨欄位開" : "已關閉", xcheck],
      ["人審", review ? "佇列" : "空", review > 0],
      ["落庫", "結構化", true]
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
      pages + ' 頁 × 6 欄位 = ' + total + ' 個欄位 · 閾值 ' + (thr * 100).toFixed(0) + '%</div>' +
      nodeHtml +
      '<div style="margin-top:12px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' +
      row("自動落庫", auto, total, "var(--blueprint)", auto + " / " + total) +
      row("進人審", review, total, "var(--lab-brown-1,#8a5a2b)", review + " / " + total) +
      row("校驗攔截", machineCaught, total, "var(--ink-mute)", machineCaught + " 個") +
      row("漏過錯值", escaped, total, "var(--wrong,#b0344d)", escaped + " 個") +
      '</div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:8px">錯值 ' + wrong + ' 個/份（表格缺陷 ' + (tableFix ? "已還原" : "未還原") + '）· 人審修正 ' + humanFixed + ' 個</div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("自動透過率", (auto / total * 100).toFixed(0) + "%");
    k.addStat("人審欄位/份", (review / pages).toFixed(1));
    k.addStat("漏錯率", auto ? (escaped / auto * 100).toFixed(2) + "%" : "—");
    k.addStat("校驗攔截/份", (machineCaught / pages).toFixed(1));
    k.addStat("錯值/份", (wrong / pages).toFixed(2));
    k.note.textContent = "每頁 6 個欄位、置信度與錯值分佈為示意：閾值調高，人審佇列變長；閾值調低，錯值直接出門。" +
      (tableFix ? "表格結構還原讓單元格與合計校驗可用。" : "沒有表格結構，OCR 文字丟掉行列關係，合計校驗也無從做起。") +
      " 校驗是第二道閘，它只能攔住能被規則表達的錯誤。";
  }
  pg.on(draw); th.on(draw); tf.on(draw); xc.on(draw); draw();
};
