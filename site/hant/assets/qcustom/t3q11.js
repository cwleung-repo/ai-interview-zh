/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multi-Step Agent Goal Drift Trajectory (S1->S6) pinpointing Step 3 unverified premise
 *   compounding vs Rollback-to-Trusted-Anchor (Step 2), grounded in knowledge/full/t3.json["t3q11"].
 * - Interactive step inspection (S1..S6) + Rollback recovery toggle, computing cumulative drift (示意),
 *   wasted post-origin steps, and trusted anchor state live.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q11"] = function (k) {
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

  // 6-step schematic trace (drift 0..100% 示意)
  var STEPS = [
    {
      s: 1, lab: "S1 讀目標", driftRaw: 4, driftFix: 4,
      tag: "可信錨點",
      rawD: "解析原始主目標並寫入外部狀態，證據與結論完全一致。",
      fixD: "解析原始主目標並落盤到外部狀態清單，建立可回滾錨點。",
      rawM: ["解析主目標，結論與證據一致。", "當前處於可信狀態。"],
      fixM: ["主目標寫入外部狀態落盤，", "建立可回滾可信錨點。"]
    },
    {
      s: 2, lab: "S2 查工具", driftRaw: 8, driftFix: 8,
      tag: "最後可信點",
      rawD: "工具返回原始記錄（帶欄位缺失），仍是最後一步無假設汙染的可信狀態。",
      fixD: "工具返回原始記錄並存為最後可信快照：任何後續漂移都可退回此處重跑。",
      rawM: ["工具返回原始資料，尚未汙染；", "這是最後可信狀態。"],
      fixM: ["儲存最後可信狀態快照，", "發現偏離時直接回退到 S2。"]
    },
    {
      s: 3, lab: "S3 越證推斷", driftRaw: 42, driftFix: 14,
      tag: "漂移起點！",
      rawD: "起點：把摘要當原文並寫入未驗證假設，結論明顯強於當時證據。",
      fixD: "糾偏觸發：檢查要求附來源，無來源標待驗證，回滾 S2 補查工具而非盲猜。",
      rawM: ["漂移起點：結論強於證據！", "未驗證假設被寫進上下文狀態。"],
      fixM: ["關鍵事實缺來源 → 觸發攔截，", "回滾 S2 補查而非在錯前提上修補。"]
    },
    {
      s: 4, lab: "S4 固化前提", driftRaw: 68, driftFix: 10,
      tag: "連鎖放大",
      rawD: "下一輪把 S3 的錯誤假設當已知事實繼續推理，模型越說越自信，追問也問不出。",
      fixD: "從 S2 錨點重讀外部目標清單與已完成項，用新證據對齊主目標，偏移回落。",
      rawM: ["錯誤前提被當成已知事實引用，", "模型越自信，漂移越難靠追問糾正。"],
      fixM: ["從外部狀態重讀原始主目標，", "基於完整證據重新對齊方向。"]
    },
    {
      s: 5, lab: "S5 偏離主線", driftRaw: 86, driftFix: 7,
      tag: "子目標失焦",
      rawD: "上下文被長觀察撐爆、原始目標被擠出注意力，開始執行無關子任務。",
      fixD: "壓縮單步觀察長度但強制保留原始目標，過濾干擾文件，穩步收斂。",
      rawM: ["長觀察擠出原始目標，", "開始在錯誤支線上空轉浪費步數。"],
      fixM: ["限制觀察長度並強制保留目標，", "過濾干擾資料穩步推進。"]
    },
    {
      s: 6, lab: "S6 錯動作", driftRaw: 96, driftFix: 5,
      tag: "線上事故",
      rawD: "基於錯誤前提呼叫外部寫介面，代價不止延遲而是汙染外部狀態。",
      fixD: "任務沿可驗證證據收斂，關鍵決策落盤可審計；超限偏離則升級人工介入。",
      rawM: ["基於錯前提執行外部寫動作，", "直接造成線上狀態汙染事故。"],
      fixM: ["沿可信證據收斂到正確結果，", "全軌跡可審計、可回滾。"]
    }
  ];

  var cur = 2; // Step 3 (index 2) — the divergence origin!
  var rollback = false;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選軌跡步 S1–S6 或切換「回滾糾偏」，看錯誤前提如何連鎖放大與怎樣從 S2 錨點拉回。";

  function draw(focusSel) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var st = STEPS[cur];
    var curDrift = rollback ? st.driftFix : st.driftRaw;
    var wasted = rollback ? 0 : 4; // S3..S6

    var svg = k.svgBox("多步 Agent 跑偏診斷：定位越證起點與回滾錨點");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "多步 Agent 目標漂移軌跡與回滾糾偏互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "多步跑偏：找越證起點 + 回滾錨點" : "多步 Agent 跑偏診斷：沿 Trace 找第一步「結論強於證據」的位置", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "縱軸為相對主目標偏移度（示意）" : "縱軸為偏離主目標程度（示意）：S3 誤把假設寫進狀態後，後續全為連鎖錯誤", 11.5, { fill: MUTE }));

    // Mode toggle strip (2 mode buttons: 無糾偏連鎖漂移 vs 回滾S2錨點重跑)
    var mY = 54, mH = 32, mGap = 8;
    var mW = (W - padX * 2 - mGap) / 2;
    [
      { val: false, lab: mob ? "無糾偏：連鎖漂移" : "無糾偏繼續跑：錯誤前提逐輪固化", col: BROWN },
      { val: true, lab: mob ? "回滾 S2 錨點重跑" : "線上糾偏：定位起點 + 回滾 S2 可信錨點", col: BP }
    ].forEach(function (md, mi) {
      var bx = padX + mi * (mW + mGap);
      var on = rollback === md.val;
      svg.appendChild(k.S("rect", {
        x: bx, y: mY, width: mW, height: mH, rx: 6,
        fill: on ? md.col : BG, stroke: on ? md.col : RULE, "stroke-width": on ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + mW / 2, mY + 20, md.lab, 11.5, {
        "text-anchor": "middle", "font-weight": on ? 700 : 500, fill: on ? "var(--on-accent)" : INK
      }));
      var mHit = k.S("rect", {
        x: bx, y: mY, width: mW, height: mH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "mode-" + mi,
        "aria-pressed": on ? "true" : "false",
        "aria-label": md.lab
      });
      mHit.style.cursor = "pointer";
      mHit.addEventListener("click", function () { rollback = md.val; draw("mode-" + mi); });
      mHit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); rollback = md.val; draw("mode-" + mi); }
        else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); rollback = !rollback; draw("mode-" + (rollback ? 1 : 0)); }
      });
      svg.appendChild(mHit);
    });

    // Plot area: S1..S6 drift trajectory
    var pY = 98, pH = mob ? 248 : 230;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 44 : 58), cR = W - padX - (mob ? 16 : 26);
    var cT = pY + 26, cB = pY + pH - 42;
    var cW = cR - cL, cH = cB - cT;
    var xPad = mob ? 18 : 34;
    function px(i) { return cL + xPad + (i / (STEPS.length - 1)) * (cW - xPad * 2); }
    function py(v) { return cB - (v / 100) * cH; }

    // Gridlines 0%, 50%, 100%
    [0, 50, 100].forEach(function (v) {
      svg.appendChild(k.S("line", { x1: cL, y1: py(v), x2: cR, y2: py(v), stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, py(v) + 4, v + "%", 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "偏離主目標程度（示意）", 11.5, { "font-weight": 600, fill: INK }));

    // Highlight Step 3 origin vertical marker
    var xOrig = px(2);
    svg.appendChild(k.S("line", { x1: xOrig, y1: cT, x2: xOrig, y2: cB, stroke: BROWN, "stroke-width": 1.2, "stroke-dasharray": "4,3", "stroke-opacity": 0.6 }));
    svg.appendChild(T(xOrig, cT + 12, "S3 越證起點", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));

    // Raw drift polyline (solid when !rollback, dashed ghost when rollback)
    var rawPath = STEPS.map(function (it, i) { return (i === 0 ? "M " : "L ") + px(i) + " " + py(it.driftRaw); }).join(" ");
    svg.appendChild(k.S("path", {
      d: rawPath, fill: "none", stroke: BROWN,
      "stroke-width": rollback ? 1.5 : 2.8,
      "stroke-dasharray": rollback ? "5,4" : "",
      "stroke-opacity": rollback ? 0.5 : 1
    }));

    // Rollback trajectory when enabled
    if (rollback) {
      var fixPath = STEPS.map(function (it, i) { return (i === 0 ? "M " : "L ") + px(i) + " " + py(it.driftFix); }).join(" ");
      svg.appendChild(k.S("path", { d: fixPath, fill: "none", stroke: BP, "stroke-width": 2.8 }));
    }

    // Clickable step nodes along the timeline
    var colW = (cW - xPad * 2) / (STEPS.length - 1);
    STEPS.forEach(function (it, idx) {
      var x = px(idx);
      var y = py(rollback ? it.driftFix : it.driftRaw);
      var active = idx === cur;
      var col = rollback ? BP : (idx >= 2 ? BROWN : BP);

      // Step pill below axis
      var pillW = mob ? 42 : 74;
      svg.appendChild(k.S("rect", {
        x: x - pillW / 2, y: cB + 8, width: pillW, height: 24, rx: 5,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.6 : 1
      }));
      svg.appendChild(T(x, cB + 24, mob ? "S" + it.s : it.lab, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));

      // Node dot
      svg.appendChild(k.S("circle", { cx: x, cy: y, r: active ? 7 : 4.5, fill: active ? col : BG, stroke: col, "stroke-width": 2.2 }));
      if (active) {
        svg.appendChild(T(x, y - 12, (rollback ? it.driftFix : it.driftRaw) + "%", 11.5, {
          "text-anchor": "middle", "font-weight": 700, fill: col
        }));
      }

      // Tall hit target spanning node + x-axis pill
      var hitW = Math.min(colW - 2, mob ? 48 : 84);
      var hit = k.S("rect", {
        x: x - hitW / 2, y: cT + 18, width: hitW, height: cB - cT + 16, rx: 5,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "step-" + idx,
        "aria-pressed": active ? "true" : "false",
        "aria-label": it.lab + "（" + it.tag + "），當前偏移 " + (rollback ? it.driftFix : it.driftRaw) + "%"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw("step-" + idx); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw("step-" + idx); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % STEPS.length; draw("step-" + cur); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + STEPS.length - 1) % STEPS.length; draw("step-" + cur); }
      });
      svg.appendChild(hit);
    });

    // Bottom detail panel
    var botY = pY + pH + 14;
    var botH = H - botY - 8;
    var isBad = !rollback && cur >= 2;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 8,
      fill: isBad ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: isBad ? BROWN : BP, "stroke-width": 1.3
    }));

    var titleStr = st.lab + " [" + (rollback ? "已啟用錨點糾偏" : st.tag) + "]";
    svg.appendChild(T(padX + 12, botY + 23, titleStr, 12, { "font-weight": 700, fill: isBad ? BROWN : BP }));
    if (mob) {
      var lines = rollback ? st.fixM : st.rawM;
      svg.appendChild(T(padX + 12, botY + 47, lines[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 69, lines[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 95, "預防：目標與已完成清單落外部狀態，不靠對話記憶。", 11.5, { fill: BP }));
      svg.appendChild(T(padX + 12, botY + 115, "迴歸：構造帶干擾文件與失敗工具的長鏈測試。", 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, botY + 50, "本步 Trace：" + (rollback ? st.fixD : st.rawD), 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 78, "架構預防：把原始目標與已完成項寫入外部狀態每次重讀，限制單步觀察長度並保留回滾錨點。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("當前步偏離度（示意）", st.lab + "：" + curDrift + "%（" + (rollback ? "糾偏收斂" : st.tag) + "）");
    k.addStat("越證起點 / 浪費步數", "S3 越證 → 連鎖浪費 " + wasted + " / 6 步");
    k.addStat("回滾可信錨點", "S2 快照（外部狀態落盤重讀）");
    k.note.textContent = "點選軌跡步 S1–S6 或切換上方糾偏模式：定位 S3 結論強於證據的起點，看為何必須回滾 S2 而非在錯前提上修補。";

    if (focusSel) {
      var el = svg.querySelector('[data-sel="' + focusSel + '"]');
      if (el) el.focus();
    }
  }

  draw(null);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(null); }
  });
};
