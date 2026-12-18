/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: ReAct 3-beat loop (Thought -> Action -> Observation) vs pure CoT drift,
 *   showing context-window fill under untrimmed vs trimmed/pointer observations and loop convergence,
 *   grounded in knowledge/full/t3.json["t3q0"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q0"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic context window segments summing to <= 100%: [System+Goal, Thought+Calls, Observations]
  var MODES = [
    {
      id: "cot",
      shortM: "纯CoT无工具",
      shortD: "纯 CoT（无外部观察校验）",
      extCheck: false,
      segs: [20, 48, 0], // % of window
      status: "内部自洽，猜测易被写成事实",
      loopNote: "无工具调用：纯推理题省延迟，遇事实题易幻觉",
      warn: true,
      descD: "纯 CoT 只在参数内部推理，越想越长越容易把猜测当事实；适合纯推理题，缺外部校验时无法推翻错误前提。",
      descM1: "纯 CoT 仅靠内部自洽，无外部数据校验，",
      descM2: "遇外部事实题容易越想越长把猜测写成事实。"
    },
    {
      id: "react",
      shortM: "ReAct三拍闭环",
      shortD: "原生 Function Calling 三拍闭环",
      extCheck: true,
      segs: [20, 22, 24],
      status: "观察推翻中间错，每步可审计复现",
      loopNote: "协议化工具调用：支持 call_id 配对、并行与权限校验",
      warn: false,
      descD: "思考→行动→观察让外部结果改写后续推理，中间结论可被数据推翻；现代实现走原生 function calling 而非文本解析。",
      descM1: "观察结果回填改写后续推理，形成外部校验闭环，",
      descM2: "现代用原生 function calling 取代脆弱文本解析。"
    },
    {
      id: "bloat",
      shortM: "观察撑爆窗口",
      shortD: "痛点：原始长观察直接塞满上下文",
      extCheck: true,
      segs: [12, 16, 72],
      status: "窗口占满！原始指令被挤到边缘稀释",
      loopNote: "典型表现：方向对却漏掉用户明确约束，噪声被当事实",
      warn: true,
      descD: "几轮长文档与原始日志回传就会撑爆窗口、稀释注意力，导致模型忽略系统约束或把观察噪声当成事实。",
      descM1: "原始长日志几轮即撑爆上下文窗口、稀释指令，",
      descM2: "导致漏掉用户约束或把返回噪声误当成事实。"
    },
    {
      id: "trim",
      shortM: "裁剪+指针+收敛",
      shortD: "工程稳态：字段裁剪 + 摘要指针 + 收敛限",
      extCheck: true,
      segs: [20, 20, 18],
      status: "仅回传关键字段+摘要，原文留指针按需读",
      loopNote: "步数上限 + 重复动作检测 + 显式结束动作防死循环",
      warn: false,
      descD: "只回传必需字段并配摘要与外部存储指针，兼顾上下文余量与可追溯性；同时检测重复调用与过度行动保收敛。",
      descM1: "回传关键字段加摘要、原文留指针按需回读，",
      descM2: "配步数上限与重复动作检测防不收敛死循环。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种执行状态（或 Tab + 方向键）：对比纯 CoT 与 ReAct 闭环、观察撑爆上下文以及字段裁剪收敛方案。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
      cr.setAttribute("data-author", "gemini");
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

    svg = k.svgBox("ReAct 循环：思考→行动→观察三拍闭环与上下文裁剪");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "ReAct 三拍循环与上下文占用对比交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var usedPct = cur.segs[0] + cur.segs[1] + cur.segs[2];
    var freePct = Math.max(0, 100 - usedPct);
    btnEls = [];

    T(16, 24, mob ? "ReAct：外部反馈闭环与观察裁剪" : "ReAct 三拍闭环（思考→行动→观察）vs 纯 CoT 与上下文裁剪（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种状态，看外部校验与上下文窗口占用" : "点下方 4 种运行形态，比较外部事实推翻能力与观察回填对上下文窗口的挤压", 11.5, {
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
          fill: on ? (m.warn ? "var(--svg-tint-brown)" : "var(--svg-tint-blue-hi)") : "var(--bg)",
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
          fill: on ? (m.warn ? "var(--svg-tint-brown)" : "var(--svg-tint-blue-hi)") : "var(--bg)",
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

    // Top half inside panel: 3-beat loop boxes
    var steps = [
      { t: "① 思考 Thought", s: "写计划与待验假设", active: true },
      { t: "② 行动 Action", s: cur.extCheck ? "原生函数调用+参数" : "跳过（无工具）", active: cur.extCheck },
      { t: "③ 观察 Obs", s: cur.extCheck ? (cur.id === "bloat" ? "原始长日志回填!" : (cur.id === "trim" ? "裁剪字段+摘要指针" : "宿主回传外部事实")) : "缺失（无外部推翻）", active: cur.extCheck }
    ];

    if (!mob) {
      var sw = 196, sg = 32;
      steps.forEach(function (st, si) {
        var sx = 28 + si * (sw + sg), sy = pY + 20;
        var stCol = !st.active ? BROWN : (si === 2 && cur.id === "bloat" ? BROWN : BP);
        S("rect", {
          x: sx, y: sy, width: sw, height: 64, rx: 5,
          fill: st.active ? (si === 2 && cur.id === "bloat" ? "var(--svg-tint-brown-hi)" : "var(--svg-tint-blue)") : "var(--svg-tint-brown)",
          stroke: stCol, "stroke-width": 1.3, "stroke-dasharray": st.active ? "none" : "4 3"
        });
        T(sx + sw / 2, sy + 24, st.t, 12, { "text-anchor": "middle", fill: stCol, "font-weight": "700" });
        T(sx + sw / 2, sy + 48, st.s, 11.5, { "text-anchor": "middle", fill: INK });
        if (si < 2) {
          S("line", { x1: sx + sw + 4, y1: sy + 32, x2: sx + sw + sg - 6, y2: sy + 32, stroke: stCol, "stroke-width": 1.5 });
          S("polygon", { points: (sx + sw + sg - 4) + "," + (sy + 32) + " " + (sx + sw + sg - 11) + "," + (sy + 28) + " " + (sx + sw + sg - 11) + "," + (sy + 36), fill: stCol });
        }
      });

      // Context window stacked bar
      T(28, pY + 114, "上下文窗口占用示意（已占 " + usedPct + "% ｜ 剩余空间 " + freePct + "%）", 12, { fill: INK, "font-weight": "700" });
      var bx = 28, bw = W - 56, by = pY + 126, bh = 30;
      S("rect", { x: bx, y: by, width: bw, height: bh, rx: 4, fill: "var(--svg-tint-neutral)", stroke: RULE });
      var fills = ["var(--svg-bar-slate-strong)", "var(--svg-bar-blue-strong)", cur.id === "bloat" ? BROWN : "var(--svg-bar-blue-mid)"];
      var names = ["指令", "思考/调用", "观察返回"];
      var cx = bx;
      cur.segs.forEach(function (pct, si) {
        if (pct <= 0) return;
        var w = (pct / 100) * bw;
        S("rect", { x: cx, y: by, width: Math.max(2, w - 1), height: bh, rx: 2, fill: fills[si] });
        if (w >= 64) {
          T(cx + w / 2, by + 19, names[si] + " " + pct + "%", 11.5, { "text-anchor": "middle", fill: (si === 2 && cur.id !== "bloat") ? INK : "var(--on-accent)", "font-weight": "700" });
        }
        cx += w;
      });
      T(28, pY + 184, "状态：" + cur.status + "   ｜   " + cur.loopNote, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      steps.forEach(function (st, si) {
        var sy = pY + 14 + si * 42;
        var stCol = !st.active ? BROWN : (si === 2 && cur.id === "bloat" ? BROWN : BP);
        S("rect", {
          x: 26, y: sy, width: W - 52, height: 34, rx: 4,
          fill: st.active ? (si === 2 && cur.id === "bloat" ? "var(--svg-tint-brown-hi)" : "var(--svg-tint-blue)") : "var(--svg-tint-brown)",
          stroke: stCol, "stroke-width": 1.2, "stroke-dasharray": st.active ? "none" : "4 3"
        });
        T(34, sy + 21, st.t, 11.5, { fill: stCol, "font-weight": "700" });
        T(W - 34, sy + 21, st.s, 11.5, { "text-anchor": "end", fill: INK });
      });

      T(26, pY + 158, "上下文占用示意（已占 " + usedPct + "%，余 " + freePct + "%）", 11.5, { fill: INK, "font-weight": "700" });
      var mbx = 26, mbw = W - 52, mby = pY + 168, mbh = 26;
      S("rect", { x: mbx, y: mby, width: mbw, height: mbh, rx: 4, fill: "var(--svg-tint-neutral)", stroke: RULE });
      var mFills = ["var(--svg-bar-slate-strong)", "var(--svg-bar-blue-strong)", cur.id === "bloat" ? BROWN : "var(--svg-bar-blue-mid)"];
      var mcx = mbx;
      cur.segs.forEach(function (pct, si) {
        if (pct <= 0) return;
        var w = (pct / 100) * mbw;
        S("rect", { x: mcx, y: mby, width: Math.max(2, w - 1), height: mbh, rx: 2, fill: mFills[si] });
        if (w >= 46) T(mcx + w / 2, mby + 17, pct + "%", 11.5, { "text-anchor": "middle", fill: (si === 2 && cur.id !== "bloat") ? INK : "var(--on-accent)", "font-weight": "700" });
        mcx += w;
      });
      T(26, pY + 216, "状态：" + cur.status.slice(0, 21), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 239, "灰=指令 · 深蓝=思考 · 浅蓝/棕=观察返回", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "当前形态：" + cur.shortD + "（外部事实校验：" + (cur.extCheck ? "开启" : "无") + "）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "故障分诊：选错工具改工具描述，过度行动改决策规则，停滞不收敛则设重复检测与显式结束动作。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "外部校验：" + (cur.extCheck ? "开启" : "无") + " ｜ 剩余窗口 " + freePct + "%", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "选错工具改描述，过度行动改决策规则。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("外部数据校验闭环", cur.extCheck ? "已接入工具观察（可推翻错假设）" : "无（仅参数内自洽）");
    k.addStat("上下文占用 / 余量（示意）", "已占 " + usedPct + "% / 余 " + freePct + "%");
    k.addStat("典型工程对策", cur.loopNote);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "ReAct 靠“思考→行动→观察”引入外部校验闭环，但须用原生 function calling 替代文本解析、裁剪观察并留外部指针以防撑爆窗口和稀释指令。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
