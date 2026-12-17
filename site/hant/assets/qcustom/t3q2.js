window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var st = k.check("結構化輸出 json_schema", true);
  var fc = k.check("函式呼叫 tool_calls", true);
  var n = k.slider("並行工具呼叫", 1, 4, 2, 1, function (v) { return v + " 個"; });
  var val = k.check("宿主做引數語義校驗", true);
  function draw() {
    var S = st.value, F = fc.value, N = n.value, V = val.value;
    var msgs = S && F ? 3 + N : F ? 2 + N : S ? 1 : 0;
    var checks = F && V ? 3 * N : 0;
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">控制流：模型 → 宿主 → 工具 → 回傳 → 模型繼續</div>';
    if (S) html += '<div style="border:1px solid var(--rule);background:rgba(53,83,255,.06);padding:6px 10px;margin:4px 0"><b>結構化輸出</b> · 約束解碼按 schema 產出欄位，無副作用</div>';
    if (F) {
      html += '<div style="border:1px solid var(--rule);background:rgba(53,83,255,.06);padding:6px 10px;margin:4px 0"><b>函式呼叫</b> · assistant 發 tool_calls 陣列（' + N + ' 項，每項帶 id/name/args）</div>';
      for (var i = 1; i <= N; i++) html += '<div style="padding:3px 0 3px 14px;font:12px var(--font-mono);color:var(--ink-soft)">↳ 宿主執行工具 ' + i + ' → tool 訊息帶同一 id 回傳</div>';
      html += '<div style="padding:3px 0 3px 14px;font:12px var(--font-mono);color:' + (V ? "var(--lab-ok)" : "var(--wrong)") + '">' + (V ? "宿主校驗：範圍 / 列舉 / 權限（3×" + N + " 項）" : "未做語義校驗：型別對 ≠ 值合理，可能寫髒資料") + '</div>';
    }
    if (!S && !F) html += '<div style="font:12px var(--font-mono);color:var(--wrong)">至少選擇一種模式</div>';
    if (S && F) html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-top:4px">常見組合：先函式呼叫取數，再用結構化輸出定稿</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("訊息往返", msgs + " 條");
    k.addStat("tool_call_id 配對", F ? N + " 組" : "0 組");
    k.addStat("宿主校驗項", checks);
    k.addStat("副作用", F ? "可能有（工具執行）" : "無");
    k.note.textContent = "結構化輸出是格式問題（可解析、無副作用）；函式呼叫是控制流問題（有 id 配對、宿主執行、引數必須做語義與權限校驗）。";
  }
  st.on(draw); fc.on(draw); n.on(draw); val.on(draw); draw();
};
