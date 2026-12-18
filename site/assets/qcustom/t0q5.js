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
      shortM: "按Rank贪心合并",
      shortD: "编码规则：按合并表最小 Rank 逐步合并",
      input: "输入字节串：['l', 'o', 'w', 'e', 'r']",
      tokens: ["low", "er"],
      stepLog: "Rank1:(l,o)→lo → Rank2:(lo,w)→low → Rank3:(e,r)→er",
      costNote: "合并顺序本身就是词表，不可交换",
      warn: false,
      descD: "BPE 训练每轮合并最高频相邻 pair，编码时按学到的 rank 从小到大反复合并，而非去词表找最长匹配子串。",
      descM1: "BPE 编码按学到的合并表最小 rank 逐步合并，",
      descM2: "合并顺序不可交换，换语料或顺序切分都会变。"
    },
    {
      id: "longest",
      shortM: "最长匹配切错!",
      shortD: "误区：用词表最长匹配近似 BPE（边界切错）",
      input: "同输入若词表含 'lowe'（高 rank 低优）：",
      tokens: ["lowe", "r"],
      stepLog: "最长匹配贪心吃掉 'lowe' → 偏离训练切分分布!",
      costNote: "最长匹配虽快，但与训练时合并逻辑不一致",
      warn: true,
      descD: "用最长匹配近似 BPE 会在边界上切出与训练分布不符的符号序列，同一子串在不同上下文会错位，导致质量下降。",
      descM1: "最长匹配近似虽快，但与训练时按 rank 合并不同，",
      descM2: "会在边界切出偏离训练分布的 token 序列。"
    },
    {
      id: "vocab",
      shortM: "词表大小权衡",
      shortD: "词表大 vs 词表小：V×d 参数 ↔ 序列长度",
      input: "预算权衡（embedding + lm_head = 2·V·d）：",
      tokens: ["词表大: 序列短", "V×d 涨+低频欠训", "词表小: 序列长(T²涨)"],
      stepLog: "多语言/代码扩词表 = 重分配参数量与序列长度预算",
      costNote: "换 tokenizer 等于换坐标系，必须重训 embedding",
      warn: false,
      descD: "词表大令 V×d 膨胀且低频词欠训；词表小让同文本变长、推高注意力 O(T²) 成本；换分词器不重训 embedding 会断崖崩盘。",
      descM1: "大词表涨 V×d 且低频欠训，小词表拖长序列涨 T²；",
      descM2: "换分词器必须重训 embedding，否则 id 坐标系错乱。"
    },
    {
      id: "cjk",
      shortM: "中文与数字碎片",
      shortD: "频次导向弱点：中文多字节拆分 & 数字对齐难",
      input: "英文为主语料的字节级 BPE 遇中文/数字：",
      tokens: ["\\xe4\\xb8", "\\xad", "123", "45"],
      stepLog: "无 UNK，但 UTF-8 多字节汉字仍可能被拆开!",
      costNote: "非拉丁语每字多 token = 变相缩上下文、抬高单价",
      warn: true,
      descD: "字节级 BPE 消除了 UNK，但绝未消除多字节汉字被拆开；数字不规则切碎令算术难对齐，微调还须防特殊 token 被当正文截断。",
      descM1: "字节级 BPE 无 UNK，但 UTF-8 汉字仍可能被拆碎；",
      descM2: "中文每字占多 token 变相缩窗口，数字切碎难算术。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个机制要点（或 Tab + 方向键）：对比 BPE 按 Rank 合并与最长匹配差异、词表权衡及中文/数字碎片化。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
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

    svg = k.svgBox("BPE 分词机制：合并优先级、词表权衡与中文数字碎片");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "BPE 合并表优先级、最长匹配误区与词表权衡交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "BPE 分词：合并顺序即词表" : "BPE 分词机制：按 Rank 贪心合并 × 词表 V×d 权衡 × 跨语言碎片", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 个要点，看切分结果与常见工程误区" : "点下方 4 个要点，看编码为何不是最长匹配、扩词表的两头代价及字节级 BPE 局限", 11.5, {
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
      T(38, pY + 140, "执行过程：" + cur.stepLog, 11.5, { fill: INK, "font-weight": "600" });

      S("rect", { x: 28, y: pY + 166, width: W - 56, height: 36, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 188, "工程影响：" + cur.costNote + "  ｜  BPE 按频次合并 vs WordPiece 按似然增益合并", 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      S("rect", { x: 26, y: pY + 106, width: W - 52, height: 64, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(34, pY + 126, "过程：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 148, cur.stepLog.slice(0, 24), 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: 26, y: pY + 182, width: W - 52, height: 58, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(34, pY + 202, "工程影响：", 11.5, { fill: MUTE, "font-weight": "600" });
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
      T(28, rY + 23, "要点：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：线上语料与分词训练分布错配会同步推高延迟与成本；微调须确认特殊 token 不被当普通文本切碎。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦点：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "换 tokenizer 必须重训 embedding，防坐标系错乱。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("产出片段（示意）", cur.tokens.join(" | ") + "（共 " + nTok + " 块）");
    k.addStat("核心工程影响", cur.costNote);
    k.addStat("对比 WordPiece", "BPE 按频次合并 · WordPiece 按似然增益合并");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "BPE 的合并优先级表即词表，编码须按最小 rank 贪心合并而非最长匹配；字节级 BPE 消除了 UNK 但仍可能拆开 UTF-8 汉字，换分词器必须重训 embedding。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
