/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Complex PDF/Table/Chart Parsing & Query Routing comparing naive character-stream RAG vs
 *   Layout-first reading order, header-preserving split tables, raw data over VLM chart guessing, and
 *   Text-to-SQL/code execution for aggregations, grounded in knowledge/full/t2.json["t2q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "columns",
      shortM: "多欄PDF錯序",
      shortD: "多欄 PDF：先版面分析再按欄串接",
      badTitle: "字元流直接抽（錯）",
      badLines: ["左欄第1行 + 右欄第1行", "左欄第2行 + 右欄第2行", "頁首頁尾混入正文塊"],
      goodTitle: "版面包圍框分欄（正）",
      goodLines: ["先讀左欄全段（對齊欄邊界）", "再讀右欄全段（剝離頁首腳）", "分塊對齊標題/版面而非字數"],
      route: "版面分析 → 閱讀順序重建 → 語義塊",
      warn: false,
      descD: "多欄 PDF 按字元流抽會把左右兩欄交錯拼成亂碼句子；必須先做版面檢測（欄/表/圖/標題包圍框）再按閱讀順序串接。",
      descM1: "多欄按字元流抽會左右交錯亂序；",
      descM2: "須先版面分析框出欄/表/圖再按閱讀順序切塊。"
    },
    {
      id: "table",
      shortM: "跨頁表格丟表頭",
      shortD: "跨頁表格：合併邏輯表或每組複寫表頭",
      badTitle: "按頁硬切（丟列含義）",
      badLines: ["頁1：[季度|營收|毛利] Q1 120", "頁2：Q3 185 42%（無表頭!）", "模型猜錯列含義，數字張冠李戴"],
      goodTitle: "Markdown/HTML + 複寫表頭",
      goodLines: ["頁2續表合併或重複表頭", "保留行列座標 + 頁碼錨點", "大表按行分組每組帶完整表頭"],
      route: "保留表頭 + 行列座標（或逐行自然語言化）",
      warn: false,
      descD: "跨頁表格斷成兩半後第二頁沒表頭，數字看似完整但列含義全丟；應合併邏輯表或每組重複表頭，並存行列座標供追問定位。",
      descM1: "跨頁斷表第二頁無表頭會丟列含義；",
      descM2: "須合併邏輯表或每行組重複表頭並存行列座標。"
    },
    {
      id: "chart",
      shortM: "圖表視覺讀數",
      shortD: "圖片與圖表：能拿底層表就別讓模型看圖讀數",
      badTitle: "純靠視覺讀柱狀圖（高危）",
      badLines: ["只索引短圖注→召回率極低", "VLM 誤讀座標軸/刻度編出數值", "答案流暢但數字全是猜的"],
      goodTitle: "底層表優先 + 多模態雙檢索",
      goodLines: ["優先取底層資料表/結構化匯出", "圖注+正文+多模態描述聯合索引", "被迫讀圖須標不確定+規則核對"],
      route: "底層資料表優先；檢索命中再附原圖",
      warn: true,
      descD: "視覺模型極易誤讀座標軸編假數；能取底層表絕不看圖讀數，插圖須將多模態描述、圖注與正文聯合索引。",
      descM1: "視覺模型極易誤讀座標軸編出看似精確的假數，",
      descM2: "優先取底層資料表；圖注須連同正文與描述索引。"
    },
    {
      id: "agg",
      shortM: "求和排名走SQL",
      shortD: "全表求和/比較/排名：不是 RAG，應走 SQL",
      badTitle: "硬塞片段讓 RAG 心算（必錯）",
      badLines: ["Top-K 只返回區域性幾行片段", "整表硬塞超預算且模型心算必錯", "彙總數字看似通順實為編造"],
      goodTitle: "路由至 Text-to-SQL / 程式碼執行",
      goodLines: ["查詢層識別聚合/排名/對比意圖", "生成 SQL 或 Python 掃描全表計算", "返回確定計算結果與溯源表名"],
      route: "問題路由 → Text-to-SQL / 程式碼沙盒執行",
      warn: true,
      descD: "求和、比較、排名需要掃全表而非區域性片段，RAG 天然做不到；應在檢索層前置路由交給 SQL 或程式碼執行。",
      descM1: "求和、對比、排名需要全表計算，RAG 天然做不到；",
      descM2: "檢索層須前置路由，交由 Text-to-SQL 或程式碼算。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 類複雜文件元素（或 Tab + 方向鍵）：對比“字元流/硬塞 RAG”的故障根因與版面解析、複寫表頭、SQL 路由正解。";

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

    svg = k.svgBox("多欄 PDF、表格與圖表解析：先版面再分塊 + 聚合走 SQL");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "複雜文件與表格圖表解析互動圖：對比錯誤字元流提取與版面分析、複寫表頭、底層資料表及 Text-to-SQL 路由");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "PDF/表格/圖表：版面先於文字" : "複雜文件 RAG：先版面分析與結構保真，全表聚合路由至 SQL/程式碼", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 類文件元素，對比常見錯誤與工程正解" : "點下方 4 類元素，對比“直接抽文字/硬塞 RAG”的隱蔽故障與“版面分塊/SQL 路由”正解", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    if (!mob) {
      var topY = 104, boxH = 216;
      var halfW = (W - 32 - 36) / 2;
      // Left: Wrong naive extraction
      var lx = 16;
      S("rect", { x: lx, y: topY, width: halfW, height: boxH, rx: 6, fill: "rgba(138,90,43,0.06)", stroke: BROWN, "stroke-width": 1.3 });
      T(lx + 14, topY + 24, "✗ " + cur.badTitle, 12.5, { fill: BROWN, "font-weight": "700" });
      cur.badLines.forEach(function (ln, li) {
        var ly = topY + 46 + li * 52;
        S("rect", { x: lx + 14, y: ly, width: halfW - 28, height: 40, rx: 4, fill: "var(--bg)", stroke: BROWN, "stroke-width": 1, "stroke-dasharray": "4 3" });
        T(lx + 24, ly + 24, ln, 11.5, { fill: INK, "font-weight": "500" });
      });

      // Center transform arrow
      var midX = lx + halfW + 18;
      S("line", { x1: lx + halfW + 4, y1: topY + boxH / 2, x2: lx + halfW + 30, y2: topY + boxH / 2, stroke: BP, "stroke-width": 1.8 });
      S("polygon", { points: (lx + halfW + 32) + "," + (topY + boxH / 2) + " " + (lx + halfW + 24) + "," + (topY + boxH / 2 - 4) + " " + (lx + halfW + 24) + "," + (topY + boxH / 2 + 4), fill: BP });

      // Right: Correct layout / structured pipeline
      var rx = lx + halfW + 36;
      S("rect", { x: rx, y: topY, width: halfW, height: boxH, rx: 6, fill: "rgba(29,78,216,0.06)", stroke: BP, "stroke-width": 1.4 });
      T(rx + 14, topY + 24, "✓ " + cur.goodTitle, 12.5, { fill: BP, "font-weight": "700" });
      cur.goodLines.forEach(function (ln, li) {
        var ly = topY + 46 + li * 52;
        S("rect", { x: rx + 14, y: ly, width: halfW - 28, height: 40, rx: 4, fill: "var(--bg)", stroke: BP, "stroke-width": 1.1 });
        T(rx + 24, ly + 24, ln, 11.5, { fill: INK, "font-weight": "600" });
      });

      var rY = 340;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "正確鏈路：" + cur.route, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "隱蔽性警告：掃描 OCR 錯字、斷表頭與讀圖猜數都不會降低答案流暢度，須靠結構化校驗與抽樣人工核對。", 11.5, { fill: MUTE });
    } else {
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 120, rx: 6, fill: "rgba(138,90,43,0.06)", stroke: BROWN, "stroke-width": 1.2 });
      T(26, y1 + 21, "✗ " + cur.badTitle, 12, { fill: BROWN, "font-weight": "700" });
      cur.badLines.forEach(function (ln, li) {
        T(26, y1 + 44 + li * 26, "· " + ln, 11.5, { fill: INK });
      });

      var y2 = 258;
      S("rect", { x: 16, y: y2, width: W - 32, height: 124, rx: 6, fill: "rgba(29,78,216,0.06)", stroke: BP, "stroke-width": 1.3 });
      T(26, y2 + 21, "✓ " + cur.goodTitle, 12, { fill: BP, "font-weight": "700" });
      cur.goodLines.forEach(function (ln, li) {
        T(26, y2 + 44 + li * 26, "· " + ln, 11.5, { fill: INK, "font-weight": "600" });
      });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 108, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "鏈路：" + cur.route.slice(0, 20), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "錯數不影響流暢度，須結構校驗與抽樣核對。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("當前文件元素", cur.shortM);
    k.addStat("正確工程路徑", cur.route);
    k.addStat("檢索 vs 計算邊界", cur.id === "agg" ? "聚合/排名必須走 SQL 或程式碼執行" : "先版面保真再入庫，底層表優先於讀圖");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "複雜 PDF 不能按字元流硬切：先版面分析保閱讀順序、跨頁表重複表頭並存座標、圖表優先取底層資料表，全表求和與排名則前置路由到 Text-to-SQL。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
