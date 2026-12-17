window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q5"] = function (k) {
  k.ctrls.innerHTML = "";

  var sD = k.slider("d_model", 1024, 8192, 4096, 512, function (v) { return v; });
  var sL = k.slider("層數", 12, 80, 32, 4, function (v) { return v; });
  var sR = k.slider("LoRA 秩 r", 4, 64, 16, 4, function (v) { return v; });
  var sP = k.slider("字首長度", 8, 64, 32, 8, function (v) { return v; });
  var sData = k.slider("訓練資料條數", 500, 100000, 5000, 500, function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + "k" : v; });

  var selLabel = k.E("label");
  selLabel.appendChild(k.E("span", "", "LoRA 投影"));
  selLabel.appendChild(document.createTextNode(" "));
  var sel = k.E("select");
  sel.setAttribute("aria-label", "LoRA 適配的投影");
  [["qv", "q、v（×2）"], ["qkvo", "q、k、v、o（×4）"]].forEach(function (o) {
    var op = k.E("option", "", o[1]); op.value = o[0]; if (o[0] === "qv") op.selected = true; sel.appendChild(op);
  });
  selLabel.appendChild(sel);
  k.ctrls.appendChild(selLabel);
  k.ctrls.appendChild(document.createTextNode(" "));
  var cMax = k.check("多卡 + 要極致效果", false);
  [sD, sL, sR, sP, sData].forEach(function (c) { c.on(draw); });
  sel.addEventListener("change", draw); cMax.on(draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動秩 r 或層數，看 LoRA 條相對全量條的位置；再切到 q/k/v/o 四個投影，看引數與視訊記憶體怎麼漲。";

  var LOGMIN = -1, LOGMAX = 4; // 0.1M .. 10000M，log 軸
  function bar(m) { return Math.max(3, (Math.log10(Math.max(m, 0.1)) - LOGMIN) / (LOGMAX - LOGMIN) * 100); }

  function draw() {
    var d = sD.value, L = sL.value, r = sR.value, p = sP.value, proj = sel.value === "qkvo" ? 4 : 2;
    var full = 12 * L * d * d / 1e6;
    var lora = 2 * r * d * L * proj / 1e6;
    var prefix = 2 * p * d * L / 1e6;
    var prompt = p * d / 1e6;
    var kvMB = 2 * p * L * d * 2 / 1e6;
    var data = sData.value;
    var rec = cMax.value ? "全量微調" : "LoRA（r=8–16）";
    var reason = cMax.value ? "有多卡且要極致效果" : (data < 10000 ? "資料 <1 萬條、單任務：LoRA 足夠" : "資料充足仍先用 LoRA，容量不夠再上全量");

    var rows = [
      ["全量微調", full, "同基座 · 無額外", "var(--ink)"],
      ["LoRA", lora, "可合併 · 0 額外", "var(--blueprint)"],
      ["prefix tuning", prefix, "佔 " + p + " 字首 × " + L + " 層 KV", "var(--lab-brown-1)"],
      ["prompt tuning", prompt, "需軟提示支援", "var(--ink-mute)"]
    ];
    var W = 600, H = 300, x0 = 160, x1 = 530, top = 78, rowH = 40;
    var lx = function (m) { return x0 + (Math.log10(Math.max(m, 0.1)) - LOGMIN) / (LOGMAX - LOGMIN) * (x1 - x0); };
    var title = "全量 " + (full >= 1000 ? (full / 1000).toFixed(2) + "B" : full.toFixed(0) + "M") + " 引數；LoRA 只訓 " + (lora / full * 100).toFixed(2) + "%";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "可訓練引數量（log 軸；d=" + d + "，L=" + L + "，r=" + r + "）", { "font-size": 11, fill: "var(--ink-mute)" }));

    [-1, 0, 2, 4].forEach(function (e) {
      var x = lx(Math.pow(10, e));
      svg.appendChild(k.S("line", { x1: x, y1: top - 8, x2: x, y2: top + rowH * 3 + 18, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: top + rowH * 3 + 18, x2: x, y2: top + rowH * 3 + 23, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, top + rowH * 3 + 38, e === -1 ? "0.1M" : e === 0 ? "1M" : e === 2 ? "100M" : "10B", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: top + rowH * 3 + 18, x2: x1, y2: top + rowH * 3 + 18, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, top + rowH * 3 + 54, "可訓練引數（對數）", { "font-size": 10, fill: "var(--ink-mute)" }));

    rows.forEach(function (row, i) {
      var y = top + i * rowH, w = Math.max(2, lx(row[1]) - x0);
      svg.appendChild(k.text(8, y + 16, row[0], { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y + 3, width: w, height: 18, fill: row[3] }));
      svg.appendChild(k.text(Math.min(x1 - 4, lx(row[1]) + 7), y + 16, (row[1] >= 1000 ? (row[1] / 1000).toFixed(2) + "B" : row[1].toFixed(1) + "M"), { "text-anchor": lx(row[1]) > x1 - 70 ? "end" : "start", "font-size": 10, "font-weight": 700, fill: "var(--ink)" }));
    });

    var ax = lx(lora) + 2, ay = top + rowH + 12;
    svg.appendChild(k.S("line", { x1: ax, y1: ay, x2: lx(full) - 2, y2: ay, stroke: "var(--blueprint)", "stroke-width": 1.3, "stroke-dasharray": "3 3" }));
    svg.appendChild(k.text(lx(full) - 4, ay - 8, "省 " + (100 - lora / full * 100).toFixed(1) + "%", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("全量", (full / 1000).toFixed(2) + "B");
    k.addStat("LoRA", lora.toFixed(2) + "M");
    k.addStat("佔全量", (lora / full * 100).toFixed(2) + "%");
    k.addStat("prefix", prefix.toFixed(2) + "M");
    k.addStat("字首 KV", kvMB.toFixed(1) + " MB");
    k.addStat("推薦", rec + (r < 8 || r > 16 ? " · 當前 r=" + r + " 超出 8–16" : ""));
    k.note.textContent = "引數按標準公式估算：全量 12·L·d²；LoRA 2·r·d·L·每個適配投影；prefix 2·p·d·L（每層 K/V）；prompt p·d（只在輸入）。LoRA 可合併進基座、零額外延遲；prefix 會佔 KV 位置，且訓練與推理字首長度必須一致。";
  }
  draw();
};
