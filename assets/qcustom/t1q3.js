/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Speculative Decoding Exact Expected Tokens E[L] = (1 - α^(k+1))/(1 - α) & Net Speedup
 *   across low-batch (bandwidth-bound) vs high-batch (compute-bound), grounded in t1.json["t1q3"].
 * - Exact closed-form math (k=5 draft tokens, relative per-draft overhead c=0.05 low-batch vs c=0.25 high-batch):
 *   Net Speedup = E[L] / (1 + k * c), proving why speedup vanishes at large batch or low acceptance α.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var K = 5; // draft tokens per verification step
  var ALPHAS = [
    { a: 0.45, tag: "α=0.45 分布失配", mobTag: "α=0.45", note: "草稿与目标分布差异大或任务发散，频繁回退。" },
    { a: 0.70, tag: "α=0.70 常规对话", mobTag: "α=0.70", note: "中等接受率，低并发下开始产生稳定净加速。" },
    { a: 0.85, tag: "α=0.85 代码/模板", mobTag: "α=0.85", note: "高度可预测文本，平均单次验证推进近 4 个 token。" },
    { a: 0.94, tag: "α=0.94 极高吻合", mobTag: "α=0.94", note: "草稿几乎全中，再送 1 个 bonus token，逼近 5× 理论值。" }
  ];

  var cur = 2; // default α = 0.85
  var highBatch = false; // false: c=0.05 (bandwidth-bound), true: c=0.25 (compute-bound)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选接受率 α 或切换「低并发 / 大 Batch」，算投机解码的精确期望产出与净加速比。";

  function expTokens(a) {
    if (Math.abs(1 - a) < 1e-6) return K + 1;
    return (1 - Math.pow(a, K + 1)) / (1 - a);
  }
  function speedup(a, hi) {
    var c = hi ? 0.25 : 0.05; // relative draft+verify cost per drafted token (示意常数)
    return expTokens(a) / (1 + K * c);
  }

  function draw(focusSel) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var curA = ALPHAS[cur];
    var eTok = expTokens(curA.a);
    var spLow = speedup(curA.a, false);
    var spHi = speedup(curA.a, true);
    var spNow = highBatch ? spHi : spLow;
    var gain = spNow > 1.05;

    var svg = k.svgBox("投机解码：接受率 α 与 Batch 决定的净加速比（k=5）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "投机解码期望接受长度与低并发、大 Batch 净加速比曲线交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "投机解码：E[L] 与净加速比（k=5）" : "投机解码：精确加速比 E[L] / (1 + k·c) 与大 Batch 收益消失机制", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "k=5 步；低并发 c=0.05 vs 大批 c=0.25" : "固定草稿步长 k = 5；E[L] = (1 − α⁶)/(1 − α)；拒绝采样保证边缘分布严格无损", 11.5, { fill: MUTE }));

    // Row 1: Batch regime toggle (2 buttons)
    var mY = 54, mH = 30, gap = 8;
    var mW = (W - padX * 2 - gap) / 2;
    [
      { hi: false, lab: mob ? "低并发带宽区 (c=0.05)" : "低并发交互（带宽受限，验证开销 c=0.05）", col: BP },
      { hi: true, lab: mob ? "大Batch算力区 (c=0.25)" : "大 Batch 高并发（算力受限，挤占开销 c=0.25）", col: BROWN }
    ].forEach(function (md, mi) {
      var bx = padX + mi * (mW + gap);
      var on = highBatch === md.hi;
      svg.appendChild(k.S("rect", {
        x: bx, y: mY, width: mW, height: mH, rx: 6,
        fill: on ? md.col : BG, stroke: on ? md.col : RULE, "stroke-width": on ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + mW / 2, mY + 19, md.lab, 11.5, {
        "text-anchor": "middle", "font-weight": on ? 700 : 500, fill: on ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: mY, width: mW, height: mH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "batch-" + mi,
        "aria-pressed": on ? "true" : "false",
        "aria-label": md.lab
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { highBatch = md.hi; draw("batch-" + mi); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); highBatch = md.hi; draw("batch-" + mi); }
        else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); highBatch = !highBatch; draw("batch-" + (highBatch ? 1 : 0)); }
      });
      svg.appendChild(hit);
    });

    // Row 2: 4 alpha buttons
    var aY = 92, aH = 30, aW = (W - padX * 2 - gap * 3) / 4;
    ALPHAS.forEach(function (item, idx) {
      var bx = padX + idx * (aW + gap);
      var active = idx === cur;
      svg.appendChild(k.S("rect", {
        x: bx, y: aY, width: aW, height: aH, rx: 6,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + aW / 2, aY + 19, mob ? item.mobTag : item.tag, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: aY, width: aW, height: aH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "a-" + idx,
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.tag + "，净加速比 " + speedup(item.a, highBatch).toFixed(2) + " 倍"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw("a-" + idx); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw("a-" + idx); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % ALPHAS.length; draw("a-" + cur); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + ALPHAS.length - 1) % ALPHAS.length; draw("a-" + cur); }
      });
      svg.appendChild(hit);
    });

    // Speedup curves plot: X = alpha in [0.3, 1.0], Y = speedup in [0, 5.0x]
    var pY = 134, pH = mob ? 248 : 228;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 42 : 56), cR = W - padX - (mob ? 18 : 28);
    var cT = pY + 26, cB = pY + pH - 36;
    var cW = cR - cL, cH = cB - cT;
    function px(a) { return cL + ((a - 0.30) / 0.70) * cW; }
    function py(s) { return cB - (s / 5.0) * cH; }

    // Grid Y: 0x, 1x (break-even!), 2x, 3x, 4x, 5x
    [0, 1, 2, 3, 4, 5].forEach(function (v) {
      svg.appendChild(k.S("line", {
        x1: cL, y1: py(v), x2: cR, y2: py(v),
        stroke: v === 1 ? BROWN : RULE, "stroke-width": v === 1 ? 1.4 : 1,
        "stroke-dasharray": v === 0 ? "" : (v === 1 ? "5,3" : "3,3")
      }));
      svg.appendChild(T(cL - 6, py(v) + 4, v + "×", 11.5, { "text-anchor": "end", fill: v === 1 ? BROWN : MUTE, "font-weight": v === 1 ? 700 : 400 }));
    });
    svg.appendChild(T(cR - 4, py(1) + 14, mob ? "1.0× 平衡线" : "1.0× 盈亏平衡线（低于此反变慢）", 11.5, { "text-anchor": "end", fill: BROWN, "font-weight": 600 }));

    // X ticks
    [0.4, 0.6, 0.8, 1.0].forEach(function (v) {
      svg.appendChild(T(px(v), cB + 16, v.toFixed(1), 11.5, { "text-anchor": v === 1.0 ? "end" : "middle", fill: MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "净加速比（倍）", 11.5, { "font-weight": 600, fill: INK }));
    svg.appendChild(T(cL + cW / 2, cB + 31, "单步接受率 α", 11.5, { "text-anchor": "middle", fill: INK }));

    // Both curves (low-batch blue, high-batch brown)
    var samples = [];
    for (var s = 0.30; s <= 1.001; s += 0.035) samples.push(Math.min(1, s));
    var dLow = samples.map(function (a, i) { return (i === 0 ? "M " : "L ") + px(a) + " " + py(speedup(a, false)); }).join(" ");
    var dHi = samples.map(function (a, i) { return (i === 0 ? "M " : "L ") + px(a) + " " + py(speedup(a, true)); }).join(" ");
    svg.appendChild(k.S("path", { d: dLow, fill: "none", stroke: BP, "stroke-width": highBatch ? 1.5 : 2.8, "stroke-dasharray": highBatch ? "5,3" : "" }));
    svg.appendChild(k.S("path", { d: dHi, fill: "none", stroke: BROWN, "stroke-width": highBatch ? 2.8 : 1.5, "stroke-dasharray": highBatch ? "" : "5,3" }));

    svg.appendChild(T(px(0.98), py(speedup(0.98, false)) - 8, "低并发", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BP }));
    svg.appendChild(T(px(0.98), py(speedup(0.98, true)) + 16, "大 Batch", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BROWN }));

    // Highlight selected point
    var hx = px(curA.a), hy = py(spNow);
    var hCol = highBatch ? BROWN : BP;
    svg.appendChild(k.S("line", { x1: hx, y1: hy, x2: hx, y2: cB, stroke: hCol, "stroke-width": 1.2, "stroke-dasharray": "3,3" }));
    svg.appendChild(k.S("circle", { cx: hx, cy: hy, r: 7, fill: hCol, stroke: BG, "stroke-width": 2 }));
    var labLeft = curA.a > 0.75;
    svg.appendChild(T(labLeft ? hx - 10 : hx + 10, hy - 10, spNow.toFixed(2) + "×（E[L]=" + eTok.toFixed(2) + "）", 11.5, {
      "text-anchor": labLeft ? "end" : "start", "font-weight": 700, fill: hCol
    }));

    // Bottom takeaway strip
    var botY = pY + pH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: gain ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: gain ? BP : BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, curA.note, 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 47, highBatch ? "大 Batch 已卡算力，验证额外算力吞掉收益。" : "低并发卡带宽，一次前向验 k+1 个 token 赚足吞吐。", 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 73, "注意：draft 与 target 必须共享 tokenizer 与模板。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, curA.tag + "：" + curA.note + (highBatch ? " 大 Batch 算力受限时收益明显收窄。" : " 低并发带宽受限时收益最大。"), 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "工程避坑：共享 tokenizer 与 chat 模板；T>0 必须用拒绝采样不能贪心，否则分布偏移。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("单次验证期望产出 E[L]", eTok.toFixed(2) + " tokens（k=" + K + "，含 bonus）");
    k.addStat("当前工况净加速比", spNow.toFixed(2) + "×（" + (highBatch ? "大 Batch" : "低并发") + "，" + (gain ? "净加速" : "无收益/倒挂") + "）");
    k.addStat("输出分布保证", "严格无损（与原目标模型同分布）");
    k.note.textContent = "点选接受率 α 或切换低并发 / 大 Batch：观察投机解码何时跑出 3×+ 加速，何时在大 Batch 算力区跌破 1×。";

    if (focusSel) {
      var el = svg.querySelector('[data-sel="' + focusSel + '"]');
      if (el) el.focus();
    }
  }

  draw(null);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(null); }
  });
};
