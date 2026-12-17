window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var K = 4, specific = false;
  var ks = k.slider("长文档主题数 K", 1, 5, 4, 1, function (v) { return v; });
  var ck = k.check("查询带限定词", false);

  var ANG = [0, 25, 50, 75, 100, 125].map(function (d) { return d * Math.PI / 180; });
  function unit(i) { return [Math.cos(ANG[i]), Math.sin(ANG[i])]; }
  function normalize(v) {
    var m = Math.sqrt(v[0] * v[0] + v[1] * v[1]) || 1;
    return [v[0] / m, v[1] / m];
  }
  function meanTopics(list) {
    var s = [0, 0];
    list.forEach(function (i) { s[0] += unit(i)[0]; s[1] += unit(i)[1]; });
    return normalize(s);
  }
  function cos(a, b) { return a[0] * b[0] + a[1] * b[1]; }

  function draw() {
    K = ks.value; specific = ck.value;
    var topics = [];
    for (var i = 0; i < 6; i++) topics.push(unit(i));
    var grand = meanTopics([0, 1, 2, 3, 4, 5]);
    var q = specific ? unit(0) : normalize([0.35 * unit(0)[0] + 0.65 * grand[0], 0.35 * unit(0)[1] + 0.65 * grand[1]]);
    var docs = [
      { id: "A", name: "单主题文档", list: [0] },
      { id: "B", name: "长文档池化", list: Array.apply(null, { length: K }).map(function (_, j) { return j; }) },
      { id: "C", name: "两主题文档", list: [2, 3] },
      { id: "D", name: "三主题文档", list: [3, 4, 5] },
      { id: "E", name: "邻近主题文档", list: [1] }
    ];
    var scored = docs.map(function (d) {
      return { d: d, sim: cos(q, meanTopics(d.list)), rel: d.list.length === 1 && d.list[0] === 0 };
    }).sort(function (a, b) { return b.sim - a.sim; });
    var top = scored[0];
    var bestRel = scored.filter(function (s) { return s.rel; })[0];
    var max = Math.max(0.001, top.sim);

    var html = '<div style="font:11px var(--mono);color:var(--muted);margin-bottom:8px">查询「' +
      (specific ? "退款政策（中国区）" : "退款政策") + '」的检索排名；向量距离近 ≠ 语义相关。</div>';
    scored.forEach(function (s) {
      var pct = (s.sim * 100).toFixed(1);
      var color = top.d.id === s.d.id ? (s.rel ? "var(--blueprint)" : "var(--lab-brown-1,#8a5a2b)") : (s.rel ? "var(--blueprint)" : "var(--rule-strong)");
      html += '<div style="display:grid;grid-template-columns:88px minmax(0,1fr) 48px;gap:8px;align-items:center;min-height:30px">' +
        '<span style="font:11px var(--mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + s.d.id + " · " + s.d.name + '</span>' +
        '<span style="display:block;height:12px;background:var(--bg-surface);border:1px solid var(--rule-soft);min-width:0">' +
        '<i style="display:block;height:100%;width:' + Math.max(2, s.sim / max * 100).toFixed(1) + '%;background:' + color + '"></i></span>' +
        '<b style="font:11px var(--mono);text-align:right">' + pct + '%</b></div>' +
        (s.d.id === "B" ? '<div style="font:10px var(--mono);color:var(--muted);margin:-3px 0 4px 96px">覆盖 ' + K + ' 个主题 → 平均成一个向量</div>' : "");
    });
    html += '<div style="margin-top:8px;font:11px var(--mono);color:' + (top.rel ? "var(--ink-soft)" : "var(--wrong,#b0344d)") + '">' +
      (top.rel ? "Top-1 相关：限定词把查询拉回了目标主题。" : "Top-1 是近邻但无关的长文档：典型的语义漂移。") + '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("Top-1", top.d.id + " / " + (top.sim * 100).toFixed(1) + "%");
    k.addStat("Top-1 相关", top.rel ? "是" : "否");
    k.addStat("漂移分", (bestRel ? ((top.sim - bestRel.sim) * 100).toFixed(1) : "0") + " pp");
    k.addStat("K", K + " 主题");
    k.note.textContent = "示意向量：6 个主题锚点，长文档取覆盖主题的平均向量；查询缺限定词时落向泛主题中心，于是「近但无关」。检测靠困难负样本与分桶召回。";
  }
  ks.on(draw); ck.on(draw); draw();
};
