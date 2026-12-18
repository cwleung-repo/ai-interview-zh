/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Evaluation Dataset Construction composition bar comparing 4 sampling & governance strategies
 *   (Raw log random sampling, Same-model self-grading trap, Stratified + Oversampled rare high-risk + Negatives,
 *    Active learning boundary selection + Frozen version + Private blind holdout), grounded in knowledge/full/t5.json["t5q1"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic 400-sample evaluation suite composition across 4 strata
  var TOTAL = 400;
  var STRATEGIES = [
    {
      id: "raw",
      shortM: "隨機抽日誌",
      shortD: "直接隨機抽線上日誌（無分層）",
      counts: [348, 36, 16, 0], // head, longtail, highrisk/refusal, private holdout
      labeler: "無專家種子標準",
      blindOk: false,
      warn: true,
      verdict: "頭部淹沒長尾，高危與拒答測不到",
      descD: "隨機抽樣近 87% 是頭部高頻意圖，長尾與高危/應當拒答樣本太少，總體分數完全掩蓋致命盲區。",
      descM1: "隨機抽日誌近九成是頭部高頻意圖，",
      descM2: "長尾與“應當拒答”負樣本被淹沒測不到。"
    },
    {
      id: "self",
      shortM: "同模型自標",
      shortD: "生成模型自己擴寫+自己打分",
      counts: [260, 100, 40, 0],
      labeler: "同模型自洽（無專家仲裁）",
      blindOk: false,
      warn: true,
      verdict: "用同一份偏差驗證同一份偏差",
      descD: "把候選生成模型的自評當真值，一致率高只說明它自洽；主觀題必須多人獨立標註並把分歧進仲裁寫進指南。",
      descM1: "同模型自生成再自打分只是在驗證自身偏差，",
      descM2: "且缺少專家種子標準與多人分歧仲裁。"
    },
    {
      id: "strat",
      shortM: "種子+分層過採",
      shortD: "專家種子 + 分層抽樣 + 高危過取樣",
      counts: [160, 120, 120, 0],
      labeler: "專家種子 + 多人標註仲裁",
      blindOk: false,
      warn: false,
      verdict: "覆蓋紮實，但反覆調 prompt 會過擬合",
      descD: "專家種子定標準、按意圖/語言/長度/租戶分層，並對稀有高危與“應拒答”過取樣單報指標；但還缺私有盲測集。",
      descM1: "專家種子定標準並按流量分層、過取樣高危類，",
      descM2: "但若反覆拿同一份集調 prompt 會變成訓練集。"
    },
    {
      id: "full",
      shortM: "主動學習+盲測",
      shortD: "分層 + 主動學習補邊界 + 私有盲測",
      counts: [120, 100, 100, 80],
      labeler: "專家仲裁 + 版本凍結 + 重疊檢測",
      blindOk: true,
      warn: false,
      verdict: "高資訊量 + 防洩露 + 跨版可追溯",
      descD: "優先補標評委分歧大與決策邊界樣本省預算，同時凍結版本、與訓練語料查重，並留 20% 私有盲測 holdout 防教會。",
      descM1: "主動學習聚焦邊界樣本省標註預算，",
      descM2: "配版本凍結、訓練查重與私有盲測防過擬合。"
    }
  ];

  var STRATA = [
    { name: "頭部高頻意圖", fill: "rgba(100,116,139,0.45)", textCol: "var(--ink)" },
    { name: "長尾多意圖/邊界", fill: "rgba(29,78,216,0.55)", textCol: "#fff" },
    { name: "高危+應拒答負樣本", fill: "rgba(138,90,43,0.75)", textCol: "#fff" },
    { name: "私有盲測 Holdout", fill: "var(--blueprint)", textCol: "#fff" }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種評估集構建策略（或 Tab + 方向鍵）：對比樣本配比、長尾/負樣本覆蓋與防過擬合隔離機制。";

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

    svg = k.svgBox("評估集構建：種子定標準、分層抽樣、主動學習與私有盲測");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "評估集樣本構成與治理策略互動圖：對比隨機日誌、自標、分層過取樣與主動學習加私有盲測");

    var cur = STRATEGIES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var nonHead = cur.counts[1] + cur.counts[2] + cur.counts[3];
    var nonHeadPct = Math.round((nonHead / TOTAL) * 100);
    var holdoutPct = Math.round((cur.counts[3] / TOTAL) * 100);
    btnEls = [];

    T(16, 24, mob ? "評估集構建：配比決定你能測出什麼" : "評估集構建：種子定標準 × 分層過取樣 × 主動學習與盲測隔離（示意 400 條）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種策略（示意總量 400 條樣本配比）" : "點下方 4 種構建策略，對比 4 類樣本佔比、標註真值機制與防過擬合隔離", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STRATEGIES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-strat": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STRATEGIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STRATEGIES.length - 1) % STRATEGIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STRATEGIES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-strat": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STRATEGIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STRATEGIES.length - 1) % STRATEGIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Stacked Composition Bar + Breakdown Cards
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 218;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
    T(28, pY + 23, "樣本構成（示意總量 " + TOTAL + " 條，保留原始上下文）", 12, { fill: INK, "font-weight": "700" });

    var barX = 28, barY = pY + 38, barW = W - 56, barH = 34;
    var accX = barX;
    cur.counts.forEach(function (cnt, si) {
      if (cnt <= 0) return;
      var segW = (cnt / TOTAL) * barW;
      S("rect", { x: accX, y: barY, width: Math.max(2, segW - 1), height: barH, rx: 2, fill: STRATA[si].fill });
      if (segW >= 46) {
        T(accX + segW / 2, barY + 21, Math.round((cnt / TOTAL) * 100) + "%", 11.5, {
          "text-anchor": "middle", fill: STRATA[si].textCol, "font-weight": "700"
        });
      }
      accX += segW;
    });

    // 4-item breakdown list
    if (!mob) {
      var cw = (W - 56 - 18) / 4;
      STRATA.forEach(function (st, si) {
        var cx = 28 + si * (cw + 6), cy = pY + 90;
        var cnt = cur.counts[si];
        var pct = Math.round((cnt / TOTAL) * 100);
        var zeroWarn = cnt === 0;
        S("rect", {
          x: cx, y: cy, width: cw, height: 74, rx: 4,
          fill: zeroWarn ? "rgba(138,90,43,0.08)" : "rgba(100,116,139,0.06)",
          stroke: zeroWarn ? BROWN : RULE, "stroke-width": zeroWarn ? 1.2 : 1,
          "stroke-dasharray": zeroWarn ? "4 3" : "none"
        });
        S("rect", { x: cx + 10, y: cy + 14, width: 10, height: 10, rx: 2, fill: st.fill });
        T(cx + 26, cy + 23, st.name, 11.5, { fill: INK, "font-weight": "600" });
        T(cx + 10, cy + 54, cnt + " 條（" + pct + "%）", 13, {
          fill: zeroWarn ? BROWN : (si >= 2 ? mainCol : INK), "font-weight": "700"
        });
      });

      T(28, pY + 194, "真值來源：" + cur.labeler + "   ｜   盲測防洩露：" + (cur.blindOk ? "已保留獨立私有 Holdout" : "缺失（調 prompt 易過擬合）"), 11.5, {
        fill: mainCol, "font-weight": "700"
      });
    } else {
      STRATA.forEach(function (st, si) {
        var ly = pY + 86 + si * 34;
        var cnt = cur.counts[si];
        var pct = Math.round((cnt / TOTAL) * 100);
        S("rect", { x: 28, y: ly + 4, width: 12, height: 12, rx: 2, fill: st.fill });
        T(46, ly + 14, st.name, 11.5, { fill: INK, "font-weight": "600" });
        T(W - 28, ly + 14, cnt + " 條（" + pct + "%）", 11.5, {
          "text-anchor": "end", fill: cnt === 0 ? BROWN : INK, "font-weight": "700"
        });
      });
      T(28, pY + 238, "標註機制：" + cur.labeler, 11.5, { fill: mainCol, "font-weight": "700" });
    }

    // Bottom readout
    var rY = mob ? 398 : 342;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "診斷：" + cur.verdict, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "治理鐵律：評估集改題必須走評審並記錄 diff，且與訓練資料做重疊檢測，防被下一代模型吸收。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "診斷：" + cur.verdict, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "換題須評審留 diff，並與訓練語料做重疊檢測。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("長尾+高危+盲測佔比（示意）", nonHeadPct + "%（" + nonHead + "/" + TOTAL + " 條）");
    k.addStat("獨立私有盲測 Holdout", holdoutPct + "%（" + cur.counts[3] + " 條）");
    k.addStat("真值與仲裁機制", cur.labeler);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "評估集不是越大越好：先由專家種子定清標準，再按流量分層並過取樣高危與應拒答負樣本，配主動學習補邊界與獨立私有盲測集防過擬合。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
