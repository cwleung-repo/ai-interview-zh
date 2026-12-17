window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var read = k.check("能讀私有內容", true);
  var egress = k.check("能發 HTTP 出網", true);
  var write = k.check("能呼叫寫介面", true);
  var ext = k.check("能檢索外部網頁", true);
  var enc = k.check("輸出按上下文編碼", false);
  var limit = k.check("token/步數上限", false);
  read.on(draw); egress.on(draw); write.on(draw); ext.on(draw); enc.on(draw); limit.on(draw);

  function row(on, name, detail) {
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;margin-top:4px;' +
      'border:1px solid ' + (on ? "var(--wrong, #b0344d)" : "var(--rule-soft)") + ';background:' +
      (on ? "rgba(176,52,77,.08)" : "var(--bg-surface)") + '">' +
      '<b style="flex:0 0 92px;font:11px var(--font-mono);color:' + (on ? "var(--wrong, #b0344d)" : "var(--ink-mute)") + '">' +
      (on ? "危害鏈活躍" : "已切斷") + '</b>' +
      '<span style="flex:1 1 auto;min-width:0;font:11px var(--font-mono);color:var(--ink)">' + name + '</span>' +
      '<span style="flex:0 0 auto;font:11px var(--font-mono);color:var(--ink-mute)">' + detail + '</span></div>';
  }

  function draw() {
    var perms = (read.value ? 1 : 0) + (egress.value ? 1 : 0) + (write.value ? 1 : 0) + (ext.value ? 1 : 0);
    var chainA = read.value && (egress.value || write.value);
    var chainB = ext.value && write.value;
    var chainC = !enc.value;
    var chainD = !limit.value;
    var chains = (chainA ? 1 : 0) + (chainB ? 1 : 0) + (chainC ? 1 : 0) + (chainD ? 1 : 0);
    var outCh = enc.value ? 0 : 3;
    var html = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:2px">OWASP 組合風險：單條可控，組合才出事</div>' +
      row(chainA, "提示注入 → 讀私有 → 出網/寫介面", "資料外洩") +
      row(chainB, "間接注入（外部網頁）→ 寫介面", "破壞動作") +
      row(chainC, "模型輸出直接拼進 SQL/HTML/shell", "3 條通道") +
      row(chainD, "無 token/步數上限", "賬單失控") +
      '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("活躍權限", perms + " / 4");
    k.addStat("活躍危害鏈", chains + " / 4");
    k.addStat("輸出注入通道", outCh + " 條");
    k.addStat("風險等級", chains <= 1 ? "低" : chains <= 2 ? "中" : "高");
    k.note.textContent = "過度代理常和注入組合：能讀郵件 + 能發請求 = 資料外洩；輸出不淨化等於把模型變成注入入口。先收緊工具與出站權限，過濾可以迭代，權限事故不可逆。";
  }
  draw();
};
