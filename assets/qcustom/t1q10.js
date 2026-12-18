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

  var DIMS = ["新架构跟进", "前缀树/约束解码", "固定模型极速编译", "长期维护成本低"];
  var MOB_DIMS = ["新架构", "前缀/约束", "编译压榨", "低维护"];

  var ENGINES = [
    {
      id: "vllm", name: "vLLM", mobName: "vLLM",
      workload: "高并发短请求 / 通用多模型",
      compile: "运行时引擎（免重编译）",
      scores: [true, true, false, true],
      cells: ["快（社区生态广）", "支持前缀缓存", "动态调度优先", "低（开源成熟）"],
      descD: "通用默认首选：新架构跟进快、连续批处理与调度成熟；换模型/换卡无需重编译，适合高并发混合流量。",
      descM: ["新架构跟进快、调度成熟，", "换模型免重编译，通用首选。"]
    },
    {
      id: "sglang", name: "SGLang", mobName: "SGLang",
      workload: "多轮对话 / Agent / 结构化输出",
      compile: "运行时引擎（免重编译）",
      scores: [true, true, false, true],
      cells: ["快（紧跟新模型）", "强（前缀树+状态机）", "重前端复用意图", "低（开源活跃）"],
      descD: "Agent 与多轮对话利器：Radix 前缀树复用与压缩状态机大幅减少重复 Prefill，非常适合高缓存命中与 JSON 约束解码。",
      descM: ["前缀树复用 + 约束状态机极强，", "最吃多轮对话与 Agent 负载。"]
    },
    {
      id: "trt", name: "TensorRT-LLM", mobName: "TRT-LLM",
      workload: "固定模型 / 固定卡型 / 离线大批量",
      compile: "编译型（改模型/卡须重编）",
      scores: [false, false, true, false],
      cells: ["慢（长尾支持滞后）", "灵活度受编译限制", "极强（静态图融合）", "中（构建流水线重）"],
      descD: "固定模型、固定 GPU 与固定精度下压出极致 kernel；但每次改模型/切分都要重编译，不适合高频迭代的小团队。",
      descM: ["固定模型+卡型能压出最强 kernel，", "但改模型/并行须重编译，迭代慢。"]
    },
    {
      id: "custom", name: "自研推理栈", mobName: "自研栈",
      workload: "超大规模 / 不规则定制算子",
      compile: "手写 kernel（随新卡重写）",
      scores: [false, true, true, false],
      cells: ["全靠自写新算子", "可完全按业务定制", "可控但研发周期长", "极高（两年后人走成债）"],
      descD: "最大隐性成本不是首版开发，而是新架构与新卡持续跟进；除非规模够大或负载极特殊，否则开源引擎+网关更划算。",
      descM: ["每出新架构/新卡都要重写 kernel，", "两年后的维护人手才是最大成本。"]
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
  if (sub) sub.textContent = "点任一推理引擎（或 Tab 后按方向键）：先过架构支持与精度对齐硬门槛，再按自身负载形态与维护人手选型。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 500 : 444;

    svg = k.svgBox("推理引擎选型：先验架构支持，再按负载形态与维护成本权衡");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "vLLM、SGLang、TensorRT-LLM 与自研栈四维结构对比矩阵：覆盖新架构跟进、前缀树复用、编译压榨与长期维护代价。");

    if (mob) {
      T(12, 24, "引擎选型：别只看公开跑分", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "先验架构支持，再对负载与人手", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点引擎行查看四维强弱与适用负载", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "推理引擎选型：先验新架构与精度对齐，再按负载形态与维护成本决策", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "不做虚构吞吐跑分（同一引擎在不同长度/缓存命中下可差数倍）；点行切换对照四维特征", 12.5, { fill: MUTE });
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
          mob ? (ok ? "强" : "弱/重") : eng.cells[ci],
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
      hit.setAttribute("aria-label", eng.name + "：适用 " + eng.workload + "，匹配 " + countTrue(eng.scores) + "/4 项优势");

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
      T(12, rY + 72, "混用多引擎时，网关必须统一 tokenizer 与计费口径。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 52, "多引擎路由代价：可按负载选最优引擎，但网关必须统一 tokenizer、计费口径与监控指标，否则账目与排查对不上。", 11.5, { fill: MUTE });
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
        "选中 " + eng.name + "：最佳负载＝" + eng.workload + " · " + eng.compile;
      els.annTxt.style.fill = accent;
      els.read[0].textContent = eng.descD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("选中引擎", eng.name);
    k.addStat("优势维度匹配", countTrue(eng.scores) + " / 4 项");
    k.addStat("模型变更方式", eng.compile);
    k.addStat("最佳负载", eng.workload);
  }

  k.note.textContent = "结构对照严格取自正文：选型报告必须先写清架构支持（MLA/MoE/精度对齐）、自身长度分布与前缀命中率，切忌照抄公开跑分。";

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
