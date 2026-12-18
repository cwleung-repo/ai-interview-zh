/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Polysemantic neuron -> Sparse Autoencoder (SAE) decomposition -> Causal intervention judge
 *   (label-only correlation vs ablation necessity vs patching sufficiency vs unmapped backup bypass),
 *   grounded in knowledge/full/t6.json["t6q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "label",
      shortM: "仅看标签",
      shortD: "仅看特征标签（无干预）",
      tag: "仅关联·易幻觉",
      evType: "仅关联（未干预）",
      featScale: "1.0×（未改动）",
      gate: "不成立：可视化≠因果",
      actMain: 0.78,
      actBackup: 0.25,
      outBefore: 0.80,
      outAfter: 0.80,
      measured: false,
      warn: true,
      descD: "只给 SAE 特征贴人类概念标签而不做干预，解释可能是幻觉；单看可视化没有因果意义。",
      descM1: "只看特征标签不做干预，易陷入事后编造，",
      descM2: "不能把可视化自洽当作安全证明。"
    },
    {
      id: "ablate",
      shortM: "消融删除",
      shortD: "删除/消融特征（必要性）",
      tag: "因果·必要性",
      evType: "因果干预（删除实验）",
      featScale: "0.0×（置零抑制）",
      gate: "证明该电路参与目标输出",
      actMain: 0.0,
      actBackup: 0.18,
      outBefore: 0.80,
      outAfter: 0.22,
      measured: true,
      warn: false,
      descD: "将该 SAE 特征置零后输出显著下降（示意），说明它对目标行为具有因果必要性，仍需跨数据复现。",
      descM1: "将特征置零后目标输出明显下降（示意），",
      descM2: "验证因果必要性，仍需换数据与种子复现。"
    },
    {
      id: "patch",
      shortM: "放大修补",
      shortD: "放大/激活修补（充分性）",
      tag: "因果·充分性",
      evType: "因果干预（修补/放大）",
      featScale: "2.0×（正向注入）",
      gate: "验证干预前后差异幅度",
      actMain: 1.0,
      actBackup: 0.25,
      outBefore: 0.35,
      outAfter: 0.86,
      measured: true,
      warn: false,
      descD: "放大或激活修补注入该特征，输出按预期偏移并报告差异幅度，证明其为可干预的因果抓手。",
      descM1: "放大或激活修补该特征，输出按预期偏移，",
      descM2: "并报告干预前后差异幅度以证因果。"
    },
    {
      id: "backup",
      shortM: "旁路冗余",
      shortD: "删主电路仍有旁路（局限）",
      tag: "覆盖率未知",
      evType: "多路径冗余（SAE不完备）",
      featScale: "0.0×（主路置零）",
      gate: "不可当安全认证·须配红队",
      actMain: 0.0,
      actBackup: 0.78,
      outBefore: 0.80,
      outAfter: 0.72,
      measured: true,
      warn: true,
      descD: "SAE 特征不完备且覆盖率未知：删掉主电路后旁路仍能完成同一行为，不能替代红队测试。",
      descM1: "SAE 覆盖率未知：删掉主电路后旁路仍接管，",
      descM2: "只能作内部预警与归因，不能替代红队。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种验证方式（或 Tab + 方向键）：对比“仅看标签”与“因果干预”，以及 SAE 未覆盖旁路带来的边界。";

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
    var H = mob ? 506 : 440;

    svg = k.svgBox("机制可解释性：SAE 稀疏分解与因果干预验证");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "机制可解释性与因果干预验证交互图：包含4种实验模式，比较特征标签、删除消融、放大修补与旁路冗余。");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "机制可解释性：因果干预才是裁判" : "机制可解释性：SAE 稀疏分解与因果干预验证（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点击 4 种模式，看特征干预如何区分关联与因果" : "点击下方 4 种实验模式，比较“仅看标签”与“删除/修补因果干预”及“未覆盖旁路”", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, i) {
        var col = i % 2, row = Math.floor(i / 2);
        var bx = 16 + col * (bwM + btnGap);
        var by = btnY + row * (btnH + 6);
        var on = i === sel;
        var accent = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: accent, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? accent : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, i) {
        var bx = 16 + i * (bwD + btnGap);
        var on = i === sel;
        var accent = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: accent, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortD, {
          "text-anchor": "middle", fill: on ? accent : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    if (!mob) {
      var topY = 104, boxH = 220;

      // Stage 1: Polysemantic neurons
      var s1x = 16, s1w = 158;
      S("rect", { x: s1x, y: topY, width: s1w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(s1x + 12, topY + 22, "原始多义神经元", 12.5, { fill: INK, "font-weight": "700" });
      T(s1x + 12, topY + 39, "多概念叠加·难干预", 11.5, { fill: MUTE });

      var blobs = [
        { y: topY + 74, label: "神经元 n₁", sub: "代码 + 拒答 + 日期" },
        { y: topY + 132, label: "神经元 n₂", sub: "情绪 + 语法 + 引用" },
        { y: topY + 190, label: "残差流激活", sub: "稠密叠加表示" }
      ];
      blobs.forEach(function (b) {
        S("rect", { x: s1x + 12, y: b.y - 20, width: s1w - 24, height: 42, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE, "stroke-width": 1 });
        T(s1x + 20, b.y - 3, b.label, 11.5, { fill: INK, "font-weight": "600" });
        T(s1x + 20, b.y + 14, b.sub, 11.5, { fill: MUTE });
      });

      // Arrow 1 -> 2
      S("line", { x1: s1x + s1w + 4, y1: topY + boxH / 2, x2: 204, y2: topY + boxH / 2, stroke: BP, "stroke-width": 1.6 });
      S("polygon", { points: "206," + (topY + boxH / 2) + " 198," + (topY + boxH / 2 - 4) + " 198," + (topY + boxH / 2 + 4), fill: BP });
      T(190, topY + boxH / 2 - 12, "SAE", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });

      // Stage 2: Sparse SAE Features + Intervention
      var s2x = 210, s2w = 248;
      S("rect", { x: s2x, y: topY, width: s2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(s2x + 12, topY + 22, "SAE 稀疏特征 + 干预点", 12.5, { fill: INK, "font-weight": "700" });
      T(s2x + 12, topY + 39, "干预：" + cur.featScale, 11.5, { fill: mainCol, "font-weight": "600" });

      var feats = [
        {
          name: "目标单义特征 f*",
          val: cur.actMain,
          status: cur.id === "ablate" || cur.id === "backup" ? "置零" : (cur.id === "patch" ? "放大" : "仅观测"),
          color: cur.id === "patch" || cur.id === "ablate" ? BP : BROWN,
          active: true
        },
        {
          name: "未覆盖旁路 / 残差电路",
          val: cur.actBackup,
          status: cur.id === "backup" ? "接管!" : "低活跃",
          color: cur.id === "backup" ? BROWN : MUTE,
          active: cur.id === "backup"
        },
        {
          name: "其他稀疏特征（未激活）",
          val: 0.06,
          status: "稀疏=0",
          color: MUTE,
          active: false
        }
      ];
      feats.forEach(function (f, idx) {
        var fy = topY + 58 + idx * 54;
        T(s2x + 12, fy + 12, f.name, 11.5, { fill: f.active ? INK : MUTE, "font-weight": f.active ? "700" : "400" });
        T(s2x + s2w - 12, fy + 12, f.status, 11.5, { "text-anchor": "end", fill: f.color, "font-weight": f.active ? "700" : "400" });
        var barX = s2x + 12, barW = s2w - 24;
        S("rect", { x: barX, y: fy + 20, width: barW, height: 14, rx: 3, fill: "rgba(100,116,139,0.12)" });
        if (f.val > 0.01) {
          S("rect", { x: barX, y: fy + 20, width: Math.max(6, barW * f.val), height: 14, rx: 3, fill: f.color, opacity: f.active ? "0.85" : "0.35" });
        } else {
          S("line", { x1: barX, y1: fy + 27, x2: barX + barW, y2: fy + 27, stroke: f.color, "stroke-width": 1.5, "stroke-dasharray": "4 3" });
        }
      });

      // Arrow 2 -> 3
      S("line", { x1: s2x + s2w + 4, y1: topY + boxH / 2, x2: 492, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "494," + (topY + boxH / 2) + " 486," + (topY + boxH / 2 - 4) + " 486," + (topY + boxH / 2 + 4), fill: mainCol });

      // Stage 3: Output Causal Delta
      var s3x = 498, s3w = 206;
      S("rect", { x: s3x, y: topY, width: s3w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(s3x + 12, topY + 22, "因果裁判：输出变化（示意）", 12.5, { fill: INK, "font-weight": "700" });
      T(s3x + 12, topY + 39, cur.tag, 11.5, { fill: mainCol, "font-weight": "700" });

      var mBaseY = topY + 170, mMaxH = 92;
      S("line", { x1: s3x + 20, y1: mBaseY, x2: s3x + s3w - 20, y2: mBaseY, stroke: INK, "stroke-width": 1.2 });

      var b1x = s3x + 42, b2x = s3x + 116, barBW = 46;
      var h1 = cur.outBefore * mMaxH, h2 = cur.outAfter * mMaxH;
      S("rect", { x: b1x, y: mBaseY - h1, width: barBW, height: h1, rx: 3, fill: "rgba(100,116,139,0.45)" });
      T(b1x + barBW / 2, mBaseY - h1 - 6, Math.round(cur.outBefore * 100) + "%", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });
      T(b1x + barBW / 2, mBaseY + 16, "干预前", 11.5, { "text-anchor": "middle", fill: MUTE });

      if (cur.measured) {
        S("rect", { x: b2x, y: mBaseY - h2, width: barBW, height: h2, rx: 3, fill: mainCol, opacity: "0.85" });
        T(b2x + barBW / 2, mBaseY - h2 - 6, Math.round(cur.outAfter * 100) + "%", 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
      } else {
        S("rect", { x: b2x, y: mBaseY - h2, width: barBW, height: h2, rx: 3, fill: "none", stroke: BROWN, "stroke-width": 1.6, "stroke-dasharray": "4 3" });
        T(b2x + barBW / 2, mBaseY - h2 / 2 + 4, "未测", 12, { "text-anchor": "middle", fill: BROWN, "font-weight": "700" });
      }
      T(b2x + barBW / 2, mBaseY + 16, "干预后", 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "600" });

      // Bottom takeaway
      var rY = 346;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 78, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "判定：" + cur.gate + "（与红队、护栏互补，不能替代安全测试）", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 46, cur.descD, 12, { fill: INK });
      T(28, rY + 66, "条柱比例仅为机制示意，真实报告须给出跨数据集复现的干预前后差异幅度。", 11.5, { fill: MUTE });
    } else {
      // Mobile stacked layout
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 146, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y1 + 20, "多义神经元 → SAE 稀疏特征干预", 12, { fill: INK, "font-weight": "700" });
      T(26, y1 + 37, "干预操作：" + cur.featScale, 11.5, { fill: mainCol, "font-weight": "600" });

      var mFeats = [
        {
          name: "目标单义特征 f*",
          val: cur.actMain,
          st: cur.id === "ablate" || cur.id === "backup" ? "置零" : (cur.id === "patch" ? "放大" : "仅观测"),
          col: cur.id === "patch" || cur.id === "ablate" ? BP : BROWN
        },
        {
          name: "未覆盖旁路/残差电路",
          val: cur.actBackup,
          st: cur.id === "backup" ? "接管输出" : "低活跃",
          col: cur.id === "backup" ? BROWN : MUTE
        }
      ];
      mFeats.forEach(function (f, idx) {
        var fy = y1 + 54 + idx * 44;
        T(26, fy + 11, f.name, 11.5, { fill: INK, "font-weight": "600" });
        T(W - 26, fy + 11, f.st, 11.5, { "text-anchor": "end", fill: f.col, "font-weight": "700" });
        var bw = W - 52;
        S("rect", { x: 26, y: fy + 18, width: bw, height: 12, rx: 3, fill: "rgba(100,116,139,0.12)" });
        if (f.val > 0.01) {
          S("rect", { x: 26, y: fy + 18, width: Math.max(6, bw * f.val), height: 12, rx: 3, fill: f.col, opacity: "0.85" });
        } else {
          S("line", { x1: 26, y1: fy + 24, x2: 26 + bw, y2: fy + 24, stroke: f.col, "stroke-width": 1.4, "stroke-dasharray": "4 3" });
        }
      });

      var y2 = 284;
      S("rect", { x: 16, y: y2, width: W - 32, height: 112, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y2 + 20, "因果裁判：输出倾向变化（示意）", 12, { fill: INK, "font-weight": "700" });
      T(W - 26, y2 + 20, cur.tag, 11.5, { "text-anchor": "end", fill: mainCol, "font-weight": "700" });

      var barLeft = 78, barMaxW = W - 144;
      T(26, y2 + 52, "干预前", 11.5, { fill: MUTE });
      S("rect", { x: barLeft, y: y2 + 40, width: barMaxW * cur.outBefore, height: 16, rx: 3, fill: "rgba(100,116,139,0.45)" });
      T(barLeft + barMaxW * cur.outBefore + 6, y2 + 52, Math.round(cur.outBefore * 100) + "%", 11.5, { fill: MUTE, "font-weight": "600" });

      T(26, y2 + 86, "干预后", 11.5, { fill: mainCol, "font-weight": "600" });
      if (cur.measured) {
        S("rect", { x: barLeft, y: y2 + 74, width: barMaxW * cur.outAfter, height: 16, rx: 3, fill: mainCol, opacity: "0.85" });
        T(barLeft + barMaxW * cur.outAfter + 6, y2 + 86, Math.round(cur.outAfter * 100) + "%", 11.5, { fill: mainCol, "font-weight": "700" });
      } else {
        S("rect", { x: barLeft, y: y2 + 74, width: barMaxW * cur.outAfter, height: 16, rx: 3, fill: "none", stroke: BROWN, "stroke-width": 1.5, "stroke-dasharray": "4 3" });
        T(barLeft + barMaxW * cur.outAfter + 6, y2 + 86, "未测", 11.5, { fill: BROWN, "font-weight": "700" });
      }

      var rYm = 410;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 84, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 21, "判定：" + cur.gate, 12, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 44, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 64, cur.descM2, 11.5, { fill: INK });
    }

    k.show(svg);
    addCredit();

    var deltaStr = cur.measured
      ? ((cur.outAfter - cur.outBefore >= 0 ? "+" : "") + Math.round((cur.outAfter - cur.outBefore) * 100) + " pp（示意）")
      : "未测量（仅关联）";
    k.clearStats();
    k.addStat("证据层级", cur.evType);
    k.addStat("干预前后差值", deltaStr);
    k.addStat("安全边界", "与红队互补，不能作安全证明");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "SAE 稀疏分解提供可命名的内部特征抓手，但只有删除与修补等因果干预才能验证解释是否站得住，且无法替代红队测试。";
  draw();
  var timer;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { draw(); }, 120);
  });
};
