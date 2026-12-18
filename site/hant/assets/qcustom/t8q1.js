/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Priority-ordered context-window packing (5 tiers from cursor outward) + search/replace
 *   patch verification loop, grounded strictly in knowledge/full/t8.json["t8q1"].
 * - Disclosed schematic token sizes across 5 context tiers show exact priority eviction when window shrinks.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* 5 priority tiers from knowledge/full/t8.json["t8q1"] (disclosed schematic token sizes) */
  var TIERS = [
    { name: "① 游標附近程式碼", mob: "① 游標附近", tok: 1200, prio: 1 },
    { name: "② Import 鄰居/被調函式", mob: "② 被調函式", tok: 1800, prio: 2 },
    { name: "③ 當前失敗單測", mob: "③ 失敗單測", tok: 1000, prio: 3 },
    { name: "④ 最近編輯 + 倉庫地圖", mob: "④ 倉庫地圖", tok: 2000, prio: 4 },
    { name: "⑤ 語義向量檢索片段", mob: "⑤ 向量片段", tok: 2000, prio: 5 }
  ];
  var SUM_TIERS = 8000;

  var MODES = [
    {
      id: "tight", name: "1. 緊湊預算（4K tok）", mobName: "緊湊 4K", budget: 4000, random: false,
      descD: "預算緊時嚴格按距離游標由遠到近淘汰（先丟語義片段與地圖），保住游標附近、被調函式體與失敗單測。",
      descM: ["由遠及近先丟向量與地圖，", "保住游標附近、被調函式與失敗單測。"]
    },
    {
      id: "full", name: "2. 充裕預算（8K tok）", mobName: "充裕 8K", budget: 8000, random: false,
      descD: "5 層結構化上下文（tree-sitter 函式切塊 + 符號引用圖 + 倉庫地圖）全額裝入，跨檔案補全與修 bug 最穩。",
      descM: ["5 層語法塊、引用圖與地圖全裝入，", "再以 search/replace 精確打補丁。"]
    },
    {
      id: "dump", name: "3. 反面：整倉硬塞/隨機截斷", mobName: "反面：硬塞", budget: 8000, random: true,
      descD: "把大量無關檔案硬塞進視窗並隨機截斷：游標周邊與失敗單測被淹沒，按行號打補丁還會因偏移改壞使用者程式碼。",
      descM: ["無關檔案淹沒核心符號與單測，", "按行號寫回易偏移覆蓋未提交改動。"]
    }
  ];

  function pack(mode) {
    if (mode.random) {
      return { kept: [false, false, false, true, true], used: 8000, coreKept: 0, dropped: 3 };
    }
    var acc = 0, kept = [], coreKept = 0, dropped = 0;
    for (var i = 0; i < TIERS.length; i++) {
      if (acc + TIERS[i].tok <= mode.budget) {
        acc += TIERS[i].tok;
        kept.push(true);
        if (i < 3) coreKept++;
      } else {
        kept.push(false);
        dropped++;
      }
    }
    return { kept: kept, used: acc, coreKept: coreKept, dropped: dropped };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // default: 4K budget (shows priority eviction clearly)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種上下文預算策略（或 Tab 後按方向鍵）：程式碼助手先按優先順序裝填語法塊與引用圖，再靠精確 diff 落盤。";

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
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 512 : 458;

    svg = k.svgBox("程式碼助手上下文組裝：按距離游標優先順序淘汰，落盤走精確 diff 與單測回滾");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "程式碼助手 5 層上下文優先順序裝填圖：對比 4K 緊湊預算、8K 充裕預算與整倉隨機截斷對核心符號與單測的保留率。");

    if (mob) {
      T(12, 24, "程式碼助手：優先順序組裝 + 精確補丁", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "超窗先丟遠端片段，絕不隨機截斷", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "5 層示意預算共 8K tok；選策略看裝填結果", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "程式碼助手：按游標距離優先順序裝填上下文，交付可應用的精確補丁", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "tree-sitter 函式切塊 + 符號引用圖（5 層示意共 8K tok）；超預算由遠到近淘汰，落盤用 search/replace", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var pk = pack(m);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "保核心 " + pk.coreKept + "/3", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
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
      hit.setAttribute("aria-label", m.name + "：保留核心前 3 層 " + pk.coreKept + "/3");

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

    /* Static token-budget axis (0..8K) */
    var axX0 = mob ? 98 : 186;
    var axX1 = mob ? 344 : 684;
    var topY = mob ? 144 : 132;
    var rowStep = mob ? 34 : 33;
    var yAx = topY + 5 * rowStep + 4;
    els.ax = { x0: axX0, x1: axX1, topY: topY, rowStep: rowStep, yAx: yAx };

    var tks = [0, 2000, 4000, 6000, 8000];
    for (var ti = 0; ti < tks.length; ti++) {
      var tx = axX0 + (tks[ti] / SUM_TIERS) * (axX1 - axX0);
      LN(tx, topY - 4, tx, yAx, { stroke: RULE, "stroke-width": 1 });
      LN(tx, yAx, tx, yAx + 4, { stroke: INK, "stroke-width": 1 });
      T(tx, yAx + 17, (tks[ti] / 1000) + "K", 11.5, {
        "text-anchor": ti === tks.length - 1 ? "end" : (ti === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    LN(axX0, yAx, axX1, yAx, { stroke: INK, "stroke-width": 1.2 });

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = yAx + (mob ? 80 : 76);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "評估：pass@1 + 接受率/撤銷率；留上下文→改動→回饋日誌。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "編輯與閉環：用 search/replace 原文匹配（不靠易漂移行號）+ 語法檢查 + 隔離分支單測失敗回滾，記錄三段回饋日誌。", 11.5, { fill: MUTE });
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
    var pk = pack(m);
    var isBad = m.random;
    var colMain = isBad ? RED : BP;
    var ax = els.ax;

    for (var i = 0; i < MODES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? RED : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(176,52,77,.08)" : "rgba(53,83,255,.08)") : "none";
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

    function X(tok) { return ax.x0 + (tok / SUM_TIERS) * (ax.x1 - ax.x0); }

    /* Budget ceiling line */
    var bX = X(m.budget);
    dg.appendChild(k.S("line", {
      x1: bX, y1: ax.topY - 8, x2: bX, y2: ax.yAx,
      stroke: isBad ? RED : BROWN, "stroke-width": 1.6, "stroke-dasharray": "4 3"
    }));

    var acc = 0;
    for (var ti = 0; ti < TIERS.length; ti++) {
      var tr = TIERS[ti];
      var keep = pk.kept[ti];
      var ry = ax.topY + ti * ax.rowStep + 5;
      var bh = 20;
      var sx = X(acc);
      var bw = Math.max(4, X(acc + tr.tok) - sx);
      acc += tr.tok;

      dt(ax.x0 - 8, ry + 14, mob ? tr.mob : tr.name, mob ? 11.5 : 12, {
        "text-anchor": "end", fill: keep ? INK : MUTE, "font-weight": keep ? 700 : 400
      });
      if (keep) {
        var fillC = isBad ? RED : (ti < 3 ? BP : BROWN);
        dg.appendChild(k.S("rect", { x: sx, y: ry, width: bw, height: bh, rx: 2, fill: fillC, opacity: 0.85 }));
        dt(sx + bw / 2, ry + 14, (tr.tok / 1000).toFixed(1) + "K", 11.5, {
          "text-anchor": "middle", fill: "#fff", "font-weight": 700
        });
      } else {
        dg.appendChild(k.S("rect", {
          x: sx, y: ry, width: bw, height: bh, rx: 2,
          fill: "none", stroke: isBad ? RED : MUTE, "stroke-width": 1.2, "stroke-dasharray": "3 2"
        }));
        dt(sx + bw / 2, ry + 14, isBad ? "被擠掉" : "淘汰", 11.5, {
          "text-anchor": "middle", fill: isBad ? RED : MUTE, "font-weight": isBad ? 700 : 400
        });
      }
    }

    /* Patch application strip below axis */
    var pY = ax.yAx + (mob ? 30 : 28);
    var pCol = isBad ? RED : BP;
    dg.appendChild(k.S("rect", {
      x: mob ? 10 : 16, y: pY, width: mob ? 340 : 688, height: 28, rx: 4,
      fill: isBad ? "rgba(176,52,77,.07)" : "rgba(53,83,255,.06)", stroke: pCol, "stroke-width": 1.2
    }));
    dt(mob ? 18 : 26, pY + 18,
      isBad
        ? (mob ? "補丁風險：整檔案重寫/行號偏移覆蓋改動" : "反面落盤：整檔案重寫或依賴漂移行號，一處小錯即覆蓋使用者未提交改動")
        : (mob ? "安全落盤：search/replace → 語法檢查 → 單測回滾" : "可應用落盤：search/replace 原文精確匹配 → linter/型別檢查 → 隔離分支跑單測，失敗回滾重試"),
      11.5, { fill: pCol, "font-weight": 700 });

    if (mob) {
      els.read[0].textContent = m.mobName + "：保核心 " + pk.coreKept + "/3 · 用 " + (pk.used / 1000).toFixed(1) + "K";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descM[0];
      els.read[2].textContent = m.descM[1];
    } else {
      els.read[0].textContent =
        m.name + "：核心 3 層保留 " + pk.coreKept + "/3 · 已裝 " + (pk.used / 1000).toFixed(1) +
        "K / " + (m.budget / 1000).toFixed(0) + "K · 淘汰遠端 " + pk.dropped + " 層";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("組裝策略", m.mobName);
    k.addStat("核心前 3 層保留", pk.coreKept + " / 3");
    k.addStat("上下文裝填（示意）", (pk.used / 1000).toFixed(1) + "K / " + (m.budget / 1000).toFixed(0) + "K tok");
    k.addStat("補丁應用方式", isBad ? "行號/重寫（易破壞）" : "原文 search/replace + 單測回滾");
  }

  k.note.textContent = "5 層優先順序與示意 token 預算演示程式碼助手如何按距離游標由近及遠組裝上下文；離線基準漲但接受率不漲時，多半是上下文組裝偏離真實倉庫分佈。";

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
