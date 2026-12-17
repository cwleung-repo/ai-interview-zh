window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var SC = [.82, .64, .58, .49, .37, .22], sel = 0, mean = SC.reduce(function (a, b) { return a + b; }, 0) / SC.length;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一根回答：看它高於或低於組均值；GRPO 的優勢就是「這條 − 組均值」。";
  function draw() {
    var W = 720, H = 410, x0 = 72, x1 = 650, y0 = 58, y1 = 280, bw = (x1 - x0) / SC.length;
    var sy = function (v) { return y1 - v * (y1 - y0); };
    var svg = k.svgBox("GRPO：同一 prompt 的 G 條回答，以組均值為 baseline");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "GRPO：組均值就是 baseline", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "每根 = 一條 sampled answer；中線 = 組均值；優勢 = 分數 − 均值", { "font-size": 11, fill: "var(--ink-mute)" }));
    [0, .25, .5, .75, 1].forEach(function (t) {
      var y = sy(t);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x0 - 8, y + 4, t.toFixed(2), { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    var my = sy(mean);
    svg.appendChild(k.S("line", { x1: x0, y1: my, x2: x1, y2: my, stroke: "var(--blueprint)", "stroke-width": 1.2, "stroke-dasharray": "4 3" }));
    svg.appendChild(k.text(x1 - 4, my - 8, "組均值 " + mean.toFixed(2), { "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));
    SC.forEach(function (v, i) {
      var x = x0 + i * bw + 10, h = Math.max(2, y1 - sy(v)), on = i === sel;
      var r = k.S("rect", { x: x, y: sy(v), width: bw - 20, height: h, fill: v >= mean ? "var(--blueprint)" : "var(--lab-brown-1)", opacity: on ? 1 : .55, stroke: on ? "var(--ink)" : "none", "stroke-width": 1.5, cursor: "pointer" });
      r.setAttribute("data-i", i); svg.appendChild(r);
      svg.appendChild(k.text(x + (bw - 20) / 2, y1 + 18, "a" + (i + 1), { "text-anchor": "middle", "font-size": 10, fill: on ? "var(--ink)" : "var(--ink-mute)" }));
      var adv = v - mean, ay = sy(mean), ah = Math.abs(adv) * (y1 - y0), yy = adv >= 0 ? ay - ah : ay;
      svg.appendChild(k.S("rect", { x: x + (bw - 20) / 2 - 3, y: yy, width: 6, height: Math.max(2, ah), fill: adv >= 0 ? "var(--blueprint)" : "var(--wrong,#b0344d)", opacity: on ? .9 : .25 }));
    });
    var v = SC[sel], adv = v - mean;
    var ax = x0 + sel * bw + (bw - 20) / 2, ay = sy(v);
    svg.appendChild(k.S("line", { x1: ax, y1: ay - 4, x2: ax, y2: 340, stroke: "var(--blueprint)", "stroke-width": 1 }));
    svg.appendChild(k.text(ax, 356, "優勢 " + (adv >= 0 ? "+" : "") + adv.toFixed(2), { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: adv >= 0 ? "var(--blueprint)" : "var(--wrong,#b0344d)" }));
    svg.appendChild(k.text(12, 388, "組均值是 baseline；不需要 critic。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-i");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("G", SC.length);
    k.addStat("組均值", mean.toFixed(2));
    k.addStat("選中", "a" + (sel + 1) + " / " + (adv >= 0 ? "+" : "") + adv.toFixed(2));
    k.note.textContent = "點一根回答；高於組均值為正優勢，低於為負。這是固定組的示意分數，不是訓練後的 reward。";
  }
  draw();
};
