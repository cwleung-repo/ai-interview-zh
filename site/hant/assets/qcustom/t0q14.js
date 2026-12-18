/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: SwiGLU Gated FFN architecture & exact parameter-budget equation comparing
 *   Standard 2-matrix GELU MLP (2*d*4d = 8d^2), Naive 4d SwiGLU (3*d*4d = 12d^2, 1.5x bloat!),
 *   Balanced 8/3*d SwiGLU (3*d*(8/3)d = 8d^2), and Fused Kernel + dual-branch quant scale,
 *   grounded in knowledge/full/t0.json["t0q14"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q14"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "gelu",
      shortM: "傳統GELU(4d)",
      shortD: "傳統兩層 MLP（2 矩陣，d_ff = 4d → 8d²）",
      mats: 2, dffMult: 4.0, paramsD2: 8.0,
      gate: "無門控（固定逐元素啟用）",
      kernel: "2 次矩陣乘，標準實現即可跑滿",
      warn: false,
      descD: "傳統兩層 MLP 只有 1 個升維 + 1 個降維矩陣（共 2×d×4d = 8d²），缺乏按輸入內容動態開關通道的乘法門控能力。",
      descM1: "傳統 MLP 含 2 個矩陣（2×d×4d = 8d²），",
      descM2: "逐元素啟用無法像門控那樣按輸入開關通道。"
    },
    {
      id: "swi4d",
      shortM: "錯沿用4d(1.5×!)",
      shortD: "誤區：加 SwiGLU 門控卻沿用 d_ff = 4d（引數暴漲 1.5×）",
      mats: 3, dffMult: 4.0, paramsD2: 12.0,
      gate: "Swish(xW_g) ⊙ (xW_u) 雙升維支路",
      kernel: "3×d×4d = 12d²（引數與視訊記憶體暴漲 50%!）",
      warn: true,
      descD: "SwiGLU 多了一個升維矩陣，絕非“免費替換”！若沿用 d_ff=4d 會令引數與視訊記憶體同時暴漲 1.5 倍且更易訓練不穩。",
      descM1: "SwiGLU 多一個投影矩陣，沿用 4d 會變 12d²（1.5×）！",
      descM2: "引數與視訊記憶體暴漲 50%，絕不是免費替換。"
    },
    {
      id: "swi83",
      shortM: "SwiGLU(8/3·d)",
      shortD: "標準 SwiGLU：降維至 8/3·d ≈ 2.67d 保持 8d² 持平",
      mats: 3, dffMult: 2.67, paramsD2: 8.0,
      gate: "Swish 負半軸非零梯度 + 雙支路梯度回傳",
      kernel: "3×d×(8/3)d = 8d²（實際取硬體 Tile 友好倍數）",
      warn: false,
      descD: "解 3·d·d_ff = 2·d·4d 得 d_ff ≈ 8/3·d，保持總引數持平並按硬體 tile 取整；Swish 負半軸有梯度，收斂優於 Sigmoid/ReLU。",
      descM1: "令 3×d×d_ff ≈ 2×d×4d 解得 d_ff ≈ 8/3·d 保總參持平，",
      descM2: "Swish 負半軸有非零梯度，雙支路回傳訓練更順。"
    },
    {
      id: "fused",
      shortM: "融合Kernel+量化",
      shortD: "工程落地：Fused SwiGLU 融合 + 兩支路獨立 Scale",
      mats: 3, dffMult: 2.67, paramsD2: 8.0,
      gate: "乘法會放大離群值 → 須 per-tensor/channel 縮放",
      kernel: "未融合多寫 HBM 反慢於 GELU；融合後 decode 持平",
      warn: true,
      descD: "三個矩陣乘不融合會多次寫 HBM 反比 GELU 慢；低精度量化時門控與線性支路切勿共用同一 scale，防乘後動態範圍翻倍溢位。",
      descM1: "三矩陣不融合會多訪存 HBM，須用 fused SwiGLU；",
      descM2: "量化時門控與線性支路勿共用 scale，防乘後溢位。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on balanced 8/3 d SwiGLU
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種配置（或 Tab + 方向鍵）：直觀推導 8/3·d 引數恆等式、對比沿用 4d 的 1.5× 膨脹與 Fused Kernel/量化細節。";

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

    svg = k.svgBox("SwiGLU 門控 FFN：雙支路乘法門控、8/3·d 引數賬與融合 Kernel");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "SwiGLU 雙升維門控與 8/3 d 引數量恆等對比互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var ratio = (cur.paramsD2 / 8.0).toFixed(2);
    btnEls = [];

    T(16, 24, mob ? "SwiGLU：門控與 8/3·d 引數賬" : "SwiGLU 門控 FFN：為何用 8/3·d 保引數持平 × Fused Kernel 與量化防溢", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種配置，看矩陣數、引數比與量化防坑" : "點下方 4 種配置，對照 2 矩陣 MLP (8d²) 與 3 矩陣 SwiGLU (3·d·d_ff) 的精確引數賬本", 11.5, {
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

    if (!mob) {
      // Top diagram: Branch structure (2 matrices vs 3 gated matrices)
      var cy = pY + 56;
      // Input x
      S("rect", { x: 28, y: cy - 18, width: 58, height: 36, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
      T(57, cy + 4, "x (d)", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });

      if (cur.mats === 2) {
        S("line", { x1: 86, y1: cy, x2: 144, y2: cy, stroke: BP, "stroke-width": 1.5 });
        S("rect", { x: 146, y: cy - 20, width: 170, height: 40, rx: 4, fill: "rgba(29,78,216,0.10)", stroke: BP });
        T(231, cy + 4, "W_up (d×4d) → GELU", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
        S("line", { x1: 316, y1: cy, x2: 388, y2: cy, stroke: BP, "stroke-width": 1.5 });
        S("rect", { x: 390, y: cy - 20, width: 148, height: 40, rx: 4, fill: "rgba(29,78,216,0.10)", stroke: BP });
        T(464, cy + 4, "W_down (4d×d)", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
      } else {
        var dimLbl = cur.dffMult > 3 ? "4d (過胖!)" : "8/3·d";
        // Upper gate branch
        S("line", { x1: 86, y1: cy, x2: 126, y2: cy - 22, stroke: mainCol, "stroke-width": 1.5 });
        S("rect", { x: 128, y: cy - 40, width: 184, height: 34, rx: 4, fill: cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)", stroke: mainCol });
        T(220, cy - 19, "W_gate (d×" + dimLbl + ")→Swish", 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
        // Lower linear branch
        S("line", { x1: 86, y1: cy, x2: 126, y2: cy + 22, stroke: BP, "stroke-width": 1.5 });
        S("rect", { x: 128, y: cy + 6, width: 184, height: 34, rx: 4, fill: "rgba(29,78,216,0.08)", stroke: BP });
        T(220, cy + 27, "W_up (d×" + dimLbl + ") 線性", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
        // Element-wise multiply ⊙
        S("line", { x1: 312, y1: cy - 22, x2: 348, y2: cy, stroke: mainCol, "stroke-width": 1.5 });
        S("line", { x1: 312, y1: cy + 22, x2: 348, y2: cy, stroke: BP, "stroke-width": 1.5 });
        S("circle", { cx: 362, cy: cy, r: 14, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.6 });
        T(362, cy + 5, "⊙", 14, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
        // W_down
        S("line", { x1: 376, y1: cy, x2: 406, y2: cy, stroke: mainCol, "stroke-width": 1.5 });
        S("rect", { x: 408, y: cy - 20, width: 146, height: 40, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: mainCol });
        T(481, cy + 4, "W_down (" + dimLbl + "×d)", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
      }

      // Parameter budget meter on right side of top area
      S("rect", { x: 572, y: pY + 18, width: 120, height: 78, rx: 5, fill: cur.paramsD2 > 8 ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.10)", stroke: mainCol, "stroke-width": 1.4 });
      T(632, pY + 40, "總引數量", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(632, pY + 66, cur.paramsD2.toFixed(0) + " d² (" + ratio + "×)", 13.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
      T(632, pY + 86, cur.mats + " 個投影矩陣", 11.5, { "text-anchor": "middle", fill: INK });

      // Bottom details inside panel
      S("rect", { x: 28, y: pY + 116, width: W - 56, height: 82, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(38, pY + 139, "門控與梯度：" + cur.gate, 12, { fill: mainCol, "font-weight": "700" });
      T(38, pY + 163, "運算元與融合：" + cur.kernel, 11.5, { fill: INK, "font-weight": "600" });
      T(38, pY + 186, "為什麼用 Swish 而非 Sigmoid：Sigmoid 負半軸飽和梯度近 0 深層易堵，Swish 更平滑且負半軸有梯度。", 11.5, { fill: MUTE });
    } else {
      T(26, pY + 21, cur.mats + " 矩陣 · d_ff=" + (cur.dffMult > 3 ? "4d" : "8/3·d") + " → " + cur.paramsD2.toFixed(0) + "d² (" + ratio + "×)", 11.5, {
        fill: mainCol, "font-weight": "700"
      });
      var mbw = W - 52;
      S("rect", { x: 26, y: pY + 32, width: mbw, height: 18, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: 26, y: pY + 32, width: mbw * (cur.paramsD2 / 12), height: 18, rx: 3, fill: mainCol, opacity: "0.85" });
      T(26 + mbw * (8 / 12), pY + 64, "↑ 8d² 基線", 11.5, { "text-anchor": "middle", fill: MUTE });

      var mRows = [
        { k: "門控", v: cur.gate },
        { k: "Kernel", v: cur.kernel },
        { k: "取整", v: "按硬體 tile 倍數略偏 8/3·d 提速" }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 78 + ri * 54;
        S("rect", { x: 26, y: ry, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 0 ? mainCol : RULE });
        T(34, ry + 18, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, ry + 37, r.v.slice(0, 24), 11.5, { fill: ri === 0 ? mainCol : INK, "font-weight": "600" });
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
      T(28, rY + 23, "公式推導：3 × d × d_ff ≈ 2 × d × 4d  ⇒  d_ff ≈ 8/3·d（當前：" + cur.paramsD2.toFixed(0) + "d²）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：只把 ReLU 換 Swish 不加門控收益很小；decode 頻寬受限時權重位元組數才是主因，與同參 GELU 接近。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "推導：3·d·d_ff = 2·d·4d ⇒ d_ff ≈ 8/3·d", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "只換 Swish 不加門控收益很小。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("投影矩陣數與 FFN 維", cur.mats + " 個矩陣 · d_ff = " + (cur.dffMult > 3 ? "4d" : "8/3·d"));
    k.addStat("FFN 引數量（相對傳統 8d²）", cur.paramsD2.toFixed(0) + "d²（" + ratio + "×）");
    k.addStat("融合與量化要點", cur.kernel);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "SwiGLU 用兩條升維支路逐元素相乘實現輸入相關門控；因多一個矩陣須將 FFN 維從 4d 降至 8/3·d（按硬體 tile 取整），並依賴 fused kernel 與獨立量化 scale 落地。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
