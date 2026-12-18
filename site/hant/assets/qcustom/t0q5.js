/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: BPE Tokenization Merge-Priority (Rank-order greedy merge vs Longest-match bug),
 *   Vocabulary size V*d vs sequence length tradeoff, and non-Latin/digit fragmentation +
 *   embedding coordinate lock, grounded in knowledge/full/t0.json["t0q5"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "merge",
      shortM: "按Rank貪心合併",
      shortD: "編碼規則：按合併表最小 Rank 逐步合併",
      input: "輸入位元組串：['l', 'o', 'w', 'e', 'r']",
      tokens: ["low", "er"],
      stepLog: "Rank1:(l,o)→lo → Rank2:(lo,w)→low → Rank3:(e,r)→er",
      costNote: "合併順序本身就是詞表，不可交換",
      warn: false,
      descD: "BPE 訓練每輪合併最高頻相鄰 pair，編碼時按學到的 rank 從小到大反覆合併，而非去詞表找最長匹配子串。",
      descM1: "BPE 編碼按學到的合併表最小 rank 逐步合併，",
      descM2: "合併順序不可交換，換語料或順序切分都會變。"
    },
    {
      id: "longest",
      shortM: "最長匹配切錯!",
      shortD: "誤區：用詞表最長匹配近似 BPE（邊界切錯）",
      input: "同輸入若詞表含 'lowe'（高 rank 低優）：",
      tokens: ["lowe", "r"],
      stepLog: "最長匹配貪心吃掉 'lowe' → 偏離訓練切分分佈!",
      costNote: "最長匹配雖快，但與訓練時合併邏輯不一致",
      warn: true,
      descD: "用最長匹配近似 BPE 會在邊界上切出與訓練分佈不符的符號序列，同一子串在不同上下文會錯位，導致品質下降。",
      descM1: "最長匹配近似雖快，但與訓練時按 rank 合併不同，",
      descM2: "會在邊界切出偏離訓練分佈的 token 序列。"
    },
    {
      id: "vocab",
      shortM: "詞表大小權衡",
      shortD: "詞表大 vs 詞表小：V×d 引數 ↔ 序列長度",
      input: "預算權衡（embedding + lm_head = 2·V·d）：",
      tokens: ["詞表大: 序列短", "V×d 漲+低頻欠訓", "詞表小: 序列長(T²漲)"],
      stepLog: "多語言/程式碼擴詞表 = 重分配引數量與序列長度預算",
      costNote: "換 tokenizer 等於換座標系，必須重訓 embedding",
      warn: false,
      descD: "詞表大令 V×d 膨脹且低頻詞欠訓；詞表小讓同文字變長、推高注意力 O(T²) 成本；換分詞器不重訓 embedding 會斷崖崩盤。",
      descM1: "大詞表漲 V×d 且低頻欠訓，小詞表拖長序列漲 T²；",
      descM2: "換分詞器必須重訓 embedding，否則 id 座標系錯亂。"
    },
    {
      id: "cjk",
      shortM: "中文與數字碎片",
      shortD: "頻次導向弱點：中文多位元組拆分 & 數字對齊難",
      input: "英文為主語料的位元組級 BPE 遇中文/數字：",
      tokens: ["\\xe4\\xb8", "\\xad", "123", "45"],
      stepLog: "無 UNK，但 UTF-8 多位元組漢字仍可能被拆開!",
      costNote: "非拉丁語每字多 token = 變相縮上下文、抬高單價",
      warn: true,
      descD: "位元組級 BPE 消除了 UNK，但絕未消除多位元組漢字被拆開；數字不規則切碎令算術難對齊，微調還須防特殊 token 被當正文截斷。",
      descM1: "位元組級 BPE 無 UNK，但 UTF-8 漢字仍可能被拆碎；",
      descM2: "中文每字佔多 token 變相縮視窗，數字切碎難算術。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個機制要點（或 Tab + 方向鍵）：對比 BPE 按 Rank 合併與最長匹配差異、詞表權衡及中文/數字碎片化。";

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

    svg = k.svgBox("BPE 分詞機制：合併優先順序、詞表權衡與中文數字碎片");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "BPE 合併表優先順序、最長匹配誤區與詞表權衡互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "BPE 分詞：合併順序即詞表" : "BPE 分詞機制：按 Rank 貪心合併 × 詞表 V×d 權衡 × 跨語言碎片", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 個要點，看切分結果與常見工程誤區" : "點下方 4 個要點，看編碼為何不是最長匹配、擴詞表的兩頭代價及位元組級 BPE 侷限", 11.5, {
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

    T(28, pY + 24, cur.input, 12, { fill: INK, "font-weight": "700" });

    // Token chips visualization
    var tkY = pY + 42;
    var nTok = cur.tokens.length;
    var tkGap = 10;
    var tkW = (W - 56 - tkGap * (nTok - 1)) / nTok;
    cur.tokens.forEach(function (tk, ti) {
      var tx = 28 + ti * (tkW + tkGap);
      S("rect", {
        x: tx, y: tkY, width: tkW, height: mob ? 50 : 58, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.4,
        "stroke-dasharray": cur.warn ? "4 3" : "none"
      });
      T(tx + tkW / 2, tkY + (mob ? 21 : 24), "Token " + (ti + 1), 11.5, { "text-anchor": "middle", fill: MUTE });
      T(tx + tkW / 2, tkY + (mob ? 41 : 47), mob && tk.length > 10 ? tk.slice(0, 10) : tk, 12, {
        "text-anchor": "middle", fill: mainCol, "font-weight": "700"
      });
    });

    if (!mob) {
      S("rect", { x: 28, y: pY + 116, width: W - 56, height: 40, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(38, pY + 140, "執行過程：" + cur.stepLog, 11.5, { fill: INK, "font-weight": "600" });

      S("rect", { x: 28, y: pY + 166, width: W - 56, height: 36, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 188, "工程影響：" + cur.costNote + "  ｜  BPE 按頻次合併 vs WordPiece 按似然增益合併", 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      S("rect", { x: 26, y: pY + 106, width: W - 52, height: 64, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(34, pY + 126, "過程：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 148, cur.stepLog.slice(0, 24), 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: 26, y: pY + 182, width: W - 52, height: 58, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(34, pY + 202, "工程影響：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 224, cur.costNote.slice(0, 23), 11.5, { fill: mainCol, "font-weight": "700" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "要點：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：線上語料與分詞訓練分佈錯配會同步推高延遲與成本；微調須確認特殊 token 不被當普通文字切碎。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦點：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "換 tokenizer 必須重訓 embedding，防座標系錯亂。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("產出片段（示意）", cur.tokens.join(" | ") + "（共 " + nTok + " 塊）");
    k.addStat("核心工程影響", cur.costNote);
    k.addStat("對比 WordPiece", "BPE 按頻次合併 · WordPiece 按似然增益合併");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "BPE 的合併優先順序表即詞表，編碼須按最小 rank 貪心合併而非最長匹配；位元組級 BPE 消除了 UNK 但仍可能拆開 UTF-8 漢字，換分詞器必須重訓 embedding。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
