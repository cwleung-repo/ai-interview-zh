/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 5-block chained-hash prefix matching (H_i = hash(H_{i-1}, block_i)) showing exact
 *   bit-for-bit prefix invalidation and prefill-only savings, grounded in knowledge/full/t1.json["t1q4"].
 * - Disclosed schematic 5 prefill blocks (100 tok each = 500 prefill tok) + 1 decode block (unchanged).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var BLK_TOK = 100;
  var PREFILL_N = 5; // 500 prefill tokens total (schematic)
  var CASES = [
    {
      id: "good", name: "1. 穩定字首置前（理想）", mobName: "穩定置前",
      blocks: [
        { name: "系統提示", mob: "系統", same: true },
        { name: "工具定義", mob: "工具", same: true },
        { name: "固定文件", mob: "文件", same: true },
        { name: "使用者ID/時間", mob: "ID/時間", same: false },
        { name: "當前問題", mob: "問題", same: false }
      ],
      descD: "前 3 塊逐位一致且父雜湊相連 → 命中 3/5 塊（省 60% prefill 算力與 TTFT）；decode 仍逐 token 生成，不受加速。",
      descM: ["前 3 塊鏈式雜湊命中，省 60% prefill；", "decode 階段仍逐字生成不受影響。"]
    },
    {
      id: "head", name: "2. 開頭插時間戳（全毀）", mobName: "開頭插時間",
      blocks: [
        { name: "時間戳/ID", mob: "時間*", same: false },
        { name: "系統提示", mob: "系統", same: true },
        { name: "工具定義", mob: "工具", same: true },
        { name: "固定文件", mob: "文件", same: true },
        { name: "當前問題", mob: "問題", same: false }
      ],
      descD: "第 1 塊放時間戳/使用者 ID → H0 變化導致後面所有鏈式雜湊全斷，即使後 3 塊內容一字未改也 0% 命中！",
      descM: ["首塊變動打斷整條雜湊鏈：", "後 3 塊一字未改仍 0/5 全部失效！"]
    },
    {
      id: "mid", name: "3. 工具順序變動（中段斷）", mobName: "工具改序",
      blocks: [
        { name: "系統提示", mob: "系統", same: true },
        { name: "工具(改序)", mob: "工具*", same: false },
        { name: "固定文件", mob: "文件", same: true },
        { name: "使用者ID/時間", mob: "ID/時間", same: false },
        { name: "當前問題", mob: "問題", same: false }
      ],
      descD: "僅系統提示命中（20%）：工具定義順序變化打斷 H1，後面的固定文件雖語義相同也立刻作廢（字首匹配非語義匹配）。",
      descM: ["工具改序打斷 H1，後續固定文件作廢：", "字首快取逐位匹配，非語義相似。"]
    }
  ];

  function evalCase(c) {
    var hits = [], hitCnt = 0, brokenAt = -1;
    for (var i = 0; i < PREFILL_N; i++) {
      var ok = brokenAt === -1 && c.blocks[i].same;
      hits.push(ok);
      if (ok) hitCnt++;
      else if (brokenAt === -1) brokenAt = i;
    }
    var savedTok = hitCnt * BLK_TOK;
    var savedPct = (hitCnt / PREFILL_N) * 100;
    return { hits: hits, hitCnt: hitCnt, brokenAt: brokenAt, savedTok: savedTok, savedPct: savedPct };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // default: ideal layout; click 2/3 to watch hash chain snap
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種 Prompt 排布（或 Tab 後按方向鍵）：鏈式雜湊從第 1 塊起逐位校驗，前段改動會讓後段全部失效。";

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
    var H = mob ? 500 : 444;

    svg = k.svgBox("字首快取鏈式雜湊：必須從第 1 塊起逐位相同，收益僅落在 Prefill");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "字首快取鏈式雜湊圖：5 個 100-token Prefill 塊串聯校驗，對比穩定置前（60% 命中）、開頭插時間（0% 命中）與中段改序（20% 命中）。");

    if (mob) {
      T(12, 24, "字首快取：前段變 1 字，後段全失效", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "省 Prefill 降 TTFT，不加速 Decode", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "5 塊 Prefill（每塊 100 tok 示意）；點排布重算", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "字首快取鏈式雜湊：前段變 1 字後段全作廢，收益只落在 Prefill（降 TTFT）", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "5 塊 Prefill（每塊 100 tok，結構示意）+ Decode；H_i = hash(H_{i-1}, 塊內容)，須同模型/同介面卡/同租戶", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < CASES.length; i++) {
      var ca = CASES[i];
      var ev = evalCase(ca);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? ca.mobName : ca.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "命中 " + ev.savedPct.toFixed(0) + "%", 11.5, {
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
      hit.setAttribute("data-case", ca.id);
      hit.setAttribute("aria-label", ca.name + "：命中 " + ev.hitCnt + "/5 塊（" + ev.savedPct.toFixed(0) + "%）");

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

    var rY = mob ? 410 : 360;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "快取與 batch 爭搶 HBM；多租戶須加名稱空間隔離。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "視訊記憶體與隔離：快取塊佔 HBM（與執行中 batch 競爭，需設上限並 LRU/LFU 淘汰）；多租戶必加名稱空間防串資料。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(CASES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var ca = CASES[sel];
    var ev = evalCase(ca);
    var colMain = ev.hitCnt >= 3 ? BP : (ev.hitCnt === 0 ? RED : BROWN);

    for (var i = 0; i < CASES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 0 ? BP : (i === 1 ? RED : BROWN)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 0 ? "rgba(53,83,255,.08)" : (i === 1 ? "rgba(176,52,77,.08)" : "rgba(138,90,43,.09)")) : "none";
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

    /* 5 Prefill blocks + 1 Decode block */
    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;
    var gap = mob ? 4 : 10;
    var bW = (wTot - gap * 5) / 6;
    var bY = mob ? 162 : 146;
    var bH = mob ? 76 : 82;

    dt(x0, bY - 12, "Prefill 鏈式雜湊塊（B0 → B4）", 12, { fill: INK, "font-weight": 700 });
    dt(x0 + wTot, bY - 12, "Decode（無快取加速）", 11.5, { "text-anchor": "end", fill: MUTE });

    for (var bi = 0; bi < PREFILL_N; bi++) {
      var blk = ca.blocks[bi];
      var hit = ev.hits[bi];
      var isBreak = bi === ev.brokenAt;
      var bx = x0 + bi * (bW + gap);
      var colB = hit ? BP : (isBreak ? RED : MUTE);
      var fillB = hit ? "rgba(53,83,255,.12)" : (isBreak ? "rgba(176,52,77,.10)" : "var(--bg-surface)");

      dg.appendChild(k.S("rect", {
        x: bx, y: bY, width: bW, height: bH, rx: 4,
        fill: fillB, stroke: colB, "stroke-width": hit || isBreak ? 1.5 : 1.1,
        "stroke-dasharray": (!hit && !isBreak) ? "3 2" : "none"
      }));
      dt(bx + bW / 2, bY + 20, "H" + bi, 11.5, { "text-anchor": "middle", fill: colB, "font-weight": 700 });
      dt(bx + bW / 2, bY + 42, mob ? blk.mob : blk.name, mob ? 11.5 : 12, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var stTxt = hit ? "✓ 命中" : (isBreak ? "✗ 斷鏈" : (blk.same ? "同文失效" : "重算"));
      dt(bx + bW / 2, bY + 63, mob ? (hit ? "命中" : (isBreak ? "斷鏈" : "失效")) : stTxt, 11.5, {
        "text-anchor": "middle", fill: colB, "font-weight": 600
      });

      /* Chain connector to next block */
      if (bi < PREFILL_N - 1) {
        var intact = ev.hits[bi] && ev.hits[bi + 1];
        dg.appendChild(k.S("line", {
          x1: bx + bW, y1: bY + bH / 2, x2: bx + bW + gap, y2: bY + bH / 2,
          stroke: intact ? BP : RED, "stroke-width": intact ? 2 : 1.3,
          "stroke-dasharray": intact ? "none" : "2 2"
        }));
      }
    }

    /* Decode block (column 6) */
    var dx = x0 + 5 * (bW + gap);
    dg.appendChild(k.S("rect", {
      x: dx, y: bY, width: bW, height: bH, rx: 4,
      fill: "rgba(138,90,43,.09)", stroke: BROWN, "stroke-width": 1.3
    }));
    dt(dx + bW / 2, bY + 22, "生成", 11.5, { "text-anchor": "middle", fill: BROWN, "font-weight": 700 });
    dt(dx + bW / 2, bY + 44, "Decode", mob ? 11.5 : 12, { "text-anchor": "middle", fill: INK, "font-weight": 700 });
    dt(dx + bW / 2, bY + 64, "逐字算", 11.5, { "text-anchor": "middle", fill: BROWN });

    /* Quantitative Prefill saving bar (0..100%) below blocks */
    var barY = mob ? 286 : 268;
    var barX0 = mob ? 76 : 112;
    var barX1 = mob ? 344 : 684;
    var barH = 22;

    dt(barX0 - 8, barY + 15, "Prefill 省", 11.5, { "text-anchor": "end", fill: INK, "font-weight": 700 });
    dg.appendChild(k.S("rect", {
      x: barX0, y: barY, width: barX1 - barX0, height: barH, rx: 3,
      fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1.1
    }));
    var sw = (ev.savedPct / 100) * (barX1 - barX0);
    if (sw > 0) {
      dg.appendChild(k.S("rect", {
        x: barX0, y: barY, width: sw, height: barH, rx: 3, fill: colMain, opacity: 0.85
      }));
    }
    /* Axis ticks under bar */
    var ticks = [0, 25, 50, 75, 100];
    for (var ti = 0; ti < ticks.length; ti++) {
      var tx = barX0 + (ticks[ti] / 100) * (barX1 - barX0);
      dg.appendChild(k.S("line", { x1: tx, y1: barY + barH, x2: tx, y2: barY + barH + 4, stroke: INK, "stroke-width": 1 }));
      dt(tx, barY + barH + 17, ticks[ti] + "%", 11.5, {
        "text-anchor": ti === ticks.length - 1 ? "end" : (ti === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    var bLbl = ev.savedPct > 0
      ? ("複用 " + ev.savedTok + "/500 tok（" + ev.savedPct.toFixed(0) + "%）")
      : "0% 命中（全部重算 500 tok）";
    var inBar = sw > (mob ? 130 : 180);
    dt(inBar ? (barX0 + sw - 6) : (barX0 + sw + 8), barY + 15, bLbl, 11.5, {
      "text-anchor": inBar ? "end" : "start", fill: inBar ? "#fff" : colMain, "font-weight": 700
    });

    /* Pointed annotation pointing to the exact break block */
    var brX = x0 + ev.brokenAt * (bW + gap) + bW / 2;
    dg.appendChild(k.S("line", { x1: brX, y1: bY + bH + 2, x2: brX, y2: bY + bH + 18, stroke: RED, "stroke-width": 1.4 }));
    var brAnchor = ev.brokenAt === 0 ? "start" : (ev.brokenAt >= 3 ? "end" : "middle");
    var brTx = brAnchor === "start" ? x0 : (brAnchor === "end" ? (x0 + wTot) : brX);
    dt(brTx, bY + bH + 31, "H" + ev.brokenAt + " 處斷鏈 → 後續塊全部重算", 11.5, {
      "text-anchor": brAnchor, fill: RED, "font-weight": 700
    });

    if (mob) {
      els.read[0].textContent = ca.mobName + "：命中 " + ev.hitCnt + "/5 塊 · 省 " + ev.savedPct.toFixed(0) + "% Prefill";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = ca.descM[0];
      els.read[2].textContent = ca.descM[1];
    } else {
      els.read[0].textContent =
        ca.name + "：命中 " + ev.hitCnt + "/5 塊（省 " + ev.savedTok + "/500 Prefill tok = " + ev.savedPct.toFixed(0) + "%）· H" + ev.brokenAt + " 處斷鏈";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = ca.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("字首排布", ca.mobName);
    k.addStat("命中塊數 / 比例", ev.hitCnt + " / 5 塊（" + ev.savedPct.toFixed(0) + "%）");
    k.addStat("省掉 Prefill", ev.savedTok + " / 500 tok（僅降 TTFT）");
    k.addStat("Decode 加速", "0%（仍逐 token 生成）");
  }

  k.note.textContent = "以 5 塊×100 token 的示意字首演示鏈式雜湊命中規則；穩定性排序（穩定內容前置、易變內容後置）需與注意力順序效果一併迴歸驗證。";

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
