/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: ReAct 3-beat loop (Thought -> Action -> Observation) vs pure CoT drift,
 *   showing context-window fill under untrimmed vs trimmed/pointer observations and loop convergence,
 *   grounded in knowledge/full/t3.json["t3q0"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q0"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic context window segments summing to <= 100%: [System+Goal, Thought+Calls, Observations]
  var MODES = [
    {
      id: "cot",
      shortM: "純CoT無工具",
      shortD: "純 CoT（無外部觀察校驗）",
      extCheck: false,
      segs: [20, 48, 0], // % of window
      status: "內部自洽，猜測易被寫成事實",
      loopNote: "無工具呼叫：純推理題省延遲，遇事實題易幻覺",
      warn: true,
      descD: "純 CoT 只在引數內部推理，越想越長越容易把猜測當事實；適合純推理題，缺外部校驗時無法推翻錯誤前提。",
      descM1: "純 CoT 僅靠內部自洽，無外部資料校驗，",
      descM2: "遇外部事實題容易越想越長把猜測寫成事實。"
    },
    {
      id: "react",
      shortM: "ReAct三拍閉環",
      shortD: "原生 Function Calling 三拍閉環",
      extCheck: true,
      segs: [20, 22, 24],
      status: "觀察推翻中間錯，每步可審計復現",
      loopNote: "協議化工具呼叫：支援 call_id 配對、並行與權限校驗",
      warn: false,
      descD: "思考→行動→觀察讓外部結果改寫後續推理，中間結論可被資料推翻；現代實現走原生 function calling 而非文字解析。",
      descM1: "觀察結果回填改寫後續推理，形成外部校驗閉環，",
      descM2: "現代用原生 function calling 取代脆弱文字解析。"
    },
    {
      id: "bloat",
      shortM: "觀察撐爆視窗",
      shortD: "痛點：原始長觀察直接塞滿上下文",
      extCheck: true,
      segs: [12, 16, 72],
      status: "視窗占滿！原始指令被擠到邊緣稀釋",
      loopNote: "典型表現：方向對卻漏掉使用者明確約束，噪聲被當事實",
      warn: true,
      descD: "幾輪長文件與原始日誌回傳就會撐爆視窗、稀釋注意力，導致模型忽略系統約束或把觀察噪聲當成事實。",
      descM1: "原始長日誌幾輪即撐爆上下文視窗、稀釋指令，",
      descM2: "導致漏掉使用者約束或把返回噪聲誤當成事實。"
    },
    {
      id: "trim",
      shortM: "裁剪+指標+收斂",
      shortD: "工程穩態：欄位裁剪 + 摘要指標 + 收斂限",
      extCheck: true,
      segs: [20, 20, 18],
      status: "僅回傳關鍵欄位+摘要，原文留指標按需讀",
      loopNote: "步數上限 + 重複動作檢測 + 顯式結束動作防死迴圈",
      warn: false,
      descD: "只回傳必需欄位並配摘要與外部儲存指標，兼顧上下文餘量與可追溯性；同時檢測重複呼叫與過度行動保收斂。",
      descM1: "回傳關鍵欄位加摘要、原文留指標按需回讀，",
      descM2: "配步數上限與重複動作檢測防不收斂死迴圈。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種執行狀態（或 Tab + 方向鍵）：對比純 CoT 與 ReAct 閉環、觀察撐爆上下文以及欄位裁剪收斂方案。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
      cr.setAttribute("data-author", "gemini");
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

    svg = k.svgBox("ReAct 迴圈：思考→行動→觀察三拍閉環與上下文裁剪");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "ReAct 三拍迴圈與上下文佔用對比互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var usedPct = cur.segs[0] + cur.segs[1] + cur.segs[2];
    var freePct = Math.max(0, 100 - usedPct);
    btnEls = [];

    T(16, 24, mob ? "ReAct：外部回饋閉環與觀察裁剪" : "ReAct 三拍閉環（思考→行動→觀察）vs 純 CoT 與上下文裁剪（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種狀態，看外部校驗與上下文視窗占用" : "點下方 4 種執行形態，比較外部事實推翻能力與觀察回填對上下文視窗的擠壓", 11.5, {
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
          fill: on ? (m.warn ? "var(--svg-tint-brown)" : "var(--svg-tint-blue-hi)") : "var(--bg)",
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
          fill: on ? (m.warn ? "var(--svg-tint-brown)" : "var(--svg-tint-blue-hi)") : "var(--bg)",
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

    // Top half inside panel: 3-beat loop boxes
    var steps = [
      { t: "① 思考 Thought", s: "寫計劃與待驗假設", active: true },
      { t: "② 行動 Action", s: cur.extCheck ? "原生函式呼叫+引數" : "跳過（無工具）", active: cur.extCheck },
      { t: "③ 觀察 Obs", s: cur.extCheck ? (cur.id === "bloat" ? "原始長日誌回填!" : (cur.id === "trim" ? "裁剪欄位+摘要指標" : "宿主回傳外部事實")) : "缺失（無外部推翻）", active: cur.extCheck }
    ];

    if (!mob) {
      var sw = 196, sg = 32;
      steps.forEach(function (st, si) {
        var sx = 28 + si * (sw + sg), sy = pY + 20;
        var stCol = !st.active ? BROWN : (si === 2 && cur.id === "bloat" ? BROWN : BP);
        S("rect", {
          x: sx, y: sy, width: sw, height: 64, rx: 5,
          fill: st.active ? (si === 2 && cur.id === "bloat" ? "var(--svg-tint-brown-hi)" : "var(--svg-tint-blue)") : "var(--svg-tint-brown)",
          stroke: stCol, "stroke-width": 1.3, "stroke-dasharray": st.active ? "none" : "4 3"
        });
        T(sx + sw / 2, sy + 24, st.t, 12, { "text-anchor": "middle", fill: stCol, "font-weight": "700" });
        T(sx + sw / 2, sy + 48, st.s, 11.5, { "text-anchor": "middle", fill: INK });
        if (si < 2) {
          S("line", { x1: sx + sw + 4, y1: sy + 32, x2: sx + sw + sg - 6, y2: sy + 32, stroke: stCol, "stroke-width": 1.5 });
          S("polygon", { points: (sx + sw + sg - 4) + "," + (sy + 32) + " " + (sx + sw + sg - 11) + "," + (sy + 28) + " " + (sx + sw + sg - 11) + "," + (sy + 36), fill: stCol });
        }
      });

      // Context window stacked bar
      T(28, pY + 114, "上下文視窗占用示意（已佔 " + usedPct + "% ｜ 剩餘空間 " + freePct + "%）", 12, { fill: INK, "font-weight": "700" });
      var bx = 28, bw = W - 56, by = pY + 126, bh = 30;
      S("rect", { x: bx, y: by, width: bw, height: bh, rx: 4, fill: "var(--svg-tint-neutral)", stroke: RULE });
      var fills = ["var(--svg-bar-slate-strong)", "var(--svg-bar-blue-strong)", cur.id === "bloat" ? BROWN : "var(--svg-bar-blue-mid)"];
      var names = ["指令", "思考/呼叫", "觀察返回"];
      var cx = bx;
      cur.segs.forEach(function (pct, si) {
        if (pct <= 0) return;
        var w = (pct / 100) * bw;
        S("rect", { x: cx, y: by, width: Math.max(2, w - 1), height: bh, rx: 2, fill: fills[si] });
        if (w >= 64) {
          T(cx + w / 2, by + 19, names[si] + " " + pct + "%", 11.5, { "text-anchor": "middle", fill: (si === 2 && cur.id !== "bloat") ? INK : "var(--on-accent)", "font-weight": "700" });
        }
        cx += w;
      });
      T(28, pY + 184, "狀態：" + cur.status + "   ｜   " + cur.loopNote, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      steps.forEach(function (st, si) {
        var sy = pY + 14 + si * 42;
        var stCol = !st.active ? BROWN : (si === 2 && cur.id === "bloat" ? BROWN : BP);
        S("rect", {
          x: 26, y: sy, width: W - 52, height: 34, rx: 4,
          fill: st.active ? (si === 2 && cur.id === "bloat" ? "var(--svg-tint-brown-hi)" : "var(--svg-tint-blue)") : "var(--svg-tint-brown)",
          stroke: stCol, "stroke-width": 1.2, "stroke-dasharray": st.active ? "none" : "4 3"
        });
        T(34, sy + 21, st.t, 11.5, { fill: stCol, "font-weight": "700" });
        T(W - 34, sy + 21, st.s, 11.5, { "text-anchor": "end", fill: INK });
      });

      T(26, pY + 158, "上下文佔用示意（已佔 " + usedPct + "%，餘 " + freePct + "%）", 11.5, { fill: INK, "font-weight": "700" });
      var mbx = 26, mbw = W - 52, mby = pY + 168, mbh = 26;
      S("rect", { x: mbx, y: mby, width: mbw, height: mbh, rx: 4, fill: "var(--svg-tint-neutral)", stroke: RULE });
      var mFills = ["var(--svg-bar-slate-strong)", "var(--svg-bar-blue-strong)", cur.id === "bloat" ? BROWN : "var(--svg-bar-blue-mid)"];
      var mcx = mbx;
      cur.segs.forEach(function (pct, si) {
        if (pct <= 0) return;
        var w = (pct / 100) * mbw;
        S("rect", { x: mcx, y: mby, width: Math.max(2, w - 1), height: mbh, rx: 2, fill: mFills[si] });
        if (w >= 46) T(mcx + w / 2, mby + 17, pct + "%", 11.5, { "text-anchor": "middle", fill: (si === 2 && cur.id !== "bloat") ? INK : "var(--on-accent)", "font-weight": "700" });
        mcx += w;
      });
      T(26, pY + 216, "狀態：" + cur.status.slice(0, 21), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 239, "灰=指令 · 深藍=思考 · 淺藍/棕=觀察返回", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前形態：" + cur.shortD + "（外部事實校驗：" + (cur.extCheck ? "開啟" : "無") + "）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "故障分診：選錯工具改工具描述，過度行動改決策規則，停滯不收斂則設重複檢測與顯式結束動作。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "外部校驗：" + (cur.extCheck ? "開啟" : "無") + " ｜ 剩餘視窗 " + freePct + "%", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "選錯工具改描述，過度行動改決策規則。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("外部資料校驗閉環", cur.extCheck ? "已接入工具觀察（可推翻錯假設）" : "無（僅引數內自洽）");
    k.addStat("上下文佔用 / 餘量（示意）", "已佔 " + usedPct + "% / 餘 " + freePct + "%");
    k.addStat("典型工程對策", cur.loopNote);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "ReAct 靠“思考→行動→觀察”引入外部校驗閉環，但須用原生 function calling 替代文字解析、裁剪觀察並留外部指標以防撐爆視窗和稀釋指令。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
