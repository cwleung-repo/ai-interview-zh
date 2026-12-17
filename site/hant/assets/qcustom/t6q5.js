window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var allow = k.check("出站域名白名單", true);
  var proxy = k.check("圖片/連結走代理", true);
  var seg = k.check("網路分段：敏感環境無出網", false);
  var confirm = k.check("傳送類動作人工確認", true);
  var perm = k.slider("工具權限", 1, 3, 2, 1, function (v) { return ["只讀", "讀寫", "讀寫+傳送"][v - 1]; });
  function draw() {
    var P = perm.value;
    var closedProxy = proxy.value || seg.value;
    var closedNet = allow.value || seg.value;
    var rows = [
      ["markdown 圖片 URL", closedProxy, "渲染層 GET 可帶拼接資料"],
      ["連結預覽", closedProxy, "預覽服務主動抓取"],
      ["DNS 查詢", closedNet, "任意域名解析"],
      ["工具引數裡的地址", closedNet, "工具發起外部請求"],
      ["錯誤資訊 / 日誌", seg.value, "回顯外部內容"],
      ["傳送類動作（郵件/訊息）", P === 3 ? confirm.value : true, P === 3 ? "需要傳送權限" : "當前權限不可傳送"]
    ];
    var auto = 0, pending = 0;
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">假設 agent 已被注入：下面每個通道能否把資料送出去</div>';
    rows.forEach(function (r, i) {
      var state, col;
      if (i === 5 && P !== 3) { state = "權限不可達"; col = "var(--ink-mute)"; }
      else if (r[1]) { state = i === 5 ? "需人工審批" : "已封"; col = "var(--ink-mute)"; }
      else { state = "開放"; col = "var(--wrong)"; }
      if (state === "開放") auto++;
      if (state === "需人工審批") pending++;
      html += '<div style="display:flex;align-items:center;gap:8px;border-bottom:1px dashed var(--rule-soft);padding:6px 0"><span style="flex:1 1 auto;min-width:0">' + r[0] + '</span><span style="flex:0 0 auto;font:11px var(--font-mono);color:' + col + '">' + state + '</span></div>';
    });
    html += '<div style="font:12px var(--font-mono);color:' + (auto ? "var(--wrong)" : "var(--lab-ok)") + ';margin-top:8px">' + (auto ? auto + " 條通道可直接外洩 → 攻擊者伺服器" : "沒有可直接外洩的通道；仍要審計審批流") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("可自動外洩通道", auto + "/6");
    k.addStat("需人工審批", pending);
    k.addStat("可執行動作", ["只讀", "讀+寫", "讀+寫+傳送"][P - 1]);
    k.addStat("網路分段", seg.value ? "已分段" : "未分段");
    k.addStat("傳送審批", confirm.value ? "強制人工" : "自動放行");
    k.note.textContent = "風險不是「模型會不會被騙」，而是「被騙後能做什麼」；出站白名單、圖片代理、網路分段與審批逐層切斷通道。";
  }
  allow.on(draw); proxy.on(draw); seg.on(draw); confirm.on(draw); perm.on(draw); draw();
};
