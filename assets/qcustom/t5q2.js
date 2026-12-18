/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Atomic Claim-level Hallucination Decomposition checking each claim against both
 *   Retrieved Context (Faithfulness) and Ground-Truth Reality (Factuality), proving high faithfulness
 *   on wrong retrieval still produces wrong answers, grounded in knowledge/full/t5.json["t5q2"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var CASES = [
    {
      id: "clean",
      shortM: "忠实且正确",
      shortD: "检索正确 + 全 Claim 蕴含",
      retOk: true,
      retNote: "检索命中最新《2026 退款政策》原文",
      claims: [
        { txt: "主体：标准会员商品", ctx: true, fact: true, tag: "支持+属实" },
        { txt: "时限：签收后 14 天内", ctx: true, fact: true, tag: "支持+属实" },
        { txt: "条件：未拆封可全额退", ctx: true, fact: true, tag: "支持+属实" }
      ],
      issueType: "无幻觉（引用可点击回溯原文）",
      fix: "保持强制引用 + 证据不足时显式拒答",
      warn: false,
      descD: "3 条原子命题（主体/时间/条件）全部被检索片段蕴含且符合事实，引用可点开原文段落核验。",
      descM1: "3 条原子命题均被检索原文蕴含且属实，",
      descM2: "忠实度与客观正确率同为 100%。"
    },
    {
      id: "wrongret",
      shortM: "忠实但检索错",
      shortD: "对“错上下文”的忠实（仍答错）",
      retOk: false,
      retNote: "检索误召回已废止的《2022 旧版规则》",
      claims: [
        { txt: "主体：标准会员商品", ctx: true, fact: true, tag: "支持+属实" },
        { txt: "时限：签收后 7 天内", ctx: true, fact: false, tag: "忠实旧文·错" },
        { txt: "条件：需扣 10% 手续费", ctx: true, fact: false, tag: "忠实旧文·错" }
      ],
      issueType: "检索召回错误（非生成不忠实）",
      fix: "先修检索 recall 与文档时效，而非狂压生成温度",
      warn: true,
      descD: "忠实度 100%（全都能在召回旧文档里找到出处），但因检索错了，答案仍错！必须分层报检索 recall 与忠实度。",
      descM1: "忠实度 100% 却答错：模型忠实引用了过时文档！",
      descM2: "不能只看忠实度，须同时测检索 recall。"
    },
    {
      id: "coverage",
      shortM: "未提及但属实",
      shortD: "上下文未提及但事实正确（覆盖问题）",
      retOk: false,
      retNote: "检索漏掉“运费险”条款段落",
      claims: [
        { txt: "主体：标准会员商品", ctx: true, fact: true, tag: "支持+属实" },
        { txt: "时限：签收后 14 天内", ctx: true, fact: true, tag: "支持+属实" },
        { txt: "补充：免退货运费险", ctx: false, fact: true, tag: "未提及·覆盖缺" }
      ],
      issueType: "检索覆盖不足（≠捏造）",
      fix: "扩充检索覆盖；当忠实度修只会让模型更爱拒答",
      warn: true,
      descD: "第 3 条事实正确但上下文未提——这是覆盖问题而非编造；把它当忠实度硬修只会把模型调成过度拒答。",
      descM1: "上下文未提及但事实正确，属于检索覆盖问题；",
      descM2: "误当忠实度修只会让模型过度拒答。"
    },
    {
      id: "mixed",
      shortM: "句内混编捏造",
      shortD: "半真半假捏造（Claim 级才抓出）",
      retOk: true,
      retNote: "检索原文明确写“不含生鲜品类”",
      claims: [
        { txt: "主体：标准会员商品", ctx: true, fact: true, tag: "支持+属实" },
        { txt: "时限：签收后 14 天内", ctx: true, fact: true, tag: "支持+属实" },
        { txt: "范围：含所有生鲜品类", ctx: false, fact: false, tag: "与原文矛盾!" }
      ],
      issueType: "忠实度违背 + 事实捏造",
      fix: "拆原子 Claim（保数字/否定）+ 强拒答与人工复核",
      warn: true,
      descD: "句子级打分常放过“前半句对、后半句编”的混编句；拆到原子 claim 并保留数字与否定词才能精确定位矛盾。",
      descM1: "句子级评估会放过半真半假的混编句；",
      descM2: "拆到原子 claim 并保留数字与否定词才抓得出。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on "faithful to wrong context" to immediately surface the core insight
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种幻觉分类（或 Tab + 方向键）：把回答拆成 3 条原子 Claim，同时对照检索上下文与客观事实。";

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

    svg = k.svgBox("幻觉检测：三分类、原子 Claim 校验与“检索错也会忠实”");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 幻觉原子 Claim 校验图：区分与上下文矛盾、上下文未提及与检索错误导致的忠实错答");

    var cur = CASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var ctxSup = cur.claims.filter(function (c) { return c.ctx; }).length;
    var factOk = cur.claims.filter(function (c) { return c.fact; }).length;
    var faithPct = Math.round((ctxSup / cur.claims.length) * 100);
    var factPct = Math.round((factOk / cur.claims.length) * 100);
    btnEls = [];

    T(16, 24, mob ? "幻觉检测：先分类，再拆 Claim 校验" : "幻觉检测：原子 Claim 级校验（忠实度 ≠ 事实正确，须先分类）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 类场景，看忠实度与客观正确率如何背离" : "点下方 4 类场景，将回答拆成 3 条原子 Claim 逐条对照“检索上下文”与“客观事实”", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      CASES.forEach(function (c, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      CASES.forEach(function (c, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Claim verification table
    var tY = mob ? 126 : 104;
    var tH = mob ? 258 : 220;
    S("rect", { x: 16, y: tY, width: W - 32, height: tH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    // Retrieval banner inside top of table
    S("rect", {
      x: 26, y: tY + 12, width: W - 52, height: 30, rx: 4,
      fill: cur.retOk ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.10)",
      stroke: cur.retOk ? BP : BROWN, "stroke-width": 1
    });
    T(36, tY + 31, (cur.retOk ? "检索正常：" : "检索异常：") + cur.retNote, 11.5, {
      fill: cur.retOk ? BP : BROWN, "font-weight": "700"
    });

    if (!mob) {
      // Column headers
      var c0 = 26, c1 = 304, c2 = 434, c3 = 564;
      T(c0 + 8, tY + 64, "原子 Claim（保留数字/时间/主体/否定）", 11.5, { fill: MUTE, "font-weight": "600" });
      T(c1 + 56, tY + 64, "检索上下文蕴含", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });
      T(c2 + 56, tY + 64, "客观事实正确", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });
      T(c3 + 64, tY + 64, "归类判定", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });

      cur.claims.forEach(function (cl, ci) {
        var ry = tY + 74 + ci * 44;
        var allOk = cl.ctx && cl.fact;
        S("rect", {
          x: 26, y: ry, width: W - 52, height: 36, rx: 4,
          fill: allOk ? "rgba(100,116,139,0.05)" : "rgba(138,90,43,0.09)",
          stroke: allOk ? RULE : BROWN, "stroke-width": allOk ? 0.9 : 1.2
        });
        T(c0 + 10, ry + 22, "C" + (ci + 1) + " · " + cl.txt, 12, { fill: INK, "font-weight": "600" });
        T(c1 + 56, ry + 22, cl.ctx ? "蕴含 ✓" : "未支持 ✗", 11.5, {
          "text-anchor": "middle", fill: cl.ctx ? BP : BROWN, "font-weight": "700"
        });
        T(c2 + 56, ry + 22, cl.fact ? "属实 ✓" : "错误 ✗", 11.5, {
          "text-anchor": "middle", fill: cl.fact ? BP : BROWN, "font-weight": "700"
        });
        T(c3 + 64, ry + 22, cl.tag, 11.5, {
          "text-anchor": "middle", fill: allOk ? BP : BROWN, "font-weight": "700"
        });
      });
    } else {
      cur.claims.forEach(function (cl, ci) {
        var ry = tY + 52 + ci * 64;
        var allOk = cl.ctx && cl.fact;
        S("rect", {
          x: 26, y: ry, width: W - 52, height: 54, rx: 4,
          fill: allOk ? "rgba(100,116,139,0.06)" : "rgba(138,90,43,0.10)",
          stroke: allOk ? RULE : BROWN, "stroke-width": allOk ? 1 : 1.3
        });
        T(34, ry + 20, "C" + (ci + 1) + " · " + cl.txt, 11.5, { fill: INK, "font-weight": "700" });
        T(34, ry + 42, "上下文:" + (cl.ctx ? "蕴含✓" : "无✗") + "  事实:" + (cl.fact ? "对✓" : "错✗"), 11.5, {
          fill: allOk ? BP : BROWN, "font-weight": "600"
        });
        T(W - 34, ry + 42, cl.tag, 11.5, { "text-anchor": "end", fill: allOk ? BP : BROWN, "font-weight": "700" });
      });
    }

    // Bottom readout
    var rY = mob ? 398 : 342;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "归因：" + cur.issueType + " ｜ 忠实度 " + faithPct + "% vs 事实正确 " + factPct + "%", 12, {
        fill: mainCol, "font-weight": "700"
      });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "口径注意：忠实度与无支撑主张率互补（1−x）勿重复报两遍；须写清分母并按医疗/闲聊等风险分档设阈值。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "忠实度 " + faithPct + "% vs 事实正确 " + factPct + "%", 12, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "治理：" + cur.fix.slice(0, 22), 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("上下文忠实度", faithPct + "%（" + ctxSup + "/" + cur.claims.length + " Claim 蕴含）");
    k.addStat("客观事实正确率", factPct + "%（" + factOk + "/" + cur.claims.length + " Claim 属实）");
    k.addStat("缺陷分类与修法", cur.issueType);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "幻觉必须拆成“与上下文矛盾 / 上下文未提及 / 客观捏造”三类并在原子 Claim 级校验；单靠忠实度无法发现“检索错误导致的忠实错答”。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
