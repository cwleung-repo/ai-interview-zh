/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Query decomposition (hard constraints vs soft intent) + multi-path recall & zero-result
 *   degradation chain on example query "红色 32G 防水 送女友礼物", grounded in knowledge/full/t8.json["t8q3"].
 * - Proves visually why pure vector fails attribute combos and why inferred hard filters trigger 0 results.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "vec", name: "1. 纯双塔向量（翻车）", mobName: "纯向量",
      channels: [false, true, false], hardMode: "none",
      hits: 42, exactMatch: 18, zeroRisk: "低（但混进非红/非防水）",
      steps: [
        "整句压成一个向量：品类名主导，“32G/防水”被稀释",
        "缺少 BM25：型号、SKU 与专名大面积漏召",
        "无结构化属性过滤：搜出大量 64G 或不防水商品"
      ],
      descD: "单靠向量在组合约束上必然翻车：嵌入不会把红色、32G、防水当三个必须同时满足的硬条件，SKU 精确匹配也大面积漏召。",
      descM: ["嵌入会稀释多属性组合与 SKU 型号，", "搜出大量不满足 32G/防水的错品。"]
    },
    {
      id: "over", name: "2. 推断全当硬 Filter（零结果）", mobName: "过度过滤",
      channels: [true, true, false], hardMode: "all",
      hits: 0, exactMatch: 0, zeroRisk: "极高（0 结果流失转化）",
      steps: [
        "显式属性：色系=红 AND 容量=32GB AND 防水=真",
        "系统推断也硬过滤：AND 礼盒=真 AND 女性=真",
        "交集为空 → 0 结果！用户以为没货直接流失"
      ],
      descD: "把系统推断属性也当硬 filter 是零结果主因；必须区分“用户说的”与“系统推断的”，推断属性默认只做 boost 不做 filter。",
      descM: ["推断属性当硬 filter 导致 0 结果：", "推断只应做 boost，宁可选错不给空页。"]
    },
    {
      id: "hyb", name: "3. 多路召回 + 硬/软分层", mobName: "多路+分层",
      channels: [true, true, true], hardMode: "split",
      hits: 36, exactMatch: 100, zeroRisk: "低（有降级链兜底）",
      steps: [
        "属性归一（32G→32GB，大红→红）作硬 Filter；“送女友”作软 Boost",
        "BM25（SKU）+ 向量（语义）+ 协同行为多路融合召回",
        "精排融相关性+转化/低退货（设业务分上限防变广告位）"
      ],
      descD: "规范化显式硬约束 + 软意图 boost + 三路召回融合；若零结果按“纠错→同义→放宽次要属性→类目页”降级并明示用户。",
      descM: ["属性归一作硬过滤、软意图作 boost，", "三路融合 + 限顶业务分 + 零结果降级。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 2; // default: multi-path + hard/soft split
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种检索策略（或 Tab 后按方向键）：对照“红色 32G 防水 送女友礼物”下的多路召回、硬/软分层与零结果风险。";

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

    svg = k.svgBox("大型商品语义搜索：硬约束 Filter、软意图 Boost 与多路召回融合");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "商品搜索架构对照图：对比纯向量检索、过度硬过滤零结果与多路召回加硬软属性分层。");

    if (mob) {
      T(12, 24, "商品搜索：硬约束 Filter + 软 Boost", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "纯向量丢属性，硬过滤过严变 0 结果", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "例：搜“红色 32G 防水 送女友礼物”", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "商品语义搜索：显式属性归一作硬 Filter，推断软意图只做 Boost", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "以组合查询“红色 32G 防水 送女友礼物”为例（结构示意）：对比三路召回、硬/软分层与零结果风险", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var subS = i === 0 ? "属性漏约束" : (i === 1 ? "0 结果风险" : "3 路 + 降级");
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
      hit.setAttribute("data-mode", m.id);
      hit.setAttribute("aria-label", m.name + "：" + subS);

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
      T(12, rY + 66, "评估：nDCG/零结果率/CVR；用 IPS 纠偏并留新品探索位。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "评估与冷启动：离线 nDCG/零结果率，线上 CTR/CVR/退货；用 IPS 或随机曝光消位置偏差，新品给固定探索位破冷启动。", 11.5, { fill: MUTE });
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
    var colMain = sel === 2 ? BP : RED;
    var activeCh = m.channels.filter(function (b) { return b; }).length;

    for (var i = 0; i < MODES.length; i++) {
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

    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;
    var chNames = [
      { n: "① BM25 精确召回", mob: "① BM25 精确", sub: "型号 / SKU / 专名" },
      { n: "② 向量语义召回",  mob: "② 向量语义",  sub: "场景 / 用途 / 礼赠" },
      { n: "③ 行为协同 + 类目", mob: "③ 行为协同", sub: "同词点击 / 同店共购" }
    ];
    var chGap = mob ? 6 : 14;
    var chW = (wTot - chGap * 2) / 3;
    var chY = mob ? 140 : 128;
    var chH = 52;

    for (var ci = 0; ci < 3; ci++) {
      var onCh = m.channels[ci];
      var cx = x0 + ci * (chW + chGap);
      var cCol = onCh ? BP : MUTE;
      dg.appendChild(k.S("rect", {
        x: cx, y: chY, width: chW, height: chH, rx: 4,
        fill: onCh ? "rgba(53,83,255,.09)" : "none",
        stroke: cCol, "stroke-width": onCh ? 1.5 : 1,
        "stroke-dasharray": onCh ? "none" : "4 3"
      }));
      dt(cx + chW / 2, chY + 21, mob ? chNames[ci].mob : chNames[ci].n, mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: onCh ? BP : MUTE, "font-weight": 700
      });
      dt(cx + chW / 2, chY + 40, onCh ? (mob ? "已启用" : chNames[ci].sub) : "缺失", 11.5, {
        "text-anchor": "middle", fill: onCh ? INK : RED
      });
    }

    /* 3 execution stages below */
    var sTop = mob ? 210 : 198;
    var sStep = mob ? 64 : 50;
    var sH = mob ? 54 : 42;
    var tags = ["查询解析与属性", "召回与过滤结果", "排序与零结果兜底"];
    for (var si = 0; si < 3; si++) {
      var sy = sTop + si * sStep;
      var badStep = sel !== 2 && si === 2;
      var sCol = badStep ? RED : (si === 0 && sel === 2 ? BROWN : (sel === 2 ? BP : RULE));
      dg.appendChild(k.S("rect", {
        x: x0, y: sy, width: wTot, height: sH, rx: 4,
        fill: badStep ? "rgba(176,52,77,.07)" : "var(--bg-surface)",
        stroke: sCol, "stroke-width": 1.3
      }));
      if (mob) {
        dt(x0 + 8, sy + 18, tags[si], 11.5, { fill: badStep ? RED : BP, "font-weight": 700 });
        dt(x0 + 8, sy + 38, m.steps[si].slice(0, 27), 11.5, { fill: INK });
      } else {
        dt(x0 + 12, sy + 26, tags[si], 12, { fill: badStep ? RED : (si === 0 && sel === 2 ? BROWN : BP), "font-weight": 700 });
        dt(x0 + 150, sy + 26, m.steps[si], 12, { fill: INK });
      }
    }

    if (mob) {
      els.read[0].textContent = m.mobName + "：" + activeCh + "/3 路召回 · " + m.zeroRisk.slice(0, 12);
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descM[0];
      els.read[2].textContent = m.descM[1];
    } else {
      els.read[0].textContent =
        m.name + "：启用 " + activeCh + "/3 路召回 · 约束策略＝" +
        (m.hardMode === "split" ? "显式硬 Filter + 推断软 Boost" : (m.hardMode === "all" ? "全部硬 Filter（0 结果）" : "无结构化 Filter"));
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("检索方案", m.mobName);
    k.addStat("召回通路", activeCh + " / 3（BM25 / 向量 / 行为）");
    k.addStat("硬/软约束策略", m.hardMode === "split" ? "显式 Filter + 推断 Boost" : (m.hardMode === "all" ? "过度硬 Filter" : "无 Filter"));
    k.addStat("零结果风险", m.zeroRisk);
  }

  k.note.textContent = "以组合查询“红色 32G 防水 送女友礼物”展示商品搜索的硬/软约束拆解与多路召回分工；业务分上浮须设上限以防相关性被吃掉。";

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
