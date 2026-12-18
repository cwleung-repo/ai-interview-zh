/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Chinchilla Scaling Law (C ≈ 6*N*D) comparing Gopher (280B x 0.3T undertrained) vs
 *   Chinchilla compute-optimal (70B x 1.4T, 20 tok/param) vs modern inference-optimal overtraining
 *   (e.g. 8B x 1.5T schematic) and MoE/data-exhaustion boundaries, grounded in knowledge/full/t0.json["t0q8"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var REGIMES = [
    {
      id: "gopher",
      shortM: "Gopher欠训练",
      shortD: "Gopher（280B × 0.3T）：参数过大、数据不足",
      N_B: 280, D_T: 0.3, // exact source numbers: 280B, ~300B tokens
      goal: "传统堆参数直觉（同算力下败给 70B Chinchilla）",
      inferCost: "极高（推理每 token 必读 280B 参数）",
      warn: true,
      descD: "280B 参数只配约 0.3T token（仅 1.1 tok/param），说明早期大模型普遍训练不足，同算力下被 70B Chinchilla 击败。",
      descM1: "280B 参数仅喂 0.3T token（约 1.1 tok/param），",
      descM2: "参数堆上去了数据没跟上，同算力败给 70B。"
    },
    {
      id: "chin",
      shortM: "Chinchilla最优",
      shortD: "Chinchilla（70B × 1.4T）：训练算力最优",
      N_B: 70, D_T: 1.4, // exact source numbers: 70B x 1.4T = 20 tok/param
      goal: "固定训练算力 C=6ND 下的最低 loss 配方",
      inferCost: "中等（训练省，但上线推理仍偏大）",
      warn: false,
      descD: "Chinchilla 在同等算力下用 70B 配 1.4T（约 20 tok/param）击败 280B Gopher，证明参数与数据应同步增长而非单堆参数。",
      descM1: "70B 配 1.4T（20 tok/param）在同算力击败 280B，",
      descM2: "核心贡献是补上数据，而非提出全新模型架构。"
    },
    {
      id: "over",
      shortM: "推理最优过训",
      shortD: "现代小模型过度训练（例 8B × 1.5T 示意）",
      N_B: 8, D_T: 1.5, // schematic modern overtrained 8B model -> ~187.5 tok/param
      goal: "推理最优取代训练最优（压低全生命周期 TCO）",
      inferCost: "极低（上线后每 token 持续省钱）",
      warn: false,
      descD: "训练是一次性成本、推理是持续成本：把模型做小并喂万亿级 token，推理总成本远更划算，因此 20 倍绝非硬规则。",
      descM1: "训练一次性、推理持续付费，推理最优取代训练最优；",
      descM2: "小模型过度训练至上百倍数据比，上线总成本更低。"
    },
    {
      id: "bounds",
      shortM: "饱和与MoE边界",
      shortD: "缩放律边界：数据重复饱和 & MoE 双参数",
      N_B: 16, D_T: 2.0, // schematic active=16B (total higher)
      goal: "激活参算 FLOPs、总参算显存；防数据重复饱和",
      inferCost: "须固定分词器与评测口径，记数据重复轮次",
      warn: true,
      descD: "过度训练有上限（数据重复多轮后收益衰减、小模型容量先饱和）；MoE 不能拿总参或激活参硬套 20 倍，须看实测曲线。",
      descM1: "数据重复多轮与小模型容量会令 loss 先饱和；",
      descM2: "MoE 激活参算 FLOPs、总参算显存，不可硬套 20 倍。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Chinchilla 70B x 1.4T
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种 N–D 配比（或 Tab + 方向键）：按 C ≈ 6ND 计算算力与数据参数比 D/N，看训练最优如何演进到推理最优。";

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

    svg = k.svgBox("Chinchilla 缩放律（C ≈ 6ND）：训练最优 vs 推理最优过度训练");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Chinchilla 缩放律 6ND 参数量与数据量配比及推理最优对比交互图");

    var cur = REGIMES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    // Live calculation: D/N ratio (tokens per param) and 6ND FLOPs (in 10^23)
    var dnRatio = Math.round(((cur.D_T * 1000) / cur.N_B) * 10) / 10;
    var flopsE23 = Math.round((6 * cur.N_B * 1e9 * cur.D_T * 1e12 / 1e23) * 100) / 100;
    btnEls = [];

    T(16, 24, mob ? "Chinchilla 缩放律：6ND 与推理最优" : "Chinchilla 缩放律（C ≈ 6ND）：等算力最优配比 vs 现代推理最优过训", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种配比（含 Gopher 280B / Chinchilla 70B）" : "点下方 4 种配比，实时算 6ND（前向 2 + 反向 4）与数据参数比 D/N，看为何 20 倍非硬规则", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      REGIMES.forEach(function (r, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (r.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-reg": r.id,
          "aria-label": r.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (r.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, r.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % REGIMES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + REGIMES.length - 1) % REGIMES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      REGIMES.forEach(function (r, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (r.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-reg": r.id,
          "aria-label": r.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (r.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, r.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % REGIMES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + REGIMES.length - 1) % REGIMES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    // Dual bar comparison (Parameter scale N vs Data scale D)
    var maxN = 300, maxD = 2.2;
    if (!mob) {
      T(28, pY + 24, "参数量 N vs 训练数据 D（公式 C ≈ 6·N·D = " + flopsE23 + " × 10²³ FLOPs）", 12, { fill: INK, "font-weight": "700" });

      var bL = 136, bW = 410;
      // Parameter bar
      T(28, pY + 58, "参数量 N", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: pY + 44, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 44, width: Math.max(10, bW * (cur.N_B / maxN)), height: 20, rx: 3, fill: cur.id === "gopher" ? BROWN : BP, opacity: "0.8" });
      T(bL + bW + 10, pY + 59, cur.N_B + "B" + (cur.id === "bounds" ? " (激活)" : ""), 11.5, { fill: INK, "font-weight": "700" });

      // Token bar
      T(28, pY + 98, "训练 Token D", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: pY + 84, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 84, width: Math.max(10, bW * (cur.D_T / maxD)), height: 20, rx: 3, fill: mainCol, opacity: "0.85" });
      T(bL + bW + 10, pY + 99, cur.D_T + "T (D/N=" + dnRatio + ")", 11.5, { fill: mainCol, "font-weight": "700" });

      // 2 bottom insight boxes inside panel
      var cw = (W - 56 - 12) / 2;
      S("rect", { x: 28, y: pY + 126, width: cw, height: 74, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(38, pY + 148, "优化目标与配比特征", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38, pY + 174, cur.goal, 11.5, { fill: mainCol, "font-weight": "700" });

      S("rect", { x: 28 + cw + 12, y: pY + 126, width: cw, height: 74, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(38 + cw + 12, pY + 148, "上线推理成本 / 评测规范", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38 + cw + 12, pY + 174, cur.inferCost, 11.5, { fill: INK, "font-weight": "700" });
    } else {
      T(26, pY + 21, "C ≈ 6ND = " + flopsE23 + "×10²³ ｜ D/N = " + dnRatio, 11.5, { fill: mainCol, "font-weight": "700" });
      var mbL = 94, mbW = W - 170;
      T(26, pY + 52, "参数 N", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: pY + 40, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 40, width: Math.max(8, mbW * (cur.N_B / maxN)), height: 16, rx: 3, fill: cur.id === "gopher" ? BROWN : BP });
      T(mbL + mbW + 8, pY + 53, cur.N_B + "B", 11.5, { fill: INK, "font-weight": "700" });

      T(26, pY + 86, "数据 D", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: pY + 74, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 74, width: Math.max(8, mbW * (cur.D_T / maxD)), height: 16, rx: 3, fill: mainCol });
      T(mbL + mbW + 8, pY + 87, cur.D_T + "T", 11.5, { fill: mainCol, "font-weight": "700" });

      S("rect", { x: 26, y: pY + 112, width: W - 52, height: 56, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(34, pY + 132, "配比目标：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 154, cur.goal.slice(0, 23), 11.5, { fill: mainCol, "font-weight": "700" });

      S("rect", { x: 26, y: pY + 180, width: W - 52, height: 60, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(34, pY + 200, "推理与实验口径：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 224, cur.inferCost.slice(0, 23), 11.5, { fill: INK, "font-weight": "600" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "当前配比：" + cur.N_B + "B × " + cur.D_T + "T → 数据参数比 D/N = " + dnRatio + " tok/param", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "实验可比性：切勿拿不同分词器或不同评测口径的曲线直接对比；必须固定配方并显式记录数据重复轮次。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "D/N = " + dnRatio + " tok/param（6ND=" + flopsE23 + "e23）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "跨实验对比须固定分词器、评测集并记重复轮次。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("数据参数比（D / N）", dnRatio + " token / param（Chinchilla ≈ 20）");
    k.addStat("训练算力估算（6ND）", flopsE23 + " × 10²³ FLOPs（前向2+反向4）");
    k.addStat("推理成本与边界", cur.inferCost);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "Chinchilla（C≈6ND）指出固定训练算力下参数与数据应同步增长（约 20 tok/param），但现代生产因推理持续付费常“过度训练”小模型以实现推理最优。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
