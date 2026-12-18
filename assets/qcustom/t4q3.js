/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: LoRA low-rank factorization ΔW = (α/r)·B·A grounded in knowledge/full/t4.json["t4q3"].
 * - Exact math from disclosed constants (d = 4096, α = 32, r ∈ {4, 8, 16, 64}); zero invented benchmarks.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 * - Click + keyboard (Enter/Space/Arrow/Home/End) with focus ring and live computed stats.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var D = 4096;
  var ALPHA = 32;
  var FULL_PARAMS = D * D; // 16,777,216
  var RANKS = [
    {
      r: 4, tag: "极省", mobTag: "极省",
      descD: "风格/格式轻适配：仅 0.20% 参数；α=32 固定时有效步长 α/r = 8.0×，需匹配较小学习率。",
      descM: ["风格/格式轻适配：仅 0.20% 参数；", "α 固定时 α/r = 8.0×，步长偏大。"]
    },
    {
      r: 8, tag: "常见下界", mobTag: "常用下界",
      descD: "多数指令微调在 r=8–32 区间已够用；先扫 r 看验证集拐点，再联动调 α 与学习率。",
      descM: ["指令微调常见起点（r=8–32）；", "先定 r 看验证集，再调 α 与学习率。"]
    },
    {
      r: 16, tag: "常用均衡", mobTag: "常用均衡",
      descD: "r=16 兼顾子空间容量与过拟合控制；单任务上线可将 (α/r)BA 合并回 W，推理零额外延迟。",
      descM: ["兼顾容量与防过拟合；单任务可", "合并回 W，推理零额外延迟。"]
    },
    {
      r: 64, tag: "高容量", mobTag: "高容量",
      descD: "参数增至 r=8 的 8 倍，且固定 α=32 时 α/r 跌至 0.5×；验证集不涨即容量过剩或需改挂 MLP/全量。",
      descM: ["参数为 r=8 的 8 倍，α/r 跌至 0.5×；", "验证集不涨即白加参数或过拟合。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // default r = 16
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点秩 r 档位（或 Tab 后按方向键）：观察低秩瓶颈 B·A、参数占比 2r/d 与固定 α=32 时有效步长 α/r 的联动变化。";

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
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }
  function fmtK(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    return (n / 1e3).toFixed(1) + "K";
  }

  function calc(r) {
    var lora = 2 * D * r;
    var pct = (lora / FULL_PARAMS) * 100;
    var comp = FULL_PARAMS / lora; // d / (2r)
    var scale = ALPHA / r;
    return { r: r, lora: lora, pct: pct, comp: comp, scale: scale };
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 492 : 434;

    svg = k.svgBox("LoRA 低秩分解：参数占比 2r/d 与固定 α 下的缩放系数 α/r");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "LoRA 矩阵分解图：d=4096 冻结权重 W 旁路叠加 (α/r)BA，切换 r=4、8、16、64 查看可训练参数 2dr、占比 2r/d 与有效步长 α/r。");

    if (mob) {
      T(12, 24, "LoRA 用 B·A 拟合低秩更新", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "参数缩至 2r/d，α/r 随 r 反比缩", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "设单矩阵 d=4096、α=32（演示常量）；选秩 r", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "LoRA 用 B·A 拟合低秩更新：参数仅占 2r/d，α 固定时步长 α/r 反比缩小", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "以单投影矩阵 d = 4096、α = 32 计算（W 冻结 16.78M 参数）；点击 r 档位重算几何与步长", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [], barX0: 0, barX1: 0, barY: 0 };

    /* 4 selectable rank chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 3) / 4;

    for (var i = 0; i < RANKS.length; i++) {
      var rk = RANKS[i];
      var st = calc(rk.r);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, "r = " + rk.r, mob ? 12.5 : 13.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34,
        mob ? (st.pct.toFixed(2) + "%") : (st.pct.toFixed(2) + "% · α/r=" + st.scale.toFixed(1)),
        11.5, { "text-anchor": "middle", fill: MUTE });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-rank", String(rk.r));
      hit.setAttribute("aria-label",
        "秩 r=" + rk.r + "：可训练参数 " + fmtK(st.lora) + "（占全量 " + st.pct.toFixed(2) + "%），缩放系数 α/r=" + st.scale.toFixed(1));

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
          } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault(); select(Math.min(RANKS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(RANKS.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Static quantitative comparison axis (bottom half): α/r scale & param % across ranks */
    var axTop = mob ? 286 : 262;
    var axX0 = mob ? 66 : 112;
    var axX1 = mob ? 344 : 684;
    var axY = axTop + 72;
    els.ax = { x0: axX0, x1: axX1, top: axTop, y: axY };

    /* Top geometry panel container boundary (light rule, not nested cards) */
    els.geo = mob
      ? { top: 136, sq: 88, wx: 18, bx: 158, ax: 244, midY: 180 }
      : { top: 124, sq: 102, wx: 36, bx: 244, ax: 374, midY: 175 };

    /* Frozen W square (always constant d × d) */
    var g = els.geo;
    R(g.wx, g.top, g.sq, g.sq, { fill: "var(--bg-surface)", stroke: MUTE, "stroke-width": 1.3, rx: 2 });
    T(g.wx + g.sq / 2, g.top + g.sq / 2 - 4, "W 冻结", mob ? 12.5 : 13.5, {
      "text-anchor": "middle", fill: INK, "font-weight": 700
    });
    T(g.wx + g.sq / 2, g.top + g.sq / 2 + 15, "d × d", 11.5, { "text-anchor": "middle", fill: MUTE });
    T(g.wx + g.sq / 2, g.top + g.sq + 16, "16.78M", 11.5, { "text-anchor": "middle", fill: MUTE });

    /* "+" operator */
    T(g.wx + g.sq + (mob ? 16 : 26), g.midY + 6, "+", mob ? 18 : 22, {
      "text-anchor": "middle", fill: INK, "font-weight": 700
    });

    /* Dynamic layer for B, A, scaling factor, and quantitative α/r + 2r/d bars */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Axis for quantitative α/r effective step multiplier (0..8×) */
    T(mob ? 12 : 16, axTop - 4, "有效步长缩放 α/r（α=32 固定，单位：倍）", mob ? 12 : 12.5, {
      fill: INK, "font-weight": 700
    });
    var ticks = [0, 2, 4, 6, 8];
    for (var ti = 0; ti < ticks.length; ti++) {
      var tx = axX0 + (ticks[ti] / 8) * (axX1 - axX0);
      LN(tx, axTop + 8, tx, axY, { stroke: RULE, "stroke-width": 1 });
      LN(tx, axY, tx, axY + 4, { stroke: INK, "stroke-width": 1 });
      T(tx, axY + 17, ticks[ti] + "×", 11.5, {
        "text-anchor": ti === ticks.length - 1 ? "end" : "middle", fill: MUTE
      });
    }
    LN(axX0, axY, axX1, axY, { stroke: INK, "stroke-width": 1.2 });

    /* Bottom readout */
    var rY = axY + (mob ? 38 : 38);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 62, "只挂 q/v 最省；挂全 q/k/v/o + MLP 更强但参数翻倍。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 42, "挂层策略：只挂 q/v 最省；挂全 q/k/v/o + MLP 效果更好但参数翻几倍；灌大量新知识仍需全量微调。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(RANKS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var rk = RANKS[sel];
    var st = calc(rk.r);

    for (var i = 0; i < RANKS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      c.box.style.stroke = on ? BP : RULE;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? "rgba(53,83,255,.08)" : "none";
      c.t1.style.fill = on ? BP : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;
    var g = els.geo;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    /* Visual bottleneck thickness mapped monotonically to r (min 12px for readability, max 42px) */
    var rThick = Math.round((mob ? 12 : 14) + Math.sqrt(rk.r / 64) * (mob ? 22 : 36));
    var scaleTxt = mob ? ("α/r=" + st.scale.toFixed(1) + "×") : ("α/r = " + st.scale.toFixed(1) + "×");

    /* Scaling badge between "+" and B */
    var scX = mob ? (g.wx + g.sq + 28) : (g.wx + g.sq + 54);
    dt(scX, g.midY - 8, scaleTxt, mob ? 11.5 : 12.5, { fill: BROWN, "font-weight": 700 });
    dt(scX, g.midY + 10, "缩放因子", 11.5, { fill: MUTE });

    /* Matrix B (d × r): tall narrow rectangle */
    var bX = mob ? 196 : 272;
    dg.appendChild(k.S("rect", {
      x: bX, y: g.top, width: rThick, height: g.sq, rx: 2,
      fill: "rgba(53,83,255,.14)", stroke: BP, "stroke-width": 1.6
    }));
    dt(bX + rThick / 2, g.midY + 4, "B", mob ? 12.5 : 13.5, {
      "text-anchor": "middle", fill: BP, "font-weight": 700
    });
    dt(bX + rThick / 2, g.top + g.sq + 16, "d×" + rk.r, 11.5, { "text-anchor": "middle", fill: BP });

    /* Multiply dot */
    var mulX = bX + rThick + (mob ? 11 : 18);
    dt(mulX, g.midY + 5, "×", mob ? 15 : 17, { "text-anchor": "middle", fill: INK, "font-weight": 700 });

    /* Matrix A (r × d): wide flat rectangle centered vertically */
    var aX = mulX + (mob ? 11 : 18);
    var aW = mob ? Math.min(g.sq, 348 - aX) : g.sq;
    var aY = g.midY - rThick / 2;
    dg.appendChild(k.S("rect", {
      x: aX, y: aY, width: aW, height: rThick, rx: 2,
      fill: "rgba(53,83,255,.14)", stroke: BP, "stroke-width": 1.6
    }));
    dt(aX + aW / 2, g.midY + 4, "A (" + rk.r + "×d)", 11.5, {
      "text-anchor": "middle", fill: BP, "font-weight": 700
    });
    dt(aX + aW / 2, g.top + g.sq + 16, fmtK(st.lora) + " 参", 11.5, {
      "text-anchor": "middle", fill: BP, "font-weight": 600
    });

    /* Right-side desktop summary of merge formula */
    if (!mob) {
      var mx = aX + aW + 28;
      dg.appendChild(k.S("line", {
        x1: mx - 12, y1: g.top + 8, x2: mx - 12, y2: g.top + g.sq - 8,
        stroke: RULE, "stroke-width": 1
      }));
      dt(mx, g.top + 26, "合并推理公式：", 12, { fill: MUTE, "font-weight": 600 });
      dt(mx, g.top + 48, "W' = W + (α/r) · B · A", 13.5, { fill: INK, "font-weight": 700 });
      dt(mx, g.top + 72, "参数压缩比：" + Math.round(st.comp) + "×（" + st.pct.toFixed(2) + "%）", 12.5, {
        fill: BP, "font-weight": 700
      });
      dt(mx, g.top + 94, "有效步长系数：α/r = " + ALPHA + "/" + rk.r + " = " + st.scale.toFixed(1) + "×", 12, {
        fill: BROWN, "font-weight": 600
      });
    }

    /* Quantitative bars along shared 0..8× axis for all 4 ranks (highlight selected) */
    var ax = els.ax;
    var rowH = 15;
    for (var j = 0; j < RANKS.length; j++) {
      var stj = calc(RANKS[j].r);
      var ry = ax.top + 10 + j * rowH;
      var bw = (stj.scale / 8) * (ax.x1 - ax.x0);
      var on = j === sel;
      dt(ax.x0 - 8, ry + 11, "r=" + RANKS[j].r, 11.5, {
        "text-anchor": "end", fill: on ? INK : MUTE, "font-weight": on ? 700 : 400
      });
      dg.appendChild(k.S("rect", {
        x: ax.x0, y: ry + 2, width: Math.max(4, bw), height: 10, rx: 1.5,
        fill: on ? BROWN : MUTE, opacity: on ? 0.92 : 0.28
      }));
      if (on) {
        /* One pointed annotation at the selected bar end */
        var endX = ax.x0 + bw;
        var annAnchor = endX > (ax.x0 + (ax.x1 - ax.x0) * 0.58) ? "end" : "start";
        var annX = annAnchor === "end" ? (endX - 6) : (endX + 6);
        var annFill = annAnchor === "end" ? "#fff" : BROWN;
        if (annAnchor === "end" && bw < (mob ? 130 : 180)) {
          annAnchor = "end"; annX = ax.x1; annFill = BROWN;
        }
        dt(annX, ry + 11,
          "α/r=" + stj.scale.toFixed(1) + "× · 占 " + stj.pct.toFixed(2) + "%",
          11.5, { "text-anchor": annAnchor, fill: annFill, "font-weight": 700 });
      }
    }

    if (mob) {
      els.read[0].textContent = "r=" + rk.r + "：2dr=" + fmtK(st.lora) + "（" + st.pct.toFixed(2) + "%）· 压缩 " + Math.round(st.comp) + "×";
      els.read[1].textContent = rk.descM[0];
      els.read[2].textContent = rk.descM[1];
    } else {
      els.read[0].textContent =
        "选中 r = " + rk.r + "（" + rk.tag + "）：可训练参数 " + st.lora.toLocaleString() +
        " / " + FULL_PARAMS.toLocaleString() + "（" + st.pct.toFixed(2) + "%，压缩 " + Math.round(st.comp) + "×）";
      els.read[1].textContent = rk.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("选中秩 r", "r = " + rk.r);
    k.addStat("单矩阵可训练参数", fmtK(st.lora) + "（占 " + st.pct.toFixed(2) + "%）");
    k.addStat("参数压缩比 d/(2r)", Math.round(st.comp) + "×");
    k.addStat("有效步长 α/r（α=32）", st.scale.toFixed(2) + "×");
  }

  k.note.textContent = "图中以单投影矩阵 d=4096、α=32 为公开演示常量，所有参数量（2dr）、压缩比（d/2r）与有效步长（α/r）即时算出；多数指令微调在 r=8–32 饱和，是否继续增秩应看验证集而非训练 loss。";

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
