/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 4-store PII propagation & deletion verification map (Logs/Trace, Cache, Vector Index,
 *   Backups/Training Data), grounded strictly in knowledge/full/t6.json["t6q6"].
 * - Exposes the #1 failure mode: masking only in the UI leaves plaintext across all 4 backend stores,
 *   and proves why pre-write redaction (Regex + NER) + verifiable deletion receipts are mandatory.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STORES = [
    { name: "① 應用日誌 / Trace",  mob: "① 日誌/Trace" },
    { name: "② 語義與響應快取",    mob: "② 響應快取" },
    { name: "③ 向量索引 / 檢索庫", mob: "③ 向量索引" },
    { name: "④ 備份 / 訓練語料",   mob: "④ 備份/訓練" }
  ];

  var MODES = [
    {
      id: "ui", name: "1. 僅前端展示層打碼", mobName: "僅前端打碼",
      clean: [false, false, false, false],
      delReceipt: "虛假（僅關工單，下游全留明文）",
      states: ["明文落盤（最大事故源）", "明文快取", "明文嵌入留存", "擴散進備份與訓練集"],
      descD: "最常見事故：介面上打了星號以為脫敏完成，但後端日誌、trace、快取與備份全存明文，事後清洗已擴散到下游！",
      descM: ["前端打碼只是假象：日誌、快取與備份", "全存明文，事後清洗已擴散到下游！"]
    },
    {
      id: "post", name: "2. 落盤後定時清洗", mobName: "事後清洗",
      clean: [true, false, false, false],
      delReceipt: "不完整（快取/向量/備份漏刪）",
      states: ["已脫敏（但寫入視窗曾暴露）", "快取未聯動清除", "向量塊仍可反查", "快照備份殘留明文"],
      descD: "脫敏晚了一步：資料落盤後再清洗，往往已被同步進備份、向量索引與第三方 API 日誌，刪除請求無法穿透。",
      descM: ["落盤後再清洗已擴散進快取、索引與備份，", "刪除請求無法穿透，留合規隱患。"]
    },
    {
      id: "pre", name: "3. 最小化 + 寫入前脫敏 + 刪除回執", mobName: "寫前脫敏+回執",
      clean: [true, true, true, true],
      delReceipt: "可驗證（4/4 抽查確認取不到）",
      states: ["寫前正則+NER 脫敏 + 取樣短留", "按租戶隔離 + 刪除聯動失效", "同步刪向量與倒排索引", "去標識 + 成員推斷測記憶化"],
      descD: "輸入最小化 + 寫入前正則（證件/手機/卡號）與 NER（姓名/機構）雙檢偏召回；刪除請求傳播全鏈並抽查驗證回執。",
      descM: ["最小化 + 寫前正則/NER 雙檢脫敏；", "刪除穿透 4 層並抽查確認取不到。"]
    }
  ];

  function countClean(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 2; // default: pre-write redaction + deletion receipt
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種 PII 治理方案（或 Tab 後按方向鍵）：脫敏必須在寫入前完成，且刪除請求必須穿透索引、快取與備份。";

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
    var H = mob ? 506 : 446;

    svg = k.svgBox("PII 全鏈路治理：寫入前正則+NER 脫敏，刪除穿透 4 類後端儲存");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "PII 儲存與刪除傳播圖：對比僅前端打碼、事後清洗與寫入前脫敏在日誌、快取、向量庫與備份 4 類後端儲存中的明文暴露風險。");

    if (mob) {
      T(12, 24, "PII 脫敏必須在寫入前完成", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "前端打碼＝後端 4 處全留明文", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點治理方案，檢查 4 類儲存暴露面", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "PII 治理三原則：最小化收集、寫入前脫敏（正則+NER）、刪除可驗證穿透", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "日誌與 Trace 是最常見事故源；對照三種方案在 4 類後端儲存中的明文暴露與刪除回執", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var cc = countClean(m.clean);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "安全 " + cc + "/4 處", 11.5, {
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
      hit.setAttribute("aria-label", m.name + "：安全受控 " + cc + "/4 類儲存");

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
      T(12, rY + 66, "第三方 API 須合同約定不訓練、駐留地與子處理者年審。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "供應商與訓練合規：外部 API 須合同明確不用於訓練、資料駐留與子處理者年審；模型用成員推斷/canary 測記憶化。", 11.5, { fill: MUTE });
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
    var cc = countClean(m.clean);
    var leaks = 4 - cc;
    var colMain = leaks === 0 ? BP : (sel === 1 ? BROWN : RED);

    for (var i = 0; i < MODES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? BP : (i === 1 ? BROWN : RED)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(53,83,255,.08)" : (i === 1 ? "rgba(138,90,43,.09)" : "rgba(176,52,77,.08)")) : "none";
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

    /* Ingestion redaction gate banner */
    var gY = mob ? 136 : 126;
    dg.appendChild(k.S("rect", {
      x: x0, y: gY, width: wTot, height: mob ? 42 : 36, rx: 4,
      fill: sel === 2 ? "rgba(53,83,255,.08)" : "rgba(176,52,77,.07)",
      stroke: colMain, "stroke-width": 1.3
    }));
    dt(x0 + wTot / 2, gY + (mob ? 25 : 22),
      sel === 2
        ? (mob ? "寫入前閘門：正則(證件/手機) + NER(姓名/機構)" : "寫入前脫敏閘門（偏召回）：正則（證件/手機/銀行卡）+ NER（姓名/機構/地址）")
        : (mob ? "缺寫入前脫敏 → 明文直接流入下游儲存！" : "缺少寫入前脫敏閘門：含 PII 的原始 Prompt 直接進入後端持久化鏈路"),
      mob ? 11.5 : 12, { "text-anchor": "middle", fill: colMain, "font-weight": 700 });

    /* 4 backend stores */
    var sTop = mob ? 194 : 178;
    var sStep = mob ? 50 : 41;
    var sH = mob ? 42 : 33;

    for (var si = 0; si < STORES.length; si++) {
      var ok = m.clean[si];
      var sy = sTop + si * sStep;
      var sCol = ok ? BP : RED;
      dg.appendChild(k.S("rect", {
        x: x0, y: sy, width: wTot, height: sH, rx: 4,
        fill: ok ? "rgba(53,83,255,.06)" : "rgba(176,52,77,.08)",
        stroke: sCol, "stroke-width": ok ? 1.2 : 1.5
      }));
      if (mob) {
        dt(x0 + 8, sy + 17, STORES[si].mob, 12, { fill: INK, "font-weight": 700 });
        dt(x0 + wTot - 8, sy + 17, ok ? "✓ 受控" : "✗ 明文暴露!", 11.5, {
          "text-anchor": "end", fill: sCol, "font-weight": 700
        });
        dt(x0 + 8, sy + 34, m.states[si], 11.5, { fill: ok ? MUTE : RED });
      } else {
        dt(x0 + 12, sy + 21, STORES[si].name, 12.5, { fill: INK, "font-weight": 700 });
        dt(x0 + 210, sy + 21, m.states[si], 12, { fill: ok ? INK : RED });
        dt(x0 + wTot - 12, sy + 21, ok ? "✓ 脫敏 / 可驗刪" : "✗ 明文殘留!", 12, {
          "text-anchor": "end", fill: sCol, "font-weight": 700
        });
      }
    }

    if (mob) {
      els.read[0].textContent = m.mobName + "：受控 " + cc + "/4 · 明文漏 " + leaks + " 處";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descM[0];
      els.read[2].textContent = m.descM[1];
    } else {
      els.read[0].textContent = m.name + "：安全受控 " + cc + "/4 儲存 · 刪除回執＝" + m.delReceipt;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("治理方案", m.mobName);
    k.addStat("後端受控儲存", cc + " / 4 類");
    k.addStat("明文暴露面", leaks + " 處");
    k.addStat("刪除回執", m.delReceipt);
  }

  k.note.textContent = "結構覆蓋正文 4 類後端儲存（日誌/Trace、快取、向量庫、備份與訓練）；排障需要原文須走臨時授權與審計，不可預設長期留存。";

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
