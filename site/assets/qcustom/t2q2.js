/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Retrieval -> Rerank architecture comparison (Bi-Encoder vs ColBERT Late Interaction vs
 *   Cross-Encoder Reranker + Recall-Miss Upper Bound proof), grounded in knowledge/full/t2.json["t2q2"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "bi",
      shortM: "双塔预计算",
      shortD: "双塔 Bi-Encoder（扫百万级）",
      precomp: "支持（离线预计算文档向量）",
      inter: "仅末尾一次点积（无词级交互）",
      scope: "百万级全库粗召回",
      inRecall: true,
      finalHit: "Top-100 命中，Top-5 排序偏粗",
      warn: false,
      descD: "双塔把 query 与文档分别编码后点积，文档向量可离线预计算扫百万库，但捕捉不了否定词、条件与细微限定。",
      descM1: "双塔可离线预计算文档向量扫百万全库，",
      descM2: "但缺少词级交互，难捕捉否定与条件限定词。"
    },
    {
      id: "colbert",
      shortM: "Late Inter折中",
      shortD: "ColBERT Late Interaction（折中）",
      precomp: "预计算每文档全部 token 向量",
      inter: "查询时做轻量 MaxSim 交互",
      scope: "低延迟高 QPS 中规模精排",
      inRecall: true,
      finalHit: "精度居中，存储膨胀（百向量/文档）",
      warn: false,
      descD: "Late Interaction 预计算文档 token 向量、查询时做轻量 MaxSim，延迟低于交叉编码，但存储膨胀到每文档数百向量。",
      descM1: "预计算 token 向量 + 查询时 MaxSim 折中，",
      descM2: "延迟低但存储膨胀至每文档数百向量。"
    },
    {
      id: "cross",
      shortM: "交叉编码重排",
      shortD: "Cross-Encoder 重排（精排百条）",
      precomp: "不可预计算（每候选一次完整前向）",
      inter: "query+文档拼接，全 token 级交互",
      scope: "仅作用于召回 Top-100 → Top-5",
      inRecall: true,
      finalHit: "Top-5 精准登顶 + 分数可用于拒答",
      warn: false,
      descD: "全链路性价比最高的一步：对召回几十到上百条做 token 级联合注意力，显著提准；校准后的重排分还可作证据不足拒答阈值。",
      descM1: "不能离线预计算，只跑召回后的几十到百条；",
      descM2: "token 级交互最准，校准分数还能用来拒答。"
    },
    {
      id: "miss",
      shortM: "召回漏掉答案",
      shortD: "误区：召回漏了答案（重排救不了）",
      precomp: "即使换最强交叉编码器也无用",
      inter: "只能在候选集内重排，无法无中生有",
      scope: "Top-100 候选集不含正确答案",
      inRecall: false,
      finalHit: "Top-5 命中率 = 0%（上限被召回锁死）",
      warn: true,
      descD: "重排绝不能把召回漏掉的文档捞回来！答案在库里却答不出，应先查召回（以及长文档截断、领域错配），别盲目换大重排器。",
      descM1: "重排只能在候选集内重排序，救不了召回漏检！",
      descM2: "答案在库却答不出，应先修召回与长文截断。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on Cross-Encoder rerank
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种架构/场景（或 Tab + 方向键）：对比双塔、ColBERT 与交叉编码器的交互深度、可预计算性与召回上限。";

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
    var H = mob ? 518 : 448;

    svg = k.svgBox("重排器（Reranker）：双塔、ColBERT 与交叉编码器对比");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "重排器工作原理与双塔、ColBERT、交叉编码器对比交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "重排器：精准精排，但救不了召回" : "重排器（Reranker）：两阶段漏斗 × 交互深度 × 召回上限（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种模式，看预计算能力与召回上限" : "点下方 4 种模式，比较离线预计算、查询时 token 交互成本，以及召回漏检时的硬上限", 11.5, {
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

    if (!mob) {
      var topY = 104, boxH = 216;
      // Funnel stage 1: Full Corpus -> Top-100 Recall
      var s1x = 16, s1w = 186;
      S("rect", {
        x: s1x, y: topY, width: s1w, height: boxH, rx: 6,
        fill: cur.inRecall ? "var(--bg)" : "rgba(138,90,43,0.08)",
        stroke: cur.inRecall ? RULE : BROWN, "stroke-width": cur.inRecall ? 1.2 : 1.5
      });
      T(s1x + 12, topY + 23, "① 召回阶段（百万→Top-100）", 12, { fill: INK, "font-weight": "700" });
      T(s1x + 12, topY + 42, "决定精排的绝对上限", 11.5, { fill: MUTE });

      S("rect", {
        x: s1x + 12, y: topY + 62, width: s1w - 24, height: 56, rx: 4,
        fill: cur.inRecall ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.16)",
        stroke: cur.inRecall ? BP : BROWN, "stroke-width": 1.2
      });
      T(s1x + s1w / 2, topY + 86, cur.inRecall ? "真答案已进入 Top-100" : "真答案漏在 Top-100 外!", 11.5, {
        "text-anchor": "middle", fill: cur.inRecall ? BP : BROWN, "font-weight": "700"
      });
      T(s1x + s1w / 2, topY + 106, cur.inRecall ? "（例：初始排第 42 名）" : "（召回失误=上限归零）", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });

      T(s1x + 12, topY + 148, "候选数拐点原则：", 11.5, { fill: INK, "font-weight": "600" });
      T(s1x + 12, topY + 168, "候选翻倍→召回增益递减", 11.5, { fill: MUTE });
      T(s1x + 12, topY + 188, "而重排延迟线性上升", 11.5, { fill: MUTE });

      // Arrow 1 -> 2
      S("line", { x1: s1x + s1w + 4, y1: topY + boxH / 2, x2: 232, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "234," + (topY + boxH / 2) + " 226," + (topY + boxH / 2 - 4) + " 226," + (topY + boxH / 2 + 4), fill: mainCol });

      // Funnel stage 2: Interaction & Precomputation Mechanism
      var s2x = 238, s2w = 258;
      S("rect", { x: s2x, y: topY, width: s2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(s2x + 12, topY + 23, "② 当前架构：" + cur.shortM, 12, { fill: mainCol, "font-weight": "700" });

      var rows2 = [
        { k: "离线预计算", v: cur.precomp },
        { k: "交互粒度", v: cur.inter },
        { k: "适用规模", v: cur.scope }
      ];
      rows2.forEach(function (r, ri) {
        var ry = topY + 42 + ri * 54;
        S("rect", { x: s2x + 12, y: ry, width: s2w - 24, height: 44, rx: 4, fill: "rgba(100,116,139,0.07)", stroke: RULE });
        T(s2x + 20, ry + 18, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(s2x + 20, ry + 36, r.v, 11.5, { fill: INK, "font-weight": "600" });
      });

      // Arrow 2 -> 3
      S("line", { x1: s2x + s2w + 4, y1: topY + boxH / 2, x2: 526, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "528," + (topY + boxH / 2) + " 520," + (topY + boxH / 2 - 4) + " 520," + (topY + boxH / 2 + 4), fill: mainCol });

      // Funnel stage 3: Top-5 Output & Refusal Threshold
      var s3x = 532, s3w = 172;
      S("rect", { x: s3x, y: topY, width: s3w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(s3x + 12, topY + 23, "③ 送入生成（Top-5）", 12, { fill: INK, "font-weight": "700" });

      S("rect", {
        x: s3x + 12, y: topY + 46, width: s3w - 24, height: 70, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.3
      });
      T(s3x + s3w / 2, topY + 72, cur.inRecall ? (cur.id === "cross" ? "排至第 1 名 ✓" : "留在 Top-5 内") : "空手而归 ✗", 12, {
        "text-anchor": "middle", fill: mainCol, "font-weight": "700"
      });
      T(s3x + s3w / 2, topY + 98, cur.id === "cross" ? "高置信分数可做拒答" : (cur.inRecall ? "分数需按类校准" : "先查召回与截断"), 11.5, {
        "text-anchor": "middle", fill: MUTE
      });

      T(s3x + 12, topY + 146, "工程加速手段：", 11.5, { fill: INK, "font-weight": "600" });
      T(s3x + 12, topY + 166, "· 小参数 + ONNX/量化", 11.5, { fill: MUTE });
      T(s3x + 12, topY + 186, "· 批量打包压延迟", 11.5, { fill: MUTE });

      // Bottom readout
      var rY = 340;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "结果：" + cur.finalHit, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "拒答阈值提醒：事实型与开放型 query 分数分布不同，切勿全站设单一阈值，须按题型分桶校准。", 11.5, { fill: MUTE });
    } else {
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 170, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y1 + 21, cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      var mItems = [
        { k: "离线预计算", v: cur.precomp },
        { k: "交互粒度", v: cur.inter },
        { k: "适用范围", v: cur.scope }
      ];
      mItems.forEach(function (it, ii) {
        var iy = y1 + 36 + ii * 42;
        S("rect", { x: 26, y: iy, width: W - 52, height: 34, rx: 4, fill: "rgba(100,116,139,0.07)", stroke: RULE });
        T(34, iy + 14, it.k, 11.5, { fill: MUTE });
        T(34, iy + 29, it.v, 11.5, { fill: INK, "font-weight": "600" });
      });

      var y2 = 308;
      S("rect", {
        x: 16, y: y2, width: W - 32, height: 76, rx: 6,
        fill: cur.warn ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.08)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, y2 + 22, "召回与 Top-5 输出状态", 12, { fill: INK, "font-weight": "700" });
      T(26, y2 + 46, cur.finalHit, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, y2 + 66, "跨领域重排易失真，须微调或分桶校准阈值。", 11.5, { fill: MUTE });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 106, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "核心结论：" + (cur.inRecall ? "按延迟与存储预算选型" : "重排救不了召回漏检"), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "重排只跑候选集，注意长文档尾部被截断风险。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("离线预计算能力", cur.precomp);
    k.addStat("召回上限状态", cur.inRecall ? "真答案在候选集内" : "召回漏检（重排上限=0%）");
    k.addStat("最终 Top-5 结果", cur.finalHit);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "交叉编码器通过全 token 交互大幅提升 Top-5 精度，且分数校准后可作拒答依据；但它无法离线预计算、只作用于小候选集，更救不了召回漏检。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
