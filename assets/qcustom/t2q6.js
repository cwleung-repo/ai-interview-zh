window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var K = 4, specific = false;
  var kl = k.E("label");
  kl.appendChild(k.E("span", "", "长文档主题数 K"));
  var kb = k.E("div", "qviz-presets");
  [1, 3, 4, 5].forEach(function (v) {
    var b = k.E("button", "", String(v)); b.type = "button";
    b.setAttribute("aria-pressed", v === K ? "true" : "false");
    b.addEventListener("click", function () { K = v; draw(); });
    kb.appendChild(b);
  });
  kl.appendChild(kb);
  k.ctrls.appendChild(kl);
  var ck = k.check("查询带限定词", false);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点 K 预设或勾选限定词，看长文档池化向量怎样升到 Top-1；不需要拖滑块。";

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
    specific = ck.value;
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

    var W = 600, H = 300, x0 = 150, x1 = 530, topY = 70, rowH = 34;
    var pctScale = function (p) { return x0 + (p / 100) * (x1 - x0); };
    var svg = k.svgBox("同一条 query，长文档池化后排到 Top-1");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, (top.rel ? "限定词生效：" : "缺少限定词：") + top.d.name + " 以 " + (top.sim * 100).toFixed(1) + "% 排到 Top-1", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "cosine 相似度（0–100%；五个文档，Top-1 高亮）", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 25, 50, 75, 100].forEach(function (t) {
      var x = pctScale(t);
      svg.appendChild(k.S("line", { x1: x, y1: topY - 10, x2: x, y2: topY + rowH * 5 + 4, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: topY + rowH * 5 + 4, x2: x, y2: topY + rowH * 5 + 9, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, topY + rowH * 5 + 24, t + "%", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: topY + rowH * 5 + 4, x2: x1, y2: topY + rowH * 5 + 4, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, topY + rowH * 5 + 40, "余弦相似度", { "font-size": 10, fill: "var(--ink-mute)" }));

    scored.forEach(function (s, i) {
      var y = topY + i * rowH;
      var isTop = top.d.id === s.d.id;
      var col = isTop ? (s.rel ? "var(--blueprint)" : "var(--lab-brown-1)") : (s.rel ? "var(--blueprint)" : "var(--ink-mute)");
      svg.appendChild(k.text(8, y + 16, s.d.id + " · " + s.d.name, { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y + 3, width: Math.max(2, pctScale(s.sim * 100) - x0), height: 17, fill: col, opacity: isTop ? 1 : 0.55 }));
      svg.appendChild(k.text(Math.min(x1 - 4, pctScale(s.sim * 100) + 6), y + 16, (s.sim * 100).toFixed(1) + "%", { "text-anchor": pctScale(s.sim * 100) > x1 - 50 ? "end" : "start", "font-size": 11, "font-weight": 700, fill: col }));
    });

    var tx = pctScale(top.sim * 100) - 4, ty = topY + 16;
    svg.appendChild(k.S("line", { x1: tx, y1: ty - 11, x2: tx, y2: ty - 24, stroke: "var(--blueprint)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(tx, ty - 29, top.rel ? "相关" : "近但无关", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: top.rel ? "var(--blueprint)" : "var(--wrong,#b0344d)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("Top-1", top.d.id + " / " + (top.sim * 100).toFixed(1) + "%");
    k.addStat("Top-1 相关", top.rel ? "是" : "否");
    k.addStat("漂移分", (bestRel ? ((top.sim - bestRel.sim) * 100).toFixed(1) : "0") + " pp");
    k.addStat("K", K + " 主题");
    k.note.textContent = "示意向量：6 个主题锚点，长文档取覆盖主题的平均向量；查询缺限定词时落向泛主题中心，于是「近但无关」。检测靠困难负样本与分桶召回。";
  }
  ck.on(draw); draw();
};
