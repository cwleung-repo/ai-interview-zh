window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q4"] = function (k) {
  k.ctrls.innerHTML = "";
  var sel = 8;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一個量化電平：看 NF4 為何把 16 個電平放在常態分位點，而不是等間距切；4-bit 基座旁再掛 LoRA。";
  function draw() {
    var W = 720, H = 430, x0 = 70, x1 = 650, y0 = 62, y1 = 300;
    var svg = k.svgBox("NF4：16 個電平按常態分位點放置");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "NF4：16 個電平按常態分位點放置", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "曲線 = 預訓練權重分佈；豎線 = 量化電平；等機率品質，不是等間距", { "font-size": 11, fill: "var(--ink-mute)" }));
    var sx = function (v) { return x0 + v * (x1 - x0); };
    var sy = function (v) { return y1 - v * (y1 - y0); };
    var pts = [];
    for (var i = 0; i <= 80; i++) { var z = -3.2 + i * 6.4 / 80; pts.push([sx((z + 3.2) / 6.4), sy(Math.exp(-.5 * z * z))]); }
    var d = "M" + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" L");
    svg.appendChild(k.S("path", { d: d, fill: "none", stroke: "var(--ink-mute)", "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    for (var li = 0; li < 16; li++) {
      var zz = -3.2 + (li + .5) / 16 * 6.4, xx = sx((zz + 3.2) / 6.4);
      var line = k.S("line", { x1: xx, y1: sy(.95), x2: xx, y2: y1, stroke: li === sel ? "var(--blueprint)" : "var(--lab-brown-1)", "stroke-width": li === sel ? 2 : 1, opacity: li === sel ? 1 : .55, cursor: "pointer" });
      line.setAttribute("data-level", li); svg.appendChild(line);
      if (li === 0 || li === 4 || li === 8 || li === 12 || li === 15) svg.appendChild(k.text(xx, y1 + 17, li + 1, { "text-anchor": "middle", "font-size": 9, fill: li === sel ? "var(--blueprint)" : "var(--ink-mute)" }));
    }
    var zs = -3.2 + (sel + .5) / 16 * 6.4, lx = sx((zs + 3.2) / 6.4);
    svg.appendChild(k.S("line", { x1: lx, y1: sy(.95) - 6, x2: lx, y2: 42, stroke: "var(--blueprint)", "stroke-width": 1, "stroke-dasharray": "3 3" }));
    svg.appendChild(k.text(lx + 8, 52, "第 " + (sel + 1) + " 級", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));
    svg.appendChild(k.S("rect", { x: 70, y: 340, width: 260, height: 22, fill: "var(--blueprint)", opacity: .28, stroke: "var(--rule-soft)" }));
    svg.appendChild(k.text(80, 355, "4-bit 凍結基座", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: 340, y: 340, width: 110, height: 22, fill: "var(--lab-brown-1)", opacity: .85, stroke: "var(--rule-soft)" }));
    svg.appendChild(k.text(350, 355, "LoRA 旁路", { "font-size": 10, fill: "#fff" }));
    svg.appendChild(k.text(12, 408, "點豎線看電平；NF4 用常態分位點讓每個電平覆蓋等機率品質，量化誤差更接近資訊下界。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-level");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("量化", "4-bit NF4");
    k.addStat("電平", "16 級");
    k.addStat("選中", "第 " + (sel + 1) + " 級");
    k.addStat("旁路", "LoRA adapter");
    k.note.textContent = "點豎線；NF4 的 16 個電平按常態分位點放置，讓各電平覆蓋等機率品質。圖為示意分佈，不是模型實測。";
  }
  draw();
};
