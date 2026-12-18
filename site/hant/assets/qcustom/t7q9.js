/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Cross-modal & Video Hybrid Retrieval Router comparing 4 query types across
 *   CLIP semantic index, OCR+BM25 exact index, hierarchical clip->frame index, and pre-recall ACL filter,
 *   plus verifiable grounding (timestamp / bbox / PDF page). Grounded in knowledge/full/t7.json["t7q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var QUERIES = [
    {
      id: "semantic",
      shortM: "語義查畫面",
      shortD: "“會議室白板架構圖”",
      qText: "查詢：“會議室白板架構圖”",
      clip: { ok: true, label: "命中（共享向量空間）" },
      ocr: { ok: false, label: "未命中（無精確詞）" },
      hier: { ok: true, label: "輔助（摘要召回）" },
      acl: "召回前已按權限過濾",
      ground: "影像區域 bbox + 原圖頁碼",
      warn: false,
      descD: "整體語義跨模態匹配是 CLIP 共享嵌入空間的強項；返回時仍須附帶 bbox 或頁碼供使用者核驗。",
      descM1: "整體語義匹配由 CLIP 共享空間召回，",
      descM2: "返回須帶 bbox 或頁碼以便驗證與引用。"
    },
    {
      id: "exact",
      shortM: "型號/錯誤碼",
      shortD: "“報錯 ERR-4092 截圖”",
      qText: "查詢：“報錯 ERR-4092 截圖”",
      clip: { ok: false, label: "漏檢（純視覺不識小字）" },
      ocr: { ok: true, label: "主命中（OCR + BM25）" },
      hier: { ok: false, label: "輔助（字幕無此碼）" },
      acl: "召回前已按權限過濾",
      ground: "截圖文字 bbox + 來源頁碼",
      warn: true,
      descD: "純視覺 CLIP 對型號、數字與錯誤碼幾乎無能為力；必須先做好 OCR 並建 BM25 文字索引兜住精確詞。",
      descM1: "純 CLIP 查不到具體型號與錯誤碼，",
      descM2: "必須先修 OCR 再用 BM25 文字索引兜底。"
    },
    {
      id: "video",
      shortM: "影片定位秒",
      shortD: "“哪一段講了灰度部署？”",
      qText: "查詢：“哪一段講了灰度部署？”",
      clip: { ok: true, label: "輔助（代表幀語義）" },
      ocr: { ok: true, label: "命中（字幕/PPT OCR）" },
      hier: { ok: true, label: "主命中（片段→幀定位）" },
      acl: "召回前已按權限過濾",
      ground: "精確時間碼 14:22–15:08 + 摘要",
      warn: false,
      descD: "影片不能只給整條連結：先按場景/時長切片段建摘要索引，命中後再做幀級定位返回具體分鐘與秒。",
      descM1: "先切片建片段摘要索引，命中後再幀級定位，",
      descM2: "直接回到具體分鐘與秒，免去手動拖進度條。"
    },
    {
      id: "acl",
      shortM: "受限資料權限",
      shortD: "跨部門機密圖表查詢",
      qText: "查詢：“Q4 薪資預算表截圖”",
      clip: { ok: true, label: "語義高相似（高危）" },
      ocr: { ok: true, label: "字面命中（高危）" },
      hier: { ok: true, label: "片段命中（高危）" },
      acl: "召回階段攔截（零越權返回）",
      ground: "無越權洩露（合規審計可回溯）",
      warn: true,
      descD: "權限過濾必須在召回階段隨後設資料執行，事後過濾只是補救；無定位且越權的結果在合規審計下不可用。",
      descM1: "權限過濾必須在召回階段執行而非事後補救，",
      descM2: "評估除 recall@k 還須盯定位率與權限違規率。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on exact code/model query showing why CLIP alone fails
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 類跨模態查詢（或 Tab + 方向鍵）：看 CLIP 向量、OCR+BM25、影片分層索引與召回期權限過濾如何協同。";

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

    svg = k.svgBox("跨模態與影片檢索：混合檢索路線、權限過濾與可定位證據");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "跨模態與影片混合檢索互動圖：對比語義、型號錯誤碼、影片時間碼定位與權限過濾路徑");

    var cur = QUERIES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitBranches = (cur.clip.ok ? 1 : 0) + (cur.ocr.ok ? 1 : 0) + (cur.hier.ok ? 1 : 0);
    btnEls = [];

    T(16, 24, mob ? "跨模態檢索：混合召回 + 可定位" : "跨模態與影片檢索：混合索引 × 召回期權限過濾 × 可定位返回（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點選 4 類查詢，看哪條檢索分支兜住結果" : "點選下方 4 類查詢，看 CLIP 語義、OCR+BM25、影片分層索引如何互補並輸出可驗證定位", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      QUERIES.forEach(function (q, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-query": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      QUERIES.forEach(function (q, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-query": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var branches = [
      { title: "CLIP 共享向量（語義）", st: cur.clip },
      { title: "OCR + BM25（型號/數字）", st: cur.ocr },
      { title: "影片片段→幀（時間碼）", st: cur.hier }
    ];

    if (!mob) {
      var topY = 104, boxH = 216;
      // Col 1: Pre-recall Metadata/ACL Gate
      var c1x = 16, c1w = 152;
      S("rect", {
        x: c1x, y: topY, width: c1w, height: boxH, rx: 6,
        fill: cur.id === "acl" ? "rgba(138,90,43,0.10)" : "var(--bg)",
        stroke: cur.id === "acl" ? BROWN : BP, "stroke-width": 1.4
      });
      T(c1x + 12, topY + 24, "① 召回期過濾門", 12, { fill: INK, "font-weight": "700" });
      T(c1x + 12, topY + 44, "時間/來源/權限後設資料", 11.5, { fill: MUTE });
      S("rect", { x: c1x + 12, y: topY + 66, width: c1w - 24, height: 54, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
      T(c1x + c1w / 2, topY + 88, cur.shortM, 12, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
      T(c1x + c1w / 2, topY + 108, "召回前必檢 ACL", 11.5, { "text-anchor": "middle", fill: MUTE });

      S("rect", {
        x: c1x + 12, y: topY + 138, width: c1w - 24, height: 58, rx: 4,
        fill: cur.id === "acl" ? "rgba(138,90,43,0.18)" : "rgba(29,78,216,0.10)",
        stroke: cur.id === "acl" ? BROWN : BP, "stroke-width": 1.2
      });
      T(c1x + c1w / 2, topY + 163, cur.id === "acl" ? "攔截越權召回" : "權限校驗透過", 12, {
        "text-anchor": "middle", fill: cur.id === "acl" ? BROWN : BP, "font-weight": "700"
      });
      T(c1x + c1w / 2, topY + 183, cur.id === "acl" ? "不依賴事後補救" : "放行至多路檢索", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });

      // Arrow 1 -> 2
      S("line", { x1: c1x + c1w + 4, y1: topY + boxH / 2, x2: 198, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "200," + (topY + boxH / 2) + " 192," + (topY + boxH / 2 - 4) + " 192," + (topY + boxH / 2 + 4), fill: mainCol });

      // Col 2: 3 Parallel Retrieval Branches
      var c2x = 204, c2w = 278;
      S("rect", { x: c2x, y: topY, width: c2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(c2x + 12, topY + 24, "② 混合索引並行召回（分數須校準）", 12, { fill: INK, "font-weight": "700" });

      branches.forEach(function (br, bi) {
        var by = topY + 42 + bi * 54;
        var blocked = cur.id === "acl";
        var ok = br.st.ok && !blocked;
        var isFailKey = !br.st.ok && bi === 0 && cur.id === "exact";
        var bCol = blocked ? BROWN : (ok ? BP : (isFailKey ? BROWN : MUTE));
        S("rect", {
          x: c2x + 12, y: by, width: c2w - 24, height: 44, rx: 4,
          fill: ok ? "rgba(29,78,216,0.10)" : (isFailKey || blocked ? "rgba(138,90,43,0.10)" : "rgba(100,116,139,0.06)"),
          stroke: bCol, "stroke-width": (ok || isFailKey || blocked) ? 1.4 : 0.9,
          "stroke-dasharray": (!ok && !blocked) ? "4 3" : "none"
        });
        T(c2x + 22, by + 18, br.title, 11.5, { fill: INK, "font-weight": "700" });
        T(c2x + 22, by + 36, blocked ? "已在前置 ACL 過濾（禁止越權返回）" : br.st.label, 11.5, {
          fill: bCol, "font-weight": (ok || isFailKey || blocked) ? "700" : "400"
        });
      });

      // Arrow 2 -> 3
      S("line", { x1: c2x + c2w + 4, y1: topY + boxH / 2, x2: 512, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "514," + (topY + boxH / 2) + " 506," + (topY + boxH / 2 - 4) + " 506," + (topY + boxH / 2 + 4), fill: mainCol });

      // Col 3: Calibrated Fusion + Verifiable Grounding
      var c3x = 518, c3w = 186;
      S("rect", { x: c3x, y: topY, width: c3w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(c3x + 12, topY + 24, "③ 融合與可定位證據", 12, { fill: INK, "font-weight": "700" });
      T(c3x + 12, topY + 44, "不能定位 = 無法驗證", 11.5, { fill: MUTE });

      S("rect", {
        x: c3x + 12, y: topY + 64, width: c3w - 24, height: 64, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(c3x + c3w / 2, topY + 86, "返回定位控制代碼", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(c3x + c3w / 2, topY + 110, cur.ground.length > 13 ? cur.ground.slice(0, 13) : cur.ground, 11.5, {
        "text-anchor": "middle", fill: mainCol, "font-weight": "700"
      });

      T(c3x + 12, topY + 154, "完整評估指標：", 11.5, { fill: INK, "font-weight": "700" });
      T(c3x + 12, topY + 174, "· 跨模態 recall@k", 11.5, { fill: MUTE });
      T(c3x + 12, topY + 193, "· 定位率 + 罕見實體 + 權限", 11.5, { fill: MUTE });

      // Bottom readout
      var rY = 342;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, cur.qText + " ｜ 定位返回：" + cur.ground, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "多模態融合注意：獨立模態索引融合前須做分數校準，防止某一模態的分數尺度壓過其他模態。", 11.5, { fill: MUTE });
    } else {
      // Mobile stacked layout
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 174, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y1 + 20, cur.qText, 12, { fill: INK, "font-weight": "700" });
      T(26, y1 + 38, "前置門禁：" + cur.acl, 11.5, { fill: cur.id === "acl" ? BROWN : BP, "font-weight": "600" });

      branches.forEach(function (br, bi) {
        var by = y1 + 50 + bi * 38;
        var blocked = cur.id === "acl";
        var ok = br.st.ok && !blocked;
        var bCol = blocked ? BROWN : (ok ? BP : BROWN);
        S("rect", {
          x: 26, y: by, width: W - 52, height: 30, rx: 4,
          fill: ok ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.09)",
          stroke: bCol, "stroke-width": 1.1
        });
        T(34, by + 19, br.title.split("（")[0], 11.5, { fill: INK, "font-weight": "600" });
        T(W - 34, by + 19, blocked ? "前置攔截" : br.st.label.split("（")[0], 11.5, {
          "text-anchor": "end", fill: bCol, "font-weight": "700"
        });
      });

      var y2 = 312;
      S("rect", { x: 16, y: y2, width: W - 32, height: 78, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y2 + 22, "可定位證據返回", 12, { fill: INK, "font-weight": "700" });
      T(26, y2 + 46, cur.ground, 12, { fill: mainCol, "font-weight": "700" });
      T(26, y2 + 66, "評測三件套：recall@k + 定位準確率 + 權限違規率", 11.5, { fill: MUTE });

      var rYm = 404;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 102, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "核心防坑：不能只用 CLIP 放棄 OCR 索引", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 89, "獨立索引融合前須先做分數校準。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("有效命中分支", cur.id === "acl" ? "0 / 3（召回期 ACL 攔截）" : hitBranches + " / 3 路互補");
    k.addStat("權限過濾時機", cur.acl);
    k.addStat("可驗證定位返回", cur.ground);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "跨模態與影片檢索須走“CLIP 語義 + OCR/BM25 精確詞 + 影片分層時間碼”混合路線，權限過濾前置在召回階段，並返回可回溯的時間碼、bbox 或頁碼。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
