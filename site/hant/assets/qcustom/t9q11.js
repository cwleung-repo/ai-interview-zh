/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Step-budget execution timeline (max_steps = 4) comparing 3 minimal agent loop outcomes
 *   grounded in knowledge/full/t9.json["t9q11"].
 * - Shows error-as-observation self-recovery, duplicate (tool, args) signature guard, and hard max_steps cutoff.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q11"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MAX_STEPS = 4;
  var TRACES = [
    {
      id: "recover",
      name: "1. 異常回傳自愈",
      mobName: "異常自愈",
      stopReason: "無 tool_calls（正常返回）",
      steps: [
        { s: 1, call: "search(q='全庫')", kind: "obs", res: "err: timeout → 回傳 observation", mobRes: "timeout 回傳" },
        { s: 2, call: "search(q='近7天')", kind: "ok",  res: "ok: 返回 3 條結果", mobRes: "換參成功" },
        { s: 3, call: "無 tool_calls", kind: "done", res: "輸出最終答案並退出", mobRes: "返回答案" }
      ],
      descD: "工具超時不直接拋給使用者，而是包成 `{error, hint}` observation 寫回 messages，模型換引數自愈並在第 3 步完成。",
      descM: ["超時轉 observation 寫回模型，", "換引數自愈，第 3/4 步完成。"]
    },
    {
      id: "dedup",
      name: "2. 重複呼叫攔截",
      mobName: "去重攔截",
      stopReason: "簽名重複（提前熔斷）",
      steps: [
        { s: 1, call: "fetch(id=7)", kind: "obs", res: "err: 503 → 記入 seen", mobRes: "503 記入 seen" },
        { s: 2, call: "fetch(id=7)", kind: "dup", res: "命中重複簽名 → 立即熔斷轉兜底", mobRes: "重複簽名熔斷" }
      ],
      descD: "同一工具 + 相同引數出現兩次即命中去重簽名：第 2 步立刻中斷並轉兜底/人工，省下 50% 步數預算。",
      descM: ["相同 (tool, args) 出現 2 次即熔斷，", "省下 50% 步數，不空燒預算。"]
    },
    {
      id: "budget",
      name: "3. 無去重（硬頂預算）",
      mobName: "撞預算上限",
      stopReason: "觸發 max_steps 硬截斷",
      steps: [
        { s: 1, call: "fetch(id=7)", kind: "obs", res: "err: 503（未去重）", mobRes: "503" },
        { s: 2, call: "fetch(id=7)", kind: "bad", res: "重複空轉 · 燒預算", mobRes: "重複空轉" },
        { s: 3, call: "fetch(id=7)", kind: "bad", res: "重複空轉 · 燒預算", mobRes: "重複空轉" },
        { s: 4, call: "fetch(id=7)", kind: "cut", res: "達到 max_steps=4 程式碼強制截斷", mobRes: "達上限截斷" }
      ],
      descD: "把步數上限交給 prompt 自覺遵守會反覆重試；必須由程式碼硬控 max_steps 並在超限時返回部分結果。",
      descM: ["僅靠 prompt 限制會反覆空轉，", "必須由程式碼在 max_steps=4 硬截斷。"]
    }
  ];

  function statsOf(tr) {
    var used = tr.steps.length;
    var obsErr = 0, dupCnt = 0;
    var seen = {};
    for (var i = 0; i < tr.steps.length; i++) {
      var st = tr.steps[i];
      if (st.kind === "obs") obsErr++;
      if (st.call !== "無 tool_calls") {
        if (seen[st.call]) dupCnt++;
        seen[st.call] = true;
      }
    }
    var saved = MAX_STEPS - used;
    var savedPct = (saved / MAX_STEPS) * 100;
    return { used: used, saved: saved, savedPct: savedPct, obsErr: obsErr, dupCnt: dupCnt };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: dedup guard (highlights the signature loop-protection mechanism)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種執行軌跡（或 Tab 後按方向鍵）：對比異常回傳自愈、重複簽名提前熔斷與程式碼硬控 max_steps 截斷。";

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
    var H = mob ? 506 : 444;

    svg = k.svgBox("最小 Agent 迴圈：異常回傳、去重簽名與 max_steps 硬預算");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "最小 Agent 迴圈步數預算時間線（max_steps=4）：對比異常轉 observation 自愈、重複呼叫簽名熔斷與撞上限硬截斷。");

    if (mob) {
      T(12, 24, "Agent 迴圈三道程式碼終止條件：", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "無工具 / 去重熔斷 / 硬預算上限", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "設 max_steps = 4（示意預算）；選軌跡看停機點", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "最小 Agent 迴圈三道終止條件：無 tool_calls / 重複簽名熔斷 / max_steps 硬截斷", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "設步數預算 max_steps = 4（結構示意）；工具異常先回傳模型自修正，連錯或重複由程式碼強停", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 3 selectable execution traces */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < TRACES.length; i++) {
      var tr = TRACES[i];
      var st = statsOf(tr);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? tr.mobName : tr.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, st.used + "/" + MAX_STEPS + " 步", 11.5, {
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
      hit.setAttribute("data-trace", tr.id);
      hit.setAttribute("aria-label", tr.name + "：消耗 " + st.used + "/" + MAX_STEPS + " 步，" + tr.stopReason);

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
            e.preventDefault(); select(Math.min(TRACES.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(TRACES.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Static step-budget axis (0..4 steps) */
    var axX0 = mob ? 20 : 40;
    var axX1 = mob ? 340 : 684;
    var axY = mob ? 174 : 162;
    els.ax = { x0: axX0, x1: axX1, y: axY };

    T(axX0, axY - 26, mob ? "預算尺 (max=4)" : "步數預算尺（max_steps = 4）", 12, { fill: INK, "font-weight": 700 });
    LN(axX0, axY, axX1, axY, { stroke: INK, "stroke-width": 1.3 });
    for (var s = 0; s <= MAX_STEPS; s++) {
      var sx = axX0 + (s / MAX_STEPS) * (axX1 - axX0);
      LN(sx, axY - 4, sx, axY + 5, { stroke: s === MAX_STEPS ? RED : INK, "stroke-width": s === MAX_STEPS ? 1.8 : 1 });
      T(sx, axY + 18, s === MAX_STEPS ? "步 4(上限)" : ("步 " + s), 11.5, {
        "text-anchor": s === MAX_STEPS ? "end" : (s === 0 ? "start" : "middle"),
        fill: s === MAX_STEPS ? RED : MUTE, "font-weight": s === MAX_STEPS ? 700 : 400
      });
    }

    /* Dynamic step timeline + pointed annotation */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Bottom readout */
    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "寫操作須白名單 + 二次確認 + 冪等鍵，全程留日誌覆盤。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "安全邊界：工具白名單 + JSON Schema 引數校驗；轉賬/發郵件/刪資料須二次確認與冪等鍵，全程落審計日誌。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(TRACES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var tr = TRACES[sel];
    var st = statsOf(tr);
    var isBad = sel === 2;
    var ax = els.ax;

    for (var i = 0; i < TRACES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? RED : (i === 1 ? BROWN : BP)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(176,52,77,.08)" : (i === 1 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)")) : "none";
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

    /* Consumed budget bar along the 0..4 axis */
    var barEnd = ax.x0 + (st.used / MAX_STEPS) * (ax.x1 - ax.x0);
    var barCol = isBad ? RED : (sel === 1 ? BROWN : BP);
    dg.appendChild(k.S("rect", {
      x: ax.x0, y: ax.y - 16, width: Math.max(4, barEnd - ax.x0), height: 12, rx: 2,
      fill: barCol, opacity: 0.88
    }));
    /* Pointed annotation at stop point */
    var stopAnchor = mob ? "end" : (st.used >= 3 ? "end" : "start");
    var stopX = mob ? ax.x1 : (stopAnchor === "end" ? (barEnd - 2) : (barEnd + 6));
    dt(stopX, ax.y - 26,
      st.saved > 0 ? ("停於步 " + st.used + "（省 " + st.savedPct.toFixed(0) + "% 預算）") : "撞滿 4/4 步硬上限！",
      mob ? 11.5 : 12, { "text-anchor": stopAnchor, fill: barCol, "font-weight": 700 });

    /* Step-by-step execution rows */
    var rowTop = mob ? 206 : 198;
    var rowStep = mob ? 48 : 37;
    var rowH = mob ? 40 : 30;
    var xL = mob ? 10 : 16;
    var wRow = mob ? 340 : 688;

    for (var j = 0; j < MAX_STEPS; j++) {
      var ry = rowTop + j * rowStep;
      if (j < tr.steps.length) {
        var sp = tr.steps[j];
        var sCol = (sp.kind === "bad" || sp.kind === "cut") ? RED
          : (sp.kind === "dup" || sp.kind === "obs" ? BROWN : BP);
        var sFill = (sp.kind === "bad" || sp.kind === "cut") ? "rgba(176,52,77,.07)"
          : (sp.kind === "dup" || sp.kind === "obs" ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.07)");
        dg.appendChild(k.S("rect", {
          x: xL, y: ry, width: wRow, height: rowH, rx: 4,
          fill: sFill, stroke: sCol, "stroke-width": 1.3
        }));
        if (mob) {
          dt(xL + 8, ry + 16, "步 " + sp.s + " · " + sp.call, 12, { fill: INK, "font-weight": 700 });
          dt(xL + 8, ry + 33, sp.mobRes, 11.5, { fill: sCol, "font-weight": 600 });
        } else {
          dt(xL + 12, ry + 20, "Step " + sp.s, 12, { fill: sCol, "font-weight": 700 });
          dt(xL + 74, ry + 20, sp.call, 12.5, { fill: INK, "font-weight": 600 });
          dt(xL + wRow - 12, ry + 20, sp.res, 12, { "text-anchor": "end", fill: sCol, "font-weight": 600 });
        }
      } else {
        /* Unspent saved step slot */
        dg.appendChild(k.S("rect", {
          x: xL, y: ry, width: wRow, height: rowH, rx: 4,
          fill: "none", stroke: RULE, "stroke-width": 1, "stroke-dasharray": "4 3"
        }));
        dt(xL + wRow / 2, ry + (mob ? 24 : 20), "步 " + (j + 1) + " 未消耗（已提前停機，省下預算）", 11.5, {
          "text-anchor": "middle", fill: MUTE
        });
      }
    }

    if (mob) {
      els.read[0].textContent = tr.mobName + "：" + st.used + "/" + MAX_STEPS + " 步 · " + tr.stopReason;
      els.read[0].style.fill = barCol;
      els.read[1].textContent = tr.descM[0];
      els.read[2].textContent = tr.descM[1];
    } else {
      els.read[0].textContent =
        tr.name + "：消耗 " + st.used + "/" + MAX_STEPS + " 步（省 " + st.savedPct.toFixed(0) + "% 預算）· 終止原因＝" + tr.stopReason;
      els.read[0].style.fill = barCol;
      els.read[1].textContent = tr.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("消耗步數 / 預算", st.used + " / " + MAX_STEPS + " 步（省 " + st.savedPct.toFixed(0) + "%）");
    k.addStat("重複呼叫簽名", st.dupCnt + " 次");
    k.addStat("異常回傳 observation", st.obsErr + " 次");
    k.addStat("終止條件", tr.stopReason);
  }

  k.note.textContent = "以 max_steps = 4 的示意預算演示最小 Agent 迴圈骨架：dispatch 字典 + JSON Schema 校驗 + 異常轉 observation + (tool, args) 去重 + 程式碼硬控預算。";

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
