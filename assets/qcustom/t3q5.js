/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Single-Agent vs Multi-Agent topology & token-cost tradeoff using the exact source-cited
 *   Anthropic measurement (Chat 1x, Single-agent ~4x, Multi-agent ~15x tokens; +90.2% quality on
 *   decomposable parallel tasks), plus failure mode when splitting tightly coupled tasks,
 *   grounded in knowledge/full/t3.json["t3q5"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "single",
      shortM: "单Agent基线",
      shortD: "单 Agent + 工具（必先跑基线）",
      tokMult: 4,
      topo: "单主循环 + 共享上下文",
      obs: "链路短·易调试·低延迟",
      fit: "任务耦合 / 延迟敏感 / 多数常态任务",
      warn: false,
      descD: "多 Agent 是架构选择而非默认答案：先用单 Agent 跑出基线，否则根本无法证明多出来的复杂度换到了什么收益。",
      descM1: "多数任务用单 Agent 加工具即可完成，链路短易调；",
      descM2: "拆多 Agent 前必先跑单 Agent 基线对照。"
    },
    {
      id: "super",
      shortM: "中心调度并行",
      shortD: "Supervisor 中心调度（可分解并行）",
      tokMult: 15,
      topo: "Orchestrator 拆任务 → 子 Agent 并行 → 契约汇总",
      obs: "控制清晰可观测（汇总按契约验齐）",
      fit: "上下文装不下、子任务契约清晰且可真正并行",
      warn: false,
      descD: "子任务独立且输入输出契约清晰时，上下文互不污染且并行提质（Anthropic 实测质量高约 90.2%，token 约聊天 15×）。",
      descM1: "子任务契约清晰且可并行时多 Agent 收益显著，",
      descM2: "Anthropic 实测质量高约 90.2%，token 约聊天 15×。"
    },
    {
      id: "handoff",
      shortM: "Handoff移交",
      shortD: "Handoff 控制权整体移交（难观测）",
      tokMult: 12,
      topo: "Agent A 整体交棒给 Agent B 后退出",
      obs: "链路难回溯（出错难查谁做的决定）",
      fit: "须配外部黑板/文件状态与明确终止条件",
      warn: true,
      descD: "Handoff 把控制权整体移交且原 Agent 退出，出错后很难回溯决策归属；必须配共享外部状态、超时与终止条件。",
      descM1: "Handoff 整体移交控制权后原 Agent 退出，",
      descM2: "链路难回溯，须配外部黑板与明确终止条件。"
    },
    {
      id: "coupled",
      shortM: "高耦合硬拆崩",
      shortD: "误区：把强耦合任务硬拆给多 Agent",
      tokMult: 15,
      topo: "反复搬运共享上下文 + 状态不同步",
      obs: "早期错误被下游当事实放大·互相等待超时",
      fit: "比单 Agent 更慢、更贵、更难调（负收益!）",
      warn: true,
      descD: "任务强耦合且依赖隐式状态时硬拆，每个 Agent 都要重读共享上下文、协调成本盖过并行收益，最终又慢又贵还易卡死。",
      descM1: "强耦合任务硬拆会让每个 Agent 重复读上下文，",
      descM2: "协调与搬运成本盖过并行收益，反比单 Agent 慢。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Supervisor parallel with cited Anthropic numbers
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种架构/场景（或 Tab + 方向键）：对比单 Agent 基线与多 Agent 拓扑的 Token 倍数、可观测性与适用前提。";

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

    svg = k.svgBox("多 Agent 架构权衡：何时拆分、拓扑选择与 Token 代价");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "单 Agent 与多 Agent 拓扑及 Token 消耗倍数对照交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "多 Agent：先跑单 Agent 基线" : "多 Agent 架构权衡：可分解性前提 × 拓扑选择 × Token 消耗倍数", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种场景（含 Anthropic 实测 1×/4×/15×）" : "点下方 4 种架构，对比 Anthropic 实测 Token 倍数（聊天 1× / 单 Agent 4× / 多 Agent 15×）", 11.5, {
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

    var bars = [
      { id: "chat", name: "普通聊天", mult: 1 },
      { id: "single", name: "单 Agent", mult: 4 },
      { id: "multi", name: "多 Agent", mult: 15 }
    ];

    if (!mob) {
      // Left: Anthropic cited Token multiplier bars (0 to 16x honest baseline)
      T(28, pY + 23, "Token 消耗对比（Anthropic 实测基线）", 12, { fill: INK, "font-weight": "700" });
      var bL = 104, bW = 196;
      bars.forEach(function (b, bi) {
        var by = pY + 46 + bi * 46;
        var active = (cur.id === "single" && b.id === "single") || (cur.id !== "single" && b.id === "multi");
        var col = active ? mainCol : "rgba(100,116,139,0.45)";
        T(28, by + 15, b.name, 12, { fill: active ? mainCol : INK, "font-weight": active ? "700" : "500" });
        S("rect", { x: bL, y: by, width: bW, height: 22, rx: 3, fill: "rgba(100,116,139,0.10)" });
        S("rect", { x: bL, y: by, width: Math.max(8, bW * (b.mult / 16)), height: 22, rx: 3, fill: col });
        T(bL + bW + 8, by + 15, "≈ " + b.mult + "×", 11.5, { fill: active ? mainCol : MUTE, "font-weight": active ? "700" : "400" });
      });
      T(28, pY + 196, "估算公式：Agent数 × 单轮数 × 上下文 + 汇总重读", 11.5, { fill: MUTE });

      S("line", { x1: 362, y1: pY + 14, x2: 362, y2: pY + pH - 14, stroke: RULE, "stroke-width": 1 });

      var rx = 376, rw = W - 28 - rx;
      T(rx, pY + 23, "当前架构：" + cur.shortM, 12, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "拓扑结构", v: cur.topo },
        { k: "观测/风险", v: cur.obs },
        { k: "适用前提", v: cur.fit }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 42 + ri * 54;
        S("rect", { x: rx, y: ry, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 2 ? mainCol : RULE });
        T(rx + 10, ry + 18, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, ry + 36, r.v, 11.5, { fill: ri === 2 ? mainCol : INK, "font-weight": "600" });
      });
    } else {
      T(26, pY + 21, "Token 消耗倍数（Anthropic 实测）", 12, { fill: INK, "font-weight": "700" });
      var mbL = 94, mbW = W - 168;
      bars.forEach(function (b, bi) {
        var by = pY + 34 + bi * 28;
        var active = (cur.id === "single" && b.id === "single") || (cur.id !== "single" && b.id === "multi");
        var col = active ? mainCol : "rgba(100,116,139,0.45)";
        T(26, by + 13, b.name, 11.5, { fill: active ? mainCol : INK, "font-weight": active ? "700" : "500" });
        S("rect", { x: mbL, y: by, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.10)" });
        S("rect", { x: mbL, y: by, width: Math.max(8, mbW * (b.mult / 16)), height: 16, rx: 3, fill: col });
        T(mbL + mbW + 8, by + 13, "≈" + b.mult + "×", 11.5, { fill: active ? mainCol : MUTE, "font-weight": active ? "700" : "400" });
      });

      var mRows = [
        { k: "拓扑", v: cur.topo },
        { k: "观测", v: cur.obs },
        { k: "前提", v: cur.fit }
      ];
      mRows.forEach(function (mr, mi) {
        var my = pY + 128 + mi * 40;
        S("rect", { x: 26, y: my, width: W - 52, height: 32, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mi === 2 ? mainCol : RULE });
        T(34, my + 20, mr.k + "：" + mr.v.slice(0, 20), 11.5, { fill: mi === 2 ? mainCol : INK, "font-weight": mi === 2 ? "700" : "500" });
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
      T(28, rY + 23, "核心原则：收益取决于任务可分解性与并行度，工程须配显式契约、黑板状态与每 Agent 预算超时", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "汇总防坑：不能只拼文本，须按契约校验子任务产出是否齐全；缺少终止条件会导致互相等待卡死。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "当前：" + cur.shortM + "（约聊天 " + cur.tokMult + "× token）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "工程必配显式任务契约、外部黑板与预算超时。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("相对聊天 Token 消耗", "约 " + cur.tokMult + "×（单 Agent ≈4× / 多 Agent ≈15×）");
    k.addStat("可观测性与风险", cur.obs);
    k.addStat("适用前提", cur.fit);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "先用单 Agent 跑基线；只有当上下文装不下或子任务契约清晰可真正并行时才拆多 Agent，并配外部黑板、预算超时与契约验收防协调崩盘。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
