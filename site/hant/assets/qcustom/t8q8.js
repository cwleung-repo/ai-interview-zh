window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var req = 50000, hit = 25, fail = 4, chain = true, crossTenant = false;

  var r = k.slider("日均請求", 10000, 200000, 50000, 10000, function (v) { return (v / 1000) + "k/日"; });
  var h = k.slider("語義快取命中率", 0, 60, 25, 5, function (v) { return v + "%"; });
  var f = k.slider("主模型故障率", 0, 20, 4, 1, function (v) { return v + "%"; });
  var c = k.check("降級鏈完整", true);
  var x = k.check("語義快取跨租戶共享", false);

  function bar(label, val, max, color, text) {
    var pct = max ? Math.max(0.8, val / max * 100) : 0;
    return '<div style="display:grid;grid-template-columns:74px minmax(0,1fr) 84px;gap:8px;align-items:center;height:27px">' +
      '<span style="font:11px var(--mono);color:var(--ink-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + label + '</span>' +
      '<div style="height:14px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden"><i style="display:block;height:100%;width:' + pct.toFixed(2) + '%;background:' + color + '"></i></div>' +
      '<span style="font:11px var(--mono);color:var(--ink);text-align:right;white-space:nowrap">' + text + '</span></div>';
  }

  function draw() {
    req = r.value; hit = h.value; fail = f.value; chain = c.value; crossTenant = x.value;

    var cached = req * hit / 100;
    var toModel = req - cached;
    var primaryFail = toModel * fail / 100;
    var escape = chain ? toModel * (fail / 100) * 0.045 : primaryFail;
    var backupOk = chain ? primaryFail * 0.85 : 0;
    var smallOk = chain ? primaryFail * 0.15 * 0.70 : 0;
    var tokens = toModel * 1500;              // 示意：每次 1.5k token（1.2k 入 + 0.3k 出）
    var saved = cached * 1500;
    var budgetDays = 200e6 / tokens;
    var leak = crossTenant ? cached * 0.3 : 0;

    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">請求漏斗 · 日均 ' + (req / 1000) + 'k</div>' +
      bar("入口", req, req, "var(--blueprint)", (req / 1000) + "k") +
      bar("快取命中", cached, req, "var(--lab-brown-1,#8a5a2b)", (Math.round(cached / 100) / 10) + "k") +
      bar("到主模型", toModel, req, "var(--blueprint)", (Math.round(toModel / 100) / 10) + "k") +
      bar("主模型故障", primaryFail, req, "var(--wrong,#b0344d)", primaryFail.toFixed(0)) +
      bar("降級接住", backupOk + smallOk, req, "var(--ink-mute)", Math.round(backupOk + smallOk) + "") +
      '<div style="margin-top:12px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' +
      bar("最終失敗", escape, req, "var(--wrong,#b0344d)", escape.toFixed(1) + "/日") +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 14px;font:10px var(--mono);color:var(--ink-mute);margin-top:8px">' +
      '<span>' + (chain ? "主→備用→小模型→排隊" : "只有主模型，失敗即 5xx") + '</span>' +
      '<span>預算 ' + (budgetDays >= 900 ? ">900" : Math.floor(budgetDays)) + " 天耗盡</span>" +
      '<span style="color:' + (crossTenant ? "var(--wrong,#b0344d)" : "var(--ink-mute)") + '">' +
      (crossTenant ? "快取跨租戶：洩露 " + Math.round(leak) + " 次/日" : "快取按租戶隔離") + '</span></div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("到模型請求", (Math.round(toModel / 100) / 10) + "k/日");
    k.addStat("快取省 token", (saved / 1e6).toFixed(1) + "M/日");
    k.addStat("可用性", (100 - escape / req * 100).toFixed(2) + "%");
    k.addStat("降級成功", chain ? Math.round(backupOk + smallOk) + "/日" : "0");
    k.addStat("預算可用", (budgetDays >= 900 ? ">900" : Math.floor(budgetDays)) + " 天");
    k.note.textContent = "假設每次 1.5k token、月預算 200M token 的示意賬本。" +
      (crossTenant ? " 語義快取跨租戶共享會串答案——快取鍵必須帶租戶、模型版本、權限域與模板版本。" : " 快取鍵限定同租戶、同模型版本、同權限域。") +
      " 降級鏈要預先演練：備用同檔 → 小模型 → 排隊，而不是直接 500；預算是硬上限，請求前預扣、結束後回填。";
  }
  r.on(draw); h.on(draw); f.on(draw); c.on(draw); x.on(draw); draw();
};
