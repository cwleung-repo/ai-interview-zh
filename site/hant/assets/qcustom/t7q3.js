/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Voice Barge-in Multi-Layer Cancellation Timeline (Play vs TTS vs LLM)
 *   grounded strictly in knowledge/full/t7.json["t7q3"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  /* Schematic 8-cell timeline for a single barge-in event at t = 3 (after AEC + min-duration gate).
     Pre-trigger segments: LLM [0, 3], TTS [1, 3], Play [2, 3].
     If uncancelled, residual spans continue: TTS [3, 5] (2 cells leaked audio), LLM [3, 6] (3 cells wasted gen).
     All counts and statuses are computed from these disclosed schematic spans. */
  var MAX_T = 8;
  var CUT = 3;
  var LAYERS = [
    { id: "llm", name: "LLM 生成", mobName: "LLM 生成", pre: [0, 3], tail: [3, 6], tailLab: "無效生成" },
    { id: "tts", name: "TTS 合成佇列", mobName: "TTS 佇列", pre: [1, 3], tail: [3, 5], tailLab: "殘留舊音訊" },
    { id: "play", name: "音訊播放緩衝", mobName: "播放緩衝", pre: [2, 3], tail: [3, 3], tailLab: "" }
  ];

  var MODES = [
    {
      id: "play",
      name: "1. 僅停播放",
      mobName: "僅停播放",
      cancel: [false, false, true],
      ctxStatus: "錯位（未截斷）",
      diagD: "只停播放不停合成與生成：TTS 佇列繼續吐出舊音訊，LLM 繼續燒算力並把未播內容寫進上下文。",
      diagM: ["TTS 繼續吐出殘留舊音訊，", "LLM 繼續生成並汙染上下文。"]
    },
    {
      id: "tts",
      name: "2. 停播放 + 停 TTS",
      mobName: "停播+TTS",
      cancel: [false, true, true],
      ctxStatus: "錯位（含未播半句）",
      diagD: "舊音訊不再漏出，但 LLM 仍在跑：白燒算力，且把使用者沒聽到的半句當成“已說完”寫回上下文。",
      diagM: ["舊音訊停住了，但 LLM 仍在跑：", "把未播半句當成已說寫回上下文。"]
    },
    {
      id: "all",
      name: "3. 全鏈路取消",
      mobName: "全鏈路取消",
      cancel: [true, true, true],
      ctxStatus: "已對齊（標打斷點）",
      diagD: "取消令牌同時命中三層並冪等清空緩衝；只把已播字首寫回上下文並標註打斷位置，隨後接新輸入。",
      diagM: ["三層同時取消並清空緩衝；", "寫回已播字首 + 標打斷點再續接。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 2; // default: full-chain cancel (shows clean target behavior, click 1/2 to see leaks)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種取消範圍（或 Tab 後按方向鍵）：比較只停播放、停播+TTS 與全鏈路取消在打斷線後的區別。";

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

  function metrics(modeIdx) {
    var m = MODES[modeIdx];
    var cancelled = 0, leakedTts = 0, wastedLlm = 0;
    for (var i = 0; i < 3; i++) {
      if (m.cancel[i]) cancelled++;
    }
    if (!m.cancel[1]) leakedTts = LAYERS[1].tail[1] - LAYERS[1].tail[0];
    if (!m.cancel[0]) wastedLlm = LAYERS[0].tail[1] - LAYERS[0].tail[0];
    var playedSpan = LAYERS[2].pre[1] - LAYERS[2].pre[0];
    return { cancelled: cancelled, leakedTts: leakedTts, wastedLlm: wastedLlm, playedSpan: playedSpan };
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 496 : 438;
    var x0 = mob ? 76 : 132;
    var x1 = mob ? 344 : 692;
    var laneTop = mob ? 170 : 152;
    var laneStep = mob ? 46 : 48;
    var barH = mob ? 24 : 26;
    var yAx = laneTop + 3 * laneStep + 4;

    function X(t) { return x0 + (t / MAX_T) * (x1 - x0); }

    svg = k.svgBox("語音打斷處理：取消令牌必須同時貫穿播放、TTS 與 LLM 三層");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "語音打斷三層取消時間線：對比僅停播放、停播放加停 TTS、全鏈路取消三種方案在打斷觸發線後的舊音訊殘留與無效生成。");

    if (mob) {
      T(12, 24, "打斷必須三層同時取消", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "只停播放會漏出殘留舊音訊", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "橫軸＝時間（示意格）；點選方案看各層狀態", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "打斷必須三層同時取消，只停播放會漏出舊音訊", 18, { fill: INK, "font-weight": 700 });
      T(16, 50, "橫軸＝時間（示意格）；先過 AEC 與最短時長門檻，再把取消令牌傳到全部三層", 12.5, { fill: MUTE });
    }

    /* 3 selectable cancellation scope chips */
    els = { chips: [], tails: [], cancelMarks: [], newTurn: [], ann: null, read: [] };
    var chipY = mob ? 80 : 66;
    var chipH = mob ? 42 : 40;
    var chipGap = mob ? 7 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var mIdx = 0; mIdx < 3; mIdx++) {
      var cx = chipX0 + mIdx * (chipW + chipGap);
      var mStat = metrics(mIdx);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.2, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + (mob ? 17 : 18), mob ? MODES[mIdx].mobName : MODES[mIdx].name, mob ? 12 : 13, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var subTxt = mStat.cancelled + "/3 層取消";
      var t2 = T(cx + chipW / 2, chipY + (mob ? 34 : 34), subTxt, 11, {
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
      hit.setAttribute("data-mode", String(mIdx));
      hit.setAttribute("aria-label", MODES[mIdx].name + "：" + subTxt);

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
      })(mIdx, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* vertical grid lines for schematic cells */
    for (var g = 0; g <= MAX_T; g++) {
      var gx = X(g);
      LN(gx, laneTop - 10, gx, yAx, { stroke: RULE, "stroke-width": 1, opacity: 0.7 });
    }

    /* trigger vertical line at CUT = 3 */
    var cutX = X(CUT);
    LN(cutX, laneTop - 20, cutX, yAx, {
      stroke: BP, "stroke-width": 2, "stroke-dasharray": "5 3"
    });
    T(cutX, laneTop - 25,
      mob ? "barge-in 觸發（過 AEC）" : "barge-in 觸發線（過 AEC + 最短時長門檻 → 發取消令牌）",
      mob ? 11.5 : 12, { "text-anchor": "middle", fill: BP, "font-weight": 700 });

    /* 3 layers */
    for (var li = 0; li < LAYERS.length; li++) {
      var ly = laneTop + li * laneStep;
      var lmid = ly + barH / 2;
      var lay = LAYERS[li];

      T(x0 - 8, lmid + 4, mob ? lay.mobName : lay.name, mob ? 11.5 : 12.5, {
        "text-anchor": "end", fill: INK, "font-weight": 600
      });

      /* pre-trigger active span (turn 1) */
      var px0 = X(lay.pre[0]), px1 = X(lay.pre[1]);
      R(px0, ly, px1 - px0, barH, {
        fill: BP, opacity: 0.16, stroke: BP, "stroke-width": 1.3, rx: 2
      });
      var preLabel = li === 2 ? (mob ? "已播" : "已播字首") : (mob ? "舊輪次" : "第 1 輪執行中");
      if (mob && li === 2) {
        T(px0 - 6, lmid + 4, preLabel, 11, {
          "text-anchor": "end", fill: BP, "font-weight": 600
        });
      } else if (px1 - px0 >= (mob ? 30 : 60)) {
        var labelCx = li === 2 ? ((px0 + px1 - 12) / 2) : ((px0 + px1) / 2);
        T(labelCx, lmid + 4, preLabel, mob ? 11 : 11.5, {
          "text-anchor": "middle", fill: BP, "font-weight": 600
        });
      }

      /* residual/leaked tail after CUT (visible only when layer is NOT cancelled) */
      var tailGroup = k.S("g", {});
      if (lay.tail[1] > lay.tail[0]) {
        var tx0 = X(lay.tail[0]), tx1 = X(lay.tail[1]);
        tailGroup.appendChild(k.S("rect", {
          x: tx0, y: ly, width: tx1 - tx0, height: barH, rx: 2,
          fill: RED, opacity: 0.16, stroke: RED, "stroke-width": 1.5, "stroke-dasharray": "4 2"
        }));
        var tl = k.text((tx0 + tx1) / 2, lmid + 4, lay.tailLab, {
          "text-anchor": "middle", fill: RED, "font-weight": 700
        });
        tl.style.setProperty("font-size", (mob ? 11 : 12) + "px", "important");
        tl.style.pointerEvents = "none";
        tailGroup.appendChild(tl);
      }
      svg.appendChild(tailGroup);
      els.tails.push(tailGroup);

      /* cancel mark at CUT (visible when layer IS cancelled) */
      var cm = k.S("g", {});
      cm.appendChild(k.S("circle", { cx: cutX, cy: lmid, r: mob ? 7 : 8, fill: BP }));
      var ct = k.text(cutX, lmid + 4, "×", { "text-anchor": "middle", fill: "var(--on-accent)", "font-weight": 700 });
      ct.style.setProperty("font-size", (mob ? 11 : 12) + "px", "important");
      ct.style.pointerEvents = "none";
      cm.appendChild(ct);
      svg.appendChild(cm);
      els.cancelMarks.push(cm);

      /* clean Turn 2 continuation bar (visible when full-chain cancel is selected) */
      var ntStart = 4 + li * 0.5;
      var ntEnd = 8;
      var nx0 = X(ntStart), nx1 = X(ntEnd);
      var ntG = k.S("g", {});
      ntG.appendChild(k.S("rect", {
        x: nx0, y: ly, width: nx1 - nx0, height: barH, rx: 2,
        fill: BROWN, opacity: 0.16, stroke: BROWN, "stroke-width": 1.2
      }));
      var ntl = k.text((nx0 + nx1) / 2, lmid + 4, li === 0 ? "基於新輸入重規劃" : (li === 1 ? "新輪次合成" : "新輪次播放"), {
        "text-anchor": "middle", fill: BROWN, "font-weight": 600
      });
      ntl.style.setProperty("font-size", (mob ? 11 : 11.5) + "px", "important");
      ntl.style.pointerEvents = "none";
      ntG.appendChild(ntl);
      svg.appendChild(ntG);
      els.newTurn.push(ntG);
    }

    /* axis baseline + ticks */
    LN(x0, yAx, x1, yAx, { stroke: INK, "stroke-width": 1.2 });
    var ticks = mob ? [0, 2, 3, 5, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (var ti = 0; ti < ticks.length; ti++) {
      var tv = ticks[ti];
      var tx = X(tv);
      LN(tx, yAx, tx, yAx + 4, { stroke: tv === CUT ? BP : INK, "stroke-width": 1 });
      T(tx, yAx + 17, "t" + tv, 11.5, {
        "text-anchor": tv === MAX_T ? "end" : "middle",
        fill: tv === CUT ? BP : MUTE,
        "font-weight": tv === CUT ? 700 : 400
      });
    }
    T(x0, yAx + 17, "", 11, { fill: MUTE });

    /* one pointed annotation: context writeback at CUT */
    var annY = yAx + (mob ? 40 : 42);
    els.annLine = LN(cutX, yAx + 20, cutX, annY - 12, { stroke: BP, "stroke-width": 1.2 });
    els.annText = T(mob ? 12 : 16, annY, "", mob ? 12.5 : 13, { fill: BP, "font-weight": 700 });

    /* bottom diagnostic strip */
    var dY = annY + (mob ? 24 : 24);
    els.read.push(T(mob ? 12 : 16, dY, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, dY + 20, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, dY + 46, "注：時間格與段長為示意；取消令牌須冪等。", 11, { fill: MUTE });
    } else {
      T(16, dY + 26, "注：時間格與段長為結構示意，不代表實測毫秒；取消令牌須在協議層定義並保證冪等，避免誤傷新一輪生成。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(2, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var m = MODES[sel];
    var st = metrics(sel);
    var isClean = sel === 2;

    for (var i = 0; i < 3; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var activeCol = on ? (i === 2 ? BP : RED) : RULE;
      c.box.style.stroke = activeCol;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "var(--svg-tint-blue)" : "var(--svg-tint-red)") : "none";
      c.t1.style.fill = on ? (i === 2 ? BP : RED) : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    for (var li = 0; li < 3; li++) {
      var cancelled = m.cancel[li];
      els.tails[li].setAttribute("display", cancelled ? "none" : "");
      els.cancelMarks[li].setAttribute("display", cancelled ? "" : "none");
      els.newTurn[li].setAttribute("display", isClean ? "" : "none");
    }

    if (isClean) {
      els.annText.textContent = "t3 打斷點：寫回已播字首（" + st.playedSpan + " 格）+ 標註打斷位置 → 0 殘留";
      els.annText.style.fill = BP;
      els.annLine.style.stroke = BP;
    } else {
      els.annText.textContent = "t3 未全取消：漏出 " + st.leakedTts + " 格舊音訊 + " + st.wastedLlm + " 格無效 LLM 生成";
      els.annText.style.fill = RED;
      els.annLine.style.stroke = RED;
    }

    if (mob) {
      els.read[0].textContent = m.diagM[0];
      els.read[1].textContent = m.diagM[1];
    } else {
      els.read[0].textContent = m.diagD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("取消層數", st.cancelled + " / 3 層");
    k.addStat("舊音訊殘留（示意）", st.leakedTts + " 格");
    k.addStat("無效 LLM 生成（示意）", st.wastedLlm + " 格");
    k.addStat("上下文狀態", m.ctxStatus);
  }

  k.note.textContent = "圖示以 8 個示意時間格展示單次打斷：t3 處透過 AEC、最短語音時長與置信度門檻後觸發取消。只在播放層停音會殘留 TTS 佇列舊音訊，只停 TTS 不停 LLM 會繼續燒算力並導致上下文錯位。";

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
