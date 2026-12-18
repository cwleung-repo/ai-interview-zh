/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Complex PDF/Table/Chart Parsing & Query Routing comparing naive character-stream RAG vs
 *   Layout-first reading order, header-preserving split tables, raw data over VLM chart guessing, and
 *   Text-to-SQL/code execution for aggregations, grounded in knowledge/full/t2.json["t2q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "columns",
      shortM: "多栏PDF错序",
      shortD: "多栏 PDF：先版面分析再按栏串接",
      badTitle: "字符流直接抽（错）",
      badLines: ["左栏第1行 + 右栏第1行", "左栏第2行 + 右栏第2行", "页眉页脚混入正文块"],
      goodTitle: "版面包围框分栏（正）",
      goodLines: ["先读左栏全段（对齐栏边界）", "再读右栏全段（剥离页眉脚）", "分块对齐标题/版面而非字数"],
      route: "版面分析 → 阅读顺序重建 → 语义块",
      warn: false,
      descD: "多栏 PDF 按字符流抽会把左右两栏交错拼成乱码句子；必须先做版面检测（栏/表/图/标题包围框）再按阅读顺序串接。",
      descM1: "多栏按字符流抽会左右交错乱序；",
      descM2: "须先版面分析框出栏/表/图再按阅读顺序切块。"
    },
    {
      id: "table",
      shortM: "跨页表格丢表头",
      shortD: "跨页表格：合并逻辑表或每组复写表头",
      badTitle: "按页硬切（丢列含义）",
      badLines: ["页1：[季度|营收|毛利] Q1 120", "页2：Q3 185 42%（无表头!）", "模型猜错列含义，数字张冠李戴"],
      goodTitle: "Markdown/HTML + 复写表头",
      goodLines: ["页2续表合并或重复表头", "保留行列坐标 + 页码锚点", "大表按行分组每组带完整表头"],
      route: "保留表头 + 行列坐标（或逐行自然语言化）",
      warn: false,
      descD: "跨页表格断成两半后第二页没表头，数字看似完整但列含义全丢；应合并逻辑表或每组重复表头，并存行列坐标供追问定位。",
      descM1: "跨页断表第二页无表头会丢列含义；",
      descM2: "须合并逻辑表或每行组重复表头并存行列坐标。"
    },
    {
      id: "chart",
      shortM: "图表视觉读数",
      shortD: "图片与图表：能拿底层表就别让模型看图读数",
      badTitle: "纯靠视觉读柱状图（高危）",
      badLines: ["只索引短图注→召回率极低", "VLM 误读坐标轴/刻度编出数值", "答案流畅但数字全是猜的"],
      goodTitle: "底层表优先 + 多模态双检索",
      goodLines: ["优先取底层数据表/结构化导出", "图注+正文+多模态描述联合索引", "被迫读图须标不确定+规则核对"],
      route: "底层数据表优先；检索命中再附原图",
      warn: true,
      descD: "视觉模型极易误读坐标轴编假数；能取底层表绝不看图读数，插图须将多模态描述、图注与正文联合索引。",
      descM1: "视觉模型极易误读坐标轴编出看似精确的假数，",
      descM2: "优先取底层数据表；图注须连同正文与描述索引。"
    },
    {
      id: "agg",
      shortM: "求和排名走SQL",
      shortD: "全表求和/比较/排名：不是 RAG，应走 SQL",
      badTitle: "硬塞片段让 RAG 心算（必错）",
      badLines: ["Top-K 只返回局部几行片段", "整表硬塞超预算且模型心算必错", "汇总数字看似通顺实为编造"],
      goodTitle: "路由至 Text-to-SQL / 代码执行",
      goodLines: ["查询层识别聚合/排名/对比意图", "生成 SQL 或 Python 扫描全表计算", "返回确定计算结果与溯源表名"],
      route: "问题路由 → Text-to-SQL / 代码沙盒执行",
      warn: true,
      descD: "求和、比较、排名需要扫全表而非局部片段，RAG 天然做不到；应在检索层前置路由交给 SQL 或代码执行。",
      descM1: "求和、对比、排名需要全表计算，RAG 天然做不到；",
      descM2: "检索层须前置路由，交由 Text-to-SQL 或代码算。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 类复杂文档元素（或 Tab + 方向键）：对比“字符流/硬塞 RAG”的故障根因与版面解析、复写表头、SQL 路由正解。";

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

    svg = k.svgBox("多栏 PDF、表格与图表解析：先版面再分块 + 聚合走 SQL");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "复杂文档与表格图表解析交互图：对比错误字符流提取与版面分析、复写表头、底层数据表及 Text-to-SQL 路由");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "PDF/表格/图表：版面先于文本" : "复杂文档 RAG：先版面分析与结构保真，全表聚合路由至 SQL/代码", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 类文档元素，对比常见错误与工程正解" : "点下方 4 类元素，对比“直接抽文本/硬塞 RAG”的隐蔽故障与“版面分块/SQL 路由”正解", 11.5, {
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

    if (!mob) {
      var topY = 104, boxH = 216;
      var halfW = (W - 32 - 36) / 2;
      // Left: Wrong naive extraction
      var lx = 16;
      S("rect", { x: lx, y: topY, width: halfW, height: boxH, rx: 6, fill: "rgba(138,90,43,0.06)", stroke: BROWN, "stroke-width": 1.3 });
      T(lx + 14, topY + 24, "✗ " + cur.badTitle, 12.5, { fill: BROWN, "font-weight": "700" });
      cur.badLines.forEach(function (ln, li) {
        var ly = topY + 46 + li * 52;
        S("rect", { x: lx + 14, y: ly, width: halfW - 28, height: 40, rx: 4, fill: "var(--bg)", stroke: BROWN, "stroke-width": 1, "stroke-dasharray": "4 3" });
        T(lx + 24, ly + 24, ln, 11.5, { fill: INK, "font-weight": "500" });
      });

      // Center transform arrow
      var midX = lx + halfW + 18;
      S("line", { x1: lx + halfW + 4, y1: topY + boxH / 2, x2: lx + halfW + 30, y2: topY + boxH / 2, stroke: BP, "stroke-width": 1.8 });
      S("polygon", { points: (lx + halfW + 32) + "," + (topY + boxH / 2) + " " + (lx + halfW + 24) + "," + (topY + boxH / 2 - 4) + " " + (lx + halfW + 24) + "," + (topY + boxH / 2 + 4), fill: BP });

      // Right: Correct layout / structured pipeline
      var rx = lx + halfW + 36;
      S("rect", { x: rx, y: topY, width: halfW, height: boxH, rx: 6, fill: "rgba(29,78,216,0.06)", stroke: BP, "stroke-width": 1.4 });
      T(rx + 14, topY + 24, "✓ " + cur.goodTitle, 12.5, { fill: BP, "font-weight": "700" });
      cur.goodLines.forEach(function (ln, li) {
        var ly = topY + 46 + li * 52;
        S("rect", { x: rx + 14, y: ly, width: halfW - 28, height: 40, rx: 4, fill: "var(--bg)", stroke: BP, "stroke-width": 1.1 });
        T(rx + 24, ly + 24, ln, 11.5, { fill: INK, "font-weight": "600" });
      });

      var rY = 340;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "正确链路：" + cur.route, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "隐蔽性警告：扫描 OCR 错字、断表头与读图猜数都不会降低答案流畅度，须靠结构化校验与抽样人工核对。", 11.5, { fill: MUTE });
    } else {
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 120, rx: 6, fill: "rgba(138,90,43,0.06)", stroke: BROWN, "stroke-width": 1.2 });
      T(26, y1 + 21, "✗ " + cur.badTitle, 12, { fill: BROWN, "font-weight": "700" });
      cur.badLines.forEach(function (ln, li) {
        T(26, y1 + 44 + li * 26, "· " + ln, 11.5, { fill: INK });
      });

      var y2 = 258;
      S("rect", { x: 16, y: y2, width: W - 32, height: 124, rx: 6, fill: "rgba(29,78,216,0.06)", stroke: BP, "stroke-width": 1.3 });
      T(26, y2 + 21, "✓ " + cur.goodTitle, 12, { fill: BP, "font-weight": "700" });
      cur.goodLines.forEach(function (ln, li) {
        T(26, y2 + 44 + li * 26, "· " + ln, 11.5, { fill: INK, "font-weight": "600" });
      });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 108, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "链路：" + cur.route.slice(0, 20), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "错数不影响流畅度，须结构校验与抽样核对。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("当前文档元素", cur.shortM);
    k.addStat("正确工程路径", cur.route);
    k.addStat("检索 vs 计算边界", cur.id === "agg" ? "聚合/排名必须走 SQL 或代码执行" : "先版面保真再入库，底层表优先于读图");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "复杂 PDF 不能按字符流硬切：先版面分析保阅读顺序、跨页表重复表头并存坐标、图表优先取底层数据表，全表求和与排名则前置路由到 Text-to-SQL。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
