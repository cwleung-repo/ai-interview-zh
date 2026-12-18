/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 4-engine x 4-dimension structural trade-off matrix (vLLM, SGLang, TensorRT-LLM, In-house)
 *   grounded strictly in knowledge/full/t1.json["t1q10"].
 * - Zero invented throughput numbers: encodes workload fit, compile-time flexibility, and 2-year maintenance burden.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q10"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var DIMS = ["新架構跟進", "字首樹/約束解碼", "固定模型極速編譯", "長期維護成本低"];
  var MOB_DIMS = ["新架構", "字首/約束", "編譯壓榨", "低維護"];

  var ENGINES = [
    {
      id: "vllm", name: "vLLM", mobName: "vLLM",
      workload: "高併發短請求 / 通用多模型",
      compile: "執行時引擎（免重編譯）",
      scores: [true, true, false, true],
      cells: ["快（社群生態廣）", "支援字首快取", "動態排程優先", "低（開源成熟）"],
      descD: "通用預設首選：新架構跟進快、連續批處理與排程成熟；換模型/換卡無需重編譯，適合高併發混合流量。",
      descM: ["新架構跟進快、排程成熟，", "換模型免重編譯，通用首選。"]
    },
    {
      id: "sglang", name: "SGLang", mobName: "SGLang",
      workload: "多輪對話 / Agent / 結構化輸出",
      compile: "執行時引擎（免重編譯）",
      scores: [true, true, false, true],
      cells: ["快（緊跟新模型）", "強（字首樹+狀態機）", "重前端複用意圖", "低（開源活躍）"],
      descD: "Agent 與多輪對話利器：Radix 字首樹複用與壓縮狀態機大幅減少重複 Prefill，非常適合高快取命中與 JSON 約束解碼。",
      descM: ["字首樹複用 + 約束狀態機極強，", "最吃多輪對話與 Agent 負載。"]
    },
    {
      id: "trt", name: "TensorRT-LLM", mobName: "TRT-LLM",
      workload: "固定模型 / 固定卡型 / 離線大批次",
      compile: "編譯型（改模型/卡須重編）",
      scores: [false, false, true, false],
      cells: ["慢（長尾支援滯後）", "靈活度受編譯限制", "極強（靜態圖融合）", "中（構建流水線重）"],
      descD: "固定模型、固定 GPU 與固定精度下壓出極致 kernel；但每次改模型/切分都要重編譯，不適合高頻迭代的小團隊。",
      descM: ["固定模型+卡型能壓出最強 kernel，", "但改模型/並行須重編譯，迭代慢。"]
    },
    {
      id: "custom", name: "自研推理棧", mobName: "自研棧",
      workload: "超大規模 / 不規則定製運算元",
      compile: "手寫 kernel（隨新卡重寫）",
      scores: [false, true, true, false],
      cells: ["全靠自寫新運算元", "可完全按業務定製", "可控但研發週期長", "極高（兩年後人走成債）"],
      descD: "最大隱性成本不是首版開發，而是新架構與新卡持續跟進；除非規模夠大或負載極特殊，否則開源引擎+閘道器更划算。",
      descM: ["每出新架構/新卡都要重寫 kernel，", "兩年後的維護人手才是最大成本。"]
    }
  ];

  function countTrue(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // default: SGLang
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一推理引擎（或 Tab 後按方向鍵）：先過架構支援與精度對齊硬門檻，再按自身負載形態與維護人手選型。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 500 : 444;

    svg = k.svgBox("推理引擎選型：先驗架構支援，再按負載形態與維護成本權衡");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "vLLM、SGLang、TensorRT-LLM 與自研棧四維結構對比矩陣：覆蓋新架構跟進、字首樹複用、編譯壓榨與長期維護代價。");

    if (mob) {
      T(12, 24, "引擎選型：別隻看公開跑分", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "先驗架構支援，再對負載與人手", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點引擎行檢視四維強弱與適用負載", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "推理引擎選型：先驗新架構與精度對齊，再按負載形態與維護成本決策", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "不做虛構吞吐跑分（同一引擎在不同長度/快取命中下可差數倍）；點行切換對照四維特徵", 12.5, { fill: MUTE });
    }

    var x0 = mob ? 76 : 132;
    var x1 = mob ? 348 : 700;
    var colW = (x1 - x0) / 4;
    var topY = mob ? 106 : 94;
    var rowStep = mob ? 52 : 52;
    var rowH = 44;

    for (var di = 0; di < 4; di++) {
      T(x0 + (di + 0.5) * colW, topY - 10, mob ? MOB_DIMS[di] : DIMS[di], 11.5, {
        "text-anchor": "middle", fill: MUTE, "font-weight": 700
      });
    }

    els = { rows: [], read: [], annTxt: null };

    for (var i = 0; i < ENGINES.length; i++) {
      var eng = ENGINES[i];
      var ry = topY + i * rowStep;
      var hl = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: BP, opacity: 0, rx: 4, "pointer-events": "none"
      });
      var nameT = T(x0 - 8, ry + rowH / 2 + 4, mob ? eng.mobName : eng.name, mob ? 12 : 13, {
        "text-anchor": "end", fill: INK, "font-weight": 700
      });
      var cellEls = [];
      for (var ci = 0; ci < 4; ci++) {
        var cx = x0 + ci * colW + 3;
        var cw = colW - 6;
        var ok = eng.scores[ci];
        var box = R(cx, ry + 5, cw, rowH - 10, {
          fill: ok ? "rgba(53,83,255,.09)" : "var(--bg-surface)",
          stroke: ok ? BP : RULE, "stroke-width": 1.1, rx: 3, "pointer-events": "none"
        });
        var txt = T(cx + cw / 2, ry + rowH / 2 + 4,
          mob ? (ok ? "強" : "弱/重") : eng.cells[ci],
          11.5, { "text-anchor": "middle", fill: ok ? BP : MUTE, "font-weight": ok ? 700 : 400 });
        cellEls.push({ box: box, txt: txt, ok: ok });
      }
      var ring = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 4, display: "none", "pointer-events": "none"
      });
      var hit = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-eng", eng.id);
      hit.setAttribute("aria-label", eng.name + "：適用 " + eng.workload + "，匹配 " + countTrue(eng.scores) + "/4 項優勢");

      (function (idx, rEl) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          rEl.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { rEl.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault(); select(Math.min(ENGINES.length - 1, idx + 1), true);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(ENGINES.length - 1, true);
          }
        });
      })(i, ring);

      els.rows.push({ hl: hl, nameT: nameT, cells: cellEls, hit: hit });
    }

    var rY = topY + 4 * rowStep + (mob ? 24 : 26);
    els.annTxt = T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 });
    els.read.push(T(mob ? 12 : 16, rY + 23, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 44, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 72, "混用多引擎時，閘道器必須統一 tokenizer 與計費口徑。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 52, "多引擎路由代價：可按負載選最優引擎，但閘道器必須統一 tokenizer、計費口徑與監控指標，否則賬目與排查對不上。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(ENGINES.length - 1, idx));
    update();
    if (moveFocus && els.rows[sel] && els.rows[sel].hit) {
      els.rows[sel].hit.focus();
    }
  }

  function update() {
    var eng = ENGINES[sel];
    var isHeavy = sel >= 2;
    var accent = isHeavy ? BROWN : BP;

    for (var i = 0; i < ENGINES.length; i++) {
      var r = els.rows[i];
      var on = i === sel;
      r.hl.style.fill = i >= 2 ? BROWN : BP;
      r.hl.setAttribute("opacity", on ? "0.08" : "0");
      r.nameT.style.fill = on ? (i >= 2 ? BROWN : BP) : INK;
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
      for (var ci = 0; ci < 4; ci++) {
        var ce = r.cells[ci];
        ce.box.setAttribute("stroke-width", on && ce.ok ? "1.6" : "1");
        ce.box.style.stroke = ce.ok ? (i >= 2 ? BROWN : BP) : RULE;
        ce.box.style.fill = ce.ok ? (i >= 2 ? "rgba(138,90,43,.11)" : "rgba(53,83,255,.10)") : "var(--bg-surface)";
        ce.txt.style.fill = ce.ok ? (i >= 2 ? BROWN : BP) : MUTE;
      }
    }

    if (mob) {
      els.annTxt.textContent = eng.name + "：" + eng.workload;
      els.annTxt.style.fill = accent;
      els.read[0].textContent = eng.descM[0];
      els.read[1].textContent = eng.descM[1];
    } else {
      els.annTxt.textContent =
        "選中 " + eng.name + "：最佳負載＝" + eng.workload + " · " + eng.compile;
      els.annTxt.style.fill = accent;
      els.read[0].textContent = eng.descD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("選中引擎", eng.name);
    k.addStat("優勢維度匹配", countTrue(eng.scores) + " / 4 項");
    k.addStat("模型變更方式", eng.compile);
    k.addStat("最佳負載", eng.workload);
  }

  k.note.textContent = "結構對照嚴格取自正文：選型報告必須先寫清架構支援（MLA/MoE/精度對齊）、自身長度分佈與字首命中率，切忌照抄公開跑分。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var now = window.innerWidth <= 640;
      if (now !== mob) draw();
    }, 120);
  });
};
