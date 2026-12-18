/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Step-by-step GPU scheduling timeline (Steps 1..10) showing how Chunked Prefill
 *   converts a 4-step decode ITL stall into steady 1-step ITL at the trade-off of longer prefill TTFT,
 *   grounded strictly in knowledge/full/t1.json["t1q13"].
 * - Exact counts computed from PREFILL_TOKS = 4096 and selectable per-step token budget (∞, 1024, 512).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q13"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MAX_STEP = 10;
  var PREFILL_TOKS = 4096; // schematic long prompt arriving at Step 2

  var MODES = [
    {
      id: "none", name: "1. 無分塊（獨佔 GPU）", mobName: "無分塊",
      chunkTok: 4096, pfSteps: [2, 3, 4, 5], decSteps: [1, 6, 7, 8, 9, 10],
      ttft: 4, maxItl: 5,
      descD: "長 Prefill 連續霸佔 GPU 4 步（步 2–5），正在進行的 Decode 被迫卡住：ITL 飆升至 5 步尖刺，p99 難看。",
      descM: ["長 Prefill 獨佔 4 步打斷 Decode，", "最大 ITL 飆至 5 步，p99 出現尖刺。"]
    },
    {
      id: "mid", name: "2. 均衡分塊（1024 tok/步）", mobName: "分塊 1024",
      chunkTok: 1024, pfSteps: [2, 3, 4, 5, 6], decSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      ttft: 5, maxItl: 1,
      descD: "每步按 token 預算先滿足 Decode，餘量推 1024 tok Prefill：ITL 壓回 1 步平穩節奏（−80% 尖刺），代價是 TTFT +1 步。",
      descM: ["先保 Decode 再推 1024 tok Prefill：", "ITL 壓回 1 步（−80%），TTFT 僅 +1 步。"]
    },
    {
      id: "small", name: "3. 預算過小（512 tok/步）", mobName: "過小 512",
      chunkTok: 512, pfSteps: [2, 3, 4, 5, 6, 7, 8, 9], decSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      ttft: 8, maxItl: 1,
      descD: "預算切太碎：Decode 雖平穩（ITL=1），但長 Prefill 拖成 8 步才出首字（TTFT 翻倍至 8 步），排程與 kernel 啟動開銷上升。",
      descM: ["Prefill 切太碎拖成 8 步（TTFT 翻倍），", "排程開銷大，極端時長請求排不上。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: balanced chunked prefill (1024 tok/step)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種每步 Token 預算（或 Tab 後按方向鍵）：分塊預填充用輕微 TTFT 增幅換掉 Decode 的 p99 ITL 尖刺。";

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
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 500 : 444;

    svg = k.svgBox("分塊預填充：以輕微 TTFT 代價消除混合流量下的 Decode ITL 尖刺");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "分塊預填充 10 步 GPU 排程時間線：對比無分塊（Decode 卡頓 4 步、最大 ITL=5 步）、均衡分塊（ITL=1 步、TTFT=5 步）與過小分塊（TTFT=8 步）。");

    if (mob) {
      T(12, 24, "分塊預填充：保 ITL，代價落 TTFT", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "按 Token 預算每步優先保 Decode", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "步 2 到達 4096 tok 長請求（示意）；選預算檔", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "分塊預填充不是免費午餐：抹平 Decode 的 ITL 尖刺，代價落在長請求 TTFT", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "橫軸＝GPU 排程步（示意）：步 2 到達 4096 tok 長 Prefill；每步預算單位必須是 token 而非請求數", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "ITL " + m.maxItl + " · TTFT " + m.ttft, 11.5, {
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
      hit.setAttribute("aria-label", m.name + "：最大 ITL " + m.maxItl + " 步，長請求 TTFT " + m.ttft + " 步");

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

    /* Static 10-step grid + 2 lanes (Decode lane + Prefill lane) */
    var x0 = mob ? 68 : 118;
    var x1 = mob ? 346 : 688;
    var topY = mob ? 168 : 154;
    var laneH = mob ? 56 : 56;
    var yAx = topY + 2 * laneH + 8;
    var stepW = (x1 - x0) / MAX_STEP;
    els.grid = { x0: x0, x1: x1, topY: topY, laneH: laneH, yAx: yAx, stepW: stepW };

    T(x0 - 8, topY + laneH / 2 + 4, mob ? "Decode" : "在途 Decode", 12, { "text-anchor": "end", fill: BP, "font-weight": 700 });
    T(x0 - 8, topY + laneH + laneH / 2 + 4, mob ? "Prefill" : "長 Prefill", 12, { "text-anchor": "end", fill: BROWN, "font-weight": 700 });

    for (var s = 0; s <= MAX_STEP; s++) {
      var sx = x0 + s * stepW;
      LN(sx, topY - 6, sx, yAx, { stroke: RULE, "stroke-width": 1 });
      if (s < MAX_STEP) {
        T(sx + stepW / 2, yAx + 17, String(s + 1), 11.5, { "text-anchor": "middle", fill: MUTE });
      }
    }
    LN(x0, yAx, x1, yAx, { stroke: INK, "stroke-width": 1.2 });
    T(x1, yAx + 33, "GPU 排程步（示意）", 11.5, { "text-anchor": "end", fill: MUTE });

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = yAx + (mob ? 62 : 56);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "單池折中：需對齊 tile 與快取塊；徹底解耦用 P/D 分離。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "與 P/D 分離關係：分塊預填充是單池內平滑折中（需對齊 attention tile 與快取雜湊塊）；徹底解耦擴容需 P/D 分離。", 11.5, { fill: MUTE });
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
    var m = MODES[sel];
    var colMain = sel === 0 ? RED : (sel === 2 ? BROWN : BP);
    var g = els.grid;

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

    var pad = mob ? 2 : 4;
    var blkH = 34;

    /* Draw Decode lane (row 0) */
    for (var s = 1; s <= MAX_STEP; s++) {
      var sx = g.x0 + (s - 1) * g.stepW + pad;
      var sw = g.stepW - pad * 2;
      var dy = g.topY + (g.laneH - blkH) / 2;
      var hasDec = m.decSteps.indexOf(s) !== -1;
      if (hasDec) {
        dg.appendChild(k.S("rect", {
          x: sx, y: dy, width: sw, height: blkH, rx: 3,
          fill: "rgba(53,83,255,.16)", stroke: BP, "stroke-width": 1.3
        }));
        dt(sx + sw / 2, dy + blkH / 2 + 4, mob ? "D" : "出字", 11.5, {
          "text-anchor": "middle", fill: BP, "font-weight": 700
        });
      } else {
        dg.appendChild(k.S("rect", {
          x: sx, y: dy, width: sw, height: blkH, rx: 3,
          fill: "rgba(176,52,77,.10)", stroke: RED, "stroke-width": 1.3, "stroke-dasharray": "3 2"
        }));
        dt(sx + sw / 2, dy + blkH / 2 + 4, mob ? "卡" : "卡頓", 11.5, {
          "text-anchor": "middle", fill: RED, "font-weight": 700
        });
      }
    }

    /* Draw Prefill lane (row 1) */
    for (var pIdx = 0; pIdx < m.pfSteps.length; pIdx++) {
      var ps = m.pfSteps[pIdx];
      var px = g.x0 + (ps - 1) * g.stepW + pad;
      var pw = g.stepW - pad * 2;
      var py = g.topY + g.laneH + (g.laneH - blkH) / 2;
      var isLast = pIdx === m.pfSteps.length - 1;
      dg.appendChild(k.S("rect", {
        x: px, y: py, width: pw, height: blkH, rx: 3,
        fill: sel === 0 ? "rgba(176,52,77,.16)" : "rgba(138,90,43,.16)",
        stroke: sel === 0 ? RED : BROWN, "stroke-width": isLast ? 1.8 : 1.2
      }));
      dt(px + pw / 2, py + blkH / 2 + 4, mob ? (isLast ? "首" : "P") : (isLast ? "首字" : "P" + (pIdx + 1)), 11.5, {
        "text-anchor": "middle", fill: sel === 0 ? RED : BROWN, "font-weight": 700
      });
    }

    /* One pointed annotation above the timeline */
    var annStr = sel === 0
      ? "Decode 卡住 4 步 → 最大 ITL = 5 步尖刺！"
      : (sel === 1
          ? "每步不斷流：ITL 降為 1 步（−80%），TTFT 5 步"
          : "分太碎：ITL=1 步，但長請求 TTFT 拖至 8 步");
    dt((g.x0 + g.x1) / 2, g.topY - 16, annStr, mob ? 11.5 : 12.5, {
      "text-anchor": "middle", fill: colMain, "font-weight": 700
    });

    var itlDelta = sel === 0 ? "基線尖刺（5 步）" : "−80%（壓回 1 步）";
    var ttftDelta = sel === 0 ? "基線（4 步）" : ("+" + (m.ttft - 4) + " 步（" + m.ttft + " 步）");

    if (mob) {
      els.read[0].textContent = m.mobName + "：ITL " + m.maxItl + " 步 · TTFT " + m.ttft + " 步";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descM[0];
      els.read[2].textContent = m.descM[1];
    } else {
      els.read[0].textContent =
        m.name + "：在途 Decode 最大 ITL = " + m.maxItl + " 步（" + itlDelta + "）· 長 Prefill TTFT = " + ttftDelta;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("分塊預算", sel === 0 ? "無分塊（獨佔）" : (m.chunkTok + " tok / 步"));
    k.addStat("在途最大 ITL", m.maxItl + " 步（" + itlDelta + "）");
    k.addStat("長請求 TTFT", m.ttft + " 步（" + ttftDelta + "）");
    k.addStat("Prefill 跨越步數", m.pfSteps.length + " 步");
  }

  k.note.textContent = "以 10 個示意 GPU 排程步演示分塊預填充的排程權衡：預算單位必須按 token 計；與投機解碼同開時需重算全域性 token 預算。";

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
