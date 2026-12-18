/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Hand-coded Top-K Cosine Retrieval (L2-normalize -> FP32 MatMul -> Top-K) with live
 *   concrete vector example ([3,4] -> [0.6,0.8]), numerical traps (zero-norm/NaN/FP16 drift),
 *   O(N*d) scale wall -> ANN recall@k tradeoff, and cosine similarity != task relevance,
 *   grounded in knowledge/full/t9.json["t9q10"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q10"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "matmul",
      shortM: "歸一化+點積",
      shortD: "實現：先 L2 歸一化，批次矩陣乘等價餘弦",
      step1: "q = [3, 4] → ‖q‖=5 → q̂ = [0.6, 0.8]",
      step2: "庫向量入庫前統一歸一化：d̂₁=[0.8,0.6], d̂₂=[0,1]",
      step3: "一次 MatMul：q̂·D̂ᵀ = [0.96, 0.80] → topk(k)",
      prodNote: "省掉每對除法與開方，批次直接單次矩陣乘",
      warn: false,
      descD: "餘弦即點積除以雙模長：入庫前統一 L2 歸一化令模長=1，查詢時只需一次 FP32 矩陣乘即可得 [N_q, N_d] 相似度矩陣。",
      descM1: "入庫前統一 L2 歸一化令模長=1，",
      descM2: "查詢時一次矩陣乘即等價餘弦，省掉逐對開方。"
    },
    {
      id: "num",
      shortM: "數值地雷防線",
      shortD: "數值細節：零向量 / NaN / FP16 誤差 / 混歸",
      step1: "零向量 ‖v‖=0 → 加 eps 或入庫過濾（防除零 NaN）",
      step2: "NaN 汙染整行 topk 排序 → 入庫強校驗 + 拒錯維度",
      step3: "大矩陣 FP16 點積誤差累積 → 相似度計算用 FP32",
      prodNote: "絕不能一半歸一化一半未歸一化（分數不可比）",
      warn: true,
      descD: "生產必查四條數值細節：防零向量除零、入庫攔 NaN 與錯維（勿靜默截斷）、點積用 FP32 防累積誤差、全庫統一歸一化。",
      descM1: "入庫須攔零向量、NaN 與維度不匹配（勿靜默截斷）；",
      descM2: "大矩陣點積用 FP32，全庫須統一歸一化口徑。"
    },
    {
      id: "ann",
      shortM: "規模牆→ANN",
      shortD: "規模限制：暴力 O(N·d) 不可上線 → HNSW/IVF",
      step1: "暴力遍歷 O(N·d)：百萬級每次掃全庫延遲不可接受",
      step2: "ANN（HNSW 圖貪心 / IVF 聚類）：用召回換對數級延遲",
      step3: "切勿拍經驗定 ef：調完引數必須實測 recall@k 與延遲",
      prodNote: "ANN 不是 100% 精確最近鄰！須單獨設計增量刪改",
      warn: false,
      descD: "手寫矩陣乘只適合作小庫或基線：百萬級須上 ANN（HNSW/IVF），牢記 ANN 非 100% 精確，須在真實資料上實測 recall@k。",
      descM1: "暴力 O(N·d) 掃百萬庫延遲不可接受，須上 ANN；",
      descM2: "ANN 用召回換延遲非 100% 精確，調參必實測 recall@k。"
    },
    {
      id: "hybrid",
      shortM: "相似≠相關",
      shortD: "語義侷限：餘弦只是一路，生產須 Hybrid+重排",
      step1: "同義改寫餘弦高卻答不了問題（相似 ≠ 任務相關）",
      step2: "型號、錯誤碼、合同號在向量空間幾乎無區分度",
      step3: "生產標配：BM25 + 向量 Hybrid → Cross-Encoder 重排",
      prodNote: "多租戶/多過濾欄位寧建獨立索引，跨語須核對齊",
      warn: true,
      descD: "把餘弦當最終排序極易答非所問：精確編號靠倒排 BM25，相關性靠重排模型與點選/人工標籤，多過濾場景須分租戶索引。",
      descM1: "嵌入相似不等於任務相關，且向量分不清型號/錯誤碼；",
      descM2: "生產必配 Hybrid + 重排，多過濾寧按租戶分索引。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個層次（或 Tab + 方向鍵）：從手寫 L2 歸一化矩陣乘到數值細節、ANN 規模牆與 Hybrid+重排生產架構。";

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

    svg = k.svgBox("Top-K 餘弦檢索手寫實現、數值細節與生產落差");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Top-K 餘弦相似度檢索實現與工程生產邊界互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "Top-K 餘弦檢索：實現到生產落差" : "Top-K 餘弦相似度檢索：歸一化矩陣乘 × 數值防線 × 為何不能直接上線", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 層次，看歸一化公式、數值坑與生產鏈路" : "點下方 4 個層次，從手寫 L2 歸一化點積推演到數值邊界、O(N·d) 規模牆與 Hybrid+重排", 11.5, {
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

    var lines = [
      { k: "① 關鍵環節 A", v: cur.step1 },
      { k: "② 關鍵環節 B", v: cur.step2 },
      { k: "③ 關鍵環節 C", v: cur.step3 }
    ];

    if (!mob) {
      T(28, pY + 23, cur.shortD, 12.5, { fill: mainCol, "font-weight": "700" });
      lines.forEach(function (ln, li) {
        var ly = pY + 40 + li * 48;
        S("rect", {
          x: 28, y: ly, width: W - 56, height: 38, rx: 4,
          fill: li === 2 ? (cur.warn ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.08)") : "rgba(100,116,139,0.06)",
          stroke: li === 2 ? mainCol : RULE, "stroke-width": li === 2 ? 1.3 : 1
        });
        T(38, ly + 23, ln.k + "：", 11.5, { fill: MUTE, "font-weight": "600" });
        T(138, ly + 23, ln.v, 12, { fill: li === 2 ? mainCol : INK, "font-weight": li === 2 ? "700" : "600" });
      });
      T(28, pY + 200, "工程要點：" + cur.prodNote, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, cur.shortM + " · 關鍵鏈路", 12, { fill: mainCol, "font-weight": "700" });
      lines.forEach(function (ln, li) {
        var ly = pY + 34 + li * 58;
        S("rect", {
          x: 26, y: ly, width: W - 52, height: 48, rx: 4,
          fill: li === 2 ? (cur.warn ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.08)") : "rgba(100,116,139,0.06)",
          stroke: li === 2 ? mainCol : RULE
        });
        T(34, ly + 18, ln.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, ly + 38, ln.v.slice(0, 24), 11.5, { fill: li === 2 ? mainCol : INK, "font-weight": "600" });
      });
      T(26, pY + 232, "要點：" + cur.prodNote.slice(0, 23), 11.5, { fill: mainCol, "font-weight": "700" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "上線紅線：" + cur.prodNote, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "多語言與過濾：跨語混檢須核對嵌入對齊；過濾欄位多時寧可按租戶建獨立索引，別指望後置過濾。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦點：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "過濾欄位多時寧按租戶分索引，別靠後置過濾。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("等價公式（歸一化後）", "cos(q,d) = q̂ · d̂ᵀ（FP32 批次 MatMul）");
    k.addStat("複雜度與規模落差", "暴力 O(N·d) → 百萬級須上 ANN + 實測 recall@k");
    k.addStat("生產必補環節", cur.prodNote);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "手寫 Top-K 靠統一 L2 歸一化 + FP32 矩陣乘實現，但上線須防零向量/NaN 汙染、百萬級換 ANN 並實測 recall@k，且以 Hybrid + 重排彌補“餘弦相似≠業務相關”。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
