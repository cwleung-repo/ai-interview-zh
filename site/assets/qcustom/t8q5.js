/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 2x2 verification routing matrix (Calibrated Confidence x Cross-Field Rule Check)
 *   over 100 illustrative scanned-PDF invoice fields, grounded strictly in knowledge/full/t8.json["t8q5"].
 * - Proves quantitatively why relying on uncalibrated model confidence lets silent arithmetic errors escape
 *   while cross-field rules (sum == line items, date order, tax-ID checksum) catch them with bounded review load.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* Disclosed 100-field illustrative breakdown after Layout + Table Structure + Schema Extraction:
     - 82 fields: high confidence AND cross-field rule pass (true correct)
     -  5 fields: high confidence BUT cross-field rule FAIL (model overconfident -> silent error!)
     -  9 fields: low confidence AND rule pass (borderline)
     -  4 fields: low confidence AND rule fail (clear error) */
  var CELLS = [
    { id: "hh", label: "高置信 + 校验通过", mob: "高信+通过", n: 82, err: false },
    { id: "hf", label: "高置信 + 校验失败", mob: "高信+失败!", n: 5,  err: true },
    { id: "lh", label: "低置信 + 校验通过", mob: "低信+通过", n: 9,  err: false },
    { id: "lf", label: "低置信 + 校验失败", mob: "低信+失败", n: 4,  err: true }
  ];

  var POLICIES = [
    {
      id: "conf", name: "1. 只看模型自报置信度", mobName: "只看自信度",
      review: [false, false, true, true], // only reviews low-conf -> misses the 5 overconfident rule failures!
      descD: "模型自报置信度通常偏乐观：仅凭高自信放行，5% 合计≠明细的静默错值直接漏入下游库！",
      descM: ["模型自报置信度偏乐观，", "5% 合计出错的静默错值直接漏放！"]
    },
    {
      id: "rule", name: "2. 校准置信度 + 跨字段校验", mobName: "置信+规则双筛",
      review: [false, true, false, true], // auto-passes rule-verified, sends ALL rule-failed (including overconfident!) to review
      descD: "机器校验（合计=明细之和、日期先后、税号校验位）比模型自信更可靠：0 静默错值逃逸，人审量压在 9%！",
      descM: ["合计/税号等规则抓出全部 9% 错值，", "0 静默逃逸，人审队列可控。"]
    },
    {
      id: "all", name: "3. 低置信全塞人审（队列爆）", mobName: "全量塞人审",
      review: [false, true, true, true],
      descD: "把所有低置信与校验失败全塞进人审：队列翻倍至 18%，人审吞吐成为瓶颈；应按金额/截止日排序并把高频错固化为规则。",
      descM: ["人审队列翻倍至 18% 成瓶颈，", "须按风险排序并把高频错回流固化。"]
    }
  ];

  function evalPol(pol) {
    var auto = 0, rev = 0, escaped = 0, caughtErr = 0;
    for (var i = 0; i < CELLS.length; i++) {
      if (pol.review[i]) {
        rev += CELLS[i].n;
        if (CELLS[i].err) caughtErr += CELLS[i].n;
      } else {
        auto += CELLS[i].n;
        if (CELLS[i].err) escaped += CELLS[i].n;
      }
    }
    return { auto: auto, rev: rev, escaped: escaped, caughtErr: caughtErr };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: calibrated + cross-field rule check
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种复核分流策略（或 Tab 后按方向键）：机器跨字段校验比模型自报置信度更可靠，可兼顾 0 静默错与可控人审队列。";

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

    svg = k.svgBox("千万级文档智能：版面表格还原 + 跨字段机器校验 + 高亮人审闭环");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "文档智能分流矩阵：100 个示意抽取字段按置信度与跨字段校验划分，对比只看自信度、双信号校验与全塞人审的漏错与队列负载。");

    if (mob) {
      T(12, 24, "机器跨字段校验胜过模型自信", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "抓出偏乐观错值，控住人审队列", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "100 个示意字段（含 5% 高置信错值）；选策略", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "文档智能校验闭环：跨字段规则抓出模型偏乐观错值，同时控住人审队列", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "预处理（纠偏→版面/表格结构还原→分模板 Schema 抽取）后 100 个示意字段的分流对照", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < POLICIES.length; i++) {
      var pol = POLICIES[i];
      var ev = evalPol(pol);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? pol.mobName : pol.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "漏错 " + ev.escaped + "% · 审 " + ev.rev + "%", 11.5, {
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
      hit.setAttribute("data-pol", pol.id);
      hit.setAttribute("aria-label", pol.name + "：自动通过 " + ev.auto + "%，人审 " + ev.rev + "%，漏错 " + ev.escaped + "%");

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
      T(12, rY + 66, "千万级运维：文件哈希去重、按页限流、重试 3 次进死信。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "千万级规模运维：文件哈希去重 + 幂等断点续跑 + 按页计费限流，单页重试 3 次进死信不阻塞整批，全量重跑先 dry run。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(POLICIES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var pol = POLICIES[sel];
    var ev = evalPol(pol);
    var colMain = ev.escaped > 0 ? RED : (sel === 2 ? BROWN : BP);

    for (var i = 0; i < POLICIES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 0 ? RED : (i === 2 ? BROWN : BP)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 0 ? "rgba(176,52,77,.08)" : (i === 2 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)")) : "none";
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

    /* 2x2 Matrix of the 4 field buckets (left/top) */
    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;
    var gGap = mob ? 8 : 14;
    var cellW = (wTot - gGap) / 2;
    var cellH = mob ? 76 : 74;
    var topY = mob ? 140 : 128;

    for (var ci = 0; ci < 4; ci++) {
      var cl = CELLS[ci];
      var colI = ci % 2, rowI = Math.floor(ci / 2);
      var cx = x0 + colI * (cellW + gGap);
      var cy = topY + rowI * (cellH + gGap);
      var toRev = pol.review[ci];
      var isEscape = !toRev && cl.err;
      var cCol = isEscape ? RED : (toRev ? BROWN : BP);
      var cFill = isEscape ? "rgba(176,52,77,.10)" : (toRev ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.07)");

      dg.appendChild(k.S("rect", {
        x: cx, y: cy, width: cellW, height: cellH, rx: 4,
        fill: cFill, stroke: cCol, "stroke-width": isEscape ? 2 : 1.3
      }));
      dt(cx + 10, cy + 21, mob ? cl.mob : cl.label, mob ? 12 : 13, { fill: INK, "font-weight": 700 });
      dt(cx + cellW - 10, cy + 21, cl.n + "%", 13, { "text-anchor": "end", fill: cCol, "font-weight": 700 });
      var actTxt = isEscape
        ? "✗ 静默漏放（错值入库！）"
        : (toRev ? "→ 进高亮人审（1 点击确认）" : "✓ 自动入库（零人审）");
      dt(cx + 10, cy + (mob ? 44 : 46), mob ? (isEscape ? "✗ 错值漏放!" : (toRev ? "→ 高亮人审" : "✓ 自动通过")) : actTxt, 11.5, {
        fill: cCol, "font-weight": 700
      });
      if (!mob) {
        dt(cx + 10, cy + 64,
          ci === 1 ? "例：金额合计 ≠ 明细之和（模型自报高分）" : (ci === 0 ? "版面/表格还原与规则一致" : "低置信度字段，按金额/风险排序"),
          11.5, { fill: MUTE });
      }
    }

    /* Stacked 100% outcome bar below matrix */
    var barY = topY + 2 * cellH + gGap + (mob ? 22 : 20);
    var barH = 22;
    var wAuto = ((ev.auto - ev.escaped) / 100) * wTot;
    var wEsc = (ev.escaped / 100) * wTot;
    var wRev = (ev.rev / 100) * wTot;

    dg.appendChild(k.S("rect", { x: x0, y: barY, width: wAuto, height: barH, fill: BP, opacity: 0.82 }));
    if (wEsc > 0) dg.appendChild(k.S("rect", { x: x0 + wAuto, y: barY, width: wEsc, height: barH, fill: RED, opacity: 0.9 }));
    dg.appendChild(k.S("rect", { x: x0 + wAuto + wEsc, y: barY, width: wRev, height: barH, fill: BROWN, opacity: 0.85 }));

    dt(x0 + 8, barY + 15, "自动正确 " + (ev.auto - ev.escaped) + "%", 11.5, { fill: "#fff", "font-weight": 700 });
    dt(x0 + wTot - 6, barY + barH + 17,
      "人审队列 " + ev.rev + "% · 静默漏错 " + ev.escaped + "%",
      11.5, { "text-anchor": "end", fill: colMain, "font-weight": 700 });

    if (mob) {
      els.read[0].textContent = pol.mobName + "：漏错 " + ev.escaped + "% · 人审 " + ev.rev + "%";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = pol.descM[0];
      els.read[2].textContent = pol.descM[1];
    } else {
      els.read[0].textContent =
        pol.name + "：自动通过 " + ev.auto + "% · 人审队列 " + ev.rev + "% · 静默漏错 " + ev.escaped + "%";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = pol.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("分流策略", pol.mobName);
    k.addStat("自动入库 / 人审占比", ev.auto + "% / " + ev.rev + "%");
    k.addStat("静默错值逃逸", ev.escaped + "%（" + (ev.escaped === 0 ? "已全拦截" : "风险极高") + "）");
    k.addStat("表格还原前提", "先版面+行列线还原，非纯文本 OCR");
  }

  k.note.textContent = "100 个字段占比为结构示意（非特定票据实测精度）；生产中置信度须按字段单独温度缩放校准，并与跨字段校验联动分流。";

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
