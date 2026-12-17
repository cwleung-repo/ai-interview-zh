window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q11"] = function (k) {
  k.ctrls.innerHTML = "";
  var LOGITS = [3.6, 3.1, 2.4, 1.8, 1.2, 0.6, 0.1, -0.6];
  var PMAX = 0.35;

  var modeLabel = k.E("label");
  modeLabel.appendChild(k.E("span", "", "蒸餾方式"));
  modeLabel.appendChild(document.createTextNode(" "));
  var sel = k.E("select");
  sel.setAttribute("aria-label", "蒸餾方式");
  [["logit", "logit"], ["reason", "推理軌跡"], ["seq", "序列"]].forEach(function (o) {
    var op = k.E("option", "", o[1]); op.value = o[0]; if (o[0] === "logit") op.selected = true; sel.appendChild(op);
  });
  modeLabel.appendChild(sel);
  k.ctrls.appendChild(modeLabel);
  k.ctrls.appendChild(document.createTextNode(" "));

  var sT = k.slider("溫度 T", 1, 10, 3, 0.5, function (v) { return v.toFixed(1); });
  var sK = k.slider("top-k logits", 0, 8, 4, 1, function (v) { return v === 0 ? "全量" : "前 " + v; });
  var sCov = k.slider("題型覆蓋", 0, 100, 60, 5, function (v) { return v + "%"; });
  [sT, sK, sCov].forEach(function (c) { c.on(draw); });
  sel.addEventListener("change", draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動溫度與 top-k，看教師分佈如何變平、長尾被切掉多少；再改題型覆蓋，看監督訊號的缺口。";

  function draw() {
    var T = sT.value, K = sK.value, cov = sCov.value, mode = sel.value;
    var ex = LOGITS.map(function (z) { return Math.exp(z / T); });
    var sum = ex.reduce(function (a, b) { return a + b; }, 0);
    var p = ex.map(function (e) { return e / sum; });
    var ent = -p.reduce(function (a, v) { return a + (v > 0 ? v * Math.log(v) : 0); }, 0);
    var eff = Math.exp(ent);
    var sorted = p.slice().sort(function (a, b) { return b - a; });
    var kept = K === 0 ? 8 : K;
    var mass = sorted.slice(0, kept).reduce(function (a, b) { return a + b; }, 0);
    var tail = 1 - mass;
    var maxP = Math.max.apply(null, p);

    var W = 600, H = 300, x0 = 60, x1 = 540, y0 = 68, y1 = 196, pmax = 0.35;
    var bw = (x1 - x0) / 8;
    var sy = function (v) { return y1 - Math.min(v, pmax) / pmax * (y1 - y0); };
    var title = "T=" + T.toFixed(1) + "：熵 " + ent.toFixed(2) + " nats，有效類別 " + eff.toFixed(1) + "，top-" + kept + " 留 " + (mass * 100).toFixed(1) + "%";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "教師 softmax 分佈（8 類）；藍 = top-" + kept + "，灰 = 長尾", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 0.1, 0.2, 0.35].forEach(function (t) {
      var y = sy(t);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x0 - 8, y + 4, t.toFixed(2), { "text-anchor": "end", "font-size": 9, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 - 10, "機率", { "font-size": 10, fill: "var(--ink-mute)" }));

    p.forEach(function (v, i) {
      var inK = i < kept, bh = y1 - sy(v);
      svg.appendChild(k.S("rect", { x: x0 + i * bw + 4, y: sy(v), width: Math.max(2, bw - 8), height: Math.max(2, bh), fill: inK ? "var(--blueprint)" : "var(--ink-mute)", opacity: inK ? 0.9 : 0.45 }));
      svg.appendChild(k.text(x0 + (i + 0.5) * bw, y1 + 17, "c" + (i + 1), { "text-anchor": "middle", "font-size": 10, fill: inK ? "var(--ink)" : "var(--ink-mute)" }));
      if (inK) svg.appendChild(k.text(x0 + (i + 0.5) * bw, sy(v) - 5, (v * 100).toFixed(0) + "%", { "text-anchor": "middle", "font-size": 9, "font-weight": 700, fill: "var(--blueprint)" }));
    });

    var cutoffX = x0 + kept * bw;
    svg.appendChild(k.S("line", { x1: cutoffX, y1: y0 - 6, x2: cutoffX, y2: y1 + 4, stroke: "var(--lab-brown-1)", "stroke-width": 1.4, "stroke-dasharray": "4 3" }));
    svg.appendChild(k.text(cutoffX + 4, y0 - 12, "top-" + kept + " 截斷", { "font-size": 10, "font-weight": 700, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.text(x1, y1 - 30, "長尾 " + (tail * 100).toFixed(0) + "%", { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));

    var cy = 248, cw = x1 - x0;
    svg.appendChild(k.text(8, cy + 13, "題型覆蓋", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: x0, y: cy, width: cw, height: 16, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 }));
    svg.appendChild(k.S("rect", { x: x0, y: cy, width: cov / 100 * cw, height: 16, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.text(x1, cy + 28, cov + "% · 缺口 " + (100 - cov) + "%", { "text-anchor": "end", "font-size": 10, fill: "var(--ink-soft)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("軟標籤熵", ent.toFixed(2) + " nats");
    k.addStat("有效類別", eff.toFixed(1));
    k.addStat("top-" + kept + " 品質", (mass * 100).toFixed(1) + "%");
    k.addStat("長尾噪聲", (tail * 100).toFixed(1) + "%");
    k.addStat("監督訊號", sig);
    k.addStat("覆蓋缺口", (100 - cov) + "%");
    k.note.textContent = "溫度把 softmax 壓平：熵升高 = 類間相似性暴露，同時也把噪聲填進長尾。資訊量 logit > 推理軌跡 > 序列；先補題型覆蓋，再談資料量翻倍。";
  }
  draw();
};
