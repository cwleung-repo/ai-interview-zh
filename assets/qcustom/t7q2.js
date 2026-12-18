/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 6-stage Voice Pipeline Latency Budget (200+50+100+300+100+50 = 800 ms)
 *   grounded strictly in knowledge/full/t7.json["t7q2"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
  }

  /* 6 sequential stages directly from knowledge/full/t7.json["t7q2"]:
     200 + 50 + 100 + 300 + 100 + 50 = 800 ms (single-direction network, excluding p95/weak net).
     Every interval, percentage, and cumulative readout is computed from these constants. */
  var STAGES = [
    {
      id: "vad", name: "endpointing", mobName: "endpointing", ms: 200, bottle: false,
      role: "前段判停",
      tipD: "判停等待：太短会抢话误打断，太长直接拖慢整条链路。",
      tipM: ["判停等待：太短会抢话，", "太长直接拖慢整条链路。"]
    },
    {
      id: "up", name: "上行网络", mobName: "上行网络", ms: 50, bottle: false,
      role: "单程网络",
      tipD: "按单程计；弱网与 p95 长尾要另算，不能拿均值当 SLA。",
      tipM: ["按单程计；弱网与 p95 长尾另算，", "不能拿均值当 SLA。"]
    },
    {
      id: "asr", name: "ASR 最终结果", mobName: "ASR 终态", ms: 100, bottle: false,
      role: "流式转写",
      tipD: "流式部分结果可提前触发 LLM，但要设稳定度阈值防误触发与回滚。",
      tipM: ["部分结果可提前触发 LLM，", "需设稳定度阈值防误触发。"]
    },
    {
      id: "llm", name: "LLM 首 token", mobName: "LLM 首字", ms: 300, bottle: true,
      role: "首包瓶颈",
      tipD: "最大单段（37.5%）：靠缩短系统提示、限输出长度与提前触发压低。",
      tipM: ["最大单段（37.5%）：靠短提示、", "限输出与流式提前触发压低。"]
    },
    {
      id: "tts", name: "TTS 首包", mobName: "TTS 首包", ms: 100, bottle: true,
      role: "首包瓶颈",
      tipD: "决定用户听到第一声的时刻；按句流式合成并缓存常用开场白。",
      tipM: ["决定第一声的体感：按句流式合成，", "并按场景缓存常用开场白。"]
    },
    {
      id: "down", name: "下行网络", mobName: "下行网络", ms: 50, bottle: false,
      role: "单程网络",
      tipD: "单程下行到端侧播放；无抖动缓冲时弱网一抖就会断音。",
      tipM: ["单程下行到端侧播放；", "无抖动缓冲时弱网会断音。"]
    }
  ];

  var TOTAL = 0, BOTTLE = 0, bottleStart = null, bottleEnd = null;
  var i;
  for (i = 0; i < STAGES.length; i++) {
    STAGES[i].start = TOTAL;
    TOTAL += STAGES[i].ms;
    STAGES[i].end = TOTAL;
    if (STAGES[i].bottle) {
      if (bottleStart === null) bottleStart = STAGES[i].start;
      bottleEnd = STAGES[i].end;
      BOTTLE += STAGES[i].ms;
    }
  }
  var BOTTLE_PCT = (BOTTLE / TOTAL) * 100;

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // default: LLM 首 token (largest single stage, inside first-audio bottleneck)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点任一阶段条（或 Tab 后按方向键）：看它在 800 ms 端到端预算里的起止时刻与占比。";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function R(x, y, w, h, attrs) {
    var a = Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {});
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
    var H = mob ? 458 : 422;
    var x0 = mob ? 98 : 134;
    var x1 = mob ? 344 : 684;
    var domMax = 850;
    var rowTop = mob ? 114 : 96;
    var rowStep = mob ? 36 : 36;
    var barH = mob ? 20 : 22;
    var yAx = rowTop + STAGES.length * rowStep + 6;

    function X(ms) { return x0 + (ms / domMax) * (x1 - x0); }

    svg = k.svgBox("实时语音 800 ms 延迟预算：LLM 首 token + TTS 首包占 50%");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "实时语音 800 ms 延迟预算瀑布图：6 段串行共 800 ms，其中 LLM 首 token 300 ms 加 TTS 首包 100 ms 共 400 ms 占 50%。点选或用方向键切换阶段。");

    if (mob) {
      T(12, 24, "800 ms 语音预算：LLM + TTS", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "首包两段共占 " + BOTTLE + " ms（" + BOTTLE_PCT.toFixed(0) + "%）", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "典型单程拆解（不含 p95 与弱网）；点阶段看占比", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "800 ms 语音延迟预算：LLM 首 token + TTS 首包占 " + BOTTLE_PCT.toFixed(0) + "%", 18, { fill: INK, "font-weight": 700 });
      T(16, 50, "典型单程拆解（200+50+100+300+100+50 = 800 ms，不含 p95 与弱网）", 12.5, { fill: MUTE });
    }

    /* vertical grid lines at 200 ms ticks */
    var ticks = [0, 200, 400, 600, 800];
    for (i = 0; i < ticks.length; i++) {
      var tx = X(ticks[i]);
      var isTarget = ticks[i] === TOTAL;
      LN(tx, rowTop - 10, tx, yAx, {
        stroke: isTarget ? INK : RULE,
        "stroke-width": isTarget ? 1.3 : 1,
        "stroke-dasharray": isTarget ? "4 3" : "none",
        opacity: isTarget ? 0.75 : 1
      });
    }

    /* bottleneck wash spanning LLM first token + TTS first packet [350, 750] */
    var bx0 = X(bottleStart), bx1 = X(bottleEnd);
    R(bx0, rowTop - 8, bx1 - bx0, yAx - (rowTop - 8), {
      fill: BP, opacity: 0.055, "pointer-events": "none"
    });

    /* one pointed annotation: bracket over the first-audio bottleneck */
    var brY = rowTop - 14;
    LN(bx0, brY, bx1, brY, { stroke: BP, "stroke-width": 1.5 });
    LN(bx0, brY, bx0, brY + 5, { stroke: BP, "stroke-width": 1.3 });
    LN(bx1, brY, bx1, brY + 5, { stroke: BP, "stroke-width": 1.3 });
    T((bx0 + bx1) / 2, brY - 5,
      mob ? ("首包瓶颈 " + BOTTLE + " ms (50%)") : ("首包瓶颈 " + BOTTLE + " ms（占 " + BOTTLE_PCT.toFixed(0) + "%）"),
      mob ? 11.5 : 12, { "text-anchor": "middle", fill: BP, "font-weight": 700 });

    /* axis baseline & ticks */
    LN(x0, yAx, x1, yAx, { stroke: INK, "stroke-width": 1.2 });
    for (i = 0; i < ticks.length; i++) {
      var gx = X(ticks[i]);
      LN(gx, yAx, gx, yAx + 5, { stroke: INK, "stroke-width": 1 });
      var label = i === ticks.length - 1 ? (ticks[i] + " ms") : String(ticks[i]);
      T(gx, yAx + 18, label, 11.5, {
        "text-anchor": i === ticks.length - 1 ? "end" : "middle",
        fill: ticks[i] === TOTAL ? INK : MUTE,
        "font-weight": ticks[i] === TOTAL ? 700 : 400
      });
    }

    /* cumulative drop marker for the selected stage */
    var dropLine = LN(x0, rowTop, x0, yAx, {
      stroke: BP, "stroke-width": 1.2, "stroke-dasharray": "3 3", opacity: 0.9, "pointer-events": "none"
    });
    var dropDot = k.S("circle", { cx: x0, cy: yAx, r: 3.5, fill: BP, "pointer-events": "none" });
    svg.appendChild(dropDot);

    /* 6 stage rows + transparent full-row hit targets */
    els = { rows: [], dropLine: dropLine, dropDot: dropDot, readLines: [] };

    for (i = 0; i < STAGES.length; i++) {
      var st = STAGES[i];
      var ry = rowTop + i * rowStep;
      var midY = ry + barH / 2;
      var sx = X(st.start), ex = X(st.end), bw = ex - sx;
      var col = st.bottle ? BP : BROWN;

      var hl = R(mob ? 6 : 12, ry - 5, W - (mob ? 12 : 24), barH + 10, {
        fill: col, opacity: 0, rx: 3, "pointer-events": "none"
      });
      var lab = T(x0 - 8, midY + 4, mob ? st.mobName : st.name, mob ? 11.5 : 12.5, {
        "text-anchor": "end", fill: INK, "font-weight": 500
      });
      var bar = R(sx, ry, bw, barH, {
        fill: col, opacity: 0.72, rx: 2, stroke: "none", "stroke-width": 1.6, "pointer-events": "none"
      });

      /* value label: avoid crossing the 800 ms dashed target line or right edge */
      var placeLeft = (mob && ex > 300) || (!mob && st.id === "tts");
      var valX = placeLeft ? (sx - 6) : (ex + 6);
      var valAnchor = placeLeft ? "end" : "start";
      var val = T(valX, midY + 4, st.ms + " ms", mob ? 11.5 : 12, {
        "text-anchor": valAnchor, fill: col, "font-weight": 600
      });
      val.style.setProperty("paint-order", "stroke");
      val.style.setProperty("stroke", "var(--bg)");
      val.style.setProperty("stroke-width", "3.5px");
      val.style.setProperty("stroke-linejoin", "round");

      var focusRing = R(mob ? 6 : 12, ry - 5, W - (mob ? 12 : 24), barH + 10, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 3, display: "none", "pointer-events": "none"
      });

      var hit = R(mob ? 6 : 12, ry - 5, W - (mob ? 12 : 24), barH + 10, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-stage", String(i));
      hit.setAttribute("aria-label",
        st.name + "：" + st.ms + " ms（占 800 ms 的 " + ((st.ms / TOTAL) * 100).toFixed(1) +
        "%），区间 " + st.start + " 到 " + st.end + " ms");

      (function (idx, ring) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          ring.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { ring.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault(); select(Math.min(STAGES.length - 1, idx + 1), true);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(STAGES.length - 1, true);
          }
        });
      })(i, focusRing);

      els.rows.push({ hl: hl, lab: lab, bar: bar, val: val, hit: hit, col: col, ry: ry, endX: ex });
    }

    /* bottom readout lines */
    var rY = yAx + (mob ? 40 : 42);
    els.readLines.push(T(mob ? 12 : 16, rY, "", mob ? 13 : 13.5, { fill: INK, "font-weight": 700 }));
    els.readLines.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: MUTE }));
    els.readLines.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      els.readLines.push(T(12, rY + 62, "注：每段需并行或提前触发，串行等待会超标。", 11.5, { fill: MUTE }));
    } else {
      T(16, rY + 42, "优化顺序：先压 LLM 首 token 与 TTS 首包，再看总吞吐；每段边出边用，避免串行等待。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(STAGES.length - 1, idx));
    update();
    if (moveFocus && els.rows[sel] && els.rows[sel].hit) {
      els.rows[sel].hit.focus();
    }
  }

  function update() {
    var st = STAGES[sel];
    var share = (st.ms / TOTAL) * 100;
    var rem = TOTAL - st.end;

    for (var n = 0; n < STAGES.length; n++) {
      var r = els.rows[n];
      var on = n === sel;
      r.hl.setAttribute("opacity", on ? "0.08" : "0");
      r.bar.setAttribute("opacity", on ? "0.96" : (STAGES[n].bottle ? "0.52" : "0.38"));
      r.bar.style.stroke = on ? INK : "none";
      r.lab.style.fill = on ? INK : MUTE;
      r.lab.setAttribute("font-weight", on ? 700 : 500);
      r.val.setAttribute("font-weight", on ? 700 : 600);
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    var activeRow = els.rows[sel];
    els.dropLine.setAttribute("x1", activeRow.endX);
    els.dropLine.setAttribute("x2", activeRow.endX);
    els.dropLine.setAttribute("y1", activeRow.ry + (mob ? 20 : 22));
    els.dropLine.style.stroke = activeRow.col;
    els.dropDot.setAttribute("cx", activeRow.endX);
    els.dropDot.style.fill = activeRow.col;

    if (mob) {
      els.readLines[0].textContent = st.name + "：" + st.ms + " ms（" + share.toFixed(1) + "%）· 累计 " + st.end + " ms";
      els.readLines[0].style.fill = activeRow.col;
      els.readLines[1].textContent = st.tipM[0];
      els.readLines[2].textContent = st.tipM[1];
    } else {
      els.readLines[0].textContent =
        "选中 " + st.name + "（" + st.role + "）：" + st.start + " → " + st.end + " ms，耗时 " +
        st.ms + " ms（占 800 ms 的 " + share.toFixed(1) + "%，距目标余 " + rem + " ms）";
      els.readLines[0].style.fill = activeRow.col;
      els.readLines[1].textContent = st.tipD;
      els.readLines[2].textContent = "";
    }

    k.clearStats();
    k.addStat("选中阶段", st.name);
    k.addStat("耗时 / 占比", st.ms + " ms · " + share.toFixed(1) + "%");
    k.addStat("累计区间", st.start + " → " + st.end + " ms（余 " + rem + " ms）");
    k.addStat("首包瓶颈（LLM+TTS）", BOTTLE + " / " + TOTAL + " ms（" + BOTTLE_PCT.toFixed(0) + "%）");
  }

  k.note.textContent = "6 段耗时取自正文典型拆解（200 + 50 + 100 + 300 + 100 + 50 = 800 ms），网络按单程计，未含 p95 长尾与弱网抖动。端到端目标通常为 800 ms–1.2 s，体感由首包决定，需把首 token 与首包分开打点。";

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
