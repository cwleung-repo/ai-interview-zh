window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q13"] = function (k) {
  k.ctrls.innerHTML = "";
  var DECODE_SLOT = 8;        // 每步给在跑 decode 的请求留的毫秒槽
  var DECODE_RESERVE = 256;   // 每步预算里留给 decode 的 token 数
  var PREFILL_RATE = 10000;   // 示意：prefill 每秒 token 数

  var prompt = 32768, budget = 2048;

  var p = k.slider("prompt tokens", 4096, 32768, 32768, 4096, function (v) { return (v / 1024) + "k"; });
  var b = k.slider("每步 token 预算", 512, 8192, 2048, 512, function (v) { return v; });

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "把每步预算从 2048 拖到 512，看第二行的条变细变密：邻居的 ITL 尖刺更低，但长请求的 TTFT 变长。";

  function draw() {
    prompt = p.value; budget = b.value;
    var chunkTok = Math.max(64, budget - DECODE_RESERVE);
    var prefillMs = prompt / PREFILL_RATE * 1000;

    // 实际每块 token 数（最后一块可能不满）
    var chunks = Math.ceil(prompt / chunkTok);
    var parts = [];
    var rest = prompt, maxStep = 0;
    for (var i = 0; i < chunks; i++) {
      var tok = Math.min(chunkTok, rest);
      var work = tok / PREFILL_RATE * 1000;
      var step = work + DECODE_SLOT;
      if (step > maxStep) maxStep = step;
      parts.push({ tok: tok, work: work, step: step });
      rest -= tok;
    }
    var ttftMs = prefillMs + chunks * DECODE_SLOT;

    var W = 600, H = 300, x0 = 64, x1 = 566;
    var span = Math.max(prefillMs, ttftMs, 1);
    var axisMax = Math.max(500, Math.ceil(span / 500) * 500);
    var bx = function (v) { return x0 + (v / axisMax) * (x1 - x0); };
    var y1 = 84, y2 = 128, bh = 24, cy1 = y1 + bh / 2, cy2 = y2 + bh / 2;

    var lead = chunks <= 1
      ? "预算 ≥ prompt：未真正分块"
      : chunks + " 块：ITL 尖刺 " + k.fmt(prefillMs, 0) + " → " + k.fmt(maxStep, 0) + " ms";
    var svg = k.svgBox(lead + "；TTFT " + (ttftMs / 1000).toFixed(2) + " s");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);

    svg.appendChild(k.text(8, 21, lead, { "font-size": 13, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 39, "TTFT " + (ttftMs / 1000).toFixed(2) + " s；条长 = 邻居 decode 的等待", { "font-size": 10, fill: "var(--ink-mute)" }));

    // 竖向网格 + x 轴刻度：0 / 500 / 1000 / … ms
    for (var t = 0; t <= axisMax; t += 500) {
      var gx = bx(t);
      svg.appendChild(k.S("line", { x1: gx, y1: y1 - 10, x2: gx, y2: 226, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: gx, y1: 226, x2: gx, y2: 231, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(gx, 246, String(t), { "text-anchor": "middle", "font-size": 9, fill: "var(--ink-mute)" }));
    }
    svg.appendChild(k.S("line", { x1: x0, y1: 226, x2: x1, y2: 226, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(x0, 266, "时间（ms）", { "font-size": 9, fill: "var(--ink-mute)" }));

    // 两条泳道底
    [y1, y2].forEach(function (y) {
      svg.appendChild(k.S("rect", { x: x0, y: y, width: x1 - x0, height: bh, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
    svg.appendChild(k.text(8, cy1 + 4, "不分块", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, cy2 + 4, "分块", { "font-size": 10, fill: "var(--ink)" }));

    // 第一行：一整段 prefill 独占，邻居整段等不到 token
    var monoEnd = bx(prefillMs);
    svg.appendChild(k.S("rect", { x: x0, y: y1 + 1, width: Math.max(2, monoEnd - x0), height: bh - 2, fill: "var(--blueprint)", opacity: 0.95 }));
    var monoLab = k.fmt(prefillMs, 0) + " ms";
    if (x1 - monoEnd > 78) {
      svg.appendChild(k.text(monoEnd + 6, cy1 + 4, monoLab, { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));
    } else {
      svg.appendChild(k.text(monoEnd - 5, cy1 + 4, monoLab, { "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: "#fff" }));
    }

    // 第二行：每步 = 8 ms decode 槽 + 一块 prefill
    var tNow = 0;
    parts.forEach(function (q) {
      var a = bx(tNow), d = bx(tNow + DECODE_SLOT), e = bx(tNow + q.work + DECODE_SLOT);
      svg.appendChild(k.S("rect", { x: a, y: y2 + 1, width: Math.max(1, d - a), height: bh - 2, fill: "var(--lab-brown-1, #8a5a2b)" }));
      svg.appendChild(k.S("rect", { x: d, y: y2 + 1, width: Math.max(1, e - d), height: bh - 2, fill: "var(--blueprint)", opacity: 0.9 }));
      tNow += q.work + DECODE_SLOT;
    });
    var first = parts[0];
    svg.appendChild(k.text(bx(DECODE_SLOT) + 3, y2 - 6, k.fmt(first.step, 0) + " ms / 步", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));

    // 分块后长请求的 TTFT 终点
    var tx = Math.min(bx(ttftMs), x1);
    svg.appendChild(k.S("line", { x1: tx, y1: y2 + bh, x2: tx, y2: y2 + bh + 8, stroke: "var(--blueprint)", "stroke-width": 1 }));
    svg.appendChild(k.text(tx, y2 + bh + 20, "TTFT " + (ttftMs / 1000).toFixed(2) + " s", { "text-anchor": "end", "font-size": 9, fill: "var(--blueprint)" }));

    // 唯一注解：尖刺就发生在这段独占区间
    var ax = bx(prefillMs * 0.34);
    svg.appendChild(k.S("line", { x1: ax, y1: 66, x2: ax, y2: y1 - 1, stroke: "var(--blueprint)", "stroke-width": 1, "stroke-dasharray": "3 2" }));
    svg.appendChild(k.S("circle", { cx: ax, cy: y1 - 1, r: 2.2, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(ax + 6, 62, "ITL 尖刺：邻居整段拿不到 token", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));

    // 图例
    svg.appendChild(k.S("rect", { x: 8, y: 184, width: 10, height: 10, fill: "var(--lab-brown-1, #8a5a2b)" }));
    svg.appendChild(k.text(22, 193, "decode 槽 8 ms", { "font-size": 9, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: 156, y: 184, width: 10, height: 10, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(170, 193, "prefill 块", { "font-size": 9, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(8, 284, "估算：prefill 10k tok/s；预算按 token，不按请求数。", { "font-size": 9, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("分块数", chunks + " 块");
    k.addStat("最长 ITL 尖刺", k.fmt(maxStep, 0) + " ms");
    k.addStat("TTFT", (ttftMs / 1000).toFixed(2) + " s");
    k.addStat("不分块尖刺", k.fmt(prefillMs, 0) + " ms");
    k.note.textContent = "按 prefill 10k tok/s、每步 8ms decode 槽估算：预算越小，ITL 越平，但 TTFT 与 kernel 启动次数上升；预算的单位是 token，不是请求数。";
  }
  p.on(draw); b.on(draw); draw();
};
