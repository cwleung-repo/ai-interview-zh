window.QCUSTOM = window.QCUSTOM || {};
/* t1q7 — 70B 推理視訊記憶體賬：權重 140 GB 固定，2×80 GB 的卡只剩 4 GB 給 KV。
   機制：一條按真實比例畫的 160 GB 賬尺（權重 / 餘量 / KV 預算），
   下面用放大鏡把 4 GB 的 KV 預算放大，裝進所選上下文的一條請求。 */
window.QCUSTOM["t1q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點 2k / 8k / 32k：權重先扣 140 GB，剩下的才是 KV 預算。";

  /* 常量全部來自本題答案：70B × 2 B = 140 GB；2 × 80 GB = 160 GB；320 KB/token；
     餘量按答案的 5–10% 取 10%。派生量（餘量 16、KV 預算 4、每條 KV、卡數）現算。 */
  var CARDS = 2, CARD = 80, TOTAL = CARDS * CARD;      // 160
  var WGB = 140;                                       // 權重
  var MRATE = 0.10, MGB = TOTAL * MRATE;               // 16
  var KVB = TOTAL - WGB - MGB;                         // 4
  var KVPK = 0.32;                                     // GB / 1k token
  var AXIS = 180;                                      // 賬尺右端（留出溢位區）
  var CTX = [2, 8, 32];
  var sel = 2;
  var mob = window.innerWidth <= 640;
  var hadFocus = false;

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.setAttribute("pointer-events", "none");
    return t;
  }
  function R(x, y, w, h, fill, stroke, extra) {
    var a = { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none" };
    if (stroke) a.stroke = stroke;
    if (extra) Object.keys(extra).forEach(function (n) { a[n] = extra[n]; });
    return k.S("rect", a);
  }
  function LN(x1, y1, x2, y2, stroke, w, dash) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke, "stroke-width": w || 1 };
    if (dash) a["stroke-dasharray"] = dash;
    return k.S("line", a);
  }
  function CLS(n) { return Number(n).toFixed(2); }

  function hatch(svg) {
    var defs = k.S("defs", {});
    var p = k.S("pattern", { id: "kvh-t1q7", width: "6", height: "6",
      patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    p.appendChild(k.S("line", { x1: "0", y1: "0", x2: "0", y2: "6",
      stroke: "var(--lab-brown-1, #8a5a2b)", "stroke-width": "1.2" }));
    defs.appendChild(p);
    svg.appendChild(defs);
  }

  function select(i) {
    var f = document.activeElement;
    hadFocus = !!(f && f.getAttribute && f.getAttribute("data-ctx"));
    if (i === sel) { hadFocus = false; return; }
    sel = i;
    draw();
  }

  function chip(x, y, w, h, i) {
    var on = i === sel;
    var ctxk = CTX[i], kv = KVPK * ctxk;
    var g = k.S("g", { role: "button", tabindex: "0", "aria-pressed": on ? "true" : "false",
      "aria-label": ctxk + "k 上下文：一條請求的 KV 是 " + CLS(kv) + " GB" });
    g.setAttribute("data-ctx", String(ctxk));
    g.style.cursor = "pointer";
    var box = R(x, y, w, h, on ? "var(--blueprint-tint-strong)" : "none",
      on ? "var(--blueprint)" : "var(--rule-soft)", { rx: 3, "stroke-width": on ? 2 : 1 });
    g.appendChild(box);
    g.appendChild(T(x + w / 2, y + 16, ctxk + "k", mob ? 13 : 14,
      { fill: on ? "var(--blueprint)" : "var(--ink)", "font-weight": "700", "text-anchor": "middle" }));
    g.appendChild(T(x + w / 2, y + 34, CLS(kv) + " GB", 11,
      { fill: on ? "var(--ink-soft)" : "var(--ink-mute)", "text-anchor": "middle" }));
    g.addEventListener("click", function () { select(i); });
    g.addEventListener("keydown", function (e) {
      var key = e.key;
      if (key === "Enter" || key === " " || key === "Spacebar") { e.preventDefault(); select(i); }
      else if (key === "ArrowRight") { e.preventDefault(); select((i + 1) % CTX.length); }
      else if (key === "ArrowLeft") { e.preventDefault(); select((i + CTX.length - 1) % CTX.length); }
    });
    g.addEventListener("focus", function () {
      box.style.stroke = "var(--blueprint)";
      box.style.strokeWidth = "2px";
      if (!on) box.style.fill = "var(--blueprint-tint)";
    });
    g.addEventListener("blur", function () {
      box.style.stroke = on ? "var(--blueprint)" : "var(--rule-soft)";
      box.style.strokeWidth = "";
      if (!on) box.style.fill = "";
    });
    return g;
  }

  function draw() {
    var ctxk = CTX[sel];
    var kv = KVPK * ctxk;
    var fits2 = Math.floor(KVB / kv + 1e-9);
    var need = Math.ceil((WGB + kv) / (CARD * (1 - MRATE)) - 1e-9);

    var W = mob ? 360 : 720;
    var H = mob ? 400 : 420;
    var svg = k.svgBox("兩張 80 GB 卡的視訊記憶體賬：權重吃掉 140 GB，只剩 4 GB 給 KV");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    hatch(svg);

    /* ---------- 標題 ---------- */
    if (mob) {
      svg.appendChild(T(16, 20, "權重先吃掉 140 GB，", 16, { fill: "var(--ink)", "font-weight": "700" }));
      svg.appendChild(T(16, 42, "KV 只剩 4 GB 預算", 16, { fill: "var(--ink)", "font-weight": "700" }));
      svg.appendChild(T(16, 60, "70B bf16 · 2×80 GB = 160 GB · 0.32 GB/1k token", 11, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(48, 26, "權重先吃掉 140 GB，KV 只剩 4 GB 預算", 17,
        { fill: "var(--ink)", "font-weight": "700" }));
      svg.appendChild(T(48, 46, "70B bf16 · 2 × 80 GB 卡 · 餘量按 10% 留 · 每 1k token 記 0.32 GB",
        11, { fill: "var(--ink-mute)" }));
    }

    /* ---------- 真比例賬尺 ---------- */
    var X0 = mob ? 16 : 48, X1 = mob ? 344 : 648;
    var S = (X1 - X0) / AXIS;
    var xg = function (g) { return X0 + g * S; };
    var barY = mob ? 74 : 68, barH = mob ? 34 : 40, barBot = barY + barH;
    var wEnd = xg(WGB), mEnd = xg(WGB + MGB), capX = xg(TOTAL);
    var kvEnd = xg(WGB + MGB + kv);

    // 空的 KV 預算口袋（虛線），KV 請求會蓋在它上面
    svg.appendChild(R(mEnd, barY, Math.max(1, capX - mEnd), barH, "none",
      "var(--blueprint)", { "stroke-dasharray": "3 3", "stroke-width": 1.2, "fill-opacity": 0.1 }));
    // 權重
    svg.appendChild(R(X0, barY, wEnd - X0, barH, "var(--blueprint)", "none"));
    svg.appendChild(T(X0 + 8, barY + barH / 2 + 5, "權重 140 GB", mob ? 12 : 14,
      { fill: "var(--bg)", "font-weight": "700" }));
    // 餘量
    svg.appendChild(R(wEnd, barY, mEnd - wEnd, barH, "url(#kvh-t1q7)",
      "var(--lab-brown-1, #8a5a2b)", { "fill-opacity": 0.6, "stroke-width": 1 }));
    if (!mob) svg.appendChild(T((wEnd + mEnd) / 2, barY + barH / 2 + 4, "預留 16", 10.5,
      { fill: "var(--ink-soft)", "text-anchor": "middle" }));
    // 一條請求的 KV：先畫口袋內的部分，再畫溢位部分
    var inX = Math.min(kvEnd, capX);
    svg.appendChild(R(mEnd, barY, Math.max(0, inX - mEnd), barH, "var(--blueprint-tint-strong)",
      "var(--blueprint)", { "stroke-width": 1.5 }));
    if (kvEnd > capX) {
      svg.appendChild(R(capX, barY, kvEnd - capX, barH, "url(#kvh-t1q7)",
        "var(--lab-brown-1, #8a5a2b)", { "fill-opacity": 0.55, "stroke-width": 1.5 }));
    }
    // 160 GB 上限線
    svg.appendChild(LN(capX, barY - 6, capX, barBot + 6, "var(--ink)", 2));
    if (!mob) svg.appendChild(T(capX + 5, barY - 10, "2×80 = 160 GB", 10.5,
      { fill: "var(--ink)", "font-weight": "700" }));

    // 刻度
    var axisY = barBot + (mob ? 8 : 10);
    svg.appendChild(LN(X0, axisY, X1, axisY, "var(--rule-soft)", 1));
    [0, 80, 160].forEach(function (gv) {
      var xx = xg(gv);
      svg.appendChild(LN(xx, axisY, xx, axisY + 4, "var(--rule-soft)", 1));
      svg.appendChild(T(xx, axisY + 15, String(gv), mob ? 10 : 10.5,
        { fill: "var(--ink-mute)", "text-anchor": "middle" }));
    });

    // 口袋標註 / 狀態
    if (!mob) {
      svg.appendChild(LN(mEnd, axisY + 6, mEnd, axisY + 12, "var(--lab-brown-1, #8a5a2b)", 1));
      svg.appendChild(LN(mEnd, axisY + 6, capX, axisY + 6, "var(--lab-brown-1, #8a5a2b)", 1));
      svg.appendChild(T(mEnd - 3, axisY + 24, "KV 預算 4 GB", 10.5,
        { fill: "var(--lab-brown-1, #8a5a2b)", "text-anchor": "end", "font-weight": "700" }));
    }
    var status = kv > KVB ? "超出 " + CLS(kv - KVB) + " GB" : "餘 " + CLS(KVB - kv) + " GB";
    var statusY = axisY + 34;
    var statusX = mob ? X1 : (kv > KVB ? capX + 6 : kvEnd + 6);
    svg.appendChild(T(statusX, statusY, status, 10.5,
      { fill: kv > KVB ? "var(--lab-brown-1, #8a5a2b)" : "var(--ink-mute)",
        "font-weight": "700", "text-anchor": mob ? "end" : "start" }));
    if (mob) {
      svg.appendChild(R(16, axisY + 22, 10, 9, "url(#kvh-t1q7)", "var(--lab-brown-1, #8a5a2b)",
        { "fill-opacity": 0.6, "stroke-width": 1 }));
      svg.appendChild(T(30, axisY + 31, "餘量 16 GB", 11, { fill: "var(--ink-mute)" }));
    }

    /* ---------- 放大鏡：4 GB 口袋 ---------- */
    var LX0 = mob ? 16 : 48, LX1 = mob ? 344 : 672;
    var lensY = mob ? 162 : 166, lensH = mob ? 146 : 158, lensBot = lensY + lensH;
    svg.appendChild(R(LX0, lensY, LX1 - LX0, lensH, "none", "var(--rule-soft)", { "stroke-width": 1 }));
    svg.appendChild(T(LX0 + 14, lensY + (mob ? 18 : 20), "放大這 4 GB：併發 KV 全擠在這裡",
      mob ? 11 : 12, { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(T(LX1 - 12, lensY + (mob ? 18 : 20), "0–12 GB", 10,
      { fill: "var(--ink-mute)", "text-anchor": "end" }));

    var RX0 = mob ? 64 : 104, RX1 = mob ? 332 : 648;
    var RS = (RX1 - RX0) / 12;
    var pocketY = lensY + (mob ? 30 : 34), ph = mob ? 22 : 24;
    var demandY = pocketY + ph + (mob ? 20 : 22), dh = ph;
    // 預算口袋
    svg.appendChild(R(RX0, pocketY, 4 * RS, ph, "url(#kvh-t1q7)", "var(--lab-brown-1, #8a5a2b)",
      { "fill-opacity": 0.6, "stroke-width": 1 }));
    svg.appendChild(T(RX0 + 6, pocketY + ph / 2 + 4, "預算 4 GB", 11,
      { fill: "var(--ink-soft)", "font-weight": "700" }));
    // 邊界
    svg.appendChild(LN(RX0 + 4 * RS, pocketY - 6, RX0 + 4 * RS, demandY + dh + 8,
      "var(--lab-brown-1, #8a5a2b)", 1.2, "3 3"));
    // 請求 KV
    var kEnd = RX0 + kv * RS;
    var dIn = Math.min(kEnd, RX0 + 4 * RS);
    svg.appendChild(R(RX0, demandY, Math.max(1, dIn - RX0), dh, "var(--blueprint)",
      "none"));
    if (kEnd > RX0 + 4 * RS) {
      svg.appendChild(R(RX0 + 4 * RS, demandY, kEnd - (RX0 + 4 * RS), dh, "url(#kvh-t1q7)",
        "var(--lab-brown-1, #8a5a2b)", { "fill-opacity": 0.55, "stroke-width": 1.2 }));
      svg.appendChild(T((RX0 + 4 * RS + kEnd) / 2, demandY + dh / 2 + 4, "裝不下 " + CLS(kv - KVB) + " GB",
        11, { fill: "var(--lab-brown-1, #8a5a2b)", "text-anchor": "middle", "font-weight": "700" }));
    } else {
      svg.appendChild(T(kEnd + 8, demandY + dh - 6, "還餘 " + CLS(KVB - kv) + " GB",
        mob ? 10 : 10.5, { fill: "var(--ink-mute)", "font-weight": "700" }));
    }
    svg.appendChild(T(RX0, demandY - 6, "1 條 " + ctxk + "k 請求 = " + CLS(kv) + " GB", 11,
      { fill: "var(--ink-soft)" }));
    // 放大鏡座標軸
    var axY = demandY + dh + (mob ? 16 : 18);
    svg.appendChild(LN(RX0, axY, RX1, axY, "var(--rule-soft)", 1));
    [0, 4, 8, 12].forEach(function (gv) {
      var xx = RX0 + gv * RS;
      svg.appendChild(LN(xx, axY, xx, axY + 4, "var(--rule-soft)", 1));
      svg.appendChild(T(xx, axY + 14, String(gv), 10, { fill: "var(--ink-mute)", "text-anchor": "middle" }));
    });

    /* ---------- 選項 ---------- */
    var chipY = lensBot + (mob ? 16 : 18);
    var cw = mob ? 100 : 112, gap = mob ? 8 : 14, cx = mob ? 16 : 48;
    CTX.forEach(function (c, i) {
      svg.appendChild(chip(cx + i * (cw + gap), chipY, cw, 38, i));
    });
    if (!mob) svg.appendChild(T(672, chipY + 24, "點選上下文，或按 ← →", 10.5,
      { fill: "var(--ink-mute)", "text-anchor": "end" }));
    svg.appendChild(T(mob ? 16 : 48, chipY + 54,
      "權重是常數、KV 隨長度線性漲：約束由最壞長度決定。", mob ? 11 : 10.5,
      { fill: "var(--ink-mute)" }));

    k.show(svg);

    /* ---------- 統計 ---------- */
    k.clearStats();
    k.addStat("每條 KV", CLS(kv) + " GB");
    k.addStat("2 卡可併發", String(fits2) + " 條");
    k.addStat("最少卡數", String(need) + " 張");
    k.addStat("單條佔預算", (kv / KVB).toFixed(2) + "×");
    k.note.textContent = "點 2k / 8k / 32k：權重 140 GB 先扣，再按答案的 5–10% 取 10%（16 GB），兩張 80 GB 只剩 4 GB 給 KV；" +
      "一條 32k 請求就要 10.24 GB。卡數按每張 80 GB 再留 10% 倒推；啟用峰值另算，實際更緊。";

    if (hadFocus) {
      var nx = svg.querySelector('[data-ctx="' + CTX[sel] + '"]');
      if (nx && nx.focus) nx.focus({ preventScroll: true });
      hadFocus = false;
    }
  }

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var m = window.innerWidth <= 640;
      if (m !== mob) { mob = m; draw(); }
    }, 200);
  });
};