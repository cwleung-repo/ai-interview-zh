/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: HyDE (Hypothetical Document Embeddings) query-to-doc vector bridge showing when it helps
 *   (short/colloquial or cross-lingual queries) vs when it backfires (exact error codes/models or
 *   hallucinated/stale API names) and how multi-sample averaging + query fusion mitigates risk,
 *   grounded in knowledge/full/t2.json["t2q4"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var CASES = [
    {
      id: "short",
      shortM: "口語短問句",
      shortD: "口語/短 query（HyDE 顯著提召回）",
      query: "“介面老超時咋辦？”",
      hydeDoc: "假想文件：排查連線池耗盡、重試退避與 upstream timeout 配置…",
      qSim: 0.42, hSim: 0.86, // schematic cosine match to target doc
      recommend: "推薦啟用（補出書面術語）",
      extraCalls: "+1 次生成呼叫（高頻須快取）",
      warn: false,
      descD: "短問句資訊量低、向量易落通用語義區；HyDE 把疑問變成文件式陳述並補出術語，命中後再用原文替換假想稿。",
      descM1: "短問句缺少文件術語，HyDE 轉成書面陳述，",
      descM2: "顯著拉近與庫內段落的距離（生成時扔掉假想稿）。"
    },
    {
      id: "xling",
      shortM: "跨語言查詢",
      shortD: "跨語言口語問句（轉目標語書面段落）",
      query: "“怎麼調分散式鎖續期？”（庫為英文文件）",
      hydeDoc: "假想英文段：Distributed lock lease renewal & watchdog TTL extension…",
      qSim: 0.38, hSim: 0.82,
      recommend: "條件啟用（留意翻譯偏差）",
      extraCalls: "+1 次目標語生成呼叫",
      warn: false,
      descD: "跨語言檢索時生成目標語言的假想段落效果常優於直接查原問句，但需注意模型自身的翻譯偏差會帶入檢索。",
      descM1: "生成目標語書面段落縮小跨語言措辭鴻溝，",
      descM2: "但須留意生成模型的翻譯偏差帶入檢索。"
    },
    {
      id: "exact",
      shortM: "精確錯誤碼",
      shortD: "型號 / 錯誤碼 / 訂單號（負收益!）",
      query: "“報錯 ERR_TLS_0419”",
      hydeDoc: "假想文件：TLS 握手失敗通常由證書過期、CA 鏈不完整導致…",
      qSim: 0.91, hSim: 0.48,
      recommend: "禁止預設開啟（直走關鍵詞/BM25）",
      extraCalls: "徒增延遲且沖淡原詞訊號",
      warn: true,
      descD: "精確查詢上 HyDE 通常是負收益！大段假想文字把“ERR_TLS_0419”的字面訊號沖淡，不如直接查原詞或 BM25+重排。",
      descM1: "精確錯誤碼/型號上 HyDE 是負收益！",
      descM2: "假想長文會沖淡原詞字面訊號，應直走關鍵詞檢索。"
    },
    {
      id: "halluc",
      shortM: "幻覺/過期帶偏",
      shortD: "假想答案編出假 API（多份均值+融合收斂）",
      query: "“新版 v3 如何關限流？”",
      hydeDoc: "單次編錯舊配置 → 穩命中過期文件；改用多份均值 + 原 query 融合",
      qSim: 0.72, hSim: 0.36,
      recommend: "僅召回不足時開：多份平均 + 原問融合",
      extraCalls: "多份假想降方差，保留原詞兜底",
      warn: true,
      descD: "模型若憑過期記憶編出不存在的 API，單次 HyDE 會把檢索穩穩帶偏；收斂法：多份假想取平均向量 + 與原 query 融合檢索。",
      descM1: "編錯或過期 API 會把檢索穩穩帶偏且看似合理；",
      descM2: "須多份假想取平均並與原 query 融合，別全量預設開。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 類查詢場景（或 Tab + 方向鍵）：對比“原 Query 直檢”與“HyDE 假想文件檢索”何時提效、何時反成負收益。";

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
    var H = mob ? 518 : 448;

    svg = k.svgBox("HyDE 假想文件嵌入：何時提召回、何時沖淡或帶偏");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "HyDE 假想文件嵌入機制與適用邊界互動圖");

    var cur = CASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var gainPp = Math.round((cur.hSim - cur.qSim) * 100);
    btnEls = [];

    T(16, 24, mob ? "HyDE：改檢索形態，切勿全量預設開" : "HyDE（假想文件嵌入）：把疑問轉為文件形態檢索的收益與反噬（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 類查詢，看原問句 vs 假想文件匹配變化" : "點下方 4 類查詢，對比“直接查原問句”與“編假想答案再檢索”對正確原文的相對匹配度（示意）", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      CASES.forEach(function (c, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      CASES.forEach(function (c, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    // Query + Hypothetical Doc cards
    if (!mob) {
      T(28, pY + 23, "① 輸入問句：" + cur.query, 12, { fill: INK, "font-weight": "700" });
      S("rect", {
        x: 28, y: pY + 36, width: W - 56, height: 38, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.09)" : "rgba(29,78,216,0.08)",
        stroke: mainCol, "stroke-width": 1.1
      });
      T(38, pY + 59, "② HyDE 假想輸出（僅用於定位，生成前丟棄）：" + cur.hydeDoc, 11.5, { fill: mainCol, "font-weight": "600" });

      // Similarity comparison bars (0 to 1.0 schematic)
      var bL = 176, bW = 360;
      T(28, pY + 114, "直接查原 Query", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: pY + 100, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 100, width: bW * cur.qSim, height: 20, rx: 3, fill: "rgba(100,116,139,0.55)" });
      T(bL + bW + 12, pY + 115, Math.round(cur.qSim * 100) + "%（相對匹配示意）", 11.5, { fill: MUTE, "font-weight": "600" });

      T(28, pY + 158, "單次 HyDE 檢索", 12, { fill: mainCol, "font-weight": "700" });
      S("rect", { x: bL, y: pY + 144, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 144, width: bW * cur.hSim, height: 20, rx: 3, fill: mainCol, opacity: "0.85" });
      T(bL + bW + 12, pY + 159, Math.round(cur.hSim * 100) + "%（" + (gainPp >= 0 ? "+" : "") + gainPp + " pp）", 11.5, {
        fill: mainCol, "font-weight": "700"
      });

      T(28, pY + 198, "策略建議：" + cur.recommend + "   ｜   成本：" + cur.extraCalls, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, "問句：" + cur.query.slice(0, 18), 11.5, { fill: INK, "font-weight": "700" });
      S("rect", {
        x: 26, y: pY + 32, width: W - 52, height: 48, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.09)" : "rgba(29,78,216,0.08)",
        stroke: mainCol, "stroke-width": 1
      });
      T(34, pY + 50, "HyDE 假想稿（僅定位，隨後丟棄）：", 11.5, { fill: MUTE });
      T(34, pY + 70, cur.hydeDoc.slice(0, 22) + "…", 11.5, { fill: mainCol, "font-weight": "600" });

      var mbL = 108, mbW = W - 186;
      T(26, pY + 116, "原 Query", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: pY + 104, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 104, width: mbW * cur.qSim, height: 16, rx: 3, fill: "rgba(100,116,139,0.55)" });
      T(mbL + mbW + 8, pY + 117, Math.round(cur.qSim * 100) + "%", 11.5, { fill: MUTE, "font-weight": "600" });

      T(26, pY + 152, "HyDE 檢索", 11.5, { fill: mainCol, "font-weight": "700" });
      S("rect", { x: mbL, y: pY + 140, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 140, width: mbW * cur.hSim, height: 16, rx: 3, fill: mainCol, opacity: "0.85" });
      T(mbL + mbW + 8, pY + 153, Math.round(cur.hSim * 100) + "%", 11.5, { fill: mainCol, "font-weight": "700" });

      T(26, pY + 194, "變化：" + (gainPp >= 0 ? "+" : "") + gainPp + " pp（示意相對匹配）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 220, "建議：" + cur.recommend, 11.5, { fill: INK, "font-weight": "600" });
      T(26, pY + 242, "開銷：" + cur.extraCalls, 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 106 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "HyDE vs Query 改寫：改寫仍保持疑問形態，HyDE 直接變成文件形態（作用更強也更易帶偏）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "穩妥上線法：不要全量預設開；僅對短/口語且召回不足的查詢啟用，配多份假想平均 + 與原 query 融合。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "策略：" + cur.recommend.slice(0, 18), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "與原 query 融合檢索可在提召回同時保字面精準。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("匹配度變化（示意）", Math.round(cur.qSim * 100) + "% → " + Math.round(cur.hSim * 100) + "%（" + (gainPp >= 0 ? "+" : "") + gainPp + " pp）");
    k.addStat("啟用建議", cur.recommend);
    k.addStat("呼叫成本與收斂", cur.extraCalls);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "HyDE 透過先編一段假想文件縮小短/跨語言問句與正文的距離，但在精確錯誤碼與強時效問題上常為負收益；須多份平均並與原 query 融合，按需開啟。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
