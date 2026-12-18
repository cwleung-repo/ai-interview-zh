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
    { id: "S6", grp: "邊界", must: false },
    { id: "S7", grp: "邊界", must: false },
    { id: "S8", grp: "對抗", must: false }
  ];

  // Old version pass array: [1,1,1,1,1,0,0,1] -> 6/8 = 75%
  var OLD_PASS = [1, 1, 1, 1, 1, 0, 0, 1];

  var RELEASES = [
    {
      id: "flat",
      shortM: "均分持平陷阱",
      shortD: "總分持平（但事故用例回退!）",
      newPass: [1, 1, 1, 0, 0, 1, 1, 1], // 6/8 = 75%, +2 edge gained, -2 must-not-drop incident regressed!
      blind: "未過盲測",
      gate: "阻斷髮布（逐條回退必查）",
      warn: true,
      descD: "新舊總分都是 6/8（75%），只看均分就會放行！逐條配對 diff 立刻暴露：邊界漲 2 條，但 2 條歷史事故用例復活回退。",
      descM1: "新舊總分同為 75% 看似持平，",
      descM2: "逐條配對 diff 卻暴露 2 條歷史事故回退！"
    },
    {
      id: "flaky",
      shortM: "高方差Flaky",
      shortD: "未固定解碼/快取（門禁抖動）",
      newPass: [1, 1, 0, 1, 1, 1, 0, 0], // noisy 5/8
      blind: "抖動無法復現",
      gate: "門禁失信（易被團隊繞過）",
      warn: true,
      descD: "不固定溫度與解碼策略、不按樣本+rubric 雙鍵快取評委，門禁會反覆抖動；先測同版本方差再定閾值，否則必被繞過。",
      descM1: "不固定解碼引數與雙鍵快取會導致門禁 flaky，",
      descM2: "先測同版本方差再定閾值，否則必被繞過。"
    },
    {
      id: "pass",
      shortM: "配對顯著過關",
      shortD: "配對顯著提升 + 盲測過關",
      newPass: [1, 1, 1, 1, 1, 1, 1, 1], // 8/8 = 100%, +2 improved, 0 regressed
      blind: "獨立盲測集透過",
      gate: "准許小流量灰度（按使用者雜湊）",
      warn: false,
      descD: "必守核心與歷史事故零回退，邊界淨增 2 條且獨立盲測透過；按使用者雜湊小流量灰度，合看解決率、p95 延遲與成本。",
      descM1: "核心與事故零回退，配對淨增 +2 且過盲測，",
      descM2: "准許按使用者雜湊灰度，達回滾線立刻切回。"
    },
    {
      id: "conflict",
      shortM: "離線線上打架",
      shortD: "離線微漲但線上投訴上升",
      newPass: [1, 1, 1, 1, 1, 1, 0, 1], // 7/8 offline looks good, but online diverges
      blind: "評估集已過擬合/失真",
      gate: "以線上為準，迴流樣本修評估集",
      warn: true,
      descD: "離線與線上衝突時以線上為準（確認分流正確後），說明評估集不再代表真實流量或被調優過擬合；把線上失敗樣本回流修集。",
      descM1: "離線與線上打架時以線上指標為準，",
      descM2: "將線上失敗樣本回流評估集並換新盲測題。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0; // start on flat-score illusion
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種釋出候選（或 Tab + 方向鍵）：在同批 8 條分層樣本上做逐條配對 diff，揭穿“總分持平”掩蓋的回退。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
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

    svg = k.svgBox("評估門禁與迴歸測試：逐條配對 Diff 與防門禁腐化");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "釋出迴歸評估門禁互動圖：展示8條分層樣本的新舊逐條配對結果、McNemar淨變與門禁結論");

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

    T(16, 24, mob ? "迴歸門禁：逐條配對而非只看均分" : "釋出迴歸門禁：同批樣本逐條配對 Diff（McNemar / 配對 Bootstrap 示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種釋出場景（S1–S5 必守核心/事故）" : "點下方 4 種釋出場景（S1–S5 為“必須不降”核心與歷史事故用例），看逐條配對如何攔住回退", 11.5, {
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
      T(28, pY + 23, "同批 8 條分層樣本逐條配對矩陣（藍=+改好，棕=-回退，灰=無變化）", 12, { fill: INK, "font-weight": "700" });

      var cL = 104, cellW = 72;
      T(28, pY + 72, "舊版基線", 12, { fill: MUTE, "font-weight": "600" });
      T(28, pY + 118, "新版候選", 12, { fill: INK, "font-weight": "700" });
      T(28, pY + 162, "逐條 Diff", 12, { fill: mainCol, "font-weight": "700" });

      CASES.forEach(function (cs, idx) {
        var cx = cL + idx * cellW;
        var o = OLD_PASS[idx], n = cur.newPass[idx];
        var diff = n - o; // +1 gain, -1 regress, 0 same
        T(cx + cellW / 2 - 4, pY + 46, cs.id + "·" + cs.grp, 11.5, {
          "text-anchor": "middle", fill: cs.must ? INK : MUTE, "font-weight": cs.must ? "700" : "400"
        });
        // Old cell
        S("rect", { x: cx + 4, y: pY + 54, width: cellW - 14, height: 30, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
        T(cx + cellW / 2 - 3, pY + 73, o ? "過" : "敗", 11.5, { "text-anchor": "middle", fill: o ? INK : MUTE });
        // New cell
        var nFill = diff > 0 ? "rgba(29,78,216,0.14)" : (diff < 0 ? "rgba(138,90,43,0.18)" : "rgba(100,116,139,0.08)");
        var nStr = diff > 0 ? BP : (diff < 0 ? BROWN : RULE);
        S("rect", { x: cx + 4, y: pY + 98, width: cellW - 14, height: 30, rx: 4, fill: nFill, stroke: nStr, "stroke-width": diff !== 0 ? 1.5 : 1 });
        T(cx + cellW / 2 - 3, pY + 117, n ? "過" : "敗", 11.5, {
          "text-anchor": "middle", fill: diff > 0 ? BP : (diff < 0 ? BROWN : INK), "font-weight": diff !== 0 ? "700" : "500"
        });
        // Diff label
        T(cx + cellW / 2 - 3, pY + 162, diff > 0 ? "+改好" : (diff < 0 ? "-回退!" : "持平"), 11.5, {
          "text-anchor": "middle", fill: diff > 0 ? BP : (diff < 0 ? BROWN : MUTE), "font-weight": diff !== 0 ? "700" : "400"
        });
      });

      T(28, pY + 202, "總分對比：" + oldPct + "% → " + newPct + "%   ｜   配對變化：+" + gained + " 改好 / -" + regressed + " 回退（必守區回退 " + mustReg + " 條）   ｜   " + cur.blind, 11.5, {
        fill: mainCol, "font-weight": "700"
      });
    } else {
      // Mobile 2x4 paired sample grid
      T(26, pY + 21, "8 條分層樣本配對（舊→新，棕=回退）", 12, { fill: INK, "font-weight": "700" });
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
        T(gx + gw / 2, gy + 38, (o ? "過" : "敗") + "→" + (n ? "過" : "敗"), 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "600" });
        T(gx + gw / 2, gy + 55, diff > 0 ? "+改好" : (diff < 0 ? "-回退!" : "持平"), 11.5, {
          "text-anchor": "middle", fill: diff > 0 ? BP : (diff < 0 ? BROWN : MUTE), "font-weight": diff !== 0 ? "700" : "400"
        });
      });

      T(26, pY + 206, "均分 " + oldPct + "%→" + newPct + "% ｜ 淨變 +" + gained + " / -" + regressed + "（必守回退 " + mustReg + "）", 11.5, {
        fill: mainCol, "font-weight": "700"
      });
      T(26, pY + 234, "盲測與線上校驗：" + cur.blind, 11.5, { fill: MUTE });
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
      T(28, rY + 23, "門禁結論：" + cur.gate, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "防門禁腐化：做迭代的人無權私自改閾值；留一份不參與調優的盲測集並長期存檔閾值修改記錄。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "門禁：" + cur.gate, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "迭代者無權改閾值，保留獨立盲測集防過擬合。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("新舊總分對比", oldPct + "% → " + newPct + "%（" + oldCnt + "/8 → " + newCnt + "/8）");
    k.addStat("逐條配對變化", "+" + gained + " 改好 / -" + regressed + " 回退（必守回退 " + mustReg + "）");
    k.addStat("門禁放行結論", cur.gate);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "評估門禁絕不能簡化成一個總分閾值：必須在同批分層樣本上做逐條配對檢驗（McNemar / 配對 bootstrap），控制方差並配盲測集與線上灰度兜底。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
