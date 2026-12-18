/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Vector Index Selection (Flat vs HNSW vs IVF-PQ vs Filtered HNSW degradation) with
 *   real formula-computed memory for N=10^6 x d=768 FP32 vectors, plus recall/latency/deletion tradeoffs,
 *   grounded in knowledge/full/t2.json["t2q8"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Exact memory calculation constants: N = 1,000,000 vectors, d = 768 dims, FP32 = 4 bytes
  var N = 1000000, D = 768, B = 4;
  var RAW_GB = (N * D * B) / 1e9; // 3.072 GB
  // HNSW graph overhead for M=16 (~2*M*4B at layer 0 + upper links ≈ 0.16 GB, ~5.2% of raw)
  var HNSW_OVERHEAD_GB = (N * (2 * 16 * 4 + 8 * 4)) / 1e9; // 0.160 GB
  // IVF-PQ with 64 subquantizers x 1 byte/code = 64 bytes/vector -> 0.064 GB (48x compression!)
  var PQ_GB = (N * 64) / 1e9; // 0.064 GB

  var MODES = [
    {
      id: "flat",
      shortM: "Flat精确基线",
      shortD: "Flat 全量遍历（精确基线）",
      memGB: RAW_GB,
      memNote: "仅存原始向量（无图结构）",
      recall: "100%（绝对精确）",
      speed: "O(N) 线性扫描（小库快/大库慢）",
      knobs: "无近似参数，必作召回基准",
      warn: false,
      descD: "先建 Flat 基线测真实 recall 与延迟再换近似索引！千万别盲目默认上 HNSW，中小规模或高过滤小候选集直接暴力算更稳。",
      descM1: "先建 Flat 基线测真实 recall 与延迟，",
      descM2: "小候选集直接暴力算比近似索引更稳更快。"
    },
    {
      id: "hnsw",
      shortM: "HNSW多层图",
      shortD: "HNSW 多层可导航图（M=16）",
      memGB: RAW_GB + HNSW_OVERHEAD_GB,
      memNote: "原始向量 3.07GB + 图连边 ≈0.16GB",
      recall: "高（调 efSearch 换延迟）",
      speed: "O(log N) 数量级提速",
      knobs: "M(底层2M) / efConst / efSearch",
      warn: false,
      descD: "用极少召回换数量级速度；图开销通常仅占向量内存几％到两成。注意多数实现删向量只做标记删除，长期须重建压实防退化。",
      descM1: "HNSW 提速显著但比 Flat 多图结构内存；",
      descM2: "标记删除会累积退化，长期须定期重建压实。"
    },
    {
      id: "ivfpq",
      shortM: "IVF-PQ量化",
      shortD: "IVF-PQ 聚类 + 乘积量化（64B/条）",
      memGB: PQ_GB,
      memNote: "64子段×1B 压缩（约 48× 省内存）",
      recall: "误差累积（需重排/原向量重打分）",
      speed: "极省内存，靠 nprobe 调精度",
      knobs: "nlist(簇) / nprobe(查簇) / PQ段数",
      warn: false,
      descD: "聚类加乘积量化把内存压低一个量级，但近似误差累积，通常须配重排或原始向量重打分补精度。",
      descM1: "IVF-PQ 把内存压低一个量级适合十亿级，",
      descM2: "但量化误差须靠重排或原始向量重打分补回。"
    },
    {
      id: "filter",
      shortM: "高过滤图退化",
      shortD: "痛点：HNSW + 高选择性过滤（退化!）",
      memGB: RAW_GB + HNSW_OVERHEAD_GB,
      memNote: "候选稀疏→图遍历多跳甚至断链返空",
      recall: "骤降（甚至连通不到合规节点）",
      speed: "延迟失控（硬凑 efSearch 多跳）",
      knobs: "按租户分区 / 位图裁剪 / 退化暴力",
      warn: true,
      descD: "高选择性过滤会让 HNSW 候选稀疏、延迟召回双崩甚至返空；应分区、位图裁剪或退化暴力算。",
      descM1: "高选择性过滤让 HNSW 多跳变慢甚至断链返空！",
      descM2: "解法：租户分区、位图裁剪或小集合退化暴力算。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on HNSW
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种向量索引场景（或 Tab + 方向键）：基于 100 万条 × 768 维 FP32 公式计算真实内存，对比旋钮与过滤退化。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("向量索引选型：Flat、HNSW、IVF-PQ 内存公式与过滤退化");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "向量索引内存计算与 Flat、HNSW、IVF-PQ 对比及过滤退化交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var maxGB = 3.5; // y/bar scale ceiling in GB
    btnEls = [];

    T(16, 24, mob ? "向量索引：从内存与约束反推选型" : "向量索引选型：Flat vs HNSW vs IVF-PQ 精确内存估算与过滤退化", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "基准：100 万 × 768 维 × 4B (FP32) = 3.07 GB" : "公开常量：N = 100 万条，d = 768 维，FP32 = 4B → 原始向量 = 3.072 GB；点 4 种模式对比", 11.5, {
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

    // Panel: Left = Memory bar comparison (3 real bars with 0-baseline), Right = Selected Index Tradeoffs
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var memBars = [
      { id: "flat", name: "Flat", gb: RAW_GB },
      { id: "hnsw", name: "HNSW", gb: RAW_GB + HNSW_OVERHEAD_GB },
      { id: "ivfpq", name: "IVF-PQ", gb: PQ_GB }
    ];

    if (!mob) {
      // Left half: horizontal memory bar chart (0 to 3.5 GB)
      T(28, pY + 23, "内存估算（100 万 × 768 维 FP32）", 12, { fill: INK, "font-weight": "700" });
      var bL = 94, bW = 200;
      memBars.forEach(function (mb, bi) {
        var by = pY + 46 + bi * 46;
        var active = (cur.id === mb.id) || (cur.id === "filter" && mb.id === "hnsw");
        var col = active ? mainCol : "rgba(100,116,139,0.45)";
        T(28, by + 15, mb.name, 12, { fill: active ? mainCol : INK, "font-weight": active ? "700" : "500" });
        S("rect", { x: bL, y: by, width: bW, height: 22, rx: 3, fill: "rgba(100,116,139,0.10)" });
        S("rect", { x: bL, y: by, width: Math.max(6, bW * (mb.gb / maxGB)), height: 22, rx: 3, fill: col });
        T(bL + bW + 8, by + 15, mb.gb.toFixed(2) + " GB", 11.5, { fill: active ? mainCol : MUTE, "font-weight": active ? "700" : "400" });
      });
      T(28, pY + 196, "配重排可容 recall@100≈0.9；直生成须≥0.95+", 11.5, { fill: MUTE });

      // Divider
      S("line", { x1: 374, y1: pY + 14, x2: 374, y2: pY + pH - 14, stroke: RULE, "stroke-width": 1 });

      // Right half: Selected mode attributes
      var rx = 388, rw = W - 28 - rx;
      T(rx, pY + 23, "当前特性：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      var attrs = [
        { k: "内存组成", v: cur.memNote },
        { k: "召回表现", v: cur.recall },
        { k: "查询速度", v: cur.speed },
        { k: "核心旋钮/解法", v: cur.knobs }
      ];
      attrs.forEach(function (a, ai) {
        var ay = pY + 38 + ai * 42;
        S("rect", { x: rx, y: ay, width: rw, height: 34, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ai === 3 ? mainCol : RULE });
        T(rx + 8, ay + 21, a.k + "：" + a.v, 11.5, { fill: ai === 3 ? mainCol : INK, "font-weight": ai === 3 ? "700" : "500" });
      });
    } else {
      T(26, pY + 21, "内存估算（100 万 × 768 维 FP32）", 12, { fill: INK, "font-weight": "700" });
      var mbL = 82, mbW = W - 168;
      memBars.forEach(function (mb, bi) {
        var by = pY + 34 + bi * 28;
        var active = (cur.id === mb.id) || (cur.id === "filter" && mb.id === "hnsw");
        var col = active ? mainCol : "rgba(100,116,139,0.45)";
        T(26, by + 13, mb.name, 11.5, { fill: active ? mainCol : INK, "font-weight": active ? "700" : "500" });
        S("rect", { x: mbL, y: by, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.10)" });
        S("rect", { x: mbL, y: by, width: Math.max(6, mbW * (mb.gb / maxGB)), height: 16, rx: 3, fill: col });
        T(mbL + mbW + 8, by + 13, mb.gb.toFixed(2) + "GB", 11.5, { fill: active ? mainCol : MUTE, "font-weight": active ? "700" : "400" });
      });

      var mRows = [
        { k: "召回", v: cur.recall },
        { k: "速度", v: cur.speed },
        { k: "旋钮", v: cur.knobs }
      ];
      mRows.forEach(function (mr, mi) {
        var my = pY + 128 + mi * 40;
        S("rect", { x: 26, y: my, width: W - 52, height: 32, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mi === 2 ? mainCol : RULE });
        T(34, my + 20, mr.k + "：" + mr.v.slice(0, 21), 11.5, { fill: mi === 2 ? mainCol : INK, "font-weight": mi === 2 ? "700" : "500" });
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
      T(28, rY + 23, "选型反推：数据规模 × 内存上限 × 延迟 SLA × 分层 recall@k（推到 0.99 常令延迟翻倍）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：把 recall 盲目推到 0.99 往往令延迟翻倍；应按端到端评估而非单独追求索引高分。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "内存：" + cur.memGB.toFixed(2) + " GB（" + cur.shortM + "）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "推 recall 到 0.99 常使延迟翻倍，须按 SLA 定。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("计算内存（1M×768d FP32）", cur.memGB.toFixed(2) + " GB（" + cur.memNote + "）");
    k.addStat("召回与速度特性", cur.recall + " · " + cur.speed);
    k.addStat("关键旋钮/对策", cur.knobs);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "先建 Flat 精确基线，再按规模、内存上限、延迟 SLA 与过滤选择性选 HNSW 或 IVF-PQ；高选择性过滤会让图索引退化，应分区、位图裁剪或退回暴力算。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
