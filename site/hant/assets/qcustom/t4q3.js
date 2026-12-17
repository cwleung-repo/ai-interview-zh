window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var DW = 400, DH = 300;
  function box(label) {
    var s = k.S("svg", { viewBox: "0 0 " + DW + " " + DH, role: "img", "aria-label": label });
    var t = k.S("title", {}); t.textContent = label; s.appendChild(t);
    return s;
  }
  function rect(x, y, w, h, fill, stroke) {
    return k.S("rect", { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none", stroke: stroke || "none" });
  }
  function line(x1, y1, x2, y2, color, dash) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "var(--ink-mute)", "stroke-width": 1 };
    if (dash) a["stroke-dasharray"] = dash;
    return k.S("line", a);
  }
  var rank = k.slider("秩 r", 1, 64, 16, 1, k.fmt);
  var width = k.slider("寬度 d", 1024, 8192, 4096, 1024, k.fmt);
  var alpha = k.slider("α", 8, 128, 32, 8, k.fmt);
  var all = k.check("掛 q,k,v,o（預設 q,v）", false);

  function draw() {
    var r = rank.value, d = width.value, a = alpha.value, four = all.value;
    var count = four ? 4 : 2, layers = 32;
    var adapter = 2 * r * d * count * layers;
    var whole = 2 * d * d * count * layers;
    var pct = adapter / whole * 100;
    var eff = a / r;
    var svg = box("LoRA 低秩旁路的形狀與引數量");
    svg.appendChild(k.text(8, 18, "LoRA：凍結 W，只學兩個窄矩陣", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(rect(14, 46, 92, 88, "none", "var(--rule)"));
    for (var i = 1; i < 5; i++) svg.appendChild(line(14, 46 + i * 17.6, 106, 46 + i * 17.6, "var(--rule-soft)", "3 3"));
    for (var j = 1; j < 4; j++) svg.appendChild(line(14 + j * 23, 46, 14 + j * 23, 134, "var(--rule-soft)", "3 3"));
    var wb = 10 + 58 * (r / 64), ha = 10 + 58 * (r / 64);
    svg.appendChild(rect(116, 46, wb, 88, "rgba(53,83,255,.45)", "var(--blueprint)"));
    svg.appendChild(rect(116 + wb + 8, 46 + 88 - ha, 62, ha, "rgba(138,90,43,.45)", "var(--lab-brown-1, #8a5a2b)"));
    svg.appendChild(rect(260, 58, 126, 64, "rgba(53,83,255,.08)", "var(--rule)"));
    svg.appendChild(k.text(268, 84, "W′ = W + BA", { fill: "var(--ink)" }));
    svg.appendChild(k.text(268, 106, k.fmt(pct, 2) + "% 可訓練", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(14, 158, "W d×k 凍結", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(116, 158, "B d×r", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(192, 158, "A r×k", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(8, 186, "W′ = W + (α/r)·BA", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(14, 214, "引數量（對數軸）", { fill: "var(--ink-mute)" }));
    [[80, 228, adapter, "介面卡", "var(--blueprint)"], [80, 258, whole, "基座 q,v", "rgba(138,90,43,.55)"]].forEach(function (b) {
      var w = Math.min(230, (Math.log10(Math.max(1, b[2])) - 4) / 6 * 230);
      svg.appendChild(k.text(14, b[1] + 11, b[3], { fill: "var(--ink-mute)" }));
      svg.appendChild(rect(b[0], b[1], Math.max(2, w), 14, b[4], "none"));
      svg.appendChild(k.text(388, b[1] + 12, k.fmt(b[2] / 1e6, 1) + " M", { fill: "var(--ink)", "text-anchor": "end" }));
    });
    k.show(svg);
    k.clearStats();
    k.addStat("介面卡引數", k.fmt(adapter / 1e6, 1) + " M");
    k.addStat("佔基座", k.fmt(pct, 2) + "%");
    k.addStat("α/r 步長", k.fmt(eff, 2));
    k.addStat("全量引數", k.fmt(whole / 1e9, 2) + " B");
    k.note.textContent = "引數量從 d·k 降到 r·(d+k)：B 是 d×r、A 是 r×k。B 零初始化保證初始 ΔW=0；α/r 控制更新幅度；推理可把 BA 合併回 W，無額外延遲。";
  }
  rank.on(draw); width.on(draw); alpha.on(draw); all.on(draw); draw();
};
