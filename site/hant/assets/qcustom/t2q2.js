window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var cand = 60, len = 256, quant = false, late = false, thr = 0;

  var c = k.slider("候選數 N", 5, 200, 60, 5, function (v) { return v + ""; });
  var d = k.slider("文件長度 tokens", 128, 1024, 256, 64, function (v) { return v + ""; });
  var q = k.check("小模型/量化推理", false);
  var li = k.check("late interaction", false);
  var th = k.slider("拒答閾值", 0, 0.9, 0, 0.05, function (v) { return v ? v.toFixed(2) : "關"; });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動候選數或文件長度，看重排延遲與交給生成的門檻；再拉高拒答閾值，看在 200 ms 預算前砍掉多少候選。";

  function bar(label, val, max, color, text) {
    return '<div style="display:grid;grid-template-columns:70px minmax(0,1fr) 84px;gap:8px;align-items:center;height:26px">' +
      '<span style="font:10px var(--mono);color:var(--ink-mute)">' + label + '</span>' +
      '<div style="height:13px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden"><i style="display:block;height:100%;width:' +
      Math.max(0.8, val / max * 100).toFixed(2) + '%;background:' + color + '"></i></div>' +
      '<span style="font:10px var(--mono);text-align:right;white-space:nowrap">' + text + '</span></div>';
  }

  function draw() {
    cand = c.value; len = d.value; quant = q.value; late = li.value; thr = th.value;

    var perCand = late ? 0.15 + len / 4096 : quant ? 0.25 * (len / 256) : 0.6 * (len / 256);
    var lat = cand * perCand;
    var qps = 1000 / Math.max(1, lat);
    var recallStage = 300, topN = 5;
    var storage = late ? len * 128 * 2 / 1024 : 0; // 每 token 128 維 fp16 的 late 向量（示意）
    // 閾值拒答：相關 query 分數近似 N(0.72,0.14)，不相關 N(0.30,0.16) 的示意分佈
    function NF(x, mu, sd) {
      function erf(z) {
        var t = Math.abs(z), s = z < 0 ? -1 : 1;
        var p = 0.3275911;
        var a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429;
        var y = 1 / (1 + p * t);
        var e = 1 - (((((a5 * y + a4) * y) + a3) * y + a2) * y + a1) * y * Math.exp(-t * t) * s;
        return e * s;
      }
      return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2)));
    }
    var reject = 0;
    if (thr > 0) {
      var relBelow = NF(thr, 0.72, 0.14), irrelBelow = NF(thr, 0.30, 0.16);
      reject = 0.5 * relBelow + 0.5 * irrelBelow; // 兩類各半的示意混合
      reject = Math.min(0.95, reject * 100);
    }

    var W = 600, H = 300, x0 = 82, x1 = 540, top = 58;
    var svg = k.svgBox("召回 300 條，只讓 5 條進生成");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, "候選 " + cand + " 條、文件 " + len + " token：重排 " + lat.toFixed(0) + " ms，最後只留 " + topN + " 條", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "召回 → 重排 → 生成（條數；下方是延遲預算）", { "font-size": 11, fill: "var(--ink-mute)" }));

    var cmax = recallStage;
    var cscale = function (v) { return x0 + Math.max(0, Math.min(1, v / cmax)) * (x1 - x0); };
    [0, 100, 200, 300].forEach(function (t) {
      var x = cscale(t);
      svg.appendChild(k.S("line", { x1: x, y1: top - 8, x2: x, y2: top + 78, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: top + 78, x2: x, y2: top + 83, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, top + 97, t + " 條", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: top + 78, x2: x1, y2: top + 78, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, top + 112, "條數", { "font-size": 10, fill: "var(--ink-mute)" }));

    [["召回", recallStage, "var(--ink-mute)"], ["參與重排", cand, "var(--blueprint)"], ["交給生成", topN, "var(--lab-brown-1)"]].forEach(function (r, i) {
      var y = top + i * 24;
      svg.appendChild(k.text(8, y + 14, r[0], { "font-size": 11, fill: "var(--ink)" }));
      var w = Math.max(2, cscale(r[1]) - x0);
      svg.appendChild(k.S("rect", { x: x0, y: y + 2, width: w, height: 16, fill: r[2] }));
      svg.appendChild(k.text(x0 + w + 6, y + 14, r[1] + " 條", { "font-size": 10, "font-weight": 700, fill: "var(--ink)" }));
    });

    var ly = 205, lmax = 400, lscale = function (v) { return x0 + Math.max(0, Math.min(1, v / lmax)) * (x1 - x0); };
    [0, 100, 200, 300, 400].forEach(function (t) {
      var x = lscale(t);
      svg.appendChild(k.S("line", { x1: x, y1: ly - 8, x2: x, y2: ly + 34, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: ly + 34, x2: x, y2: ly + 39, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, ly + 53, t + " ms", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: ly + 34, x2: x1, y2: ly + 34, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, ly + 16, "重排延遲", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x0, y: ly, width: Math.max(2, lscale(lat) - x0), height: 24, fill: lat > 200 ? "var(--wrong,#b0344d)" : "var(--blueprint)" }));
    svg.appendChild(k.text(Math.min(x1 - 4, lscale(lat) + 7), ly + 16, lat.toFixed(0) + " ms", { "text-anchor": lscale(lat) > x1 - 80 ? "end" : "start", "font-size": 11, "font-weight": 700, fill: lat > 200 ? "var(--wrong,#b0344d)" : "var(--blueprint)" }));
    svg.appendChild(k.S("line", { x1: lscale(200), y1: ly - 12, x2: lscale(200), y2: ly + 42, stroke: "var(--lab-brown-1)", "stroke-width": 1.4, "stroke-dasharray": "4 4" }));
    svg.appendChild(k.text(lscale(200), ly - 18, "200 ms 預算", { "text-anchor": "middle", "font-size": 10, fill: "var(--lab-brown-1)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("重排延遲", lat.toFixed(0) + " ms");
    k.addStat("單流 QPS", qps.toFixed(1));
    k.addStat("每候選", perCand.toFixed(2) + " ms");
    k.addStat("可否預計算", late ? "可（向量離線）" : "否（每候選過模型）");
    if (thr > 0) k.addStat("拒答率", reject.toFixed(0) + "%");
    if (late) k.addStat("向量儲存", storage.toFixed(0) + " KB/文件");
    k.note.textContent = "cross-encoder 把 query 與文件拼在一起過同一個模型，token 級互動更準，但每個候選都要一次完整前向，延遲隨候選數線性增長，所以只對召回後的幾十到上百條做。" +
      (late ? " late interaction 的文件 token 向量可以離線算，查詢時只做輕量互動，代價是每文件幾百個向量、儲存膨脹。" : "") +
      " 召回裡沒有的答案，重排永遠排不出來。";
  }
  c.on(draw); d.on(draw); q.on(draw); li.on(draw); th.on(draw); draw();
};
