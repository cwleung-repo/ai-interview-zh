/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 5-state customer-service finite state machine with independent policy engine,
 *   2-phase commit (prepare -> user confirm -> idempotent commit), and full-context human escalation,
 *   grounded in knowledge/full/t8.json["t8q2"].
 * - Zero invented dollar limits or SLAs: uses structural policy outcomes and 4-item handoff packet counts.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STATES = [
    { id: "id",      name: "1. 識別",   mob: "識別" },
    { id: "clarify", name: "2. 澄清槽位", mob: "澄清" },
    { id: "policy",  name: "3. 獨立策略", mob: "策略" },
    { id: "exec",    name: "4. 兩階段寫", mob: "2PC寫" },
    { id: "close",   name: "5. 關閉/交接", mob: "閉環" }
  ];

  var SCENARIOS = [
    {
      id: "ok", name: "1. 合政策退款（2PC 提交）", mobName: "合政策退款",
      activePath: [0, 1, 2, 3, 4], escalated: false, writeDone: true,
      handoff: ["訂單號/金額槽位", "prepare 預覽確認", "冪等鍵 commit", "事件日誌"],
      policyRes: "透過（規則引擎放行）",
      stepNotes: [
        "填槽：訂單號 + 退款訴求",
        "補齊缺失槽位並校驗",
        "程式碼策略層核對視窗與限額",
        "prepare 預覽 → 使用者確認 → 冪等鍵 commit",
        "記錄可審計結果並關閉"
      ],
      descD: "寫操作走 prepare/commit 兩階段：先給使用者確認，再帶冪等鍵落庫；失敗可補償回滾，不因模型換說法而重複退款。",
      descM: ["先 prepare 給使用者確認，再帶冪等鍵 commit；", "失敗可補償回滾，絕不重複退款。"]
    },
    {
      id: "policy", name: "2. 超政策閾值（規則攔截）", mobName: "超政策攔截",
      activePath: [0, 1, 2, 4], escalated: true, writeDone: false,
      handoff: ["結構化槽位", "已執行動作(0)", "完整對話", "命中政策條目"],
      policyRes: "命中閾值 → 強制轉人工",
      stepNotes: [
        "填槽：訂單號 + 超額退款",
        "確認訂單與金額槽位",
        "獨立規則引擎命中金額/視窗閾值 → 禁執行",
        "跳過寫操作（模型無權破例）",
        "帶 4 項上下文交接人工，使用者免重述"
      ],
      descD: "策略層獨立於 prompt（支援熱更新）：命中金額或時間視窗即強制轉人工或拒絕，絕不讓模型自行破例承諾。",
      descM: ["策略層獨立於 prompt，命中閾值禁執行；", "帶 4 項上下文交接人工，杜絕破例承諾。"]
    },
    {
      id: "fail", name: "3. 工具連錯 2 次（硬升級）", mobName: "連錯轉人工",
      activePath: [0, 1, 2, 3, 4], escalated: true, writeDone: false,
      handoff: ["結構化槽位", "失敗動作與錯誤碼", "完整對話", "不可逆狀態標註"],
      policyRes: "策略透過，但下游連錯 2 次",
      stepNotes: [
        "填槽：訂單號 + 改地址",
        "校驗新地址格式槽位",
        "策略層核驗允許修改",
        "寫入連續失敗 2 次 → 補償回滾原地址",
        "觸發硬升級，標註動作可撤銷性交接人工"
      ],
      descD: "連續兩次工具失敗觸發硬升級：先補償回滾防半截狀態，再把槽位、錯誤碼、已執行動作與不可逆標註一併交接人工。",
      descM: ["連錯 2 次先回滾防半截狀態，", "帶錯誤碼與動作清單交接人工。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: policy gate escalation (highlights independent policy & handoff packet)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種客服場景（或 Tab 後按方向鍵）：模型只填槽與話術，寫動作與轉人工由狀態機和獨立策略層拍板。";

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

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 444;

    svg = k.svgBox("客服 Agent 架構：狀態機控流轉、獨立策略控權限、兩階段寫防誤操作");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "客服 Agent 五態狀態機圖：對比合政策兩階段退款、超政策規則攔截與工具連錯兩次帶上下文升級人工。");

    if (mob) {
      T(12, 24, "客服 Agent：狀態機 + 獨立策略", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "模型只填槽，寫動作走 2PC 冪等", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點 3 類場景，檢視狀態流轉與人工交接包", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "客服 Agent：模型只管填槽與話術，策略、兩階段寫與轉人工由程式碼裁決", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "五態狀態機（識別 → 澄清 → 獨立策略 → 兩階段寫 → 關閉/帶上下文交接）；點場景看路徑分叉", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 3 scenario chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < SCENARIOS.length; i++) {
      var sc = SCENARIOS[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? sc.mobName : sc.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, sc.escalated ? "升級人工交接" : "兩階段落庫", 11.5, {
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
      hit.setAttribute("data-sc", sc.id);
      hit.setAttribute("aria-label", sc.name + "：" + sc.policyRes);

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
      T(12, rY + 66, "核心指標：解決率、轉人工率、錯誤動作率（分母=寫次數）。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "核心指標：解決率、轉人工率、錯誤動作率（做錯比不做更貴，分母為總寫操作次數而非總會話數）與 CSAT。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(SCENARIOS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var sc = SCENARIOS[sel];
    var colMain = sc.escalated ? (sel === 2 ? RED : BROWN) : BP;

    for (var i = 0; i < SCENARIOS.length; i++) {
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

    /* 5-state horizontal strip */
    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;
    var gap = mob ? 5 : 12;
    var stW = (wTot - gap * 4) / 5;
    var stY = mob ? 140 : 128;
    var stH = mob ? 44 : 44;

    for (var si = 0; si < STATES.length; si++) {
      var inPath = sc.activePath.indexOf(si) !== -1;
      var sx = x0 + si * (stW + gap);
      var isSpecial = (sel === 1 && si === 2) || (sel === 2 && si === 3) || (si === 4 && sc.escalated);
      var sCol = !inPath ? RULE : (isSpecial ? colMain : BP);
      var sFill = !inPath ? "none" : (isSpecial ? (sel === 2 ? "rgba(176,52,77,.09)" : "rgba(138,90,43,.10)") : "rgba(53,83,255,.08)");
      dg.appendChild(k.S("rect", {
        x: sx, y: stY, width: stW, height: stH, rx: 4,
        fill: sFill, stroke: sCol, "stroke-width": inPath ? 1.5 : 1,
        "stroke-dasharray": inPath ? "none" : "3 3"
      }));
      dt(sx + stW / 2, stY + 19, mob ? STATES[si].mob : STATES[si].name, mob ? 11.5 : 12, {
        "text-anchor": "middle", fill: inPath ? sCol : MUTE, "font-weight": 700
      });
      dt(sx + stW / 2, stY + 35, !inPath ? "跳過" : (si === 4 && sc.escalated ? "轉人工" : "執行"), 11.5, {
        "text-anchor": "middle", fill: inPath ? INK : MUTE
      });
      if (si < 4) {
        dg.appendChild(k.S("line", {
          x1: sx + stW, y1: stY + stH / 2, x2: sx + stW + gap, y2: stY + stH / 2,
          stroke: MUTE, "stroke-width": 1.1
        }));
      }
    }

    /* Step detail trace + Handoff packet box */
    var dTop = mob ? 202 : 190;
    if (mob) {
      for (var mi = 0; mi < 3; mi++) {
        var idxM = mi === 0 ? 2 : (mi === 1 ? 3 : 4);
        var ry = dTop + mi * 46;
        var activeM = sc.activePath.indexOf(idxM) !== -1;
        dg.appendChild(k.S("rect", {
          x: x0, y: ry, width: wTot, height: 38, rx: 4,
          fill: activeM ? "var(--bg-surface)" : "none",
          stroke: activeM ? (idxM === 4 ? colMain : RULE) : RULE,
          "stroke-dasharray": activeM ? "none" : "3 3"
        }));
        dt(x0 + 8, ry + 16, STATES[idxM].name, 11.5, { fill: activeM ? colMain : MUTE, "font-weight": 700 });
        dt(x0 + 8, ry + 32, sc.stepNotes[idxM], 11.5, { fill: activeM ? INK : MUTE });
      }
      /* Compact handoff strip */
      dg.appendChild(k.S("rect", {
        x: x0, y: dTop + 144, width: wTot, height: 48, rx: 4,
        fill: sc.escalated ? "rgba(138,90,43,.08)" : "rgba(53,83,255,.06)",
        stroke: colMain, "stroke-width": 1.3
      }));
      dt(x0 + 8, dTop + 162, sc.escalated ? "人工交接包（4/4 必填，使用者免重述）" : "兩階段閉環憑證（4/4 留痕）", 11.5, {
        fill: colMain, "font-weight": 700
      });
      dt(x0 + 8, dTop + 181, sc.handoff.join(" · "), 11.5, { fill: INK });
    } else {
      /* Left: 5-step execution log; Right: 4-item handoff/audit packet */
      var leftW = 438, rightX = x0 + leftW + 16, rightW = wTot - leftW - 16;
      for (var di = 0; di < 5; di++) {
        var dry = dTop + di * 29;
        var actD = sc.activePath.indexOf(di) !== -1;
        dt(x0 + 4, dry + 16, STATES[di].name, 12, { fill: actD ? colMain : MUTE, "font-weight": 700 });
        dt(x0 + 96, dry + 16, sc.stepNotes[di], 12, { fill: actD ? INK : MUTE });
      }
      dg.appendChild(k.S("rect", {
        x: rightX, y: dTop, width: rightW, height: 146, rx: 4,
        fill: sc.escalated ? "rgba(138,90,43,.07)" : "rgba(53,83,255,.06)",
        stroke: colMain, "stroke-width": 1.4
      }));
      dt(rightX + 12, dTop + 22, sc.escalated ? "轉人工交接包（4/4 必帶）" : "2PC 審計憑證（4/4 留痕）", 12.5, {
        fill: colMain, "font-weight": 700
      });
      for (var hi = 0; hi < sc.handoff.length; hi++) {
        dt(rightX + 12, dTop + 48 + hi * 25, "✓ " + sc.handoff[hi], 12, { fill: INK, "font-weight": 500 });
      }
    }

    if (mob) {
      els.read[0].textContent = sc.mobName + "：" + sc.policyRes;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = sc.descM[0];
      els.read[2].textContent = sc.descM[1];
    } else {
      els.read[0].textContent =
        sc.name + "：經 " + sc.activePath.length + "/5 狀態 · " + sc.policyRes + " · 交接留痕 " + sc.handoff.length + "/4 項";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = sc.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("當前場景", sc.mobName);
    k.addStat("經過狀態數", sc.activePath.length + " / 5 態");
    k.addStat("寫操作執行", sc.writeDone ? "2PC + 冪等鍵提交" : "已攔截或補償回滾");
    k.addStat("交接/留痕欄位", sc.handoff.length + " / 4 項");
  }

  k.note.textContent = "圖示呈現客服 Agent 的確定性控制面：狀態機管轉移、獨立策略層管規則熱更新、寫操作強制 prepare/commit + 冪等鍵、升級人工必帶完整上下文包。";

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
