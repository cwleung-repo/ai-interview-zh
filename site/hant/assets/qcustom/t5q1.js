window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var seeds = 50, expand = 3, pass = 60;
  var s = k.slider("專家種子條數", 10, 200, 50, 10, function (v) { return v; });
  var x = k.slider("擴寫倍率", 0, 5, 3, 0.5, function (v) { return "×" + v; });
  var p = k.slider("稽核透過率", 40, 90, 60, 5, function (v) { return v + "%"; });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動種子數或擴寫倍率，看評估集擴大時每桶樣本與 95% 區間怎樣縮小；每桶不足 30 條時分層結論不穩。";

  function draw() {
    seeds = s.value; expand = x.value; pass = p.value;
    var gen = Math.round(seeds * expand * pass / 100);
    var n = seeds + gen;
    var half = 1.96 * Math.sqrt(0.25 / n) * 100;
    var per = Math.round(n / 6);
    var maxN = 1200;
    var seedPct = seeds / maxN * 100, genPct = gen / maxN * 100;
    var W = 600, H = 300, x0 = 64, x1 = 540, cy = 74, cw = x1 - x0;
    var title = n + " 條評估集：每桶 " + per + " 條，95% CI ±" + half.toFixed(1) + " pp";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "專家種子 + 擴寫採納 = 評估集；按 6 個意圖/語言桶分層", { "font-size": 11, fill: "var(--ink-mute)" }));

    var totalScale = Math.max(1200, n);
    [0, 500, 1000, 1200].forEach(function (t) {
      if (t > totalScale) return;
      var x = x0 + t / totalScale * cw;
      svg.appendChild(k.S("line", { x1: x, y1: cy - 6, x2: x, y2: cy + 26, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, cy + 42, String(t), { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    var sw = seeds / totalScale * cw, gw = gen / totalScale * cw;
    svg.appendChild(k.S("rect", { x: x0, y: cy, width: Math.max(2, sw), height: 22, fill: "var(--blueprint)" }));
    svg.appendChild(k.S("rect", { x: x0 + sw, y: cy, width: Math.max(2, gw), height: 22, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.text(x0 + 6, cy + 15, "種子 " + seeds, { "font-size": 10, "font-weight": 700, fill: "#fff" }));
    if (gw > 60) svg.appendChild(k.text(x0 + sw + 6, cy + 15, "擴寫 " + gen, { "font-size": 10, "font-weight": 700, fill: "#fff" }));
    svg.appendChild(k.S("line", { x1: x0, y1: cy + 22, x2: x1, y2: cy + 22, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, cy + 66, "樣本數", { "font-size": 10, fill: "var(--ink-mute)" }));

    var by0 = 176, by1 = 238, bmax = 220, bstep = (x1 - x0) / 6;
    [0, 30, 100, 200].forEach(function (t) {
      var y = by1 - t / bmax * (by1 - by0);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: t === 30 ? "var(--lab-brown-1)" : "var(--rule-soft)", "stroke-width": t === 30 ? 1.3 : 1, "stroke-dasharray": t === 30 ? "4 3" : "none" }));
      svg.appendChild(k.text(x0 - 8, y + 4, String(t), { "text-anchor": "end", "font-size": 9, fill: t === 30 ? "var(--lab-brown-1)" : "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: by1, x2: x1, y2: by1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    for (var i = 0; i < 6; i++) {
      var bh = Math.min(bmax, per) / bmax * (by1 - by0);
      svg.appendChild(k.S("rect", { x: x0 + i * bstep + 8, y: by1 - bh, width: Math.max(4, bstep - 16), height: Math.max(2, bh), fill: per < 30 ? "var(--wrong,#b0344d)" : "var(--blueprint)", opacity: 0.85 }));
      svg.appendChild(k.text(x0 + (i + 0.5) * bstep, by1 + 16, "桶 " + (i + 1), { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    }
    svg.appendChild(k.text(8, by0 - 8, "每桶條數", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(x1 - 4, by1 - 30 / bmax * (by1 - by0) - 5, "30 條下限", { "text-anchor": "end", "font-size": 10, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.text(8, 286, per < 30 ? "每桶不足 30 條：分層結論不穩，先補樣本。" : "每桶 ≥30 條：可以開始看分層差異。", { "font-size": 10, fill: per < 30 ? "var(--wrong,#b0344d)" : "var(--ink-mute)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("評估集", n + " 條");
    k.addStat("每桶", per + " 條");
    k.addStat("95% CI 半寬", "±" + half.toFixed(1) + " pp");
    k.addStat("專家佔比", (seeds / n * 100).toFixed(0) + "%");
    k.note.textContent = "95% 區間用 1.96·sqrt(p(1-p)/n)，取 p=0.5 最保守；種子少時區間很寬，別拿幾十條宣佈模型變好。評估集要版本化並保留「應當拒答」負樣本。";
  }
  s.on(draw); x.on(draw); p.on(draw); draw();
};
