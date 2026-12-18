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
      shortD: "Post-LN：x → Sublayer → Add → Norm（必強 Warmup）",
      formula: "y = Norm(x + Sublayer(x))",
      gradPath: "梯度經每層 Norm 縮放（初期方差大易發散）",
      tradeoff: "深層等效深度表達力更強，但直接上大 LR 幾百步即發散",
      warn: true,
      descD: "Post-LN 把歸一化放在殘差相加之後，初期子層方差大且放大梯度，必須配長 Warmup 慢慢起步，深層更難訓穩。",
      descM1: "Post-LN 在殘差相加後做歸一化，初期梯度易放大，",
      descM2: "不配長 Warmup 上大學習率前幾百步即發散。"
    },
    {
      id: "pre",
      shortM: "Pre-LN+末Norm",
      shortD: "Pre-LN：殘差恆等直通 + 末尾必加 Final Norm",
      formula: "y = x + Sublayer(Norm(x))   [輸出前必過 Final Norm]",
      gradPath: "恆等殘差主幹無阻斷，梯度直達 Embedding（訓得動深網）",
      tradeoff: "殘差範數隨深度累積增長；忘加 Final Norm 會令取樣溫度失效!",
      warn: false,
      descD: "Pre-LN 令梯度沿殘差恆等回傳、可用更大 LR 與短 warmup；但末尾必加 Final Norm 防 logits 尺度漂移。",
      descM1: "Pre-LN 讓梯度沿殘差主幹恆等直達 Embedding；",
      descM2: "末尾必加 Final Norm，否則 logits 隨深度漂移。"
    },
    {
      id: "rms",
      shortM: "RMSNorm省均值",
      shortD: "RMSNorm：只除均方根，省一次求均值與減法",
      formula: "RMSNorm(x) = x / √(mean(x²) + ε) · γ  （無減均值/無偏置）",
      gradPath: "頻寬受限歸一化 Kernel 更快，效果與 LN 相當",
      tradeoff: "失去消除整體平移能力；FP16 下 ε 設太小遇零會除出 inf!",
      warn: false,
      descD: "殘差流整體平移資訊量低，RMSNorm 省掉求均值與減法在頻寬受限 kernel 上更快；須防 FP16 下 ε 過小除出 inf。",
      descM1: "RMSNorm 省掉一次求均值和減法，頻寬受限時更快，",
      descM2: "注意 FP16 下 ε 切勿設太小以免遇零除出 inf。"
    },
    {
      id: "qk",
      shortM: "QK-Norm穩深網",
      shortD: "QK-Norm：算分數前歸一化 q/k，釘住 Logits 幅度",
      formula: "scores = (Norm(q) · Norm(k)ᵀ) / √d_k  （與 √d_k 可疊加）",
      gradPath: "防止深模型 / 低精度 / MoE 訓練中注意力熵坍縮",
      tradeoff: "1/√d_k 管靜態維度方差；QK-Norm 動態控訓練期 logits 漂移",
      warn: false,
      descD: "深模型與低精度訓練中注意力 logits 易漂移過大導致 softmax 飽和與熵坍縮；QK-Norm 動態釘住幅度，可與 1/√d_k 疊加。",
      descM1: "QK-Norm 在算分數前對 q/k 各自做可學習歸一化，",
      descM2: "動態釘住 logits 幅度，防止深網與 MoE 熵坍縮。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Pre-LN + Final Norm
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種歸一化機制（或 Tab + 方向鍵）：對比殘差主幹梯度通路、Final Norm 必要性、RMSNorm 提速與 QK-Norm 穩定深網。";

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
    var H = mob ? 520 : 448;

    svg = k.svgBox("Pre-LN、Post-LN、RMSNorm 與 QK-Norm 殘差梯度機制");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Transformer 歸一化位置與殘差梯度通路互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "歸一化：殘差通路決定深網穩定" : "Transformer 歸一化演進：Pre-LN 殘差主幹 × RMSNorm × QK-Norm", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種機制，看梯度通路、公式與配置陷阱" : "點下方 4 種機制，觀察殘差相加路徑是否被歸一化阻斷，及 RMSNorm / QK-Norm 的工程價值", 11.5, {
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
      T(40, highwayY - 10, isPost ? "殘差主幹（被 Norm 打斷 → 梯度逐層縮放）" : "殘差恆等主幹（梯度無阻斷直通回 Embedding）", 11.5, {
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
        T(290, subY + 22, "Attention / MLP 子層", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "600" });
        S("circle", { cx: 470, cy: highwayY, r: 12, fill: "var(--bg)", stroke: INK, "stroke-width": 1.4 });
        T(470, highwayY + 4, "+", 13, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        S("rect", { x: 516, y: highwayY - 18, width: 124, height: 36, rx: 4, fill: "var(--bg)", stroke: "none" });
        S("rect", { x: 516, y: highwayY - 18, width: 124, height: 36, rx: 4, fill: "rgba(138,90,43,0.16)", stroke: BROWN, "stroke-width": 1.6 });
        T(578, highwayY + 4, "Post-LN（阻斷）", 11.5, { "text-anchor": "middle", fill: BROWN, "font-weight": "700" });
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
      T(38, pY + 191, "代價/防坑：" + cur.tradeoff, 11.5, { fill: MUTE });
    } else {
      T(26, pY + 21, cur.shortM + " · 殘差與公式", 12, { fill: mainCol, "font-weight": "700" });
      var mRows = [
        { k: "公式", v: cur.formula },
        { k: "主幹", v: cur.gradPath },
        { k: "代價", v: cur.tradeoff }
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
      T(28, rY + 23, "選型邏輯：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：RMSNorm 比 LayerNorm 少算均值所以更快（不是更慢）；Pre-LN 仍需合理學習率與初始化防發散。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦點：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "RMSNorm 少算均值故更快；QK-Norm 與 1/√d_k 可疊加。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("結構表示式", cur.formula.split("（")[0].trim());
    k.addStat("梯度與穩定性", cur.gradPath);
    k.addStat("主要代價與防坑", cur.tradeoff);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "Pre-LN 保留無阻斷殘差恆等主幹使深網易訓（末尾必配 Final Norm），RMSNorm 省掉均值計算加速頻寬受限層，QK-Norm 則在深網與 MoE 中動態釘住注意力 logits 防熵坍縮。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
