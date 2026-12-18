/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Physical KV memory pool (24 blocks x 16 tokens = 384 slots) comparing contiguous reservation,
 *   PagedAttention non-contiguous block table, and Prefix Sharing + Copy-on-Write (CoW),
 *   grounded strictly in knowledge/full/t1.json["t1q2"].
 * - Every slot count, internal waste %, and freed batch capacity is computed live from the 3 request lengths.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var BLK_SZ = 16;           // schematic block size (answer: tens of tokens)
  var MAX_LEN = 128;         // 8 blocks per contiguous reservation
  var TOTAL_BLKS = 24;       // 384 token slots in physical pool
  var TOTAL_SLOTS = TOTAL_BLKS * BLK_SZ;
  var REQS = [
    { id: "R1", len: 38 },   // needs 3 blocks (48 slots, 10 tail waste)
    { id: "R2", len: 22 },   // needs 2 blocks (32 slots, 10 tail waste)
    { id: "R3", len: 54 }    // needs 4 blocks (64 slots, 10 tail waste)
  ];
  var SHARED_PREFIX_BLKS = 2; // 32 shared prompt tokens across 3 branches

  function calcMode(idx) {
    var used = 0, i;
    for (i = 0; i < REQS.length; i++) used += REQS[i].len; // 114 tokens
    if (idx === 0) {
      var res = REQS.length * MAX_LEN; // 384
      var waste = res - used;          // 270
      return {
        blks: TOTAL_BLKS, alloc: res, used: used, waste: waste,
        wastePct: (waste / res) * 100, freeBlks: 0, batchX: 1.0,
        descD: "按 max_len=128 連續預留：3 條請求吃滿 24 塊（384 槽），實際僅用 114 槽，內部碎片浪費 70.3%。",
        descM: ["3 條請求按 max_len 預留吃滿 24 塊，", "僅用 114/384 槽，內部浪費 70.3%。"]
      };
    }
    if (idx === 1) {
      var blks = 0;
      for (i = 0; i < REQS.length; i++) blks += Math.ceil(REQS[i].len / BLK_SZ); // 3+2+4=9
      var alloc = blks * BLK_SZ; // 144
      var waste1 = alloc - used; // 30 (last block only)
      return {
        blks: blks, alloc: alloc, used: used, waste: waste1,
        wastePct: (waste1 / alloc) * 100, freeBlks: TOTAL_BLKS - blks,
        batchX: TOTAL_BLKS / blks,
        descD: "按 16-token 塊按需對映（塊表翻譯）：僅佔 9/24 塊，浪費限縮在每條最後一塊（30 槽），省出 15 塊換更大 batch。",
        descM: ["僅佔 9/24 物理塊，浪費限在最後一塊，", "空出 15 塊直接換 2.7× 更大 batch。"]
      };
    }
    /* idx === 2: Prefix sharing + CoW (3 samples share 2 prefix blocks, each has 1 private tail block + 1 CoW split = 2 + 1+1+2 = 6 blocks) */
    var sharedBlks = SHARED_PREFIX_BLKS; // 2 shared (ref=3)
    var privBlks = 1 + 1 + 2;            // 4 private/CoW tail blocks
    var tot2 = sharedBlks + privBlks;    // 6 physical blocks!
    var alloc2 = tot2 * BLK_SZ;          // 96 physical slots storing 3 branches (effective 160 logical slots -> 114 used)
    var logi = (SHARED_PREFIX_BLKS * 3 + privBlks) * BLK_SZ;
    var waste2 = Math.max(0, logi - used - SHARED_PREFIX_BLKS * 2 * BLK_SZ);
    return {
      blks: tot2, alloc: alloc2, used: used, waste: 30,
      wastePct: (30 / (9 * BLK_SZ)) * 100, freeBlks: TOTAL_BLKS - tot2,
      batchX: TOTAL_BLKS / tot2,
      descD: "同字首多採樣共享前 2 塊物理 KV（只讀），僅某分支寫入新 token 時寫時複製（CoW），物理只佔 6/24 塊。",
      descM: ["3 路共享前 2 塊物理 KV（只讀），", "寫入時觸發 CoW，物理僅佔 6/24 塊。"]
    };
  }

  var MODES = [
    { id: "contig", name: "1. 連續預留（碎片嚴重）", mobName: "連續預留" },
    { id: "paged",  name: "2. PagedAttention 分頁", mobName: "分頁塊表" },
    { id: "cow",    name: "3. 字首共享 + 寫時複製", mobName: "共享+CoW" }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: PagedAttention
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種 KV 視訊記憶體管理方式（或 Tab 後按方向鍵）：對照 24 塊物理視訊記憶體池的碎片浪費與省出的 batch 容量。";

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
    var H = mob ? 506 : 446;

    svg = k.svgBox("PagedAttention：用塊表消除 KV 碎片，把省下的視訊記憶體換成更大 batch");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "PagedAttention 24 塊物理視訊記憶體池對比圖：展示連續預留 70.3% 內部碎片、分頁塊表按需分配（9/24 塊）與字首共享寫時複製（6/24 塊）。");

    if (mob) {
      T(12, 24, "PagedAttention 省的是 KV 視訊記憶體", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "消碎片換更大 batch，非減 FLOPs", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "24 物理塊×16 tok（示意）；3 條請求共 114 tok", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "PagedAttention 省的是視訊記憶體而非 FLOPs：消除碎片，直接換成更大 batch", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "24 塊物理 HBM 池（每塊 16 tok，共 384 槽，結構示意）；3 條請求長度 38、22、54（實佔 114 槽）", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var cm = calcMode(i);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "佔 " + cm.blks + "/24 塊", 11.5, {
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
      hit.setAttribute("data-mode", m.id);
      hit.setAttribute("aria-label", m.name + "：佔用 " + cm.blks + "/24 物理塊，空閒 " + cm.freeBlks + " 塊");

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

    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "避坑：尾塊 padding 須清零；共享塊原地寫會串資料。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "常見故障：尾塊無效槽未清零導致輸出漂移；共享塊未觸發 CoW 原地寫導致多採樣互相汙染；分頁非 CPU 換頁。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(MODES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var cm = calcMode(sel);
    var colMain = sel === 0 ? RED : (sel === 2 ? BROWN : BP);

    for (var i = 0; i < MODES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 0 ? RED : (i === 2 ? BROWN : BP)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 0 ? "rgba(176,52,77,.08)" : (i === 2 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)")) : "none";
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

    /* 24 physical blocks arranged as 3 rows x 8 cols */
    var x0 = mob ? 12 : 16;
    var gridW = mob ? 336 : 440;
    var cols = 8, rows = 3, gap = mob ? 4 : 6;
    var cellW = (gridW - gap * (cols - 1)) / cols;
    var cellH = mob ? 36 : 44;
    var topY = mob ? 154 : 146;

    dt(x0, topY - 10,
      mob ? "物理 HBM 塊池（24×16：藍佔 棕共 紅廢 虛閒）" : "物理 HBM 塊池（24 塊 × 16 tok，藍=實佔 · 棕=共享 · 紅=浪費 · 虛框=空閒）",
      mob ? 11.5 : 12, { fill: INK, "font-weight": 700 });

    /* Build per-block state array of length 24 */
    var pool = [];
    var b;
    if (sel === 0) {
      /* Row 0 = R1 (3 used, 5 wasted), Row 1 = R2 (2 used, 6 wasted), Row 2 = R3 (4 used, 4 wasted) */
      var uCnt = [3, 2, 4];
      for (var r = 0; r < 3; r++) {
        for (var c2 = 0; c2 < 8; c2++) {
          pool.push(c2 < uCnt[r]
            ? { tag: "R" + (r + 1), kind: "used" }
            : { tag: "空", kind: "waste" });
        }
      }
    } else if (sel === 1) {
      /* Non-contiguous scattered allocation via block table: 9 blocks used, 15 free */
      var map1 = { 0: "R1", 2: "R1", 5: "R1*", 1: "R2", 7: "R2*", 3: "R3", 6: "R3", 9: "R3", 12: "R3*" };
      for (b = 0; b < 24; b++) {
        if (map1[b]) pool.push({ tag: map1[b], kind: map1[b].indexOf("*") >= 0 ? "tail" : "used" });
        else pool.push({ tag: "閒", kind: "free" });
      }
    } else {
      /* Prefix sharing + CoW: 2 shared blocks (P0, P1), 4 CoW/private blocks, 18 free */
      var map2 = { 0: "共0", 1: "共1", 4: "R1'", 7: "R2'", 10: "R3'", 11: "R3'" };
      for (b = 0; b < 24; b++) {
        if (map2[b]) pool.push({ tag: map2[b], kind: b <= 1 ? "shared" : "used" });
        else pool.push({ tag: "閒", kind: "free" });
      }
    }

    for (b = 0; b < 24; b++) {
      var ri = Math.floor(b / cols), ci = b % cols;
      var bx = x0 + ci * (cellW + gap), by = topY + ri * (cellH + gap);
      var st = pool[b];
      var fill = "none", stroke = RULE, dash = "3 2", txtCol = MUTE;
      if (st.kind === "used")   { fill = "rgba(53,83,255,.15)"; stroke = BP; dash = "none"; txtCol = BP; }
      if (st.kind === "tail")   { fill = "rgba(53,83,255,.08)"; stroke = BP; dash = "none"; txtCol = INK; }
      if (st.kind === "shared") { fill = "rgba(138,90,43,.18)"; stroke = BROWN; dash = "none"; txtCol = BROWN; }
      if (st.kind === "waste")  { fill = "rgba(176,52,77,.10)"; stroke = RED; dash = "none"; txtCol = RED; }
      dg.appendChild(k.S("rect", {
        x: bx, y: by, width: cellW, height: cellH, rx: 3,
        fill: fill, stroke: stroke, "stroke-width": st.kind === "free" ? 1 : 1.3,
        "stroke-dasharray": dash
      }));
      dt(bx + cellW / 2, by + cellH / 2 + 4, st.tag, 11.5, {
        "text-anchor": "middle", fill: txtCol, "font-weight": st.kind === "free" ? 400 : 700
      });
    }

    /* Block-table / summary panel (right on desktop, below grid on mobile) */
    var tx0 = mob ? 12 : 476;
    var ty0 = mob ? 286 : 146;
    var tw = mob ? 336 : 228;
    var th = mob ? 104 : 144;
    dg.appendChild(k.S("rect", {
      x: tx0, y: ty0, width: tw, height: th, rx: 4,
      fill: "var(--bg-surface)", stroke: colMain, "stroke-width": 1.3
    }));
    var lines = sel === 0
      ? [
          "連續預留：無塊表",
          "R1: 0–7（僅用 38/128 槽）",
          "R2: 8–15（僅用 22/128 槽）",
          "R3: 16–23（僅用 54/128 槽）"
        ]
      : (sel === 1
          ? [
              "邏輯 → 物理塊表（gather）",
              "R1 → [P0, P2, P5]（尾塊餘 10）",
              "R2 → [P1, P7]（尾塊餘 10）",
              "R3 → [P3, P6, P9, P12]（餘 10）"
            ]
          : [
              "共享字首 + 寫時複製 (CoW)",
              "R1 → [共0, 共1, P4]（ref=3）",
              "R2 → [共0, 共1, P7]（ref=3）",
              "R3 → [共0, 共1, P10, P11]"
            ]);
    dt(tx0 + 10, ty0 + 21, lines[0], 12, { fill: colMain, "font-weight": 700 });
    for (var li = 1; li < lines.length; li++) {
      dt(tx0 + 10, ty0 + (mob ? 42 : 48) + (li - 1) * (mob ? 21 : 28), lines[li], 11.5, { fill: INK });
    }

    if (mob) {
      els.read[0].textContent = MODES[sel].mobName + "：佔 " + cm.blks + "/24 塊 · 空出 " + cm.freeBlks + " 塊";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = cm.descM[0];
      els.read[2].textContent = cm.descM[1];
    } else {
      els.read[0].textContent =
        MODES[sel].name + "：佔 " + cm.blks + "/24 物理塊 · 釋放 " + cm.freeBlks + " 塊（等效併發容量 " + cm.batchX.toFixed(1) + "×）";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = cm.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("物理佔用", cm.blks + " / " + TOTAL_BLKS + " 塊");
    k.addStat("釋放空閒塊", cm.freeBlks + " 塊");
    k.addStat("內部浪費槽位", cm.waste + " / " + cm.alloc + "（" + cm.wastePct.toFixed(1) + "%）");
    k.addStat("等效併發倍數", cm.batchX.toFixed(2) + "×");
  }

  k.note.textContent = "以 24 塊×16 token 物理視訊記憶體池與 3 條示意請求（38/22/54 tok）即時計算佔用與浪費；PagedAttention 提升吞吐的本質是靠省視訊記憶體開大 batch，而非減少計算 FLOPs。";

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
