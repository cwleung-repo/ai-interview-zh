/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: FlashAttention HBM vs SRAM IO-Awareness (Standard O(T^2) HBM round-trips vs
 *   SRAM tiling + exact Online Softmax rescaling + Backward recomputation O(T) memory +
 *   FlashDecoding split-KV & causal upper-triangle skip), grounded in knowledge/full/t0.json["t0q4"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "std",
      shortM: "標準注意力",
      shortD: "標準實現：物化 T×T 矩陣反覆讀寫 HBM",
      hbmMem: "O(T²)（存滿 T×T 分數與機率矩陣）",
      exact: "數學精確（一次性 Softmax）",
      flops: "標準 FLOPs（但算力卡死在慢速 HBM IO）",
      hbmTrips: 4, // schematic HBM full-matrix passes
      warn: true,
      descD: "瓶頸是 IO 不是 FLOPs！標準實現要把 T×T 分數矩陣反覆寫回慢速 HBM 再讀出做 softmax，讀寫量隨 T² 爆炸。",
      descM1: "標準注意力反覆把 T×T 分數矩陣寫回慢速 HBM，",
      descM2: "瓶頸是視訊記憶體 IO 而非 FLOPs，長序列直接 OOM。"
    },
    {
      id: "fwd",
      shortM: "片上分塊前向",
      shortD: "FlashAttention 前向：SRAM 分塊 + Online Softmax",
      hbmMem: "O(T)（不物化 T×T，只存輸出與行統計）",
      exact: "數學完全等價!（非近似/非稀疏注意力）",
      flops: "FLOPs 沒少，但大幅砍掉慢速 HBM 往返",
      hbmTrips: 1,
      warn: false,
      descD: "把 Q/K/V 分塊搬進比 HBM 快一個量級的片上 SRAM，維護 running max 與 sum 按指數差重縮放，精確等價一次性 softmax。",
      descM1: "分塊進高速 SRAM 用 running max/sum 精確重縮放，",
      descM2: "與標準 softmax 數學完全等價，絕非近似注意力。"
    },
    {
      id: "bwd",
      shortM: "反向重算省視訊記憶體",
      shortD: "反向傳播：用算力重算換 O(T) 啟用視訊記憶體",
      hbmMem: "O(T)（前向只留輸出 O 與行統計 m, l）",
      exact: "誤差僅來自浮點結合序，無精度損失",
      flops: "多一次前向重算，但比讀寫 T×T HBM 更划算",
      hbmTrips: 1,
      warn: false,
      descD: "前向不存 T×T 矩陣，反向時按儲存的統計量在 SRAM 重算分數塊；用廉價算力換珍貴視訊記憶體與頻寬，讓長序列訓練落地。",
      descM1: "前向只存輸出與行統計量，反向在 SRAM 重算分數，",
      descM2: "把啟用視訊記憶體從 O(T²) 降到 O(T) 讓長序列能訓練。"
    },
    {
      id: "limits",
      shortM: "短序列/Decode",
      shortD: "適用邊界：短序列 / Decode(FlashDecoding) / 因果跳塊",
      hbmMem: "因果掩碼跳過上三角塊 → 省近半計算",
      exact: "注意 head_dim 超限靜默回退與 mask 漏洞",
      flops: "Decode 僅 1 行 Q → 改切 KV 並行（FlashDecoding）",
      hbmTrips: 1,
      warn: false,
      descD: "極短序列分塊反增開銷；Decode 每步只有 1 行 Q 須改切 KV 維並行歸約（FlashDecoding）；因果掩碼跳上三角塊省近半算力。",
      descM1: "Decode 只有 1 行 Q 須改切 KV（FlashDecoding），",
      descM2: "因果掩碼跳過上三角省近半計算，防 head_dim 回退。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on SRAM tiling + online softmax
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個機制視角（或 Tab + 方向鍵）：理解 FlashAttention 如何透過 SRAM 分塊與線上 Softmax 打破 HBM IO 牆。";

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

    svg = k.svgBox("FlashAttention：HBM IO 瓶頸、SRAM 分塊線上 Softmax 與反向重算");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "FlashAttention HBM 與 SRAM 分塊 IO 架構互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "FlashAttention：省的是 HBM IO" : "FlashAttention 核心：減少 HBM 往返而非 FLOPs，數學完全精確", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 個視角，看片上 SRAM 分塊與視訊記憶體 O(T)" : "點下方 4 個視角，對比標準 O(T²) HBM 讀寫與片上 SRAM 線上 Softmax、反向重算", 11.5, {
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
      // Left: GPU Memory Hierarchy (HBM <-> SRAM) visual
      var hbmX = 28, hbmW = 282, hbmY = pY + 22;
      // HBM Box
      S("rect", {
        x: hbmX, y: hbmY, width: hbmW, height: 68, rx: 5,
        fill: cur.id === "std" ? "rgba(138,90,43,0.12)" : "rgba(100,116,139,0.08)",
        stroke: cur.id === "std" ? BROWN : RULE, "stroke-width": cur.id === "std" ? 1.5 : 1.1
      });
      T(hbmX + 12, hbmY + 22, "HBM 高頻寬視訊記憶體（容量大·速度慢）", 12, { fill: cur.id === "std" ? BROWN : INK, "font-weight": "700" });
      T(hbmX + 12, hbmY + 46, cur.id === "std" ? "存 Q,K,V + 反覆讀寫完整 T×T 分數/機率矩陣!" : "僅讀寫 Q,K,V,O 與 O(T) 行統計量 (m, l)", 11.5, {
        fill: cur.id === "std" ? BROWN : BP, "font-weight": "600"
      });

      // Arrows between HBM and SRAM
      var midX = hbmX + hbmW / 2;
      S("line", { x1: midX, y1: hbmY + 70, x2: midX, y2: hbmY + 104, stroke: mainCol, "stroke-width": cur.id === "std" ? 3 : 1.6 });
      T(midX + 10, hbmY + 92, cur.id === "std" ? "O(T²) 頻繁往返（IO 牆!）" : "分塊載入·一次寫回 O(T)", 11.5, {
        fill: mainCol, "font-weight": "700"
      });

      // SRAM Box
      var srY = hbmY + 106;
      S("rect", {
        x: hbmX, y: srY, width: hbmW, height: 68, rx: 5,
        fill: cur.id !== "std" ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.06)",
        stroke: cur.id !== "std" ? BP : RULE, "stroke-width": cur.id !== "std" ? 1.5 : 1
      });
      T(hbmX + 12, srY + 22, "片上 SRAM（容量小·快一個量級）", 12, { fill: cur.id !== "std" ? BP : INK, "font-weight": "700" });
      T(hbmX + 12, srY + 46, cur.id === "std" ? "算完一塊即寫回 HBM，未融合運算元" : (cur.id === "limits" ? "跳因果上三角塊 / Decode 切 KV 並行" : "融合 QKᵀ→Online Softmax→PV 算完丟棄"), 11.5, {
        fill: INK, "font-weight": "600"
      });

      // Right: 3-item specification cards
      var rx = 328, rw = W - 28 - rx;
      T(rx, pY + 24, cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      var cards = [
        { k: "啟用視訊記憶體複雜度", v: cur.hbmMem },
        { k: "數學精度與等價性", v: cur.exact },
        { k: "算力與 IO 賬本", v: cur.flops }
      ];
      cards.forEach(function (cd, ci) {
        var cy = pY + 42 + ci * 54;
        S("rect", { x: rx, y: cy, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 0 ? mainCol : RULE });
        T(rx + 10, cy + 17, cd.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, cy + 35, cd.v, 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      S("rect", {
        x: 26, y: pY + 14, width: W - 52, height: 48, rx: 4,
        fill: cur.id === "std" ? "rgba(138,90,43,0.12)" : "rgba(100,116,139,0.08)",
        stroke: cur.id === "std" ? BROWN : RULE
      });
      T(34, pY + 32, "HBM 視訊記憶體：" + (cur.id === "std" ? "反覆讀寫完整 T×T!" : "僅存 Q,K,V,O + 行統計 O(T)"), 11.5, {
        fill: cur.id === "std" ? BROWN : BP, "font-weight": "700"
      });
      T(34, pY + 52, "↕ 片上 SRAM（頻寬快 1 個量級）", 11.5, { fill: MUTE });

      var mCards = [
        { k: "視訊記憶體", v: cur.hbmMem },
        { k: "精度", v: cur.exact },
        { k: "IO賬", v: cur.flops }
      ];
      mCards.forEach(function (cd, ci) {
        var cy = pY + 76 + ci * 56;
        S("rect", { x: 26, y: cy, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 0 ? mainCol : RULE });
        T(34, cy + 18, cd.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, cy + 37, cd.v.slice(0, 24), 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "700" });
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
      T(28, rY + 23, "核心澄清：FlashAttention 是精確注意力（不是稀疏/近似），省的是 HBM IO 而非理論 FLOPs", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "工程排錯：若觀察到輸出明顯偏差，多半是 mask 或縮放係數寫錯；另防 head_dim 超限靜默回退到慢路徑。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "本質：精確注意力，靠分塊省 HBM IO", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "輸出明顯偏差多半是 mask/縮放錯，非 kernel 精度差。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("訓練啟用視訊記憶體", cur.hbmMem);
    k.addStat("數學等價性", cur.exact);
    k.addStat("瓶頸與算力賬", cur.flops);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "FlashAttention 透過片上 SRAM 分塊與線上 Softmax（running max/sum 重縮放）消滅 T×T 矩陣的 HBM 往返，並在反向靠重算將視訊記憶體壓至 O(T)，數學上完全精確。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
