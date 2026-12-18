/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Chinchilla Scaling Law (C ≈ 6*N*D) comparing Gopher (280B x 0.3T undertrained) vs
 *   Chinchilla compute-optimal (70B x 1.4T, 20 tok/param) vs modern inference-optimal overtraining
 *   (e.g. 8B x 1.5T schematic) and MoE/data-exhaustion boundaries, grounded in knowledge/full/t0.json["t0q8"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var REGIMES = [
    {
      id: "gopher",
      shortM: "Gopher欠訓練",
      shortD: "Gopher（280B × 0.3T）：引數過大、資料不足",
      N_B: 280, D_T: 0.3, // exact source numbers: 280B, ~300B tokens
      goal: "傳統堆引數直覺（同算力下敗給 70B Chinchilla）",
      inferCost: "極高（推理每 token 必讀 280B 引數）",
      warn: true,
      descD: "280B 引數只配約 0.3T token（僅 1.1 tok/param），說明早期大模型普遍訓練不足，同算力下被 70B Chinchilla 擊敗。",
      descM1: "280B 引數僅喂 0.3T token（約 1.1 tok/param），",
      descM2: "引數堆上去了資料沒跟上，同算力敗給 70B。"
    },
    {
      id: "chin",
      shortM: "Chinchilla最優",
      shortD: "Chinchilla（70B × 1.4T）：訓練算力最優",
      N_B: 70, D_T: 1.4, // exact source numbers: 70B x 1.4T = 20 tok/param
      goal: "固定訓練算力 C=6ND 下的最低 loss 配方",
      inferCost: "中等（訓練省，但上線推理仍偏大）",
      warn: false,
      descD: "Chinchilla 在同等算力下用 70B 配 1.4T（約 20 tok/param）擊敗 280B Gopher，證明引數與資料應同步增長而非單堆引數。",
      descM1: "70B 配 1.4T（20 tok/param）在同算力擊敗 280B，",
      descM2: "核心貢獻是補上資料，而非提出全新模型架構。"
    },
    {
      id: "over",
      shortM: "推理最優過訓",
      shortD: "現代小模型過度訓練（例 8B × 1.5T 示意）",
      N_B: 8, D_T: 1.5, // schematic modern overtrained 8B model -> ~187.5 tok/param
      goal: "推理最優取代訓練最優（壓低全生命週期 TCO）",
      inferCost: "極低（上線後每 token 持續省錢）",
      warn: false,
      descD: "訓練是一次性成本、推理是持續成本：把模型做小並喂萬億級 token，推理總成本遠更划算，因此 20 倍絕非硬規則。",
      descM1: "訓練一次性、推理持續付費，推理最優取代訓練最優；",
      descM2: "小模型過度訓練至上百倍資料比，上線總成本更低。"
    },
    {
      id: "bounds",
      shortM: "飽和與MoE邊界",
      shortD: "縮放律邊界：資料重複飽和 & MoE 雙引數",
      N_B: 16, D_T: 2.0, // schematic active=16B (total higher)
      goal: "啟用參算 FLOPs、總參算視訊記憶體；防資料重複飽和",
      inferCost: "須固定分詞器與評測口徑，記資料重複輪次",
      warn: true,
      descD: "過度訓練有上限（資料重複多輪後收益衰減、小模型容量先飽和）；MoE 不能拿總參或啟用參硬套 20 倍，須看實測曲線。",
      descM1: "資料重複多輪與小模型容量會令 loss 先飽和；",
      descM2: "MoE 啟用參算 FLOPs、總參算視訊記憶體，不可硬套 20 倍。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Chinchilla 70B x 1.4T
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種 N–D 配比（或 Tab + 方向鍵）：按 C ≈ 6ND 計算算力與資料引數比 D/N，看訓練最優如何演進到推理最優。";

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

    svg = k.svgBox("Chinchilla 縮放律（C ≈ 6ND）：訓練最優 vs 推理最優過度訓練");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Chinchilla 縮放律 6ND 引數量與資料量配比及推理最優對比互動圖");

    var cur = REGIMES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    // Live calculation: D/N ratio (tokens per param) and 6ND FLOPs (in 10^23)
    var dnRatio = Math.round(((cur.D_T * 1000) / cur.N_B) * 10) / 10;
    var flopsE23 = Math.round((6 * cur.N_B * 1e9 * cur.D_T * 1e12 / 1e23) * 100) / 100;
    btnEls = [];

    T(16, 24, mob ? "Chinchilla 縮放律：6ND 與推理最優" : "Chinchilla 縮放律（C ≈ 6ND）：等算力最優配比 vs 現代推理最優過訓", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種配比（含 Gopher 280B / Chinchilla 70B）" : "點下方 4 種配比，即時算 6ND（前向 2 + 反向 4）與資料引數比 D/N，看為何 20 倍非硬規則", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      REGIMES.forEach(function (r, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (r.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-reg": r.id,
          "aria-label": r.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (r.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, r.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % REGIMES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + REGIMES.length - 1) % REGIMES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      REGIMES.forEach(function (r, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (r.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-reg": r.id,
          "aria-label": r.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (r.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, r.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % REGIMES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + REGIMES.length - 1) % REGIMES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    // Dual bar comparison (Parameter scale N vs Data scale D)
    var maxN = 300, maxD = 2.2;
    if (!mob) {
      T(28, pY + 24, "引數量 N vs 訓練資料 D（公式 C ≈ 6·N·D = " + flopsE23 + " × 10²³ FLOPs）", 12, { fill: INK, "font-weight": "700" });

      var bL = 136, bW = 410;
      // Parameter bar
      T(28, pY + 58, "引數量 N", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: pY + 44, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 44, width: Math.max(10, bW * (cur.N_B / maxN)), height: 20, rx: 3, fill: cur.id === "gopher" ? BROWN : BP, opacity: "0.8" });
      T(bL + bW + 10, pY + 59, cur.N_B + "B" + (cur.id === "bounds" ? " (啟用)" : ""), 11.5, { fill: INK, "font-weight": "700" });

      // Token bar
      T(28, pY + 98, "訓練 Token D", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: pY + 84, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 84, width: Math.max(10, bW * (cur.D_T / maxD)), height: 20, rx: 3, fill: mainCol, opacity: "0.85" });
      T(bL + bW + 10, pY + 99, cur.D_T + "T (D/N=" + dnRatio + ")", 11.5, { fill: mainCol, "font-weight": "700" });

      // 2 bottom insight boxes inside panel
      var cw = (W - 56 - 12) / 2;
      S("rect", { x: 28, y: pY + 126, width: cw, height: 74, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(38, pY + 148, "最佳化目標與配位元徵", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38, pY + 174, cur.goal, 11.5, { fill: mainCol, "font-weight": "700" });

      S("rect", { x: 28 + cw + 12, y: pY + 126, width: cw, height: 74, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(38 + cw + 12, pY + 148, "上線推理成本 / 評測規範", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38 + cw + 12, pY + 174, cur.inferCost, 11.5, { fill: INK, "font-weight": "700" });
    } else {
      T(26, pY + 21, "C ≈ 6ND = " + flopsE23 + "×10²³ ｜ D/N = " + dnRatio, 11.5, { fill: mainCol, "font-weight": "700" });
      var mbL = 94, mbW = W - 170;
      T(26, pY + 52, "引數 N", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: pY + 40, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 40, width: Math.max(8, mbW * (cur.N_B / maxN)), height: 16, rx: 3, fill: cur.id === "gopher" ? BROWN : BP });
      T(mbL + mbW + 8, pY + 53, cur.N_B + "B", 11.5, { fill: INK, "font-weight": "700" });

      T(26, pY + 86, "資料 D", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: pY + 74, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 74, width: Math.max(8, mbW * (cur.D_T / maxD)), height: 16, rx: 3, fill: mainCol });
      T(mbL + mbW + 8, pY + 87, cur.D_T + "T", 11.5, { fill: mainCol, "font-weight": "700" });

      S("rect", { x: 26, y: pY + 112, width: W - 52, height: 56, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(34, pY + 132, "配比目標：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 154, cur.goal.slice(0, 23), 11.5, { fill: mainCol, "font-weight": "700" });

      S("rect", { x: 26, y: pY + 180, width: W - 52, height: 60, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(34, pY + 200, "推理與實驗口徑：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 224, cur.inferCost.slice(0, 23), 11.5, { fill: INK, "font-weight": "600" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前配比：" + cur.N_B + "B × " + cur.D_T + "T → 資料引數比 D/N = " + dnRatio + " tok/param", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "實驗可比性：切勿拿不同分詞器或不同評測口徑的曲線直接對比；必須固定配方並顯式記錄資料重複輪次。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "D/N = " + dnRatio + " tok/param（6ND=" + flopsE23 + "e23）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "跨實驗對比須固定分詞器、評測集並記重複輪次。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("資料引數比（D / N）", dnRatio + " token / param（Chinchilla ≈ 20）");
    k.addStat("訓練算力估算（6ND）", flopsE23 + " × 10²³ FLOPs（前向2+反向4）");
    k.addStat("推理成本與邊界", cur.inferCost);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "Chinchilla（C≈6ND）指出固定訓練算力下引數與資料應同步增長（約 20 tok/param），但現代生產因推理持續付費常“過度訓練”小模型以實現推理最優。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
