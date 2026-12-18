/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multiplicative 10x cost-reduction waterfall along a real 0-100% unit-cost axis,
 *   ordered strictly by ROI from knowledge/full/t1.json["t1q11"].
 * - Disclosed illustrative multipliers (including exact 30%->70% GPU utilization ratio = 30/70 = 0.429x
 *   from the answer's text); explicitly labelled illustrative and never assumes INT4 = 1/4 cost.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q11"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* Ordered strictly by ROI from knowledge/full/t1.json["t1q11"].
     Every cumulative cost & speedup is multiplied live from these disclosed illustrative factors. */
  var LEVERS = [
    {
      id: "base", name: "0. 基线账单", mobName: "基线", mult: 1.0, modModel: false,
      descD: "先建成本模型：总账单 ≈ 输入/输出 token × 单价 + 重试与无效循环尾部，拆到每类请求再动手。",
      descM: ["先按输入/输出 token 与重试拆账单，", "再按投入产出顺序逐层叠加杠杆。"]
    },
    {
      id: "tok", name: "1. 减 Token + 缓存", mobName: "① 减Token", mult: 0.65, modModel: false,
      descD: "最优先且不改模型：压掉三成输入/限输出 + 前缀缓存打折输入单价（示意 ×0.65，成本线性下降）。",
      descM: ["压提示、限输出 + 前缀缓存命中，", "不改模型，成本线性降（示意 ×0.65）。"]
    },
    {
      id: "util", name: "2. 利用率 30%→70%", mobName: "② 提利用", mult: 30 / 70, modModel: false,
      descD: "最便宜的产能杠杆：连续批处理 + 合理并发把 GPU 利用率从三成提到七成（精确 30/70 = 0.43×），须留 headroom 保 p99。",
      descM: ["利用率 30%→70% 等效 0.43× 单价，", "须留 headroom 防止 p99 崩盘。"]
    },
    {
      id: "quant", name: "3. 权重/KV 量化", mobName: "③ 量化", mult: 0.625, modModel: true,
      descD: "量化释放显存并提有效吞吐（示意 ×0.625；注意 INT4 绝不是 bf16 成本的 1/4），须防精度退化引发重试变贵。",
      descM: ["量化提吞吐（非按位宽线性降价），", "须回归精度防重试反而推高成本。"]
    },
    {
      id: "route", name: "4. 小模型路由/投机", mobName: "④ 路由", mult: 0.58, modModel: true,
      descD: "最后上高复杂度杠杆：简单请求路由小模型 + 投机解码（示意 ×0.58），四层相乘达成约 10× 单位 goodput 降本。",
      descM: ["简单请求路由小模型 + 投机解码，", "四层连乘达成约 10× 降本目标。"]
    }
  ];

  var CUM = [];
  var prod = 1.0;
  for (var i = 0; i < LEVERS.length; i++) {
    prod *= LEVERS[i].mult;
    CUM.push({ rem: prod, pct: prod * 100, saveX: 1 / prod });
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 4; // default: full ~10x multiplicative stack
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点每一级降本杠杆（或 Tab 后按方向键）：10× 降本靠“减 token → 提利用率 → 量化 → 路由”连乘，而非只换便宜卡。";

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

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 496 : 444;
    var x0 = mob ? 92 : 168;
    var x1 = mob ? 344 : 684;
    var rowTop = mob ? 102 : 90;
    var rowStep = mob ? 42 : 40;
    var barH = 22;
    var yAx = rowTop + LEVERS.length * rowStep + 4;

    function X(pct) { return x0 + (pct / 100) * (x1 - x0); }

    svg = k.svgBox("10× 服务降本连乘瀑布：先减 Token 与提利用率，再做量化与路由");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "LLM 服务 10 倍降本连乘瀑布图：从 100% 基线依次叠加减 token/缓存、利用率 30%→70%、量化与小模型路由，降至 10.1%（9.9× 降本）。");

    if (mob) {
      T(12, 24, "10× 降本靠四层连乘，非换便宜卡", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "前两步不改模型即降至 " + CUM[2].pct.toFixed(0) + "%", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "公开示意倍率实时连乘；点层级查看累计倍数", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "10× 降本靠四层连乘：前两步不改模型即降到 " + CUM[2].pct.toFixed(1) + "%（" + CUM[2].saveX.toFixed(1) + "×）", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "按正文投入产出顺序叠加公开示意倍率（含利用率 30%→70% 精确比 0.43×）；点击行查看累计倍数", 12.5, { fill: MUTE });
    }

    /* Vertical grid & 0..100% axis */
    var ticks = [0, 25, 50, 75, 100];
    for (var ti = 0; ti < ticks.length; ti++) {
      var tx = X(ticks[ti]);
      LN(tx, rowTop - 6, tx, yAx, { stroke: RULE, "stroke-width": 1 });
      LN(tx, yAx, tx, yAx + 4, { stroke: INK, "stroke-width": 1 });
      T(tx, yAx + 18, ticks[ti] + "%", 11.5, {
        "text-anchor": ti === ticks.length - 1 ? "end" : (ti === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    LN(x0, yAx, x1, yAx, { stroke: INK, "stroke-width": 1.2 });
    T(x1, yAx + 34, "单位有效产出（Goodput）剩余成本占基线 %", 11.5, { "text-anchor": "end", fill: MUTE });

    /* 10% target reference line (10x reduction) */
    var x10 = X(10);
    LN(x10, rowTop - 10, x10, yAx, { stroke: BROWN, "stroke-width": 1.3, "stroke-dasharray": "4 3" });
    T(x10 + 4, rowTop - 12, "10× 线 (10%)", 11.5, { fill: BROWN, "font-weight": 700 });

    els = { rows: [], read: [], annTxt: null };

    for (var li = 0; li < LEVERS.length; li++) {
      var lv = LEVERS[li];
      var cm = CUM[li];
      var ry = rowTop + li * rowStep;
      var midY = ry + barH / 2;
      var col = lv.modModel ? BROWN : BP;
      if (li === 0) col = MUTE;

      var hl = R(mob ? 6 : 12, ry - 5, W - (mob ? 12 : 24), barH + 10, {
        fill: col, opacity: 0, rx: 3, "pointer-events": "none"
      });
      var lab = T(x0 - 8, midY + 4, mob ? lv.mobName : lv.name, mob ? 11.5 : 12.5, {
        "text-anchor": "end", fill: INK, "font-weight": 600
      });
      var bw = Math.max(4, X(cm.pct) - x0);
      var bar = R(x0, ry, bw, barH, { fill: col, opacity: 0.82, rx: 2, "pointer-events": "none" });
      var valStr = cm.pct.toFixed(1) + "% (" + cm.saveX.toFixed(1) + "×)";
      var inside = bw > (mob ? 92 : 126);
      var val = T(inside ? (x0 + bw - 6) : (x0 + bw + 6), midY + 4, valStr, 11.5, {
        "text-anchor": inside ? "end" : "start", fill: inside ? "#fff" : col, "font-weight": 700
      });

      var ring = R(mob ? 6 : 12, ry - 5, W - (mob ? 12 : 24), barH + 10, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 3, display: "none", "pointer-events": "none"
      });
      var hit = R(mob ? 6 : 12, ry - 5, W - (mob ? 12 : 24), barH + 10, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-lever", lv.id);
      hit.setAttribute("aria-label", lv.name + "：剩余成本 " + cm.pct.toFixed(1) + "%，累计降本 " + cm.saveX.toFixed(1) + " 倍");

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
            e.preventDefault(); select(Math.min(LEVERS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(LEVERS.length - 1, true);
          }
        });
      })(li, ring);

      els.rows.push({ hl: hl, lab: lab, bar: bar, val: val, hit: hit, col: col });
    }

    var rY = yAx + (mob ? 56 : 54);
    els.annTxt = T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 });
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 64, "账单隐性大头：重试、超时与 Agent 死循环；按 Goodput 算账。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 44, "降本口径：按满足 SLO 的单位 Goodput 成本核算（非单卡小时价），并给每请求打重试与 token 标以抓尾部隐性账单。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(LEVERS.length - 1, idx));
    update();
    if (moveFocus && els.rows[sel] && els.rows[sel].hit) {
      els.rows[sel].hit.focus();
    }
  }

  function update() {
    var lv = LEVERS[sel];
    var cm = CUM[sel];
    var col = els.rows[sel].col === MUTE ? INK : els.rows[sel].col;

    for (var i = 0; i < LEVERS.length; i++) {
      var r = els.rows[i];
      var on = i === sel;
      r.hl.setAttribute("opacity", on ? "0.08" : "0");
      r.bar.setAttribute("opacity", on ? "0.96" : (i <= sel ? "0.62" : "0.28"));
      r.lab.style.fill = on ? INK : MUTE;
      r.lab.setAttribute("font-weight", on ? 700 : 500);
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    if (mob) {
      els.annTxt.textContent = lv.mobName + "：剩余 " + cm.pct.toFixed(1) + "% · 累计 " + cm.saveX.toFixed(1) + "×";
      els.annTxt.style.fill = col;
      els.read[0].textContent = lv.descM[0];
      els.read[1].textContent = lv.descM[1];
    } else {
      els.annTxt.textContent =
        "叠加至 " + lv.name + "（本步 ×" + lv.mult.toFixed(2) + "）：剩余成本 " + cm.pct.toFixed(1) +
        "% · 累计降本 " + cm.saveX.toFixed(1) + "×（" + (lv.modModel ? "涉及模型/路由变更" : "无需改动模型权重") + "）";
      els.annTxt.style.fill = col;
      els.read[0].textContent = lv.descD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("叠加阶段", lv.name);
    k.addStat("本步倍率（示意）", "×" + lv.mult.toFixed(2));
    k.addStat("累计剩余 / 降本倍数", cm.pct.toFixed(1) + "% · " + cm.saveX.toFixed(1) + "×");
    k.addStat("改动模型权重", lv.modModel ? "是（须精度回归）" : "否（低风险优先）");
  }

  k.note.textContent = "各步倍率为公开示意参数（其中利用率 30%→70% 为正文所述 30/70 精确比），实时连乘演示为何降本应先减 token 与提利用率，再做量化与路由。";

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
