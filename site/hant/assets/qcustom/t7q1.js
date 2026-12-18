/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Video understanding timeline showing 4 sampling & indexing strategies
 *   (Uniform sparse sampling, Scene-change keyframes, Hierarchical coarse-to-fine clips,
 *    Multimodal video + aligned ASR/audio events), grounded in knowledge/full/t7.json["t7q1"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic 600-second (10-min) video with 2 short key actions (at 185s and 445s) and audio tone/alarm events
  var TOKENS_PER_FRAME = 128; // schematic constant disclosed in diagram
  var MODES = [
    {
      id: "uniform",
      shortM: "均勻稀疏抽幀",
      shortD: "均勻稀疏取樣（無音訊）",
      frames: [60, 140, 220, 300, 380, 460, 540],
      hitAction: false,
      audioOn: false,
      timePos: "基礎時間嵌入",
      warn: true,
      missLabel: "漏掉短促關鍵動作與音訊語氣",
      descD: "均勻取樣簡單但容易踩空短促動作（圖中 185s、445s 均未命中），且純視覺會漏掉一半資訊。",
      descM1: "均勻抽幀容易漏掉短促關鍵動作（示意），",
      descM2: "純視覺缺少音軌也會誤判語氣與畫面外警報。"
    },
    {
      id: "keyframe",
      shortM: "場景+關鍵幀",
      shortD: "場景切分 + 關鍵幀（無音訊）",
      frames: [40, 185, 250, 340, 445, 520],
      hitAction: true,
      audioOn: false,
      timePos: "時間戳位置編碼",
      warn: false,
      missLabel: "命中關鍵動作，仍缺音訊軌",
      descD: "按視覺變化與場景切分把幀預算花在資訊量高的片段上，但無 ASR/音訊事件仍漏“開玩笑/警報”。",
      descM1: "場景切分+關鍵幀把預算花在關鍵動作上，",
      descM2: "但沒有音訊軌仍會漏掉語氣、掌聲與警報。"
    },
    {
      id: "hier",
      shortM: "長影片分層",
      shortD: "分層索引：先粗檢再密看",
      frames: [100, 300, 425, 435, 445, 455, 465, 520],
      hitAction: true,
      audioOn: false,
      timePos: "片段索引 + 候選段密取樣",
      warn: false,
      missLabel: "定位第幾分鐘且控制預算",
      descD: "先抽稀疏幀建片段摘要與索引，按問題召回候選片段（如 420–470s）再密集抽幀細看，避免上下文爆炸。",
      descM1: "先建稀疏片段索引召回候選段，再密集細看，",
      descM2: "既控 token 預算又能答出“第幾分鐘講了什麼”。"
    },
    {
      id: "av",
      shortM: "音影片對齊",
      shortD: "分層抽幀 + ASR/音訊事件對齊",
      frames: [100, 185, 300, 435, 445, 455, 520],
      hitAction: true,
      audioOn: true,
      timePos: "幀時間戳 ↔ 字幕/音訊事件對齊",
      warn: false,
      missLabel: "時序因果 + 語音事件全覆蓋",
      descD: "將 ASR 轉寫、說話人分離與掌聲/警報按時間碼對齊到畫面幀，並用倒放/亂序對照題檢驗真懂時序。",
      descM1: "ASR 轉寫與音訊事件按時間碼對齊畫面幀，",
      descM2: "評測須加倒放/亂序對照題檢驗真懂時序。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種影片處理策略（或 Tab + 方向鍵）：對比長影片時間軸上的幀取樣落點、分層細看與音軌時間碼對齊。";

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
    var H = mob ? 510 : 444;

    svg = k.svgBox("影片理解：時間軸取樣、分層索引與音訊軌對齊");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "影片理解時間軸互動圖：對比均勻取樣、場景關鍵幀、分層索引與音影片並行對齊");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var estTokens = cur.frames.length * TOKENS_PER_FRAME;
    btnEls = [];

    T(16, 24, mob ? "影片理解：取樣、分層與音軌對齊" : "影片理解：時間軸取樣 × 分層片段索引 × 音軌時間碼對齊（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點選 4 種策略，看 10 分鐘影片（600s）命中情況" : "點選下方 4 種策略（示意 600s 影片，每幀 128 token），看短促動作與音訊事件是否被捕獲", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, i) {
        var col = i % 2, row = Math.floor(i / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = i === sel;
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
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, i) {
        var bx = 16 + i * (bwD + btnGap);
        var on = i === sel;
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
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortD, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Timeline diagram (works cleanly on both desktop and mobile with responsive X mapping)
    var tlTop = mob ? 126 : 104;
    var tlH = mob ? 258 : 216;
    S("rect", { x: 16, y: tlTop, width: W - 32, height: tlH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var axL = mob ? 28 : 96;
    var axR = W - 28;
    var axW = axR - axL;
    function xOf(sec) { return axL + (sec / 600) * axW; }

    // Highlight retrieved candidate segment in hier / av modes
    if (cur.id === "hier" || cur.id === "av") {
      var sx1 = xOf(415), sx2 = xOf(475);
      S("rect", {
        x: sx1, y: tlTop + 34, width: sx2 - sx1, height: mob ? 148 : 138, rx: 4,
        fill: "rgba(29,78,216,0.08)", stroke: BP, "stroke-width": 1, "stroke-dasharray": "4 3"
      });
      T((sx1 + sx2) / 2, tlTop + 26, "命中片段細看", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
    }

    // Track 1: Visual frames
    var yVis = tlTop + (mob ? 62 : 64);
    if (!mob) T(26, yVis + 4, "視覺取樣幀", 12, { fill: INK, "font-weight": "700" });
    else T(28, yVis - 18, "① 視覺取樣幀（豎條=抽幀，棕區=短促動作）", 11.5, { fill: INK, "font-weight": "700" });

    S("rect", { x: axL, y: yVis - 12, width: axW, height: 24, rx: 3, fill: "rgba(100,116,139,0.10)" });
    // Two short key actions: 185s and 445s
    [185, 445].forEach(function (ts) {
      var kx = xOf(ts);
      S("rect", { x: kx - 7, y: yVis - 14, width: 14, height: 28, rx: 2, fill: "rgba(138,90,43,0.22)", stroke: BROWN, "stroke-width": 1.2 });
    });

    // Sampled frames
    cur.frames.forEach(function (sec) {
      var fx = xOf(sec);
      var hit = Math.abs(sec - 185) <= 10 || Math.abs(sec - 445) <= 10;
      S("line", { x1: fx, y1: yVis - 16, x2: fx, y2: yVis + 16, stroke: hit ? BP : INK, "stroke-width": hit ? 3.2 : 2 });
      S("circle", { cx: fx, cy: yVis - 16, r: hit ? 3.5 : 2.5, fill: hit ? BP : INK });
    });

    // Track 2: Audio ASR + Events
    var yAud = tlTop + (mob ? 136 : 132);
    if (!mob) T(26, yAud + 4, "音訊 / ASR", 12, { fill: cur.audioOn ? BP : MUTE, "font-weight": "700" });
    else T(28, yAud - 18, cur.audioOn ? "② 音訊軌（已按時間碼對齊）" : "② 音訊軌（未接入：漏語氣與警報）", 11.5, { fill: cur.audioOn ? BP : BROWN, "font-weight": "700" });

    S("rect", {
      x: axL, y: yAud - 12, width: axW, height: 24, rx: 3,
      fill: cur.audioOn ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.06)",
      stroke: cur.audioOn ? BP : RULE, "stroke-width": 1,
      "stroke-dasharray": cur.audioOn ? "none" : "4 3"
    });
    var events = [
      { s: 130, lbl: "語氣/玩笑" },
      { s: 320, lbl: "ASR字幕" },
      { s: 445, lbl: "警報聲" }
    ];
    events.forEach(function (ev) {
      var ex = xOf(ev.s);
      S("rect", {
        x: ex - (mob ? 26 : 34), y: yAud - 10, width: mob ? 52 : 68, height: 20, rx: 3,
        fill: cur.audioOn ? BP : "rgba(138,90,43,0.12)",
        opacity: cur.audioOn ? "0.85" : "0.7"
      });
      T(ex, yAud + 4, ev.lbl, 11.5, {
        "text-anchor": "middle", fill: cur.audioOn ? "#fff" : BROWN, "font-weight": "600"
      });
    });

    // Time Axis with ticks
    var yAxis = tlTop + (mob ? 188 : 178);
    S("line", { x1: axL, y1: yAxis, x2: axR, y2: yAxis, stroke: INK, "stroke-width": 1.2 });
    [0, 150, 300, 450, 600].forEach(function (sec) {
      var tx = xOf(sec);
      S("line", { x1: tx, y1: yAxis, x2: tx, y2: yAxis + 5, stroke: INK, "stroke-width": 1.2 });
      T(tx, yAxis + 19, sec + "s", 11.5, { "text-anchor": "middle", fill: MUTE });
    });

    // Mobile extra status inside box
    if (mob) {
      T(28, tlTop + 236, "結果：" + cur.missLabel, 11.5, { fill: mainCol, "font-weight": "700" });
    }

    // Bottom readout box
    var rY = mob ? 402 : 340;
    var rH = mob ? 96 : 86;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前策略：" + cur.shortD + " ｜ " + cur.missLabel, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 69, "時序評測要點：必須構造倒放與亂序對照題，比較正序與亂序答案差異，不能只看單幀描述總分。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "時間編碼：" + cur.timePos, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("抽幀數 / 視覺 token（示意）", cur.frames.length + " 幀 / " + estTokens + " token");
    k.addStat("短促關鍵動作捕獲", cur.hitAction ? "已命中關鍵動作" : "踩空漏檢");
    k.addStat("音軌時間碼對齊", cur.audioOn ? "已對齊 ASR 與音訊事件" : "缺失（會漏語氣/警報）");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "長影片不能靠無腦堆幀：先建稀疏片段索引召回候選段，再密集取樣並與 ASR/音訊事件按時間碼對齊，並用倒放/亂序對照題檢驗真懂時序。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
