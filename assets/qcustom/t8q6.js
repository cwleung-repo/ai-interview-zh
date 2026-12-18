/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multi-stage Text-to-SQL funnel (3000 schematic tables -> 24 linked tables -> 5 SQL candidates
 *   voted by execution result -> DB read-only sandbox), grounded in knowledge/full/t8.json["t8q6"].
 * - Computes exact table-reduction ratio (99.2%) and execution-voting consensus (3/5 matching result sets
 *   despite distinct SQL syntax), proving why execution accuracy (EX) beats string match.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var TOTAL_TABLES = 3000; // schematic thousands-of-tables warehouse
  var LINKED_TABLES = 24;
  var REDUCE_PCT = ((TOTAL_TABLES - LINKED_TABLES) / TOTAL_TABLES) * 100; // 99.2%

  /* 5 sampled SQL candidates and their execution result buckets (demonstrating execution voting) */
  var CANDS = [
    { id: "SQL #1", syntax: "GROUP BY + WHERE",      res: "结果集 A（12 行）", agree: true },
    { id: "SQL #2", syntax: "CTE + JOIN 等价写法",   res: "结果集 A（12 行）", agree: true },
    { id: "SQL #3", syntax: "子查询 + HAVING 等价",  res: "结果集 A（12 行）", agree: true },
    { id: "SQL #4", syntax: "漏 JOIN 维表",          res: "结果集 B（8 行）",  agree: false },
    { id: "SQL #5", syntax: "过滤条件写反",          res: "空结果（0 行）",    agree: false }
  ];
  var AGREE_CNT = CANDS.filter(function (c) { return c.agree; }).length; // 3 / 5

  var STAGES = [
    {
      id: "link", name: "① Schema + 列值检索", mobName: "① 检索表/值",
      metric: TOTAL_TABLES + " → " + LINKED_TABLES + " 张（−" + REDUCE_PCT.toFixed(1) + "%）",
      descD: "按表描述/列名/历史 SQL 召回几十张表并补主外键，同时索引枚举列值（城市/产品名）防 WHERE 写错。",
      descM: ["召回几十张候选表并补主外键，", "同时索引列值防 WHERE 枚举写错。"]
    },
    {
      id: "vote", name: "② 多候选执行投票", mobName: "② 执行投票",
      metric: AGREE_CNT + "/5 候选结果一致（60%）",
      descD: "固定方言采样多条候选，按执行结果集投票（3 种写法产出同一结果集 A），比字符串比对可靠得多。",
      descM: ["3 种等价 SQL 写法产出同一结果集 A：", "执行投票远胜字符串相似度比对。"]
    },
    {
      id: "check", name: "③ 校验与空结果排查", mobName: "③ 校验/空查",
      metric: "语法 + 表列存在性 + 改写上限",
      descD: "先查语法与表列存在性；0 行时去过滤或对底表 count 区分“条件错”与“真无数据”，并设改写上限。",
      descM: ["先查语法与表列；空结果先查底表 count", "区分条件错还是真无数据，限改写次数。"]
    },
    {
      id: "sec", name: "④ 数据库侧权限沙箱", mobName: "④ DB 沙箱",
      metric: "只读账号 + 行级视图 + 扫描上限",
      descD: "权限落数据库（只读账号、行级视图、禁跨库 JOIN、扫描与行数上限），绝不靠 prompt 劝阻，附 SQL 留审计。",
      descM: ["权限落数据库只读视图与扫描上限，", "绝不靠 prompt 劝阻，结果附 SQL 留审计。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: execution voting (highlights the signature Text-to-SQL engineering insight)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点四道核心关口（或 Tab 后按方向键）：从数千张表检索列值，到多候选执行投票与数据库侧只读沙箱。";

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
    var H = mob ? 506 : 446;

    svg = k.svgBox("数千张表 Text-to-SQL：Schema+列值检索、执行投票与 DB 权限沙箱");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "数仓 Text-to-SQL 四阶段漏斗图：从 3000 张示意表检索 24 张候选表，采样 5 条 SQL 按执行结果投票（3/5 一致），再经数据库只读沙箱执行。");

    if (mob) {
      T(12, 24, "Text-to-SQL 四道关键工程关口", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "缩表 99.2% · 执行投票 · DB 沙箱", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点阶段查看缩表漏斗、5 候选投票与权限边界", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "千表 Text-to-SQL：缩表 99.2% + 执行结果投票 + 数据库只读沙箱", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "以 3000→24 张表与 5 条采样候选（结构示意）展示每层职责；主指标看执行准确率 EX 而非字符串一致", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 4 stage chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 10;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 3) / 4;

    for (var i = 0; i < STAGES.length; i++) {
      var st = STAGES[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? st.mobName : st.name, mob ? 11.5 : 12, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var subS = i === 0 ? "−99.2% 表" : (i === 1 ? "3/5 共识" : (i === 2 ? "空查自证" : "DB 强控"));
      var t2 = T(cx + chipW / 2, chipY + 34, subS, 11.5, { "text-anchor": "middle", fill: MUTE });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-stage", st.id);
      hit.setAttribute("aria-label", st.name + "：" + st.metric);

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
            e.preventDefault(); select(Math.min(STAGES.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(STAGES.length - 1, true);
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
      T(12, rY + 66, "评估分层统计：单表 / 多表 JOIN / 嵌套聚合 EX。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "评估口径：以执行准确率 EX（结果集匹配）为主指标，分层统计单表、多表 JOIN 与嵌套聚合；跨表错误多源于 schema linking。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(STAGES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var st = STAGES[sel];

    for (var i = 0; i < STAGES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 3 ? BROWN : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 3 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)") : "none";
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

    var xL = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;
    var topY = mob ? 138 : 128;

    if (sel === 0) {
      /* Stage 1: Table & column-value linking funnel */
      var rows0 = [
        { label: "全量数仓表（示意）", val: "3000 张", frac: 1.0, col: MUTE },
        { label: "表描述 + 列名 + 历史 SQL 召回", val: "24 张（0.8%）", frac: 0.14, col: BP },
        { label: "补全主外键 + 常用 JOIN 路径", val: "连通图", frac: 0.24, col: BP },
        { label: "列值索引（枚举/城市/产品名）", val: "防 WHERE 写错", frac: 0.36, col: BROWN }
      ];
      for (var r0 = 0; r0 < rows0.length; r0++) {
        var ry0 = topY + r0 * (mob ? 62 : 52);
        var rw = Math.max(mob ? 84 : 150, rows0[r0].frac * (wTot - 20));
        dt(xL + 4, ry0 + 16, rows0[r0].label, 12, { fill: INK, "font-weight": 700 });
        dt(xL + wTot - 4, ry0 + 16, rows0[r0].val, 12, { "text-anchor": "end", fill: rows0[r0].col, "font-weight": 700 });
        dg.appendChild(k.S("rect", {
          x: xL + 4, y: ry0 + 24, width: rw, height: mob ? 20 : 18, rx: 3,
          fill: rows0[r0].col, opacity: r0 === 0 ? 0.35 : 0.82
        }));
      }
    } else if (sel === 1) {
      /* Stage 2: 5 SQL candidates execution voting */
      dt(xL + 4, topY + 12, "5 条采样候选（固定方言）→ 沙箱执行 → 按结果集投票：", 12, { fill: INK, "font-weight": 700 });
      for (var ci = 0; ci < CANDS.length; ci++) {
        var cd = CANDS[ci];
        var cy = topY + 26 + ci * (mob ? 44 : 38);
        var cH = mob ? 36 : 30;
        var cCol = cd.agree ? BP : MUTE;
        dg.appendChild(k.S("rect", {
          x: xL, y: cy, width: wTot, height: cH, rx: 4,
          fill: cd.agree ? "rgba(53,83,255,.07)" : "var(--bg-surface)",
          stroke: cCol, "stroke-width": cd.agree ? 1.4 : 1
        }));
        if (mob) {
          dt(xL + 8, cy + 15, cd.id + " · " + cd.syntax, 11.5, { fill: INK, "font-weight": 700 });
          dt(xL + 8, cy + 31, cd.res + (cd.agree ? "（胜出共识 3/5）" : "（少数派）"), 11.5, { fill: cCol, "font-weight": cd.agree ? 700 : 400 });
        } else {
          dt(xL + 12, cy + 20, cd.id, 12, { fill: cCol, "font-weight": 700 });
          dt(xL + 80, cy + 20, cd.syntax, 12, { fill: INK });
          dt(xL + wTot - 12, cy + 20, cd.res + (cd.agree ? "  ✓ 共识票" : "  · 淘汰"), 12, {
            "text-anchor": "end", fill: cCol, "font-weight": cd.agree ? 700 : 400
          });
        }
      }
    } else if (sel === 2) {
      /* Stage 3: Validation + Empty-result disambiguation */
      var checks = [
        { k: "1. 语法解析 + 表列存在性", v: "不通过即拦回改写（不进数仓）", col: BP },
        { k: "2. 沙箱试跑返回 0 行",     v: "绝不直接返回空结果，进入对照排查", col: BROWN },
        { k: "3. 对照查询（去条件/底表 count）", v: "区分“WHERE 写错”与“数据真为空”", col: BP },
        { k: "4. 改写重试上限",           v: "到达上限即如实告知，防烧光预算", col: RED }
      ];
      for (var ki = 0; ki < checks.length; ki++) {
        var ky = topY + ki * (mob ? 62 : 52);
        dg.appendChild(k.S("rect", {
          x: xL, y: ky, width: wTot, height: mob ? 50 : 42, rx: 4,
          fill: "var(--bg-surface)", stroke: checks[ki].col, "stroke-width": 1.3
        }));
        dt(xL + 10, ky + (mob ? 19 : 25), checks[ki].k, 12, { fill: checks[ki].col, "font-weight": 700 });
        if (mob) {
          dt(xL + 10, ky + 39, checks[ki].v, 11.5, { fill: INK });
        } else {
          dt(xL + wTot - 12, ky + 25, checks[ki].v, 12, { "text-anchor": "end", fill: INK });
        }
      }
    } else {
      /* Stage 4: DB-side security boundary vs weak prompt */
      var layers = [
        { k: "✗ 仅靠 Prompt 写“别查工资表”", v: "概率性劝阻，越权注入可直接绕过", col: RED, dash: true },
        { k: "✓ 数据库只读账号 + 白名单表",   v: "物理禁止写操作与越权跨库 JOIN", col: BROWN, dash: false },
        { k: "✓ 行级权限视图（Row-level View）", v: "按租户/角色在 DB 层强制隔离行", col: BROWN, dash: false },
        { k: "✓ 扫描量 / 超时 / 返回行数硬上限", v: "防笛卡尔积拖垮数仓，附 SQL 留审计", col: BP, dash: false }
      ];
      for (var li = 0; li < layers.length; li++) {
        var ly = topY + li * (mob ? 62 : 52);
        dg.appendChild(k.S("rect", {
          x: xL, y: ly, width: wTot, height: mob ? 50 : 42, rx: 4,
          fill: layers[li].dash ? "rgba(176,52,77,.06)" : "rgba(138,90,43,.07)",
          stroke: layers[li].col, "stroke-width": 1.3,
          "stroke-dasharray": layers[li].dash ? "4 3" : "none"
        }));
        dt(xL + 10, ly + (mob ? 19 : 25), layers[li].k, 12, { fill: layers[li].col, "font-weight": 700 });
        if (mob) {
          dt(xL + 10, ly + 39, layers[li].v, 11.5, { fill: INK });
        } else {
          dt(xL + wTot - 12, ly + 25, layers[li].v, 12, { "text-anchor": "end", fill: INK });
        }
      }
    }

    var accent = sel === 3 ? BROWN : BP;
    if (mob) {
      els.read[0].textContent = st.mobName + "：" + st.metric;
      els.read[0].style.fill = accent;
      els.read[1].textContent = st.descM[0];
      els.read[2].textContent = st.descM[1];
    } else {
      els.read[0].textContent = st.name + "：" + st.metric;
      els.read[0].style.fill = accent;
      els.read[1].textContent = st.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("当前关口", st.mobName);
    k.addStat("缩表比例（示意）", TOTAL_TABLES + " → " + LINKED_TABLES + " 张（−" + REDUCE_PCT.toFixed(1) + "%）");
    k.addStat("执行投票共识", AGREE_CNT + " / " + CANDS.length + "（" + (AGREE_CNT / CANDS.length * 100).toFixed(0) + "%）");
    k.addStat("权限强制层", "数据库只读视图（非 Prompt）");
  }

  k.note.textContent = "图中 3000→24 张表与 5 条候选为结构示意计数，用于说明 schema/列值检索、执行结果投票与数据库侧只读权限沙箱的分工；主指标为执行准确率 EX。";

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
