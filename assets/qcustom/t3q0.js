window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q0"] = function (k) {
  k.ctrls.innerHTML = "";

  var cTool = k.check("启用工具（ReAct）", true);
  var sNeed = k.slider("任务需要的工具步数", 1, 6, 4, 1, function (v) { return v + " 步"; });
  var sFail = k.slider("工具失败率", 0, 40, 15, 5, function (v) { return v + "%"; });
  var sTrim = k.slider("观察保留比例", 10, 100, 100, 10, function (v) { return v + "%"; });
  var sWin = k.slider("上下文窗口", 4, 64, 16, 4, function (v) { return v + "k"; });
  [cTool, sNeed, sFail, sTrim, sWin].forEach(function (c) { c.on(draw); });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖动任务步数或失败率，看 ReAct 轮数与观察回填怎样把上下文推过窗口；再关掉工具，看证据链直接消失。";

  function draw() {
    var tool = cTool.value, need = sNeed.value, fail = sFail.value / 100, trim = sTrim.value / 100, winK = sWin.value;
    var rounds = tool ? Math.min(12, Math.max(need, Math.ceil(need / Math.max(0.6, 1 - fail)))) : need;
    var obs = tool ? Math.round(1500 * trim) + (trim < 1 ? 120 : 0) : 0;
    var perStep = tool ? obs : 600;
    var ctx = 800 + rounds * perStep + 400;
    var occ = ctx / (winK * 1024);
    var maxTok = Math.max(perStep, 1);

    var W = 600, H = 300, x0 = 62, x1 = 548, y0 = 70, y1 = 204, maxTok = 2000;
    var n = Math.max(1, rounds), bw = (x1 - x0) / n;
    var sy = function (v) { return y1 - Math.min(v, maxTok) / maxTok * (y1 - y0); };
    var title = tool ? "ReAct " + rounds + " 轮：每步回填 " + obs + " token，上下文占 " + (occ * 100).toFixed(0) + "% 窗口"
      : "纯 CoT：没有观察回填，也没有外部证据";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "每轮回填上下文的观察量（token）；虚线 = 上下文窗口", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 1000, 2000].forEach(function (t) {
      var y = sy(t);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x0 - 8, y + 4, String(t), { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 - 10, "tokens/轮", { "font-size": 10, fill: "var(--ink-mute)" }));

    for (var i = 0; i < n; i++) {
      var h = Math.max(2, y1 - sy(perStep));
      svg.appendChild(k.S("rect", { x: x0 + i * bw + 2, y: sy(perStep), width: Math.max(2, bw - 4), height: h, fill: tool ? "var(--blueprint)" : "var(--ink-mute)", opacity: tool ? 0.9 : 0.45 }));
    }
    [1, Math.ceil(n / 2), n].forEach(function (r) {
      svg.appendChild(k.text(x0 + (r - 0.5) * bw, y1 + 18, "第 " + r + " 轮", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.text(x1 - 6, y0 - 10, "窗口 " + winK + "k", { "text-anchor": "end", "font-size": 10, fill: "var(--lab-brown-1)" }));

    var cy = 242, cw = x1 - x0;
    svg.appendChild(k.text(8, cy + 13, "上下文占用", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: x0, y: cy, width: cw, height: 18, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 }));
    svg.appendChild(k.S("rect", { x: x0, y: cy, width: Math.max(2, Math.min(1, occ) * cw), height: 18, fill: occ > 1 ? "var(--wrong,#b0344d)" : "var(--lab-brown-1)" }));
    svg.appendChild(k.S("line", { x1: x1, y1: cy - 3, x2: x1, y2: cy + 21, stroke: "var(--ink)", "stroke-width": 1.5, "stroke-dasharray": "3 2" }));
    svg.appendChild(k.text(x1 - 4, cy + 31, (occ * 100).toFixed(0) + "% of " + winK + "k", { "text-anchor": "end", "font-size": 10, fill: occ > 1 ? "var(--wrong,#b0344d)" : "var(--ink-soft)" }));
    if (occ > 1) svg.appendChild(k.text(8, 292, "原始指令被挤出窗口：先裁观察或摘要，别加轮数。", { "font-size": 10, fill: "var(--wrong,#b0344d)" }));

    k.show(svg);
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
