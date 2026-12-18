/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Deterministic Streaming TTS Jitter-Buffer Simulation (50–350 ms pre-buffer)
 *   grounded strictly in knowledge/full/t7.json["t7q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  /* Deterministic streaming TTS jitter-buffer simulation.
     Disclosed schematic schedule: 6 semantic sentence/clause chunks (each 180 ms of audio),
     arriving at [0, 180, 440, 760, 940, 1120] ms (gaps: 180, 260, 320, 180, 180 ms -> two jitter spikes).
     Selectable pre-buffer targets span the answer's 100–300 ms range plus below/above extremes.
     Every curve point, underrun interval, silence total, and peak queue is computed live. */
  var CHUNK_DUR = 180;
  var ARRIVE = [0, 180, 440, 760, 940, 1120];
  var PRESETS = [
    { ms: 50,  tag: "偏小",   mobTag: "50 ms",  inBand: false },
    { ms: 150, tag: "100–300 下側", mobTag: "150 ms", inBand: true },
    { ms: 250, tag: "100–300 上側", mobTag: "250 ms", inBand: true },
    { ms: 350, tag: "偏大",   mobTag: "350 ms", inBand: false }
  ];
  var T_MAX = 1320;
  var B_MAX = 500;

  function simulate(targetMs) {
    /* Track exact piecewise-linear buffer depth B(t) from t=0 to end of last chunk playback.
       Before t = targetMs, playback has not started (pre-buffering); chunks arriving accumulate.
       After t = targetMs, playback drains B(t) at 1 ms/ms down to 0 (underrun stalls until next chunk). */
    var events = [];
    var i;
    for (i = 0; i < ARRIVE.length; i++) events.push({ t: ARRIVE[i], kind: "chunk", idx: i });
    events.push({ t: targetMs, kind: "play" });
    events.sort(function (a, b) {
      if (a.t !== b.t) return a.t - b.t;
      return a.kind === "chunk" ? -1 : 1;
    });

    var pts = [];
    var underruns = [];
    var t = 0, b = 0, playing = false;
    var peak = 0, minPost = Infinity, totalGap = 0;

    for (i = 0; i < events.length; i++) {
      var ev = events[i];
      var dt = ev.t - t;
      if (dt > 0) {
        if (!playing) {
          pts.push([ev.t, b]);
        } else if (b >= dt) {
          b -= dt;
          if (b < minPost) minPost = b;
          pts.push([ev.t, b]);
        } else {
          var tZero = t + b;
          if (b > 0) pts.push([tZero, 0]);
          underruns.push([tZero, ev.t]);
          totalGap += (ev.t - tZero);
          b = 0;
          minPost = 0;
          pts.push([ev.t, 0]);
        }
        t = ev.t;
      }
      if (ev.kind === "chunk") {
        if (pts.length === 0) pts.push([t, b]);
        b += CHUNK_DUR;
        if (b > peak) peak = b;
        pts.push([t, b]);
      } else if (ev.kind === "play") {
        playing = true;
        if (b < minPost) minPost = b;
      }
    }

    /* drain tail after last chunk up to T_MAX */
    var tEnd = Math.min(T_MAX, t + b);
    var bEnd = Math.max(0, b - (tEnd - t));
    pts.push([tEnd, bEnd]);

    return {
      target: targetMs,
      pts: pts,
      underruns: underruns,
      underrunCount: underruns.length,
      totalGap: totalGap,
      peak: peak,
      minPost: isFinite(minPost) ? minPost : 0
    };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: 150 ms — shows both jitter survival and one clear underrun gap
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點起播緩衝檔位（或 Tab 後按方向鍵）：緩衝太小會在網路抖動處斷音，太大則拖慢首包與打斷清空。";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function R(x, y, w, h, attrs) {
    var a = Object.assign({ x: x, y: y, width: Math.max(0.5, w), height: Math.max(0.5, h) }, attrs || {});
    var r = k.S("rect", a);
    svg.appendChild(r);
    return r;
  }

  function LN(x1, y1, x2, y2, attrs) {
    var a = Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {});
    var l = k.S("line", a);
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 488 : 444;
    var x0 = mob ? 46 : 64;
    var x1 = mob ? 344 : 688;
    var y0 = mob ? 148 : 134;
    var y1 = mob ? 336 : 318;

    function X(t) { return x0 + (t / T_MAX) * (x1 - x0); }
    function Y(b) { return y1 - (b / B_MAX) * (y1 - y0); }

    svg = k.svgBox("流式 TTS 抖動緩衝：首包等待與斷音之間的折中");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "流式 TTS 抖動緩衝深度隨時間變化圖：6 個語義塊按示意到達時間入隊，對比 50、150、250、350 ms 起播緩衝下的斷音次數與峰值積壓。");

    if (mob) {
      T(12, 24, "抖動緩衝：小了會斷音，", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "大了拖慢首包與打斷清空", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "6 個語義塊（每塊 180 ms，示意到達）；選緩衝檔位", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "抖動緩衝折中：小了會斷音，大了拖慢首包與打斷清空", 18, { fill: INK, "font-weight": 700 });
      T(16, 50, "6 個按標點切分的語義塊（每塊 180 ms，含 2 次示意網路抖動）；點緩衝檔位重算曲線", 12.5, { fill: MUTE });
    }

    /* 4 preset buttons */
    els = { chips: [], dynG: null, read: [], X: X, Y: Y, x0: x0, x1: x1, y0: y0, y1: y1 };
    var chipY = mob ? 80 : 66;
    var chipH = mob ? 40 : 40;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 3) / 4;

    for (var pi = 0; pi < PRESETS.length; pi++) {
      var pr = PRESETS[pi];
      var simPreview = simulate(pr.ms);
      var cx = chipX0 + pi * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, pr.ms + " ms", mob ? 12.5 : 13, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 33,
        mob ? (simPreview.underrunCount > 0 ? ("斷 " + simPreview.underrunCount + " 次") : "0 斷音")
            : (pr.tag + " · " + (simPreview.underrunCount > 0 ? ("斷 " + simPreview.underrunCount + " 次") : "0 斷音")),
        mob ? 11 : 11, { "text-anchor": "middle", fill: MUTE });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-preset", String(pi));
      hit.setAttribute("aria-label",
        "起播緩衝 " + pr.ms + " ms（" + pr.tag + "）：斷音 " + simPreview.underrunCount + " 次，峰值積壓 " + simPreview.peak + " ms");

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
            e.preventDefault(); select(Math.min(PRESETS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(PRESETS.length - 1, true);
          }
        });
      })(pi, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* 100–300 ms recommended buffer band from answer */
    R(x0, Y(300), x1 - x0, Y(100) - Y(300), { fill: BP, opacity: 0.055, "pointer-events": "none" });
    T(x1 - 4, Y(300) + 14, "常見緩衝 100–300 ms", 11, {
      "text-anchor": "end", fill: BP, opacity: 0.85
    });

    /* horizontal grid + y ticks (0..500 ms) */
    var yTicks = [0, 100, 200, 300, 400, 500];
    for (var yi = 0; yi < yTicks.length; yi++) {
      var yv = yTicks[yi];
      var yy = Y(yv);
      LN(x0, yy, x1, yy, { stroke: yv === 0 ? INK : RULE, "stroke-width": yv === 0 ? 1.3 : 1 });
      T(x0 - 8, yy + 4, String(yv), 11.5, { "text-anchor": "end", fill: MUTE });
    }
    T(x0, y0 - 10, "緩衝餘量 (ms)", 11.5, { fill: MUTE });

    /* vertical axis + x ticks (0..1200 ms) */
    LN(x0, y0, x0, y1, { stroke: INK, "stroke-width": 1.2 });
    var xTicks = [0, 300, 600, 900, 1200];
    for (var xi = 0; xi < xTicks.length; xi++) {
      var xv = xTicks[xi];
      var xx = X(xv);
      LN(xx, y1, xx, y1 + 5, { stroke: INK, "stroke-width": 1 });
      T(xx, y1 + 18, xi === xTicks.length - 1 ? (xv + " ms") : String(xv), 11.5, {
        "text-anchor": xi === xTicks.length - 1 ? "end" : "middle", fill: MUTE
      });
    }

    /* chunk arrival markers along top of plot */
    for (var ci = 0; ci < ARRIVE.length; ci++) {
      var ax = X(ARRIVE[ci]);
      LN(ax, y0, ax, y0 + 6, { stroke: MUTE, "stroke-width": 1.1 });
      if (!mob || ci !== 1) {
        T(ci === 0 ? ax + 4 : ax, y0 + 17, "c" + (ci + 1), 11, {
          "text-anchor": ci === 0 ? "start" : "middle", fill: MUTE
        });
      }
    }

    /* dynamic simulation layer (rebuilt cleanly on preset switch) */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* bottom readout */
    var rY = y1 + (mob ? 40 : 44);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: INK, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 20, "", mob ? 12 : 12.5, { fill: MUTE }));
    els.read.push(T(mob ? 12 : 16, rY + 40, "", mob ? 11.5 : 12, { fill: MUTE }));
    if (mob) {
      T(12, rY + 62, "按標點/語義切句，不在詞中切；打斷須清空緩衝。", 11, { fill: MUTE });
    } else {
      T(16, rY + 62, "切塊邊界貼標點與句末（絕不在詞中切）；自適應緩衝按到達方差動態擴縮，打斷時須立即清空緩衝。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(PRESETS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var pr = PRESETS[sel];
    var sim = simulate(pr.ms);
    var X = els.X, Y = els.Y, x0 = els.x0, y0 = els.y0, y1 = els.y1;

    for (var i = 0; i < PRESETS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var sI = simulate(PRESETS[i].ms);
      var col = on ? (sI.underrunCount > 0 ? RED : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (sI.underrunCount > 0 ? "var(--svg-tint-red)" : "var(--svg-tint-blue)") : "none";
      c.t1.style.fill = on ? (sI.underrunCount > 0 ? RED : BP) : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var g = els.dynG;

    /* pre-buffer startup wait shading [0, target] */
    var xPlay = X(sim.target);
    g.appendChild(k.S("rect", {
      x: x0, y: y0, width: Math.max(1, xPlay - x0), height: y1 - y0,
      fill: BROWN, opacity: 0.11, "pointer-events": "none"
    }));
    g.appendChild(k.S("line", {
      x1: xPlay, y1: y0, x2: xPlay, y2: y1,
      stroke: BROWN, "stroke-width": 1.4, "stroke-dasharray": "4 3"
    }));
    var startLab = k.text(xPlay + 5, y0 + (mob ? 34 : 32), "起播 " + sim.target + " ms", {
      fill: BROWN, "font-weight": 700
    });
    startLab.style.setProperty("font-size", (mob ? 11 : 12) + "px", "important");
    startLab.style.pointerEvents = "none";
    g.appendChild(startLab);

    /* buffer depth sawtooth polyline */
    var polyPts = sim.pts.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(" ");
    g.appendChild(k.S("polyline", {
      points: polyPts, fill: "none", stroke: BP, "stroke-width": 2.2, "stroke-linejoin": "round"
    }));

    /* highlight underrun stalls on the B(t)=0 baseline + pointed annotation in clear upper air */
    if (sim.underrunCount > 0) {
      for (var u = 0; u < sim.underruns.length; u++) {
        var u0 = X(sim.underruns[u][0]), u1 = X(sim.underruns[u][1]);
        g.appendChild(k.S("line", {
          x1: u0, y1: y1, x2: u1, y2: y1,
          stroke: RED, "stroke-width": 5, "stroke-linecap": "butt"
        }));
        g.appendChild(k.S("circle", { cx: u0, cy: y1, r: 3.5, fill: RED }));
      }
      var lastU = sim.underruns[sim.underruns.length - 1];
      var umid = X((lastU[0] + lastU[1]) / 2);
      var annTopY = Y(355);
      g.appendChild(k.S("line", {
        x1: umid, y1: y1 - 4, x2: umid, y2: annTopY + 6,
        stroke: RED, "stroke-width": 1.2, "stroke-dasharray": "3 2"
      }));
      var uTxt = k.text(umid, annTopY,
        "斷音 " + sim.underrunCount + " 次 · 共 " + sim.totalGap + " ms", {
          "text-anchor": "middle", fill: RED, "font-weight": 700
        });
      uTxt.style.setProperty("font-size", (mob ? 11.5 : 12.5) + "px", "important");
      uTxt.style.setProperty("paint-order", "stroke");
      uTxt.style.setProperty("stroke", "var(--bg)");
      uTxt.style.setProperty("stroke-width", "3.5px");
      uTxt.style.pointerEvents = "none";
      g.appendChild(uTxt);
    } else {
      /* zero underrun: point cleanly from clear upper air above the 100-300 band */
      var annX = X(760);
      var annY = Y(sim.minPost);
      var labelY = Y(365);
      g.appendChild(k.S("circle", { cx: annX, cy: annY, r: 4, fill: BP }));
      g.appendChild(k.S("line", {
        x1: annX, y1: annY - 5, x2: annX, y2: labelY + 6,
        stroke: BP, "stroke-width": 1.2, "stroke-dasharray": "3 2"
      }));
      var okStr = sim.target > 300
        ? (mob ? ("零斷音，多等 " + (sim.target - 250) + " ms · 峰 " + sim.peak + " ms") : ("零斷音，但多等 " + (sim.target - 250) + " ms · 峰值 " + sim.peak + " ms"))
        : ("零斷音：最低餘量 " + sim.minPost + " ms");
      var okTxt = k.text(mob ? Math.min(annX, els.x1 - 92) : annX, labelY, okStr,
        { "text-anchor": "middle", fill: BP, "font-weight": 700 });
      okTxt.style.setProperty("font-size", (mob ? 11.5 : 12.5) + "px", "important");
      okTxt.style.setProperty("paint-order", "stroke");
      okTxt.style.setProperty("stroke", "var(--bg)");
      okTxt.style.setProperty("stroke-width", "3.5px");
      okTxt.style.pointerEvents = "none";
      g.appendChild(okTxt);
    }

    /* bottom explanation text (shortened cleanly for 360 mobile width) */
    if (sim.underrunCount > 0) {
      els.read[0].textContent = mob
        ? ("起播 " + sim.target + " ms：斷音 " + sim.underrunCount + " 次（共 " + sim.totalGap + " ms）")
        : ("起播緩衝 " + sim.target + " ms：首包快，但在抖動處斷音 " + sim.underrunCount + " 次（共 " + sim.totalGap + " ms）");
      els.read[0].style.fill = RED;
      els.read[1].textContent = mob
        ? ("峰值積壓 " + sim.peak + " ms；扛不住 320 ms 抖動，")
        : ("峰值積壓 " + sim.peak + " ms；當前緩衝扛不住 320 ms 的到達間隔抖動，需提高緩衝或自適應擴容。");
      els.read[2].textContent = mob ? "需放大緩衝或按方差自適應擴容。" : "";
    } else if (sim.target <= 300) {
      els.read[0].textContent = mob
        ? ("起播 " + sim.target + " ms（100–300 內）：零斷音")
        : ("起播緩衝 " + sim.target + " ms（100–300 ms 內）：零斷音，最低餘量 " + sim.minPost + " ms");
      els.read[0].style.fill = BP;
      els.read[1].textContent = mob
        ? ("最低餘量 " + sim.minPost + " ms，峰值積壓 " + sim.peak + " ms，")
        : ("峰值積壓 " + sim.peak + " ms：在首包延遲、播放連續性與打斷清空代價之間取得平衡。");
      els.read[2].textContent = mob ? "首包延遲與播放連續性取得平衡。" : "";
    } else {
      els.read[0].textContent = mob
        ? ("起播 " + sim.target + " ms（偏大）：多等 " + (sim.target - 250) + " ms")
        : ("起播緩衝 " + sim.target + " ms（偏大）：零斷音，但首包多等 " + (sim.target - 250) + " ms");
      els.read[0].style.fill = BROWN;
      els.read[1].textContent = mob
        ? ("零斷音，但峰值積壓升至 " + sim.peak + " ms，")
        : ("峰值積壓升至 " + sim.peak + " ms：追求零斷音會拉高首包延遲，也讓使用者打斷時清空緩衝更慢。");
      els.read[2].textContent = mob ? "使用者打斷時清空緩衝更慢。" : "";
    }

    k.clearStats();
    k.addStat("起播緩衝（首包增量）", sim.target + " ms");
    k.addStat("斷音次數 / 總靜默", sim.underrunCount + " 次 · " + sim.totalGap + " ms");
    k.addStat("峰值積壓（打斷待清）", sim.peak + " ms");
    k.addStat("最低餘量", sim.minPost + " ms");
  }

  k.note.textContent = "模擬採用公開示意引數：6 個語義塊每塊 180 ms，到達時刻 [0, 180, 440, 760, 940, 1120] ms（含 260 ms 與 320 ms 兩次抖動）。所有曲線、斷音時長與峰值積壓由該序列即時算出；100–300 ms 為正文常見區間。";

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
