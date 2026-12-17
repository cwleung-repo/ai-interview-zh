window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var BASE = 250, MAX = 1500;

  var typeLabel = k.E("label");
  typeLabel.appendChild(k.E("span", "", "缺什么"));
  typeLabel.appendChild(document.createTextNode(" "));
  var sel = k.E("select");
  sel.setAttribute("aria-label", "问题类型");
  [["know", "知识"], ["beh", "行为"], ["both", "两者"]].forEach(function (o) {
    var op = k.E("option", "", o[1]); op.value = o[0]; if (o[0] === "know") op.selected = true; sel.appendChild(op);
  });
  typeLabel.appendChild(sel);
  k.ctrls.appendChild(typeLabel);
  k.ctrls.appendChild(document.createTextNode(" "));

  var sFreq = k.slider("知识更新 次/月", 0, 30, 4, 1, function (v) { return v + " 次"; });
  var sBud = k.slider("延迟预算", 200, 1500, 800, 50, function (v) { return v + " ms"; });
  var sFew = k.slider("few-shot 长度", 0, 4000, 800, 100, function (v) { return v + " tok"; });
  var sRag = k.slider("检索+重排", 50, 400, 180, 10, function (v) { return v + " ms"; });
  var cCite = k.check("需要引用与权限", true);
  [sFreq, sBud, sFew, sRag, cCite].forEach(function (c) { c.on(draw); });
  sel.addEventListener("change", draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖动 few-shot 长度或检索延迟，看四根条相对 800ms 预算线的位置；知识型超预算时先优化检索，不是换微调。";

  function draw() {
    var type = sel.value, budget = sBud.value, few = sFew.value, rag = sRag.value;
    var promptLat = BASE + few / 10;              // prefill 按 10k tok/s 示意，随时长线性增长
    var ragLat = BASE + rag + 800 / 10;           // 检索后上下文约 800 tok
    var lowLat = BASE;                            // 合并后的 LoRA / 全量：与基座同价
    var opts = [
      { n: "提示", t: 1, lat: promptLat, extra: few / 10 },
      { n: "RAG", t: 2, lat: ragLat, extra: rag + 80 },
      { n: "LoRA", t: 3, lat: lowLat, extra: 0 },
      { n: "全量", t: 4, lat: lowLat, extra: 0 }
    ];
    var rec = type === "know" ? "RAG" : (type === "beh" ? "LoRA" : "RAG + LoRA");
    var recLat = rec === "RAG" ? ragLat : (rec === "LoRA" ? lowLat : ragLat);
    var why = type === "know" ? "知识型：要可更新、可引用、可权限控制" :
      (type === "beh" ? "行为型：格式/语气/术语/拒答，微调改的是行为" : "两者都有：先 RAG 保事实，再用 LoRA 调行为");
    if (type !== "beh" && cCite.value) why += "；引用与 ACL 只能在检索层做";
    if (recLat > budget) why = rec === "RAG" ? "超预算：优化检索链（缓存、并行、减重排）；微调替代不了知识" : "超预算：先减 few-shot 再谈方案";

    var W = 600, H = 300, x0 = 70, x1 = 550, y0 = 70, y1 = 210, mx = MAX;
    var sy = function (v) { return y1 - Math.min(v, mx) / mx * (y1 - y0); };
    var title = "提示 " + Math.round(promptLat) + "ms / RAG " + Math.round(ragLat) + "ms / 合并 " + Math.round(lowLat) + "ms · 预算 " + budget + "ms";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "四方案延迟（base 250ms + prefill/检索）；虚线 = 预算", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 500, 1000, 1500].forEach(function (t) {
      var y = sy(t);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x0 - 8, y + 4, String(t), { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 - 10, "延迟 ms", { "font-size": 10, fill: "var(--ink-mute)" }));

    var bw = (x1 - x0) / 4, by = sy(budget);
    svg.appendChild(k.S("line", { x1: x0, y1: by, x2: x1, y2: by, stroke: "var(--lab-brown-1)", "stroke-width": 1.5, "stroke-dasharray": "4 3" }));
    svg.appendChild(k.text(x1 - 4, by - 8, "预算 " + budget + "ms", { "text-anchor": "end", "font-size": 10, fill: "var(--lab-brown-1)" }));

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
    k.addStat("基线", "提示 " + Math.round(promptLat) + "ms");
    k.addStat("目标", rec + " " + Math.round(recLat) + "ms");
    k.addStat("预算余量", (budget - recLat >= 0 ? "+" : "") + Math.round(budget - recLat) + "ms");
    k.addStat("更新频率", sFreq.value + " 次/月");
    k.addStat("上下文", few + " tok few-shot");
    k.note.textContent = "延迟 = 250ms 基座 + prefill（few-shot 按 10k tok/s 线性增长）+ 检索/重排；合并后的 LoRA 与基座同价。成本档 ①提示 < ②RAG < ③LoRA < ④全量 来自答案的排序，不是厂商报价；知识型不要用微调替代检索。";
  }
  draw();
};
