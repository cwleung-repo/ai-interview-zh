/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Live BPE training & rank-ordered merge execution on a disclosed weighted 4-word toy corpus
 *   grounded in knowledge/full/t9.json["t9q3"].
 * - Every adjacent pair weighted frequency, winning merge rule, and corpus token count is computed live in JS.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* Classic weighted toy corpus (with word-end marker _) — disclosed demonstration data */
  var INIT_CORPUS = [
    { word: "low_",    freq: 5, syms: ["l", "o", "w", "_"] },
    { word: "lower_",  freq: 2, syms: ["l", "o", "w", "e", "r", "_"] },
    { word: "newest_", freq: 6, syms: ["n", "e", "w", "e", "s", "t", "_"] },
    { word: "widest_", freq: 3, syms: ["w", "i", "d", "e", "s", "t", "_"] }
  ];

  function countPairs(words) {
    var map = {};
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      for (var j = 0; j < w.syms.length - 1; j++) {
        var key = w.syms[j] + " " + w.syms[j + 1];
        if (!map[key]) map[key] = { a: w.syms[j], b: w.syms[j + 1], key: key, count: 0 };
        map[key].count += w.freq;
      }
    }
    var arr = Object.keys(map).map(function (k2) { return map[k2]; });
    arr.sort(function (x, y) {
      if (y.count !== x.count) return y.count - x.count;
      return x.key < y.key ? -1 : 1;
    });
    return arr;
  }

  function applyMerge(words, a, b) {
    var merged = a + b;
    return words.map(function (w) {
      var out = [], s = w.syms, i = 0;
      while (i < s.length) {
        if (i < s.length - 1 && s[i] === a && s[i + 1] === b) {
          out.push(merged);
          i += 2;
        } else {
          out.push(s[i]);
          i += 1;
        }
      }
      return { word: w.word, freq: w.freq, syms: out };
    });
  }

  function totalTokens(words) {
    var sum = 0;
    for (var i = 0; i < words.length; i++) sum += words[i].freq * words[i].syms.length;
    return sum;
  }

  /* Pre-run exact BPE training for 4 merges so every step state is mathematically exact */
  var STEPS = [];
  var cur = INIT_CORPUS.map(function (w) { return { word: w.word, freq: w.freq, syms: w.syms.slice() }; });
  var merges = [];
  var initToks = totalTokens(cur);

  for (var step = 0; step <= 4; step++) {
    var pairs = countPairs(cur);
    var top5 = pairs.slice(0, 5);
    STEPS.push({
      step: step,
      words: cur.map(function (w) { return { word: w.word, freq: w.freq, syms: w.syms.slice() }; }),
      pairs: top5,
      merges: merges.slice(),
      tokens: totalTokens(cur),
      nextBest: pairs[0]
    });
    if (step < 4 && pairs.length > 0) {
      var win = pairs[0];
      merges.push({ rank: step, a: win.a, b: win.b, out: win.a + win.b, count: win.count });
      cur = applyMerge(cur, win.a, win.b);
    }
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // default: after 2 merges (e+s->es, es+t->est), clearly showing compression & rank order
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點合併輪次（或 Tab 後按方向鍵）：每輪找加權頻次最高的相鄰符號對合並並記錄 rank，編碼必須嚴格按 rank 順序。";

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
    var H = mob ? 532 : 454;

    svg = k.svgBox("BPE 迭代合併：按詞頻加權統計最高頻相鄰對並生成有序 rank 表");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "BPE 訓練與編碼演示：在 4 詞加權語料上逐步合併最高頻相鄰對，展示詞元數壓縮與有序 merge rank 表。");

    if (mob) {
      T(12, 24, "BPE 按詞頻加權迭代合併相鄰對", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "編碼須按 rank 最小對依次合併", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "演示語料：low×5, lower×2, newest×6, widest×3", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "BPE 按詞頻加權迭代合併最高頻相鄰對，並生成有序 rank 表", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "演示語料（low×5, lower×2, newest×6, widest×3，共 " + initToks + " 初始符號）：點輪次即時執行合併", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 5 step chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 10;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 4) / 5;

    for (var i = 0; i < STEPS.length; i++) {
      var st = STEPS[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var lbl = i === 0 ? "初始" : ("第 " + i + " 輪");
      var t1 = T(cx + chipW / 2, chipY + 17, lbl, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, st.tokens + " tok", 11.5, {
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
      hit.setAttribute("data-step", String(i));
      hit.setAttribute("aria-label", lbl + "：已學 " + i + " 條合併規則，語料總 token 數 " + st.tokens);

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
            e.preventDefault(); select(Math.min(STEPS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(STEPS.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Static axis for top-5 adjacent pair weighted frequencies (0..10) */
    var px0 = mob ? 86 : 112;
    var px1 = mob ? 338 : 342;
    var py0 = mob ? 148 : 146;
    var pRowH = mob ? 22 : 28;
    var pAxY = py0 + 5 * pRowH + 4;
    els.pairAx = { x0: px0, x1: px1, y0: py0, rowH: pRowH, axY: pAxY };

    T(mob ? 12 : 16, py0 - 10, "當前 Top-5 相鄰對加權頻次（下一輪選最高）", mob ? 11.5 : 12.5, {
      fill: INK, "font-weight": 700
    });
    var pTicks = [0, 2, 4, 6, 8, 10];
    for (var ti = 0; ti < pTicks.length; ti++) {
      var tx = px0 + (pTicks[ti] / 10) * (px1 - px0);
      LN(tx, py0, tx, pAxY, { stroke: RULE, "stroke-width": 1 });
      LN(tx, pAxY, tx, pAxY + 4, { stroke: INK, "stroke-width": 1 });
      T(tx, pAxY + 16, String(pTicks[ti]), 11.5, {
        "text-anchor": ti === pTicks.length - 1 ? "end" : "middle", fill: MUTE
      });
    }
    LN(px0, pAxY, px1, pAxY, { stroke: INK, "stroke-width": 1.2 });

    /* Dynamic layer: pair bars, current tokenized corpus words, and rank table */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Bottom readout */
    var rY = mob ? 450 : 370;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 64, "位元組級起點=256 位元組無 UNK；編碼亂序會拼出詞表外亂碼。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 44, "工程要點：位元組級初始詞表 256 個永無 UNK；編碼必須按 rank 最小對貪心合併，亂序會拼出詞表外 token 導致解碼錯亂。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(STEPS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var st = STEPS[sel];
    var saved = initToks - st.tokens;
    var savedPct = (saved / initToks) * 100;

    for (var i = 0; i < STEPS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      c.box.style.stroke = on ? BP : RULE;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? "rgba(53,83,255,.08)" : "none";
      c.t1.style.fill = on ? BP : INK;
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

    /* Draw top-5 pair frequency bars */
    var ax = els.pairAx;
    var bh = mob ? 13 : 16;
    for (var pi = 0; pi < st.pairs.length; pi++) {
      var pr = st.pairs[pi];
      var py = ax.y0 + pi * ax.rowH + (ax.rowH - bh) / 2;
      var bw = Math.min(1, pr.count / 10) * (ax.x1 - ax.x0);
      var isWin = pi === 0;
      dt(ax.x0 - 8, py + bh / 2 + 4, "(" + pr.a + "," + pr.b + ")", 11.5, {
        "text-anchor": "end", fill: isWin ? BP : MUTE, "font-weight": isWin ? 700 : 400
      });
      dg.appendChild(k.S("rect", {
        x: ax.x0, y: py, width: Math.max(4, bw), height: bh, rx: 2,
        fill: isWin ? BP : MUTE, opacity: isWin ? 0.88 : 0.35
      }));
      var valLbl = isWin ? (pr.count + "（勝出）") : String(pr.count);
      var inside = isWin && bw > (mob ? 76 : 86);
      dt(inside ? (ax.x0 + bw - 6) : (ax.x0 + bw + 6), py + bh / 2 + 4, valLbl, 11.5, {
        "text-anchor": inside ? "end" : "start",
        fill: inside ? "#fff" : (isWin ? BP : MUTE),
        "font-weight": isWin ? 700 : 400
      });
    }

    /* Draw tokenized corpus state (right on desktop, middle on mobile) */
    var wx0 = mob ? 12 : 382;
    var wy0 = mob ? 316 : 146;
    dt(wx0, wy0 - 10, "語料即時切分（已壓縮 " + saved + " tok / −" + savedPct.toFixed(1) + "%）", mob ? 11.5 : 12.5, {
      fill: INK, "font-weight": 700
    });

    var lastMerged = st.merges.length > 0 ? st.merges[st.merges.length - 1].out : null;
    for (var wi = 0; wi < st.words.length; wi++) {
      var wd = st.words[wi];
      var wy = wy0 + wi * (mob ? 27 : 36);
      dt(wx0, wy + 16, "×" + wd.freq, 11.5, { fill: MUTE, "font-weight": 600 });
      var tx = wx0 + (mob ? 26 : 32);
      for (var si = 0; si < wd.syms.length; si++) {
        var sym = wd.syms[si];
        var sw = Math.max(mob ? 20 : 24, sym.length * (mob ? 9.5 : 10.5) + 10);
        var isNew = sym === lastMerged;
        var isMulti = sym.length > 1;
        dg.appendChild(k.S("rect", {
          x: tx, y: wy + 1, width: sw, height: mob ? 20 : 24, rx: 3,
          fill: isNew ? "rgba(53,83,255,.16)" : (isMulti ? "rgba(138,90,43,.11)" : "var(--bg-surface)"),
          stroke: isNew ? BP : (isMulti ? BROWN : RULE),
          "stroke-width": isNew ? 1.5 : 1
        }));
        dt(tx + sw / 2, wy + (mob ? 15 : 17), sym, 11.5, {
          "text-anchor": "middle",
          fill: isNew ? BP : (isMulti ? BROWN : INK),
          "font-weight": isMulti ? 700 : 500
        });
        tx += sw + 4;
      }
    }

    /* Rank table summary */
    var rkStr = st.merges.length === 0
      ? "rank 表為空（尚未合併）"
      : st.merges.map(function (mg) { return "#" + mg.rank + ":" + mg.a + "+" + mg.b + "→" + mg.out; }).join("  ");
    if (!mob) {
      dt(16, 342, "有序 rank 表：" + rkStr, 12, { fill: BROWN, "font-weight": 600 });
    }

    if (mob) {
      els.read[0].textContent = sel === 0
        ? ("初始：總 " + st.tokens + " tok，下輪最高 (" + st.nextBest.a + "," + st.nextBest.b + ")=" + st.nextBest.count)
        : ("第 " + sel + " 輪合併 " + st.merges[sel - 1].a + "+" + st.merges[sel - 1].b + "→" + st.merges[sel - 1].out + "（−" + savedPct.toFixed(1) + "%）");
      els.read[1].textContent = st.merges.length === 0
        ? "尚未生成合並規則；點選第 1–4 輪看逐步壓縮。"
        : ("rank: " + st.merges.map(function (mg) { return mg.rank + ":" + mg.out; }).join(" · "));
      els.read[2].textContent = "下輪最高頻對：(" + st.nextBest.a + "," + st.nextBest.b + ") 頻次=" + st.nextBest.count;
    } else {
      els.read[0].textContent = sel === 0
        ? ("初始狀態（0 條合併）：總計 " + st.tokens + " token，最高頻相鄰對 (" + st.nextBest.a + "," + st.nextBest.b + ") 頻次 = " + st.nextBest.count)
        : ("完成第 " + sel + " 輪（合併 " + st.merges[sel - 1].a + "+" + st.merges[sel - 1].b + " → " + st.merges[sel - 1].out + "）：總 token 從 " + initToks + " 降至 " + st.tokens + "（−" + savedPct.toFixed(1) + "%）");
      els.read[1].textContent =
        "下一輪將合併頻次最高的 (" + st.nextBest.a + "," + st.nextBest.b + ")（加權頻次 " + st.nextBest.count + "）；樸素訓練 O(V·N)，生產用優先佇列 + 雙向連結串列。";
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("當前輪次", sel + " / 4 條合併規則");
    k.addStat("語料總 token（加權）", st.tokens + " / " + initToks + "（−" + savedPct.toFixed(1) + "%）");
    k.addStat("下輪最高頻對", "(" + st.nextBest.a + ", " + st.nextBest.b + ") · " + st.nextBest.count);
    k.addStat("編碼順序", "嚴格按 rank 最小對合並");
  }

  k.note.textContent = "在公開 4 詞加權演示語料上即時執行 BPE：每輪所有相鄰對頻次、合併結果與 token 壓縮率均由瀏覽器即時計算；生產中訓練與編碼必須使用同一份 merges 版本。";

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
