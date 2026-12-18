/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Polysemantic neuron -> Sparse Autoencoder (SAE) decomposition -> Causal intervention judge
 *   (label-only correlation vs ablation necessity vs patching sufficiency vs unmapped backup bypass),
 *   grounded in knowledge/full/t6.json["t6q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "label",
      shortM: "僅看標籤",
      shortD: "僅看特徵標籤（無干預）",
      tag: "僅關聯·易幻覺",
      evType: "僅關聯（未乾預）",
      featScale: "1.0×（未改動）",
      gate: "不成立：視覺化≠因果",
      actMain: 0.78,
      actBackup: 0.25,
      outBefore: 0.80,
      outAfter: 0.80,
      measured: false,
      warn: true,
      descD: "只給 SAE 特徵貼人類概念標籤而不做干預，解釋可能是幻覺；單看視覺化沒有因果意義。",
      descM1: "只看特徵標籤不做干預，易陷入事後編造，",
      descM2: "不能把視覺化自洽當作安全證明。"
    },
    {
      id: "ablate",
      shortM: "消融刪除",
      shortD: "刪除/消融特徵（必要性）",
      tag: "因果·必要性",
      evType: "因果乾預（刪除實驗）",
      featScale: "0.0×（置零抑制）",
      gate: "證明該電路參與目標輸出",
      actMain: 0.0,
      actBackup: 0.18,
      outBefore: 0.80,
      outAfter: 0.22,
      measured: true,
      warn: false,
      descD: "將該 SAE 特徵置零後輸出顯著下降（示意），說明它對目標行為具有因果必要性，仍需跨資料復現。",
      descM1: "將特徵置零後目標輸出明顯下降（示意），",
      descM2: "驗證因果必要性，仍需換資料與種子復現。"
    },
    {
      id: "patch",
      shortM: "放大修補",
      shortD: "放大/啟用修補（充分性）",
      tag: "因果·充分性",
      evType: "因果乾預（修補/放大）",
      featScale: "2.0×（正向注入）",
      gate: "驗證干預前後差異幅度",
      actMain: 1.0,
      actBackup: 0.25,
      outBefore: 0.35,
      outAfter: 0.86,
      measured: true,
      warn: false,
      descD: "放大或啟用修補注入該特徵，輸出按預期偏移並報告差異幅度，證明其為可干預的因果抓手。",
      descM1: "放大或啟用修補該特徵，輸出按預期偏移，",
      descM2: "並報告干預前後差異幅度以證因果。"
    },
    {
      id: "backup",
      shortM: "旁路冗餘",
      shortD: "刪主電路仍有旁路（侷限）",
      tag: "覆蓋率未知",
      evType: "多路徑冗餘（SAE不完備）",
      featScale: "0.0×（主路置零）",
      gate: "不可當安全認證·須配紅隊",
      actMain: 0.0,
      actBackup: 0.78,
      outBefore: 0.80,
      outAfter: 0.72,
      measured: true,
      warn: true,
      descD: "SAE 特徵不完備且覆蓋率未知：刪掉主電路後旁路仍能完成同一行為，不能替代紅隊測試。",
      descM1: "SAE 覆蓋率未知：刪掉主電路後旁路仍接管，",
      descM2: "只能作內部預警與歸因，不能替代紅隊。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種驗證方式（或 Tab + 方向鍵）：對比“僅看標籤”與“因果乾預”，以及 SAE 未覆蓋旁路帶來的邊界。";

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
    var H = mob ? 506 : 440;

    svg = k.svgBox("機制可解釋性：SAE 稀疏分解與因果乾預驗證");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "機制可解釋性與因果乾預驗證互動圖：包含4種實驗模式，比較特徵標籤、刪除消融、放大修補與旁路冗餘。");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "機制可解釋性：因果乾預才是裁判" : "機制可解釋性：SAE 稀疏分解與因果乾預驗證（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點選 4 種模式，看特徵干預如何區分關聯與因果" : "點選下方 4 種實驗模式，比較“僅看標籤”與“刪除/修補因果乾預”及“未覆蓋旁路”", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, i) {
        var col = i % 2, row = Math.floor(i / 2);
        var bx = 16 + col * (bwM + btnGap);
        var by = btnY + row * (btnH + 6);
        var on = i === sel;
        var accent = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: accent, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? accent : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, i) {
        var bx = 16 + i * (bwD + btnGap);
        var on = i === sel;
        var accent = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: accent, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortD, {
          "text-anchor": "middle", fill: on ? accent : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    if (!mob) {
      var topY = 104, boxH = 220;

      // Stage 1: Polysemantic neurons
      var s1x = 16, s1w = 158;
      S("rect", { x: s1x, y: topY, width: s1w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(s1x + 12, topY + 22, "原始多義神經元", 12.5, { fill: INK, "font-weight": "700" });
      T(s1x + 12, topY + 39, "多概念疊加·難干預", 11.5, { fill: MUTE });

      var blobs = [
        { y: topY + 74, label: "神經元 n₁", sub: "程式碼 + 拒答 + 日期" },
        { y: topY + 132, label: "神經元 n₂", sub: "情緒 + 語法 + 引用" },
        { y: topY + 190, label: "殘差流啟用", sub: "稠密疊加表示" }
      ];
      blobs.forEach(function (b) {
        S("rect", { x: s1x + 12, y: b.y - 20, width: s1w - 24, height: 42, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE, "stroke-width": 1 });
        T(s1x + 20, b.y - 3, b.label, 11.5, { fill: INK, "font-weight": "600" });
        T(s1x + 20, b.y + 14, b.sub, 11.5, { fill: MUTE });
      });

      // Arrow 1 -> 2
      S("line", { x1: s1x + s1w + 4, y1: topY + boxH / 2, x2: 204, y2: topY + boxH / 2, stroke: BP, "stroke-width": 1.6 });
      S("polygon", { points: "206," + (topY + boxH / 2) + " 198," + (topY + boxH / 2 - 4) + " 198," + (topY + boxH / 2 + 4), fill: BP });
      T(190, topY + boxH / 2 - 12, "SAE", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });

      // Stage 2: Sparse SAE Features + Intervention
      var s2x = 210, s2w = 248;
      S("rect", { x: s2x, y: topY, width: s2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(s2x + 12, topY + 22, "SAE 稀疏特徵 + 干預點", 12.5, { fill: INK, "font-weight": "700" });
      T(s2x + 12, topY + 39, "干預：" + cur.featScale, 11.5, { fill: mainCol, "font-weight": "600" });

      var feats = [
        {
          name: "目標單義特徵 f*",
          val: cur.actMain,
          status: cur.id === "ablate" || cur.id === "backup" ? "置零" : (cur.id === "patch" ? "放大" : "僅觀測"),
          color: cur.id === "patch" || cur.id === "ablate" ? BP : BROWN,
          active: true
        },
        {
          name: "未覆蓋旁路 / 殘差電路",
          val: cur.actBackup,
          status: cur.id === "backup" ? "接管!" : "低活躍",
          color: cur.id === "backup" ? BROWN : MUTE,
          active: cur.id === "backup"
        },
        {
          name: "其他稀疏特徵（未啟用）",
          val: 0.06,
          status: "稀疏=0",
          color: MUTE,
          active: false
        }
      ];
      feats.forEach(function (f, idx) {
        var fy = topY + 58 + idx * 54;
        T(s2x + 12, fy + 12, f.name, 11.5, { fill: f.active ? INK : MUTE, "font-weight": f.active ? "700" : "400" });
        T(s2x + s2w - 12, fy + 12, f.status, 11.5, { "text-anchor": "end", fill: f.color, "font-weight": f.active ? "700" : "400" });
        var barX = s2x + 12, barW = s2w - 24;
        S("rect", { x: barX, y: fy + 20, width: barW, height: 14, rx: 3, fill: "rgba(100,116,139,0.12)" });
        if (f.val > 0.01) {
          S("rect", { x: barX, y: fy + 20, width: Math.max(6, barW * f.val), height: 14, rx: 3, fill: f.color, opacity: f.active ? "0.85" : "0.35" });
        } else {
          S("line", { x1: barX, y1: fy + 27, x2: barX + barW, y2: fy + 27, stroke: f.color, "stroke-width": 1.5, "stroke-dasharray": "4 3" });
        }
      });

      // Arrow 2 -> 3
      S("line", { x1: s2x + s2w + 4, y1: topY + boxH / 2, x2: 492, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "494," + (topY + boxH / 2) + " 486," + (topY + boxH / 2 - 4) + " 486," + (topY + boxH / 2 + 4), fill: mainCol });

      // Stage 3: Output Causal Delta
      var s3x = 498, s3w = 206;
      S("rect", { x: s3x, y: topY, width: s3w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(s3x + 12, topY + 22, "因果裁判：輸出變化（示意）", 12.5, { fill: INK, "font-weight": "700" });
      T(s3x + 12, topY + 39, cur.tag, 11.5, { fill: mainCol, "font-weight": "700" });

      var mBaseY = topY + 170, mMaxH = 92;
      S("line", { x1: s3x + 20, y1: mBaseY, x2: s3x + s3w - 20, y2: mBaseY, stroke: INK, "stroke-width": 1.2 });

      var b1x = s3x + 42, b2x = s3x + 116, barBW = 46;
      var h1 = cur.outBefore * mMaxH, h2 = cur.outAfter * mMaxH;
      S("rect", { x: b1x, y: mBaseY - h1, width: barBW, height: h1, rx: 3, fill: "rgba(100,116,139,0.45)" });
      T(b1x + barBW / 2, mBaseY - h1 - 6, Math.round(cur.outBefore * 100) + "%", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });
      T(b1x + barBW / 2, mBaseY + 16, "干預前", 11.5, { "text-anchor": "middle", fill: MUTE });

      if (cur.measured) {
        S("rect", { x: b2x, y: mBaseY - h2, width: barBW, height: h2, rx: 3, fill: mainCol, opacity: "0.85" });
        T(b2x + barBW / 2, mBaseY - h2 - 6, Math.round(cur.outAfter * 100) + "%", 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
      } else {
        S("rect", { x: b2x, y: mBaseY - h2, width: barBW, height: h2, rx: 3, fill: "none", stroke: BROWN, "stroke-width": 1.6, "stroke-dasharray": "4 3" });
        T(b2x + barBW / 2, mBaseY - h2 / 2 + 4, "未測", 12, { "text-anchor": "middle", fill: BROWN, "font-weight": "700" });
      }
      T(b2x + barBW / 2, mBaseY + 16, "干預後", 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "600" });

      // Bottom takeaway
      var rY = 346;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 78, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "判定：" + cur.gate + "（與紅隊、護欄互補，不能替代安全測試）", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 46, cur.descD, 12, { fill: INK });
      T(28, rY + 66, "條柱比例僅為機制示意，真實報告須給出跨資料集復現的干預前後差異幅度。", 11.5, { fill: MUTE });
    } else {
      // Mobile stacked layout
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 146, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y1 + 20, "多義神經元 → SAE 稀疏特徵干預", 12, { fill: INK, "font-weight": "700" });
      T(26, y1 + 37, "干預操作：" + cur.featScale, 11.5, { fill: mainCol, "font-weight": "600" });

      var mFeats = [
        {
          name: "目標單義特徵 f*",
          val: cur.actMain,
          st: cur.id === "ablate" || cur.id === "backup" ? "置零" : (cur.id === "patch" ? "放大" : "僅觀測"),
          col: cur.id === "patch" || cur.id === "ablate" ? BP : BROWN
        },
        {
          name: "未覆蓋旁路/殘差電路",
          val: cur.actBackup,
          st: cur.id === "backup" ? "接管輸出" : "低活躍",
          col: cur.id === "backup" ? BROWN : MUTE
        }
      ];
      mFeats.forEach(function (f, idx) {
        var fy = y1 + 54 + idx * 44;
        T(26, fy + 11, f.name, 11.5, { fill: INK, "font-weight": "600" });
        T(W - 26, fy + 11, f.st, 11.5, { "text-anchor": "end", fill: f.col, "font-weight": "700" });
        var bw = W - 52;
        S("rect", { x: 26, y: fy + 18, width: bw, height: 12, rx: 3, fill: "rgba(100,116,139,0.12)" });
        if (f.val > 0.01) {
          S("rect", { x: 26, y: fy + 18, width: Math.max(6, bw * f.val), height: 12, rx: 3, fill: f.col, opacity: "0.85" });
        } else {
          S("line", { x1: 26, y1: fy + 24, x2: 26 + bw, y2: fy + 24, stroke: f.col, "stroke-width": 1.4, "stroke-dasharray": "4 3" });
        }
      });

      var y2 = 284;
      S("rect", { x: 16, y: y2, width: W - 32, height: 112, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y2 + 20, "因果裁判：輸出傾向變化（示意）", 12, { fill: INK, "font-weight": "700" });
      T(W - 26, y2 + 20, cur.tag, 11.5, { "text-anchor": "end", fill: mainCol, "font-weight": "700" });

      var barLeft = 78, barMaxW = W - 144;
      T(26, y2 + 52, "干預前", 11.5, { fill: MUTE });
      S("rect", { x: barLeft, y: y2 + 40, width: barMaxW * cur.outBefore, height: 16, rx: 3, fill: "rgba(100,116,139,0.45)" });
      T(barLeft + barMaxW * cur.outBefore + 6, y2 + 52, Math.round(cur.outBefore * 100) + "%", 11.5, { fill: MUTE, "font-weight": "600" });

      T(26, y2 + 86, "干預後", 11.5, { fill: mainCol, "font-weight": "600" });
      if (cur.measured) {
        S("rect", { x: barLeft, y: y2 + 74, width: barMaxW * cur.outAfter, height: 16, rx: 3, fill: mainCol, opacity: "0.85" });
        T(barLeft + barMaxW * cur.outAfter + 6, y2 + 86, Math.round(cur.outAfter * 100) + "%", 11.5, { fill: mainCol, "font-weight": "700" });
      } else {
        S("rect", { x: barLeft, y: y2 + 74, width: barMaxW * cur.outAfter, height: 16, rx: 3, fill: "none", stroke: BROWN, "stroke-width": 1.5, "stroke-dasharray": "4 3" });
        T(barLeft + barMaxW * cur.outAfter + 6, y2 + 86, "未測", 11.5, { fill: BROWN, "font-weight": "700" });
      }

      var rYm = 410;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 84, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 21, "判定：" + cur.gate, 12, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 44, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 64, cur.descM2, 11.5, { fill: INK });
    }

    k.show(svg);
    addCredit();

    var deltaStr = cur.measured
      ? ((cur.outAfter - cur.outBefore >= 0 ? "+" : "") + Math.round((cur.outAfter - cur.outBefore) * 100) + " pp（示意）")
      : "未測量（僅關聯）";
    k.clearStats();
    k.addStat("證據層級", cur.evType);
    k.addStat("干預前後差值", deltaStr);
    k.addStat("安全邊界", "與紅隊互補，不能作安全證明");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "SAE 稀疏分解提供可命名的內部特徵抓手，但只有刪除與修補等因果乾預才能驗證解釋是否站得住，且無法替代紅隊測試。";
  draw();
  var timer;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { draw(); }, 120);
  });
};
