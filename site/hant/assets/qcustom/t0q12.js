/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Lost in the Middle U-shaped recall curve across 5 relative document positions
 *   (Start, 25%, Middle 50%, 75%, End) comparing multi-doc distractor degradation vs needle overestimation
 *   vs rerank+truncate+recency-placement mitigation, grounded in knowledge/full/t0.json["t0q12"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q12"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var POS_D = ["開頭 (0%)", "前部 (25%)", "正中 (50%)", "後部 (75%)", "結尾 (100%)"];
  var POS_M = ["0%", "25%", "50%", "75%", "100%"];

  var MODES = [
    {
      id: "uchart",
      shortM: "多文件U形谷底",
      shortD: "多文件 + 干擾項：經典兩頭高中間低 U 形曲線",
      vals: [88, 62, 42, 60, 86], // schematic % recall by position
      cause: "訓練分佈位置先驗（首尾多關鍵資訊）+ 長距位置解析度下降",
      fix: "切勿按時間把十幾篇文件硬堆進 Prompt，最相關常掉進中間!",
      warn: true,
      descD: "模型並非均勻利用視窗：訓練分佈裡的位置先驗（非 softmax 歸一化主因）讓關鍵文件落到中間 50% 時召回驟降。",
      descM1: "訓練分佈位置先驗 + 長距位置編碼解析度下降，",
      descM2: "讓放在上下文正中的關鍵文件召回大幅跌落。"
    },
    {
      id: "needle",
      shortM: "單針測試虛高!",
      shortD: "誤區：只看 128k 單針 Needle 曲線（高估真實力）",
      vals: [98, 95, 93, 96, 98],
      cause: "單針只找一句顯式事實，不測多跳整合與干擾項排除",
      fix: "標稱支援視窗 ≠ 穩定可用長度！容量規劃須按後者算",
      warn: true,
      descD: "單針檢索靠區域性匹配就能接近 100%，嚴重高估多文件整合與指代消解能力；上線須按實際可用長度建 SLO。",
      descM1: "單針測試靠區域性匹配就能過，掩蓋多跳推理失敗；",
      descM2: "標稱視窗 ≠ 穩定可用長度，SLO 須按後者規劃。"
    },
    {
      id: "mitigate",
      shortM: "重排截斷+放末",
      shortD: "緩解：重排截斷 Top 幾篇 + 關鍵指令放末尾",
      vals: [92, 86, 84, 88, 94],
      cause: "減少無關干擾文件 + 利用近因效應（末尾離生成最近）",
      fix: "給片段編號要求引用，必要時分段摘要再用原文核對",
      warn: false,
      descD: "最有效緩解是砍掉無關上下文：先重排截斷只留 Top 幾篇、按相關性排序、關鍵問題與指令放末尾，並編號強制引用。",
      descM1: "先重排截斷只放 Top 幾篇，問題與指令放末尾，",
      descM2: "再給片段編號要求引用，強迫模型逐段使用。"
    },
    {
      id: "eval",
      shortM: "分桶+拒答評測",
      shortD: "正確評測：按位置/長度/干擾數分桶 + 應拒答負樣本",
      vals: [90, 74, 66, 75, 91],
      cause: "固定干擾項數量與位置分佈，避免平均分掩蓋中間盲區",
      fix: "必測“資訊缺失應當拒答”負樣本，防長文胡編",
      warn: false,
      descD: "只報總平均分毫無意義：須按位置、長度與干擾項數分桶畫曲線，同時測“應當拒答”負樣本防止缺資訊時瞎編。",
      descM1: "報告平均分會拉平 U 形低谷，須按位置/長度分桶；",
      descM2: "同時加入“應當拒答”負樣本，防止缺資訊時編造。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0; // start on classic U-shape
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種場景（或 Tab + 方向鍵）：觀察關鍵文件放在上下文 0%–100% 不同相對位置時的召回率 U 形曲線變化。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("Lost in the Middle：長上下文 U 形位置曲線與工程緩解");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "長上下文中段資訊丟失 U 形召回曲線與緩解效果互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var edgeAvg = Math.round((cur.vals[0] + cur.vals[4]) / 2);
    var midVal = cur.vals[2];
    var dropPp = edgeAvg - midVal;
    btnEls = [];

    T(16, 24, mob ? "Lost in the Middle：U 形曲線" : "Lost in the Middle：關鍵文件位置 vs 召回率 U 形曲線（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 場景，看中段 50% 谷底與緩解後變化" : "點下方 4 種場景，對比多文件 U 形低谷、單針虛高與重排截斷+近因放置後的曲線抬升", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Real 0-100% coordinate line chart
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var cL = mob ? 52 : 68, cR = W - (mob ? 28 : 42);
    var cT = pY + 40, cB = pY + (mob ? 174 : 158);
    var xPad = mob ? 22 : 34;
    var cW = (cR - xPad) - (cL + xPad), cH = cB - cT;
    function xOf(i) { return (cL + xPad) + (i / 4) * cW; }
    function yOf(v) { return cB - (v / 100) * cH; }

    T(cL, pY + 22, "答案召回率（% 示意 · 0% 誠實基線）", 11.5, { fill: MUTE, "font-weight": "600" });

    [0, 50, 100].forEach(function (tk) {
      var ty = yOf(tk);
      S("line", {
        x1: cL, y1: ty, x2: cR, y2: ty,
        stroke: tk === 0 ? INK : RULE, "stroke-width": tk === 0 ? 1.2 : 1,
        "stroke-dasharray": tk === 0 ? "none" : "3 3"
      });
      T(cL - 8, ty + 4, tk + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    });

    // Reference baseline U-curve (dashed gray) when showing mitigated/other modes
    if (sel !== 0) {
      var basePts = MODES[0].vals.map(function (v, i) { return xOf(i) + "," + yOf(v); }).join(" ");
      S("polyline", { points: basePts, fill: "none", stroke: "rgba(100,116,139,0.40)", "stroke-width": 1.6, "stroke-dasharray": "4 4" });
    }

    // Active curve
    var pts = cur.vals.map(function (v, i) { return xOf(i) + "," + yOf(v); }).join(" ");
    S("polyline", { points: pts, fill: "none", stroke: mainCol, "stroke-width": 2.6 });

    cur.vals.forEach(function (v, i) {
      var px = xOf(i), py = yOf(v);
      var isMid = i === 2;
      S("circle", { cx: px, cy: py, r: isMid ? 5.5 : 4.2, fill: isMid ? mainCol : "var(--bg)", stroke: mainCol, "stroke-width": 2 });
      // Put label below the valley point if middle is low, else above (stay inside chart bounds)
      var ly = (v > 88) ? (py + 18) : (py - 10);
      T(px, ly, v + "%", 11.5, { "text-anchor": "middle", fill: isMid ? mainCol : INK, "font-weight": "700" });
      T(px, cB + 18, mob ? POS_M[i] : POS_D[i], 11.5, { "text-anchor": "middle", fill: isMid ? mainCol : MUTE, "font-weight": isMid ? "700" : "400" });
    });

    if (!mob) {
      T(28, pY + 202, "機理：" + cur.cause, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 216, "首尾均 " + edgeAvg + "% vs 正中 " + midVal + "%（落差 -" + dropPp + "pp）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 240, "對策：" + cur.fix.slice(0, 22), 11.5, { fill: INK });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "首尾均值 " + edgeAvg + "% vs 正中 50% 位置 " + midVal + "%（中段落差 -" + dropPp + " pp）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "工程落地：" + cur.fix, 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦點：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "切勿以為把全部文件硬塞進視窗就勝過檢索。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("首尾均值 vs 正中位置（示意）", edgeAvg + "% vs " + midVal + "%（落差 -" + dropPp + " pp）");
    k.addStat("核心成因/特性", cur.cause);
    k.addStat("工程實踐建議", cur.fix);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "長上下文並非均勻利用：訓練分佈位置先驗導致 U 形中間低谷，單針測試會高估真實多跳能力；最有效緩解是重排截斷少塞無關文件、指令置末並編號引用。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
