window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var TOK = [950, 1380, 760, 1620, 1240, 2080, 900, 1500, 1120, 1740, 1310, 2380];
  var SESSION_MULT = 3;

  var sCap = k.slider("步數上限", 1, 12, 6, 1, function (v) { return v + " 步"; });
  var sTok = k.slider("token 預算", 2, 40, 12, 1, function (v) { return v + "k"; });
  var sStall = k.slider("停滯視窗 k", 1, 4, 2, 1, function (v) { return "連續 " + v + " 步"; });
  var sNeed = k.slider("需要子任務數", 2, 8, 5, 1, function (v) { return v; });
  var sStuck = k.slider("卡在第幾步", 2, 8, 4, 1, function (v) { return "第 " + v + " 步起"; });
  var sRet = k.slider("會話內重試次數", 0, 3, 1, 1, function (v) { return v + " 次"; });
  [sCap, sTok, sStall, sNeed, sStuck, sRet].forEach(function (c) { c.on(draw); });

  function draw() {
    var cap = sCap.value, budget = sTok.value * 1000, kwin = sStall.value, retries = sRet.value;
    var need = sNeed.value, stuck = sStuck.value;
    var used = 0, end = 0, reason = "", done = 0, ok = false;
    for (var i = 0; i < TOK.length; i++) {
      used += TOK[i];
      if (used > budget) { end = i + 1; reason = "token 預算耗盡"; break; }
      if (i + 1 > cap) { end = cap; reason = "步數上限"; break; }
      if (i + 1 <= Math.min(need, stuck - 1)) done = i + 1;
      if (done >= need) { end = i + 1; reason = "任務完成（final 狀態）"; ok = true; break; }
      if ((i + 1) - done >= kwin) { end = i + 1; reason = "連續無進展"; break; }
    }
    if (!reason) { end = cap; reason = "步數上限"; }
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
    var bar = '<div style="margin-top:10px;font:10px/1.5 var(--font-mono);color:var(--ink-mute)">會話總額（含 ' + retries + ' 次重試）</div>' +
      '<div style="position:relative;height:20px;border:1px solid var(--rule);background:var(--bg-surface);margin-top:3px">' +
      '<div style="position:absolute;left:0;top:0;bottom:0;width:' + Math.min(100, sessPct * 100).toFixed(1) + '%;background:' + (sessPct > 1 ? "var(--wrong)" : "var(--lab-brown-1)") + '"></div></div>';
    k.stage.innerHTML =
      '<div style="font:11px/1.5 var(--font-mono);margin-bottom:8px">終止：<b style="color:' + (ok ? "var(--lab-ok)" : "var(--wrong)") + '">' + reason + '</b></div>' +
      '<div style="display:flex;gap:3px;align-items:flex-end">' + cols + '</div>' + stops + bar +
      '<div style="font:11px/1.5 var(--font-mono);color:' + (sessPct > 1 ? "var(--wrong)" : "var(--ink-soft)") + ';margin-top:8px">' +
      (sessPct > 1 ? "重試把會話總額推過 3×單請求預算：應拒絕重試或降級，而不是硬跑。" :
        (ok ? "四個上限都沒觸發，且完成判據 " + need + "/" + need + "。" : "上限按步/token/會話分開設；任一觸頂即停並返回部分結果。")) + '</div>';

    k.clearStats();
    k.addStat("終止原因", reason);
    k.addStat("結束步數", end + " / 12");
    k.addStat("累計 token", used);
    k.addStat("子任務", done + " / " + need);
    k.addStat("會話佔用", (sessPct * 100).toFixed(0) + "%");
    k.note.textContent = "模擬一條前幾步推進子任務、之後重複同一 observation 指紋的迴圈。步數/ token 上限只是停住迴圈，替代不了 final 狀態；重試按單請求計額會繞過預算，所以要按會話計。";
  }
  draw();
};
