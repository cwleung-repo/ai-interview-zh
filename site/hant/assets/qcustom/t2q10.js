/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Incremental RAG Index Freshness showing 4 chunk blocks (C1..C4) across 4 lifecycle events
 *   (Partial edit -> chunk hash skips unchanged 3/4, Source deletion -> Tombstone + reconciliation,
 *    Update visibility window -> versioned filtering + versioned cache key, Embedding model upgrade ->
 *    mandatory full re-embed due to vector space change), grounded in knowledge/full/t2.json["t2q10"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q10"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var EVENTS = [
    {
      id: "partial",
      shortM: "區域性修改1塊",
      shortD: "文件區域性修改（塊級雜湊跳過未變塊）",
      chunks: [
        { id: "C1", hash: "a7f2", state: "skip", lbl: "雜湊未變·跳過" },
        { id: "C2", hash: "9d4e*", state: "reembed", lbl: "變更·僅重嵌此塊" },
        { id: "C3", hash: "3c10", state: "skip", lbl: "雜湊未變·跳過" },
        { id: "C4", hash: "8b05", state: "skip", lbl: "雜湊未變·跳過" }
      ],
      reembedCnt: 1,
      visRule: "塊文字+麵包屑聯合雜湊，省 75% 嵌入算力",
      cacheRule: "僅重新整理 C2 版本，避免無意義快取失效",
      warn: false,
      descD: "先比文件雜湊再比“塊文字+麵包屑”雜湊：只重嵌改動的 C2，其餘 3 塊跳過，同模型版本向量可比。",
      descM1: "對塊文字連同麵包屑做雜湊，僅重嵌改動的 C2，",
      descM2: "跳過未變 3 塊省 75% 算力，且不無謂刷快取。"
    },
    {
      id: "delete",
      shortM: "刪除與孤兒塊",
      shortD: "源系統刪除文件（Tombstone + 對賬）",
      chunks: [
        { id: "C1", hash: "tomb", state: "tomb", lbl: "Tombstone 遮蔽" },
        { id: "C2", hash: "tomb", state: "tomb", lbl: "Tombstone 遮蔽" },
        { id: "C3", hash: "tomb", state: "tomb", lbl: "Tombstone 遮蔽" },
        { id: "C4", hash: "tomb", state: "tomb", lbl: "快取同步失效" }
      ],
      reembedCnt: 0,
      visRule: "寫 Tombstone 狀態過濾 + 定期源清單對賬",
      cacheRule: "同步清理摘要與答案快取，防孤兒塊迴流",
      warn: true,
      descD: "刪除常無事件且快取留副本；須寫 tombstone 查詢過濾 + 定期源清單對賬清孤兒塊，並監控孤兒比例。",
      descM1: "刪除常缺事件且快取/摘要留副本，最易生孤兒塊；",
      descM2: "須寫 tombstone 過濾 + 定期源清單對賬清理。"
    },
    {
      id: "window",
      shortM: "版本可見視窗",
      shortD: "近即時更新視窗（版本過濾防雙份重複）",
      chunks: [
        { id: "C1 v2", hash: "ver=2", state: "skip", lbl: "按 ver=2 過濾" },
        { id: "C2 v2", hash: "ver=2*", state: "reembed", lbl: "新塊生效·舊塊遮蔽" },
        { id: "C3 v2", hash: "ver=2", state: "skip", lbl: "按 ver=2 過濾" },
        { id: "C4 v2", hash: "ver=2", state: "skip", lbl: "快取鍵帶 ver=2" }
      ],
      reembedCnt: 1,
      visRule: "寫入帶版本號與生效時間（或雙索引切流）",
      cacheRule: "快取鍵必須帶版本號，防舊答案一直命中",
      warn: false,
      descD: "先插新再刪舊易查出新舊兩份重複佔位；寫入帶版本號與生效時間，查詢與快取鍵按版本過濾防混讀。",
      descM1: "先插新再刪舊易出現新舊兩份同時被召回；",
      descM2: "查詢與快取鍵均按版本號過濾（或雙索引切流）。"
    },
    {
      id: "modelup",
      shortM: "升級嵌入模型",
      shortD: "升級嵌入模型（向量空間換了→全量重嵌!）",
      chunks: [
        { id: "C1", hash: "emb_v2", state: "reembed", lbl: "必須全量重嵌!" },
        { id: "C2", hash: "emb_v2", state: "reembed", lbl: "必須全量重嵌!" },
        { id: "C3", hash: "emb_v2", state: "reembed", lbl: "必須全量重嵌!" },
        { id: "C4", hash: "emb_v2", state: "reembed", lbl: "雙索引追平切流" }
      ],
      reembedCnt: 4,
      visRule: "跨模型新舊向量不可比！須建雙索引全量重嵌",
      cacheRule: "新索引追平後再原子切流，保留舊索引回滾",
      warn: true,
      descD: "同模型版本內增量更新可比，但嵌入模型升級換了整套向量空間！跨版本增量向量不可比，必須全量重嵌並走雙索引追平切流。",
      descM1: "嵌入模型升級等於更換整套向量空間，不可增量混用！",
      descM2: "必須全量重嵌並採用雙索引追平後切換流量。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種文件生命週期事件（或 Tab + 方向鍵）：觀察塊級雜湊增量重嵌、Tombstone 刪除、版本可見性與模型升級邊界。";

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

    svg = k.svgBox("RAG 索引新鮮度：塊級雜湊增量、Tombstone 刪除與版本可見性");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 增量更新與索引新鮮度互動圖：展示 4 個文件塊在修改、刪除、更新視窗與模型升級時的處理");

    var cur = EVENTS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var savedPct = Math.round(((4 - cur.reembedCnt) / 4) * 100);
    btnEls = [];

    T(16, 24, mob ? "索引新鮮度：增量雜湊 + Tombstone" : "RAG 索引新鮮度與增量更新：塊級雜湊 × Tombstone × 版本可見性（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 類事件（4 塊文件 C1–C4），看重嵌比例" : "點下方 4 類變更事件（以 4 塊文件 C1–C4 示意），看如何避開全量重建又防孤兒塊與舊內容迴流", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      EVENTS.forEach(function (ev, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (ev.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-ev": ev.id,
          "aria-label": ev.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (ev.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, ev.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % EVENTS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + EVENTS.length - 1) % EVENTS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      EVENTS.forEach(function (ev, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (ev.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-ev": ev.id,
          "aria-label": ev.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (ev.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, ev.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % EVENTS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + EVENTS.length - 1) % EVENTS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 23, "文件 4 個分塊（C1–C4）處理狀態（Webhook/CDC 去重保序 + 版本號防亂序覆蓋）", 12, { fill: INK, "font-weight": "700" });

      var cw = (W - 56 - 24) / 4;
      cur.chunks.forEach(function (ch, ci) {
        var cx = 28 + ci * (cw + 8), cy = pY + 42;
        var isRe = ch.state === "reembed";
        var isTomb = ch.state === "tomb";
        var fillC = isRe ? "rgba(29,78,216,0.12)" : (isTomb ? "rgba(138,90,43,0.14)" : "rgba(100,116,139,0.06)");
        var strC = isRe ? BP : (isTomb ? BROWN : RULE);
        S("rect", {
          x: cx, y: cy, width: cw, height: 84, rx: 5,
          fill: fillC, stroke: strC, "stroke-width": (isRe || isTomb) ? 1.5 : 1,
          "stroke-dasharray": isTomb ? "4 3" : "none"
        });
        T(cx + cw / 2, cy + 24, ch.id, 12.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(cx + cw / 2, cy + 46, "hash: " + ch.hash, 11.5, { "text-anchor": "middle", fill: MUTE });
        T(cx + cw / 2, cy + 70, ch.lbl, 11.5, {
          "text-anchor": "middle", fill: isRe ? BP : (isTomb ? BROWN : MUTE), "font-weight": (isRe || isTomb) ? "700" : "400"
        });
      });

      S("rect", { x: 28, y: pY + 144, width: W - 56, height: 54, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(38, pY + 166, "一致性機制：" + cur.visRule, 11.5, { fill: INK, "font-weight": "600" });
      T(38, pY + 188, "快取與監控：" + cur.cacheRule + " ｜ 監控滯後百分位(非均值)、積壓量與源/索引文件數差", 11.5, { fill: MUTE });
    } else {
      T(26, pY + 21, "4 個分塊（C1–C4）增量處理狀態", 12, { fill: INK, "font-weight": "700" });
      var mgw = (W - 52 - 8) / 2;
      cur.chunks.forEach(function (ch, ci) {
        var col = ci % 2, row = Math.floor(ci / 2);
        var cx = 26 + col * (mgw + 8), cy = pY + 34 + row * 68;
        var isRe = ch.state === "reembed";
        var isTomb = ch.state === "tomb";
        S("rect", {
          x: cx, y: cy, width: mgw, height: 58, rx: 4,
          fill: isRe ? "rgba(29,78,216,0.12)" : (isTomb ? "rgba(138,90,43,0.14)" : "rgba(100,116,139,0.06)"),
          stroke: isRe ? BP : (isTomb ? BROWN : RULE), "stroke-width": (isRe || isTomb) ? 1.4 : 1,
          "stroke-dasharray": isTomb ? "4 3" : "none"
        });
        T(cx + mgw / 2, cy + 22, ch.id + " (" + ch.hash + ")", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(cx + mgw / 2, cy + 44, ch.lbl, 11.5, {
          "text-anchor": "middle", fill: isRe ? BP : (isTomb ? BROWN : MUTE), "font-weight": (isRe || isTomb) ? "700" : "400"
        });
      });

      T(26, pY + 190, "策略：" + cur.visRule.slice(0, 22), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 216, "快取：" + cur.cacheRule.slice(0, 22), 11.5, { fill: INK });
      T(26, pY + 240, "監控：滯後百分位、孤兒塊比例與源/索引差", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前動作：重嵌 " + cur.reembedCnt + "/4 塊（省 " + savedPct + "% 算力）｜ " + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：不要動不動“每天全量重建”，也不要等使用者投訴才查新鮮度——須監控滯後百分位並定期抽查近期修改文件。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "重嵌 " + cur.reembedCnt + "/4 塊（省 " + savedPct + "% 嵌入算力）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "監控滯後百分位而非均值，防長尾掩蓋陳舊。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("需重嵌分塊（示意）", cur.reembedCnt + " / 4 塊（節省 " + savedPct + "% 嵌入計算）");
    k.addStat("可見性與對賬", cur.visRule);
    k.addStat("快取與模型邊界", cur.cacheRule);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "增量更新靠 Webhook/CDC 去重保序與塊級（含麵包屑）雜湊跳算；刪除靠 tombstone 加對賬，版本過濾消混讀，升級嵌入模型則必須雙索引全量重嵌。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
