/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Recursive Token-Aware Document Chunker comparing Fixed-char slicing vs
 *   Hierarchy-first (structure > sentence > char) splitting, header-path metadata + bounded overlap,
 *   and short-chunk merge + unpunctuated fallback, grounded in knowledge/full/t9.json["t9q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "fixed",
      shortM: "固定字元硬切",
      shortD: "誤區：按固定字元數硬切（切斷程式碼與表格）",
      chunks: [
        { lbl: "塊1：標題+半句", tok: 240, broken: true },
        { lbl: "塊2：半段+半程式碼!", tok: 260, broken: true },
        { lbl: "塊3：殘程式碼+無表頭!", tok: 270, broken: true },
        { lbl: "塊4：孤立表尾", tok: 90, broken: true }
      ],
      unit: "按字元計（中文 token 嚴重超限）",
      intact: "0 / 2 結構單元完整（程式碼/表均被斬斷）",
      warn: true,
      descD: "按固定字元數硬切會把程式碼塊與表格從中間腰斬，且中英文字元/token 比懸殊，中文嚴重超限而片段既不可讀也沒法引用。",
      descM1: "固定字元硬切腰斬程式碼塊與表格，且中文 token 超限，",
      descM2: "召回的片段殘缺不可讀，模型只能靠猜。"
    },
    {
      id: "recur",
      shortM: "遞迴邊界按Token",
      shortD: "結構 > 句 > 字元遞迴切分（按 Token 計）",
      chunks: [
        { lbl: "塊1：標題+正文段", tok: 210, broken: false },
        { lbl: "塊2：完整程式碼塊", tok: 240, broken: false },
        { lbl: "塊3：完整表(含表頭)", tok: 220, broken: false }
      ],
      unit: "按 Token 計（空行→句號/問號→硬切兜底）",
      intact: "2 / 2 結構單元完整保留",
      warn: false,
      descD: "優先順序為結構單元 > 句子 > 字元：寧可在結構邊界留小塊也不斬斷程式碼與表格；超長無標點日誌才走硬切兜底防死迴圈。",
      descM1: "優先順序：結構單元 > 句子 > 字元，全按 token 計數；",
      descM2: "寧留小塊也不斬斷程式碼塊與表格，無標點才硬切。"
    },
    {
      id: "meta",
      shortM: "標題路徑+小重疊",
      shortD: "拼入標題路徑 + 僅鄰塊小重疊（不跨節）",
      chunks: [
        { lbl: "塊1：[§2 鑑權] 正文", tok: 230, broken: false },
        { lbl: "塊2：[§2 鑑權] +尾重疊", tok: 250, broken: false },
        { lbl: "塊3：[§2 鑑權] 完整表", tok: 235, broken: false }
      ],
      unit: "標題路徑寫入文字 + 頁碼/更新時間後設資料",
      intact: "不跨結構邊界重疊（防兩節語義汙染）",
      warn: false,
      descD: "將 Markdown 標題路徑拼進塊文字提供語境，重疊只加在同節相鄰塊且比例要小（檢索後須去重，防 Top-K 被同段佔滿）。",
      descM1: "把標題路徑拼進塊文字補齊上下文，引用直達小節；",
      descM2: "小比例重疊不跨節，檢索後須去重防佔滿 Top-K。"
    },
    {
      id: "merge",
      shortM: "短塊合併+調優",
      shortD: "過短塊向上合併重算 Token + 真實題掃參",
      chunks: [
        { lbl: "塊1：短標題併入正文", tok: 255, broken: false },
        { lbl: "塊2：完整程式碼(重算)", tok: 240, broken: false },
        { lbl: "塊3：按行切表+復表頭", tok: 220, broken: false }
      ],
      unit: "合併後必須重新計算 Token 數",
      intact: "用真實問題掃 recall@k 與答案完整率定塊大小",
      warn: false,
      descD: "單句或孤立標題嵌入沒資訊量須向上合併並重算 token；塊大小不靠拍腦袋，用真實題測 recall@k 並盯“引用答不上”比例。",
      descM1: "孤立短塊向上合併並重算 token，大表按行切復表頭；",
      descM2: "用真實題掃 recall@k 與完整率定最佳塊大小。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on recursive token-aware chunking
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種分塊策略（或 Tab + 方向鍵）：觀察同一篇含“標題+正文+程式碼塊+表格”文件的切塊邊界與結構完整度。";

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

    svg = k.svgBox("文件遞迴分塊器：結構優先順序、按 Token 計數與標題路徑");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "遞迴文件分塊策略與程式碼塊表格結構保真對比互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var brokenCnt = cur.chunks.filter(function (c) { return c.broken; }).length;
    btnEls = [];

    T(16, 24, mob ? "文件分塊：結構優先 + 按 Token 計" : "文件遞迴分塊器：結構單元 > 句子 > 字元 × Token 計數與標題路徑（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種策略，看程式碼塊與表格是否被斬斷" : "點下方 4 種策略，對比同一文件（標題 + 正文 + 程式碼塊 + 表格）切塊後的結構完整性", 11.5, {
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

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    // Source Document Strip (4 natural units)
    var docUnits = ["§2 標題+正文", "Python 程式碼塊", "配置參數列（含表頭）"];
    if (!mob) {
      T(28, pY + 22, "原始文件自然結構單元：", 11.5, { fill: MUTE, "font-weight": "600" });
      var ux = 166, uw = (W - 28 - ux - 16) / 3;
      docUnits.forEach(function (u, ui) {
        S("rect", { x: ux + ui * (uw + 8), y: pY + 8, width: uw, height: 24, rx: 3, fill: "rgba(100,116,139,0.10)", stroke: RULE });
        T(ux + ui * (uw + 8) + uw / 2, pY + 24, u, 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "600" });
      });

      // Output Chunks visual
      T(28, pY + 56, "切分產出塊（共 " + cur.chunks.length + " 塊；藍=結構完整，棕=被斬斷/殘缺）：", 12, { fill: INK, "font-weight": "700" });
      var chGap = 10;
      var chW = (W - 56 - chGap * (cur.chunks.length - 1)) / cur.chunks.length;
      cur.chunks.forEach(function (ch, ci) {
        var cx = 28 + ci * (chW + chGap), cy = pY + 68;
        var col = ch.broken ? BROWN : BP;
        S("rect", {
          x: cx, y: cy, width: chW, height: 74, rx: 5,
          fill: ch.broken ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.10)",
          stroke: col, "stroke-width": 1.4, "stroke-dasharray": ch.broken ? "4 3" : "none"
        });
        T(cx + chW / 2, cy + 28, ch.lbl, 11.5, { "text-anchor": "middle", fill: col, "font-weight": "700" });
        T(cx + chW / 2, cy + 54, "≈ " + ch.tok + " tok " + (ch.broken ? "✗" : "✓"), 11.5, { "text-anchor": "middle", fill: INK });
      });

      S("rect", { x: 28, y: pY + 158, width: W - 56, height: 42, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 183, "計量/規則：" + cur.unit + "   ｜   " + cur.intact, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, "切分產出（共 " + cur.chunks.length + " 塊，棕=斬斷結構）", 12, { fill: INK, "font-weight": "700" });
      cur.chunks.forEach(function (ch, ci) {
        var cy = pY + 32 + ci * 40;
        var col = ch.broken ? BROWN : BP;
        S("rect", {
          x: 26, y: cy, width: W - 52, height: 32, rx: 4,
          fill: ch.broken ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.10)",
          stroke: col, "stroke-width": 1.2, "stroke-dasharray": ch.broken ? "4 3" : "none"
        });
        T(34, cy + 20, ch.lbl, 11.5, { fill: col, "font-weight": "700" });
        T(W - 34, cy + 20, ch.tok + " tok " + (ch.broken ? "✗" : "✓"), 11.5, { "text-anchor": "end", fill: INK });
      });
      T(26, pY + 214, "計量：" + cur.unit.slice(0, 22), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 238, "狀態：" + cur.intact.slice(0, 22), 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前策略：" + cur.shortD + "（殘缺塊：" + brokenCnt + "/" + cur.chunks.length + "）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "上線監控：盯“引用片段答不上問題”的比例與塊 token 長尾分佈，它往往直接指向切分漏洞而非模型能力。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "殘缺塊：" + brokenCnt + "/" + cur.chunks.length + " ｜ " + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "塊太小會丟失條件，用真實題掃參定塊大小。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("產出塊數與完整度", cur.chunks.length + " 塊（殘缺 " + brokenCnt + " 塊）");
    k.addStat("計量與邊界規則", cur.unit);
    k.addStat("結構保真與驗證", cur.intact);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "遞迴分塊按“結構單元 > 句子 > 字元”並按 token 計數，把標題路徑拼入塊文字、小比例不跨節重疊，合併過短塊後重算 token，並用真實問題掃 recall@k 定檔位。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
