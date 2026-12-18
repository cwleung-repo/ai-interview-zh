/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Verifiable Citations Pipeline (Stable chunk IDs [1][2][3] -> JSON structured output ->
 *   Hard post-verification: ID existence + per-sentence entailment + sentence-offset highlight),
 *   exposing fake IDs, keyword-only weak support, and misaligned multi-citations,
 *   grounded in knowledge/full/t2.json["t2q11"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q11"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // 3 stable numbered context chunks: [1], [2], [3]
  var CASES = [
    {
      id: "valid",
      shortM: "校验全通过",
      shortD: "有效引用（JSON结构 + 逐句蕴含 + 句子高亮）",
      sents: [
        { txt: "企业版默认保留审计日志 180 天", cite: "[1]", idOk: true, entOk: true, note: "偏移 L12 精确蕴含 ✓" },
        { txt: "支持导出 CSV 与 JSON 两种格式", cite: "[2]", idOk: true, entOk: true, note: "偏移 L28 精确蕴含 ✓" },
        { txt: "过期归档需管理员二次审批", cite: "[3]", idOk: true, entOk: true, note: "偏移 L41 精确蕴含 ✓" }
      ],
      action: "放行展示：点击编号直跳并高亮原句",
      warn: false,
      descD: "先抽证据句再按 JSON 输出 {claim, cite}，后校验逐句验证编号存在且原文真蕴含，前端按句偏移高亮原句供核对。",
      descM1: "JSON 逐句绑定稳定编号，后校验验证蕴含，",
      descM2: "展示按句子偏移高亮原文，而非只给文档标题。"
    },
    {
      id: "fakeid",
      shortM: "编造不存在编号",
      shortD: "幻觉编号 [9]（存在性硬约束直接拦截）",
      sents: [
        { txt: "企业版默认保留审计日志 180 天", cite: "[1]", idOk: true, entOk: true, note: "蕴含 ✓" },
        { txt: "同时支持免费无限期冷备存储", cite: "[9]", idOk: false, entOk: false, note: "编号 [9] 不存在!" },
        { txt: "过期归档需管理员二次审批", cite: "[3]", idOk: true, entOk: true, note: "蕴含 ✓" }
      ],
      action: "直接判失败并重新生成（切勿强行修补编号）",
      warn: true,
      descD: "编号存在性是最廉价硬约束：引用不存在的 [9] 说明整句是编的，须直接判失败重生成，切勿修补编号。",
      descM1: "出现不存在的 [9] 通常说明整句都是编造的，",
      descM2: "存在性硬约束直接拦下重生成，不要试图修补编号。"
    },
    {
      id: "weak",
      shortM: "关键词弱支持",
      shortD: "编号存在但原文仅提关键词（未给结论）",
      sents: [
        { txt: "企业版默认保留审计日志 180 天", cite: "[1]", idOk: true, entOk: true, note: "蕴含 ✓" },
        { txt: "因此可完全免除年度合规审计", cite: "[1]", idOk: true, entOk: false, note: "仅提关键词·无此结论!" },
        { txt: "过期归档需管理员二次审批", cite: "[3]", idOk: true, entOk: true, note: "蕴含 ✓" }
      ],
      action: "删掉该句或标不确定（宁少说勿错引）",
      warn: true,
      descD: "编号 [1] 存在且含关键词，但原文没给该结论；须靠逐句蕴含校验抓出并删除，宁可少说也不错引。",
      descM1: "编号存在不代表原文支持：片段仅出现关键词！",
      descM2: "逐句蕴含校验删掉弱支持句，宁少说也勿错引。"
    },
    {
      id: "misalign",
      shortM: "错位与堆砌编号",
      shortD: "编号错位 + 一句乱贴 [1][2][3]（按句核对）",
      sents: [
        { txt: "企业版默认保留审计日志 180 天", cite: "[2]", idOk: true, entOk: false, note: "错位（实为 [1]）!" },
        { txt: "导出与审批流程全自动化完成", cite: "[1][2][3]", idOk: true, entOk: false, note: "堆砌编号·实仅1句相关!" },
        { txt: "过期归档需管理员二次审批", cite: "[3]", idOk: true, entOk: true, note: "蕴含 ✓" }
      ],
      action: "按句而非按段校验，重抽证据句重生成",
      warn: true,
      descD: "错位引用或一句乱贴多个编号难靠人眼发现；须固定片段编号不重排，并按单句逐条核对支撑片段。",
      descM1: "错位引用与一句乱贴多个编号最难靠人眼察觉，",
      descM2: "必须固定编号不重排，并按单句逐条蕴含核对。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on keyword-only weak support (most deceptive production failure)
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种引用场景（或 Tab + 方向键）：对比编号存在性检查与逐句蕴含后校验如何拦截假号、弱支持与错位引用。";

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

    svg = k.svgBox("可核对引用（Grounded Citations）：编号校验、逐句蕴含与句子高亮");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "可核对引用逐句后校验交互图：检查编号存在性、逐句蕴含支持度与原文句偏移定位");

    var cur = CASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var idPass = cur.sents.filter(function (s) { return s.idOk; }).length;
    var entPass = cur.sents.filter(function (s) { return s.entOk; }).length;
    var citeAcc = Math.round((entPass / cur.sents.length) * 100);
    btnEls = [];

    T(16, 24, mob ? "可核对引用：有编号≠真有依据" : "可核对引用（Grounded Citations）：生成约束 × 逐句后校验 × 句偏移高亮", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 类场景（固定证据片段 [1][2][3]）" : "点下方 4 类场景（稳定上下文证据 [1][2][3]），看逐句后校验如何抓出假号、弱支持与错位", 11.5, {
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

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Context evidence chips
      T(28, pY + 23, "稳定编号上下文（禁止中途重排）： [1] 保留180天   [2] 导出CSV/JSON   [3] 归档二次审批", 11.5, { fill: MUTE, "font-weight": "600" });

      var c0 = 28, c1 = 330, c2 = 416, c3 = 524;
      T(c0 + 8, pY + 50, "JSON 结构化输出句（claim）", 11.5, { fill: MUTE });
      T(c1 + 36, pY + 50, "引用号", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(c2 + 46, pY + 50, "编号存在", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(c3 + 84, pY + 50, "逐句蕴含 + 原句定位", 11.5, { "text-anchor": "middle", fill: MUTE });

      cur.sents.forEach(function (st, si) {
        var sy = pY + 60 + si * 48;
        var ok = st.idOk && st.entOk;
        S("rect", {
          x: 28, y: sy, width: W - 56, height: 38, rx: 4,
          fill: ok ? "rgba(29,78,216,0.06)" : "rgba(138,90,43,0.11)",
          stroke: ok ? RULE : BROWN, "stroke-width": ok ? 1 : 1.3
        });
        T(c0 + 10, sy + 23, "S" + (si + 1) + " · " + st.txt, 11.5, { fill: INK, "font-weight": "600" });
        T(c1 + 36, sy + 23, st.cite, 11.5, { "text-anchor": "middle", fill: st.idOk ? BP : BROWN, "font-weight": "700" });
        T(c2 + 46, sy + 23, st.idOk ? "存在 ✓" : "伪造 ✗", 11.5, { "text-anchor": "middle", fill: st.idOk ? BP : BROWN, "font-weight": "700" });
        T(c3 + 84, sy + 23, st.note, 11.5, { "text-anchor": "middle", fill: ok ? BP : BROWN, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "逐句后校验（证据：[1]180天 [2]导出 [3]审批）", 11.5, { fill: MUTE, "font-weight": "600" });
      cur.sents.forEach(function (st, si) {
        var sy = pY + 34 + si * 70;
        var ok = st.idOk && st.entOk;
        S("rect", {
          x: 26, y: sy, width: W - 52, height: 60, rx: 4,
          fill: ok ? "rgba(29,78,216,0.06)" : "rgba(138,90,43,0.11)",
          stroke: ok ? RULE : BROWN, "stroke-width": ok ? 1 : 1.3
        });
        T(34, sy + 21, "S" + (si + 1) + " " + st.txt.slice(0, 15) + " " + st.cite, 11.5, { fill: INK, "font-weight": "700" });
        T(34, sy + 46, "存在:" + (st.idOk ? "✓" : "✗") + "  " + st.note, 11.5, { fill: ok ? BP : BROWN, "font-weight": "700" });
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
      T(28, rY + 23, "后校验动作：" + cur.action + "（引用准确率 " + citeAcc + "%）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "准确 vs 覆盖权衡：强校验会删弱支持句导致覆盖下降，宁可少说勿错引；缺口靠补检索或追问解决。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "校验：" + cur.action.slice(0, 19), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "宁少说勿错引，缺口靠追问或补检索解决。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("编号存在性硬检查", idPass + " / " + cur.sents.length + " 句通过");
    k.addStat("逐句蕴含引用准确率", citeAcc + "%（" + entPass + "/" + cur.sents.length + " 句真支持）");
    k.addStat("后校验处置", cur.action);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "有编号不等于有依据：用 JSON 绑定稳定片段号，生成后逐句跑编号存在性与蕴含校验（宁少说勿错引），并在前端按句子偏移高亮原文供核对。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
