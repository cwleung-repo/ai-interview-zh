window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var win = 32768, kk = 8, graph = true, tests = true;

  var w = k.slider("模型窗口 tokens", 8192, 131072, 32768, 8192, function (v) { return (v / 1024) + "k"; });
  var r = k.slider("检索片段 k", 0, 24, 8, 1, function (v) { return v + ""; });
  var g = k.check("符号图优先排序", true);
  var t = k.check("落盘前跑单测", true);

  function draw() {
    win = w.value; kk = r.value; graph = g.value; tests = t.value;

    var segs = [
      { n: "光标附近", tok: 1200, need: true },
      { n: "调用/被调用", tok: graph ? 1400 : 700, need: true },
      { n: "失败测试", tok: 600, need: true },
      { n: "最近编辑", tok: 500, need: true },
      { n: "检索片段", tok: kk * 420, need: kk > 0 }
    ];
    var total = segs.reduce(function (a, s) { return a + s.tok; }, 0);
    var factor = total > win ? win / total : 1;
    var kept = 0, dropped = [];
    segs.forEach(function (s) {
      s.keep = s.need && (factor === 1 || s.n !== "检索片段");
      if (!s.keep && s.need) { s.keep = false; }
    });
    // 超窗口时先从检索片段砍，再从离光标最远（最近编辑/失败测试）砍
    var budget = win, order = ["检索片段", "最近编辑", "失败测试", "调用/被调用", "光标附近"];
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
        (s.kept ? (s.tok >= 1024 ? (s.tok / 1024).toFixed(1) + "k" : s.tok) : "丢弃") + '</span></div>';
    }).join("");

    var gates = '<div style="display:flex;gap:6px;align-items:center;font:10px var(--mono);margin-top:8px">' +
      '<span style="border:1px solid var(--rule);padding:3px 6px;background:var(--bg-surface)">语法/类型检查</span>' +
      '<span style="color:var(--blueprint)">→</span>' +
      '<span style="border:1px solid ' + (tests ? "var(--blueprint)" : "var(--rule)" ) + ';padding:3px 6px;background:' + (tests ? "var(--bg-surface)" : "var(--bg)") + ';color:' + (tests ? "var(--ink)" : "var(--wrong,#b0344d)") + '">隔离分支单测</span>' +
      '<span style="color:var(--ink-mute)">' + (tests ? "失败回滚重试" : "失败直接落盘") + '</span></div>';

    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">上下文预算 ' + (win / 1024) + 'k · 已用 ' + (kept / 1024).toFixed(1) + 'k</div>' +
      rows +
      '<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' + gates + '</div>' +
      '</div>';

    k.stage.innerHTML = html;
    var escape = tests ? 0.02 : 0.06 + 0.30 + 0.28;
    k.clearStats();
    k.addStat("上下文占用", (kept / win * 100).toFixed(0) + "%");
    k.addStat("装入片段", (dropped.indexOf("检索片段") >= 0 ? 0 : kk) + " / " + kk);
    k.addStat("丢弃段", dropped.length + " 段");
    k.addStat("坏补丁漏过", (escape * 100).toFixed(0) + "%");
    k.note.textContent = "上下文按优先级拼：光标附近 → 调用图邻居 → 失败测试 → 最近编辑 → 检索片段；超窗口时从远到近丢。" +
      (graph ? " 符号图（谁定义、谁调用、被哪些测试覆盖）通常比向量更准。" : " 没有符号图，跨文件任务容易只看到调用点、看不到被调方函数体。") +
      " 编辑以 search/replace 交给服务端按原文匹配定位，不依赖行号；" +
      (tests ? " 落盘后跑相关单测，失败回滚并回灌错误。" : " 只做语法检查，逻辑错误会直接落盘。") +
      " 评估看单测通过率与建议接受率，两者背离通常说明上下文组装与真实仓库不匹配。";
  }
  w.on(draw); r.on(draw); g.on(draw); t.on(draw); draw();
};
