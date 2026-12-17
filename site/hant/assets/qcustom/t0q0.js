window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q0"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* ---- fixed 6-token example: real dot products, softmax, weighted V ---- */
  var TOK = ["貓", "坐", "在", "墊", "子", "上"];
  var N = 6, D = 4, ROOT = Math.sqrt(D); /* √d_k = 2 */
  var Q = [
    [-0.45, -0.12, 0.95, -0.19],
    [0.39, -0.72, 0.76, -0.66],
    [0.78, -0.23, 0.25, 0.81],
    [-0.45, -0.96, -0.86, 0.18],
    [-0.65, 0.69, 0.08, -0.58],
    [-0.35, -0.23, -0.81, -0.02]
  ];
  var K = [
    [0.15, 0.83, 0.99, -0.66],
    [0.08, -0.78, 0.59, -0.96],
    [-0.68, -0.96, -0.66, -0.99],
    [-0.4, 0.16, -0.04, 0.49],
    [-0.65, 0.32, 0.08, -0.52],
    [-0.4, 0.41, 0.73, -0.58]
  ];
  var V = [
    [0.76, -0.03, 0.39, 0.93],
    [-0.9, 0.66, -0.72, 0.58],
    [0.88, 0.43, -0.67, 0.57],
    [-0.41, -0.81, -0.77, -0.26],
    [-0.34, -0.03, 0.68, -0.69],
    [0.93, 0.17, -0.39, 1]
  ];

  var RAW = [], S = [], P = [], PCT = [], OUT = [], RSUM = [];
  var i, j, d;
  for (i = 0; i < N; i++) {
    RAW[i] = []; S[i] = []; P[i] = []; PCT[i] = []; OUT[i] = [];
    var max = -Infinity;
    for (j = 0; j < N; j++) {
      var z = 0;
      for (d = 0; d < D; d++) z += Q[i][d] * K[j][d];
      RAW[i][j] = z;
      if (j <= i) {
        S[i][j] = z / ROOT;
        if (S[i][j] > max) max = S[i][j];
      } else {
        S[i][j] = null;
      }
    }
    var ex = [], sumEx = 0;
    for (j = 0; j <= i; j++) {
      ex[j] = Math.exp(S[i][j] - max);
      sumEx += ex[j];
    }
    for (j = 0; j < N; j++) P[i][j] = j <= i ? ex[j] / sumEx : 0;
    RSUM[i] = P[i].reduce(function (a, b) { return a + b; }, 0);
    for (d = 0; d < D; d++) {
      var o = 0;
      for (j = 0; j <= i; j++) o += P[i][j] * V[j][d];
      OUT[i][d] = o;
    }
    /* displayed integer percentages are rounded with a largest-remainder
       method so each visible row still reads as exactly 100%. Opacity and
       stats always use the exact softmax value above. */
    var used = 0, fracs = [];
    for (j = 0; j <= i; j++) {
      var f = P[i][j] * 100, b = Math.floor(f);
      PCT[i][j] = b; used += b;
      fracs.push({ j: j, r: f - b });
    }
    var left = 100 - used;
    fracs.sort(function (a, b) { return b.r - a.r; });
    for (var t = 0; t < left && t < fracs.length; t++) PCT[i][fracs[t].j]++;
    for (j = i + 1; j < N; j++) PCT[i][j] = 0;
  }

  function num(x, dec) {
    if (Math.abs(x) < 0.0005) x = 0;
    return (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(dec);
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點或 Tab 到任一列／token 切換 query；點列中的格子也可以。格內上排 s、下排 p，顏色深淺就是 p。";
  k.note.textContent = "Q/K/V 是固定的 6×4 示意向量（d_k=d_v=4）；s=Q·K/√4、p=softmax(s+M)、o=Σp·V 全部由圖中向量即時計算。M=−∞ 在 softmax 前加，被遮格不進分母，所以每列權重和仍是 1。";

  var selected = 3, mob = window.innerWidth <= 640, lastMob = mob;

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    return t;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 610 : 510;
    var cell = 42;
    var x0 = mob ? 44 : 64;
    var sumX = x0 + cell * N + 10;
    var headY = mob ? 94 : 76;
    var matY = mob ? 102 : 84;
    var matY2 = matY + cell * N;
    var qkY = matY2 + 20;
    var vHead = qkY + 26;
    var vY = vHead + 8;
    var vRow = 24;
    var panelX = 400;
    var brown = "var(--lab-brown-1, #8a5a2b)";

    var svg = k.svgBox("6×6 因果注意力：真實 Q·K、softmax 與加權 V");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");

    var title1 = T(12, 26, "", mob ? 17 : 18, { fill: "var(--ink)", "font-weight": 700 });
    var title2 = T(12, mob ? 48 : 46, "", mob ? 12.5 : 12, { fill: mob ? "var(--ink)" : "var(--ink-mute)" });
    var title3 = mob ? T(12, 68, "列 = query、欄 = key；格內上 s、下 p，深淺 ∝ p。", 12, { fill: "var(--ink-mute)" }) : null;
    svg.appendChild(title1); svg.appendChild(title2);
    if (title3) svg.appendChild(title3);

    /* column (key) headers + click targets */
    var headTexts = [], headHits = [];
    for (j = 0; j < N; j++) {
      var hx = x0 + j * cell;
      var ht = T(hx + cell / 2, headY, TOK[j], 13.5, { "text-anchor": "middle", fill: "var(--ink)" });
      svg.appendChild(ht);
      var hit = k.S("rect", { x: hx, y: headY - 16, width: cell, height: 22, fill: "transparent", "pointer-events": "all", cursor: "pointer" });
      hit.setAttribute("data-row", j);
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("aria-label", "以第 " + (j + 1) + " 個 token「" + TOK[j] + "」作為 query 列");
      headTexts[j] = ht; headHits[j] = hit;
    }
    svg.appendChild(T(sumX + cell / 2, headY, "Σ", 13, { "text-anchor": "middle", fill: "var(--ink-mute)", "font-weight": 700 }));

    /* 6x6 causal matrix: per-row real softmax, opacity from p */
    var matrixCells = [];
    for (i = 0; i < N; i++) {
      matrixCells[i] = [];
      for (j = 0; j < N; j++) {
        var cx = x0 + j * cell, cy = matY + i * cell;
        var masked = j > i;
        var fill = k.S("rect", {
          x: cx + 1, y: cy + 1, width: cell - 2, height: cell - 2,
          fill: masked ? "var(--bg-surface)" : "var(--blueprint)",
          opacity: masked ? 1 : Math.min(0.58, 0.06 + 0.62 * P[i][j]),
          stroke: "var(--rule-soft)", "stroke-width": 1,
          "stroke-dasharray": masked ? "2 2" : "none"
        });
        fill.setAttribute("data-row", i);
        svg.appendChild(fill);
        if (masked) {
          svg.appendChild(T(cx + cell / 2, cy + cell / 2 + 5, "−∞", 13, {
            "text-anchor": "middle", fill: "var(--ink-mute)"
          }));
        } else {
          svg.appendChild(T(cx + cell / 2, cy + 16, num(S[i][j], 2), 12, {
            "text-anchor": "middle", fill: "var(--ink)"
          }));
          svg.appendChild(T(cx + cell / 2, cy + 34, PCT[i][j] + "%", 13.5, {
            "text-anchor": "middle", fill: "var(--ink)", "font-weight": 700
          }));
        }
        matrixCells[i][j] = fill;
      }
    }

    /* row sums, visible for all six rows */
    var sumVals = [];
    for (i = 0; i < N; i++) {
      var sv = T(sumX + cell / 2, matY + i * cell + cell / 2 + 4, "100%", 11.5, {
        "text-anchor": "middle", fill: "var(--ink-mute)"
      });
      svg.appendChild(sv);
      sumVals[i] = sv;
    }

    /* row labels (query tokens) */
    var rowLabels = [];
    for (i = 0; i < N; i++) {
      rowLabels[i] = T(x0 - 8, matY + i * cell + cell / 2 + 5, TOK[i], 14, {
        "text-anchor": "end", fill: "var(--ink)"
      });
      svg.appendChild(rowLabels[i]);
    }

    /* one full-row hit target per query row, above cells */
    var rowHits = [];
    for (i = 0; i < N; i++) {
      var rh = k.S("rect", {
        x: x0 - 40, y: matY + i * cell, width: 40 + cell * N, height: cell,
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      rh.setAttribute("data-row", i);
      rh.setAttribute("tabindex", "0");
      rh.setAttribute("role", "button");
      rh.setAttribute("aria-label", "第 " + (i + 1) + " 列，query「" + TOK[i] + "」：" + (i + 1) + " 個可見 key，softmax 和 1");
      rowHits[i] = rh;
      svg.appendChild(rh);
    }
    for (j = 0; j < N; j++) svg.appendChild(headHits[j]);

    /* selection + keyboard focus outlines */
    var rowOutline = k.S("rect", {
      x: x0 - 2, y: matY, width: cell * N + 4, height: cell, fill: "none",
      stroke: brown, "stroke-width": 2, "pointer-events": "none"
    });
    svg.appendChild(rowOutline);
    var focusRowRect = k.S("rect", {
      x: x0 - 4, y: matY, width: cell * N + 8, height: cell, fill: "none",
      stroke: "var(--ink)", "stroke-width": 1.4, "stroke-dasharray": "5 3",
      "pointer-events": "none", display: "none"
    });
    svg.appendChild(focusRowRect);
    var focusHeadRect = k.S("rect", {
      x: x0, y: headY - 16, width: cell, height: 22, fill: "none",
      stroke: "var(--ink)", "stroke-width": 1.4, "stroke-dasharray": "5 3",
      "pointer-events": "none", display: "none"
    });
    svg.appendChild(focusHeadRect);

    /* selected row raw Q·K, aligned under the key columns */
    svg.appendChild(T(x0 - 8, qkY, "q·k", 11.5, {
      "text-anchor": "end", fill: "var(--ink)", "font-weight": 700
    }));
    var qkTexts = [];
    for (j = 0; j < N; j++) {
      qkTexts[j] = T(x0 + j * cell + cell / 2, qkY, "", 12, {
        "text-anchor": "middle", fill: "var(--ink-mute)"
      });
      svg.appendChild(qkTexts[j]);
    }

    /* V: four dims per key, aligned under the same columns */
    svg.appendChild(T(x0 - 8, vHead, "V", 12, {
      "text-anchor": "end", fill: "var(--ink)", "font-weight": 700
    }));
    var vCells = [], vTexts = [];
    for (j = 0; j < N; j++) {
      vCells[j] = []; vTexts[j] = [];
      for (d = 0; d < D; d++) {
        var vy = vY + d * vRow;
        var vf = k.S("rect", {
          x: x0 + j * cell + 1, y: vy + 1, width: cell - 2, height: vRow - 2,
          fill: brown, opacity: 0.06 + 0.42 * Math.abs(V[j][d]),
          stroke: "var(--rule-soft)", "stroke-width": 1
        });
        svg.appendChild(vf);
        var vt = T(x0 + j * cell + cell / 2, vy + 16, num(V[j][d], 2), 12, {
          "text-anchor": "middle", fill: "var(--ink)"
        });
        svg.appendChild(vt);
        vCells[j][d] = vf; vTexts[j][d] = vt;
      }
    }
    for (d = 0; d < D; d++) {
      svg.appendChild(T(x0 - 8, vY + d * vRow + vRow / 2 + 4, String(d + 1), 11, {
        "text-anchor": "end", fill: "var(--ink-mute)"
      }));
    }
    svg.appendChild(k.S("line", {
      x1: sumX - 5, y1: vY - 2, x2: sumX - 5, y2: vY + D * vRow + 2,
      stroke: "var(--rule-soft)", "stroke-width": 1
    }));

    /* weighted-V output column, one cell per value dimension */
    svg.appendChild(T(sumX + cell / 2, vHead, "o", 12.5, {
      "text-anchor": "middle", fill: brown, "font-weight": 700
    }));
    var oVals = [], oCells = [];
    for (d = 0; d < D; d++) {
      var oy = vY + d * vRow;
      var oc = k.S("rect", {
        x: sumX, y: oy + 1, width: cell - 2, height: vRow - 2,
        fill: brown, opacity: 0.1, stroke: brown, "stroke-width": 1
      });
      svg.appendChild(oc);
      oVals[d] = T(sumX + cell / 2, oy + 16, "", 12.5, {
        "text-anchor": "middle", fill: brown, "font-weight": 700
      });
      svg.appendChild(oVals[d]);
      oCells[d] = oc;
    }

    /* formula + one pointed annotation */
    if (mob) {
      svg.appendChild(T(12, 532, "Attention(Q, K, V)", 14, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(12, 552, "= softmax(QKᵀ/√d_k + M) · V", 14, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(12, 571, "q·k → ÷√d_k → softmax(+M) → ×V；o 為 4 維。", 12, { fill: "var(--ink-mute)" }));
      var annM = T(12, 590, "", 12, { fill: brown, "font-weight": 700 });
      svg.appendChild(annM);
    } else {
      svg.appendChild(T(panelX, 92, "讀法：q·k → s → p → o", 13, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(panelX, 118, "Attention(Q, K, V)", 15, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(panelX, 140, "= softmax(QKᵀ/√d_k + M) · V", 15, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(panelX, 166, "d_k = 4 → √d_k = 2；M 在 softmax 前加。", 11.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(panelX, 192, "格內：上排 s = q·k/√4；下排 p（%，每列和 100）。", 11.5, { fill: "var(--ink-soft)" }));
      svg.appendChild(T(panelX, 214, "V 欄 = 該 key 的 4 維 value；o 欄 = Σ p·V。", 11.5, { fill: "var(--ink-soft)" }));
      svg.appendChild(T(panelX, 244, "左側：6×6 矩陣（列 = query、欄 = key）。", 11.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(panelX, 266, "下排：q·k 原始點積；V 每欄 4 維；o 欄為加權和。", 11.5, { fill: "var(--ink-mute)" }));
    }
    var annOut = mob ? null : T(panelX, 456, "", 12, { fill: brown, "font-weight": 700 });
    if (annOut) svg.appendChild(annOut);
    var oSummary = mob ? null : T(panelX, 304, "", 11.5, { fill: brown, "font-weight": 700 });
    if (oSummary) svg.appendChild(oSummary);
    var arrowLine = mob ? null : k.S("polyline", {
      points: "", fill: "none", stroke: brown, "stroke-width": 1.2, "pointer-events": "none"
    });
    var arrowHead = mob ? null : k.S("polygon", {
      points: "", fill: brown, "pointer-events": "none"
    });
    if (!mob) { svg.appendChild(arrowLine); svg.appendChild(arrowHead); }

    var focusRow = -1;
    function paintFocus() {
      focusRowRect.setAttribute("display", focusRow >= 0 ? "" : "none");
      if (focusRow >= 0) focusRowRect.setAttribute("y", matY + focusRow * cell);
    }
    function paintHeadFocus(col) {
      focusHeadRect.setAttribute("display", col >= 0 ? "" : "none");
      if (col >= 0) focusHeadRect.setAttribute("x", x0 + col * cell);
    }

    function render() {
      var n = selected + 1, masked = N - n;
      var maxP = 0;
      for (j = 0; j <= selected; j++) if (P[selected][j] > maxP) maxP = P[selected][j];

      if (mob) {
        title1.textContent = "第 " + n + " 列「" + TOK[selected] + "」：" + n + " 個可見 key";
        title2.textContent = "Σp = 1.000；" + masked + " 個位置 M = −∞";
        annM.textContent = "選中列：只有 " + n + " 個分母項，" + masked + " 格 −∞ 不計。";
      } else {
        title1.textContent = "第 " + n + " 列「" + TOK[selected] + "」：" + n + " 個可見 key，Σp = 1.000，" + masked + " 格 −∞";
        title2.textContent = "格內上排 s = Q·K/√4，下排 p = softmax(s+M)；深淺 ∝ p。";
        oSummary.textContent = "o = Σ p·V = [" + OUT[selected].map(function (x) { return num(x, 2); }).join(", ") + "]";
      }

      for (i = 0; i < N; i++) {
        rowLabels[i].style.setProperty("fill", i === selected ? brown : "var(--ink)");
        rowLabels[i].setAttribute("font-weight", i === selected ? 700 : 400);
        sumVals[i].style.setProperty("fill", i === selected ? brown : "var(--ink-mute)");
        sumVals[i].setAttribute("font-weight", i === selected ? 700 : 400);
        rowHits[i].setAttribute("aria-pressed", i === selected ? "true" : "false");
        headHits[i].setAttribute("aria-pressed", i === selected ? "true" : "false");
        headTexts[i].style.setProperty("fill", i === selected ? brown : (i <= selected ? "var(--ink)" : "var(--ink-mute)"));
        headTexts[i].setAttribute("font-weight", i === selected ? 700 : 400);
        qkTexts[i].textContent = i <= selected ? num(RAW[selected][i], 2) : "—";
        qkTexts[i].style.setProperty("fill", i <= selected ? "var(--ink)" : "var(--ink-mute)");
        for (d = 0; d < D; d++) {
          vCells[i][d].setAttribute("opacity", i <= selected ? Math.min(0.48, 0.06 + 0.42 * Math.abs(V[i][d])) : 0.03);
          vTexts[i][d].style.setProperty("fill", i <= selected ? "var(--ink)" : "var(--ink-mute)");
          vTexts[i][d].style.setProperty("opacity", i <= selected ? "1" : "0.5");
        }
      }
      for (d = 0; d < D; d++) oVals[d].textContent = num(OUT[selected][d], 2);

      rowOutline.setAttribute("y", matY + selected * cell);
      svg.setAttribute("aria-label", "6×6 因果注意力矩陣：第 " + n + " 列 query「" + TOK[selected] + "」，" + n + " 個可見 key；方向鍵或 Enter 切換列。");

      if (!mob) {
        var rowCenter = matY + selected * cell + cell / 2;
        var tipX = sumX + cell + 8;               /* just right of Σ column */
        arrowLine.setAttribute("points", (panelX - 4) + ",448 " + (panelX - 16) + ",448 " + (panelX - 16) + "," + rowCenter + " " + (tipX + 8) + "," + rowCenter);
        arrowHead.setAttribute("points", tipX + "," + rowCenter + " " + (tipX + 8) + "," + (rowCenter - 3.5) + " " + (tipX + 8) + "," + (rowCenter + 3.5));
        annOut.textContent = "選中列：" + n + " 個分母項，" + masked + " 格 −∞ 不計。";
      }

      k.clearStats();
      k.addStat("query", "第 " + n + " / 6 列「" + TOK[selected] + "」");
      k.addStat("可見 key", n + " / 6");
      k.addStat("Σ softmax", RSUM[selected].toFixed(3));
      k.addStat("最大 p", (maxP * 100).toFixed(1) + "%");
      k.addStat("o（4 維）", "[" + OUT[selected].map(function (x) { return num(x, 2); }).join(", ") + "]");
    }

    /* ---- interaction: every matrix row and every key token is a button ---- */
    function selectRow(n, moveFocus) {
      if (n < 0 || n >= N) return;
      selected = n;
      render();
      if (moveFocus) {
        rowHits[n].focus();
        focusRow = n;
        paintFocus();
        paintHeadFocus(-1);
      }
    }
    function keyAct(e, n) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault(); selectRow(n, false);
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault(); selectRow(Math.min(N - 1, n + 1), true);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault(); selectRow(Math.max(0, n - 1), true);
      } else if (e.key === "Home") {
        e.preventDefault(); selectRow(0, true);
      } else if (e.key === "End") {
        e.preventDefault(); selectRow(N - 1, true);
      }
    }
    for (i = 0; i < N; i++) {
      rowHits[i].addEventListener("keydown", (function (n) {
        return function (e) { keyAct(e, n); };
      })(i));
      rowHits[i].addEventListener("focus", (function (n) {
        return function () { focusRow = n; paintFocus(); paintHeadFocus(-1); };
      })(i));
      rowHits[i].addEventListener("blur", function () { focusRow = -1; paintFocus(); });
      headHits[i].addEventListener("keydown", (function (n) {
        return function (e) { keyAct(e, n); };
      })(i));
      headHits[i].addEventListener("focus", (function (n) {
        return function () { paintHeadFocus(n); focusRow = -1; paintFocus(); };
      })(i));
      headHits[i].addEventListener("blur", function () { paintHeadFocus(-1); });
    }

    svg.addEventListener("click", function (e) {
      var el = e.target;
      while (el && el !== svg) {
        var r = el.getAttribute && el.getAttribute("data-row");
        if (r != null) { selectRow(Number(r), false); return; }
        el = el.parentNode;
      }
    });

    k.show(svg);
    render();
  }

  draw();

  function relayout() {
    var now = window.innerWidth <= 640;
    if (now !== lastMob) {
      lastMob = now;
      draw();
    }
  }
  window.addEventListener("resize", relayout);
  if (window.ResizeObserver) {
    new window.ResizeObserver(relayout).observe(k.stage);
  }
};
