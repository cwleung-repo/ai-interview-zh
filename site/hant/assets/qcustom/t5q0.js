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
      shortM: "單次直評(全偏)",
      shortD: "單次 B 在前直評（三偏疊加）",
      order1: "判 B 勝", order2: "未測換位",
      biases: [true, true, true], // position, length, self
      winner: "誤判 B 勝（反轉優劣）",
      correct: false,
      gate: "不可當門禁",
      warn: true,
      descD: "位置偏置、長度偏置與同族自我偏好不會抵消，疊加後把更差但更囉嗦的 B 判贏；只跑單次順序極易在復現時翻轉。",
      descM1: "位置、長度與自我偏好疊加，把更差但囉嗦的 B 判贏，",
      descM2: "不換位、不統計一致率，復現時結論常翻轉。"
    },
    {
      id: "swap",
      shortM: "換位取平均",
      shortD: "僅交換 A/B 順序取平均",
      order1: "B 在前：判 B 勝", order2: "A 在前：判平/微 B",
      biases: [false, true, true],
      winner: "仍偏向 B（長度+自我偏好）",
      correct: false,
      gate: "消了位置，仍有兩偏",
      warn: true,
      descD: "交換 A/B 位置取平均能消掉位置偏置，但囉嗦長度偏好與同族措辭熟悉度依然會讓 B 佔便宜。",
      descM1: "交換位置消除了位置偏置，",
      descM2: "但長度偏好與同族自我偏好仍可能把 A 判輸。"
    },
    {
      id: "rubric",
      shortM: "分層+Rubric",
      shortD: "換位 + 長度分層 + 可判定 Rubric",
      order1: "B 在前：判 A 勝", order2: "A 在前：判 A 勝",
      biases: [false, false, true],
      winner: "判 A 勝（仍存同族微偏）",
      correct: true,
      gate: "須防單族評委過擬合",
      warn: false,
      descD: "將 rubric 寫成 5–6 項可觀察錨點（是否引用原文、數字是否一致）並按長度分層，讓評委做識別而非審美。",
      descM1: "用 5–6 項可觀察錨點替代“好不好”審美判斷，",
      descM2: "配合長度分層比較，大幅壓低長度偏置。"
    },
    {
      id: "ensemble",
      shortM: "跨族+人工校準",
      shortD: "跨家族整合 + 人工 Kappa 校準",
      order1: "跨族換位：判 A 勝", order2: "邊界/空答魯棒透過",
      biases: [false, false, false],
      winner: "穩定判 A 勝（與人工一致）",
      correct: true,
      gate: "可作篩選與迴歸門禁",
      warn: false,
      descD: "用不同家族評委整合削弱自我偏好，經人工標註算一致率/Kappa 過線，並單獨測藏指令、超長截斷與空答案。",
      descM1: "跨家族整合 + 人工一致率/Kappa 校準後方可上門禁，",
      descM2: "仍須保留人工複核，防空答被誤評為“簡潔”。"
    }
  ];

  var BIAS_NAMES = ["位置偏置（偏好先出現）", "長度偏置（把囉嗦當細緻）", "自我偏好（偏同族措辭）"];
  var BIAS_SHORT = ["位置偏置", "長度偏置", "自我偏好"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個評委校正階段（或 Tab + 方向鍵）：比較“簡明準確 A”與“囉嗦同族 B”在位置、長度與自我偏好控制下的判決變化。";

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
    var H = mob ? 518 : 450;

    svg = k.svgBox("LLM-as-a-Judge：Pairwise 換位、三類偏置校正與人工校準");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "LLM-as-a-Judge 偏置控制互動圖：逐步消除位置偏置、長度偏置與自我偏好");

    var cur = STAGES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var activeBiases = cur.biases.filter(Boolean).length;
    btnEls = [];

    T(16, 24, mob ? "LLM 評委：如何逐層消掉三類偏差" : "LLM-as-a-Judge：Pairwise 換位 × 三類系統偏置校正 × 人工校準（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 階段（真實更優 = A：簡明準確）" : "點下方 4 階段（對照樣本真值：A 簡明準確 > B 囉嗦同族），看三偏如何把優劣判反", 11.5, {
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
      T(c1x + 12, topY + 23, "① Pairwise 對比與換位", 12, { fill: INK, "font-weight": "700" });
      T(c1x + 12, topY + 41, "真值：A 簡明準確 > B 囉嗦", 11.5, { fill: MUTE });

      S("rect", { x: c1x + 12, y: topY + 56, width: c1w - 24, height: 58, rx: 4, fill: "rgba(29,78,216,0.08)", stroke: BP, "stroke-width": 1.1 });
      T(c1x + 20, topY + 76, "第 1 輪（B 在前 / A 在後）", 11.5, { fill: INK, "font-weight": "600" });
      T(c1x + 20, topY + 99, cur.order1, 12, { fill: cur.correct ? BP : BROWN, "font-weight": "700" });

      var hasSwap = sel >= 1;
      S("rect", {
        x: c1x + 12, y: topY + 128, width: c1w - 24, height: 64, rx: 4,
        fill: hasSwap ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.08)",
        stroke: hasSwap ? BP : BROWN, "stroke-width": 1.1,
        "stroke-dasharray": hasSwap ? "none" : "4 3"
      });
      T(c1x + 20, topY + 150, "第 2 輪（換位：A 在前）", 11.5, { fill: INK, "font-weight": "600" });
      T(c1x + 20, topY + 174, cur.order2, 12, { fill: cur.correct ? BP : BROWN, "font-weight": "700" });

      // Arrow 1 -> 2
      S("line", { x1: c1x + c1w + 4, y1: topY + boxH / 2, x2: 244, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "246," + (topY + boxH / 2) + " 238," + (topY + boxH / 2 - 4) + " 238," + (topY + boxH / 2 + 4), fill: mainCol });

      // Middle: 3 Systematic Biases Control Panel
      var c2x = 250, c2w = 248;
      S("rect", { x: c2x, y: topY, width: c2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(c2x + 12, topY + 23, "② 三類系統偏差控制狀態", 12, { fill: INK, "font-weight": "700" });
      T(c2x + 12, topY + 41, "未受控偏差：" + activeBiases + " / 3 項", 11.5, { fill: mainCol, "font-weight": "700" });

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
      T(c3x + 12, topY + 23, "③ 最終判決與驗收", 12, { fill: INK, "font-weight": "700" });

      S("rect", {
        x: c3x + 12, y: topY + 46, width: c3w - 24, height: 74, rx: 4,
        fill: cur.correct ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.12)",
        stroke: cur.correct ? BP : BROWN, "stroke-width": 1.3
      });
      T(c3x + c3w / 2, topY + 70, cur.correct ? "方向正確（判 A 勝）" : "方向反轉（誤判 B）", 12, {
        "text-anchor": "middle", fill: cur.correct ? BP : BROWN, "font-weight": "700"
      });
      T(c3x + c3w / 2, topY + 96, cur.gate, 11.5, { "text-anchor": "middle", fill: INK });

      T(c3x + 12, topY + 148, "彙總與成本控制：", 11.5, { fill: INK, "font-weight": "700" });
      T(c3x + 12, topY + 168, "· Bradley-Terry/Elo 排名", 11.5, { fill: MUTE });
      T(c3x + 12, topY + 188, "· 按樣本雜湊快取複用", 11.5, { fill: MUTE });

      // Bottom readout
      var rY = 342;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "結論：" + cur.winner + "（評委模型換代或改 rubric 後必須重新做人工校準）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "多候選提速：先分桶粗排再桶內 pairwise（跨桶用共享基線對齊），把 O(N²) 比較量壓回線性。", 11.5, { fill: MUTE });
    } else {
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 156, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y1 + 21, "三類系統偏差狀態（未控 " + activeBiases + "/3）", 12, { fill: INK, "font-weight": "700" });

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
      T(26, y2 + 22, "換位對比結果（真值 A > B）", 12, { fill: INK, "font-weight": "700" });
      T(26, y2 + 46, "輪 1：" + cur.order1 + " ｜ 輪 2：" + cur.order2, 11.5, { fill: MUTE });
      T(26, y2 + 72, "判決：" + cur.winner, 12, { fill: cur.correct ? BP : BROWN, "font-weight": "700" });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 106, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "門禁資格：" + cur.gate, 12, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "換評委模型或改 rubric 後必須重算人工一致率。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("未受控系統偏差", activeBiases + " / 3 項（位置/長度/自我）");
    k.addStat("對照樣本方向判斷", cur.winner);
    k.addStat("門禁准入狀態", cur.gate);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "換更強模型當評委並不能消滅偏差：必須做 A/B 換位、長度分層、可判定錨點 rubric 與跨家族整合，並用人工一致率/Kappa 校準後方可作篩選與迴歸門禁。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
