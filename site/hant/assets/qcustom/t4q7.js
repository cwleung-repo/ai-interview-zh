window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var BASE = 250, MAX = 1500;

  var typeLabel = k.E("label");
  typeLabel.appendChild(k.E("span", "", "缺什麼"));
  typeLabel.appendChild(document.createTextNode(" "));
  var sel = k.E("select");
  sel.setAttribute("aria-label", "問題型別");
  [["know", "知識"], ["beh", "行為"], ["both", "兩者"]].forEach(function (o) {
    var op = k.E("option", "", o[1]); op.value = o[0]; if (o[0] === "know") op.selected = true; sel.appendChild(op);
  });
  typeLabel.appendChild(sel);
  k.ctrls.appendChild(typeLabel);
  k.ctrls.appendChild(document.createTextNode(" "));

  var sFreq = k.slider("知識更新 次/月", 0, 30, 4, 1, function (v) { return v + " 次"; });
  var sBud = k.slider("延遲預算", 200, 1500, 800, 50, function (v) { return v + " ms"; });
  var sFew = k.slider("few-shot 長度", 0, 4000, 800, 100, function (v) { return v + " tok"; });
  var sRag = k.slider("檢索+重排", 50, 400, 180, 10, function (v) { return v + " ms"; });
  var cCite = k.check("需要引用與權限", true);
  [sFreq, sBud, sFew, sRag, cCite].forEach(function (c) { c.on(draw); });
  sel.addEventListener("change", draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動 few-shot 長度或檢索延遲，看四根條相對 800ms 預算線的位置；知識型超預算時先最佳化檢索，不是換微調。";

  function draw() {
    var type = sel.value, budget = sBud.value, few = sFew.value, rag = sRag.value;
    var promptLat = BASE + few / 10;              // prefill 按 10k tok/s 示意，隨時長線性增長
    var ragLat = BASE + rag + 800 / 10;           // 檢索後上下文約 800 tok
    var lowLat = BASE;                            // 合併後的 LoRA / 全量：與基座同價
    var opts = [
      { n: "提示", t: 1, lat: promptLat, extra: few / 10 },
      { n: "RAG", t: 2, lat: ragLat, extra: rag + 80 },
      { n: "LoRA", t: 3, lat: lowLat, extra: 0 },
      { n: "全量", t: 4, lat: lowLat, extra: 0 }
    ];
    var rec = type === "know" ? "RAG" : (type === "beh" ? "LoRA" : "RAG + LoRA");
    var recLat = rec === "RAG" ? ragLat : (rec === "LoRA" ? lowLat : ragLat);
    var why = type === "know" ? "知識型：要可更新、可引用、可權限控制" :
      (type === "beh" ? "行為型：格式/語氣/術語/拒答，微調改的是行為" : "兩者都有：先 RAG 保事實，再用 LoRA 調行為");
    if (type !== "beh" && cCite.value) why += "；引用與 ACL 只能在檢索層做";
    if (recLat > budget) why = rec === "RAG" ? "超預算：最佳化檢索鏈（快取、並行、減重排）；微調替代不了知識" : "超預算：先減 few-shot 再談方案";

    var W = 600, H = 300, x0 = 70, x1 = 550, y0 = 70, y1 = 210, mx = MAX;
    var sy = function (v) { return y1 - Math.min(v, mx) / mx * (y1 - y0); };
    var title = "提示 " + Math.round(promptLat) + "ms / RAG " + Math.round(ragLat) + "ms / 合併 " + Math.round(lowLat) + "ms · 預算 " + budget + "ms";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "四方案延遲（base 250ms + prefill/檢索）；虛線 = 預算", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 500, 1000, 1500].forEach(function (t) {
      var y = sy(t);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x0 - 8, y + 4, String(t), { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 - 10, "延遲 ms", { "font-size": 10, fill: "var(--ink-mute)" }));

    var bw = (x1 - x0) / 4, by = sy(budget);
    svg.appendChild(k.S("line", { x1: x0, y1: by, x2: x1, y2: by, stroke: "var(--lab-brown-1)", "stroke-width": 1.5, "stroke-dasharray": "4 3" }));
    svg.appendChild(k.text(x1 - 4, by - 8, "預算 " + budget + "ms", { "text-anchor": "end", "font-size": 10, fill: "var(--lab-brown-1)" }));

    opts.forEach(function (o, i) {
      var x = x0 + i * bw + 12, w = bw - 24, isRec = o.n === rec || (rec === "RAG + LoRA" && o.n === "RAG");
      var extraH = Math.max(0, sy(BASE) - sy(o.lat));
      svg.appendChild(k.S("rect", { x: x, y: sy(BASE), width: w, height: y1 - sy(BASE), fill: "var(--lab-brown-1)", opacity: 0.8 }));
      if (extraH > 0) svg.appendChild(k.S("rect", { x: x, y: sy(o.lat), width: w, height: extraH, fill: isRec ? "var(--blueprint)" : "var(--rule-strong)" }));
      svg.appendChild(k.text(x + w / 2, y1 + 17, o.n, { "text-anchor": "middle", "font-size": 11, "font-weight": isRec ? 700 : 400, fill: isRec ? "var(--blueprint)" : "var(--ink)" }));
      svg.appendChild(k.text(x + w / 2, sy(o.lat) - 6, Math.round(o.lat) + "ms", { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: o.lat > budget ? "var(--wrong,#b0344d)" : "var(--ink)" }));
    });
    svg.appendChild(k.text(8, 286, why, { "font-size": 10, fill: recLat > budget ? "var(--wrong,#b0344d)" : "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("基線", "提示 " + Math.round(promptLat) + "ms");
    k.addStat("目標", rec + " " + Math.round(recLat) + "ms");
    k.addStat("預算餘量", (budget - recLat >= 0 ? "+" : "") + Math.round(budget - recLat) + "ms");
    k.addStat("更新頻率", sFreq.value + " 次/月");
    k.addStat("上下文", few + " tok few-shot");
    k.note.textContent = "延遲 = 250ms 基座 + prefill（few-shot 按 10k tok/s 線性增長）+ 檢索/重排；合併後的 LoRA 與基座同價。成本檔 ①提示 < ②RAG < ③LoRA < ④全量 來自答案的排序，不是廠商報價；知識型不要用微調替代檢索。";
  }
  draw();
};
