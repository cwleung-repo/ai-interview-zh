/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Exact 4x4 causal scaled dot-product attention matrix computed live from disclosed Q·K^T scores
 *   grounded in knowledge/full/t9.json["t9q0"].
 * - Compares 3 exact implementations: correct (÷√d + mask −∞), bug (mask 0 leaks future mass),
 *   and bug (omit ÷√d saturates softmax toward one-hot).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q0"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var TOKS = ["t0", "t1", "t2", "t3"];
  var D = 64, SQRT_D = Math.sqrt(D); // 8
  /* Disclosed 4x4 raw dot-product scores S_raw = Q @ K^T (with std ~ sqrt(64) = 8) */
  var RAW = [
    [ 6.4, -3.2,  4.8,  1.6],
    [ 4.0,  8.8,  6.4, -1.6],
    [-2.4,  5.6,  9.6,  4.8],
    [ 1.6, -0.8,  7.2, 10.4]
  ];
  var FOCUS_ROW = 1; // row t1: past = {t0, t1}, future = {t2, t3}

  var MODES = [
    {
      id: "ok", name: "1. 正確：÷√d + 填 −∞", mobName: "正確 (−∞)",
      scale: true, maskMode: "ninf",
      descD: "先除以 √64=8 再把未來格置 −∞：exp(−∞)=0，未來位置權重嚴格為 0.0%，分佈平滑梯度健康。",
      descM: ["÷√d 且未來置 −∞：未來權重嚴格 0%，", "分佈平滑、梯度不消失。"]
    },
    {
      id: "zero", name: "2. 誤區：未來填 0", mobName: "誤：填 0",
      scale: true, maskMode: "zero",
      descD: "把未來格填 0 而不是 −∞：softmax 裡 exp(0)=1 是合法權重，導致第 2 行把大量機率洩露給未來 token！",
      descM: ["未來填 0 使 exp(0)=1 參與加權，", "第 2 行把機率直接洩露給未來！"]
    },
    {
      id: "noscale", name: "3. 誤區：漏除 √d", mobName: "誤：漏縮放",
      scale: false, maskMode: "ninf",
      descD: "省掉 1/√64 後點積方差放大 8 倍，softmax 飽和成近 one-hot（行熵趨近 0），反向傳播梯度幾乎消失。",
      descM: ["不除 √64 使 logits 過大、softmax 飽和，", "行熵趨近 0，反向梯度幾乎消失。"]
    }
  ];

  function computeMatrix(mode) {
    var P = [], i, j;
    for (i = 0; i < 4; i++) {
      var logits = [];
      for (j = 0; j < 4; j++) {
        var isFut = j > i;
        var s = mode.scale ? (RAW[i][j] / SQRT_D) : RAW[i][j];
        if (isFut) {
          logits.push(mode.maskMode === "ninf" ? -Infinity : 0);
        } else {
          logits.push(s);
        }
      }
      var mx = -Infinity;
      for (j = 0; j < 4; j++) if (logits[j] > mx) mx = logits[j];
      var exps = [], sum = 0;
      for (j = 0; j < 4; j++) {
        var e = logits[j] === -Infinity ? 0 : Math.exp(logits[j] - mx);
        exps.push(e);
        sum += e;
      }
      P.push(exps.map(function (e) { return sum > 0 ? e / sum : 0; }));
    }
    var row = P[FOCUS_ROW];
    var futMass = row[2] + row[3];
    var maxP = Math.max.apply(null, row);
    var ent = 0;
    for (j = 0; j < 4; j++) if (row[j] > 1e-12) ent -= row[j] * Math.log(row[j]);
    return { P: P, futMass: futMass, maxP: maxP, ent: ent };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0;
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種實現（或 Tab 後按方向鍵）：對照 4×4 注意力權重矩陣與第 2 行 (t1) 的未來洩露和飽和度。";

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
    var H = mob ? 536 : 454;

    svg = k.svgBox("因果縮放點積注意力：mask 必須填 −∞ 且在 softmax 前除以 √d");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "4×4 因果注意力矩陣：對比正確實現（除以根號 d 且未來置負無窮）、未來填零誤區與漏除縮放誤區的即時權重。");

    if (mob) {
      T(12, 24, "因果注意力兩道生死線：", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "未來填 −∞ 防洩露，÷√d 防飽和", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "4×4 演示 Q·Kᵀ（d=64, √d=8）；切換實現重算", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "因果注意力兩道生死線：未來填 −∞ 防洩露，softmax 前 ÷√d 防飽和", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "由固定 4×4 原始點積分數（d=64, √d=8）即時計算 softmax；聚焦第 2 行 (t1) 觀察未來位 t2、t3", 12.5, { fill: MUTE });
    }

    els = { chips: [], cells: [], bars: [], barVals: [], annTxt: null, read: [] };

    /* 3 mode chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var res = computeMatrix(m);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var subL = i === 0 ? "洩露 0%" : (i === 1 ? ("洩露 " + (res.futMass * 100).toFixed(0) + "%") : ("熵 " + res.ent.toFixed(2)));
      var t2 = T(cx + chipW / 2, chipY + 34, subL, 11.5, { "text-anchor": "middle", fill: MUTE });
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
      hit.setAttribute("aria-label", m.name + "：第 2 行未來洩露 " + (res.futMass * 100).toFixed(1) + "%，行熵 " + res.ent.toFixed(2));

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

    /* 4x4 matrix on left (desktop) or top (mobile) */
    var mX0 = mob ? 56 : 58;
    var mY0 = mob ? 162 : 160;
    var cell = mob ? 38 : 44;
    var gap = 4;

    T(mX0 + (cell * 4 + gap * 3) / 2, mY0 - 24, "softmax 權重矩陣 P（行=Query, 列=Key）", 11.5, {
      "text-anchor": "middle", fill: MUTE, "font-weight": 600
    });
    for (var col = 0; col < 4; col++) {
      T(mX0 + col * (cell + gap) + cell / 2, mY0 - 4, "K:" + TOKS[col], 11.5, {
        "text-anchor": "middle", fill: col > FOCUS_ROW ? BROWN : MUTE
      });
    }
    for (var row = 0; row < 4; row++) {
      var ry = mY0 + row * (cell + gap);
      T(mX0 - 8, ry + cell / 2 + 4, "Q:" + TOKS[row], 11.5, {
        "text-anchor": "end", fill: row === FOCUS_ROW ? BP : MUTE, "font-weight": row === FOCUS_ROW ? 700 : 400
      });
      var rowCells = [];
      for (var c2 = 0; c2 < 4; c2++) {
        var rx = mX0 + c2 * (cell + gap);
        var isFut = c2 > row;
        var rect = R(rx, ry, cell, cell, {
          fill: "var(--bg-surface)", stroke: isFut ? RULE : MUTE,
          "stroke-width": row === FOCUS_ROW ? 1.5 : 1,
          "stroke-dasharray": isFut ? "3 2" : "none", rx: 3
        });
        var txt = T(rx + cell / 2, ry + cell / 2 + 4, "", 11.5, {
          "text-anchor": "middle", fill: INK, "font-weight": 600
        });
        rowCells.push({ rect: rect, txt: txt, isFut: isFut });
      }
      els.cells.push(rowCells);
    }

    /* Highlight frame around row t1 */
    R(mX0 - 3, mY0 + FOCUS_ROW * (cell + gap) - 3, cell * 4 + gap * 3 + 6, cell + 6, {
      fill: "none", stroke: BP, "stroke-width": 1.6, rx: 4, "pointer-events": "none"
    });

    /* Right panel (desktop) or below matrix (mobile): quantitative bar chart of row t1 weights (0..100%) */
    var bx0 = mob ? 56 : 332;
    var bx1 = mob ? 336 : 684;
    var by0 = mob ? 362 : 160;
    var bRowStep = mob ? 17 : 38;
    var barH = mob ? 11 : 20;
    var bAxY = by0 + 4 * bRowStep + 4;
    els.barGeo = { x0: bx0, x1: bx1, y0: by0, axY: bAxY };

    T(bx0, by0 - 10, "聚焦第 2 行 (Q:t1) 權重分佈（t2, t3 為未來）", mob ? 11.5 : 12.5, {
      fill: INK, "font-weight": 700
    });
    var ticks = [0, 0.25, 0.5, 0.75, 1.0];
    for (var ti = 0; ti < ticks.length; ti++) {
      var tx = bx0 + ticks[ti] * (bx1 - bx0);
      LN(tx, by0, tx, bAxY, { stroke: RULE, "stroke-width": 1 });
      LN(tx, bAxY, tx, bAxY + 4, { stroke: INK, "stroke-width": 1 });
      T(tx, bAxY + 16, Math.round(ticks[ti] * 100) + "%", 11.5, {
        "text-anchor": ti === ticks.length - 1 ? "end" : (ti === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    LN(bx0, bAxY, bx1, bAxY, { stroke: INK, "stroke-width": 1.2 });

    for (var bi = 0; bi < 4; bi++) {
      var by = by0 + bi * bRowStep + (mob ? 3 : 8);
      var fut = bi > FOCUS_ROW;
      T(bx0 - 8, by + barH / 2 + 4, TOKS[bi] + (fut ? "↑" : ""), 11.5, {
        "text-anchor": "end", fill: fut ? BROWN : INK, "font-weight": fut ? 600 : 500
      });
      var bRect = R(bx0, by, 2, barH, { fill: BP, opacity: 0.85, rx: 2 });
      var bVal = T(bx0 + 6, by + barH / 2 + 4, "", 11.5, { fill: INK, "font-weight": 700 });
      els.bars.push(bRect);
      els.barVals.push(bVal);
    }

    /* Pointed annotation + bottom readout */
    var rY = mob ? 474 : 374;
    els.annTxt = T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 });
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (!mob) {
      T(16, rY + 46, "生產落點：手寫版視訊記憶體 O(T²) 僅用於理解；生產用 F.scaled_dot_product_attention（FlashAttention 精確分塊）。", 11.5, { fill: MUTE });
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
    var res = computeMatrix(m);
    var isErr = sel !== 0;

    for (var i = 0; i < MODES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 0 ? BP : RED) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 0 ? "rgba(53,83,255,.08)" : "rgba(176,52,77,.08)") : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    for (var r = 0; r < 4; r++) {
      for (var c2 = 0; c2 < 4; c2++) {
        var cell = els.cells[r][c2];
        var v = res.P[r][c2];
        if (cell.isFut && m.maskMode === "ninf") {
          cell.rect.style.fill = "var(--bg-surface)";
          cell.rect.setAttribute("fill-opacity", "1");
          cell.txt.textContent = "−∞";
          cell.txt.style.fill = MUTE;
        } else if (cell.isFut && m.maskMode === "zero") {
          cell.rect.style.fill = RED;
          cell.rect.setAttribute("fill-opacity", (0.12 + v * 0.65).toFixed(2));
          cell.txt.textContent = (v * 100).toFixed(0) + "%";
          cell.txt.style.fill = v > 0.45 ? "#fff" : RED;
        } else {
          var tone = (sel === 2 && v > 0.9) ? RED : BP;
          cell.rect.style.fill = tone;
          cell.rect.setAttribute("fill-opacity", (0.06 + v * 0.72).toFixed(2));
          cell.txt.textContent = (v * 100).toFixed(0) + "%";
          cell.txt.style.fill = v > 0.55 ? "#fff" : INK;
        }
      }
    }

    var row1 = res.P[FOCUS_ROW];
    var bg = els.barGeo;
    for (var bi = 0; bi < 4; bi++) {
      var p = row1[bi];
      var fut = bi > FOCUS_ROW;
      var bw = p * (bg.x1 - bg.x0);
      var bCol = fut ? (p > 0.001 ? RED : MUTE) : (sel === 2 && p > 0.9 ? RED : BP);
      els.bars[bi].setAttribute("width", Math.max(2, bw).toFixed(1));
      els.bars[bi].style.fill = bCol;
      els.bars[bi].setAttribute("opacity", p > 0.001 ? "0.88" : "0.25");
      var lbl = (p * 100).toFixed(1) + "%";
      var inside = bw > (mob ? 48 : 64);
      els.barVals[bi].textContent = lbl;
      els.barVals[bi].setAttribute("x", inside ? (bg.x0 + bw - 6) : (bg.x0 + bw + 6));
      els.barVals[bi].setAttribute("text-anchor", inside ? "end" : "start");
      els.barVals[bi].style.fill = inside ? "#fff" : bCol;
    }

    if (sel === 0) {
      els.annTxt.textContent = "正確：t1 未來洩露 0.0% · 最大權重 " + (res.maxP * 100).toFixed(1) + "% · 行熵 " + res.ent.toFixed(2) + " nats";
      els.annTxt.style.fill = BP;
    } else if (sel === 1) {
      els.annTxt.textContent = "漏洞：未來填 0 導致 t1 洩露 " + (res.futMass * 100).toFixed(1) + "% 權重給未來 token！";
      els.annTxt.style.fill = RED;
    } else {
      els.annTxt.textContent = "漏洞：漏除 √64 使 t1 最大權重飆至 " + (res.maxP * 100).toFixed(1) + "%（熵 " + res.ent.toFixed(3) + "）";
      els.annTxt.style.fill = RED;
    }

    if (mob) {
      els.read[0].textContent = m.descM[0];
      els.read[1].textContent = m.descM[1];
    } else {
      els.read[0].textContent = m.descD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("當前實現", m.mobName);
    k.addStat("t1 未來洩露品質", (res.futMass * 100).toFixed(1) + "%");
    k.addStat("t1 最大權重 / 行熵", (res.maxP * 100).toFixed(1) + "% · " + res.ent.toFixed(2) + " nats");
    k.addStat("複雜度", "O(T²·d) 時間 / O(T²) 視訊記憶體");
  }

  k.note.textContent = "由 4×4 演示點積分數（d=64）即時計算 softmax；整行全 mask 時需返回 0 防 −∞−(−∞) 得 NaN，訓練與推理生產環境應改用 FlashAttention。";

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
