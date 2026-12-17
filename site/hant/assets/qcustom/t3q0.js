window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q0"] = function (k) {
  k.ctrls.innerHTML = "";

  var cTool = k.check("啟用工具（ReAct）", true);
  var sNeed = k.slider("任務需要的工具步數", 1, 6, 4, 1, function (v) { return v + " 步"; });
  var sFail = k.slider("工具失敗率", 0, 40, 15, 5, function (v) { return v + "%"; });
  var sTrim = k.slider("觀察保留比例", 10, 100, 100, 10, function (v) { return v + "%"; });
  var sWin = k.slider("上下文視窗", 4, 64, 16, 4, function (v) { return v + "k"; });
  [cTool, sNeed, sFail, sTrim, sWin].forEach(function (c) { c.on(draw); });

  function draw() {
    var tool = cTool.value, need = sNeed.value, fail = sFail.value / 100, trim = sTrim.value / 100, winK = sWin.value;
    var rounds = tool ? Math.min(12, Math.max(need, Math.ceil(need / Math.max(0.6, 1 - fail)))) : need;
    var obs = tool ? Math.round(1500 * trim) + (trim < 1 ? 120 : 0) : 0;
    var perStep = tool ? obs : 600;
    var ctx = 800 + rounds * perStep + 400;
    var occ = ctx / (winK * 1024);
    var maxTok = Math.max(perStep, 1);

    var tiles = "";
    for (var i = 1; i <= rounds; i++) {
      var h = Math.max(8, perStep / maxTok * 100);
      var fill = tool ? "var(--blueprint)" : "var(--rule-strong)";
      tiles += '<div style="flex:1 1 0;min-width:0">' +
        '<div style="height:64px;display:flex;align-items:flex-end;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
        '<div style="width:100%;height:' + h.toFixed(0) + '%;background:' + fill + '"></div></div>' +
        '<div style="font:9px/1.6 var(--font-mono);text-align:center;color:var(--ink-mute)">' + i + '</div></div>';
    }
    tiles += '<div style="flex:0 0 34px;display:flex;flex-direction:column;justify-content:center;font:10px/1.4 var(--font-mono);color:var(--ink)">→ final</div>';

    var meter = '<div style="position:relative;height:18px;border:1px solid var(--rule-soft);background:var(--bg-surface);margin-top:8px">' +
      '<div style="position:absolute;left:0;top:0;bottom:0;width:' + Math.min(100, occ * 100).toFixed(1) + '%;background:' + (occ > 1 ? "var(--wrong)" : "var(--lab-brown-1)") + '"></div>' +
      '<div style="position:absolute;left:100%;top:-4px;bottom:-4px;border-left:2px dashed var(--ink)"></div></div>';

    k.stage.innerHTML =
      '<div style="font:11px/1.5 var(--font-mono);color:var(--ink-mute);margin-bottom:6px">' +
      (tool ? "ReAct：思考 → 行動 → 觀察（每格一步，柱高 = 回填上下文的觀察量）" : "純 CoT：一次性長思考，沒有觀察回填，也沒有外部校驗") + '</div>' +
      '<div style="display:flex;gap:4px;align-items:flex-end">' + tiles + '</div>' +
      meter +
      '<div style="display:flex;justify-content:space-between;font:10px/1.4 var(--font-mono);color:var(--ink-mute);margin-top:4px">' +
      '<span>上下文 ' + ctx + " tokens</span><span>視窗 " + winK + "k · 佔用 " + (occ * 100).toFixed(0) + '%</span></div>' +
      (occ > 1 ? '<div style="font:11px/1.5 var(--font-mono);color:var(--wrong);margin-top:6px">原始指令被擠出視窗：先裁觀察或摘要，別加輪數。</div>' :
        (tool ? '<div style="font:11px/1.5 var(--font-mono);color:var(--ink-soft);margin-top:6px">觀察改變了下一步推理，每步都可審計；代價是延遲與失敗面。</div>' :
          '<div style="font:11px/1.5 var(--font-mono);color:var(--wrong);margin-top:6px">沒有工具動作：中間結論無法被外部資料推翻。</div>'));

    k.clearStats();
    k.addStat("輪數", rounds + (tool ? "（含重試）" : "" ));
    k.addStat("觀察/步", tool ? obs + " tok" : "0（無觀察）");
    k.addStat("上下文", (occ * 100).toFixed(0) + "% 視窗");
    k.addStat("外部證據", tool ? need + " 條" : "0 條");
    k.note.textContent = tool
      ? "輪數按 need/(1-失敗率) 估重試；觀察裁剪到 " + (trim * 100).toFixed(0) + "% 時保留摘要指標。重試會疊加延遲：每輪多一次工具呼叫。"
      : "純 CoT 只在引數內部自洽：上下文裡只有推理文字，沒有可被資料推翻的中間結論，失敗也無法歸因到具體工具。";
  }
  draw();
};
