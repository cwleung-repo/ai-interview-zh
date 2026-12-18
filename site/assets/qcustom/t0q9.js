/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Mixture-of-Experts (MoE) 8-Expert Top-2 Sparse Routing showing Total Params (VRAM) vs
 *   Active Params (FLOPs), All-to-All cross-GPU communication bottleneck at small decode batches,
 *   and routing collapse / silent token dropping governance, grounded in knowledge/full/t0.json["t0q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var NUM_EXP = 8, TOP_K = 2;
  var MODES = [
    {
      id: "sparse",
      shortM: "稀疏激活账本",
      shortD: "总参决定显存（8 专家），激活参决定算力（Top-2）",
      loads: [2, 2, 2, 2, 2, 2, 2, 2], // balanced schematic tokens per expert
      activeMask: [0, 1, 0, 0, 0, 1, 0, 0], // current token hits E1 & E5
      comm: "单 token 仅算 2/8 专家 FFN，但显存须装全 8 专家",
      metric: "显存 = 总参数 · 每 token FLOPs = 激活参数",
      warn: false,
      descD: "MoE 让更大容量不再等于更贵前向，但显存必须装下全部专家；切勿把总参数当成每 token 计算量，容量与成本要分开算。",
      descM1: "总参数决定显存（装全 8 专家），Top-2 决定算力；",
      descM2: "容量与每 token 计算量解耦，显存成为新门槛。"
    },
    {
      id: "bigbatch",
      shortM: "大Batch吞吐优",
      shortD: "推理大 Batch：各专家矩阵乘填满，权重摊薄",
      loads: [8, 7, 9, 8, 8, 7, 9, 8],
      activeMask: [1, 1, 1, 1, 1, 1, 1, 1],
      comm: "权重读取被大量 token 摊薄，吞吐超越稠密模型",
      metric: "专家矩阵乘利用率高，All-to-All 占比可控",
      warn: false,
      descD: "大 batch 时每个被选中的专家都能分到足够多的 token 把矩阵乘填满，权重读带宽被摊薄，MoE 吞吐优势才真正兑现。",
      descM1: "大 batch 下各专家分到足够 token 把矩阵乘填满，",
      descM2: "权重读取被摊薄，MoE 吞吐优势才真正显现。"
    },
    {
      id: "smallbatch",
      shortM: "小Batch通信慢!",
      shortD: "Decode 小 Batch：All-to-All 通信占比飙升反变慢",
      loads: [1, 0, 0, 1, 0, 0, 0, 0],
      activeMask: [1, 0, 0, 1, 0, 0, 0, 0],
      comm: "跨卡 many-to-many All-to-All 固定开销压过省下的算力!",
      metric: "同激活量下可能比稠密模型更慢（难调度根因）",
      warn: true,
      descD: "专家跨卡部署时 token 须经 All-to-All 发送再传回（量∝batch×hidden）；小 batch 固定通信占比高、权重摊不薄，反慢过稠密。",
      descM1: "专家并行需跨卡 All-to-All 收发，小 batch 固定开销高，",
      descM2: "权重读带宽摊不薄，反可能慢过同激活稠密模型！"
    },
    {
      id: "collapse",
      shortM: "路由塌缩/丢弃",
      shortD: "微调/训练痛点：路由塌缩至 2 专家 + 静默丢弃",
      loads: [14, 13, 1, 0, 1, 0, 1, 0],
      activeMask: [1, 1, 0, 0, 0, 0, 0, 0],
      comm: "容量溢出 token 被静默丢弃/绕过；单分布微调易塌缩",
      metric: "须自埋点监控“路由熵”与专家负载分布（非总 loss）",
      warn: true,
      descD: "辅助负载均衡损失管训练质量（权太大亦伤质），容量因子防尖峰但溢出会静默丢弃 token；须自埋点盯路由熵防塌缩。",
      descM1: "辅助损失管均衡，容量因子防尖峰但会静默丢 token；",
      descM2: "须自埋点监控路由熵与专家负载，比看总 loss 早预警。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种运行状态（或 Tab + 方向键）：观察 8 专家 Top-2 路由的负载分布、All-to-All 通信代价与路由塌缩风险。";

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

    svg = k.svgBox("MoE 混合专家：总参管显存、激活参管算力与 All-to-All 通信");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "MoE 8 专家 Top-2 稀疏路由负载分布与通信代价交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var maxLoad = Math.max.apply(null, cur.loads);
    var totalTok = cur.loads.reduce(function (a, b) { return a + b; }, 0);
    var usedExp = cur.loads.filter(function (v) { return v > 0; }).length;
    btnEls = [];

    T(16, 24, mob ? "MoE：总参管显存，激活管算力" : "MoE（混合专家）：8 专家 Top-2 路由 × All-to-All 通信 × 负载均衡（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种状态，看 8 个专家负载与通信开销" : "点下方 4 种运行态（示意 8 专家 Top-2，激活率 25%），看容量、通信与路由熵变化", 11.5, {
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

    // 8-Expert Load Bar Chart with Capacity Factor ceiling line (Cap = 10 schematic)
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var cLeft = mob ? 38 : 48, cRight = W - 28;
    var cTop = pY + (mob ? 44 : 42), cBot = pY + (mob ? 150 : 148);
    var cH = cBot - cTop;
    var yMax = 15, capVal = 10;
    function yOf(v) { return cBot - (v / yMax) * cH; }

    T(28, pY + 22, mob ? "8 专家 Token 负载（虚线=容量上限 10）" : "8 个专家接收 Token 负载分布（示意；虚线 = 单专家容量因子上限 10，超限静默丢弃）", 11.5, {
      fill: INK, "font-weight": "700"
    });

    // Baseline & capacity dashed line
    S("line", { x1: cLeft, y1: cBot, x2: cRight, y2: cBot, stroke: INK, "stroke-width": 1.2 });
    var capY = yOf(capVal);
    S("line", { x1: cLeft, y1: capY, x2: cRight, y2: capY, stroke: BROWN, "stroke-width": 1.3, "stroke-dasharray": "5 3" });
    T(cLeft - 4, capY + 4, "10", 11.5, { "text-anchor": "end", fill: BROWN, "font-weight": "700" });
    T(cLeft - 4, cBot + 4, "0", 11.5, { "text-anchor": "end", fill: MUTE });

    var slotW = (cRight - cLeft) / NUM_EXP;
    var barW = Math.min(mob ? 24 : 46, slotW * 0.62);
    for (var ei = 0; ei < NUM_EXP; ei++) {
      var v = cur.loads[ei];
      var bx = cLeft + ei * slotW + (slotW - barW) / 2;
      var overCap = v > capVal;
      var active = cur.activeMask[ei] === 1;
      var col = overCap ? BROWN : (active ? BP : "rgba(100,116,139,0.35)");
      if (v > 0) {
        var by = yOf(Math.min(yMax, v));
        S("rect", { x: bx, y: by, width: barW, height: Math.max(3, cBot - by), rx: 3, fill: col, opacity: active || overCap ? "0.86" : "0.55" });
        T(bx + barW / 2, by - 5, String(v), 11.5, { "text-anchor": "middle", fill: overCap ? BROWN : (active ? BP : MUTE), "font-weight": "700" });
      }
      T(bx + barW / 2, cBot + 16, "E" + (ei + 1), 11.5, { "text-anchor": "middle", fill: overCap ? BROWN : INK, "font-weight": (active || overCap) ? "700" : "400" });
    }

    // Bottom info strip inside panel
    if (!mob) {
      T(28, pY + 188, "通信与负载：" + cur.comm + "  ｜  " + cur.metric, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 194, "通信：" + cur.comm.slice(0, 22), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 218, "规律：" + cur.metric.slice(0, 22), 11.5, { fill: INK });
      T(26, pY + 240, "活跃专家：" + usedExp + "/8（单 token 激活 Top-2）", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "当前态：" + cur.shortD + "（本批命中 " + usedExp + "/8 专家，最高负载 " + maxLoad + "）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "选 k 权衡：常见 k=2 兼顾质量与通信；k 越大算力、带宽与 All-to-All 压力同步上升，须按硬件实测。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "命中 " + usedExp + "/8 专家 · 峰值负载 " + maxLoad + "（上限 10）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "常见 Top-2 兼顾质量与 All-to-All 通信压力。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("单 Token 激活比例", TOP_K + " / " + NUM_EXP + " 专家（25% 算力，100% 显存）");
    k.addStat("本批专家命中 / 峰值", usedExp + "/8 专家 · 最高 " + maxLoad + "（上限 10，" + (maxLoad > capVal ? "存在溢出丢弃!" : "无溢出") + "）");
    k.addStat("核心瓶颈与监控", cur.metric);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "MoE 用总参数换容量（占满显存）、用 Top-k 激活参数省前向 FLOPs；但跨卡 All-to-All 通信让小 batch decode 易变慢，微调须自埋点盯路由熵防塌缩与静默丢弃。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
