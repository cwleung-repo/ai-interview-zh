window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var st = k.check("结构化输出 json_schema", true);
  var fc = k.check("函数调用 tool_calls", true);
  var n = k.slider("并行工具调用", 1, 4, 2, 1, function (v) { return v + " 个"; });
  var val = k.check("宿主做参数语义校验", true);
  function draw() {
    var S = st.value, F = fc.value, N = n.value, V = val.value;
    var msgs = S && F ? 3 + N : F ? 2 + N : S ? 1 : 0;
    var checks = F && V ? 3 * N : 0;
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">控制流：模型 → 宿主 → 工具 → 回传 → 模型继续</div>';
    if (S) html += '<div style="border:1px solid var(--rule);background:rgba(53,83,255,.06);padding:6px 10px;margin:4px 0"><b>结构化输出</b> · 约束解码按 schema 产出字段，无副作用</div>';
    if (F) {
      html += '<div style="border:1px solid var(--rule);background:rgba(53,83,255,.06);padding:6px 10px;margin:4px 0"><b>函数调用</b> · assistant 发 tool_calls 数组（' + N + ' 项，每项带 id/name/args）</div>';
      for (var i = 1; i <= N; i++) html += '<div style="padding:3px 0 3px 14px;font:12px var(--font-mono);color:var(--ink-soft)">↳ 宿主执行工具 ' + i + ' → tool 消息带同一 id 回传</div>';
      html += '<div style="padding:3px 0 3px 14px;font:12px var(--font-mono);color:' + (V ? "var(--lab-ok)" : "var(--wrong)") + '">' + (V ? "宿主校验：范围 / 枚举 / 权限（3×" + N + " 项）" : "未做语义校验：类型对 ≠ 值合理，可能写脏数据") + '</div>';
    }
    if (!S && !F) html += '<div style="font:12px var(--font-mono);color:var(--wrong)">至少选择一种模式</div>';
    if (S && F) html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-top:4px">常见组合：先函数调用取数，再用结构化输出定稿</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("消息往返", msgs + " 条");
    k.addStat("tool_call_id 配对", F ? N + " 组" : "0 组");
    k.addStat("宿主校验项", checks);
    k.addStat("副作用", F ? "可能有（工具执行）" : "无");
    k.note.textContent = "结构化输出是格式问题（可解析、无副作用）；函数调用是控制流问题（有 id 配对、宿主执行、参数必须做语义与权限校验）。";
  }
  st.on(draw); fc.on(draw); n.on(draw); val.on(draw); draw();
};
