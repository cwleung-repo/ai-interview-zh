/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Online A/B Testing Repeated-Peeking False Positive Rate (FPR) Inflation Curve
 *   + User-Hash Bucketing & Hard Guardrail Checklist grounded in knowledge/full/t5.json["t5q8"].
 * - Exact mathematical theorem: Armitage-McPherson-Rowe (1969) repeated two-sided normal significance
 *   tests at nominal alpha=0.05 across k equal-spaced looks (k=1:5.0%, 2:8.3%, 5:14.2%, 10:19.3%, 20:24.8%).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q8"] = function (k) {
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

  // Exact two-sided repeated-significance-test Type-I error at nominal alpha = 0.05
  // (Armitage, McPherson & Rowe 1969, equal-spaced cumulative looks under H0)
  var ALPHA = 0.05;
  var POINTS = [
    {
      k: 1, fpr: 0.050, tag: "固定週期（合規）",
      descD: "只在預先算好樣本量的實驗結束時檢一次：假陽性率嚴格守住名義 α = 5.0%。",
      descM: ["僅在預設週期結束時檢驗一次，", "假陽性率嚴格控制在 5.0%。"]
    },
    {
      k: 2, fpr: 0.083, tag: "中途偷看 1 次",
      descD: "中途看一次顯著就停，零假設下假陽性率已從 5.0% 膨至 8.3%（1.66×）。",
      descM: ["中途偷看一次顯著就提前停，", "假陽性率立刻漲至 8.3%（1.7×）。"]
    },
    {
      k: 5, fpr: 0.142, tag: "每天偷看（5 天）",
      descD: "連看 5 次見綠即停：真實無差異的新模型也有 14.2% 機率被誤判為「顯著上漲」。",
      descM: ["連看 5 天見顯著就停實驗，", "無提升模型有 14.2% 被誤判勝出。"]
    },
    {
      k: 10, fpr: 0.193, tag: "高頻偷看（10 次）",
      descD: "偷看 10 次後假陽性率接近 1/5（19.3%），實驗結論已基本失真，必須改用預註冊序貫檢驗。",
      descM: ["偷看 10 次假陽性率逼近 20%，", "結論嚴重失真，應改用序貫邊界。"]
    },
    {
      k: 20, fpr: 0.248, tag: "即時盯盤（20 次）",
      descD: "即時刷看板一見顯著就上線：假陽性率飆至 24.8%（近 5 倍），上線後必然回撤。",
      descM: ["即時盯盤 20 次假陽性率達 24.8%，", "近 5 倍膨脹，上線大機率翻車。"]
    }
  ];

  var cur = 2; // default k=5 to show peeking hazard immediately
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選實驗期間的檢驗次數 k，看反覆偷看提前停如何讓假陽性率從 5% 飆升至 25%。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var pt = POINTS[cur];
    var mult = pt.fpr / ALPHA;
    var safe = pt.k === 1;

    var svg = k.svgBox("線上 A/B 實驗：反覆偷看導致假陽性率飆升（α = 0.05）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "線上 A/B 實驗反覆偷看次數與實際假陽性率關係互動曲線圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "反覆偷看提前停：假陽性率飆升" : "線上 A/B 陷阱：反覆偷看提前停導致假陽性率（Type-I Error）飆升", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "名義 α = 5%，等間隔雙側檢驗理論值" : "零假設 H₀ 成立、名義 α = 5% 下，等間隔反覆檢驗 k 次見顯著即停的實際假陽性率", 11.5, { fill: MUTE }));

    // 5 k-selector buttons
    var btnH = 32, gap = 6;
    POINTS.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var r = idx < 3 ? 0 : 1, c = idx < 3 ? idx : idx - 3, cols = r === 0 ? 3 : 2;
        bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        bx = padX + c * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 4) / 5;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var col = item.k === 1 ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, "k = " + item.k + " 次", 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": "檢驗 " + item.k + " 次，實際假陽性率 " + (item.fpr * 100).toFixed(1) + "%"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % POINTS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + POINTS.length - 1) % POINTS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Plot area: Y = 0% to 30%, X = evenly spaced categories for k = 1, 2, 5, 10, 20
    var pY = mob ? 132 : 100;
    var pH = mob ? 236 : 226;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 46 : 62), cR = W - padX - (mob ? 18 : 28);
    var cT = pY + 26, cB = pY + pH - 36;
    var cW = cR - cL, cH = cB - cT;
    var xPad = mob ? 24 : 44;
    function px(i) { return cL + xPad + (i / (POINTS.length - 1)) * (cW - xPad * 2); }
    function py(v) { return cB - (v / 0.30) * cH; }

    // Y gridlines 0%, 5%, 10%, 20%, 30%
    [0, 0.10, 0.20, 0.30].forEach(function (v) {
      svg.appendChild(k.S("line", { x1: cL, y1: py(v), x2: cR, y2: py(v), stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, py(v) + 4, Math.round(v * 100) + "%", 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    // Nominal 5% baseline dashed line
    svg.appendChild(k.S("line", { x1: cL, y1: py(0.05), x2: cR, y2: py(0.05), stroke: BP, "stroke-width": 1.4, "stroke-dasharray": "5,3" }));
    svg.appendChild(T(cR - 4, py(0.05) - 6, "名義 α = 5% 紅線", 11.5, { "text-anchor": "end", "font-weight": 600, fill: BP }));

    // Axes
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "實際假陽性率 FPR", 11.5, { "font-weight": 600, fill: INK }));

    // Polyline connecting points
    var pathD = POINTS.map(function (item, idx) { return (idx === 0 ? "M " : "L ") + px(idx) + " " + py(item.fpr); }).join(" ");
    svg.appendChild(k.S("path", { d: pathD, fill: "none", stroke: BROWN, "stroke-width": 2.6 }));

    // Points & labels
    POINTS.forEach(function (item, idx) {
      var x = px(idx), y = py(item.fpr);
      var active = idx === cur;
      var col = item.k === 1 ? BP : BROWN;
      svg.appendChild(k.S("circle", { cx: x, cy: y, r: active ? 7 : 4.5, fill: active ? col : BG, stroke: col, "stroke-width": 2.2 }));
      svg.appendChild(T(x, cB + 16, "k=" + item.k, 11.5, { "text-anchor": "middle", "font-weight": active ? 700 : 400, fill: active ? col : MUTE }));
      if (active || idx === 0 || idx === POINTS.length - 1) {
        svg.appendChild(T(x, y - 12, (item.fpr * 100).toFixed(1) + "%", 11.5, {
          "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? col : MUTE
        }));
      }
    });
    svg.appendChild(T(cL + cW / 2, cB + 31, "實驗期間偷看次數 k（見顯著即停）", 11.5, { "text-anchor": "middle", fill: INK }));

    // 3 Hard Experiment Discipline Pills (from t5q8)
    var ruleY = pY + pH + 10;
    var pills = ["分流：按使用者/會話雜湊", "指標：唯一主指標+硬護欄", "防偏：隱式訊號+人工抽檢"];
    var pillM = ["使用者雜湊分流", "硬護欄觸線即停", "補隱式訊號防偏"];
    var pGap = 6, pillW = (W - padX * 2 - pGap * 2) / 3;
    pills.forEach(function (pl, pi) {
      var bx = padX + pi * (pillW + pGap);
      svg.appendChild(k.S("rect", { x: bx, y: ruleY, width: pillW, height: 28, rx: 5, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
      svg.appendChild(T(bx + pillW / 2, ruleY + 18, mob ? pillM[pi] : pl, 11.5, { "text-anchor": "middle", "font-weight": 600, fill: BP }));
    });

    // Bottom diagnosis
    var botY = ruleY + 38;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: safe ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)", stroke: safe ? BP : BROWN, "stroke-width": 1.1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, pt.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, pt.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "注：護欄（延遲/成本/安全）觸線立刻停實驗。", 11.5, { fill: BROWN }));
    } else {
      svg.appendChild(T(padX + 14, botY + 25, pt.tag + "：" + pt.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "上線鐵律：按使用者雜湊分流（忌按請求跳變），護欄觸線即停，失敗樣本必須迴流離線評估集。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("實際假陽性率 FPR", (pt.fpr * 100).toFixed(1) + "%（名義 α = 5.0%）");
    k.addStat("誤判風險膨脹倍數", mult.toFixed(2) + "×");
    k.addStat("實驗紀律判定", safe ? "合格：固定週期單次檢驗" : "超標：需停偷看或用預註冊序貫檢驗");
    k.note.textContent = "點選不同偷看次數 k：觀察見顯著就提前停如何把假陽性率推高近 5 倍，並對照三條線上實驗硬紀律。";

    if (restoreFocus) {
      var el = svg.querySelector('[data-idx="' + cur + '"]');
      if (el) el.focus();
    }
  }

  draw(false);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(false); }
  });
};
