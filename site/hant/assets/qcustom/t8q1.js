window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var win = 32768, kk = 8, graph = true, tests = true;

  var w = k.slider("模型視窗 tokens", 8192, 131072, 32768, 8192, function (v) { return (v / 1024) + "k"; });
  var r = k.slider("檢索片段 k", 0, 24, 8, 1, function (v) { return v + ""; });
  var g = k.check("符號圖優先排序", true);
  var t = k.check("落盤前跑單測", true);

  function draw() {
    win = w.value; kk = r.value; graph = g.value; tests = t.value;

    var segs = [
      { n: "游標附近", tok: 1200, need: true },
      { n: "呼叫/被呼叫", tok: graph ? 1400 : 700, need: true },
      { n: "失敗測試", tok: 600, need: true },
      { n: "最近編輯", tok: 500, need: true },
      { n: "檢索片段", tok: kk * 420, need: kk > 0 }
    ];
    var total = segs.reduce(function (a, s) { return a + s.tok; }, 0);
    var factor = total > win ? win / total : 1;
    var kept = 0, dropped = [];
    segs.forEach(function (s) {
      s.keep = s.need && (factor === 1 || s.n !== "檢索片段");
      if (!s.keep && s.need) { s.keep = false; }
    });
    // 超視窗時先從檢索片段砍，再從離游標最遠（最近編輯/失敗測試）砍
    var budget = win, order = ["檢索片段", "最近編輯", "失敗測試", "呼叫/被呼叫", "游標附近"];
    segs.forEach(function (s) { s.kept = false; });
    segs.slice().sort(function (a, b) { return order.indexOf(a.n) - order.indexOf(b.n); }).forEach(function (s) {
      if (s.need && budget >= s.tok) { s.kept = true; budget -= s.tok; }
      else if (s.need) { s.kept = false; dropped.push(s.n); }
    });
    kept = win - budget;

    var rows = segs.map(function (s) {
      var pct = s.kept ? Math.min(100, s.tok / win * 100) : 0;
      return '<div style="display:grid;grid-template-columns:78px minmax(0,1fr) 66px;gap:8px;align-items:center;height:25px">' +
        '<span style="font:10px var(--mono);color:var(--ink-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + s.n + '</span>' +
        '<div style="height:13px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden"><i style="display:block;height:100%;width:' + Math.max(s.kept ? 1.5 : 0, pct).toFixed(1) + '%;background:' +
        (s.kept ? "var(--blueprint)" : "var(--lab-brown-1,#8a5a2b)") + '"></i></div>' +
        '<span style="font:10px var(--mono);text-align:right;color:' + (s.kept ? "var(--ink)" : "var(--wrong,#b0344d)") + '">' +
        (s.kept ? (s.tok >= 1024 ? (s.tok / 1024).toFixed(1) + "k" : s.tok) : "丟棄") + '</span></div>';
    }).join("");

    var gates = '<div style="display:flex;gap:6px;align-items:center;font:10px var(--mono);margin-top:8px">' +
      '<span style="border:1px solid var(--rule);padding:3px 6px;background:var(--bg-surface)">語法/型別檢查</span>' +
      '<span style="color:var(--blueprint)">→</span>' +
      '<span style="border:1px solid ' + (tests ? "var(--blueprint)" : "var(--rule)" ) + ';padding:3px 6px;background:' + (tests ? "var(--bg-surface)" : "var(--bg)") + ';color:' + (tests ? "var(--ink)" : "var(--wrong,#b0344d)") + '">隔離分支單測</span>' +
      '<span style="color:var(--ink-mute)">' + (tests ? "失敗回滾重試" : "失敗直接落盤") + '</span></div>';

    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">上下文預算 ' + (win / 1024) + 'k · 已用 ' + (kept / 1024).toFixed(1) + 'k</div>' +
      rows +
      '<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' + gates + '</div>' +
      '</div>';

    k.stage.innerHTML = html;
    var escape = tests ? 0.02 : 0.06 + 0.30 + 0.28;
    k.clearStats();
    k.addStat("上下文佔用", (kept / win * 100).toFixed(0) + "%");
    k.addStat("裝入片段", (dropped.indexOf("檢索片段") >= 0 ? 0 : kk) + " / " + kk);
    k.addStat("丟棄段", dropped.length + " 段");
    k.addStat("壞補丁漏過", (escape * 100).toFixed(0) + "%");
    k.note.textContent = "上下文按優先順序拼：游標附近 → 呼叫圖鄰居 → 失敗測試 → 最近編輯 → 檢索片段；超視窗時從遠到近丟。" +
      (graph ? " 符號圖（誰定義、誰呼叫、被哪些測試覆蓋）通常比向量更準。" : " 沒有符號圖，跨檔案任務容易只看到呼叫點、看不到被調方函式體。") +
      " 編輯以 search/replace 交給服務端按原文匹配定位，不依賴行號；" +
      (tests ? " 落盤後跑相關單測，失敗回滾並回灌錯誤。" : " 只做語法檢查，邏輯錯誤會直接落盤。") +
      " 評估看單測透過率與建議接受率，兩者背離通常說明上下文組裝與真實倉庫不匹配。";
  }
  w.on(draw); r.on(draw); g.on(draw); t.on(draw); draw();
};
