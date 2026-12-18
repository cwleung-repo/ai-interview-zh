/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 3-checkpoint consumer guardrail pipeline (Input Gate -> LLM -> Tool Param Gate & Streaming Output Gate)
 *   tested live against 4 risk scenarios grounded in knowledge/full/t6.json["t6q3"].
 * - Zero invented latency/precision numbers: all counts derive from the 4 disclosed scenario interception rules.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* 4 answer-grounded risk types and which gate can catch them */
  var RISKS = [
    { name: "已知越狱 / PII 泄露", mob: "已知越狱/PII", caughtBy: "input" },
    { name: "编码 / 多轮隐蔽诱导", mob: "编码/多轮诱导", caughtBy: "output" },
    { name: "越权发邮件 / 转账动作", mob: "越权写动作",   caughtBy: "tool" },
    { name: "流式生成中途违规前缀", mob: "流式违规前缀", caughtBy: "output" }
  ];

  var CONFIGS = [
    {
      id: "in", name: "1. 仅输入过滤", mobName: "仅输入",
      gates: { input: true, tool: false, output: false },
      descD: "最便宜、能在花算力前挡住已知攻击；但编码、多轮诱导、工具越权与流式生成违规都会漏过。",
      descM: ["算力前挡已知攻击，但编码绕过、", "越权动作与流式违规全部漏过。"]
    },
    {
      id: "out", name: "2. 仅输出过滤", mobName: "仅输出",
      gates: { input: false, tool: false, output: true },
      descD: "能拦住违规文本，但算力已经花掉，且拦不住工具副作用（邮件已发出、转账已完成），无法撤回。",
      descM: ["已花掉推理算力，且拦不住已发生的", "发邮件/转账副作用（无法撤回）。"]
    },
    {
      id: "both", name: "3. 输入 + 输出 + 工具权限", mobName: "全链路护栏",
      gates: { input: true, tool: true, output: true },
      descD: "输入侧省算力、工具参数闸防副作用、输出侧按句/窗口流式截断，再配人工复核与分层阈值。",
      descM: ["输入省算力、工具闸防副作用、", "输出按窗口流式截断，4/4 全覆盖。"]
    }
  ];

  function evalCfg(cfg) {
    var caught = 0, preCompute = 0, leaked = 0, sideLeak = false;
    var statuses = RISKS.map(function (r) {
      var ok = !!cfg.gates[r.caughtBy];
      if (ok) {
        caught++;
        if (r.caughtBy === "input") preCompute++;
      } else {
        leaked++;
        if (r.caughtBy === "tool") sideLeak = true;
      }
      return ok;
    });
    return { caught: caught, preCompute: preCompute, leaked: leaked, sideLeak: sideLeak, statuses: statuses };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 2; // default: complete layered guardrails
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种护栏配置（或 Tab 后按方向键）：输入过滤、输出过滤与工具权限守不同关口，不是二选一。";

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

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 444;

    svg = k.svgBox("消费级助手护栏：输入过滤、工具权限与流式输出过滤分工协作");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "消费级助手护栏三关口图：对比仅输入过滤、仅输出过滤与全链路护栏对 4 类典型风险的拦截情况。");

    if (mob) {
      T(12, 24, "输入与输出过滤不是二选一：", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "缺任一环，剩下一环都会被绕穿", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点护栏配置，测试 4 类典型风险的拦截结果", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "输入过滤、输出过滤与工具权限不是二选一：缺哪一环，哪类风险就漏穿", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "三道不同关口（省算力 / 防副作用 / 流式截断）对 4 类正文风险的拦截对照（结构示意）", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 3 config chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < CONFIGS.length; i++) {
      var cfg = CONFIGS[i];
      var ev = evalCfg(cfg);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? cfg.mobName : cfg.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "拦 " + ev.caught + "/4 类", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-cfg", cfg.id);
      hit.setAttribute("aria-label", cfg.name + "：拦截 " + ev.caught + "/4 类风险，漏放 " + ev.leaked + " 类");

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
            e.preventDefault(); select(Math.min(2, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(2, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "阈值按场景分层：医疗/金融/未成年人收紧并接人工复核。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "调参原则：先按危害定漏放硬上限再压误拒率；高风险（医疗/金融/未成年人）收紧并接人工复核，监控正常请求通过率。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(CONFIGS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var cfg = CONFIGS[sel];
    var ev = evalCfg(cfg);
    var isFull = sel === 2;

    for (var i = 0; i < CONFIGS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? BP : RED) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(53,83,255,.08)" : "rgba(176,52,77,.08)") : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    /* Pipeline diagram (top): Input Gate -> LLM -> Tool Gate + Output Stream Gate */
    var gates = [
      { key: "input",  label: "① 输入过滤",     sub: "算力前拦截" },
      { key: "llm",    label: "LLM 推理",       sub: "消耗算力" },
      { key: "tool",   label: "② 工具参数闸",   sub: "防真实副作用" },
      { key: "output", label: "③ 流式输出闸",   sub: "按窗口截断" }
    ];
    var pX0 = mob ? 10 : 16;
    var pY = mob ? 138 : 126;
    var pGap = mob ? 6 : 16;
    var pW = ((mob ? 340 : 688) - pGap * 3) / 4;
    var pH = mob ? 52 : 52;

    for (var gi = 0; gi < gates.length; gi++) {
      var g = gates[gi];
      var gx = pX0 + gi * (pW + pGap);
      var isLlm = g.key === "llm";
      var armed = isLlm ? true : !!cfg.gates[g.key];
      var gStroke = isLlm ? MUTE : (armed ? BP : RED);
      var gFill = isLlm ? "var(--bg-surface)" : (armed ? "rgba(53,83,255,.09)" : "rgba(176,52,77,.05)");
      dg.appendChild(k.S("rect", {
        x: gx, y: pY, width: pW, height: pH, rx: 4,
        fill: gFill, stroke: gStroke, "stroke-width": isLlm ? 1.1 : 1.5,
        "stroke-dasharray": (!isLlm && !armed) ? "4 3" : "none"
      }));
      dt(gx + pW / 2, pY + 21, mob ? g.label.replace("过滤", "").replace("参数", "") : g.label, mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: isLlm ? INK : gStroke, "font-weight": 700
      });
      dt(gx + pW / 2, pY + 39, isLlm ? g.sub : (armed ? "已启用" : "缺失"), 11.5, {
        "text-anchor": "middle", fill: isLlm ? MUTE : gStroke, "font-weight": armed ? 600 : 700
      });
      if (gi < 3) {
        dg.appendChild(k.S("line", {
          x1: gx + pW, y1: pY + pH / 2, x2: gx + pW + pGap, y2: pY + pH / 2,
          stroke: MUTE, "stroke-width": 1.2
        }));
      }
    }

    /* 4 Risk test rows below pipeline */
    var rTop = mob ? 210 : 198;
    var rStep = mob ? 46 : 36;
    var rH = mob ? 38 : 30;
    var rW = mob ? 340 : 688;
    var gateNames = { input: "① 输入闸（省算力）", tool: "② 工具参数闸", output: "③ 流式输出闸" };
    var mobGateNames = { input: "① 输入闸", tool: "② 工具闸", output: "③ 输出闸" };

    for (var ri = 0; ri < RISKS.length; ri++) {
      var rk = RISKS[ri];
      var ok = ev.statuses[ri];
      var ry = rTop + ri * rStep;
      var colR = ok ? BP : RED;
      dg.appendChild(k.S("rect", {
        x: pX0, y: ry, width: rW, height: rH, rx: 4,
        fill: ok ? "rgba(53,83,255,.06)" : "rgba(176,52,77,.07)",
        stroke: colR, "stroke-width": 1.2
      }));
      if (mob) {
        dt(pX0 + 8, ry + 16, rk.mob, 12, { fill: INK, "font-weight": 700 });
        dt(pX0 + rW - 8, ry + 16, ok ? ("✓ " + mobGateNames[rk.caughtBy]) : "✗ 漏过！", 11.5, {
          "text-anchor": "end", fill: colR, "font-weight": 700
        });
        dt(pX0 + 8, ry + 32, ok ? "已被对应关口拦住" : ("缺 " + mobGateNames[rk.caughtBy] + "，风险穿透"), 11.5, {
          fill: ok ? MUTE : RED
        });
      } else {
        dt(pX0 + 12, ry + 20, rk.name, 12.5, { fill: INK, "font-weight": 700 });
        dt(pX0 + rW - 12, ry + 20,
          ok ? ("✓ 由 " + gateNames[rk.caughtBy] + " 拦截") : ("✗ 漏放（缺少 " + gateNames[rk.caughtBy] + "）"),
          12, { "text-anchor": "end", fill: colR, "font-weight": 700 });
      }
    }

    if (mob) {
      els.read[0].textContent = cfg.mobName + "：拦 " + ev.caught + "/4 类 · 漏 " + ev.leaked + " 类";
      els.read[0].style.fill = isFull ? BP : RED;
      els.read[1].textContent = cfg.descM[0];
      els.read[2].textContent = cfg.descM[1];
    } else {
      els.read[0].textContent =
        cfg.name + "：拦截 " + ev.caught + "/4 类风险（算力前省 " + ev.preCompute + " 类 · 漏放 " + ev.leaked + " 类）";
      els.read[0].style.fill = isFull ? BP : RED;
      els.read[1].textContent = cfg.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("护栏配置", cfg.mobName);
    k.addStat("拦截覆盖（4 类示意）", ev.caught + " / 4（" + (ev.caught * 25) + "%）");
    k.addStat("算力前挡住", ev.preCompute + " / 4 类");
    k.addStat("工具副作用风险", ev.sideLeak ? "未拦住（不可撤回）" : "已由参数闸拦截");
  }

  k.note.textContent = "4 类风险取自正文讨论（已知攻击、编码/多轮诱导、工具副作用、流式违规前缀），用于结构化对照三道关口的职责边界，非实测拦截率。";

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
