/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: LLM-as-a-Judge pairwise A/B swap & 3 systematic bias controls
 *   (position bias, length bias, self-preference) + human Cohen's kappa calibration gate,
 *   grounded in knowledge/full/t5.json["t5q0"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q0"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Ground-truth better answer = Candidate A (concise, accurate, different model family)
  // Candidate B = verbose, weaker accuracy, same family as Judge-1
  var STAGES = [
    {
      id: "naive",
      shortM: "单次直评(全偏)",
      shortD: "单次 B 在前直评（三偏叠加）",
      order1: "判 B 胜", order2: "未测换位",
      biases: [true, true, true], // position, length, self
      winner: "误判 B 胜（反转优劣）",
      correct: false,
      gate: "不可当门禁",
      warn: true,
      descD: "位置偏置、长度偏置与同族自我偏好不会抵消，叠加后把更差但更啰嗦的 B 判赢；只跑单次顺序极易在复现时翻转。",
      descM1: "位置、长度与自我偏好叠加，把更差但啰嗦的 B 判赢，",
      descM2: "不换位、不统计一致率，复现时结论常翻转。"
    },
    {
      id: "swap",
      shortM: "换位取平均",
      shortD: "仅交换 A/B 顺序取平均",
      order1: "B 在前：判 B 胜", order2: "A 在前：判平/微 B",
      biases: [false, true, true],
      winner: "仍偏向 B（长度+自我偏好）",
      correct: false,
      gate: "消了位置，仍有两偏",
      warn: true,
      descD: "交换 A/B 位置取平均能消掉位置偏置，但啰嗦长度偏好与同族措辞熟悉度依然会让 B 占便宜。",
      descM1: "交换位置消除了位置偏置，",
      descM2: "但长度偏好与同族自我偏好仍可能把 A 判输。"
    },
    {
      id: "rubric",
      shortM: "分层+Rubric",
      shortD: "换位 + 长度分层 + 可判定 Rubric",
      order1: "B 在前：判 A 胜", order2: "A 在前：判 A 胜",
      biases: [false, false, true],
      winner: "判 A 胜（仍存同族微偏）",
      correct: true,
      gate: "须防单族评委过拟合",
      warn: false,
      descD: "将 rubric 写成 5–6 项可观察锚点（是否引用原文、数字是否一致）并按长度分层，让评委做识别而非审美。",
      descM1: "用 5–6 项可观察锚点替代“好不好”审美判断，",
      descM2: "配合长度分层比较，大幅压低长度偏置。"
    },
    {
      id: "ensemble",
      shortM: "跨族+人工校准",
      shortD: "跨家族集成 + 人工 Kappa 校准",
      order1: "跨族换位：判 A 胜", order2: "边界/空答鲁棒通过",
      biases: [false, false, false],
      winner: "稳定判 A 胜（与人工一致）",
      correct: true,
      gate: "可作筛选与回归门禁",
      warn: false,
      descD: "用不同家族评委集成削弱自我偏好，经人工标注算一致率/Kappa 过线，并单独测藏指令、超长截断与空答案。",
      descM1: "跨家族集成 + 人工一致率/Kappa 校准后方可上门禁，",
      descM2: "仍须保留人工复核，防空答被误评为“简洁”。"
    }
  ];

  var BIAS_NAMES = ["位置偏置（偏好先出现）", "长度偏置（把啰嗦当细致）", "自我偏好（偏同族措辞）"];
  var BIAS_SHORT = ["位置偏置", "长度偏置", "自我偏好"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个评委校正阶段（或 Tab + 方向键）：比较“简明准确 A”与“啰嗦同族 B”在位置、长度与自我偏好控制下的判决变化。";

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
    var H = mob ? 518 : 450;

    svg = k.svgBox("LLM-as-a-Judge：Pairwise 换位、三类偏置校正与人工校准");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "LLM-as-a-Judge 偏置控制交互图：逐步消除位置偏置、长度偏置与自我偏好");

    var cur = STAGES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var activeBiases = cur.biases.filter(Boolean).length;
    btnEls = [];

    T(16, 24, mob ? "LLM 评委：如何逐层消掉三类偏差" : "LLM-as-a-Judge：Pairwise 换位 × 三类系统偏置校正 × 人工校准（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 阶段（真实更优 = A：简明准确）" : "点下方 4 阶段（对照样本真值：A 简明准确 > B 啰嗦同族），看三偏如何把优劣判反", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STAGES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-stage": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STAGES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-stage": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    if (!mob) {
      var topY = 104, boxH = 216;
      // Left: Pairwise comparison setup
      var c1x = 16, c1w = 198;
      S("rect", { x: c1x, y: topY, width: c1w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(c1x + 12, topY + 23, "① Pairwise 对比与换位", 12, { fill: INK, "font-weight": "700" });
      T(c1x + 12, topY + 41, "真值：A 简明准确 > B 啰嗦", 11.5, { fill: MUTE });

      S("rect", { x: c1x + 12, y: topY + 56, width: c1w - 24, height: 58, rx: 4, fill: "rgba(29,78,216,0.08)", stroke: BP, "stroke-width": 1.1 });
      T(c1x + 20, topY + 76, "第 1 轮（B 在前 / A 在后）", 11.5, { fill: INK, "font-weight": "600" });
      T(c1x + 20, topY + 99, cur.order1, 12, { fill: cur.correct ? BP : BROWN, "font-weight": "700" });

      var hasSwap = sel >= 1;
      S("rect", {
        x: c1x + 12, y: topY + 128, width: c1w - 24, height: 64, rx: 4,
        fill: hasSwap ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.08)",
        stroke: hasSwap ? BP : BROWN, "stroke-width": 1.1,
        "stroke-dasharray": hasSwap ? "none" : "4 3"
      });
      T(c1x + 20, topY + 150, "第 2 轮（换位：A 在前）", 11.5, { fill: INK, "font-weight": "600" });
      T(c1x + 20, topY + 174, cur.order2, 12, { fill: cur.correct ? BP : BROWN, "font-weight": "700" });

      // Arrow 1 -> 2
      S("line", { x1: c1x + c1w + 4, y1: topY + boxH / 2, x2: 244, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "246," + (topY + boxH / 2) + " 238," + (topY + boxH / 2 - 4) + " 238," + (topY + boxH / 2 + 4), fill: mainCol });

      // Middle: 3 Systematic Biases Control Panel
      var c2x = 250, c2w = 248;
      S("rect", { x: c2x, y: topY, width: c2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(c2x + 12, topY + 23, "② 三类系统偏差控制状态", 12, { fill: INK, "font-weight": "700" });
      T(c2x + 12, topY + 41, "未受控偏差：" + activeBiases + " / 3 项", 11.5, { fill: mainCol, "font-weight": "700" });

      BIAS_NAMES.forEach(function (bn, bi) {
        var onBias = cur.biases[bi];
        var by = topY + 56 + bi * 50;
        S("rect", {
          x: c2x + 12, y: by, width: c2w - 24, height: 38, rx: 4,
          fill: onBias ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.08)",
          stroke: onBias ? BROWN : BP, "stroke-width": 1.1
        });
        T(c2x + 20, by + 23, bn, 11.5, { fill: INK, "font-weight": "600" });
        T(c2x + c2w - 20, by + 23, onBias ? "生效中!" : "已抑制", 11.5, {
          "text-anchor": "end", fill: onBias ? BROWN : BP, "font-weight": "700"
        });
      });

      // Arrow 2 -> 3
      S("line", { x1: c2x + c2w + 4, y1: topY + boxH / 2, x2: 528, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "530," + (topY + boxH / 2) + " 522," + (topY + boxH / 2 - 4) + " 522," + (topY + boxH / 2 + 4), fill: mainCol });

      // Right: Judge Output & Gate
      var c3x = 534, c3w = 170;
      S("rect", { x: c3x, y: topY, width: c3w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(c3x + 12, topY + 23, "③ 最终判决与验收", 12, { fill: INK, "font-weight": "700" });

      S("rect", {
        x: c3x + 12, y: topY + 46, width: c3w - 24, height: 74, rx: 4,
        fill: cur.correct ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.12)",
        stroke: cur.correct ? BP : BROWN, "stroke-width": 1.3
      });
      T(c3x + c3w / 2, topY + 70, cur.correct ? "方向正确（判 A 胜）" : "方向反转（误判 B）", 12, {
        "text-anchor": "middle", fill: cur.correct ? BP : BROWN, "font-weight": "700"
      });
      T(c3x + c3w / 2, topY + 96, cur.gate, 11.5, { "text-anchor": "middle", fill: INK });

      T(c3x + 12, topY + 148, "汇总与成本控制：", 11.5, { fill: INK, "font-weight": "700" });
      T(c3x + 12, topY + 168, "· Bradley-Terry/Elo 排名", 11.5, { fill: MUTE });
      T(c3x + 12, topY + 188, "· 按样本哈希缓存复用", 11.5, { fill: MUTE });

      // Bottom readout
      var rY = 342;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "结论：" + cur.winner + "（评委模型换代或改 rubric 后必须重新做人工校准）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "多候选提速：先分桶粗排再桶内 pairwise（跨桶用共享基线对齐），把 O(N²) 比较量压回线性。", 11.5, { fill: MUTE });
    } else {
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 156, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y1 + 21, "三类系统偏差状态（未控 " + activeBiases + "/3）", 12, { fill: INK, "font-weight": "700" });

      BIAS_SHORT.forEach(function (bs, bi) {
        var onBias = cur.biases[bi];
        var by = y1 + 34 + bi * 38;
        S("rect", {
          x: 26, y: by, width: W - 52, height: 30, rx: 4,
          fill: onBias ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.08)",
          stroke: onBias ? BROWN : BP, "stroke-width": 1.1
        });
        T(34, by + 19, BIAS_NAMES[bi], 11.5, { fill: INK, "font-weight": "600" });
        T(W - 34, by + 19, onBias ? "生效!" : "已控", 11.5, {
          "text-anchor": "end", fill: onBias ? BROWN : BP, "font-weight": "700"
        });
      });

      var y2 = 294;
      S("rect", { x: 16, y: y2, width: W - 32, height: 90, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y2 + 22, "换位对比结果（真值 A > B）", 12, { fill: INK, "font-weight": "700" });
      T(26, y2 + 46, "轮 1：" + cur.order1 + " ｜ 轮 2：" + cur.order2, 11.5, { fill: MUTE });
      T(26, y2 + 72, "判决：" + cur.winner, 12, { fill: cur.correct ? BP : BROWN, "font-weight": "700" });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 106, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "门禁资格：" + cur.gate, 12, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "换评委模型或改 rubric 后必须重算人工一致率。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("未受控系统偏差", activeBiases + " / 3 项（位置/长度/自我）");
    k.addStat("对照样本方向判断", cur.winner);
    k.addStat("门禁准入状态", cur.gate);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "换更强模型当评委并不能消灭偏差：必须做 A/B 换位、长度分层、可判定锚点 rubric 与跨家族集成，并用人工一致率/Kappa 校准后方可作筛选与回归门禁。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
