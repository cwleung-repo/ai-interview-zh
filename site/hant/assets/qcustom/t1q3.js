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
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var K = 5; // draft tokens per verification step
  var ALPHAS = [
    { a: 0.45, tag: "α=0.45 分佈失配", mobTag: "α=0.45", note: "草稿與目標分佈差異大或任務發散，頻繁回退。" },
    { a: 0.70, tag: "α=0.70 常規對話", mobTag: "α=0.70", note: "中等接受率，低併發下開始產生穩定淨加速。" },
    { a: 0.85, tag: "α=0.85 程式碼/模板", mobTag: "α=0.85", note: "高度可預測文字，平均單次驗證推進近 4 個 token。" },
    { a: 0.94, tag: "α=0.94 極高吻合", mobTag: "α=0.94", note: "草稿幾乎全中，再送 1 個 bonus token，逼近 5× 理論值。" }
  ];

  var cur = 2; // default α = 0.85
  var highBatch = false; // false: c=0.05 (bandwidth-bound), true: c=0.25 (compute-bound)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選接受率 α 或切換「低併發 / 大 Batch」，算投機解碼的精確期望產出與淨加速比。";

  function expTokens(a) {
    if (Math.abs(1 - a) < 1e-6) return K + 1;
    return (1 - Math.pow(a, K + 1)) / (1 - a);
  }
  function speedup(a, hi) {
    var c = hi ? 0.25 : 0.05; // relative draft+verify cost per drafted token (示意常數)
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

    var svg = k.svgBox("投機解碼：接受率 α 與 Batch 決定的淨加速比（k=5）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "投機解碼期望接受長度與低併發、大 Batch 淨加速比曲線互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "投機解碼：E[L] 與淨加速比（k=5）" : "投機解碼：精確加速比 E[L] / (1 + k·c) 與大 Batch 收益消失機制", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "k=5 步；低併發 c=0.05 vs 大批 c=0.25" : "固定草稿步長 k = 5；E[L] = (1 − α⁶)/(1 − α)；拒絕取樣保證邊緣分佈嚴格無損", 11.5, { fill: MUTE }));

    // Row 1: Batch regime toggle (2 buttons)
    var mY = 54, mH = 30, gap = 8;
    var mW = (W - padX * 2 - gap) / 2;
    [
      { hi: false, lab: mob ? "低併發頻寬區 (c=0.05)" : "低併發互動（頻寬受限，驗證開銷 c=0.05）", col: BP },
      { hi: true, lab: mob ? "大Batch算力區 (c=0.25)" : "大 Batch 高併發（算力受限，擠佔開銷 c=0.25）", col: BROWN }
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
        "aria-label": item.tag + "，淨加速比 " + speedup(item.a, highBatch).toFixed(2) + " 倍"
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
    svg.appendChild(T(cR - 4, py(1) + 14, mob ? "1.0× 平衡線" : "1.0× 盈虧平衡線（低於此反變慢）", 11.5, { "text-anchor": "end", fill: BROWN, "font-weight": 600 }));

    // X ticks
    [0.4, 0.6, 0.8, 1.0].forEach(function (v) {
      svg.appendChild(T(px(v), cB + 16, v.toFixed(1), 11.5, { "text-anchor": v === 1.0 ? "end" : "middle", fill: MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "淨加速比（倍）", 11.5, { "font-weight": 600, fill: INK }));
    svg.appendChild(T(cL + cW / 2, cB + 31, "單步接受率 α", 11.5, { "text-anchor": "middle", fill: INK }));

    // Both curves (low-batch blue, high-batch brown)
    var samples = [];
    for (var s = 0.30; s <= 1.001; s += 0.035) samples.push(Math.min(1, s));
    var dLow = samples.map(function (a, i) { return (i === 0 ? "M " : "L ") + px(a) + " " + py(speedup(a, false)); }).join(" ");
    var dHi = samples.map(function (a, i) { return (i === 0 ? "M " : "L ") + px(a) + " " + py(speedup(a, true)); }).join(" ");
    svg.appendChild(k.S("path", { d: dLow, fill: "none", stroke: BP, "stroke-width": highBatch ? 1.5 : 2.8, "stroke-dasharray": highBatch ? "5,3" : "" }));
    svg.appendChild(k.S("path", { d: dHi, fill: "none", stroke: BROWN, "stroke-width": highBatch ? 2.8 : 1.5, "stroke-dasharray": highBatch ? "" : "5,3" }));

    svg.appendChild(T(px(0.98), py(speedup(0.98, false)) - 8, "低併發", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BP }));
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
      svg.appendChild(T(padX + 12, botY + 47, highBatch ? "大 Batch 已卡算力，驗證額外算力吞掉收益。" : "低併發卡頻寬，一次前向驗 k+1 個 token 賺足吞吐。", 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 73, "注意：draft 與 target 必須共享 tokenizer 與模板。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, curA.tag + "：" + curA.note + (highBatch ? " 大 Batch 算力受限時收益明顯收窄。" : " 低併發頻寬受限時收益最大。"), 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "工程避坑：共享 tokenizer 與 chat 模板；T>0 必須用拒絕取樣不能貪心，否則分佈偏移。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("單次驗證期望產出 E[L]", eTok.toFixed(2) + " tokens（k=" + K + "，含 bonus）");
    k.addStat("當前工況淨加速比", spNow.toFixed(2) + "×（" + (highBatch ? "大 Batch" : "低併發") + "，" + (gain ? "淨加速" : "無收益/倒掛") + "）");
    k.addStat("輸出分佈保證", "嚴格無損（與原目標模型同分布）");
    k.note.textContent = "點選接受率 α 或切換低併發 / 大 Batch：觀察投機解碼何時跑出 3×+ 加速，何時在大 Batch 算力區跌破 1×。";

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
