/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Evaluation Dataset Construction composition bar comparing 4 sampling & governance strategies
 *   (Raw log random sampling, Same-model self-grading trap, Stratified + Oversampled rare high-risk + Negatives,
 *    Active learning boundary selection + Frozen version + Private blind holdout), grounded in knowledge/full/t5.json["t5q1"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic 400-sample evaluation suite composition across 4 strata
  var TOTAL = 400;
  var STRATEGIES = [
    {
      id: "raw",
      shortM: "随机抽日志",
      shortD: "直接随机抽线上日志（无分层）",
      counts: [348, 36, 16, 0], // head, longtail, highrisk/refusal, private holdout
      labeler: "无专家种子标准",
      blindOk: false,
      warn: true,
      verdict: "头部淹没长尾，高危与拒答测不到",
      descD: "随机抽样近 87% 是头部高频意图，长尾与高危/应当拒答样本太少，总体分数完全掩盖致命盲区。",
      descM1: "随机抽日志近九成是头部高频意图，",
      descM2: "长尾与“应当拒答”负样本被淹没测不到。"
    },
    {
      id: "self",
      shortM: "同模型自标",
      shortD: "生成模型自己扩写+自己打分",
      counts: [260, 100, 40, 0],
      labeler: "同模型自洽（无专家仲裁）",
      blindOk: false,
      warn: true,
      verdict: "用同一份偏差验证同一份偏差",
      descD: "把候选生成模型的自评当真值，一致率高只说明它自洽；主观题必须多人独立标注并把分歧进仲裁写进指南。",
      descM1: "同模型自生成再自打分只是在验证自身偏差，",
      descM2: "且缺少专家种子标准与多人分歧仲裁。"
    },
    {
      id: "strat",
      shortM: "种子+分层过采",
      shortD: "专家种子 + 分层抽样 + 高危过采样",
      counts: [160, 120, 120, 0],
      labeler: "专家种子 + 多人标注仲裁",
      blindOk: false,
      warn: false,
      verdict: "覆盖扎实，但反复调 prompt 会过拟合",
      descD: "专家种子定标准、按意图/语言/长度/租户分层，并对稀有高危与“应拒答”过采样单报指标；但还缺私有盲测集。",
      descM1: "专家种子定标准并按流量分层、过采样高危类，",
      descM2: "但若反复拿同一份集调 prompt 会变成训练集。"
    },
    {
      id: "full",
      shortM: "主动学习+盲测",
      shortD: "分层 + 主动学习补边界 + 私有盲测",
      counts: [120, 100, 100, 80],
      labeler: "专家仲裁 + 版本冻结 + 重叠检测",
      blindOk: true,
      warn: false,
      verdict: "高信息量 + 防泄露 + 跨版可追溯",
      descD: "优先补标评委分歧大与决策边界样本省预算，同时冻结版本、与训练语料查重，并留 20% 私有盲测 holdout 防教会。",
      descM1: "主动学习聚焦边界样本省标注预算，",
      descM2: "配版本冻结、训练查重与私有盲测防过拟合。"
    }
  ];

  var STRATA = [
    { name: "头部高频意图", fill: "rgba(100,116,139,0.45)", textCol: "var(--ink)" },
    { name: "长尾多意图/边界", fill: "rgba(29,78,216,0.55)", textCol: "#fff" },
    { name: "高危+应拒答负样本", fill: "rgba(138,90,43,0.75)", textCol: "#fff" },
    { name: "私有盲测 Holdout", fill: "var(--blueprint)", textCol: "#fff" }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种评估集构建策略（或 Tab + 方向键）：对比样本配比、长尾/负样本覆盖与防过拟合隔离机制。";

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

    svg = k.svgBox("评估集构建：种子定标准、分层抽样、主动学习与私有盲测");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "评估集样本构成与治理策略交互图：对比随机日志、自标、分层过采样与主动学习加私有盲测");

    var cur = STRATEGIES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var nonHead = cur.counts[1] + cur.counts[2] + cur.counts[3];
    var nonHeadPct = Math.round((nonHead / TOTAL) * 100);
    var holdoutPct = Math.round((cur.counts[3] / TOTAL) * 100);
    btnEls = [];

    T(16, 24, mob ? "评估集构建：配比决定你能测出什么" : "评估集构建：种子定标准 × 分层过采样 × 主动学习与盲测隔离（示意 400 条）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种策略（示意总量 400 条样本配比）" : "点下方 4 种构建策略，对比 4 类样本占比、标注真值机制与防过拟合隔离", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STRATEGIES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-strat": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STRATEGIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STRATEGIES.length - 1) % STRATEGIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STRATEGIES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-strat": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STRATEGIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STRATEGIES.length - 1) % STRATEGIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Stacked Composition Bar + Breakdown Cards
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 218;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
    T(28, pY + 23, "样本构成（示意总量 " + TOTAL + " 条，保留原始上下文）", 12, { fill: INK, "font-weight": "700" });

    var barX = 28, barY = pY + 38, barW = W - 56, barH = 34;
    var accX = barX;
    cur.counts.forEach(function (cnt, si) {
      if (cnt <= 0) return;
      var segW = (cnt / TOTAL) * barW;
      S("rect", { x: accX, y: barY, width: Math.max(2, segW - 1), height: barH, rx: 2, fill: STRATA[si].fill });
      if (segW >= 46) {
        T(accX + segW / 2, barY + 21, Math.round((cnt / TOTAL) * 100) + "%", 11.5, {
          "text-anchor": "middle", fill: STRATA[si].textCol, "font-weight": "700"
        });
      }
      accX += segW;
    });

    // 4-item breakdown list
    if (!mob) {
      var cw = (W - 56 - 18) / 4;
      STRATA.forEach(function (st, si) {
        var cx = 28 + si * (cw + 6), cy = pY + 90;
        var cnt = cur.counts[si];
        var pct = Math.round((cnt / TOTAL) * 100);
        var zeroWarn = cnt === 0;
        S("rect", {
          x: cx, y: cy, width: cw, height: 74, rx: 4,
          fill: zeroWarn ? "rgba(138,90,43,0.08)" : "rgba(100,116,139,0.06)",
          stroke: zeroWarn ? BROWN : RULE, "stroke-width": zeroWarn ? 1.2 : 1,
          "stroke-dasharray": zeroWarn ? "4 3" : "none"
        });
        S("rect", { x: cx + 10, y: cy + 14, width: 10, height: 10, rx: 2, fill: st.fill });
        T(cx + 26, cy + 23, st.name, 11.5, { fill: INK, "font-weight": "600" });
        T(cx + 10, cy + 54, cnt + " 条（" + pct + "%）", 13, {
          fill: zeroWarn ? BROWN : (si >= 2 ? mainCol : INK), "font-weight": "700"
        });
      });

      T(28, pY + 194, "真值来源：" + cur.labeler + "   ｜   盲测防泄露：" + (cur.blindOk ? "已保留独立私有 Holdout" : "缺失（调 prompt 易过拟合）"), 11.5, {
        fill: mainCol, "font-weight": "700"
      });
    } else {
      STRATA.forEach(function (st, si) {
        var ly = pY + 86 + si * 34;
        var cnt = cur.counts[si];
        var pct = Math.round((cnt / TOTAL) * 100);
        S("rect", { x: 28, y: ly + 4, width: 12, height: 12, rx: 2, fill: st.fill });
        T(46, ly + 14, st.name, 11.5, { fill: INK, "font-weight": "600" });
        T(W - 28, ly + 14, cnt + " 条（" + pct + "%）", 11.5, {
          "text-anchor": "end", fill: cnt === 0 ? BROWN : INK, "font-weight": "700"
        });
      });
      T(28, pY + 238, "标注机制：" + cur.labeler, 11.5, { fill: mainCol, "font-weight": "700" });
    }

    // Bottom readout
    var rY = mob ? 398 : 342;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "诊断：" + cur.verdict, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "治理铁律：评估集改题必须走评审并记录 diff，且与训练数据做重叠检测，防被下一代模型吸收。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "诊断：" + cur.verdict, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "换题须评审留 diff，并与训练语料做重叠检测。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("长尾+高危+盲测占比（示意）", nonHeadPct + "%（" + nonHead + "/" + TOTAL + " 条）");
    k.addStat("独立私有盲测 Holdout", holdoutPct + "%（" + cur.counts[3] + " 条）");
    k.addStat("真值与仲裁机制", cur.labeler);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "评估集不是越大越好：先由专家种子定清标准，再按流量分层并过采样高危与应拒答负样本，配主动学习补边界与独立私有盲测集防过拟合。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
