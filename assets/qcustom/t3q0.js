window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q0"] = function (k) {
  k.ctrls.innerHTML = "";

  var cTool = k.check("启用工具（ReAct）", true);
  var sNeed = k.slider("任务需要的工具步数", 1, 6, 4, 1, function (v) { return v + " 步"; });
  var sFail = k.slider("工具失败率", 0, 40, 15, 5, function (v) { return v + "%"; });
  var sTrim = k.slider("观察保留比例", 10, 100, 100, 10, function (v) { return v + "%"; });
  var sWin = k.slider("上下文窗口", 4, 64, 16, 4, function (v) { return v + "k"; });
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
      (tool ? "ReAct：思考 → 行动 → 观察（每格一步，柱高 = 回填上下文的观察量）" : "纯 CoT：一次性长思考，没有观察回填，也没有外部校验") + '</div>' +
      '<div style="display:flex;gap:4px;align-items:flex-end">' + tiles + '</div>' +
      meter +
      '<div style="display:flex;justify-content:space-between;font:10px/1.4 var(--font-mono);color:var(--ink-mute);margin-top:4px">' +
      '<span>上下文 ' + ctx + " tokens</span><span>窗口 " + winK + "k · 占用 " + (occ * 100).toFixed(0) + '%</span></div>' +
      (occ > 1 ? '<div style="font:11px/1.5 var(--font-mono);color:var(--wrong);margin-top:6px">原始指令被挤出窗口：先裁观察或摘要，别加轮数。</div>' :
        (tool ? '<div style="font:11px/1.5 var(--font-mono);color:var(--ink-soft);margin-top:6px">观察改变了下一步推理，每步都可审计；代价是延迟与失败面。</div>' :
          '<div style="font:11px/1.5 var(--font-mono);color:var(--wrong);margin-top:6px">没有工具动作：中间结论无法被外部数据推翻。</div>'));

    k.clearStats();
    k.addStat("轮数", rounds + (tool ? "（含重试）" : "" ));
    k.addStat("观察/步", tool ? obs + " tok" : "0（无观察）");
    k.addStat("上下文", (occ * 100).toFixed(0) + "% 窗口");
    k.addStat("外部证据", tool ? need + " 条" : "0 条");
    k.note.textContent = tool
      ? "轮数按 need/(1-失败率) 估重试；观察裁剪到 " + (trim * 100).toFixed(0) + "% 时保留摘要指针。重试会叠加延迟：每轮多一次工具调用。"
      : "纯 CoT 只在参数内部自洽：上下文里只有推理文本，没有可被数据推翻的中间结论，失败也无法归因到具体工具。";
  }
  draw();
};
