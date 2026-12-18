/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Agent Loop Termination & Session-Level Budget Guardrails showing 4 hard limits
 *   (steps, tokens, per-tool quota, wall-clock time), explicit externalized subtask checklist,
 *   action+observation fingerprint stall detection, and session-level budget anti-retry-bypass,
 *   grounded in knowledge/full/t3.json["t3q8"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STATES = [
    {
      id: "final",
      shortM: "显式Final结束",
      shortD: "正常收敛：对照子任务清单 → 显式 Final",
      gauges: [50, 42, 40, 35], // % of [Steps, Token, ToolQuota, WallClock]
      tag: "NORMAL_FINAL",
      action: "子任务清单逐条打勾 → 输出最终答案并声明结束",
      warn: false,
      descD: "步数与时间上限能停住循环，但不能替代显式 final 状态和外部化子任务清单；清单未覆盖全就不许宣布结束。",
      descM1: "硬上限只能兜底停机，不能替代显式 final 状态，",
      descM2: "须对照外部子任务清单逐条打勾才允许结束。"
    },
    {
      id: "stall",
      shortM: "无进展停滞拦截",
      shortD: "停滞：动作/观察指纹连续重复（立即止损）",
      gauges: [60, 58, 100, 50],
      tag: "STALL_DETECTED",
      action: "指纹重复即停 → 换策略或升级人工（切勿硬加步数!）",
      warn: true,
      descD: "比较连续步骤的动作+观察指纹或子目标推进声明；重复即停并换策略/升人工，继续加步数只会把同一失败重复烧光预算。",
      descM1: "连续动作与观察指纹重复即判无进展停滞，",
      descM2: "应立刻换策略或升人工，硬加步数只会白烧预算。"
    },
    {
      id: "retry",
      shortM: "会话总额防绕过",
      shortD: "预算击穿：单次合规但重试/子调用把会话打爆",
      gauges: [70, 100, 80, 75],
      tag: "SESSION_BUDGET_HIT",
      action: "会话总额触线 → 降级便宜模型或返回已有部分结果",
      warn: true,
      descD: "按单次模型调用限额会被重试和子调用轻松绕过！必须设会话级总额 + 单请求上限 + 子任务预留配额，超限优雅降级。",
      descM1: "只限单次调用会被重试与多轮子调用轻易绕过！",
      descM2: "须按会话总额控预算，超限降级或返部分结果。"
    },
    {
      id: "premature",
      shortM: "防提前盲目结束",
      shortD: "过早收敛：缺证据却编完结（反面故障）",
      gauges: [25, 22, 20, 18],
      tag: "INCOMPLETE_GUARD",
      action: "外部清单未齐 → 拦住伪完结，改输出部分结果+待办",
      warn: true,
      descD: "另一端故障是没查完就宣布完成或编答案；完成判据必须外部化，缺证据时强制输出“已有部分结果 + 剩余待办清单”。",
      descM1: "缺证据时不能让模型硬编完结，须防过早收敛；",
      descM2: "外部清单未齐时强制输出部分结果加待办清单。"
    }
  ];

  var METERS = ["步数上限", "Token 预算", "单工具配额", "墙钟时间"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Stall detection
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种运行终止态（或 Tab + 方向键）：联动 4 类硬上限、动作观察指纹停滞检测、会话级预算与外部子任务清单。";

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

    svg = k.svgBox("Agent 循环终止与预算控制：四类硬上限、停滞检测与会话总额");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 循环终止与四维预算控制仪表交互图");

    var cur = STATES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitCount = cur.gauges.filter(function (g) { return g >= 100; }).length;
    btnEls = [];

    T(16, 24, mob ? "循环终止：四硬限 + 停滞 + 清单" : "Agent 循环终止与预算控制：4 类硬上限 × 停滞指纹 × 外部化完成判据（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种终止态，看预算触线与优雅返回机制" : "点下方 4 种运行终止态，观察四维预算进度、终止日志标签与防“半截任务”降级处置", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STATES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-state": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STATES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STATES.length - 1) % STATES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STATES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-state": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STATES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STATES.length - 1) % STATES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Left: 4 hard-limit gauges
      T(28, pY + 24, "四类独立硬上限（任一触发即终止并带标签）", 12, { fill: INK, "font-weight": "700" });
      var bL = 114, bW = 200;
      METERS.forEach(function (mt, mi) {
        var val = cur.gauges[mi];
        var my = pY + 44 + mi * 38;
        var hit = val >= 100;
        T(28, my + 15, mt, 11.5, { fill: hit ? BROWN : INK, "font-weight": hit ? "700" : "500" });
        S("rect", { x: bL, y: my, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
        S("rect", { x: bL, y: my, width: bW * (val / 100), height: 20, rx: 3, fill: hit ? BROWN : BP, opacity: hit ? "0.9" : "0.72" });
        T(bL + bW + 10, my + 15, hit ? "100% 触线!" : val + "%", 11.5, { fill: hit ? BROWN : MUTE, "font-weight": hit ? "700" : "500" });
      });

      S("line", { x1: 396, y1: pY + 14, x2: 396, y2: pY + pH - 14, stroke: RULE, "stroke-width": 1 });

      // Right: Termination state & externalized checklist
      var rx = 410, rw = W - 28 - rx;
      T(rx, pY + 24, "终止日志分类标签：" + cur.tag, 12, { fill: mainCol, "font-weight": "700" });

      var checks = [
        { k: "外部子任务清单", v: cur.id === "final" ? "3/3 已覆盖 ✓" : (cur.id === "premature" ? "仅 1/3 覆盖（拦住伪完结!）" : "未全覆盖（返回部分+待办）") },
        { k: "动作/观察指纹", v: cur.id === "stall" ? "连续 2 步指纹相同（停滞!）" : "无重复指纹（正常推进）" },
        { k: "优雅降级/处置", v: cur.action.split("→")[1] || cur.action }
      ];
      checks.forEach(function (ck, ci) {
        var cy = pY + 42 + ci * 52;
        S("rect", { x: rx, y: cy, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 2 ? mainCol : RULE });
        T(rx + 10, cy + 17, ck.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, cy + 35, ck.v.trim(), 11.5, { fill: ci === 2 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "四类硬上限进度（示意 · 触线即止）", 12, { fill: INK, "font-weight": "700" });
      var mbL = 100, mbW = W - 180;
      METERS.forEach(function (mt, mi) {
        var val = cur.gauges[mi];
        var my = pY + 34 + mi * 30;
        var hit = val >= 100;
        T(26, my + 14, mt, 11.5, { fill: hit ? BROWN : INK, "font-weight": hit ? "700" : "500" });
        S("rect", { x: mbL, y: my, width: mbW, height: 18, rx: 3, fill: "rgba(100,116,139,0.12)" });
        S("rect", { x: mbL, y: my, width: mbW * (val / 100), height: 18, rx: 3, fill: hit ? BROWN : BP, opacity: hit ? "0.9" : "0.75" });
        T(mbL + mbW + 8, my + 14, hit ? "触线!" : val + "%", 11.5, { fill: hit ? BROWN : MUTE, "font-weight": hit ? "700" : "500" });
      });

      S("rect", {
        x: 26, y: pY + 164, width: W - 52, height: 78, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.08)",
        stroke: mainCol, "stroke-width": 1.1
      });
      T(34, pY + 185, "终止标签：" + cur.tag, 11.5, { fill: mainCol, "font-weight": "700" });
      T(34, pY + 208, cur.action.slice(0, 23), 11.5, { fill: INK, "font-weight": "600" });
      T(34, pY + 230, cur.action.slice(23), 11.5, { fill: INK });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "处置：" + cur.action, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "复盘前提：终止原因必须分类统计，才能分清是“任务太难”还是“循环 Bug”，避免每次都只会盲调提示。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "触线项数：" + hitCount + "/4 ｜ 标签 " + cur.tag, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "终止日志须带分类标签以区分难度与 Bug。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("触线硬上限项数", hitCount + " / 4 类（步数/Token/配额/时间）");
    k.addStat("终止分类标签", cur.tag);
    k.addStat("兜底与降级处置", cur.action);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "只设最大步数挡不住重试绕过与死循环：须设步数/Token/工具配额/墙钟时间四类会话级硬上限、指纹停滞检测与外部化子任务完成清单，超限降级返回部分结果。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
