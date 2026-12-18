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
      shortM: "Flat精確基線",
      shortD: "Flat 全量遍歷（精確基線）",
      memGB: RAW_GB,
      memNote: "僅存原始向量（無圖結構）",
      recall: "100%（絕對精確）",
      speed: "O(N) 線性掃描（小庫快/大庫慢）",
      knobs: "無近似引數，必作召回基準",
      warn: false,
      descD: "先建 Flat 基線測真實 recall 與延遲再換近似索引！千萬別盲目預設上 HNSW，中小規模或高過濾小候選集直接暴力算更穩。",
      descM1: "先建 Flat 基線測真實 recall 與延遲，",
      descM2: "小候選集直接暴力算比近似索引更穩更快。"
    },
    {
      id: "hnsw",
      shortM: "HNSW多層圖",
      shortD: "HNSW 多層可導航圖（M=16）",
      memGB: RAW_GB + HNSW_OVERHEAD_GB,
      memNote: "原始向量 3.07GB + 圖連邊 ≈0.16GB",
      recall: "高（調 efSearch 換延遲）",
      speed: "O(log N) 數量級提速",
      knobs: "M(底層2M) / efConst / efSearch",
      warn: false,
      descD: "用極少召回換數量級速度；圖開銷通常僅佔向量記憶體幾％到兩成。注意多數實現刪向量只做標記刪除，長期須重建壓實防退化。",
      descM1: "HNSW 提速顯著但比 Flat 多圖結構記憶體；",
      descM2: "標記刪除會累積退化，長期須定期重建壓實。"
    },
    {
      id: "ivfpq",
      shortM: "IVF-PQ量化",
      shortD: "IVF-PQ 聚類 + 乘積量化（64B/條）",
      memGB: PQ_GB,
      memNote: "64子段×1B 壓縮（約 48× 省記憶體）",
      recall: "誤差累積（需重排/原向量重打分）",
      speed: "極省記憶體，靠 nprobe 調精度",
      knobs: "nlist(簇) / nprobe(查簇) / PQ段數",
      warn: false,
      descD: "聚類加乘積量化把記憶體壓低一個量級，但近似誤差累積，通常須配重排或原始向量重打分補精度。",
      descM1: "IVF-PQ 把記憶體壓低一個量級適合十億級，",
      descM2: "但量化誤差須靠重排或原始向量重打分補回。"
    },
    {
      id: "filter",
      shortM: "高過濾圖退化",
      shortD: "痛點：HNSW + 高選擇性過濾（退化!）",
      memGB: RAW_GB + HNSW_OVERHEAD_GB,
      memNote: "候選稀疏→圖遍歷多跳甚至斷鏈返空",
      recall: "驟降（甚至連通不到合規節點）",
      speed: "延遲失控（硬湊 efSearch 多跳）",
      knobs: "按租戶分割槽 / 點陣圖裁剪 / 退化暴力",
      warn: true,
      descD: "高選擇性過濾會讓 HNSW 候選稀疏、延遲召回雙崩甚至返空；應分割槽、點陣圖裁剪或退化暴力算。",
      descM1: "高選擇性過濾讓 HNSW 多跳變慢甚至斷鏈返空！",
      descM2: "解法：租戶分割槽、點陣圖裁剪或小集合退化暴力算。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on HNSW
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種向量索引場景（或 Tab + 方向鍵）：基於 100 萬條 × 768 維 FP32 公式計算真實記憶體，對比旋鈕與過濾退化。";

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

    svg = k.svgBox("向量索引選型：Flat、HNSW、IVF-PQ 記憶體公式與過濾退化");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "向量索引記憶體計算與 Flat、HNSW、IVF-PQ 對比及過濾退化互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var maxGB = 3.5; // y/bar scale ceiling in GB
    btnEls = [];

    T(16, 24, mob ? "向量索引：從記憶體與約束反推選型" : "向量索引選型：Flat vs HNSW vs IVF-PQ 精確記憶體估算與過濾退化", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "基準：100 萬 × 768 維 × 4B (FP32) = 3.07 GB" : "公開常量：N = 100 萬條，d = 768 維，FP32 = 4B → 原始向量 = 3.072 GB；點 4 種模式對比", 11.5, {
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
      T(28, pY + 23, "記憶體估算（100 萬 × 768 維 FP32）", 12, { fill: INK, "font-weight": "700" });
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
      T(28, pY + 196, "配重排可容 recall@100≈0.9；直生成須≥0.95+", 11.5, { fill: MUTE });

      // Divider
      S("line", { x1: 374, y1: pY + 14, x2: 374, y2: pY + pH - 14, stroke: RULE, "stroke-width": 1 });

      // Right half: Selected mode attributes
      var rx = 388, rw = W - 28 - rx;
      T(rx, pY + 23, "當前特性：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      var attrs = [
        { k: "記憶體組成", v: cur.memNote },
        { k: "召回表現", v: cur.recall },
        { k: "查詢速度", v: cur.speed },
        { k: "核心旋鈕/解法", v: cur.knobs }
      ];
      attrs.forEach(function (a, ai) {
        var ay = pY + 38 + ai * 42;
        S("rect", { x: rx, y: ay, width: rw, height: 34, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ai === 3 ? mainCol : RULE });
        T(rx + 8, ay + 21, a.k + "：" + a.v, 11.5, { fill: ai === 3 ? mainCol : INK, "font-weight": ai === 3 ? "700" : "500" });
      });
    } else {
      T(26, pY + 21, "記憶體估算（100 萬 × 768 維 FP32）", 12, { fill: INK, "font-weight": "700" });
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
        { k: "旋鈕", v: cur.knobs }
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
      T(28, rY + 23, "選型反推：資料規模 × 記憶體上限 × 延遲 SLA × 分層 recall@k（推到 0.99 常令延遲翻倍）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：把 recall 盲目推到 0.99 往往令延遲翻倍；應按端到端評估而非單獨追求索引高分。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "記憶體：" + cur.memGB.toFixed(2) + " GB（" + cur.shortM + "）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "推 recall 到 0.99 常使延遲翻倍，須按 SLA 定。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("計算記憶體（1M×768d FP32）", cur.memGB.toFixed(2) + " GB（" + cur.memNote + "）");
    k.addStat("召回與速度特性", cur.recall + " · " + cur.speed);
    k.addStat("關鍵旋鈕/對策", cur.knobs);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "先建 Flat 精確基線，再按規模、記憶體上限、延遲 SLA 與過濾選擇性選 HNSW 或 IVF-PQ；高選擇性過濾會讓圖索引退化，應分割槽、點陣圖裁剪或退回暴力算。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
