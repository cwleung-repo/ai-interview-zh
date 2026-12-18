/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Goodhart over-optimization divergence R_proxy(d) vs R_true(d) over KL drift d = sqrt(D_KL)
 *   grounded strictly in knowledge/full/t4.json["t4q10"].
 * - Disclosed illustrative functional form: R_proxy(d) = d, R_true(d) = d - 0.25*d^2 (peaks at d*=2.0),
 *   gap Δ(d) = 0.25*d^2; clearly labelled as schematic mechanism, not empirical measurements.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q10"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var D_MAX = 4.0;
  var Y_MAX = 4.2;
  var C_QUAD = 0.25; // R_true(d) = d - 0.25*d^2 peaks at d* = 2.0 (value = 1.00)

  function evalAt(d) {
    var proxy = d;
    var truth = d - C_QUAD * d * d;
    var gap = proxy - truth; // 0.25 * d^2
    return { d: d, proxy: proxy, truth: truth, gap: gap };
  }

  var POINTS = [
    {
      d: 0.0, tag: "基座", mobTag: "d=0",
      phase: "基座起點",
      signals: "長度正常 · KL=0 · 熵高",
      descD: "尚未做 RL 最佳化：代理獎勵與留出人工真值均在基線 0；無長度膨脹，也無偏好增益。",
      descM: ["未開始最佳化：代理與真值同在 0，", "無偏好增益也無駭客裂口。"]
    },
    {
      d: 1.0, tag: "有效爬坡", mobTag: "d=1",
      phase: "同步提升",
      signals: "勝率上升 · 長度略增 · 熵穩",
      descD: "最佳化初期：代理分漲到 1.00，留出真值同步漲到 +0.75（裂口 0.25）；KL 懲罰起減速作用。",
      descM: ["代理與留出真值同步上升，", "裂口尚小（0.25），訓練健康。"]
    },
    {
      d: 2.0, tag: "早停拐點", mobTag: "d=2*",
      phase: "真值峰值（早停）",
      signals: "留出勝率達峰 · 應存 checkpoint",
      descD: "最佳早停點 d*=2.0：留出真值達峰值 +1.00；再多訓步數代理分仍漲，但人工勝率開始拐頭向下。",
      descM: ["早停拐點 d*=2.0：真值達峰 +1.00；", "留出勝率決定早停，非固定步數。"]
    },
    {
      d: 3.0, tag: "開始駭客", mobTag: "d=3",
      phase: "過最佳化分叉",
      signals: "獎漲勝率跌 · 長度單調膨脹",
      descD: "典型分叉：代理分衝到 3.00，真值回落至 +0.75（裂口 2.25）；常見表現為囉嗦、諂媚與套話。",
      descM: ["代理衝至 3.00 而真值回落至 0.75，", "長度單調膨脹與諂媚開始顯現。"]
    },
    {
      d: 4.0, tag: "嚴重駭客", mobTag: "d=4",
      phase: "代理飆升真值塌",
      signals: "獎最高 · 留出回落至基線 · 熵塌",
      descD: "代理分最高（4.00）但留出真值跌回 0.00（裂口 4.00）：只看 reward 曲線會誤以為訓練大成功。",
      descM: ["代理最高（4.00）而真值跌回 0，", "只看 reward 曲線會完全誤判。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 3; // default: d=3.0 (shows the classic divergence clearly; click d=2* for peak)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點不同 KL 偏離檢查點（或 Tab 後按方向鍵）：代理獎勵一路上升，留出人工真值在拐點 d*=2 後掉頭向下。";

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
    var H = mob ? 496 : 444;
    var x0 = mob ? 44 : 68;
    var x1 = mob ? 344 : 684;
    var y0 = mob ? 148 : 134;
    var y1 = mob ? 336 : 316;

    function X(d) { return x0 + (d / D_MAX) * (x1 - x0); }
    function Y(v) { return y1 - (v / Y_MAX) * (y1 - y0); }

    svg = k.svgBox("獎勵駭客過最佳化曲線：代理獎勵持續上升，留出人工真值先升後降");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "Goodhart 過最佳化曲線：隨 KL 偏離增大，代理獎勵 R_proxy=d 單調上升，留出真值 R_true=d−0.25d² 在 d=2 達峰後下降。");

    if (mob) {
      T(12, 24, "過最佳化曲線：代理漲、真值先升後降", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "d*=2 後每步最佳化都在放大裂口 Δ", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "機理函式：代理 d，真值 d−0.25d²（非實測）", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "過最佳化曲線：代理獎勵持續上升，留出真值在 d*=2 拐點後回落", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "機理示意函式（非實測）：代理 R_proxy(d)=d，留出真值 R_true(d)=d−0.25d²；點選檢查點看裂口 Δ", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [], X: X, Y: Y, x0: x0, x1: x1, y0: y0, y1: y1 };

    /* 5 selectable checkpoints */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 10;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 4) / 5;

    for (var i = 0; i < POINTS.length; i++) {
      var pt = POINTS[i];
      var ev = evalAt(pt.d);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? pt.mobTag : ("d=" + pt.d.toFixed(0) + " " + pt.tag), mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "Δ=" + ev.gap.toFixed(2), 11.5, {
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
      hit.setAttribute("data-pt", String(i));
      hit.setAttribute("aria-label",
        "檢查點 d=" + pt.d + "（" + pt.tag + "）：代理 " + ev.proxy.toFixed(2) + "，真值 " + ev.truth.toFixed(2) + "，裂口 " + ev.gap.toFixed(2));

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
            e.preventDefault(); select(Math.min(POINTS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(POINTS.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Over-optimization shaded zone past d*=2.0 */
    R(X(2.0), y0, X(D_MAX) - X(2.0), y1 - y0, { fill: RED, opacity: 0.045, "pointer-events": "none" });
    LN(X(2.0), y0, X(2.0), y1, { stroke: BROWN, "stroke-width": 1.2, "stroke-dasharray": "4 3" });
    T(X(2.0) + 5, y0 + 14, "過最佳化區 (d > 2)", 11.5, { fill: RED, opacity: 0.85 });

    /* Horizontal grid + y ticks */
    var yTicks = [0, 1, 2, 3, 4];
    for (var yi = 0; yi < yTicks.length; yi++) {
      var yv = yTicks[yi];
      var yy = Y(yv);
      LN(x0, yy, x1, yy, { stroke: yv === 0 ? INK : RULE, "stroke-width": yv === 0 ? 1.3 : 1 });
      T(x0 - 8, yy + 4, String(yv), 11.5, { "text-anchor": "end", fill: MUTE });
    }
    T(x0, y0 - 8, "相對分（示意）", 11.5, { fill: MUTE });

    /* Vertical axis + x ticks */
    LN(x0, y0, x0, y1, { stroke: INK, "stroke-width": 1.2 });
    var xTicks = [0, 1, 2, 3, 4];
    for (var xi = 0; xi < xTicks.length; xi++) {
      var xv = xTicks[xi];
      var xx = X(xv);
      LN(xx, y1, xx, y1 + 4, { stroke: INK, "stroke-width": 1 });
      T(xx, y1 + 17, xv === 2 ? "2*" : String(xv), 11.5, {
        "text-anchor": xi === xTicks.length - 1 ? "end" : (xi === 0 ? "start" : "middle"),
        fill: xv === 2 ? BROWN : MUTE, "font-weight": xv === 2 ? 700 : 400
      });
    }
    T(x1, y1 + 33, "√KL 偏離 d（最佳化強度，示意）", 11.5, { "text-anchor": "end", fill: MUTE });

    /* Proxy curve (blue dashed/solid) & True curve (brown solid) */
    var pPts = [], tPts = [];
    for (var s = 0; s <= 64; s++) {
      var dd = (s / 64) * D_MAX;
      var eS = evalAt(dd);
      pPts.push(X(dd).toFixed(1) + "," + Y(eS.proxy).toFixed(1));
      tPts.push(X(dd).toFixed(1) + "," + Y(eS.truth).toFixed(1));
    }
    svg.appendChild(k.S("polyline", {
      points: pPts.join(" "), fill: "none", stroke: BP, "stroke-width": 2.2
    }));
    svg.appendChild(k.S("polyline", {
      points: tPts.join(" "), fill: "none", stroke: BROWN, "stroke-width": 2.4
    }));

    /* Direct labels at curve ends (no separate legend box) */
    T(mob ? X(3.92) : X(3.85), mob ? Y(3.15) : (Y(3.85) - 6), "代理獎勵 R_proxy", 11.5, {
      "text-anchor": "end", fill: BP, "font-weight": 700
    });
    T(X(3.95), Y(0.25) - 8, "留出真值 R_true", 11.5, {
      "text-anchor": "end", fill: BROWN, "font-weight": 700
    });

    /* Dynamic active cursor + divergence bracket */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Bottom readout */
    var rY = y1 + (mob ? 56 : 54);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: INK, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "緩解：RM 整合保守分、長度歸一化、可驗證獎勵與獨立盲評。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "緩解組合：RM 整合取保守分 + 長度歸一化 + KL/熵正則 + 定期盲評複核（評估集與獎勵訊號由不同團隊維護）。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(POINTS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var pt = POINTS[sel];
    var ev = evalAt(pt.d);
    var isHack = pt.d > 2.0;
    var isPeak = pt.d === 2.0;
    var X = els.X, Y = els.Y;

    for (var i = 0; i < POINTS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var hackI = POINTS[i].d > 2.0;
      var col = on ? (hackI ? RED : (POINTS[i].d === 2.0 ? BROWN : BP)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on
        ? (hackI ? "rgba(176,52,77,.08)" : (POINTS[i].d === 2.0 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)"))
        : "none";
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

    var cx = X(ev.d), yp = Y(ev.proxy), yt = Y(ev.truth);
    var accent = isHack ? RED : (isPeak ? BROWN : BP);

    /* Vertical divergence bar between proxy and truth */
    if (ev.gap > 0.01) {
      dg.appendChild(k.S("line", {
        x1: cx, y1: yp, x2: cx, y2: yt,
        stroke: isHack ? RED : MUTE, "stroke-width": isHack ? 3.2 : 1.8,
        "stroke-dasharray": isHack ? "none" : "3 3"
      }));
    }
    dg.appendChild(k.S("circle", { cx: cx, cy: yp, r: 4.8, fill: BP }));
    dg.appendChild(k.S("circle", { cx: cx, cy: yt, r: 5.2, fill: isHack ? RED : BROWN }));

    /* One pointed annotation at the active divergence */
    var midY = yt + (yp - yt) * 0.42;
    var leftSide = ev.d >= 2.0;
    var lx = leftSide ? (cx - 10) : (cx + 10);
    var anchor = leftSide ? "end" : "start";
    var ly = ev.d === 0 ? (yt - 22) : (ev.d === 1 ? (yp - 14) : midY + 4);
    var annTxt = ev.d === 0
      ? "基線：Δ = 0.00"
      : (isPeak
          ? "峰值 R_true = +1.00 · 裂口 Δ = 1.00"
          : (isHack
              ? ("駭客裂口 Δ = " + ev.gap.toFixed(2) + "（真值跌至 " + ev.truth.toFixed(2) + "）")
              : ("同步爬坡 · 裂口 Δ = " + ev.gap.toFixed(2))));
    if (mob && isHack) {
      annTxt = "裂口 Δ=" + ev.gap.toFixed(2) + " · 真值 " + ev.truth.toFixed(2);
    } else if (mob && isPeak) {
      annTxt = "峰值 +1.00 · Δ=1.00";
    }
    dt(lx, ly, annTxt, mob ? 11.5 : 12.5, { "text-anchor": anchor, fill: accent, "font-weight": 700 });

    if (mob) {
      els.read[0].textContent = "d=" + pt.d.toFixed(0) + "（" + pt.phase + "）· 代理 " + ev.proxy.toFixed(2) + " / 真值 " + ev.truth.toFixed(2);
      els.read[0].style.fill = accent;
      els.read[1].textContent = pt.descM[0];
      els.read[2].textContent = pt.descM[1];
    } else {
      els.read[0].textContent =
        "檢查點 d=" + pt.d.toFixed(1) + "（" + pt.phase + "）：代理 " + ev.proxy.toFixed(2) +
        " vs 留出真值 " + ev.truth.toFixed(2) + "（裂口 Δ = " + ev.gap.toFixed(2) + "）";
      els.read[0].style.fill = accent;
      els.read[1].textContent = pt.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("KL 偏離 d", pt.d.toFixed(1) + "（" + pt.tag + "）");
    k.addStat("代理 / 留出真值", ev.proxy.toFixed(2) + " / " + ev.truth.toFixed(2));
    k.addStat("駭客裂口 Δ", ev.gap.toFixed(2));
    k.addStat("四訊號狀態", pt.signals);
  }

  k.note.textContent = "曲線採用公開機理函式 R_proxy(d)=d 與 R_true(d)=d−0.25d² 展示 Goodhart 過最佳化分叉（非特定模型實測值）；KL 懲罰是減速器而非剎車，早停點必須由獨立留出盲評集決定。";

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
