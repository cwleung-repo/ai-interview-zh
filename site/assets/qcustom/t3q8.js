window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var TOK = [950, 1380, 760, 1620, 1240, 2080, 900, 1500, 1120, 1740, 1310, 2380];
  var SESSION_MULT = 3;

  var sCap = k.slider("步数上限", 1, 12, 6, 1, function (v) { return v + " 步"; });
  var sTok = k.slider("token 预算", 2, 40, 12, 1, function (v) { return v + "k"; });
  var sStall = k.slider("停滞窗口 k", 1, 4, 2, 1, function (v) { return "连续 " + v + " 步"; });
  var sNeed = k.slider("需要子任务数", 2, 8, 5, 1, function (v) { return v; });
  var sStuck = k.slider("卡在第几步", 2, 8, 4, 1, function (v) { return "第 " + v + " 步起"; });
  var sRet = k.slider("会话内重试次数", 0, 3, 1, 1, function (v) { return v + " 次"; });
  [sCap, sTok, sStall, sNeed, sStuck, sRet].forEach(function (c) { c.on(draw); });

  function draw() {
    var cap = sCap.value, budget = sTok.value * 1000, kwin = sStall.value, retries = sRet.value;
    var need = sNeed.value, stuck = sStuck.value;
    var used = 0, end = 0, reason = "", done = 0, ok = false;
    for (var i = 0; i < TOK.length; i++) {
      used += TOK[i];
      if (used > budget) { end = i + 1; reason = "token 预算耗尽"; break; }
      if (i + 1 > cap) { end = cap; reason = "步数上限"; break; }
      if (i + 1 <= Math.min(need, stuck - 1)) done = i + 1;
      if (done >= need) { end = i + 1; reason = "任务完成（final 状态）"; ok = true; break; }
      if ((i + 1) - done >= kwin) { end = i + 1; reason = "连续无进展"; break; }
    }
    if (!reason) { end = cap; reason = "步数上限"; }
    used = TOK.slice(0, end).reduce(function (a, b) { return a + b; }, 0);
    var sessTotal = used * (retries + 1), sessBudget = SESSION_MULT * budget;
    var sessPct = sessTotal / sessBudget;
    var maxTok = Math.max.apply(null, TOK);

    var cols = "";
    for (var j = 0; j < TOK.length; j++) {
      var ran = j < end, isEnd = j === end - 1;
      var col = !ran ? "var(--bg-surface)" : (isEnd ? (ok ? "var(--lab-ok)" : "var(--wrong)") : "var(--blueprint)");
      cols += '<div style="flex:1 1 0;min-width:0">' +
        '<div style="height:78px;display:flex;align-items:flex-end;border-bottom:1px solid var(--rule);background:var(--bg-surface)">' +
        '<div style="width:100%;height:' + (TOK[j] / maxTok * 100).toFixed(0) + '%;background:' + col + ';' + (isEnd ? "outline:2px solid " + (ok ? "var(--lab-ok)" : "var(--wrong)") + ";outline-offset:1px" : "") + '"></div></div>' +
        '<div style="font:9px/1.7 var(--font-mono);text-align:center;color:' + (isEnd ? "var(--ink)" : "var(--ink-mute)") + '">' + (j + 1) + '</div></div>';
    }
    var stops = '<div style="display:flex;justify-content:space-between;font:10px/1.4 var(--font-mono);color:var(--ink-mute);margin-top:2px">' +
      '<span>步耗：950→2380 tok 的固定序列</span><span>第 ' + end + ' 步停</span></div>';
    var bar = '<div style="margin-top:10px;font:10px/1.5 var(--font-mono);color:var(--ink-mute)">会话总额（含 ' + retries + ' 次重试）</div>' +
      '<div style="position:relative;height:20px;border:1px solid var(--rule);background:var(--bg-surface);margin-top:3px">' +
      '<div style="position:absolute;left:0;top:0;bottom:0;width:' + Math.min(100, sessPct * 100).toFixed(1) + '%;background:' + (sessPct > 1 ? "var(--wrong)" : "var(--lab-brown-1)") + '"></div></div>';
    k.stage.innerHTML =
      '<div style="font:11px/1.5 var(--font-mono);margin-bottom:8px">终止：<b style="color:' + (ok ? "var(--lab-ok)" : "var(--wrong)") + '">' + reason + '</b></div>' +
      '<div style="display:flex;gap:3px;align-items:flex-end">' + cols + '</div>' + stops + bar +
      '<div style="font:11px/1.5 var(--font-mono);color:' + (sessPct > 1 ? "var(--wrong)" : "var(--ink-soft)") + ';margin-top:8px">' +
      (sessPct > 1 ? "重试把会话总额推过 3×单请求预算：应拒绝重试或降级，而不是硬跑。" :
        (ok ? "四个上限都没触发，且完成判据 " + need + "/" + need + "。" : "上限按步/token/会话分开设；任一触顶即停并返回部分结果。")) + '</div>';

    k.clearStats();
    k.addStat("终止原因", reason);
    k.addStat("结束步数", end + " / 12");
    k.addStat("累计 token", used);
    k.addStat("子任务", done + " / " + need);
    k.addStat("会话占用", (sessPct * 100).toFixed(0) + "%");
    k.note.textContent = "模拟一条前几步推进子任务、之后重复同一 observation 指纹的循环。步数/ token 上限只是停住循环，替代不了 final 状态；重试按单请求计额会绕过预算，所以要按会话计。";
  }
  draw();
};
