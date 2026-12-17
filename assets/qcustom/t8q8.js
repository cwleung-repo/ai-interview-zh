window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var req = 50000, hit = 25, fail = 4, chain = true, crossTenant = false;

  var r = k.slider("日均请求", 10000, 200000, 50000, 10000, function (v) { return (v / 1000) + "k/日"; });
  var h = k.slider("语义缓存命中率", 0, 60, 25, 5, function (v) { return v + "%"; });
  var f = k.slider("主模型故障率", 0, 20, 4, 1, function (v) { return v + "%"; });
  var c = k.check("降级链完整", true);
  var x = k.check("语义缓存跨租户共享", false);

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
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">请求漏斗 · 日均 ' + (req / 1000) + 'k</div>' +
      bar("入口", req, req, "var(--blueprint)", (req / 1000) + "k") +
      bar("缓存命中", cached, req, "var(--lab-brown-1,#8a5a2b)", (Math.round(cached / 100) / 10) + "k") +
      bar("到主模型", toModel, req, "var(--blueprint)", (Math.round(toModel / 100) / 10) + "k") +
      bar("主模型故障", primaryFail, req, "var(--wrong,#b0344d)", primaryFail.toFixed(0)) +
      bar("降级接住", backupOk + smallOk, req, "var(--ink-mute)", Math.round(backupOk + smallOk) + "") +
      '<div style="margin-top:12px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' +
      bar("最终失败", escape, req, "var(--wrong,#b0344d)", escape.toFixed(1) + "/日") +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 14px;font:10px var(--mono);color:var(--ink-mute);margin-top:8px">' +
      '<span>' + (chain ? "主→备用→小模型→排队" : "只有主模型，失败即 5xx") + '</span>' +
      '<span>预算 ' + (budgetDays >= 900 ? ">900" : Math.floor(budgetDays)) + " 天耗尽</span>" +
      '<span style="color:' + (crossTenant ? "var(--wrong,#b0344d)" : "var(--ink-mute)") + '">' +
      (crossTenant ? "缓存跨租户：泄露 " + Math.round(leak) + " 次/日" : "缓存按租户隔离") + '</span></div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("到模型请求", (Math.round(toModel / 100) / 10) + "k/日");
    k.addStat("缓存省 token", (saved / 1e6).toFixed(1) + "M/日");
    k.addStat("可用性", (100 - escape / req * 100).toFixed(2) + "%");
    k.addStat("降级成功", chain ? Math.round(backupOk + smallOk) + "/日" : "0");
    k.addStat("预算可用", (budgetDays >= 900 ? ">900" : Math.floor(budgetDays)) + " 天");
    k.note.textContent = "假设每次 1.5k token、月预算 200M token 的示意账本。" +
      (crossTenant ? " 语义缓存跨租户共享会串答案——缓存键必须带租户、模型版本、权限域与模板版本。" : " 缓存键限定同租户、同模型版本、同权限域。") +
      " 降级链要预先演练：备用同档 → 小模型 → 排队，而不是直接 500；预算是硬上限，请求前预扣、结束后回填。";
  }
  r.on(draw); h.on(draw); f.on(draw); c.on(draw); x.on(draw); draw();
};
