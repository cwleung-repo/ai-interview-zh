/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Single-Agent vs Multi-Agent topology & token-cost tradeoff using the exact source-cited
 *   Anthropic measurement (Chat 1x, Single-agent ~4x, Multi-agent ~15x tokens; +90.2% quality on
 *   decomposable parallel tasks), plus failure mode when splitting tightly coupled tasks,
 *   grounded in knowledge/full/t3.json["t3q5"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "single",
      shortM: "單Agent基線",
      shortD: "單 Agent + 工具（必先跑基線）",
      tokMult: 4,
      topo: "單主迴圈 + 共享上下文",
      obs: "鏈路短·易除錯·低延遲",
      fit: "任務耦合 / 延遲敏感 / 多數常態任務",
      warn: false,
      descD: "多 Agent 是架構選擇而非預設答案：先用單 Agent 跑出基線，否則根本無法證明多出來的複雜度換到了什麼收益。",
      descM1: "多數任務用單 Agent 加工具即可完成，鏈路短易調；",
      descM2: "拆多 Agent 前必先跑單 Agent 基線對照。"
    },
    {
      id: "super",
      shortM: "中心排程並行",
      shortD: "Supervisor 中心排程（可分解並行）",
      tokMult: 15,
      topo: "Orchestrator 拆任務 → 子 Agent 並行 → 契約彙總",
      obs: "控制清晰可觀測（彙總按契約驗齊）",
      fit: "上下文裝不下、子任務契約清晰且可真正並行",
      warn: false,
      descD: "子任務獨立且輸入輸出契約清晰時，上下文互不汙染且並行提質（Anthropic 實測品質高約 90.2%，token 約聊天 15×）。",
      descM1: "子任務契約清晰且可並行時多 Agent 收益顯著，",
      descM2: "Anthropic 實測品質高約 90.2%，token 約聊天 15×。"
    },
    {
      id: "handoff",
      shortM: "Handoff移交",
      shortD: "Handoff 控制權整體移交（難觀測）",
      tokMult: 12,
      topo: "Agent A 整體交棒給 Agent B 後退出",
      obs: "鏈路難回溯（出錯難查誰做的決定）",
      fit: "須配外部黑板/檔案狀態與明確終止條件",
      warn: true,
      descD: "Handoff 把控制權整體移交且原 Agent 退出，出錯後很難回溯決策歸屬；必須配共享外部狀態、超時與終止條件。",
      descM1: "Handoff 整體移交控制權後原 Agent 退出，",
      descM2: "鏈路難回溯，須配外部黑板與明確終止條件。"
    },
    {
      id: "coupled",
      shortM: "高耦合硬拆崩",
      shortD: "誤區：把強耦合任務硬拆給多 Agent",
      tokMult: 15,
      topo: "反覆搬運共享上下文 + 狀態不同步",
      obs: "早期錯誤被下游當事實放大·互相等待超時",
      fit: "比單 Agent 更慢、更貴、更難調（負收益!）",
      warn: true,
      descD: "任務強耦合且依賴隱式狀態時硬拆，每個 Agent 都要重讀共享上下文、協調成本蓋過並行收益，最終又慢又貴還易卡死。",
      descM1: "強耦合任務硬拆會讓每個 Agent 重複讀上下文，",
      descM2: "協調與搬運成本蓋過並行收益，反比單 Agent 慢。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Supervisor parallel with cited Anthropic numbers
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種架構/場景（或 Tab + 方向鍵）：對比單 Agent 基線與多 Agent 拓撲的 Token 倍數、可觀測性與適用前提。";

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

    svg = k.svgBox("多 Agent 架構權衡：何時拆分、拓撲選擇與 Token 代價");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "單 Agent 與多 Agent 拓撲及 Token 消耗倍數對照互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "多 Agent：先跑單 Agent 基線" : "多 Agent 架構權衡：可分解性前提 × 拓撲選擇 × Token 消耗倍數", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種場景（含 Anthropic 實測 1×/4×/15×）" : "點下方 4 種架構，對比 Anthropic 實測 Token 倍數（聊天 1× / 單 Agent 4× / 多 Agent 15×）", 11.5, {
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

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var bars = [
      { id: "chat", name: "普通聊天", mult: 1 },
      { id: "single", name: "單 Agent", mult: 4 },
      { id: "multi", name: "多 Agent", mult: 15 }
    ];

    if (!mob) {
      // Left: Anthropic cited Token multiplier bars (0 to 16x honest baseline)
      T(28, pY + 23, "Token 消耗對比（Anthropic 實測基線）", 12, { fill: INK, "font-weight": "700" });
      var bL = 104, bW = 196;
      bars.forEach(function (b, bi) {
        var by = pY + 46 + bi * 46;
        var active = (cur.id === "single" && b.id === "single") || (cur.id !== "single" && b.id === "multi");
        var col = active ? mainCol : "rgba(100,116,139,0.45)";
        T(28, by + 15, b.name, 12, { fill: active ? mainCol : INK, "font-weight": active ? "700" : "500" });
        S("rect", { x: bL, y: by, width: bW, height: 22, rx: 3, fill: "rgba(100,116,139,0.10)" });
        S("rect", { x: bL, y: by, width: Math.max(8, bW * (b.mult / 16)), height: 22, rx: 3, fill: col });
        T(bL + bW + 8, by + 15, "≈ " + b.mult + "×", 11.5, { fill: active ? mainCol : MUTE, "font-weight": active ? "700" : "400" });
      });
      T(28, pY + 196, "估算公式：Agent數 × 單輪數 × 上下文 + 彙總重讀", 11.5, { fill: MUTE });

      S("line", { x1: 362, y1: pY + 14, x2: 362, y2: pY + pH - 14, stroke: RULE, "stroke-width": 1 });

      var rx = 376, rw = W - 28 - rx;
      T(rx, pY + 23, "當前架構：" + cur.shortM, 12, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "拓撲結構", v: cur.topo },
        { k: "觀測/風險", v: cur.obs },
        { k: "適用前提", v: cur.fit }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 42 + ri * 54;
        S("rect", { x: rx, y: ry, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 2 ? mainCol : RULE });
        T(rx + 10, ry + 18, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, ry + 36, r.v, 11.5, { fill: ri === 2 ? mainCol : INK, "font-weight": "600" });
      });
    } else {
      T(26, pY + 21, "Token 消耗倍數（Anthropic 實測）", 12, { fill: INK, "font-weight": "700" });
      var mbL = 94, mbW = W - 168;
      bars.forEach(function (b, bi) {
        var by = pY + 34 + bi * 28;
        var active = (cur.id === "single" && b.id === "single") || (cur.id !== "single" && b.id === "multi");
        var col = active ? mainCol : "rgba(100,116,139,0.45)";
        T(26, by + 13, b.name, 11.5, { fill: active ? mainCol : INK, "font-weight": active ? "700" : "500" });
        S("rect", { x: mbL, y: by, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.10)" });
        S("rect", { x: mbL, y: by, width: Math.max(8, mbW * (b.mult / 16)), height: 16, rx: 3, fill: col });
        T(mbL + mbW + 8, by + 13, "≈" + b.mult + "×", 11.5, { fill: active ? mainCol : MUTE, "font-weight": active ? "700" : "400" });
      });

      var mRows = [
        { k: "拓撲", v: cur.topo },
        { k: "觀測", v: cur.obs },
        { k: "前提", v: cur.fit }
      ];
      mRows.forEach(function (mr, mi) {
        var my = pY + 128 + mi * 40;
        S("rect", { x: 26, y: my, width: W - 52, height: 32, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mi === 2 ? mainCol : RULE });
        T(34, my + 20, mr.k + "：" + mr.v.slice(0, 20), 11.5, { fill: mi === 2 ? mainCol : INK, "font-weight": mi === 2 ? "700" : "500" });
      });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "核心原則：收益取決於任務可分解性與並行度，工程須配顯式契約、黑板狀態與每 Agent 預算超時", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "彙總防坑：不能只拼文字，須按契約校驗子任務產出是否齊全；缺少終止條件會導致互相等待卡死。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "當前：" + cur.shortM + "（約聊天 " + cur.tokMult + "× token）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "工程必配顯式任務契約、外部黑板與預算超時。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("相對聊天 Token 消耗", "約 " + cur.tokMult + "×（單 Agent ≈4× / 多 Agent ≈15×）");
    k.addStat("可觀測性與風險", cur.obs);
    k.addStat("適用前提", cur.fit);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "先用單 Agent 跑基線；只有當上下文裝不下或子任務契約清晰可真正並行時才拆多 Agent，並配外部黑板、預算超時與契約驗收防協調崩盤。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
