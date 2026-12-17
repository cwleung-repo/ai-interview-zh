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
    var body = rows.map(function (row) {
      var share = row[1] / full * 100;
      return '<div style="display:grid;grid-template-columns:76px minmax(0,1fr) 62px;gap:8px;align-items:center;margin:6px 0">' +
        '<span style="font:11px/1.3 var(--font-mono);color:var(--ink-soft);overflow-wrap:anywhere">' + row[0] + '</span>' +
        '<div style="height:16px;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
        '<div style="height:100%;width:' + bar(row[1]).toFixed(1) + '%;background:' + row[3] + '"></div></div>' +
        '<span style="font:10px/1.3 var(--font-mono);text-align:right;color:var(--ink)">' + (row[1] >= 1000 ? (row[1] / 1000).toFixed(2) + "B" : row[1].toFixed(1) + "M") + '</span></div>' +
        '<div style="font:9px/1.3 var(--font-mono);color:var(--ink-mute);margin:-4px 0 6px 84px">' + row[2] + ' · 佔全量 ' + share.toFixed(2) + '%</div>';
    }).join("");

    k.stage.innerHTML =
      '<div style="font:11px/1.5 var(--font-mono);color:var(--ink-mute);margin-bottom:6px">可訓練引數量（log 軸 0.1M – 10B）· d=' + d + '，L=' + L + '</div>' +
      body +
      '<div style="display:flex;justify-content:space-between;font:9px/1.4 var(--font-mono);color:var(--ink-mute);margin-top:2px"><span>0.1M</span><span>1M</span><span>100M</span><span>10B</span></div>' +
      '<div style="margin-top:10px;padding:6px 8px;border-left:3px solid var(--lab-brown-1);background:var(--bg-surface);font:11px/1.5 var(--font-mono)">' +
      '推薦：<b>' + rec + '</b><br><span style="color:var(--ink-mute)">' + reason + '；prefix 額外 KV ≈ ' + kvMB.toFixed(1) + ' MB/請求</span></div>';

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
