/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Structured Output (format/constrained decoding, no side effects) vs Function Calling
 *   (control flow, call_id pairing, host semantic/ACL checks) + combined pipeline,
 *   grounded in knowledge/full/t3.json["t3q2"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "struct",
      shortM: "结构化输出",
      shortD: "结构化输出（纯格式问题·无副作用）",
      nature: "输出形状约束（单轮 JSON Schema）",
      sideEffect: "无副作用（失败可安全重试）",
      check: "约束解码保语法 + 业务查枚举/日期/范围",
      turns: "1 轮往返",
      warn: false,
      descD: "结构化输出只管回复形状，靠约束解码保证 JSON 语法天然合法，不执行外部动作；但 schema 过复杂可能降低表达质量。",
      descM1: "结构化输出靠约束解码保 JSON 语法合法，",
      descM2: "无外部副作用，但业务层仍须校验范围与枚举。"
    },
    {
      id: "func",
      shortM: "函数调用协议",
      shortD: "函数调用（控制流 + call_id 配对）",
      nature: "控制流请求（模型发起→宿主执行→回传）",
      sideEffect: "写工具会改外部状态（读工具无副作用）",
      check: "按 call_id 严格配对并行结果 + 宿主权限校验",
      turns: "多轮往返（支持并行）",
      warn: false,
      descD: "函数调用是控制流：模型返回 tool_calls 数组（含 id/名/参），宿主执行并带同 id 回传，配错 id 会把 A 结果当 B 导致反结论。",
      descM1: "函数调用是控制流，须带同 call_id 回传结果；",
      descM2: "并行调用配错 id 会让模型在错误前提下推理。"
    },
    {
      id: "trap",
      shortM: "合法≠业务正确",
      shortD: "误区：通过 JSON Schema 就直接执行写操作",
      nature: "类型合法但值荒谬（如不存在的订单号）",
      sideEffect: "高危：直接写入脏数据且难以追溯",
      check: "宿主必须校验资源存在性、权限与交叉字段",
      turns: "直接执行将酿生产事故",
      warn: true,
      descD: "Schema 只保形状不保含义！模型给出格式合法但根本不存在的订单号或越权金额，跳过宿主语义与权限校验就会写脏数据。",
      descM1: "JSON Schema 只保字段类型合法，不保业务正确！",
      descM2: "写操作执行前宿主必须验资源存在性与权限。"
    },
    {
      id: "combo",
      shortM: "二者组合最佳",
      shortD: "生产常态：先函数调用取数 → 再结构化定稿",
      nature: "两阶段协同（无需维护两套提示词）",
      sideEffect: "取数与定稿解耦，既能查数又能稳定入库",
      check: "前半段走宿主校验控制流，末轮走 Schema 定稿",
      turns: "先 N 轮取数 → 末轮结构化",
      warn: false,
      descD: "不必二选一：先用函数调用让模型决定查哪些外部系统并验权取数，最后一步用结构化输出定稿入库，各展所长。",
      descM1: "先用函数调用安全取数，末轮再用结构化定稿，",
      descM2: "兼得控制流能力与稳定可解析的入库格式。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种模式（或 Tab + 方向键）：区分“输出格式”与“控制流”，看 call_id 配对、宿主语义校验与组合用法。";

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

    svg = k.svgBox("结构化输出 vs 函数调用：格式约束与控制流协议对比");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "结构化输出与函数调用语义及可靠性边界对比交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "结构化输出 vs 函数调用" : "结构化输出（格式）vs 函数调用（控制流）：协议、校验与组合（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种模式，看副作用、call_id 与业务校验" : "点下方 4 种模式，区分约束解码格式、多轮控制流配对与宿主语义/权限防线", 11.5, {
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
      // Top schematic flow strip
      var nodes = cur.id === "struct"
        ? ["模型约束解码", "JSON Schema 校验", "业务范围/枚举校验", "直接入库/展示"]
        : (cur.id === "func"
          ? ["模型发 tool_calls[id]", "宿主语义+权限校验", "执行外部读写工具", "带同 id 回传继续"]
          : (cur.id === "trap"
            ? ["JSON 语法合法 ✓", "跳过宿主语义校验 ✗", "不存在订单号写入!", "脏数据难追溯 ✗"]
            : ["轮 1：函数调用取数", "宿主验权+同 id 回传", "末轮：约束解码定稿", "稳定 Schema 入库 ✓"]));
      var nw = 148, ng = 22;
      nodes.forEach(function (nd, ni) {
        var nx = 28 + ni * (nw + ng), ny = pY + 22;
        var bad = cur.warn && ni >= 1;
        var nCol = bad ? BROWN : BP;
        S("rect", {
          x: nx, y: ny, width: nw, height: 48, rx: 5,
          fill: bad ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.08)",
          stroke: nCol, "stroke-width": 1.3, "stroke-dasharray": bad && ni === 1 ? "4 3" : "none"
        });
        T(nx + nw / 2, ny + 29, nd, 11.5, { "text-anchor": "middle", fill: nCol, "font-weight": "700" });
        if (ni < 3) {
          S("line", { x1: nx + nw + 3, y1: ny + 24, x2: nx + nw + ng - 5, y2: ny + 24, stroke: nCol, "stroke-width": 1.5 });
          S("polygon", { points: (nx + nw + ng - 3) + "," + (ny + 24) + " " + (nx + nw + ng - 9) + "," + (ny + 20) + " " + (nx + nw + ng - 9) + "," + (ny + 28), fill: nCol });
        }
      });

      // 3 structured comparison rows
      var specs = [
        { k: "核心定位", v: cur.nature },
        { k: "副作用与风险", v: cur.sideEffect },
        { k: "必做校验防线", v: cur.check }
      ];
      specs.forEach(function (sp, si) {
        var sy = pY + 88 + si * 40;
        S("rect", { x: 28, y: sy, width: W - 56, height: 32, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: si === 2 ? mainCol : RULE });
        T(38, sy + 20, sp.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(142, sy + 20, sp.v, 12, { fill: si === 2 ? mainCol : INK, "font-weight": si === 2 ? "700" : "600" });
      });
    } else {
      T(26, pY + 21, cur.shortD.slice(0, 22), 12, { fill: mainCol, "font-weight": "700" });
      var mSpecs = [
        { k: "定位", v: cur.nature },
        { k: "副作用", v: cur.sideEffect },
        { k: "防线", v: cur.check },
        { k: "往返", v: cur.turns }
      ];
      mSpecs.forEach(function (sp, si) {
        var sy = pY + 34 + si * 54;
        S("rect", { x: 26, y: sy, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: si === 2 ? mainCol : RULE });
        T(34, sy + 18, sp.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, sy + 37, sp.v.slice(0, 24), 11.5, { fill: si === 2 ? mainCol : INK, "font-weight": "600" });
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
      T(28, rY + 23, "核心区分：结构化输出解决“长什么样”，函数调用解决“做什么并回传继续”", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "质量提示：复杂 schema 约束解码可能损伤表达，可先自由生成再抽取字段，或拆简 schema。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "本质：一个是格式约束，一个是控制流", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "复杂 schema 可先自由生成再抽取，防压低质量。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("协议语义与往返", cur.turns + " · " + cur.nature.split("（")[0]);
    k.addStat("副作用边界", cur.sideEffect);
    k.addStat("宿主必做校验", cur.check);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "结构化输出保格式且无副作用，函数调用是带 call_id 配对的控制流；JSON Schema 合法绝不等于业务正确，写操作前宿主必须做语义与权限校验。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
