window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var docs = k.slider("文件數（萬）", 1, 100, 10, 1, function (v) { return v + " 萬"; });
  var rate = k.slider("日變更比例", 0.1, 10, 2, 0.1, function (v) { return v.toFixed(1) + "%"; });
  var blocks = k.slider("每文件塊數", 1, 20, 5, 1, function (v) { return v; });
  var bchg = k.slider("單文件內塊變更比例", 5, 100, 30, 5, function (v) { return v + "%"; });
  var blockHash = k.check("塊級雜湊去重", true);
  docs.on(draw); rate.on(draw); blocks.on(draw); bchg.on(draw); blockHash.on(draw);

  var W = k.W, em = W <= 420 ? 13 : 14.4;
  var subEl = k.host && k.host.querySelector(".qviz-sub");
  if (subEl) subEl.textContent = "把日變更比例拉到 5%，再關掉塊級雜湊：增量條會跳回全量條的量級、省下的百分比歸零；重新開啟塊雜湊，看它只按變更的塊重算。";

  function cn(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(0) + "k";
    return String(Math.round(n));
  }
  function tw(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) > 255 ? 1 : 0.56;
    return n * em;
  }
  function tickLab(p) { return p >= 1e6 ? (p / 1e6) + "M" : p >= 1e3 ? (p / 1e3) + "k" : String(p); }

  function draw() {
    var N = docs.value * 10000;
    var changedDocs = N * rate.value / 100;
    var perDoc = blocks.value;
    var frac = blockHash.value ? bchg.value / 100 : 1;
    var changedBlocks = changedDocs * perDoc * frac;
    var full = N * perDoc;
    var save = full ? (1 - changedBlocks / full) * 100 : 0;
    var inDoc = Math.max(1, Math.round(perDoc * frac));

    var e = Math.ceil(Math.log10(Math.max(full, 10)));
    if (full > Math.pow(10, e) * 0.85) e += 1;
    var x0 = W <= 420 ? 84 : 94, x1 = W - (W <= 420 ? 44 : 54), pw = x1 - x0;
    function X(v) { return x0 + Math.max(0, Math.log10(Math.max(v, 1)) / e) * pw; }

    var svg = k.svgBox("每日需重嵌的塊數：全量重建對比增量重嵌，對數刻度");
    svg.appendChild(k.text(14, 26, "每日只重嵌 " + cn(changedBlocks) + " 塊：省 " + save.toFixed(1) + "%",
      { "font-size": 15, fill: "var(--ink)" }));

    var defs = k.S("defs", {});
    var mk = k.S("marker", { id: "q10ar", viewBox: "0 0 12 12", refX: 10, refY: 6, markerWidth: 7, markerHeight: 7, orient: "auto" });
    mk.appendChild(k.S("path", { d: "M1 1 L11 6 L1 11 z", fill: "var(--blueprint)" }));
    defs.appendChild(mk);
    svg.appendChild(defs);

    var y1 = 84, y2 = 158, bh = 30;
    svg.appendChild(k.S("line", { x1: x0, y1: 72, x2: x0, y2: 204, stroke: "var(--rule-soft)", "stroke-width": 1 }));

    [{ y: y1, label: "全量重建", v: full, c: "var(--lab-brown-1, #8a5a2b)" },
     { y: y2, label: "增量重嵌", v: changedBlocks, c: "var(--blueprint)" }].forEach(function (r) {
      var end = X(r.v);
      svg.appendChild(k.S("rect", { x: x0, y: r.y, width: Math.max(2, end - x0), height: bh, fill: r.c }));
      svg.appendChild(k.text(x0 - 8, r.y + 19, r.label, { "text-anchor": "end", "font-size": 13, fill: "var(--ink)" }));
      var lab = cn(r.v), lx = end + 7, anch = "start", fill = "var(--ink)";
      if (lx + tw(lab) > W - 6) { lx = end - 7; anch = "end"; fill = "#fff"; }
      if (lx < x0 + 4) { lx = x0 + 4; anch = "start"; fill = "var(--ink)"; }
      svg.appendChild(k.text(lx, r.y + 19, lab, { "text-anchor": anch, "font-size": 13, fill: fill }));
    });

    var xa = X(full), xb = X(changedBlocks);
    if (xa - xb > 8) {
      svg.appendChild(k.S("line", { x1: xa, y1: y1 + bh, x2: xa, y2: 136, stroke: "var(--blueprint)", "stroke-width": 1, "stroke-dasharray": "4 3" }));
      svg.appendChild(k.S("line", { x1: xa, y1: 136, x2: Math.max(xb + 4, x0 + 4), y2: 136, stroke: "var(--blueprint)", "stroke-width": 1.2, "stroke-dasharray": "6 3", "marker-end": "url(#q10ar)" }));
      var dv = "省 " + save.toFixed(1) + "%", hi = x1 - tw(dv) - 2, lo = Math.min(xb + 4, hi);
      var dx = Math.min(Math.max((xa + xb) / 2 - tw(dv) / 2, lo), hi);
      svg.appendChild(k.text(dx, 132, dv, { "font-size": 13, fill: "var(--blueprint)" }));
    }

    svg.appendChild(k.S("line", { x1: x0, y1: 204, x2: x1, y2: 204, stroke: "var(--ink-mute)", "stroke-width": 1 }));
    for (var t = Math.max(0, e - 3); t <= e; t++) {
      var px = X(Math.pow(10, t));
      svg.appendChild(k.S("line", { x1: px, y1: 204, x2: px, y2: 210, stroke: "var(--ink-mute)", "stroke-width": 1 }));
      svg.appendChild(k.text(px, 224, tickLab(Math.pow(10, t)), { "text-anchor": "middle", "font-size": 12 }));
    }
    svg.appendChild(k.text(14, 246, "每日需重嵌塊數（塊／日）· 對數刻度", { "font-size": 12, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(14, 270, "單篇 " + perDoc + " 塊 → 本次重嵌 " + inDoc + " 塊" +
      (blockHash.value ? "（塊級雜湊）" : "（未按塊雜湊，整篇重嵌）"), { "font-size": 12, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("變更文件/日", cn(changedDocs));
    k.addStat("需重嵌塊/日", cn(changedBlocks));
    k.addStat("全量重建塊/日", cn(full));
    k.addStat("節省", save.toFixed(1) + "%");
    k.note.textContent = "文件級雜湊不變就整體跳過；變了再按塊雜湊只重嵌受影響的塊。刪除與撤權另需 tombstone 和定期對賬，全量重建不是新鮮度方案。";
  }
  draw();
};
