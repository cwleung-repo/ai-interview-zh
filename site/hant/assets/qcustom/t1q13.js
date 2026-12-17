window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q13"] = function (k) {
  k.ctrls.innerHTML = "";
  var DECODE_SLOT = 8;        // 每步給在跑 decode 的請求留的毫秒槽
  var DECODE_RESERVE = 256;   // 每步預算裡留給 decode 的 token 數
  var PREFILL_RATE = 10000;   // 示意：prefill 每秒 token 數

  var prompt = 32768, budget = 2048;

  var p = k.slider("prompt tokens", 4096, 32768, 32768, 4096, function (v) { return (v / 1024) + "k"; });
  var b = k.slider("每步 token 預算", 512, 8192, 2048, 512, function (v) { return v; });

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "把每步預算從 2048 拖到 512，看第二行的條變細變密：鄰居的 ITL 尖刺更低，但長請求的 TTFT 變長。";

  function draw() {
    prompt = p.value; budget = b.value;
    var chunkTok = Math.max(64, budget - DECODE_RESERVE);
    var prefillMs = prompt / PREFILL_RATE * 1000;

    // 實際每塊 token 數（最後一塊可能不滿）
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
      ? "預算 ≥ prompt：未真正分塊"
      : chunks + " 塊：ITL 尖刺 " + k.fmt(prefillMs, 0) + " → " + k.fmt(maxStep, 0) + " ms";
    var svg = k.svgBox(lead + "；TTFT " + (ttftMs / 1000).toFixed(2) + " s");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);

    svg.appendChild(k.text(8, 21, lead, { "font-size": 13, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 39, "TTFT " + (ttftMs / 1000).toFixed(2) + " s；條長 = 鄰居 decode 的等待", { "font-size": 10, fill: "var(--ink-mute)" }));

    // 豎向網格 + x 軸刻度：0 / 500 / 1000 / … ms
    for (var t = 0; t <= axisMax; t += 500) {
      var gx = bx(t);
      svg.appendChild(k.S("line", { x1: gx, y1: y1 - 10, x2: gx, y2: 226, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: gx, y1: 226, x2: gx, y2: 231, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(gx, 246, String(t), { "text-anchor": "middle", "font-size": 9, fill: "var(--ink-mute)" }));
    }
    svg.appendChild(k.S("line", { x1: x0, y1: 226, x2: x1, y2: 226, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(x0, 266, "時間（ms）", { "font-size": 9, fill: "var(--ink-mute)" }));

    // 兩條泳道底
    [y1, y2].forEach(function (y) {
      svg.appendChild(k.S("rect", { x: x0, y: y, width: x1 - x0, height: bh, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
    svg.appendChild(k.text(8, cy1 + 4, "不分塊", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, cy2 + 4, "分塊", { "font-size": 10, fill: "var(--ink)" }));

    // 第一行：一整段 prefill 獨佔，鄰居整段等不到 token
    var monoEnd = bx(prefillMs);
    svg.appendChild(k.S("rect", { x: x0, y: y1 + 1, width: Math.max(2, monoEnd - x0), height: bh - 2, fill: "var(--blueprint)", opacity: 0.95 }));
    var monoLab = k.fmt(prefillMs, 0) + " ms";
    if (x1 - monoEnd > 78) {
      svg.appendChild(k.text(monoEnd + 6, cy1 + 4, monoLab, { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));
    } else {
      svg.appendChild(k.text(monoEnd - 5, cy1 + 4, monoLab, { "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: "#fff" }));
    }

    // 第二行：每步 = 8 ms decode 槽 + 一塊 prefill
    var tNow = 0;
    parts.forEach(function (q) {
      var a = bx(tNow), d = bx(tNow + DECODE_SLOT), e = bx(tNow + q.work + DECODE_SLOT);
      svg.appendChild(k.S("rect", { x: a, y: y2 + 1, width: Math.max(1, d - a), height: bh - 2, fill: "var(--lab-brown-1, #8a5a2b)" }));
      svg.appendChild(k.S("rect", { x: d, y: y2 + 1, width: Math.max(1, e - d), height: bh - 2, fill: "var(--blueprint)", opacity: 0.9 }));
      tNow += q.work + DECODE_SLOT;
    });
    var first = parts[0];
    svg.appendChild(k.text(bx(DECODE_SLOT) + 3, y2 - 6, k.fmt(first.step, 0) + " ms / 步", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));

    // 分塊後長請求的 TTFT 終點
    var tx = Math.min(bx(ttftMs), x1);
    svg.appendChild(k.S("line", { x1: tx, y1: y2 + bh, x2: tx, y2: y2 + bh + 8, stroke: "var(--blueprint)", "stroke-width": 1 }));
    svg.appendChild(k.text(tx, y2 + bh + 20, "TTFT " + (ttftMs / 1000).toFixed(2) + " s", { "text-anchor": "end", "font-size": 9, fill: "var(--blueprint)" }));

    // 唯一註解：尖刺就發生在這段獨佔區間
    var ax = bx(prefillMs * 0.34);
    svg.appendChild(k.S("line", { x1: ax, y1: 66, x2: ax, y2: y1 - 1, stroke: "var(--blueprint)", "stroke-width": 1, "stroke-dasharray": "3 2" }));
    svg.appendChild(k.S("circle", { cx: ax, cy: y1 - 1, r: 2.2, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(ax + 6, 62, "ITL 尖刺：鄰居整段拿不到 token", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));

    // 圖例
    svg.appendChild(k.S("rect", { x: 8, y: 184, width: 10, height: 10, fill: "var(--lab-brown-1, #8a5a2b)" }));
    svg.appendChild(k.text(22, 193, "decode 槽 8 ms", { "font-size": 9, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: 156, y: 184, width: 10, height: 10, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(170, 193, "prefill 塊", { "font-size": 9, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(8, 284, "估算：prefill 10k tok/s；預算按 token，不按請求數。", { "font-size": 9, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("分塊數", chunks + " 塊");
    k.addStat("最長 ITL 尖刺", k.fmt(maxStep, 0) + " ms");
    k.addStat("TTFT", (ttftMs / 1000).toFixed(2) + " s");
    k.addStat("不分塊尖刺", k.fmt(prefillMs, 0) + " ms");
    k.note.textContent = "按 prefill 10k tok/s、每步 8ms decode 槽估算：預算越小，ITL 越平，但 TTFT 與 kernel 啟動次數上升；預算的單位是 token，不是請求數。";
  }
  p.on(draw); b.on(draw); draw();
};
