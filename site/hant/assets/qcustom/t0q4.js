window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q4"] = function (k) {
  k.ctrls.innerHTML = "";
  var d = 128;
  var ts = k.slider("序列長度 T", 512, 8192, 4096, 512, function (v) { return v; });
  var cs = k.slider("SRAM tile Bc", 32, 256, 256, 32, function (v) { return v; });
  var ca = k.check("因果掩碼（跳過上三角塊）", true);
  function draw() {
    var T = ts.value, tile = cs.value, causal = ca.value;
    var frac = causal ? 0.5 : 1;
    var stdScore = frac * 2 * T * T * 2;
    var std = stdScore + 3 * T * d * 2 + T * d * 2;
    var blocks = Math.ceil(T / tile);
    var passBytes = 2 * T * d * 2;
    var flash = 2 * T * d * 2 + passBytes * blocks * frac;
    var ratio = std / flash;
    var tiles = blocks * blocks * (causal ? 0.5 : 1);
    var grid = Math.min(10, blocks);
    var svg = k.svgBox("FlashAttention：T×T 分數矩陣從不落 HBM");
    svg.appendChild(k.text(12, 22, "分塊網格 " + blocks + "×" + blocks + "（每格 " + tile + " token）", { "font-size": 13, fill: "var(--ink)" }));
    var gx = 16, gy = 38, gw = Math.min(180, k.W * 0.34), cell = gw / grid;
    svg.appendChild(k.S("rect", { x: gx, y: gy, width: gw, height: gw, fill: "none", stroke: "var(--rule-strong)" }));
    for (var i = 0; i < grid; i++) {
      for (var j = 0; j < grid; j++) {
        var skip = causal && j > i;
        if (!skip) svg.appendChild(k.S("rect", { x: gx + j * cell, y: gy + i * cell, width: cell - 1, height: cell - 1, fill: "var(--blueprint)", opacity: 0.18 }));
      }
    }
    svg.appendChild(k.text(gx, gy + gw + 14, causal ? "只有下三角塊被計算" : "全矩陣都要算", { "font-size": 10 }));
    var bx = gx + gw + 34, bw = k.W - bx - 74;
    var maxB = std;
    svg.appendChild(k.text(bx, 54, "標準實現", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: bx, y: 62, width: Math.max(3, bw * std / maxB), height: 24, fill: "var(--wrong, #b0344d)" }));
    svg.appendChild(k.text(bx, 112, "Flash 分塊", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: bx, y: 120, width: Math.max(3, bw * flash / maxB), height: 24, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(bx + Math.max(3, bw * std / maxB) - 6, 79, k.fmt(std / 1e6, 0) + " MB", { "text-anchor": "end", "font-size": 11 }));
    svg.appendChild(k.text(bx + Math.max(3, bw * flash / maxB) - 6, 137, k.fmt(flash / 1e6, 1) + " MB", { "text-anchor": "end", "font-size": 11, fill: "#fff" }));
    svg.appendChild(k.text(bx, 186, "HBM 讀寫比 " + k.fmt(ratio, 1) + "×", { "font-size": 13, fill: "var(--ink)" }));
    svg.appendChild(k.text(bx, 208, "視訊記憶體 " + k.fmt(frac * T * T * 2 / 1e6, 0) + " MB → " + k.fmt(T * d * 2 / 1e6, 2) + " MB", { "font-size": 11 }));
    svg.appendChild(k.text(12, 258, "FLOPs 不變：省的是 HBM 往返，不是乘加。", { "font-size": 11, fill: "var(--ink-soft)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("標準 HBM", k.fmt(std / 1e6, 1) + " MB");
    k.addStat("Flash HBM", k.fmt(flash / 1e6, 1) + " MB");
    k.addStat("讀寫比", k.fmt(ratio, 1) + "×");
    k.addStat("分塊數", String(tiles | 0));
    k.addStat("視訊記憶體", "O(T) " + k.fmt(T * d * 2 / 1e6, 2) + " MB");
    k.note.textContent = "按 head_dim=128、fp16、每 tile 重讀 K/V 計；因果掩碼省掉近一半塊。序列短到裝進一個 tile 時，統計量維護反而是開銷。";
  }
  ts.on(draw); cs.on(draw); ca.on(draw); draw();
};
