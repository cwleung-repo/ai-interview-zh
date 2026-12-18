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
      shortM: "归一化+点积",
      shortD: "实现：先 L2 归一化，批量矩阵乘等价余弦",
      step1: "q = [3, 4] → ‖q‖=5 → q̂ = [0.6, 0.8]",
      step2: "库向量入库前统一归一化：d̂₁=[0.8,0.6], d̂₂=[0,1]",
      step3: "一次 MatMul：q̂·D̂ᵀ = [0.96, 0.80] → topk(k)",
      prodNote: "省掉每对除法与开方，批量直接单次矩阵乘",
      warn: false,
      descD: "余弦即点积除以双模长：入库前统一 L2 归一化令模长=1，查询时只需一次 FP32 矩阵乘即可得 [N_q, N_d] 相似度矩阵。",
      descM1: "入库前统一 L2 归一化令模长=1，",
      descM2: "查询时一次矩阵乘即等价余弦，省掉逐对开方。"
    },
    {
      id: "num",
      shortM: "数值地雷防线",
      shortD: "数值细节：零向量 / NaN / FP16 误差 / 混归",
      step1: "零向量 ‖v‖=0 → 加 eps 或入库过滤（防除零 NaN）",
      step2: "NaN 污染整行 topk 排序 → 入库强校验 + 拒错维度",
      step3: "大矩阵 FP16 点积误差累积 → 相似度计算用 FP32",
      prodNote: "绝不能一半归一化一半未归一化（分数不可比）",
      warn: true,
      descD: "生产必查四条数值细节：防零向量除零、入库拦 NaN 与错维（勿静默截断）、点积用 FP32 防累积误差、全库统一归一化。",
      descM1: "入库须拦零向量、NaN 与维度不匹配（勿静默截断）；",
      descM2: "大矩阵点积用 FP32，全库须统一归一化口径。"
    },
    {
      id: "ann",
      shortM: "规模墙→ANN",
      shortD: "规模限制：暴力 O(N·d) 不可上线 → HNSW/IVF",
      step1: "暴力遍历 O(N·d)：百万级每次扫全库延迟不可接受",
      step2: "ANN（HNSW 图贪心 / IVF 聚类）：用召回换对数级延迟",
      step3: "切勿拍经验定 ef：调完参数必须实测 recall@k 与延迟",
      prodNote: "ANN 不是 100% 精确最近邻！须单独设计增量删改",
      warn: false,
      descD: "手写矩阵乘只适合作小库或基线：百万级须上 ANN（HNSW/IVF），牢记 ANN 非 100% 精确，须在真实数据上实测 recall@k。",
      descM1: "暴力 O(N·d) 扫百万库延迟不可接受，须上 ANN；",
      descM2: "ANN 用召回换延迟非 100% 精确，调参必实测 recall@k。"
    },
    {
      id: "hybrid",
      shortM: "相似≠相关",
      shortD: "语义局限：余弦只是一路，生产须 Hybrid+重排",
      step1: "同义改写余弦高却答不了问题（相似 ≠ 任务相关）",
      step2: "型号、错误码、合同号在向量空间几乎无区分度",
      step3: "生产标配：BM25 + 向量 Hybrid → Cross-Encoder 重排",
      prodNote: "多租户/多过滤字段宁建独立索引，跨语须核对齐",
      warn: true,
      descD: "把余弦当最终排序极易答非所问：精确编号靠倒排 BM25，相关性靠重排模型与点击/人工标签，多过滤场景须分租户索引。",
      descM1: "嵌入相似不等于任务相关，且向量分不清型号/错误码；",
      descM2: "生产必配 Hybrid + 重排，多过滤宁按租户分索引。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个层次（或 Tab + 方向键）：从手写 L2 归一化矩阵乘到数值细节、ANN 规模墙与 Hybrid+重排生产架构。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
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

    svg = k.svgBox("Top-K 余弦检索手写实现、数值细节与生产落差");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Top-K 余弦相似度检索实现与工程生产边界交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "Top-K 余弦检索：实现到生产落差" : "Top-K 余弦相似度检索：归一化矩阵乘 × 数值防线 × 为何不能直接上线", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 层次，看归一化公式、数值坑与生产链路" : "点下方 4 个层次，从手写 L2 归一化点积推演到数值边界、O(N·d) 规模墙与 Hybrid+重排", 11.5, {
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
      { k: "① 关键环节 A", v: cur.step1 },
      { k: "② 关键环节 B", v: cur.step2 },
      { k: "③ 关键环节 C", v: cur.step3 }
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
      T(28, pY + 200, "工程要点：" + cur.prodNote, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, cur.shortM + " · 关键链路", 12, { fill: mainCol, "font-weight": "700" });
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
      T(26, pY + 232, "要点：" + cur.prodNote.slice(0, 23), 11.5, { fill: mainCol, "font-weight": "700" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "上线红线：" + cur.prodNote, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "多语言与过滤：跨语混检须核对嵌入对齐；过滤字段多时宁可按租户建独立索引，别指望后置过滤。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦点：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "过滤字段多时宁按租户分索引，别靠后置过滤。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("等价公式（归一化后）", "cos(q,d) = q̂ · d̂ᵀ（FP32 批量 MatMul）");
    k.addStat("复杂度与规模落差", "暴力 O(N·d) → 百万级须上 ANN + 实测 recall@k");
    k.addStat("生产必补环节", cur.prodNote);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "手写 Top-K 靠统一 L2 归一化 + FP32 矩阵乘实现，但上线须防零向量/NaN 污染、百万级换 ANN 并实测 recall@k，且以 Hybrid + 重排弥补“余弦相似≠业务相关”。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
