/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Accent & Code-Switching bucketed WER chart exposing how aggregate average WER masks
 *   severe worst-bucket failure across 4 progressive interventions, grounded in knowledge/full/t7.json["t7q6"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic bucket traffic shares summing to 1.00 (explicitly disclosed as 示意)
  var BUCKETS = [
    { nameD: "標準單語（60%）", nameM: "標準單語", w: 0.60 },
    { nameD: "中英專名切換（20%）", nameM: "語碼切換", w: 0.20 },
    { nameD: "地域口音 A（12%）", nameM: "口音 A", w: 0.12 },
    { nameD: "重口音/遠場 B（8%）", nameM: "重口音 B", w: 0.08 }
  ];

  // Schematic WER (%) per bucket across 4 interventions
  var STAGES = [
    {
      id: "base",
      shortM: "僅看均值基線",
      shortD: "基線：單語模型（只報均值）",
      wers: [5, 24, 28, 42],
      entRisk: "專名/金額常切碎（致命）",
      warn: true,
      descD: "單語流量佔 60% 拉低了總體均值，完全掩蓋重口音組與中英切換專名的嚴重崩壞。",
      descM1: "大比例單語流量拉低了總均值 WER，",
      descM2: "完全掩蓋重口音與語碼切換專名的崩壞。"
    },
    {
      id: "synth",
      shortM: "僅合成加噪",
      shortD: "僅加合成加噪/變速擾動",
      wers: [5, 23, 25, 38],
      entRisk: "真實口音結構偏差未解",
      warn: true,
      descD: "重取樣、變速、加噪只是輔助：真實口音存在系統性音素替換與韻律差異，合成擾動泛化很弱。",
      descM1: "真實口音偏差是有結構的，不是隨機噪聲，",
      descM2: "僅靠合成加噪與變速在真實口音上改善極小。"
    },
    {
      id: "bilingual",
      shortM: "混合語料+詞表",
      shortD: "混合語料 + 共享子詞 + 專名加權",
      wers: [5, 11, 21, 32],
      entRisk: "專名切碎顯著下降",
      warn: false,
      descD: "加入帶語言邊界標註的混合語料、共享多語言子詞表與領域專名解碼加權，語碼切換桶大幅改善。",
      descM1: "混合語料+語言邊界標註+專名解碼加權，",
      descM2: "顯著止住語碼切換點把專名切碎的問題。"
    },
    {
      id: "adapter",
      shortM: "口音適配+兜底",
      shortD: "真實口音介面卡 + 實體確認兜底",
      wers: [5, 10, 12, 16],
      entRisk: "最差桶壓降 + 關鍵實體可編輯",
      warn: false,
      descD: "用真實口音資料訓輕量介面卡（防災難性遺忘），配產品側關鍵實體回讀/編輯確認，守住最差桶。",
      descM1: "真實口音輕量介面卡壓低最差桶 WER，",
      descM2: "配合關鍵實體可回讀/編輯確認快速止損。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個最佳化階段（或 Tab + 方向鍵）：對比各口音/語碼分桶 WER 與加權均值，看為什麼上限要盯“最差桶”。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function S(tag, attrs) {
    var el = k.S(tag, attrs || {});
    svg.appendChild(el);
    return el;
  }

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 516 : 450;

    svg = k.svgBox("語碼轉換與口音評估：分桶 WER 與最差桶防掩蓋");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "語碼轉換與口音分桶 WER 柱狀圖：展示加權平均 WER 與最差桶 WER 的差距");

    var cur = STAGES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    // Compute exact weighted average & worst bucket from disclosed constants
    var weighted = 0, worst = 0, worstIdx = 0;
    for (var i = 0; i < BUCKETS.length; i++) {
      weighted += BUCKETS[i].w * cur.wers[i];
      if (cur.wers[i] > worst) { worst = cur.wers[i]; worstIdx = i; }
    }
    var avgVal = Math.round(weighted * 10) / 10;
    var gapVal = Math.round((worst - avgVal) * 10) / 10;

    T(16, 24, mob ? "口音與語碼轉換：盯最差桶而非均值" : "語碼轉換與口音魯棒性：分桶 WER 與最差桶防掩蓋（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 階段（流量權重 60/20/12/8% 示意）" : "點下方 4 階段（示意流量權重 60%/20%/12%/8%），虛線為加權均值 WER，棕柱為最差桶", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STAGES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-stage": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STAGES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-stage": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Real vertical bar chart with honest 0-baseline (0% to 50% WER)
    var cTop = mob ? 150 : 108;
    var cBot = mob ? 356 : 302;
    var cLeft = mob ? 50 : 62;
    var cRight = W - 24;
    var cH = cBot - cTop;
    var maxW = 50; // 50% WER top of y-axis

    function yOf(val) { return cBot - (val / maxW) * cH; }

    // Gridlines and Y-axis ticks (0%, 25%, 50%)
    [0, 25, 50].forEach(function (tick) {
      var ty = yOf(tick);
      S("line", {
        x1: cLeft, y1: ty, x2: cRight, y2: ty,
        stroke: tick === 0 ? INK : RULE,
        "stroke-width": tick === 0 ? 1.3 : 1,
        "stroke-dasharray": tick === 0 ? "none" : "3 3"
      });
      T(cLeft - 8, ty + 4, tick + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    });
    T(cLeft, cTop - 8, "分桶 WER（% 示意，越低越好）", 11.5, { fill: MUTE });

    // Bars
    var slotW = (cRight - cLeft) / BUCKETS.length;
    var barW = Math.min(mob ? 44 : 84, slotW * 0.56);
    BUCKETS.forEach(function (b, idx) {
      var val = cur.wers[idx];
      var bx = cLeft + idx * slotW + (slotW - barW) / 2;
      var by = yOf(val);
      var isWorst = idx === worstIdx;
      var col = isWorst ? BROWN : BP;
      S("rect", {
        x: bx, y: by, width: barW, height: Math.max(2, cBot - by), rx: 3,
        fill: col, opacity: isWorst ? "0.88" : "0.72"
      });
      T(bx + barW / 2, by - 7, val + "%", 12, {
        "text-anchor": "middle", fill: col, "font-weight": "700"
      });
      T(bx + barW / 2, cBot + 18, mob ? b.nameM : b.nameD, 11.5, {
        "text-anchor": "middle", fill: isWorst ? BROWN : INK, "font-weight": isWorst ? "700" : "500"
      });
    });

    // Weighted average reference line
    var avgY = yOf(avgVal);
    S("line", {
      x1: cLeft, y1: avgY, x2: cRight, y2: avgY,
      stroke: BP, "stroke-width": 1.6, "stroke-dasharray": "6 4"
    });
    // Place average badge safely on left above first short bar (standard monolingual is always 5%)
    var badgeY = Math.min(avgY - 6, yOf(5) - 24);
    T(cLeft + 6, badgeY, "加權均值 " + avgVal + "%", 11.5, { fill: BP, "font-weight": "700" });

    // Bottom readout (guaranteed >= 22px below x-axis labels)
    var rY = mob ? 398 : 344;
    var rH = mob ? 104 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "均值 " + avgVal + "% vs 最差桶 " + worst + "%（相差 +" + gapVal + " pp）｜實體風險：" + cur.entRisk, 12, {
        fill: mainCol, "font-weight": "700"
      });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "排障準則：增該口音資料後若仍不降，多半是發音詞典或解碼約束問題；小樣本桶須報置信區間。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "均值 " + avgVal + "% vs 最差桶 " + worst + "%（+" + gapVal + "pp）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "實體狀態：" + cur.entRisk, 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("加權均值 WER（示意）", avgVal + "%");
    k.addStat("最差桶 WER（重口音 B）", worst + "%（高於均值 " + gapVal + " pp）");
    k.addStat("關鍵專名與兜底", cur.entRisk);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "總體平均 WER 會被大比例單語流量拉低而掩蓋少數口音與語碼切換專名的嚴重退化；上限須盯最差桶、配真實口音介面卡與實體確認兜底。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
