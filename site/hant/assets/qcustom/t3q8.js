/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Agent Loop Termination & Session-Level Budget Guardrails showing 4 hard limits
 *   (steps, tokens, per-tool quota, wall-clock time), explicit externalized subtask checklist,
 *   action+observation fingerprint stall detection, and session-level budget anti-retry-bypass,
 *   grounded in knowledge/full/t3.json["t3q8"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STATES = [
    {
      id: "final",
      shortM: "顯式Final結束",
      shortD: "正常收斂：對照子任務清單 → 顯式 Final",
      gauges: [50, 42, 40, 35], // % of [Steps, Token, ToolQuota, WallClock]
      tag: "NORMAL_FINAL",
      action: "子任務清單逐條打勾 → 輸出最終答案並宣告結束",
      warn: false,
      descD: "步數與時間上限能停住迴圈，但不能替代顯式 final 狀態和外部化子任務清單；清單未覆蓋全就不許宣佈結束。",
      descM1: "硬上限只能兜底停機，不能替代顯式 final 狀態，",
      descM2: "須對照外部子任務清單逐條打勾才允許結束。"
    },
    {
      id: "stall",
      shortM: "無進展停滯攔截",
      shortD: "停滯：動作/觀察指紋連續重複（立即止損）",
      gauges: [60, 58, 100, 50],
      tag: "STALL_DETECTED",
      action: "指紋重複即停 → 換策略或升級人工（切勿硬加步數!）",
      warn: true,
      descD: "比較連續步驟的動作+觀察指紋或子目標推進宣告；重複即停並換策略/升人工，繼續加步數只會把同一失敗重複燒光預算。",
      descM1: "連續動作與觀察指紋重複即判無進展停滯，",
      descM2: "應立刻換策略或升人工，硬加步數只會白燒預算。"
    },
    {
      id: "retry",
      shortM: "會話總額防繞過",
      shortD: "預算擊穿：單次合規但重試/子呼叫把會話打爆",
      gauges: [70, 100, 80, 75],
      tag: "SESSION_BUDGET_HIT",
      action: "會話總額觸線 → 降級便宜模型或返回已有部分結果",
      warn: true,
      descD: "按單次模型呼叫限額會被重試和子呼叫輕鬆繞過！必須設會話級總額 + 單請求上限 + 子任務預留配額，超限優雅降級。",
      descM1: "只限單次呼叫會被重試與多輪子呼叫輕易繞過！",
      descM2: "須按會話總額控預算，超限降級或返部分結果。"
    },
    {
      id: "premature",
      shortM: "防提前盲目結束",
      shortD: "過早收斂：缺證據卻編完結（反面故障）",
      gauges: [25, 22, 20, 18],
      tag: "INCOMPLETE_GUARD",
      action: "外部清單未齊 → 攔住偽完結，改輸出部分結果+待辦",
      warn: true,
      descD: "另一端故障是沒查完就宣佈完成或編答案；完成判據必須外部化，缺證據時強制輸出“已有部分結果 + 剩餘待辦清單”。",
      descM1: "缺證據時不能讓模型硬編完結，須防過早收斂；",
      descM2: "外部清單未齊時強制輸出部分結果加待辦清單。"
    }
  ];

  var METERS = ["步數上限", "Token 預算", "單工具配額", "牆鍾時間"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Stall detection
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種執行終止態（或 Tab + 方向鍵）：聯動 4 類硬上限、動作觀察指紋停滯檢測、會話級預算與外部子任務清單。";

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
    var H = mob ? 520 : 448;

    svg = k.svgBox("Agent 迴圈終止與預算控制：四類硬上限、停滯檢測與會話總額");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 迴圈終止與四維預算控制儀表互動圖");

    var cur = STATES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitCount = cur.gauges.filter(function (g) { return g >= 100; }).length;
    btnEls = [];

    T(16, 24, mob ? "迴圈終止：四硬限 + 停滯 + 清單" : "Agent 迴圈終止與預算控制：4 類硬上限 × 停滯指紋 × 外部化完成判據（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種終止態，看預算觸線與優雅返回機制" : "點下方 4 種執行終止態，觀察四維預算進度、終止日誌標籤與防“半截任務”降級處置", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STATES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-state": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STATES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STATES.length - 1) % STATES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STATES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-state": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STATES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STATES.length - 1) % STATES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Left: 4 hard-limit gauges
      T(28, pY + 24, "四類獨立硬上限（任一觸發即終止並帶標籤）", 12, { fill: INK, "font-weight": "700" });
      var bL = 114, bW = 200;
      METERS.forEach(function (mt, mi) {
        var val = cur.gauges[mi];
        var my = pY + 44 + mi * 38;
        var hit = val >= 100;
        T(28, my + 15, mt, 11.5, { fill: hit ? BROWN : INK, "font-weight": hit ? "700" : "500" });
        S("rect", { x: bL, y: my, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
        S("rect", { x: bL, y: my, width: bW * (val / 100), height: 20, rx: 3, fill: hit ? BROWN : BP, opacity: hit ? "0.9" : "0.72" });
        T(bL + bW + 10, my + 15, hit ? "100% 觸線!" : val + "%", 11.5, { fill: hit ? BROWN : MUTE, "font-weight": hit ? "700" : "500" });
      });

      S("line", { x1: 396, y1: pY + 14, x2: 396, y2: pY + pH - 14, stroke: RULE, "stroke-width": 1 });

      // Right: Termination state & externalized checklist
      var rx = 410, rw = W - 28 - rx;
      T(rx, pY + 24, "終止日誌分類標籤：" + cur.tag, 12, { fill: mainCol, "font-weight": "700" });

      var checks = [
        { k: "外部子任務清單", v: cur.id === "final" ? "3/3 已覆蓋 ✓" : (cur.id === "premature" ? "僅 1/3 覆蓋（攔住偽完結!）" : "未全覆蓋（返回部分+待辦）") },
        { k: "動作/觀察指紋", v: cur.id === "stall" ? "連續 2 步指紋相同（停滯!）" : "無重複指紋（正常推進）" },
        { k: "優雅降級/處置", v: cur.action.split("→")[1] || cur.action }
      ];
      checks.forEach(function (ck, ci) {
        var cy = pY + 42 + ci * 52;
        S("rect", { x: rx, y: cy, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 2 ? mainCol : RULE });
        T(rx + 10, cy + 17, ck.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, cy + 35, ck.v.trim(), 11.5, { fill: ci === 2 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "四類硬上限進度（示意 · 觸線即止）", 12, { fill: INK, "font-weight": "700" });
      var mbL = 100, mbW = W - 180;
      METERS.forEach(function (mt, mi) {
        var val = cur.gauges[mi];
        var my = pY + 34 + mi * 30;
        var hit = val >= 100;
        T(26, my + 14, mt, 11.5, { fill: hit ? BROWN : INK, "font-weight": hit ? "700" : "500" });
        S("rect", { x: mbL, y: my, width: mbW, height: 18, rx: 3, fill: "rgba(100,116,139,0.12)" });
        S("rect", { x: mbL, y: my, width: mbW * (val / 100), height: 18, rx: 3, fill: hit ? BROWN : BP, opacity: hit ? "0.9" : "0.75" });
        T(mbL + mbW + 8, my + 14, hit ? "觸線!" : val + "%", 11.5, { fill: hit ? BROWN : MUTE, "font-weight": hit ? "700" : "500" });
      });

      S("rect", {
        x: 26, y: pY + 164, width: W - 52, height: 78, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.08)",
        stroke: mainCol, "stroke-width": 1.1
      });
      T(34, pY + 185, "終止標籤：" + cur.tag, 11.5, { fill: mainCol, "font-weight": "700" });
      T(34, pY + 208, cur.action.slice(0, 23), 11.5, { fill: INK, "font-weight": "600" });
      T(34, pY + 230, cur.action.slice(23), 11.5, { fill: INK });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "處置：" + cur.action, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "覆盤前提：終止原因必須分類統計，才能分清是“任務太難”還是“迴圈 Bug”，避免每次都只會盲調提示。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "觸線項數：" + hitCount + "/4 ｜ 標籤 " + cur.tag, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "終止日誌須帶分類標籤以區分難度與 Bug。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("觸線硬上限項數", hitCount + " / 4 類（步數/Token/配額/時間）");
    k.addStat("終止分類標籤", cur.tag);
    k.addStat("兜底與降級處置", cur.action);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "只設最大步數擋不住重試繞過與死迴圈：須設步數/Token/工具配額/牆鍾時間四類會話級硬上限、指紋停滯檢測與外部化子任務完成清單，超限降級返回部分結果。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
