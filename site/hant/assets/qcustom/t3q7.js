window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var rule = k.slider("硬規則強度", 0, 100, 60, 5, function (v) { return v + "%"; });
  var desc = k.slider("工具描述覆蓋", 0, 100, 70, 5, function (v) { return v + "%"; });
  var cite = k.check("要求標註來源", false);
  rule.on(draw); desc.on(draw); cite.on(draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "調硬規則或描述覆蓋，看四類桶的漏呼叫與過度呼叫如何此消彼長；兩者要分桶看，不能只看總準確率。";

  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function draw() {
    var r = rule.value / 100, c = desc.value / 100, ft = cite.value ? 1 : 0;
    var buckets = [
      { name: "時效", cnt: 40, miss: clamp(0.90 - 0.65 * r - 0.25 * c), over: 0 },
      { name: "私有", cnt: 30, miss: clamp(0.95 - 0.60 * r - 0.25 * c), over: 0 },
      { name: "常識", cnt: 20, miss: 0, over: clamp(0.50 - 0.55 * r + 0.20 * ft) },
      { name: "模糊", cnt: 10, miss: clamp(0.45 - 0.35 * r), over: clamp(0.45 - 0.35 * r) }
    ];
    var missRate = 0, overRate = 0;
    buckets.forEach(function (b) { missRate += b.cnt * b.miss / 100; overRate += b.cnt * b.over / 100; });
    var W = 600, H = 300, x0 = 104, x1 = 530, y0 = 74, rowH = 46;
    var title = "漏呼叫 " + (missRate * 100).toFixed(1) + "%，過度呼叫 " + (overRate * 100).toFixed(1) + "%，正確 " + ((1 - missRate - overRate) * 100).toFixed(1) + "%";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "按四類桶分開統計；紅 = 漏呼叫，棕 = 過度呼叫", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 50, 100].forEach(function (t) {
      var x = x0 + t / 100 * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: y0 - 8, x2: x, y2: y0 + rowH * 4 + 8, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: y0 + rowH * 4 + 8, x2: x, y2: y0 + rowH * 4 + 13, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, y0 + rowH * 4 + 29, t + "%", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y0 + rowH * 4 + 8, x2: x1, y2: y0 + rowH * 4 + 8, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 + rowH * 4 + 36, "錯誤率", { "font-size": 10, fill: "var(--ink-mute)" }));

    buckets.forEach(function (b, i) {
      var y = y0 + i * rowH;
      svg.appendChild(k.text(8, y + 18, b.name, { "font-size": 12, fill: "var(--ink)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y + 4, width: Math.max(2, b.miss * (x1 - x0)), height: 11, fill: "var(--wrong,#b0344d)" }));
      svg.appendChild(k.text(x0 + b.miss * (x1 - x0) + 5, y + 13, "漏 " + (b.miss * 100).toFixed(0) + "%", { "font-size": 9, fill: "var(--wrong,#b0344d)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y + 20, width: Math.max(2, b.over * (x1 - x0)), height: 11, fill: "var(--lab-brown-1)" }));
      svg.appendChild(k.text(x0 + b.over * (x1 - x0) + 5, y + 29, "過 " + (b.over * 100).toFixed(0) + "%", { "font-size": 9, fill: "var(--lab-brown-1)" }));
    });

    var worst = buckets.reduce(function (a, b) { return b.miss + b.over > a.miss + a.over ? b : a; }, buckets[0]);
    svg.appendChild(k.text(x1 - 4, y0 - 14, "最大桶：" + worst.name, { "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("漏呼叫率", (missRate * 100).toFixed(1) + "%");
    k.addStat("過度呼叫率", (overRate * 100).toFixed(1) + "%");
    k.addStat("總體正確率", acc.toFixed(1) + "%");
    k.note.textContent = "時效、私有、精確資料必須查工具，常識可直接答。漏呼叫加硬規則與觸發詞，過度呼叫加直答清單與呼叫成本；混在一起調會互相抵消，所以分桶看兩類錯誤。";
  }
  draw();
};
