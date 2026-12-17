window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var rate = 5, cap = 10, load = 8, cost = false, prefetch = false;

  var r = k.slider("補充速率 r", 1, 30, 5, 1, function (v) { return v + "/s"; });
  var c = k.slider("桶容量 C", 1, 40, 10, 1, function (v) { return v + ""; });
  var l = k.slider("請求速率 λ", 2, 40, 8, 1, function (v) { return v + "/s"; });
  var w = k.check("cost 按 token 計", false);
  var p = k.check("本地預取令牌", false);

  function draw() {
    rate = r.value; cap = c.value; load = l.value; cost = w.value; prefetch = p.value;

    var tokens = cap, served = 0, rejected = 0, maxBurst = 0, run = 0, peak = cap, trace = [];
    var unit = cost ? 3 : 1; // 示意：長請求平均 3 個 token 當量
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
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:4px">桶內 token（30 秒，棕=不夠本次請求）</div>' +
      '<div style="display:flex;gap:2px;align-items:flex-end;height:50px;border-bottom:1px solid var(--rule-soft)">' + bars + '</div>' +
      '<div style="display:grid;grid-template-columns:74px minmax(0,1fr) 76px;gap:8px;align-items:center;height:27px;margin-top:8px">' +
      '<span style="font:11px var(--mono);color:var(--ink-mute)">透過</span>' +
      '<div style="height:14px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden"><i style="display:block;height:100%;width:' + Math.max(1, passPct).toFixed(1) + '%;background:var(--blueprint)"></i></div>' +
      '<span style="font:11px var(--mono);text-align:right">' + passPct.toFixed(1) + '%</span></div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:8px">C=' + cap + ' · r=' + rate + '/s · λ=' + load + '/s · 單請求 cost=' + unit + ' token 當量' +
      (p ? ' · 本地預取 1/8 往返' : ' · 每請求 1 次 Redis 往返') + '</div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("透過率", passPct.toFixed(1) + "%");
    k.addStat("拒絕", rejected + "/30s");
    k.addStat("最長突發", maxBurst + " 秒");
    k.addStat("穩態餘量", (rate - load * unit >= 0 ? "+" : "") + (rate - load * unit) + " tok/s");
    k.addStat("Redis 往返", (prefetch ? Math.round(load * 30 / 8) : load * 30) + "/30s");
    k.note.textContent = "按時間差補桶、取 min(C, tokens) 再扣減；容量與速率分離才允許突發，固定視窗在邊界會放過雙倍流量。" +
      (cost ? " cost 按 token 計，長上下文不會被當成一次短問答。" : " cost 按請求數計，一個超長上下文和一次短問答同等計價，限額與成本脫鉤。") +
      " 分散式版把 tokens/last_ts 放同一個 Redis hash，用 Lua 原子補桶；時間在指令碼內取 TIME，key 設 TTL，先定好 fail-open 還是 fail-closed。";
  }
  r.on(draw); c.on(draw); l.on(draw); w.on(draw); p.on(draw); draw();
};
