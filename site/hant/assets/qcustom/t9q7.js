window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var NT = 48, LAT = 200;
  var n = k.slider("併發 Semaphore", 1, 12, 4, 1, function (v) { return "N=" + v; });
  var pr = k.slider("可重試錯誤率", 0, 40, 10, 1, function (v) { return v + "%"; });
  var jit = k.check("抖動 random(0.5,1.5)", true);
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function draw() {
    var N = n.value, p = pr.value / 100, withJitter = jit.value;
    var lanes = [], i, w;
    for (w = 0; w < N; w++) lanes.push({ t: 0, segs: [] });
    var retries = [], attemptsTotal = 0, failed = 0, maxT = 0;
    for (i = 0; i < NT; i++) {
      var li = 0;
      for (w = 1; w < N; w++) if (lanes[w].t < lanes[li].t) li = w;
      var L = lanes[li], r = rng(i * 197 + 13), t0 = L.t, done = false;
      for (var a = 0; a < 5; a++) {
        attemptsTotal++;
        L.segs.push({ t0: t0, t1: t0 + LAT, type: "call" });
        t0 += LAT;
        var bad = a < 4 && r() < p;
        if (!bad) { done = true; break; }
        var wait = Math.min(30, Math.pow(2, a)) * (withJitter ? (0.5 + r()) : 1) * 1000;
        retries.push(t0 / 1000);
        L.segs.push({ t0: t0, t1: t0 + wait, type: "wait" });
        t0 += wait;
      }
      if (!done) { failed++; L.segs[L.segs.length - 1].type = "fail"; }
      L.t = t0; if (t0 > maxT) maxT = t0;
    }
    var bucket = {}, peak = 0;
    retries.forEach(function (t) { var b = Math.floor(t / 0.5); bucket[b] = (bucket[b] || 0) + 1; if (bucket[b] > peak) peak = bucket[b]; });
    var makespan = maxT / 1000, thr = NT / makespan;
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">48 個任務排隊 · 每次呼叫 200ms · 最多 5 次嘗試</div>';
    for (w = 0; w < N; w++) {
      html += '<div style="display:flex;align-items:center;gap:6px;margin:3px 0"><span style="flex:0 0 18px;font:11px var(--font-mono);color:var(--ink-mute)">' + (w + 1) + '</span><div style="position:relative;flex:1 1 auto;min-width:0;height:10px;border:1px solid var(--rule-soft);background:var(--bg-surface)">';
      lanes[w].segs.forEach(function (sg) {
        var l = sg.t0 / maxT * 100, wd = Math.max(0.5, (sg.t1 - sg.t0) / maxT * 100);
        var col = sg.type === "call" ? "var(--blueprint)" : sg.type === "wait" ? "var(--lab-brown-2)" : "var(--wrong)";
        html += '<i style="position:absolute;top:0;bottom:0;left:' + l.toFixed(2) + '%;width:' + wd.toFixed(2) + '%;background:' + col + '"></i>';
      });
      html += '</div></div>';
    }
    html += '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-top:6px">0 — ' + makespan.toFixed(1) + ' s · 藍=呼叫，棕=退避等待，紅=放棄</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("總耗時", makespan.toFixed(2) + " s");
    k.addStat("吞吐", thr.toFixed(1) + " 任務/s");
    k.addStat("重試次數", retries.length);
    k.addStat("峰值同刻重試", peak);
    k.addStat("失敗任務", failed);
    k.note.textContent = "sleep = min(30, 1·2^n) × random(0.5,1.5)，只重試可重試錯誤；Semaphore 限同時在途，佇列有界形成背壓。";
  }
  n.on(draw); pr.on(draw); jit.on(draw); draw();
};
