window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q4"] = function (k) {
  k.ctrls.innerHTML = "";
  var spec = k.slider("query 具体度", 0, 100, 20, 5, function (v) { return v < 35 ? "口语短问" : v < 70 ? "半术语" : "术语精确"; });
  var hyde = k.check("HyDE 假想答案", true);
  var fuse = k.check("融合原 query（否则替换）", false);
  var exact = k.check("精确查询（错误码/型号）", false);
  var DOCS = [
    { name: "余弦=归一化点积", short: "余弦点积", v: [.9, .8, .7, .1, .05, 0] },
    { name: "向量检索入门", short: "向量入门", v: [.2, .1, .15, .9, .2, 0] },
    { name: "错误码 404 排障", short: "错误码 404", v: [0, .05, .1, .15, .05, .95] },
    { name: "口语随笔", short: "口语随笔", v: [.1, .1, .2, .5, .8, 0] }
  ];
  var H = [.85, .75, .65, .15, .1, 0];
  var W = k.W, em = W <= 420 ? 13 : 14.4;
  var subEl = k.host && k.host.querySelector(".qviz-sub");
  if (subEl) subEl.textContent = "把具体度从 20 拉到 90：D3 会往上走；勾上精确查询，D3 跳到第一；关掉 HyDE，短问题落回口语随笔 D4。";

  function tw(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) > 255 ? 1 : 0.56;
    return n * em;
  }
  function cos(a, b) { var d = 0, na = 0, nb = 0; for (var i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / (Math.sqrt(na) * Math.sqrt(nb) || 1); }

  function draw() {
    var x = spec.value / 100;
    var q = [.05 + .65 * x, .02 + .58 * x, .05 + .55 * x, .1 - .05 * x, .9 - .8 * x, 0];
    if (exact.value) q = [0, 0, 0, 0, .05, .9];
    var vec = q, label = "原 query 向量";
    if (hyde.value) {
      vec = fuse.value ? q.map(function (v, i) { return .5 * v + .5 * H[i]; }) : q.map(function (v, i) { return .15 * v + .85 * H[i]; });
      label = fuse.value ? "原 query + 假想答案融合" : "假想答案替换 query";
    }
    var scores = DOCS.map(function (d, i) { return { short: d.short, name: d.name, score: cos(vec, d.v), i: i }; })
      .sort(function (a, b) { return b.score - a.score; });
    var top = scores[0], second = scores[1], gap = top.score - second.score;

    var x0 = W <= 420 ? 86 : 96, x1 = W - (W <= 420 ? 32 : 42), pw = x1 - x0;
    function X(v) { return x0 + Math.max(0, Math.min(1, v)) * pw; }

    var svg = k.svgBox("四个文档对一个检索向量的余弦相似度排序");
    svg.appendChild(k.text(14, 26, "HyDE " + (hyde.value ? "开" : "关") + "：top-1 是 " + top.short + "（余弦 " + top.score.toFixed(2) + "）",
      { "font-size": 15, fill: "var(--ink)" }));
    svg.appendChild(k.text(14, 50, "检索向量：" + label + (exact.value ? "（精确 token 信号强）" : ""),
      { "font-size": 12, fill: "var(--ink-mute)" }));

    var defs = k.S("defs", {});
    var mk = k.S("marker", { id: "q04ar", viewBox: "0 0 12 12", refX: 10, refY: 6, markerWidth: 7, markerHeight: 7, orient: "auto" });
    mk.appendChild(k.S("path", { d: "M1 1 L11 6 L1 11 z", fill: "var(--blueprint)" }));
    defs.appendChild(mk);
    svg.appendChild(defs);

    // leader + delta annotation for the top-1 margin
    var at = "领先 " + gap.toFixed(2);
    svg.appendChild(k.text(W - 8, 74, at, { "text-anchor": "end", "font-size": 13, fill: "var(--blueprint)" }));
    svg.appendChild(k.S("line", {
      x1: Math.max(x0 + 4, W - 8 - tw(at) - 8), y1: 69,
      x2: X(top.score) - 4, y2: 97,
      stroke: "var(--blueprint)", "stroke-width": 1.2, "marker-end": "url(#q04ar)"
    }));

    svg.appendChild(k.S("line", { x1: x0, y1: 96, x2: x0, y2: 194, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    scores.forEach(function (d, i) {
      var y = 104 + i * 30, dx = X(d.score), hi = i === 0;
      svg.appendChild(k.S("line", { x1: x0, y1: y - 12, x2: x0 + 4, y2: y - 12, stroke: "var(--ink-mute)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: dx, y2: y, stroke: hi ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": hi ? 1.4 : 1 }));
      svg.appendChild(k.S("circle", {
        cx: dx, cy: y, r: hi ? 5.5 : 4.5,
        fill: hi ? "var(--blueprint)" : "none", stroke: hi ? "var(--blueprint)" : "var(--ink-mute)"
      }));
      svg.appendChild(k.text(x0 - 8, y + 4, d.short, { "text-anchor": "end", "font-size": 12, fill: "var(--ink)" }));
      var vl = d.score.toFixed(2), lx = dx + 10, anch = "start";
      if (lx + tw(vl) > W - 4) { lx = dx - 10; anch = "end"; }
      svg.appendChild(k.text(lx, y + 4, vl, { "text-anchor": anch, "font-size": 12, fill: hi ? "var(--blueprint)" : "var(--ink-mute)" }));
    });

    svg.appendChild(k.S("line", { x1: x0, y1: 214, x2: x1, y2: 214, stroke: "var(--ink-mute)", "stroke-width": 1 }));
    [0, .25, .5, .75, 1].forEach(function (t) {
      var px = X(t);
      svg.appendChild(k.S("line", { x1: px, y1: 214, x2: px, y2: 220, stroke: "var(--ink-mute)", "stroke-width": 1 }));
      svg.appendChild(k.text(px, 234, t === 0 ? "0" : t === 1 ? "1" : String(t), { "text-anchor": "middle", "font-size": 12 }));
    });
    svg.appendChild(k.text(14, 256, "余弦相似度（归一化点积，0–1）· 每行一个文档", { "font-size": 12, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("Top-1", top.name);
    k.addStat("Top-1 余弦", top.score.toFixed(2));
    k.addStat("与第二名差距", gap.toFixed(2));
    k.addStat("模式", hyde.value ? (fuse.value ? "融合" : "替换") : "原 query");
    k.note.textContent = "6 维概念向量的余弦示意，不是实测嵌入；HyDE 把短问题映射到文档式语义，精确查询会被假想内容冲淡。";
  }
  spec.on(draw); hyde.on(draw); fuse.on(draw); exact.on(draw); draw();
};
