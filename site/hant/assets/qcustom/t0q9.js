window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var es = k.slider("專家數 E", 4, 32, 8, 1, function (v) { return v; });
  var ks = k.slider("每 token top-k", 1, 4, 2, 1, function (v) { return v; });
  var ax = k.check("負載均衡損失", true);
  function draw() {
    var E = es.value, K = ks.value, aux = ax.value;
    var baseP = 5, expP = 5;
    var total = baseP + E * expP, active = baseP + K * expP;
    var pref = [], load = [];
    for (var i = 0; i < E; i++) pref.push(0.6 * Math.sin(i * 2.1) + 0.4 * Math.cos(i * 0.7));
    for (var e = 0; e < E; e++) load.push(0);
    var nTok = 48, sel = 0;
    for (var t = 0; t < nTok; t++) {
      var sc = pref.map(function (p, i) { return p + 0.35 * Math.sin(t * 1.3 + i * 0.9); });
      var mean = sc.reduce(function (a, b) { return a + b; }, 0) / E;
      if (aux) sc = sc.map(function (v) { return v * 0.45 + mean * 0.55; });
      var order = sc.map(function (v, i) { return i; }).sort(function (a, b) { return sc[b] - sc[a]; });
      for (var q = 0; q < Math.min(K, E); q++) load[order[q]]++;
    }
    sel = nTok * K;
    var mx = Math.max.apply(null, load), sum = nTok * K;
    var ent = 0;
    load.forEach(function (c) { var p = c / sum; if (p > 0) ent -= p * Math.log(p); });
    var svg = k.svgBox("MoE：E=" + E + "，top-k=" + K + " 的專家負載與引數賬");
    var cols = Math.min(16, E), bw = (k.W - 30) / cols, rowGap = 6;
    svg.appendChild(k.text(12, 20, "專家負載（" + nTok + " 個 token × top-" + K + "）", { "font-size": 13, fill: "var(--ink)" }));
    var maxLoad = mx || 1;
    load.forEach(function (c, i) {
      var row = Math.floor(i / cols), col = i % cols;
      var x = 15 + col * bw, h = 70 * (c / maxLoad);
      var y = 34 + row * 84;
      svg.appendChild(k.S("rect", { x: x, y: y + (70 - h), width: bw - 4, height: Math.max(1, h), fill: c === maxLoad ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)" }));
      svg.appendChild(k.S("rect", { x: x, y: y, width: bw - 4, height: 70, fill: "none", stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(x + (bw - 4) / 2, y + 84, String(i + 1), { "text-anchor": "middle", "font-size": 8 }));
    });
    var y2 = 34 + (Math.ceil(E / cols)) * 84 + 8;
    svg.appendChild(k.text(12, y2, "總參 " + total + "B · 啟用 " + active + "B · 視訊記憶體要裝下全部 " + E + " 個專家", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: 12, y: y2 + 10, width: (k.W - 24) * (active / total), height: 16, fill: "var(--blueprint)" }));
    svg.appendChild(k.S("rect", { x: 12, y: y2 + 10, width: k.W - 24, height: 16, fill: "none", stroke: "var(--ink)" }));
    svg.appendChild(k.text(16, y2 + 23, "啟用 " + k.fmt(active / total * 100, 0) + "%（藍）", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, Math.min(k.H - 10, y2 + 48), aux ? "開了均衡損失：負載被拉平，最大專家佔比 " + k.fmt(mx / sum * 100, 0) + "%" : "沒有均衡損失：路由塌到少數專家，最大佔比 " + k.fmt(mx / sum * 100, 0) + "%", { "font-size": 11, fill: "var(--ink-soft)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("總引數", total + " B");
    k.addStat("啟用引數", active + " B");
    k.addStat("啟用比", k.fmt(active / total * 100, 0) + "%");
    k.addStat("最大負載", k.fmt(mx / sum * 100, 0) + "%");
    k.addStat("路由熵", k.fmt(ent, 2) + " nats");
    k.note.textContent = "假設基座 5B + 每專家 5B FFN；總參決定視訊記憶體，k 決定每 token FLOPs。負載是合成 gate 分數的統計，不是真實模型日誌。";
  }
  es.on(draw); ks.on(draw); ax.on(draw); draw();
};
