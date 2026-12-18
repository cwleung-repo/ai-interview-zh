/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Transformer Normalization Placement (Post-LN blocking residual gradient highway vs
 *   Pre-LN unobstructed identity residual + mandatory Final Norm vs RMSNorm mean-free speed vs QK-Norm
 *   preventing attention logit drift & entropy collapse), grounded in knowledge/full/t0.json["t0q13"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q13"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "post",
      shortM: "Post-LN",
      shortD: "Post-LN：x → Sublayer → Add → Norm（必强 Warmup）",
      formula: "y = Norm(x + Sublayer(x))",
      gradPath: "梯度经每层 Norm 缩放（初期方差大易发散）",
      tradeoff: "深层等效深度表达力更强，但直接上大 LR 几百步即发散",
      warn: true,
      descD: "Post-LN 把归一化放在残差相加之后，初期子层方差大且放大梯度，必须配长 Warmup 慢慢起步，深层更难训稳。",
      descM1: "Post-LN 在残差相加后做归一化，初期梯度易放大，",
      descM2: "不配长 Warmup 上大学习率前几百步即发散。"
    },
    {
      id: "pre",
      shortM: "Pre-LN+末Norm",
      shortD: "Pre-LN：残差恒等直通 + 末尾必加 Final Norm",
      formula: "y = x + Sublayer(Norm(x))   [输出前必过 Final Norm]",
      gradPath: "恒等残差主干无阻断，梯度直达 Embedding（训得动深网）",
      tradeoff: "残差范数随深度累积增长；忘加 Final Norm 会令采样温度失效!",
      warn: false,
      descD: "Pre-LN 令梯度沿残差恒等回传、可用更大 LR 与短 warmup；但末尾必加 Final Norm 防 logits 尺度漂移。",
      descM1: "Pre-LN 让梯度沿残差主干恒等直达 Embedding；",
      descM2: "末尾必加 Final Norm，否则 logits 随深度漂移。"
    },
    {
      id: "rms",
      shortM: "RMSNorm省均值",
      shortD: "RMSNorm：只除均方根，省一次求均值与减法",
      formula: "RMSNorm(x) = x / √(mean(x²) + ε) · γ  （无减均值/无偏置）",
      gradPath: "带宽受限归一化 Kernel 更快，效果与 LN 相当",
      tradeoff: "失去消除整体平移能力；FP16 下 ε 设太小遇零会除出 inf!",
      warn: false,
      descD: "残差流整体平移信息量低，RMSNorm 省掉求均值与减法在带宽受限 kernel 上更快；须防 FP16 下 ε 过小除出 inf。",
      descM1: "RMSNorm 省掉一次求均值和减法，带宽受限时更快，",
      descM2: "注意 FP16 下 ε 切勿设太小以免遇零除出 inf。"
    },
    {
      id: "qk",
      shortM: "QK-Norm稳深网",
      shortD: "QK-Norm：算分数前归一化 q/k，钉住 Logits 幅度",
      formula: "scores = (Norm(q) · Norm(k)ᵀ) / √d_k  （与 √d_k 可叠加）",
      gradPath: "防止深模型 / 低精度 / MoE 训练中注意力熵坍缩",
      tradeoff: "1/√d_k 管静态维度方差；QK-Norm 动态控训练期 logits 漂移",
      warn: false,
      descD: "深模型与低精度训练中注意力 logits 易漂移过大导致 softmax 饱和与熵坍缩；QK-Norm 动态钉住幅度，可与 1/√d_k 叠加。",
      descM1: "QK-Norm 在算分数前对 q/k 各自做可学习归一化，",
      descM2: "动态钉住 logits 幅度，防止深网与 MoE 熵坍缩。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Pre-LN + Final Norm
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种归一化机制（或 Tab + 方向键）：对比残差主干梯度通路、Final Norm 必要性、RMSNorm 提速与 QK-Norm 稳定深网。";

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
    var H = mob ? 520 : 448;

    svg = k.svgBox("Pre-LN、Post-LN、RMSNorm 与 QK-Norm 残差梯度机制");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Transformer 归一化位置与残差梯度通路交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "归一化：残差通路决定深网稳定" : "Transformer 归一化演进：Pre-LN 残差主干 × RMSNorm × QK-Norm", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种机制，看梯度通路、公式与配置陷阱" : "点下方 4 种机制，观察残差相加路径是否被归一化阻断，及 RMSNorm / QK-Norm 的工程价值", 11.5, {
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

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Visual Residual Highway schematic on top half of panel
      var highwayY = pY + 34, subY = pY + 76;
      var isPost = cur.id === "post";
      // Residual highway line
      S("line", { x1: 40, y1: highwayY, x2: 676, y2: highwayY, stroke: isPost ? BROWN : BP, "stroke-width": 2.4 });
      T(40, highwayY - 10, isPost ? "残差主干（被 Norm 打断 → 梯度逐层缩放）" : "残差恒等主干（梯度无阻断直通回 Embedding）", 11.5, {
        fill: isPost ? BROWN : BP, "font-weight": "700"
      });

      // Branch down -> boxes -> merge back at (+)
      S("line", { x1: 110, y1: highwayY, x2: 110, y2: subY + 18, stroke: INK, "stroke-width": 1.3 });
      S("line", { x1: 110, y1: subY + 18, x2: 470, y2: subY + 18, stroke: INK, "stroke-width": 1.3 });
      S("line", { x1: 470, y1: subY + 18, x2: 470, y2: highwayY, stroke: INK, "stroke-width": 1.3 });

      if (isPost) {
        // Sublayer on branch, Norm AFTER (+) on highway!
        S("rect", { x: 190, y: subY, width: 200, height: 36, rx: 4, fill: "var(--bg)", stroke: "none" });
        S("rect", { x: 190, y: subY, width: 200, height: 36, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
        T(290, subY + 22, "Attention / MLP 子层", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "600" });
        S("circle", { cx: 470, cy: highwayY, r: 12, fill: "var(--bg)", stroke: INK, "stroke-width": 1.4 });
        T(470, highwayY + 4, "+", 13, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        S("rect", { x: 516, y: highwayY - 18, width: 124, height: 36, rx: 4, fill: "var(--bg)", stroke: "none" });
        S("rect", { x: 516, y: highwayY - 18, width: 124, height: 36, rx: 4, fill: "rgba(138,90,43,0.16)", stroke: BROWN, "stroke-width": 1.6 });
        T(578, highwayY + 4, "Post-LN（阻断）", 11.5, { "text-anchor": "middle", fill: BROWN, "font-weight": "700" });
      } else {
        // Norm BEFORE Sublayer on branch, Highway clean + Final Norm at end
        S("rect", { x: 138, y: subY, width: 128, height: 36, rx: 4, fill: "var(--bg)", stroke: "none" });
        S("rect", { x: 138, y: subY, width: 128, height: 36, rx: 4, fill: "rgba(29,78,216,0.14)", stroke: BP, "stroke-width": 1.5 });
        T(202, subY + 22, cur.id === "rms" ? "RMSNorm" : "Pre-Norm", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
        S("rect", { x: 288, y: subY, width: 158, height: 36, rx: 4, fill: "var(--bg)", stroke: "none" });
        S("rect", { x: 288, y: subY, width: 158, height: 36, rx: 4, fill: cur.id === "qk" ? "rgba(29,78,216,0.14)" : "rgba(100,116,139,0.08)", stroke: cur.id === "qk" ? BP : RULE });
        T(367, subY + 22, cur.id === "qk" ? "Attn + QK-Norm" : "Attention / MLP", 11.5, { "text-anchor": "middle", fill: cur.id === "qk" ? BP : INK, "font-weight": "700" });
        S("circle", { cx: 470, cy: highwayY, r: 12, fill: "var(--bg)", stroke: BP, "stroke-width": 1.5 });
        T(470, highwayY + 4, "+", 13, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
        S("rect", { x: 536, y: highwayY - 16, width: 128, height: 32, rx: 4, fill: "var(--bg)", stroke: "none" });
        S("rect", { x: 536, y: highwayY - 16, width: 128, height: 32, rx: 4, fill: "rgba(29,78,216,0.08)", stroke: BP, "stroke-dasharray": "4 2" });
        T(600, highwayY + 4, "末尾 Final Norm", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
      }

      // Formula + details
      S("rect", { x: 28, y: pY + 128, width: W - 56, height: 72, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1.1 });
      T(38, pY + 149, "核心公式：" + cur.formula, 12, { fill: mainCol, "font-weight": "700" });
      T(38, pY + 171, "梯度/效率：" + cur.gradPath, 11.5, { fill: INK, "font-weight": "600" });
      T(38, pY + 191, "代价/防坑：" + cur.tradeoff, 11.5, { fill: MUTE });
    } else {
      T(26, pY + 21, cur.shortM + " · 残差与公式", 12, { fill: mainCol, "font-weight": "700" });
      var mRows = [
        { k: "公式", v: cur.formula },
        { k: "主干", v: cur.gradPath },
        { k: "代价", v: cur.tradeoff }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 34 + ri * 70;
        S("rect", { x: 26, y: ry, width: W - 52, height: 60, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 0 ? mainCol : RULE });
        T(34, ry + 20, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, ry + 42, r.v.slice(0, 24), 11.5, { fill: ri === 0 ? mainCol : INK, "font-weight": "700" });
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
      T(28, rY + 23, "选型逻辑：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：RMSNorm 比 LayerNorm 少算均值所以更快（不是更慢）；Pre-LN 仍需合理学习率与初始化防发散。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦点：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "RMSNorm 少算均值故更快；QK-Norm 与 1/√d_k 可叠加。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("结构表达式", cur.formula.split("（")[0].trim());
    k.addStat("梯度与稳定性", cur.gradPath);
    k.addStat("主要代价与防坑", cur.tradeoff);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "Pre-LN 保留无阻断残差恒等主干使深网易训（末尾必配 Final Norm），RMSNorm 省掉均值计算加速带宽受限层，QK-Norm 则在深网与 MoE 中动态钉住注意力 logits 防熵坍缩。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
