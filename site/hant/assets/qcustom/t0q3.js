/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multi-head Latent Attention (MLA) comparing standard MHA cache width (2*H*d_head) vs
 *   MLA structural compression (d_c=512 + decoupled RoPE d_h^R=64 = 576 from DeepSeek-V2), plus
 *   matrix absorption (W_dk into Q, W_dv into O) preventing per-step decompression slowdown,
 *   grounded in knowledge/full/t0.json["t0q3"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Exact DeepSeek-V2 structural dimensions: H=128, d_head=128 -> MHA=32768; MLA=512+64=576
  var MHA_DIM = 2 * 128 * 128; // 32768
  var MLA_C = 512, MLA_R = 64, MLA_DIM = MLA_C + MLA_R; // 576
  var RATIO = (MHA_DIM / MLA_DIM).toFixed(1); // 56.9x

  var MODES = [
    {
      id: "mha",
      shortM: "傳統MHA全存",
      shortD: "傳統 MHA：每 token 存 2×H×d_head",
      cacheDim: MHA_DIM,
      absorb: "無需吸收（直接算 QKᵀ）",
      rope: "直接作用在完整 K 上",
      speed: "長上下文 KV 視訊記憶體爆炸（限制併發）",
      warn: true,
      descD: "傳統 MHA 每 token 須存全部 H 個頭的 K 與 V（按 128 頭×128 維即 32,768 維），長上下文時 KV 迅速吃光視訊記憶體。",
      descM1: "MHA 每 token 存滿 2×H×d_head（32,768 維），",
      descM2: "長上下文下 KV 視訊記憶體迅速鎖死併發與視窗。"
    },
    {
      id: "latent",
      shortM: "MLA+解耦RoPE",
      shortD: "MLA 結構壓縮：512 latent + 64 解耦 RoPE",
      cacheDim: MLA_DIM,
      absorb: "結構壓縮（非量化/稀疏，品質通常不降）",
      rope: "單獨保留 64 維不壓縮，保相對位置性質",
      speed: "KV 快取縮至 " + (MLA_DIM / MHA_DIM * 100).toFixed(2) + "%（" + RATIO + "× 壓縮）",
      warn: false,
      descD: "把 K/V 聯合壓成低維 latent c（512），另留 64 維解耦 RoPE 防止旋轉位置資訊被低秩矩陣攪亂；須靠訓練而非直接 SVD 轉換。",
      descM1: "存 512 維 latent c + 64 維解耦 RoPE（共 576），",
      descM2: "不依賴稀疏或量化，須訓練獲得而非直接分解 MHA。"
    },
    {
      id: "noabsorb",
      shortM: "漏做矩陣吸收!",
      shortD: "高頻坑：每步把 c 解壓回完整 K/V（反變慢）",
      cacheDim: MLA_DIM,
      absorb: "未吸收！每步多做兩次大矩陣乘解壓",
      rope: "視訊記憶體省了，但 decode 速度反而慢過 GQA",
      speed: "短文字看不出，32k 長文效能翻車!",
      warn: true,
      descD: "MLA 實現最容易漏的一步：如果不把解壓矩陣吸收進投影，decode 每步都要把 c 展開成全量 K/V，長文下可能比 GQA 更慢。",
      descM1: "若忘了矩陣吸收，每步 decode 都要展開 K/V，",
      descM2: "多出兩次大矩陣乘，長上下文反比 GQA 更慢！"
    },
    {
      id: "absorb",
      shortM: "矩陣吸收穩態",
      shortD: "吸收態：W_dk 左乘 Q、W_dv 右乘 O 直接算",
      cacheDim: MLA_DIM,
      absorb: "已吸收！Decode 直接在 latent 空間算注意力",
      rope: "等價數學（但低精度結合序變，須調 scale）",
      speed: "視訊記憶體極省 + 避免展開 + 須 32k 長文迴歸",
      warn: false,
      descD: "W_dk 左乘進 Q、W_dv 右乘進 O，decode 直接在 latent 空間算注意力；切勿粗暴低精度量化 latent。",
      descM1: "W_dk 併入 Q、W_dv 併入 O，直接在 latent 空間算；",
      descM2: "切勿粗暴低精度量化 latent，須用 32k 迴歸驗收。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // start on absorbed MLA state
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種狀態（或 Tab + 方向鍵）：對比 MHA 與 MLA（512+64）結構壓縮比、解耦 RoPE 原因與矩陣吸收。";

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

    svg = k.svgBox("MLA 多頭潛在注意力：Latent 壓縮、解耦 RoPE 與矩陣吸收");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "MLA 結構壓縮比、解耦 RoPE 與矩陣吸收互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var isMLA = cur.id !== "mha";
    btnEls = [];

    T(16, 24, mob ? "MLA：壓縮 Latent + 矩陣吸收" : "MLA（多頭潛在注意力）：低秩 Latent × 解耦 RoPE × 矩陣吸收", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "DeepSeek-V2 引數：512 + 64 = 576（點切換）" : "公開尺寸（DeepSeek-V2）：d_c=512 + d_h^R=64 = 576 對比 MHA 2×128×128 = 32,768", 11.5, {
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
      // Top visual: Cache width proportional bar (MHA 32768 vs MLA 576 = 512 + 64)
      T(28, pY + 24, "每 Token KV 快取寬度對比（按 DeepSeek-V2 維度，壓縮約 " + RATIO + "×）", 12, { fill: INK, "font-weight": "700" });

      var bL = 112, bW = 420;
      // MHA bar
      T(28, pY + 54, "傳統 MHA", 11.5, { fill: cur.id === "mha" ? BROWN : MUTE, "font-weight": cur.id === "mha" ? "700" : "500" });
      S("rect", { x: bL, y: pY + 41, width: bW, height: 18, rx: 3, fill: cur.id === "mha" ? BROWN : "rgba(100,116,139,0.35)" });
      T(bL + bW + 10, pY + 55, "32,768 維 (100%)", 11.5, { fill: cur.id === "mha" ? BROWN : MUTE, "font-weight": "700" });

      // MLA bar (512 latent + 64 decoupled RoPE -> visible scaled bar + exact callout)
      T(28, pY + 86, "MLA 快取", 11.5, { fill: isMLA ? mainCol : MUTE, "font-weight": isMLA ? "700" : "500" });
      S("rect", { x: bL, y: pY + 73, width: bW, height: 18, rx: 3, fill: "rgba(100,116,139,0.10)" });
      S("rect", { x: bL, y: pY + 73, width: 10, height: 18, rx: 2, fill: isMLA ? BP : "rgba(100,116,139,0.5)" });
      S("rect", { x: bL + 11, y: pY + 73, width: 4, height: 18, rx: 1, fill: BROWN });
      T(bL + 24, pY + 87, "576 維 = 512 (latent c) + 64 (解耦 RoPE) ≈ 1.76%", 11.5, { fill: isMLA ? mainCol : MUTE, "font-weight": "700" });

      // 3-card mechanism strip
      var cards = [
        { k: "矩陣吸收 / 計算路徑", v: cur.absorb },
        { k: "解耦 RoPE 原因", v: cur.rope },
        { k: "視訊記憶體與吞吐結果", v: cur.speed }
      ];
      var cw = (W - 56 - 16) / 3;
      cards.forEach(function (cd, ci) {
        var cx = 28 + ci * (cw + 8), cy = pY + 114;
        S("rect", { x: cx, y: cy, width: cw, height: 84, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 0 ? mainCol : RULE });
        T(cx + 10, cy + 20, cd.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(cx + 10, cy + 44, cd.v.slice(0, 14), 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "700" });
        if (cd.v.length > 14) T(cx + 10, cy + 64, cd.v.slice(14, 28), 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "600" });
      });
    } else {
      T(26, pY + 21, "每 Token 快取維度（壓縮 " + RATIO + "×）", 12, { fill: INK, "font-weight": "700" });
      T(26, pY + 46, "MHA: 32,768 維  →  MLA: 512 + 64 = 576 維", 11.5, { fill: isMLA ? BP : BROWN, "font-weight": "700" });
      var mbw = W - 52;
      S("rect", { x: 26, y: pY + 56, width: mbw, height: 14, rx: 3, fill: cur.id === "mha" ? BROWN : "rgba(100,116,139,0.28)" });
      S("rect", { x: 26, y: pY + 76, width: mbw, height: 14, rx: 3, fill: "rgba(100,116,139,0.10)" });
      S("rect", { x: 26, y: pY + 76, width: 14, height: 14, rx: 2, fill: BP });

      var mRows = [
        { k: "矩陣吸收", v: cur.absorb },
        { k: "解耦RoPE", v: cur.rope },
        { k: "效能結果", v: cur.speed }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 106 + ri * 46;
        S("rect", { x: 26, y: ry, width: W - 52, height: 38, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 0 ? mainCol : RULE });
        T(34, ry + 15, r.k, 11.5, { fill: MUTE });
        T(34, ry + 31, r.v.slice(0, 23), 11.5, { fill: ri === 0 ? mainCol : INK, "font-weight": "700" });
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
      T(28, rY + 23, "當前快取維數：" + cur.cacheDim + " 維/token ｜ " + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "生態與並行注意：MLA 與 GQA 更像替代關係；張量並行按頭切分、latent 複製，須防框架匯出退化為 MHA。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "每 token 快取：" + cur.cacheDim + " 維（" + cur.shortM + "）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "三類長文故障須用 32k 迴歸集驗證。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("每 Token 快取維度", cur.cacheDim + " 維（MLA 壓縮比 ≈ " + RATIO + "×）");
    k.addStat("矩陣吸收與計算", cur.absorb);
    k.addStat("解耦 RoPE 與品質", cur.rope);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "MLA 用結構性低秩 latent + 解耦 RoPE 把 KV 壓到極小，但 decode 必須把解壓矩陣吸收進 Q/O 投影才能變快，且長文故障須用 32k 迴歸驗證。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
