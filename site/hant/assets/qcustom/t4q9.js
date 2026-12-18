/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RLVR group-relative signal σ(p) = sqrt(p(1-p)) + G=8 verifiable rollout strip
 *   grounded strictly in knowledge/full/t4.json["t4q9"].
 * - Exact binomial-group math: when k=0 (all wrong) or k=G (all right), σ=0 so every advantage Â=0 (wasted compute).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var G = 8;
  var BUCKETS = [
    {
      k: 0, label: "0/8 全錯", mobLabel: "0/8",
      zone: "零梯度（過難）",
      actD: "整組全錯 → σ = 0、優勢全為 0，算力白燒；應按透過率篩掉或先做拒絕取樣 + SFT 冷啟動。",
      actM: ["σ = 0 優勢全為 0，整組白算；", "需篩題或拒絕取樣 SFT 冷啟動。"]
    },
    {
      k: 2, label: "2/8 偏難", mobLabel: "2/8",
      zone: "有效課程區",
      actD: "少數解對（Â+ = +1.732）被強力拉昇，6 條錯答小幅壓低；正是 RLVR 提上限的黃金區間。",
      actM: ["少數正確軌跡獲強正優勢（+1.73），", "屬於“有對有錯”有效學習區間。"]
    },
    {
      k: 4, label: "4/8 中間", mobLabel: "4/8",
      zone: "方差峰值區",
      actD: "組內方差達理論峰值 σ = 0.500：正負優勢對稱（±1.000），每條取樣都貢獻有效梯度。",
      actM: ["σ = 0.500 達峰值，正負優勢 ±1.00，", "整組取樣梯度利用率最高。"]
    },
    {
      k: 6, label: "6/8 偏易", mobLabel: "6/8",
      zone: "有效課程區",
      actD: "多數已答對，但 2 條錯答承擔強負優勢（−1.732）；保留少量簡單題可穩格式、防後期熵塌。",
      actM: ["2 條錯答獲強負優勢（−1.73）；", "留少量簡單題可穩格式防熵塌。"]
    },
    {
      k: 8, label: "8/8 全對", mobLabel: "8/8",
      zone: "零梯度（過易）",
      actD: "整組全對 → σ = 0、優勢全為 0；同一題庫訓到後期會整體變簡單，需動態換更難題目。",
      actM: ["σ = 0 優勢全為 0，題已學會；", "須動態換題，僅留少量穩格式。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // start on 0/8 or 2/8? Start on 2/8? Wait: 0/8 shows the signature RLVR problem immediately, or 4/8 shows peak! Let's start on 0/8? Better: start on 2/8 or 0/8 — let's default to 2 (4/8 peak) so reader sees the healthy blue curve, and click 0/8 or 8/8 to watch σ collapse to 0!
  sel = 2;
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點不同透過率檔位（或 Tab 後按方向鍵）：看二元判定獎勵下 σ = √(p(1−p)) 為何在全錯與全對時歸零。";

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

  function calc(kv) {
    var p = kv / G;
    var sd = Math.sqrt(p * (1 - p));
    var pos = sd > 0 ? (1 - p) / sd : 0;
    var neg = sd > 0 ? -p / sd : 0;
    return { k: kv, p: p, sd: sd, pos: pos, neg: neg, zero: sd === 0 };
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 504 : 454;
    var x0 = mob ? 48 : 70;
    var x1 = mob ? 344 : 684;
    var y0 = mob ? 146 : 132;
    var y1 = mob ? 286 : 268;

    function X(p) { return x0 + p * (x1 - x0); }
    function Y(s) { return y1 - (s / 0.62) * (y1 - y0); }

    svg = k.svgBox("RLVR 二元判定獎勵的組標準差 σ(p) 與有效課程區間");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "RLVR 組內標準差曲線：G=8 條二元判定取樣在透過率 p=0 或 p=1 時 σ=0 導致優勢歸零，在中間難度 p=0.5 時 σ 達峰值 0.500。");

    if (mob) {
      T(12, 24, "RLVR 依賴“有對有錯”的組：", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "全錯與全對時 σ = 0，無梯度", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "每題採 G=8 條做程式判定（r∈{0,1}）；選透過率", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "RLVR 依賴“有對有錯”的組：全錯或全對時 σ = 0，整組無梯度", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "二元程式判定（單測/答案比對/SQL，G = 8）下組標準差 σ = √(p(1−p))；點選透過率檔位重算", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [], X: X, Y: Y, x0: x0, x1: x1, y0: y0, y1: y1 };

    /* 5 selectable pass-rate chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 10;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 4) / 5;

    for (var i = 0; i < BUCKETS.length; i++) {
      var bk = BUCKETS[i];
      var st = calc(bk.k);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? bk.mobLabel : bk.label, mob ? 12 : 13, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "σ=" + st.sd.toFixed(2), 11.5, {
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
      hit.setAttribute("data-bucket", String(i));
      hit.setAttribute("aria-label",
        bk.label + "：透過率 " + (st.p * 100).toFixed(0) + "%，標準差 σ=" + st.sd.toFixed(3) + "，" + bk.zone);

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
            e.preventDefault(); select(Math.min(BUCKETS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(BUCKETS.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Effective curriculum shaded band [0.15, 0.85] */
    R(X(0.15), y0, X(0.85) - X(0.15), y1 - y0, { fill: BP, opacity: 0.055, "pointer-events": "none" });
    T(X(0.5), y0 + 14, "課程篩選區（有對有錯）", 11.5, { "text-anchor": "middle", fill: BP, opacity: 0.85 });

    /* Y grid & ticks */
    var yTicks = [0, 0.25, 0.5];
    for (var yi = 0; yi < yTicks.length; yi++) {
      var yv = yTicks[yi];
      var yy = Y(yv);
      LN(x0, yy, x1, yy, { stroke: yv === 0 ? INK : RULE, "stroke-width": yv === 0 ? 1.3 : 1 });
      T(x0 - 8, yy + 4, yv.toFixed(2), 11.5, { "text-anchor": "end", fill: MUTE });
    }
    T(x0, y0 - 8, "組標準差 σ", 11.5, { fill: MUTE });

    /* X axis & ticks */
    LN(x0, y0, x0, y1, { stroke: INK, "stroke-width": 1.2 });
    var xTicks = [0, 0.25, 0.5, 0.75, 1.0];
    for (var xi = 0; xi < xTicks.length; xi++) {
      var xv = xTicks[xi];
      var xx = X(xv);
      LN(xx, y1, xx, y1 + 4, { stroke: INK, "stroke-width": 1 });
      T(xx, y1 + 17, Math.round(xv * 100) + "%", 11.5, {
        "text-anchor": xi === xTicks.length - 1 ? "end" : (xi === 0 ? "start" : "middle"),
        fill: MUTE
      });
    }
    T(x1, y1 + 33, "組內透過率 p = k / 8", 11.5, { "text-anchor": "end", fill: MUTE });

    /* Smooth theoretical σ(p) = sqrt(p*(1-p)) polyline */
    var pts = [];
    for (var s = 0; s <= 64; s++) {
      var pp = s / 64;
      pts.push(X(pp).toFixed(1) + "," + Y(Math.sqrt(pp * (1 - pp))).toFixed(1));
    }
    svg.appendChild(k.S("polyline", {
      points: pts.join(" "), fill: "none", stroke: BP, "stroke-width": 2.2, "stroke-linejoin": "round"
    }));

    /* Dynamic layer: active point, pointed annotation, and G=8 rollout strip */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Bottom readout */
    var rY = y1 + (mob ? 118 : 104);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: INK, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 64, "邊界：規則判定防不住正則/單測漏洞，開放寫作仍需偏好評判。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 44, "邊界提醒：規則判定仍會被攻擊正則與單測漏洞（須做對抗測試）；開放寫作/主觀體驗無規則訊號，仍需偏好評判。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(BUCKETS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var bk = BUCKETS[sel];
    var st = calc(bk.k);
    var X = els.X, Y = els.Y, x0 = els.x0, x1 = els.x1, y1 = els.y1;

    for (var i = 0; i < BUCKETS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var sI = calc(BUCKETS[i].k);
      var col = on ? (sI.zero ? RED : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (sI.zero ? "rgba(176,52,77,.08)" : "rgba(53,83,255,.08)") : "none";
      c.t1.style.fill = on ? (sI.zero ? RED : BP) : INK;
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

    /* Active dot + drop line + one pointed annotation */
    var px = X(st.p), py = Y(st.sd);
    var colA = st.zero ? RED : BP;
    dg.appendChild(k.S("line", {
      x1: px, y1: py, x2: px, y2: y1,
      stroke: colA, "stroke-width": 1.3, "stroke-dasharray": "3 3"
    }));
    dg.appendChild(k.S("circle", { cx: px, cy: py, r: 5.5, fill: colA }));

    var annX = st.p < 0.2 ? (px + 12) : (st.p > 0.8 ? (px - 12) : (mob && st.p >= 0.7 ? (x1 - 4) : px));
    var annAnchor = st.p < 0.2 ? "start" : ((st.p > 0.8 || (mob && st.p >= 0.7)) ? "end" : "middle");
    var annY = st.zero ? (y1 - 44) : Math.max(els.y0 + 38, py + 28);
    dg.appendChild(k.S("line", {
      x1: px, y1: st.zero ? (py - 6) : (py + 6), x2: px, y2: st.zero ? (annY + 6) : (annY - 12),
      stroke: colA, "stroke-width": 1.3
    }));
    var annStr = st.zero
      ? ("σ = 0 → 優勢全為 0（無梯度）")
      : ("σ = " + st.sd.toFixed(3) + " · Â+ = +" + st.pos.toFixed(2) + " / Â− = " + st.neg.toFixed(2));
    dt(annX, annY, annStr, mob ? 11.5 : 12.5, {
      "text-anchor": annAnchor, fill: colA, "font-weight": 700
    });

    /* G=8 rollout strip right below the x-axis */
    var stripY = y1 + (mob ? 52 : 44);
    var stripX0 = mob ? 12 : 70;
    var stripW = (mob ? 336 : 614);
    var gap = mob ? 4 : 8;
    var cw = (stripW - gap * (G - 1)) / G;
    var ch = 38;

    if (!mob) {
      dt(60, stripY + 23, "G=8 取樣", 11.5, { "text-anchor": "end", fill: MUTE });
    }
    for (var j = 0; j < G; j++) {
      var pass = j < bk.k;
      var rx = stripX0 + j * (cw + gap);
      var fillC = st.zero ? "var(--bg-surface)" : (pass ? "rgba(53,83,255,.12)" : "rgba(138,90,43,.10)");
      var strokeC = st.zero ? RED : (pass ? BP : BROWN);
      dg.appendChild(k.S("rect", {
        x: rx, y: stripY, width: cw, height: ch, rx: 3,
        fill: fillC, stroke: strokeC, "stroke-width": 1.2
      }));
      dt(rx + cw / 2, stripY + 15, pass ? "r=1" : "r=0", 11.5, {
        "text-anchor": "middle", fill: st.zero ? RED : (pass ? BP : BROWN), "font-weight": 700
      });
      var advLabel = st.zero ? "0" : (pass ? ("+" + st.pos.toFixed(1)) : st.neg.toFixed(1));
      dt(rx + cw / 2, stripY + 32, advLabel, 11.5, {
        "text-anchor": "middle", fill: st.zero ? MUTE : INK
      });
    }

    if (mob) {
      els.read[0].textContent = bk.label + "（" + bk.zone + "）· σ = " + st.sd.toFixed(3);
      els.read[0].style.fill = colA;
      els.read[1].textContent = bk.actM[0];
      els.read[2].textContent = bk.actM[1];
    } else {
      els.read[0].textContent =
        "選中 " + bk.label + "（" + bk.zone + "）：p = " + (st.p * 100).toFixed(0) + "%，σ = " +
        st.sd.toFixed(3) + (st.zero ? " → 整組優勢全為 0" : ("，正優勢 +" + st.pos.toFixed(3) + " / 負優勢 " + st.neg.toFixed(3)));
      els.read[0].style.fill = colA;
      els.read[1].textContent = bk.actD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("組透過率 p", bk.k + " / " + G + "（" + (st.p * 100).toFixed(0) + "%）");
    k.addStat("組標準差 σ", st.sd.toFixed(3));
    k.addStat("組內優勢 Â+ / Â−", st.zero ? "0 / 0（無梯度）" : ("+" + st.pos.toFixed(2) + " / " + st.neg.toFixed(2)));
    k.addStat("課程狀態", bk.zone);
  }

  k.note.textContent = "公式精確按二元程式判定（r∈{0,1}、G=8）計算：σ = √(p(1−p))，Â = (r−p)/σ；全錯或全對時 σ=0 導致無梯度，故 RLVR 需動態按透過率篩題並留少量簡單題防熵塌。";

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
