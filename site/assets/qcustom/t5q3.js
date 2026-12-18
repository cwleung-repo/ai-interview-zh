/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Paired Per-Sample Evaluation Gate (McNemar 2x2 / paired diff across 8 stratified samples)
 *   exposing how flat aggregate score hides critical regressions, plus variance control & blind holdout,
 *   grounded in knowledge/full/t5.json["t5q3"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // 8 paired evaluation cases across 3 strata (Core Must-Not-Drop, Edge/Adversarial, Incident Regressions)
  var CASES = [
    { id: "S1", grp: "核心", must: true },
    { id: "S2", grp: "核心", must: true },
    { id: "S3", grp: "核心", must: true },
    { id: "S4", grp: "事故", must: true },
    { id: "S5", grp: "事故", must: true },
    { id: "S6", grp: "边界", must: false },
    { id: "S7", grp: "边界", must: false },
    { id: "S8", grp: "对抗", must: false }
  ];

  // Old version pass array: [1,1,1,1,1,0,0,1] -> 6/8 = 75%
  var OLD_PASS = [1, 1, 1, 1, 1, 0, 0, 1];

  var RELEASES = [
    {
      id: "flat",
      shortM: "均分持平陷阱",
      shortD: "总分持平（但事故用例回退!）",
      newPass: [1, 1, 1, 0, 0, 1, 1, 1], // 6/8 = 75%, +2 edge gained, -2 must-not-drop incident regressed!
      blind: "未过盲测",
      gate: "阻断发布（逐条回退必查）",
      warn: true,
      descD: "新旧总分都是 6/8（75%），只看均分就会放行！逐条配对 diff 立刻暴露：边界涨 2 条，但 2 条历史事故用例复活回退。",
      descM1: "新旧总分同为 75% 看似持平，",
      descM2: "逐条配对 diff 却暴露 2 条历史事故回退！"
    },
    {
      id: "flaky",
      shortM: "高方差Flaky",
      shortD: "未固定解码/缓存（门禁抖动）",
      newPass: [1, 1, 0, 1, 1, 1, 0, 0], // noisy 5/8
      blind: "抖动无法复现",
      gate: "门禁失信（易被团队绕过）",
      warn: true,
      descD: "不固定温度与解码策略、不按样本+rubric 双键缓存评委，门禁会反复抖动；先测同版本方差再定阈值，否则必被绕过。",
      descM1: "不固定解码参数与双键缓存会导致门禁 flaky，",
      descM2: "先测同版本方差再定阈值，否则必被绕过。"
    },
    {
      id: "pass",
      shortM: "配对显著过关",
      shortD: "配对显著提升 + 盲测过关",
      newPass: [1, 1, 1, 1, 1, 1, 1, 1], // 8/8 = 100%, +2 improved, 0 regressed
      blind: "独立盲测集通过",
      gate: "准许小流量灰度（按用户哈希）",
      warn: false,
      descD: "必守核心与历史事故零回退，边界净增 2 条且独立盲测通过；按用户哈希小流量灰度，合看解决率、p95 延迟与成本。",
      descM1: "核心与事故零回退，配对净增 +2 且过盲测，",
      descM2: "准许按用户哈希灰度，达回滚线立刻切回。"
    },
    {
      id: "conflict",
      shortM: "离线在线打架",
      shortD: "离线微涨但在线投诉上升",
      newPass: [1, 1, 1, 1, 1, 1, 0, 1], // 7/8 offline looks good, but online diverges
      blind: "评估集已过拟合/失真",
      gate: "以在线为准，回流样本修评估集",
      warn: true,
      descD: "离线与在线冲突时以在线为准（确认分流正确后），说明评估集不再代表真实流量或被调优过拟合；把线上失败样本回流修集。",
      descM1: "离线与在线打架时以在线指标为准，",
      descM2: "将线上失败样本回流评估集并换新盲测题。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0; // start on flat-score illusion
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种发布候选（或 Tab + 方向键）：在同批 8 条分层样本上做逐条配对 diff，揭穿“总分持平”掩盖的回退。";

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

    svg = k.svgBox("评估门禁与回归测试：逐条配对 Diff 与防门禁腐化");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "发布回归评估门禁交互图：展示8条分层样本的新旧逐条配对结果、McNemar净变与门禁结论");

    var cur = RELEASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    // Compute exact paired stats
    var oldCnt = 0, newCnt = 0, gained = 0, regressed = 0, mustReg = 0;
    for (var i = 0; i < CASES.length; i++) {
      oldCnt += OLD_PASS[i];
      newCnt += cur.newPass[i];
      if (!OLD_PASS[i] && cur.newPass[i]) gained++;
      if (OLD_PASS[i] && !cur.newPass[i]) {
        regressed++;
        if (CASES[i].must) mustReg++;
      }
    }
    var oldPct = Math.round((oldCnt / CASES.length) * 100);
    var newPct = Math.round((newCnt / CASES.length) * 100);

    T(16, 24, mob ? "回归门禁：逐条配对而非只看均分" : "发布回归门禁：同批样本逐条配对 Diff（McNemar / 配对 Bootstrap 示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种发布场景（S1–S5 必守核心/事故）" : "点下方 4 种发布场景（S1–S5 为“必须不降”核心与历史事故用例），看逐条配对如何拦住回退", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      RELEASES.forEach(function (r, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (r.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-rel": r.id,
          "aria-label": r.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (r.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, r.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % RELEASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + RELEASES.length - 1) % RELEASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      RELEASES.forEach(function (r, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (r.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-rel": r.id,
          "aria-label": r.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (r.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, r.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % RELEASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + RELEASES.length - 1) % RELEASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Paired sample matrix
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 220;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 23, "同批 8 条分层样本逐条配对矩阵（蓝=+改好，棕=-回退，灰=无变化）", 12, { fill: INK, "font-weight": "700" });

      var cL = 104, cellW = 72;
      T(28, pY + 72, "旧版基线", 12, { fill: MUTE, "font-weight": "600" });
      T(28, pY + 118, "新版候选", 12, { fill: INK, "font-weight": "700" });
      T(28, pY + 162, "逐条 Diff", 12, { fill: mainCol, "font-weight": "700" });

      CASES.forEach(function (cs, idx) {
        var cx = cL + idx * cellW;
        var o = OLD_PASS[idx], n = cur.newPass[idx];
        var diff = n - o; // +1 gain, -1 regress, 0 same
        T(cx + cellW / 2 - 4, pY + 46, cs.id + "·" + cs.grp, 11.5, {
          "text-anchor": "middle", fill: cs.must ? INK : MUTE, "font-weight": cs.must ? "700" : "400"
        });
        // Old cell
        S("rect", { x: cx + 4, y: pY + 54, width: cellW - 14, height: 30, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
        T(cx + cellW / 2 - 3, pY + 73, o ? "过" : "败", 11.5, { "text-anchor": "middle", fill: o ? INK : MUTE });
        // New cell
        var nFill = diff > 0 ? "rgba(29,78,216,0.14)" : (diff < 0 ? "rgba(138,90,43,0.18)" : "rgba(100,116,139,0.08)");
        var nStr = diff > 0 ? BP : (diff < 0 ? BROWN : RULE);
        S("rect", { x: cx + 4, y: pY + 98, width: cellW - 14, height: 30, rx: 4, fill: nFill, stroke: nStr, "stroke-width": diff !== 0 ? 1.5 : 1 });
        T(cx + cellW / 2 - 3, pY + 117, n ? "过" : "败", 11.5, {
          "text-anchor": "middle", fill: diff > 0 ? BP : (diff < 0 ? BROWN : INK), "font-weight": diff !== 0 ? "700" : "500"
        });
        // Diff label
        T(cx + cellW / 2 - 3, pY + 162, diff > 0 ? "+改好" : (diff < 0 ? "-回退!" : "持平"), 11.5, {
          "text-anchor": "middle", fill: diff > 0 ? BP : (diff < 0 ? BROWN : MUTE), "font-weight": diff !== 0 ? "700" : "400"
        });
      });

      T(28, pY + 202, "总分对比：" + oldPct + "% → " + newPct + "%   ｜   配对变化：+" + gained + " 改好 / -" + regressed + " 回退（必守区回退 " + mustReg + " 条）   ｜   " + cur.blind, 11.5, {
        fill: mainCol, "font-weight": "700"
      });
    } else {
      // Mobile 2x4 paired sample grid
      T(26, pY + 21, "8 条分层样本配对（旧→新，棕=回退）", 12, { fill: INK, "font-weight": "700" });
      var gw = (W - 52 - 18) / 4;
      CASES.forEach(function (cs, idx) {
        var col = idx % 4, row = Math.floor(idx / 4);
        var gx = 26 + col * (gw + 6), gy = pY + 34 + row * 72;
        var o = OLD_PASS[idx], n = cur.newPass[idx], diff = n - o;
        S("rect", {
          x: gx, y: gy, width: gw, height: 62, rx: 4,
          fill: diff > 0 ? "rgba(29,78,216,0.12)" : (diff < 0 ? "rgba(138,90,43,0.16)" : "rgba(100,116,139,0.06)"),
          stroke: diff > 0 ? BP : (diff < 0 ? BROWN : RULE), "stroke-width": diff !== 0 ? 1.4 : 0.9
        });
        T(gx + gw / 2, gy + 18, cs.id + "·" + cs.grp, 11.5, { "text-anchor": "middle", fill: cs.must ? INK : MUTE, "font-weight": cs.must ? "700" : "400" });
        T(gx + gw / 2, gy + 38, (o ? "过" : "败") + "→" + (n ? "过" : "败"), 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "600" });
        T(gx + gw / 2, gy + 55, diff > 0 ? "+改好" : (diff < 0 ? "-回退!" : "持平"), 11.5, {
          "text-anchor": "middle", fill: diff > 0 ? BP : (diff < 0 ? BROWN : MUTE), "font-weight": diff !== 0 ? "700" : "400"
        });
      });

      T(26, pY + 206, "均分 " + oldPct + "%→" + newPct + "% ｜ 净变 +" + gained + " / -" + regressed + "（必守回退 " + mustReg + "）", 11.5, {
        fill: mainCol, "font-weight": "700"
      });
      T(26, pY + 234, "盲测与在线校验：" + cur.blind, 11.5, { fill: MUTE });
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
      T(28, rY + 23, "门禁结论：" + cur.gate, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "防门禁腐化：做迭代的人无权私自改阈值；留一份不参与调优的盲测集并长期存档阈值修改记录。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "门禁：" + cur.gate, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "迭代者无权改阈值，保留独立盲测集防过拟合。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("新旧总分对比", oldPct + "% → " + newPct + "%（" + oldCnt + "/8 → " + newCnt + "/8）");
    k.addStat("逐条配对变化", "+" + gained + " 改好 / -" + regressed + " 回退（必守回退 " + mustReg + "）");
    k.addStat("门禁放行结论", cur.gate);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "评估门禁绝不能简化成一个总分阈值：必须在同批分层样本上做逐条配对检验（McNemar / 配对 bootstrap），控制方差并配盲测集与在线灰度兜底。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
