window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var rate = 5, cap = 10, load = 8, cost = false, prefetch = false;

  var r = k.slider("补充速率 r", 1, 30, 5, 1, function (v) { return v + "/s"; });
  var c = k.slider("桶容量 C", 1, 40, 10, 1, function (v) { return v + ""; });
  var l = k.slider("请求速率 λ", 2, 40, 8, 1, function (v) { return v + "/s"; });
  var w = k.check("cost 按 token 计", false);
  var p = k.check("本地预取令牌", false);

  function draw() {
    rate = r.value; cap = c.value; load = l.value; cost = w.value; prefetch = p.value;

    var tokens = cap, served = 0, rejected = 0, maxBurst = 0, run = 0, peak = cap, trace = [];
    var unit = cost ? 3 : 1; // 示意：长请求平均 3 个 token 当量
    for (var s = 0; s < 30; s++) {
      tokens = Math.min(cap, tokens + rate);
      var granted = 0;
      for (var q = 0; q < load; q++) {
        if (tokens >= unit) { tokens -= unit; granted++; served++; }
        else { rejected++; }
      }
      if (granted >= load) { run++; maxBurst = Math.max(maxBurst, run); } else run = 0;
      peak = Math.max(peak, tokens);
      trace.push(Math.round(tokens * 10) / 10);
    }

    var bars = trace.map(function (v) {
      var hh = Math.max(2, Math.round(v / Math.max(1, cap) * 46));
      return '<div style="flex:1 1 0;min-width:3px;display:flex;align-items:flex-end;height:48px"><i style="display:block;width:100%;height:' +
        hh + 'px;background:' + (v < unit ? "var(--lab-brown-1,#8a5a2b)" : "var(--blueprint)") + '"></i></div>';
    }).join("");

    var passPct = served / (served + rejected) * 100;
    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:4px">桶内 token（30 秒，棕=不够本次请求）</div>' +
      '<div style="display:flex;gap:2px;align-items:flex-end;height:50px;border-bottom:1px solid var(--rule-soft)">' + bars + '</div>' +
      '<div style="display:grid;grid-template-columns:74px minmax(0,1fr) 76px;gap:8px;align-items:center;height:27px;margin-top:8px">' +
      '<span style="font:11px var(--mono);color:var(--ink-mute)">通过</span>' +
      '<div style="height:14px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden"><i style="display:block;height:100%;width:' + Math.max(1, passPct).toFixed(1) + '%;background:var(--blueprint)"></i></div>' +
      '<span style="font:11px var(--mono);text-align:right">' + passPct.toFixed(1) + '%</span></div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:8px">C=' + cap + ' · r=' + rate + '/s · λ=' + load + '/s · 单请求 cost=' + unit + ' token 当量' +
      (p ? ' · 本地预取 1/8 往返' : ' · 每请求 1 次 Redis 往返') + '</div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("通过率", passPct.toFixed(1) + "%");
    k.addStat("拒绝", rejected + "/30s");
    k.addStat("最长突发", maxBurst + " 秒");
    k.addStat("稳态余量", (rate - load * unit >= 0 ? "+" : "") + (rate - load * unit) + " tok/s");
    k.addStat("Redis 往返", (prefetch ? Math.round(load * 30 / 8) : load * 30) + "/30s");
    k.note.textContent = "按时间差补桶、取 min(C, tokens) 再扣减；容量与速率分离才允许突发，固定窗口在边界会放过双倍流量。" +
      (cost ? " cost 按 token 计，长上下文不会被当成一次短问答。" : " cost 按请求数计，一个超长上下文和一次短问答同等计价，限额与成本脱钩。") +
      " 分布式版把 tokens/last_ts 放同一个 Redis hash，用 Lua 原子补桶；时间在脚本内取 TIME，key 设 TTL，先定好 fail-open 还是 fail-closed。";
  }
  r.on(draw); c.on(draw); l.on(draw); w.on(draw); p.on(draw); draw();
};
