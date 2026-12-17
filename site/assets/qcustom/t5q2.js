window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var recall = k.slider("检索 recall", 40, 100, 82, 2, function (v) { return v + "%"; });
  var thr = k.slider("蕴含阈值", 0.3, 0.9, 0.55, 0.05, function (v) { return v.toFixed(2); });
  var claimLevel = k.check("claim 级拆分", true);
  recall.on(draw); thr.on(draw); claimLevel.on(draw);

  var claims = [];
  var seed = 20261217 >>> 0;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  for (var i = 0; i < 24; i++) claims.push({ g: 0.1 + 0.85 * rnd(), id: i });

  function draw() {
    var rec = recall.value / 100, t = thr.value;
    var supported = 0, contradicted = 0, unverified = 0;
    claims.forEach(function (c) {
      c.status = "unverified";
      if (c.g < rec) { if (c.g >= t) { c.status = "supported"; supported++; } else { c.status = "contradicted"; contradicted++; } }
      else unverified++;
    });
    var shownS = supported, shownC = contradicted, shownU = unverified;
    if (!claimLevel.value) {
      // 句子级：6 句各 4 claim，只要有一句被支持就整句算支持
      shownS = 0; shownC = 0; shownU = 0;
      for (var s = 0; s < 6; s++) {
        var any = false, nC = 0, nU = 0;
        for (var j = 0; j < 4; j++) {
          var st = claims[s * 4 + j].status;
          if (st === "supported") any = true;
          if (st === "contradicted") nC++;
          if (st === "unverified") nU++;
        }
        if (any) shownS += 4; else if (nC) { shownC += 4 - nU; shownU += nU; } else shownU += 4;
      }
    }
    var total = shownS + shownC + shownU;
    var faith = (shownS + shownC) ? shownS / (shownS + shownC) : 0;
    var unsup = 1 - shownS / total;

    var svg = k.svgBox("24 条 claim 的幻觉判定：" + shownS + " 支持、" + shownC + " 矛盾、" + shownU + " 无证据");
    svg.appendChild(k.text(20, 26, "24 条原子 claim · 检索 recall " + recall.value + "% · 阈值 " + t.toFixed(2), { "font-size": 11, fill: "var(--ink)" }));
    var cols = 6, rows = 4, gap = 5, cw = (k.W - 40 - gap * (cols - 1)) / cols, ch = 26, gy = 44;
    claims.forEach(function (c, idx) {
      var cx = 20 + (idx % cols) * (cw + gap), cy = gy + Math.floor(idx / cols) * (ch + gap);
      var fill = c.status === "supported" ? "var(--blueprint)" : c.status === "contradicted" ? "var(--wrong, #b0344d)" : "var(--bg-surface)";
      svg.appendChild(k.S("rect", { x: cx, y: cy, width: cw, height: ch, fill: fill, stroke: c.status === "unverified" ? "var(--rule)" : "var(--ink)" }));
      svg.appendChild(k.text(cx + cw / 2, cy + 18, String(idx + 1), { "text-anchor": "middle", "font-size": 10, fill: c.status === "unverified" ? "var(--ink-mute)" : "#fff" }));
    });

    var bx = 20, by = 208, bw = k.W - 40, seg = [[shownS, "var(--blueprint)"], [shownC, "var(--wrong, #b0344d)"], [shownU, "var(--bg-surface)"]];
    var xx = bx;
    seg.forEach(function (s) {
      var w = bw * s[0] / total;
      svg.appendChild(k.S("rect", { x: xx, y: by, width: Math.max(0, w), height: 24, fill: s[1], stroke: "var(--rule-soft)" }));
      xx += w;
    });
    svg.appendChild(k.text(20, 252, "忠实度 " + (faith * 100).toFixed(0) + "% · 无支撑 " + (unsup * 100).toFixed(0) + "%", { "font-size": 13, "font-weight": "700", fill: "var(--ink)" }));
    svg.appendChild(k.text(20, 274, claimLevel.value ? "判定粒度：claim（可定位到引用）" : "判定粒度：句子（半对句子被整句放过）", { "font-size": 11 }));
    k.show(svg);

    k.clearStats();
    k.addStat("忠实度", (faith * 100).toFixed(1) + "%");
    k.addStat("无支撑主张率", (unsup * 100).toFixed(1) + "%");
    k.addStat("矛盾 claim", shownC + "/24");
    k.addStat("无证据 claim", shownU + "/24");
    k.addStat("门禁", faith >= 0.9 && shownU <= 2 ? "通过" : "不通过");
    k.note.textContent = "忠实度只算有证据的 claim；检索没召回的回答可以很忠实却仍然错，所以同时看无证据比例。句子级会把半对句子整体算对，统计会虚高。";
  }
  draw();
};
