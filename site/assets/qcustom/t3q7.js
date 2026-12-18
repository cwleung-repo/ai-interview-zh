/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Tool-Call vs Direct-Answer Decision Matrix by data nature (Time-sensitive, Private/Exact,
 *   Common-sense, Ambiguous boundary) tracking Under-calling vs Over-calling error rates separately,
 *   grounded in knowledge/full/t3.json["t3q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var QUERIES = [
    {
      id: "fresh",
      shortM: "时效性数据",
      shortD: "时效性数据（价格 / 库存 / 天气）",
      sample: "“SKU-882 现在还有库存吗？今日售价多少？”",
      shouldCall: true,
      route: "强制先调工具（禁止凭参数记忆直答）",
      errType: "漏调用风险（答出过期假数字）",
      fix: "系统提示硬规则 + 工具触发词 + 强要求标来源",
      warn: true,
      descD: "判断依据不是题难不难而是数据性质：涉及价格、库存、天气等时效信息必须强制先查，不能“先直答错了再补查”。",
      descM1: "价格、库存、天气等时效数据必须强制先查工具，",
      descM2: "不能为了省平均延迟而先凭参数记忆盲答。"
    },
    {
      id: "private",
      shortM: "私有/精确数据",
      shortD: "私有数据 / 精确型号与条款编号",
      sample: "“帮我查订单 #90421 的退款进度与合同第 4.2 条”",
      shouldCall: true,
      route: "强制先调工具（无来源直接判不合格）",
      errType: "漏调用风险（编造用户订单或条款）",
      fix: "清单硬规则（金额/账户/编号必查）+ 来源硬门禁",
      warn: true,
      descD: "私有订单、内部文档与精确型号绝不在预训练参数里；让“无来源直接判不合格”使漏调用的代价对模型可见。",
      descM1: "私有订单、内部文档与精确编号必须调工具，",
      descM2: "要求答案必标来源，让不调用的代价显性可见。"
    },
    {
      id: "common",
      shortM: "常识/定义写作",
      shortD: "常识 / 概念定义 / 润色写作",
      sample: "“用三句话解释 HTTP 幂等性是什么”",
      shouldCall: false,
      route: "直接回答（压住过度调用与无效延迟）",
      errType: "过度调用风险（一句常识查三次撞延迟预算）",
      fix: "反向直答清单 + 工具描述写清“不适用” + 复用已查结果",
      warn: false,
      descD: "同时写清“可直接回答”的反向清单与工具不适用范围，否则模型会把每句常识都送进检索，高频场景瞬间撞延迟预算。",
      descM1: "常识与写作题应直接回答，写清反向清单，",
      descM2: "并单独盯过度调用率，避免简单题连查三次。"
    },
    {
      id: "border",
      shortM: "模糊边界对齐",
      shortD: "模糊边界（同一问题时调时不调）",
      sample: "“今年这款标准支持的最大并发上限是多少？”",
      shouldCall: true,
      route: "可执行清单 + few-shot 固定走同一路径",
      errType: "边界游移（提示与工具描述冲突时模型听描述!）",
      fix: "系统提示与工具描述同步改 + 二分类集分桶测两类错误",
      warn: true,
      descD: "提示与工具描述冲突时模型常听描述，必须两边同步改并用一致 few-shot 固定边界；二分类评估须分开报过度/漏调率。",
      descM1: "提示与工具描述冲突时模型往往听描述，须同步改；",
      descM2: "用二分类集分别盯过度调用率与漏调用率防抵消。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 类问题性质（或 Tab + 方向键）：决定调工具还是直答看数据性质，评估必须分开统计“漏调用”与“过度调用”。";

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

    svg = k.svgBox("工具调用决策：按数据性质分流与过度/漏调双指标");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "何时调用工具与直接回答决策矩阵交互图");

    var cur = QUERIES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "调工具 vs 直答：看数据性质" : "工具调用决策：按 4 类数据性质设硬规则 + 分开统计漏调与过度调用", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 类问题，看应走路径与对应修法" : "点下方 4 类问题，看为什么不能“等模型自己感觉”，以及总准确率为何会掩盖方向性偏差", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      QUERIES.forEach(function (q, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-q": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      QUERIES.forEach(function (q, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-q": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 24, "示例提问：" + cur.sample, 12, { fill: INK, "font-weight": "700" });

      // 2x2 Decision Confusion Matrix on Left + Actionable Fix on Right
      var mx = 28, my = pY + 42, mw = 310, mh = 152;
      S("rect", { x: mx, y: my, width: mw, height: mh, rx: 5, fill: "rgba(100,116,139,0.05)", stroke: RULE });
      T(mx + 12, my + 22, "二分类评测矩阵（切勿合并成一个总准确率）", 11.5, { fill: MUTE, "font-weight": "600" });

      var cells = [
        { x: mx + 12, y: my + 36, t: "该调且已调 ✓", s: "正确检索/取数", on: cur.shouldCall, bad: false },
        { x: mx + 160, y: my + 36, t: "该调却直答 ✗", s: "漏调用（编造高危）", on: cur.shouldCall, bad: true },
        { x: mx + 12, y: my + 92, t: "不该调却调 ✗", s: "过度调用（烧延迟）", on: !cur.shouldCall, bad: true },
        { x: mx + 160, y: my + 92, t: "不该调且直答 ✓", s: "高效直答省成本", on: !cur.shouldCall, bad: false }
      ];
      cells.forEach(function (cl) {
        var cCol = cl.on ? (cl.bad ? BROWN : BP) : RULE;
        S("rect", {
          x: cl.x, y: cl.y, width: 138, height: 46, rx: 4,
          fill: cl.on ? (cl.bad ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: cCol, "stroke-width": cl.on ? 1.5 : 0.9
        });
        T(cl.x + 69, cl.y + 19, cl.t, 11.5, { "text-anchor": "middle", fill: cl.on ? cCol : MUTE, "font-weight": cl.on ? "700" : "400" });
        T(cl.x + 69, cl.y + 37, cl.s, 11.5, { "text-anchor": "middle", fill: cl.on ? INK : MUTE });
      });

      // Right decision details
      var rx = 354, rw = W - 28 - rx;
      var details = [
        { k: "目标路径", v: cur.route, hi: true },
        { k: "主要错判风险", v: cur.errType, hi: false },
        { k: "工程调优手段", v: cur.fix, hi: true }
      ];
      details.forEach(function (d, di) {
        var dy = pY + 42 + di * 52;
        S("rect", { x: rx, y: dy, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: d.hi ? mainCol : RULE });
        T(rx + 10, dy + 17, d.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, dy + 35, d.v, 11.5, { fill: d.hi ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "例：" + cur.sample.slice(0, 21), 11.5, { fill: INK, "font-weight": "700" });
      var mDetails = [
        { k: "目标决策", v: cur.shouldCall ? "必须调工具 ✓" : "直接回答 ✓" },
        { k: "路由规则", v: cur.route },
        { k: "主要错判", v: cur.errType },
        { k: "调优修法", v: cur.fix }
      ];
      mDetails.forEach(function (d, di) {
        var dy = pY + 34 + di * 54;
        S("rect", { x: 26, y: dy, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: di === 0 || di === 3 ? mainCol : RULE });
        T(34, dy + 18, d.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, dy + 37, d.v.slice(0, 24), 11.5, { fill: di === 0 || di === 3 ? mainCol : INK, "font-weight": "700" });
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
      T(28, rY + 23, "决策核心：" + (cur.shouldCall ? "该调工具（防漏调用）" : "直接回答（压过度调用）") + " ｜ 两类错误修法相反，不可混调", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：只看总准确率会掩盖过度调用与漏调用此消彼长；每次改提示或工具描述后须重跑二分类四桶集。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "结论：" + (cur.shouldCall ? "强制先查工具" : "直接回答防过度调用"), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "切勿只看总准确率，须分开盯过度/漏调率。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("应走路径", cur.shouldCall ? "强制调用工具" : "直接回答");
    k.addStat("重点监控错误", cur.errType);
    k.addStat("对应修法", cur.fix);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "何时调工具取决于数据性质（时效/私有/精确必查，常识直答），不能靠模型临场猜；须同步对齐系统提示与工具描述，并用二分类集分开评估漏调用与过度调用。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
