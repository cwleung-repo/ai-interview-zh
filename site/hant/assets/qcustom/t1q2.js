window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q2"] = function (k) {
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
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "var(--rule-soft)", "stroke-width": 1 };
    if (dash) a["stroke-dasharray"] = dash;
    return k.S("line", a);
  }
  var len = k.slider("平均長度", 128, 4096, 1000, 8, k.fmt);
  var cap = k.slider("上限 max_len", 1024, 8192, 4096, 1024, k.fmt);
  var blk = k.slider("塊大小", 8, 64, 16, 8, k.fmt);

  function draw() {
    var L = len.value, C = cap.value, BS = blk.value;
    var used = Math.min(L, C);
    var pagedTok = Math.ceil(used / BS) * BS;
    var kb = 4096;
    var reservedMB = C * kb / 1048576, pagedMB = pagedTok * kb / 1048576;
    var wasteT = 1 - used / C, wasteP = 1 - used / pagedTok;
    var pool = 20 * 1024 * 1024 * 1024;
    var nT = Math.floor(pool / (C * kb)), nP = Math.floor(pool / (pagedTok * kb));
    var svg = box("按 max_len 預留與按塊分配的 KV 視訊記憶體對比");
    svg.appendChild(k.text(8, 18, "預留整段 vs 按塊分配", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(12, 56, "按 max_len 預留連續段", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(388, 56, "浪費 " + k.fmt(wasteT * 100, 1) + "%", { fill: "var(--wrong)", "text-anchor": "end" }));
    var X = 96, BW = 288;
    svg.appendChild(rect(X, 62, BW, 26, "var(--bg-surface)", "var(--rule-soft)"));
    var w1 = Math.max(2, BW * used / C);
    svg.appendChild(rect(X, 62, w1, 26, "var(--blueprint)", "none"));
    svg.appendChild(rect(X + w1, 62, BW - w1, 26, "rgba(176,52,77,.16)", "none"));
    svg.appendChild(k.text(12, 108, "Paged 按塊分配", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(388, 108, "浪費 " + k.fmt(wasteP * 100, 1) + "%", { fill: "var(--wrong)", "text-anchor": "end" }));
    svg.appendChild(rect(X, 114, BW, 26, "var(--bg-surface)", "var(--rule-soft)"));
    var w2 = Math.max(2, BW * pagedTok / C);
    svg.appendChild(rect(X, 114, BW * used / C, 26, "var(--blueprint)", "none"));
    svg.appendChild(rect(X + BW * used / C, 114, Math.max(0, w2 - BW * used / C), 26, "rgba(176,52,77,.45)", "none"));
    svg.appendChild(k.text(12, 174, "20 GB KV 池可容納請求數（對數）", { fill: "var(--ink-mute)" }));
    [[184, nT, "預留", "rgba(138,90,43,.55)"], [222, nP, "Paged", "var(--blueprint)"]].forEach(function (b) {
      var w = (Math.log10(Math.max(10, b[1])) - 1) / 4 * 250;
      svg.appendChild(k.text(12, b[0] + 12, b[2], { fill: "var(--ink-mute)" }));
      svg.appendChild(rect(76, b[0], Math.max(2, w), 16, b[3], "none"));
      svg.appendChild(k.text(388, b[0] + 13, b[1] + " 請求", { fill: "var(--ink)", "text-anchor": "end" }));
    });
    svg.appendChild(k.text(12, 264, "按 4 KB/token（GQA 8 頭、fp16）", { fill: "var(--ink-mute)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("預留/請求", k.fmt(reservedMB, 1) + " MB");
    k.addStat("Paged/請求", k.fmt(pagedMB, 1) + " MB");
    k.addStat("可併發", nT + " / " + nP);
    k.note.textContent = "預留法按 max_len 分配連續視訊記憶體，實際長度遠小於上限時就是內部碎片；分頁只浪費最後一塊（≤ 塊大小）。塊越小浪費越少、塊表越大。";
  }
  len.on(draw); cap.on(draw); blk.on(draw); draw();
};
