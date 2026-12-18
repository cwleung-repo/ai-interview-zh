/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: End-to-End Decoder-Only Transformer Tensor Shape Pipeline ([B,T] -> Gather [B,T,d] ->
 *   GQA Attention -> SwiGLU MLP ~2/3 params -> LM Head [B,T,V]), Training vs Inference (GEMM vs GEMV),
 *   per-op mixed precision (BF16/FP32/FP8 input-scale), and 3 classic silent bugs,
 *   grounded in knowledge/full/t0.json["t0q15"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q15"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var VIEWS = [
    {
      id: "shape",
      shortM: "形狀流水線",
      shortD: "前向形狀流水線（Embedding 是 Gather 非矩陣乘!）",
      nodes: [
        { t: "Token ID", s: "[B, T]", sub: "記憶體 Gather 查表" },
        { t: "GQA 注意力", s: "Q[B,T,H,dh]", sub: "KV[B,T,H_kv,dh]" },
        { t: "SwiGLU MLP", s: "[B, T, d]", sub: "3 矩陣佔 ~2/3 參" },
        { t: "LM Head", s: "[B, T, V]", sub: "可與 Emb 共享" }
      ],
      detail: "Embedding 查表每 token 只取一行（記憶體 gather 無乘加），因此大詞表引數大卻不拖慢前向 GEMM。",
      warn: false,
      descD: "每層先 Norm 再投 Q/K/V（GQA 核內廣播免複製），算完拼回 [B,T,d] 加殘差，末層過 Final Norm 出 logits。",
      descM1: "Embedding 是記憶體 gather 而非矩陣乘，不拖慢 GEMM；",
      descM2: "GQA 算分數前在 kernel 內廣播 KV 避免視訊記憶體複製。"
    },
    {
      id: "params",
      shortM: "引數佔比賬",
      shortD: "引數量分佈：MLP 約佔 2/3 · 大詞表 Emb 不可忽略",
      nodes: [
        { t: "Emb + Head", s: "2·V·d (或 1·V·d)", sub: "Tied 省一份限演化" },
        { t: "每層 Attention", s: "≤ 4d²", sub: "GQA 縮小 KV 投影" },
        { t: "每層 MLP", s: "3·d·d_ff ≈ 8d²", sub: "佔總參約 2/3!" },
        { t: "Norm 引數", s: "極小 O(d)", sub: "每層 2 個 + 末尾 1 個" }
      ],
      detail: "單層看 MLP（≈8d²）通常是 Attention（≤4d²）的 2 倍以上；Tied embedding 省一份 V×d 但限制輸入輸出獨立演化。",
      warn: false,
      descD: "引數大頭在 MLP（約佔總參 2/3）；大詞表下 V×d 同樣可觀，是否共享 embedding 與 lm_head 須權衡視訊記憶體。",
      descM1: "每層 MLP（3 矩陣 ≈8d²）通常佔總引數約三分之二；",
      descM2: "Tied embedding 省一份 V×d，但限制輸入輸出獨立演化。"
    },
    {
      id: "traininf",
      shortM: "訓練vs推理圖",
      shortD: "訓練（存啟用反向）vs 推理（Prefill GEMM / Decode GEMV）",
      nodes: [
        { t: "訓練前向", s: "全序列交叉熵", sub: "須存每層啟用供反向" },
        { t: "推理 Prefill", s: "大 GEMM 計算受限", sub: "一次寫滿歷史 KV" },
        { t: "推理 Decode", s: "GEMV 頻寬受限", sub: "僅讀 KV Cache+權重" },
        { t: "最佳化分化", s: "兩套 Kernel/瓶頸", sub: "切勿用同一指標套用" }
      ],
      detail: "推理無梯度只留 KV cache（不僅省視訊記憶體更省重算！），Prefill 是大 GEMM 算力受限，Decode 是 GEMV 頻寬受限。",
      warn: false,
      descD: "同一個模型在訓練、Prefill 與 Decode 下的視訊記憶體曲線、瓶頸與最優 kernel 完全不同：Prefill 吃算力，Decode 吃視訊記憶體頻寬。",
      descM1: "訓練存啟用供反向，推理留 KV Cache 省重算；",
      descM2: "Prefill 是大 GEMM 算力瓶頸，Decode 是 GEMV 頻寬瓶頸。"
    },
    {
      id: "prec",
      shortM: "混合精度與3大坑",
      shortD: "逐運算元精度（Softmax/Norm 留 FP32）& 3 大隱蔽 Bug",
      nodes: [
        { t: "權重與啟用", s: "BF16（主體）", sub: "殘差流盡量高精度" },
        { t: "Softmax/Norm", s: "必須 FP32!", sub: "BF16 僅 8 位尾數易偏" },
        { t: "FP8 縮放點", s: "放線性層輸入!", sub: "放輸出會被離群值吃掉" },
        { t: "3 大靜默 Bug", s: "形狀對語義錯!", sub: "逐層數值比對排錯" }
      ],
      detail: "三大高頻坑：① RoPE 加在 Emb 而非 q/k；② KV cache 存了未旋轉 K 致訓推不一；③ Tied 共享轉置錯（loss 降但生成亂碼）。",
      warn: true,
      descD: "混合精度須逐運算元選擇：Softmax/Norm/累加留 FP32，FP8 縮放放線性層輸入；形狀對不代表語義對，必逐層比數。",
      descM1: "Softmax/Norm 留 FP32，FP8 縮放放線性層輸入；",
      descM2: "防 RoPE 加錯位、KV 存未旋 K、共享權重轉置錯三大坑。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個工程視角（或 Tab + 方向鍵）：追蹤 Decoder-Only Transformer 的張量形狀、引數佔比、訓推分化與混合精度防坑。";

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

    svg = k.svgBox("Transformer 端到端資料流：形狀、引數佔比、訓推圖與混合精度");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Decoder-Only Transformer 形狀流水線、引數佔比與混合精度互動圖");

    var cur = VIEWS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "Transformer 全鏈路：形狀與精度" : "Transformer 全鏈路資料流：張量形狀 × 引數分佈 × 訓推圖 × 混合精度", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 個視角，看形狀流轉、引數賬與三大隱蔽坑" : "點下方 4 個視角，逐層拆解前向形狀、2/3 MLP 引數佔比、GEMM/GEMV 分化與逐運算元精度", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      VIEWS.forEach(function (v, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (v.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-view": v.id,
          "aria-label": v.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (v.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, v.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % VIEWS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + VIEWS.length - 1) % VIEWS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      VIEWS.forEach(function (v, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (v.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-view": v.id,
          "aria-label": v.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (v.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, v.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % VIEWS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + VIEWS.length - 1) % VIEWS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 24, cur.shortD, 12, { fill: mainCol, "font-weight": "700" });

      var nw = 152, ng = 18;
      cur.nodes.forEach(function (nd, ni) {
        var nx = 28 + ni * (nw + ng), ny = pY + 42;
        var hi = (cur.id === "params" && ni === 2) || (cur.id === "prec" && ni >= 1) || (cur.id === "shape");
        var col = hi ? mainCol : RULE;
        S("rect", {
          x: nx, y: ny, width: nw, height: 86, rx: 5,
          fill: hi ? (cur.warn ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.08)") : "rgba(100,116,139,0.06)",
          stroke: col, "stroke-width": hi ? 1.4 : 1
        });
        T(nx + nw / 2, ny + 22, nd.t, 12, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(nx + nw / 2, ny + 48, nd.s, 11.5, { "text-anchor": "middle", fill: hi ? mainCol : INK, "font-weight": "700" });
        T(nx + nw / 2, ny + 72, nd.sub, 11.5, { "text-anchor": "middle", fill: MUTE });

        if (ni < 3 && cur.id === "shape") {
          S("line", { x1: nx + nw + 2, y1: ny + 43, x2: nx + nw + ng - 4, y2: ny + 43, stroke: BP, "stroke-width": 1.5 });
          S("polygon", { points: (nx + nw + ng - 2) + "," + (ny + 43) + " " + (nx + nw + ng - 8) + "," + (ny + 39) + " " + (nx + nw + ng - 8) + "," + (ny + 47), fill: BP });
        }
      });

      S("rect", { x: 28, y: pY + 146, width: W - 56, height: 54, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 168, "關鍵細節：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38, pY + 189, cur.detail, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, cur.shortM + "（4 個核心節點）", 12, { fill: mainCol, "font-weight": "700" });
      var gw = (W - 52 - 8) / 2;
      cur.nodes.forEach(function (nd, ni) {
        var col = ni % 2, row = Math.floor(ni / 2);
        var gx = 26 + col * (gw + 8), gy = pY + 34 + row * 78;
        S("rect", {
          x: gx, y: gy, width: gw, height: 68, rx: 4,
          fill: cur.warn && ni >= 1 ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.07)",
          stroke: cur.warn && ni >= 1 ? BROWN : BP, "stroke-width": 1.1
        });
        T(gx + gw / 2, gy + 20, nd.t, 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(gx + gw / 2, gy + 41, nd.s, 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
        T(gx + gw / 2, gy + 60, nd.sub.slice(0, 11), 11.5, { "text-anchor": "middle", fill: MUTE });
      });

      T(26, pY + 208, cur.detail.slice(0, 24), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 232, cur.detail.slice(24, 48), 11.5, { fill: INK });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "核心提醒：形狀對得上不代表語義對得上，上線與匯出必須做逐層數值比對", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "精度細節：BF16 尾數僅 8 位，Softmax 的 exp 與長序列求和須在 FP32 累加後再寫回 BF16。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "鐵律：形狀對不代表語義對，必逐層比對", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "混合精度須逐運算元選擇，切勿當作全域性開關。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("當前工程視角", cur.shortM);
    k.addStat("引數與運算元核心", "MLP 約佔 2/3 參 · Embedding 為記憶體 Gather");
    k.addStat("關鍵排錯防線", "BF16 權重 + FP32 Softmax/Norm + 逐層數值比對");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "掌握完整前向需同時看清形狀流轉（Embedding 是 gather）、MLP 佔 2/3 引數、Prefill(GEMM) 與 Decode(GEMV) 分化，以及逐運算元混合精度與三大靜默 Bug。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
