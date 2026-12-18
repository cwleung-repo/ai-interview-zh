/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 3-Layer Agent Memory Architecture (Working / Episodic / Semantic) showing distinct
 *   write cadence, lifecycle/TTL, recall scoring (relevance x importance x time decay), conflict versioning,
 *   and memory pollution failure mode, grounded in knowledge/full/t3.json["t3q6"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var LAYERS = [
    {
      id: "working",
      shortM: "工作記憶",
      shortD: "工作記憶（當前上下文視窗）",
      store: "當前會話 Context Window",
      write: "每輪即時更新（容量有限）",
      ttl: "隨會話結束立即消失",
      recall: "直接可見；注入過多長期記憶會擠掉當前任務",
      warn: false,
      descD: "工作記憶就是當前視窗，容量有限、隨會話消亡；外部記憶注入必須設預算上限，否則擠掉當前任務資訊讓回答變泛。",
      descM1: "工作記憶即當前上下文視窗，隨會話消失；",
      descM2: "注入外部記憶須設預算上限，防擠掉當前任務。"
    },
    {
      id: "episodic",
      shortM: "情節記憶",
      shortD: "情節記憶（歷史摘要與關鍵事件）",
      store: "事件日誌 / 會話摘要索引",
      write: "按事件觸發（任務完成 / 使用者糾正 / 明確要求）",
      ttl: "帶時間衰減與 TTL（舊任務狀態會過期）",
      recall: "綜合相關性 × 重要性 × 時間衰減",
      warn: false,
      descD: "回答“上次我們改了什麼”；按事件觸發寫入而非每輪全寫，召回時加時間衰減避免過期任務狀態誤導當前輪。",
      descM1: "記錄歷史會話摘要與關鍵事件，按事件觸發寫入，",
      descM2: "召回須疊加時間衰減，防止過期任務狀態干擾。"
    },
    {
      id: "semantic",
      shortM: "語義記憶",
      shortD: "語義記憶（穩定偏好與確認事實）",
      store: "結構化鍵值 KV / 向量庫（帶時間戳與來源）",
      write: "去重比對後寫入；新事實覆蓋舊值並留歷史版本",
      ttl: "長週期 + 使用者可檢視/糾正/顯式刪除",
      recall: "只取少量高置信條目；分數相近且衝突時寧不注入",
      warn: false,
      descD: "存放穩定偏好與已確認約束；衝突時帶時間戳和來源覆蓋舊值並留歷史版本，無法判斷則降權而非誤刪，並支援使用者刪改。",
      descM1: "存穩定偏好與約束，寫入前去重並帶時間戳與來源；",
      descM2: "必須開放使用者檢視、糾正與刪除入口以保合規與信任。"
    },
    {
      id: "pollute",
      shortM: "汙染與混庫故障",
      shortD: "痛點：全量原文混存 / 錯誤摘要永久汙染",
      store: "三層混成一庫 + 跨使用者共享（高危!）",
      write: "每輪無差別全寫（噪聲固化、矛盾並存）",
      ttl: "無 TTL 無刪除（錯誤前提越用越像真的）",
      recall: "同時召回互相矛盾的記憶，行為不可復現",
      warn: true,
      descD: "最危險是記憶汙染與跨使用者洩密：錯誤摘要寫入後每輪都順著錯前提推理；混庫後也無法單獨清理短期噪聲。",
      descM1: "全量原文混存且每輪亂寫會固化錯誤摘要，",
      descM2: "導致跨使用者洩密、矛盾召回與無法分層刪除。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on Semantic memory
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 3 層記憶與故障態（或 Tab + 方向鍵）：對比工作、情節、語義三層的寫入時機、生命週期與防汙染機制。";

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
    var H = mob ? 520 : 448;

    svg = k.svgBox("Agent 三層記憶架構：工作、情節、語義分離與防汙染");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 三層記憶架構與衝突遺忘治理互動圖");

    var cur = LAYERS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "Agent 記憶：三層分治防汙染" : "Agent 記憶架構：工作 / 情節 / 語義三層分治與衝突遺忘（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 個視角，對比寫入頻次、TTL 與召回規則" : "點下方 4 個視角，看三層記憶如何分庫隔離、按事件觸發寫入並治理衝突與遺忘", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      LAYERS.forEach(function (ly, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (ly.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-layer": ly.id,
          "aria-label": ly.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (ly.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, ly.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % LAYERS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + LAYERS.length - 1) % LAYERS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      LAYERS.forEach(function (ly, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (ly.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-layer": ly.id,
          "aria-label": ly.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (ly.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, ly.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % LAYERS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + LAYERS.length - 1) % LAYERS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Left 3-tier vertical stack visualization
      var sx = 28, sw = 200;
      var stack = [
        { idx: 0, t: "工作記憶 Working", sub: "當前視窗 · 隨會話消" },
        { idx: 1, t: "情節記憶 Episodic", sub: "歷史摘要 · 事件觸發" },
        { idx: 2, t: "語義記憶 Semantic", sub: "偏好事實 · 版本+TTL" }
      ];
      stack.forEach(function (st, si) {
        var sy = pY + 22 + si * 62;
        var hi = (sel === st.idx) || cur.warn;
        var stCol = cur.warn ? BROWN : (sel === st.idx ? BP : RULE);
        S("rect", {
          x: sx, y: sy, width: sw, height: 50, rx: 5,
          fill: hi ? (cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "rgba(100,116,139,0.06)",
          stroke: stCol, "stroke-width": hi ? 1.5 : 1,
          "stroke-dasharray": cur.warn ? "4 3" : "none"
        });
        T(sx + 12, sy + 21, st.t, 12, { fill: hi ? stCol : INK, "font-weight": "700" });
        T(sx + 12, sy + 40, cur.warn ? "混成一庫·無法分層刪!" : st.sub, 11.5, { fill: cur.warn ? BROWN : MUTE });
      });

      // Right: Detailed governance panel for selected layer
      var rx = 248, rw = W - 28 - rx;
      T(rx, pY + 24, cur.shortD, 12.5, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "儲存形態", v: cur.store },
        { k: "寫入策略", v: cur.write },
        { k: "週期/治理", v: cur.ttl },
        { k: "召回約束", v: cur.recall }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 38 + ri * 42;
        S("rect", { x: rx, y: ry, width: rw, height: 34, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 1 || ri === 2 ? mainCol : RULE });
        T(rx + 10, ry + 21, r.k + "：" + r.v, 11.5, { fill: INK, "font-weight": ri === 1 ? "600" : "500" });
      });
    } else {
      T(26, pY + 21, cur.shortD.slice(0, 22), 12, { fill: mainCol, "font-weight": "700" });
      var mRows = [
        { k: "儲存", v: cur.store },
        { k: "寫入", v: cur.write },
        { k: "治理", v: cur.ttl },
        { k: "召回", v: cur.recall }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 34 + ri * 54;
        S("rect", { x: 26, y: ry, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 1 ? mainCol : RULE });
        T(34, ry + 18, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, ry + 37, r.v.slice(0, 24), 11.5, { fill: INK, "font-weight": "600" });
      });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "記憶 vs RAG：RAG 是隻讀外部知識源；記憶有寫入、去重、衝突合併與合規刪除，治理成本遠高於 RAG", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "原則：少而準才敢注入；按使用者嚴格隔離記憶庫，衝突無法判斷時降權保留溯源而非悄悄丟棄。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "記憶 ≠ RAG：寫入與衝突治理成本高得多", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "嚴禁跨使用者共享記憶庫，少而準才敢注入。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("寫入節奏", cur.write);
    k.addStat("生命週期與治理", cur.ttl);
    k.addStat("召回與防汙染", cur.recall);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "工作、情節、語義三層記憶寫入頻次與生命週期不同，絕不能把全部對話原文混存一庫；須按事件觸發寫入、按相關性×重要性×時間衰減召回，並支援使用者刪改。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
