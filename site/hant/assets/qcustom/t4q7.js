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

    var cols = opts.map(function (o) {
      var h = Math.min(100, o.lat / MAX * 100), total = Math.max(o.lat, 1);
      var isRec = o.n === rec || (rec === "RAG + LoRA" && o.n === "RAG");
      return '<div style="flex:1 1 0;min-width:0;text-align:center">' +
        '<div style="height:18px;font:10px/1.3 var(--font-mono);color:var(--ink-mute)">' + (isRec ? "★" : "①②③④"[o.t - 1]) + '</div>' +
        '<div style="height:132px;display:flex;align-items:flex-end;border:1px solid var(--rule-soft);background:var(--bg-surface)">' +
        '<div style="width:100%;height:' + h.toFixed(1) + '%;display:flex;flex-direction:column;justify-content:flex-end">' +
        '<div style="height:' + (o.extra / total * 100).toFixed(1) + '%;background:' + (isRec ? "var(--blueprint)" : "var(--rule-strong)") + '"></div>' +
        '<div style="height:' + (BASE / total * 100).toFixed(1) + '%;background:var(--lab-brown-1)"></div>' +
        '</div></div>' +
        '<div style="font:11px/1.6 var(--font-mono);color:' + (isRec ? "var(--blueprint)" : "var(--ink-soft)") + ';font-weight:' + (isRec ? 700 : 400) + '">' + o.n + '</div>' +
        '<div style="font:10px/1.3 var(--font-mono);color:var(--ink-mute)">' + Math.round(o.lat) + 'ms</div></div>';
    }).join("");

    k.stage.innerHTML =
      '<div style="position:relative">' +
      '<div style="position:absolute;left:0;right:0;top:' + (18 + (1 - budget / MAX) * 132).toFixed(1) + 'px;border-top:2px dashed var(--ink);pointer-events:none"></div>' +
      '<div style="display:flex;gap:8px">' + cols + '</div></div>' +
      '<div style="display:flex;justify-content:space-between;font:9px/1.4 var(--font-mono);color:var(--ink-mute);margin-top:4px"><span>0</span><span>延遲 ' + MAX + ' ms · 預算線 ' + budget + ' ms</span></div>' +
      '<div style="margin-top:8px;padding:6px 8px;border-left:3px solid var(--lab-blue);background:var(--bg-surface);font:11px/1.5 var(--font-mono)">' +
      '<b>第一步：提示 + few-shot 基線</b><br><span style="color:var(--ink-mute)">' + Math.round(promptLat) + 'ms · 成本 ① · 不改模型，一週內看瓶頸</span><br>' +
      '<b>基線不夠 → ' + rec + '</b><br><span style="color:var(--ink-mute)">' + Math.round(recLat) + 'ms · 成本 ' + "①②③④"[opts.filter(function (o) { return o.n === rec.split(" ")[0]; })[0].t - 1] + ' · ' + why + '</span></div>';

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
