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
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "把步數上限拉到 12，看終止點是否仍由停滯視窗決定；再調 token 預算，看哪條邊界先觸發。";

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

    var W = 600, H = 300, x0 = 62, x1 = 560, y0 = 68, y1 = 214, maxV = 2500;
    var n = TOK.length, bw = (x1 - x0) / n;
    var sy = function (v) { return y1 - v / maxV * (y1 - y0); };
    var title = reason === "任務完成（final 狀態）" ? "第 " + end + " 步完成：預算與停滯視窗都沒先觸發"
      : "第 " + end + " 步停： " + reason;
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "每步 token 消耗（固定序列）；虛線 = 終止邊界", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 1000, 2000, 2500].forEach(function (t) {
      var y = sy(t);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x0 - 8, y + 4, String(t), { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 - 10, "tokens / 步", { "font-size": 10, fill: "var(--ink-mute)" }));
    [1, 6, 12].forEach(function (r) {
      var x = x0 + (r - 0.5) * bw;
      svg.appendChild(k.text(x, y1 + 18, "第 " + r + " 步", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });

    TOK.forEach(function (v, i) {
      var ran = i < end, isEnd = i === end - 1;
      var fill = !ran ? "var(--bg-surface)" : isEnd ? (ok ? "var(--lab-ok)" : "var(--wrong,#b0344d)") : "var(--blueprint)";
      svg.appendChild(k.S("rect", { x: x0 + i * bw + 2, y: sy(v), width: Math.max(2, bw - 4), height: Math.max(2, y1 - sy(v)), fill: fill, opacity: ran ? 0.92 : 0.5 }));
    });

    var ex = x0 + end * bw;
    svg.appendChild(k.S("line", { x1: ex, y1: y0 - 6, x2: ex, y2: y1 + 4, stroke: "var(--lab-brown-1)", "stroke-width": 1.5, "stroke-dasharray": "4 3" }));
    svg.appendChild(k.text(ex - 4, y0 - 12, "停", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--lab-brown-1)" }));

    var sbY = 252, sbH = 14, sbW = x1 - x0;
    svg.appendChild(k.text(8, sbY + 10, "會話佔用", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: x0, y: sbY, width: sbW, height: sbH, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 }));
    svg.appendChild(k.S("rect", { x: x0, y: sbY, width: Math.max(2, Math.min(1.3, sessPct) * sbW), height: sbH, fill: sessPct > 1 ? "var(--wrong,#b0344d)" : "var(--lab-brown-1)" }));
    svg.appendChild(k.text(x1, sbY + 28, (sessPct * 100).toFixed(0) + "% of 3× 預算", { "text-anchor": "end", "font-size": 10, fill: sessPct > 1 ? "var(--wrong,#b0344d)" : "var(--ink-soft)" }));

    k.show(svg);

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
