window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* One stream, four measuring points. Cell counts are schematic time
     units: 3 cells before the first token (network / queue / prefill),
     then 8 token positions whose 7 gaps include one 4-cell stall.
     Every number on the figure and in the stats is computed from these
     constants; nothing is typed in. */
  var NET = 1, QUEUE = 2, PREFILL = 3;
  var GAPS = [1, 1, 1, 4, 1, 1, 1];

  var TTFT = NET + QUEUE + PREFILL;            // 6 cells
  var NGAP = GAPS.length;                      // 7 intervals
  var NTOK = NGAP + 1;                         // 8 tokens
  var i, j, SPAN = TTFT;
  for (i = 0; i < NGAP; i++) SPAN += GAPS[i];   // 16 cells
  var DEC = SPAN - TTFT;                       // 10 cells
  var MEAN = DEC / NGAP;                       // 1.4286 cells per interval
  var TAIL = Math.max.apply(null, GAPS);       // 4 cells
  var TAIL_I = 0;
  for (i = 1; i < NGAP; i++) if (GAPS[i] > GAPS[TAIL_I]) TAIL_I = i;
  var RATIO = TAIL / MEAN;                     // 2.8x
  var TPS_ALL = NTOK / SPAN;                   // 0.50 token per cell
  var TPS_DEC = NTOK / DEC;                    // 0.80 token per cell
  var TPS_X = TPS_DEC / TPS_ALL;               // 1.6x

  var TOK = [TTFT], pos = TTFT;
  for (i = 0; i < NGAP; i++) { pos += GAPS[i]; TOK.push(pos); }

  var NAMES = ["TTFT", "TPOT", "ITL", "吞吐"];
  var HINTS = ["首 token 之前", "整段平均一步", "每个间隔", "每格多少 token"];
  /* Caption copy is hand-broken per width: desktop 13px (<=704 units wide),
     mobile 12.5px (<=336). Each entry is the lines to show for that state. */
  var CAPS_D = [
    ["TTFT 从请求发出算到首 token：网络 " + NET + " + 排队 " + QUEUE + " + prefill " + PREFILL +
      " = " + TTFT + " 格。",
     "说成“prefill 的时间”，就把这 " + (TTFT - PREFILL) + " 格漏掉了。"],
    ["TPOT 把首 token 之后的 " + DEC + " 格摊到 " + NGAP + " 个间隔：平均 " + MEAN.toFixed(2) + " 格。",
     "这条平均线看不见那根 " + TAIL + " 格的尖刺。"],
    ["ITL 逐个量这 " + NGAP + " 个间隔：只有 1 个是 " + TAIL + " 格，却是均值的 " + RATIO.toFixed(1) + " 倍。",
     "p99 盯的就是这种尾部，报均值刚好把它抹平。"],
    ["吞吐数的是这段里出了几个 token：整段 " + SPAN + " 格 → " + TPS_ALL.toFixed(2) + "／格。",
     "只算 decode 段 " + DEC + " 格 → " + TPS_DEC.toFixed(2) + "／格，×" + TPS_X.toFixed(1) + "。"]
  ];
  var CAPS_M = [
    ["TTFT 从请求算到首 token：",
     "网络 " + NET + " + 排队 " + QUEUE + " + prefill " + PREFILL + " = " + TTFT + " 格。",
     "说成 prefill 就把这 " + (TTFT - PREFILL) + " 格漏了。"],
    ["TPOT 把 " + DEC + " 格摊到 " + NGAP + " 个间隔：",
     "平均 " + MEAN.toFixed(2) + " 格，看不见 4 格的尖刺。"],
    ["ITL 逐个量 " + NGAP + " 个间隔：",
     "1 个是 " + TAIL + " 格＝均值的 " + RATIO.toFixed(1) + " 倍。",
     "p99 看尾部，均值把它抹平。"],
    ["吞吐就是这段里的 token 数：",
     "整段 " + SPAN + " 格 → " + TPS_ALL.toFixed(2) + "／格，",
     "decode 段 " + DEC + " 格 → " + TPS_DEC.toFixed(2) + "／格（×" + TPS_X.toFixed(1) + "）。"]
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var mob, W, L, svg, X0, X1, cw, els, SEL = 0;

  function xc(c) { return X0 + c * cw; }

  /* approx text width; used only to space the band legend */
  function tw(s, size) {
    var w = 0, ch, n;
    for (n = 0; n < s.length; n++) {
      ch = s.charAt(n);
      w += /[\x00-\x7f]/.test(ch) ? size * 0.56 : size * 1.0;
    }
    return w;
  }

  function T(x, y, s, size, extra) {
    var o = extra || {}, t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function R(x, y, w, h, fill, op, stroke, sw) {
    var a = { x: x, y: y, width: Math.max(0.5, w), height: Math.max(0.5, h),
      fill: fill || "none" };
    if (stroke) { a.stroke = stroke; a["stroke-width"] = sw || 1; }
    if (op != null) a.opacity = op;
    var r = k.S("rect", a);
    svg.appendChild(r);
    return r;
  }

  function LN(x1, y1, x2, y2, stroke, sw, dash, op) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke || MUTE, "stroke-width": sw || 1 };
    if (dash) a["stroke-dasharray"] = dash;
    if (op != null) a.opacity = op;
    var l = k.S("line", a);
    svg.appendChild(l);
    return l;
  }

  function build() {
    els = { chips: [], parts: [], bars: [], tok: [], cap: [] };

    T(8, L.yT, "同一条输出流，四个指标量的是不同的段", L.tFs, { fill: INK, "font-weight": 700 });
    T(8, L.yS, mob
      ? "横轴＝时间（示意格）；8 个点＝token，下面的条＝相邻间隔。"
      : "横轴＝时间，单位是示意格；8 个点＝8 个输出 token，下面的条量它们的间隔。",
      L.sFs, { fill: MUTE });

    /* ---- four selectable instruments ---- */
    for (i = 0; i < 4; i++) {
      var cx = mob ? (i % 2 ? L.chipX1 : L.chipX0) : (L.chipX0 + i * (L.chipW + 8));
      var cy = mob ? (L.chipY + (i >= 2 ? L.chipGapY : 0)) : L.chipY;
      var box = R(cx, cy, L.chipW, L.chipH, "none", null, RULE, 1);
      var t1 = T(cx + 10, cy + 17, NAMES[i], L.chipFs, { fill: INK, "font-weight": 700 });
      var t2 = T(cx + 10, cy + 33, HINTS[i], L.subFs, { fill: MUTE });
      els.chips.push({ r: box, t1: t1, t2: t2, x: cx, y: cy });
    }

    /* ---- TTFT: the three cells before the first token ---- */
    var bA = LN(xc(0), L.yBr, xc(TTFT), L.yBr, BP, 1.4);
    var bA1 = LN(xc(0), L.yBr, xc(0), L.yBr + 5, BP, 1.2);
    var bA2 = LN(xc(TTFT), L.yBr, xc(TTFT), L.yBr + 5, BP, 1.2);
    var lA = T(xc(0) + 2, L.yBL, "TTFT " + TTFT + " 格（含排队与网络）", L.blFs,
      { fill: BP, "font-weight": 700 });
    els.bracketLines = [bA, bA1, bA2];
    els.bracketLab = lA;

    /* 网络 gets a hatch, so the three parts stay distinct with only one brown */
    var defs = k.S("defs", {});
    var pat = k.S("pattern", { id: "qcustom-t1q8-hatch", width: 5, height: 5,
      patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    pat.appendChild(k.S("rect", { width: 5, height: 5, fill: BROWN, "fill-opacity": 0.2 }));
    pat.appendChild(k.S("line", { x1: 0, y1: -1, x2: 0, y2: 6, stroke: BROWN, "stroke-opacity": 0.85, "stroke-width": 1.8 }));
    defs.appendChild(pat);
    svg.appendChild(defs);

    R(xc(0), L.yBand, xc(TTFT) - xc(0), L.bandH, "none", null, RULE, 1);
    els.parts.push(R(xc(0), L.yBand, xc(NET) - xc(0), L.bandH, "url(#qcustom-t1q8-hatch)", 1));
    els.parts.push(R(xc(NET), L.yBand, xc(NET + QUEUE) - xc(NET), L.bandH, BROWN, 0.85));
    els.parts.push(R(xc(TTFT - PREFILL), L.yBand, xc(TTFT) - xc(TTFT - PREFILL), L.bandH, BP, 0.92));

    /* legend carries the cell counts, so the band reads without a caption */
    var lx = X0, items = [["网络", NET], ["排队", QUEUE], ["prefill", PREFILL]];
    for (j = 0; j < items.length; j++) {
      R(lx, L.yLeg - 10, 10, 10, ["url(#qcustom-t1q8-hatch)", BROWN, BP][j], [1, 0.85, 0.92][j]);
      var lt = items[j][0] + " " + items[j][1] + " 格";
      T(lx + 14, L.yLeg, lt, L.legFs, { fill: MUTE });
      lx += 14 + tw(lt, L.legFs) + 15;
    }

    /* ---- decode span: token run region + boundary at the first token ---- */
    els.wash = R(xc(TTFT), L.yAx - 6, xc(SPAN) - xc(TTFT), 12, BP, 0.05);
    els.decLab = T(xc(TTFT) + 5, L.yDec, "首 token 之后：" + NGAP + " 个间隔、" + DEC + " 格", L.decFs,
      { fill: MUTE });
    LN(xc(TTFT), L.yBand + L.bandH, xc(TTFT), L.yBar, BP, 1, "3 3", 0.45);

    /* ---- time axis + tokens ---- */
    LN(xc(0), L.yAx, xc(SPAN), L.yAx, INK, 1.2, null, 0.55);
    LN(xc(0), L.yAx - 5, xc(0), L.yAx + 5, INK, 1.2);
    for (i = 0; i < NTOK; i++) {
      els.tok.push(k.S("circle", { cx: xc(TOK[i]), cy: L.yAx, r: L.tokR, fill: BP,
        opacity: i === 0 ? 1 : 0.85 }));
      svg.appendChild(els.tok[i]);
    }
    T(X0, L.yAxLab, "请求", L.axFs, { fill: MUTE });
    T(X1, L.yAxLab, "末 token", L.axFs, { "text-anchor": "end", fill: MUTE });

    /* ---- the 7 intervals as bars: ITL's distribution ---- */
    for (i = 0; i < NGAP; i++) {
      var mid = (TOK[i] + TOK[i + 1]) / 2;
      var h = GAPS[i] * L.barK;
      var isTail = i === TAIL_I;
      els.bars.push(R(xc(mid) - L.barW / 2, L.yBar - h, L.barW, h,
        isTail ? BROWN : BP, isTail ? 0.9 : 0.42));
    }

    /* mean level, drawn over the bars: what TPOT reports, what it hides */
    var meanY = L.yBar - MEAN * L.barK;
    els.mean = LN(xc(TTFT) - 6, meanY, xc(SPAN) + 6, meanY, BP, 1, "5 4", 0.85);
    els.meanLab = T(X0, L.meanLabY, "虚线＝均值 " + MEAN.toFixed(2) + " 格", L.labFs, { fill: BP, "font-weight": 600 });
    els.spikeLab = T(xc((TOK[TAIL_I] + TOK[TAIL_I + 1]) / 2), L.labY, "尖刺 " + TAIL + " 格", L.labFs,
      { "text-anchor": "middle", fill: BROWN, "font-weight": 700 });

    /* ---- 吞吐: two denominators for the same token count ---- */
    els.thru = [];
    var r1 = LN(xc(0), L.rul1, xc(SPAN), L.rul1, BP, 1.6);
    var r1a = LN(xc(0), L.rul1 - 4, xc(0), L.rul1 + 4, BP, 1.2);
    var r1b = LN(xc(SPAN), L.rul1 - 4, xc(SPAN), L.rul1 + 4, BP, 1.2);
    var r1l = T(X0, L.rul1 + 14, "整段 " + SPAN + " 格 → " + NTOK + " 个 token", L.rulFs,
      { fill: BP, "font-weight": 600 });
    var r2 = LN(xc(TTFT), L.rul2, xc(SPAN), L.rul2, BROWN, 1.6);
    var r2a = LN(xc(TTFT), L.rul2 - 4, xc(TTFT), L.rul2 + 4, BROWN, 1.2);
    var r2b = LN(xc(SPAN), L.rul2 - 4, xc(SPAN), L.rul2 + 4, BROWN, 1.2);
    var r2l = T(xc(TTFT) + 2, L.rul2 + 14, "只算 decode 段 " + DEC + " 格 → " + NTOK + " 个 token",
      L.rulFs, { fill: BROWN, "font-weight": 600 });
    els.thru = [r1, r1a, r1b, r1l, r2, r2a, r2b, r2l];

    /* ---- caption: what to notice in the selected view ---- */
    for (i = 0; i < 3; i++) {
      els.cap.push(T(8, L.capY + i * L.capLH, "", L.capFs, { fill: INK }));
    }

    /* ---- hit targets on top of every chip ---- */
    for (i = 0; i < 4; i++) {
      (function (idx) {
        var c = els.chips[idx];
        var hit = k.S("rect", { x: c.x, y: c.y, width: L.chipW, height: L.chipH,
          fill: "transparent" });
        hit.style.cursor = "pointer";
        hit.style.pointerEvents = "all";
        hit.setAttribute("tabindex", "0");
        hit.setAttribute("role", "button");
        hit.setAttribute("data-i", idx);
        hit.setAttribute("aria-label", NAMES[idx] + "：" + HINTS[idx] + "；点选或按 Enter 看它的量法");
        hit.addEventListener("click", function () { SEL = idx; update(); });
        hit.addEventListener("focus", function () { SEL = idx; update(); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault();
            SEL = idx;
            update();
          }
        });
        c.hit = hit;
        svg.appendChild(hit);
      })(i);
    }
  }

  function update() {
    var n, on;

    for (n = 0; n < 4; n++) {
      on = n === SEL;
      els.chips[n].r.style.stroke = on ? BP : RULE;
      els.chips[n].r.style.strokeWidth = on ? "1.6" : "1";
      els.chips[n].r.style.fill = on ? "var(--blueprint-tint, rgba(53,83,255,.08))" : "none";
      els.chips[n].t2.style.fill = on ? BP : MUTE;
      if (els.chips[n].hit) els.chips[n].hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    /* the pre-first-token band: bright only when TTFT is the instrument */
    var lit = [1, 0.85, 0.92], dim = [0.55, 0.47, 0.5];
    for (n = 0; n < els.parts.length; n++) {
      els.parts[n].setAttribute("opacity", String(SEL === 0 ? lit[n] : dim[n]));
    }
    for (n = 0; n < els.bracketLines.length; n++) {
      els.bracketLines[n].setAttribute("opacity", SEL === 0 ? "1" : "0.5");
    }
    els.bracketLab.setAttribute("opacity", SEL === 0 ? "1" : "0.85");

    /* tokens: context everywhere, full strength when the gaps are the subject */
    var tokOp = [0.45, 1, 1, 0.85][SEL];
    for (n = 0; n < els.tok.length; n++) els.tok[n].setAttribute("opacity", n === 0 ? 1 : tokOp);

    /* bars belong to ITL; they stay as faint context elsewhere */
    var barVis = SEL === 3 ? "none" : "";
    var barOp = [0.3, 0.6, 1, 0][SEL];
    for (n = 0; n < els.bars.length; n++) {
      els.bars[n].setAttribute("display", barVis);
      if (SEL !== 3) els.bars[n].setAttribute("opacity", String(barOp));
    }
    els.mean.setAttribute("display", SEL === 3 ? "none" : "");
    els.mean.setAttribute("opacity", String([0.3, 1, 0.5, 0][SEL]));
    els.meanLab.setAttribute("display", SEL === 3 ? "none" : "");
    els.meanLab.setAttribute("opacity", String([0.6, 1, 0.85, 0][SEL]));
    els.spikeLab.setAttribute("display", SEL === 3 ? "none" : "");
    els.spikeLab.setAttribute("opacity", String([0.35, 0.7, 1, 0][SEL]));
    els.decLab.setAttribute("opacity", String([0.85, 1, 1, 1][SEL]));
    els.wash.setAttribute("opacity", String([0.03, 0.12, 0.1, 0.1][SEL]));

    for (n = 0; n < els.thru.length; n++) {
      els.thru[n].setAttribute("display", SEL === 3 ? "" : "none");
    }

    /* caption: hand-broken lines for this width */
    var lines = (mob ? CAPS_M : CAPS_D)[SEL];
    for (n = 0; n < els.cap.length; n++) {
      if (n < lines.length) {
        els.cap[n].textContent = lines[n];
        els.cap[n].setAttribute("display", "");
      } else {
        els.cap[n].textContent = "";
        els.cap[n].setAttribute("display", "none");
      }
    }

    k.clearStats();
    k.addStat("选中", NAMES[SEL]);
    k.addStat("TTFT", TTFT + " 格（" + NET + "+" + QUEUE + "+" + PREFILL + "）");
    k.addStat("TPOT", MEAN.toFixed(2) + " 格／间隔（" + DEC + "÷" + NGAP + "）");
    k.addStat("ITL 尾部", TAIL + " 格＝均值的 " + RATIO.toFixed(1) + "×");
    k.addStat("吞吐", TPS_ALL.toFixed(2) + " ／ " + TPS_DEC.toFixed(2) + " token 每格");
  }

  function init() {
    mob = window.innerWidth <= 640;
    W = mob ? 360 : 720;

    L = mob ? {
      H: 408, X0: 28, X1: 340,
      yT: 26, tFs: 16, yS: 46, sFs: 11.5,
      chipY: 58, chipGapY: 46, chipX0: 10, chipX1: 184, chipW: 166, chipH: 42,
      chipFs: 13, subFs: 11,
      yBL: 164, blFs: 11.5, yBr: 170,
      yBand: 178, bandH: 17,
      yLeg: 211, legFs: 11,
      yDec: 230, decFs: 11,
      yAx: 240, tokR: 3.6,
      yAxLab: 255, axFs: 11,
      yBar: 292, barK: 9, barW: 9,
      labFs: 11, labY: 308, meanLabY: 322,
      rul1: 262, rul2: 282, rulFs: 11,
      capY: 340, capFs: 12.5, capLH: 18
    } : {
      H: 352, X0: 58, X1: 694,
      yT: 28, tFs: 17, yS: 48, sFs: 12.5,
      chipY: 62, chipGapY: 0, chipX0: 16, chipX1: 0, chipW: 166, chipH: 44,
      chipFs: 13.5, subFs: 11,
      yBL: 126, blFs: 12, yBr: 132,
      yBand: 140, bandH: 16,
      yLeg: 172, legFs: 11,
      yDec: 192, decFs: 11,
      yAx: 202, tokR: 4.2,
      yAxLab: 216, axFs: 11,
      yBar: 250, barK: 8, barW: 10,
      labFs: 11.5, labY: 266, meanLabY: 266,
      rul1: 222, rul2: 246, rulFs: 11,
      capY: 292, capFs: 13, capLH: 18
    };

    X0 = L.X0; X1 = L.X1; cw = (X1 - X0) / SPAN;

    svg = k.svgBox("一条输出流上的四个测量点：TTFT、TPOT、ITL 与吞吐");
    svg.setAttribute("role", "group");
    svg.setAttribute("viewBox", "0 0 " + W + " " + L.H);
    svg.setAttribute("aria-label",
      "一条输出流：请求后 " + TTFT + " 格出现首 token（网络 " + NET + "、排队 " + QUEUE +
      "、prefill " + PREFILL + "），之后 " + NTOK + " 个 token 的 " + NGAP +
      " 个间隔平均 " + MEAN.toFixed(2) + " 格、最大 " + TAIL + " 格；吞吐按整段 " +
      TPS_ALL.toFixed(2) + "、只算 decode 段 " + TPS_DEC.toFixed(2) +
      " token 每格。点选指标看各自的量法。");

    build();
    k.show(svg);
    update();
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点一个指标（或 Tab 后按 Enter）：同一串 token，四个指标量的不是同一件事。";
  k.note.textContent = "格是示意时间单位，不是任何机器的实测毫秒；网络 1 格、排队 2 格、prefill 3 格，" +
    "以及 8 个 token 的间隔，都是这张图的设定，图上所有数字（TTFT、TPOT、倍数、吞吐）由它们算出。" +
    "同一速度下输出越长 token/s 越好看，所以 token/s 要跟输出长度一起报；goodput 还得先有 SLO 线，这张图不报。";

  init();

  window.addEventListener("resize", function () {
    var m = window.innerWidth <= 640;
    if (m !== mob) init();
  });
};
