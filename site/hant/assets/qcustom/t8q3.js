/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Query decomposition (hard constraints vs soft intent) + multi-path recall & zero-result
 *   degradation chain on example query "紅色 32G 防水 送女友禮物", grounded in knowledge/full/t8.json["t8q3"].
 * - Proves visually why pure vector fails attribute combos and why inferred hard filters trigger 0 results.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "vec", name: "1. 純雙塔向量（翻車）", mobName: "純向量",
      channels: [false, true, false], hardMode: "none",
      hits: 42, exactMatch: 18, zeroRisk: "低（但混進非紅/非防水）",
      steps: [
        "整句壓成一個向量：品類名主導，“32G/防水”被稀釋",
        "缺少 BM25：型號、SKU 與專名大面積漏召",
        "無結構化屬性過濾：搜出大量 64G 或不防水商品"
      ],
      descD: "單靠向量在組合約束上必然翻車：嵌入不會把紅色、32G、防水當三個必須同時滿足的硬條件，SKU 精確匹配也大面積漏召。",
      descM: ["嵌入會稀釋多屬性組合與 SKU 型號，", "搜出大量不滿足 32G/防水的錯品。"]
    },
    {
      id: "over", name: "2. 推斷全當硬 Filter（零結果）", mobName: "過度過濾",
      channels: [true, true, false], hardMode: "all",
      hits: 0, exactMatch: 0, zeroRisk: "極高（0 結果流失轉化）",
      steps: [
        "顯式屬性：色系=紅 AND 容量=32GB AND 防水=真",
        "系統推斷也硬過濾：AND 禮盒=真 AND 女性=真",
        "交集為空 → 0 結果！使用者以為沒貨直接流失"
      ],
      descD: "把系統推斷屬性也當硬 filter 是零結果主因；必須區分“使用者說的”與“系統推斷的”，推斷屬性預設只做 boost 不做 filter。",
      descM: ["推斷屬性當硬 filter 導致 0 結果：", "推斷只應做 boost，寧可選錯不給空頁。"]
    },
    {
      id: "hyb", name: "3. 多路召回 + 硬/軟分層", mobName: "多路+分層",
      channels: [true, true, true], hardMode: "split",
      hits: 36, exactMatch: 100, zeroRisk: "低（有降級鏈兜底）",
      steps: [
        "屬性歸一（32G→32GB，大紅→紅）作硬 Filter；“送女友”作軟 Boost",
        "BM25（SKU）+ 向量（語義）+ 協同行為多路融合召回",
        "精排融相關性+轉化/低退貨（設業務分上限防變廣告位）"
      ],
      descD: "規範化顯式硬約束 + 軟意圖 boost + 三路召回融合；若零結果按“糾錯→同義→放寬次要屬性→類目頁”降級並明示使用者。",
      descM: ["屬性歸一作硬過濾、軟意圖作 boost，", "三路融合 + 限頂業務分 + 零結果降級。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 2; // default: multi-path + hard/soft split
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種檢索策略（或 Tab 後按方向鍵）：對照“紅色 32G 防水 送女友禮物”下的多路召回、硬/軟分層與零結果風險。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 446;

    svg = k.svgBox("大型商品語義搜尋：硬約束 Filter、軟意圖 Boost 與多路召回融合");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "商品搜尋架構對照圖：對比純向量檢索、過度硬過濾零結果與多路召回加硬軟屬性分層。");

    if (mob) {
      T(12, 24, "商品搜尋：硬約束 Filter + 軟 Boost", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "純向量丟屬性，硬過濾過嚴變 0 結果", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "例：搜“紅色 32G 防水 送女友禮物”", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "商品語義搜尋：顯式屬性歸一作硬 Filter，推斷軟意圖只做 Boost", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "以組合查詢“紅色 32G 防水 送女友禮物”為例（結構示意）：對比三路召回、硬/軟分層與零結果風險", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var subS = i === 0 ? "屬性漏約束" : (i === 1 ? "0 結果風險" : "3 路 + 降級");
      var t2 = T(cx + chipW / 2, chipY + 34, subS, 11.5, { "text-anchor": "middle", fill: MUTE });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-mode", m.id);
      hit.setAttribute("aria-label", m.name + "：" + subS);

      (function (idx, rEl) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          rEl.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { rEl.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault(); select(Math.min(2, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(2, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "評估：nDCG/零結果率/CVR；用 IPS 糾偏並留新品探索位。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "評估與冷啟動：離線 nDCG/零結果率，線上 CTR/CVR/退貨；用 IPS 或隨機曝光消位置偏差，新品給固定探索位破冷啟動。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(MODES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var m = MODES[sel];
    var colMain = sel === 2 ? BP : RED;
    var activeCh = m.channels.filter(function (b) { return b; }).length;

    for (var i = 0; i < MODES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? BP : RED) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(53,83,255,.08)" : "rgba(176,52,77,.08)") : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;
    var chNames = [
      { n: "① BM25 精確召回", mob: "① BM25 精確", sub: "型號 / SKU / 專名" },
      { n: "② 向量語義召回",  mob: "② 向量語義",  sub: "場景 / 用途 / 禮贈" },
      { n: "③ 行為協同 + 類目", mob: "③ 行為協同", sub: "同詞點選 / 同店共購" }
    ];
    var chGap = mob ? 6 : 14;
    var chW = (wTot - chGap * 2) / 3;
    var chY = mob ? 140 : 128;
    var chH = 52;

    for (var ci = 0; ci < 3; ci++) {
      var onCh = m.channels[ci];
      var cx = x0 + ci * (chW + chGap);
      var cCol = onCh ? BP : MUTE;
      dg.appendChild(k.S("rect", {
        x: cx, y: chY, width: chW, height: chH, rx: 4,
        fill: onCh ? "rgba(53,83,255,.09)" : "none",
        stroke: cCol, "stroke-width": onCh ? 1.5 : 1,
        "stroke-dasharray": onCh ? "none" : "4 3"
      }));
      dt(cx + chW / 2, chY + 21, mob ? chNames[ci].mob : chNames[ci].n, mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: onCh ? BP : MUTE, "font-weight": 700
      });
      dt(cx + chW / 2, chY + 40, onCh ? (mob ? "已啟用" : chNames[ci].sub) : "缺失", 11.5, {
        "text-anchor": "middle", fill: onCh ? INK : RED
      });
    }

    /* 3 execution stages below */
    var sTop = mob ? 210 : 198;
    var sStep = mob ? 64 : 50;
    var sH = mob ? 54 : 42;
    var tags = ["查詢解析與屬性", "召回與過濾結果", "排序與零結果兜底"];
    for (var si = 0; si < 3; si++) {
      var sy = sTop + si * sStep;
      var badStep = sel !== 2 && si === 2;
      var sCol = badStep ? RED : (si === 0 && sel === 2 ? BROWN : (sel === 2 ? BP : RULE));
      dg.appendChild(k.S("rect", {
        x: x0, y: sy, width: wTot, height: sH, rx: 4,
        fill: badStep ? "rgba(176,52,77,.07)" : "var(--bg-surface)",
        stroke: sCol, "stroke-width": 1.3
      }));
      if (mob) {
        dt(x0 + 8, sy + 18, tags[si], 11.5, { fill: badStep ? RED : BP, "font-weight": 700 });
        dt(x0 + 8, sy + 38, m.steps[si].slice(0, 27), 11.5, { fill: INK });
      } else {
        dt(x0 + 12, sy + 26, tags[si], 12, { fill: badStep ? RED : (si === 0 && sel === 2 ? BROWN : BP), "font-weight": 700 });
        dt(x0 + 150, sy + 26, m.steps[si], 12, { fill: INK });
      }
    }

    if (mob) {
      els.read[0].textContent = m.mobName + "：" + activeCh + "/3 路召回 · " + m.zeroRisk.slice(0, 12);
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descM[0];
      els.read[2].textContent = m.descM[1];
    } else {
      els.read[0].textContent =
        m.name + "：啟用 " + activeCh + "/3 路召回 · 約束策略＝" +
        (m.hardMode === "split" ? "顯式硬 Filter + 推斷軟 Boost" : (m.hardMode === "all" ? "全部硬 Filter（0 結果）" : "無結構化 Filter"));
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("檢索方案", m.mobName);
    k.addStat("召回通路", activeCh + " / 3（BM25 / 向量 / 行為）");
    k.addStat("硬/軟約束策略", m.hardMode === "split" ? "顯式 Filter + 推斷 Boost" : (m.hardMode === "all" ? "過度硬 Filter" : "無 Filter"));
    k.addStat("零結果風險", m.zeroRisk);
  }

  k.note.textContent = "以組合查詢“紅色 32G 防水 送女友禮物”展示商品搜尋的硬/軟約束拆解與多路召回分工；業務分上浮須設上限以防相關性被吃掉。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var now = window.innerWidth <= 640;
      if (now !== mob) draw();
    }, 120);
  });
};
