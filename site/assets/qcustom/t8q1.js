/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Priority-ordered context-window packing (5 tiers from cursor outward) + search/replace
 *   patch verification loop, grounded strictly in knowledge/full/t8.json["t8q1"].
 * - Disclosed schematic token sizes across 5 context tiers show exact priority eviction when window shrinks.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* 5 priority tiers from knowledge/full/t8.json["t8q1"] (disclosed schematic token sizes) */
  var TIERS = [
    { name: "① 光标附近代码", mob: "① 光标附近", tok: 1200, prio: 1 },
    { name: "② Import 邻居/被调函数", mob: "② 被调函数", tok: 1800, prio: 2 },
    { name: "③ 当前失败单测", mob: "③ 失败单测", tok: 1000, prio: 3 },
    { name: "④ 最近编辑 + 仓库地图", mob: "④ 仓库地图", tok: 2000, prio: 4 },
    { name: "⑤ 语义向量检索片段", mob: "⑤ 向量片段", tok: 2000, prio: 5 }
  ];
  var SUM_TIERS = 8000;

  var MODES = [
    {
      id: "tight", name: "1. 紧凑预算（4K tok）", mobName: "紧凑 4K", budget: 4000, random: false,
      descD: "预算紧时严格按距离光标由远到近淘汰（先丢语义片段与地图），保住光标附近、被调函数体与失败单测。",
      descM: ["由远及近先丢向量与地图，", "保住光标附近、被调函数与失败单测。"]
    },
    {
      id: "full", name: "2. 充裕预算（8K tok）", mobName: "充裕 8K", budget: 8000, random: false,
      descD: "5 层结构化上下文（tree-sitter 函数切块 + 符号引用图 + 仓库地图）全额装入，跨文件补全与修 bug 最稳。",
      descM: ["5 层语法块、引用图与地图全装入，", "再以 search/replace 精确打补丁。"]
    },
    {
      id: "dump", name: "3. 反面：整仓硬塞/随机截断", mobName: "反面：硬塞", budget: 8000, random: true,
      descD: "把大量无关文件硬塞进窗口并随机截断：光标周边与失败单测被淹没，按行号打补丁还会因偏移改坏用户代码。",
      descM: ["无关文件淹没核心符号与单测，", "按行号写回易偏移覆盖未提交改动。"]
    }
  ];

  function pack(mode) {
    if (mode.random) {
      return { kept: [false, false, false, true, true], used: 8000, coreKept: 0, dropped: 3 };
    }
    var acc = 0, kept = [], coreKept = 0, dropped = 0;
    for (var i = 0; i < TIERS.length; i++) {
      if (acc + TIERS[i].tok <= mode.budget) {
        acc += TIERS[i].tok;
        kept.push(true);
        if (i < 3) coreKept++;
      } else {
        kept.push(false);
        dropped++;
      }
    }
    return { kept: kept, used: acc, coreKept: coreKept, dropped: dropped };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // default: 4K budget (shows priority eviction clearly)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种上下文预算策略（或 Tab 后按方向键）：代码助手先按优先级装填语法块与引用图，再靠精确 diff 落盘。";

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
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 512 : 458;

    svg = k.svgBox("代码助手上下文组装：按距离光标优先级淘汰，落盘走精确 diff 与单测回滚");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "代码助手 5 层上下文优先级装填图：对比 4K 紧凑预算、8K 充裕预算与整仓随机截断对核心符号与单测的保留率。");

    if (mob) {
      T(12, 24, "代码助手：优先级组装 + 精确补丁", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "超窗先丢远端片段，绝不随机截断", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "5 层示意预算共 8K tok；选策略看装填结果", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "代码助手：按光标距离优先级装填上下文，交付可应用的精确补丁", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "tree-sitter 函数切块 + 符号引用图（5 层示意共 8K tok）；超预算由远到近淘汰，落盘用 search/replace", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var pk = pack(m);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "保核心 " + pk.coreKept + "/3", 11.5, {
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
      hit.setAttribute("data-mode", m.id);
      hit.setAttribute("aria-label", m.name + "：保留核心前 3 层 " + pk.coreKept + "/3");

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

    /* Static token-budget axis (0..8K) */
    var axX0 = mob ? 98 : 186;
    var axX1 = mob ? 344 : 684;
    var topY = mob ? 144 : 132;
    var rowStep = mob ? 34 : 33;
    var yAx = topY + 5 * rowStep + 4;
    els.ax = { x0: axX0, x1: axX1, topY: topY, rowStep: rowStep, yAx: yAx };

    var tks = [0, 2000, 4000, 6000, 8000];
    for (var ti = 0; ti < tks.length; ti++) {
      var tx = axX0 + (tks[ti] / SUM_TIERS) * (axX1 - axX0);
      LN(tx, topY - 4, tx, yAx, { stroke: RULE, "stroke-width": 1 });
      LN(tx, yAx, tx, yAx + 4, { stroke: INK, "stroke-width": 1 });
      T(tx, yAx + 17, (tks[ti] / 1000) + "K", 11.5, {
        "text-anchor": ti === tks.length - 1 ? "end" : (ti === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    LN(axX0, yAx, axX1, yAx, { stroke: INK, "stroke-width": 1.2 });

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = yAx + (mob ? 80 : 76);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "评估：pass@1 + 接受率/撤销率；留上下文→改动→反馈日志。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "编辑与闭环：用 search/replace 原文匹配（不靠易漂移行号）+ 语法检查 + 隔离分支单测失败回滚，记录三段反馈日志。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(MODES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var m = MODES[sel];
    var pk = pack(m);
    var isBad = m.random;
    var colMain = isBad ? RED : BP;
    var ax = els.ax;

    for (var i = 0; i < MODES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? RED : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(176,52,77,.08)" : "rgba(53,83,255,.08)") : "none";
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

    function X(tok) { return ax.x0 + (tok / SUM_TIERS) * (ax.x1 - ax.x0); }

    /* Budget ceiling line */
    var bX = X(m.budget);
    dg.appendChild(k.S("line", {
      x1: bX, y1: ax.topY - 8, x2: bX, y2: ax.yAx,
      stroke: isBad ? RED : BROWN, "stroke-width": 1.6, "stroke-dasharray": "4 3"
    }));

    var acc = 0;
    for (var ti = 0; ti < TIERS.length; ti++) {
      var tr = TIERS[ti];
      var keep = pk.kept[ti];
      var ry = ax.topY + ti * ax.rowStep + 5;
      var bh = 20;
      var sx = X(acc);
      var bw = Math.max(4, X(acc + tr.tok) - sx);
      acc += tr.tok;

      dt(ax.x0 - 8, ry + 14, mob ? tr.mob : tr.name, mob ? 11.5 : 12, {
        "text-anchor": "end", fill: keep ? INK : MUTE, "font-weight": keep ? 700 : 400
      });
      if (keep) {
        var fillC = isBad ? RED : (ti < 3 ? BP : BROWN);
        dg.appendChild(k.S("rect", { x: sx, y: ry, width: bw, height: bh, rx: 2, fill: fillC, opacity: 0.85 }));
        dt(sx + bw / 2, ry + 14, (tr.tok / 1000).toFixed(1) + "K", 11.5, {
          "text-anchor": "middle", fill: "#fff", "font-weight": 700
        });
      } else {
        dg.appendChild(k.S("rect", {
          x: sx, y: ry, width: bw, height: bh, rx: 2,
          fill: "none", stroke: isBad ? RED : MUTE, "stroke-width": 1.2, "stroke-dasharray": "3 2"
        }));
        dt(sx + bw / 2, ry + 14, isBad ? "被挤掉" : "淘汰", 11.5, {
          "text-anchor": "middle", fill: isBad ? RED : MUTE, "font-weight": isBad ? 700 : 400
        });
      }
    }

    /* Patch application strip below axis */
    var pY = ax.yAx + (mob ? 30 : 28);
    var pCol = isBad ? RED : BP;
    dg.appendChild(k.S("rect", {
      x: mob ? 10 : 16, y: pY, width: mob ? 340 : 688, height: 28, rx: 4,
      fill: isBad ? "rgba(176,52,77,.07)" : "rgba(53,83,255,.06)", stroke: pCol, "stroke-width": 1.2
    }));
    dt(mob ? 18 : 26, pY + 18,
      isBad
        ? (mob ? "补丁风险：整文件重写/行号偏移覆盖改动" : "反面落盘：整文件重写或依赖漂移行号，一处小错即覆盖用户未提交改动")
        : (mob ? "安全落盘：search/replace → 语法检查 → 单测回滚" : "可应用落盘：search/replace 原文精确匹配 → linter/类型检查 → 隔离分支跑单测，失败回滚重试"),
      11.5, { fill: pCol, "font-weight": 700 });

    if (mob) {
      els.read[0].textContent = m.mobName + "：保核心 " + pk.coreKept + "/3 · 用 " + (pk.used / 1000).toFixed(1) + "K";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descM[0];
      els.read[2].textContent = m.descM[1];
    } else {
      els.read[0].textContent =
        m.name + "：核心 3 层保留 " + pk.coreKept + "/3 · 已装 " + (pk.used / 1000).toFixed(1) +
        "K / " + (m.budget / 1000).toFixed(0) + "K · 淘汰远端 " + pk.dropped + " 层";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("组装策略", m.mobName);
    k.addStat("核心前 3 层保留", pk.coreKept + " / 3");
    k.addStat("上下文装填（示意）", (pk.used / 1000).toFixed(1) + "K / " + (m.budget / 1000).toFixed(0) + "K tok");
    k.addStat("补丁应用方式", isBad ? "行号/重写（易破坏）" : "原文 search/replace + 单测回滚");
  }

  k.note.textContent = "5 层优先级与示意 token 预算演示代码助手如何按距离光标由近及远组装上下文；离线基准涨但接受率不涨时，多半是上下文组装偏离真实仓库分布。";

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
