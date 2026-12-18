/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Cascaded vs Native S2S vs Hybrid Voice Architecture Structural Matrix
 *   grounded strictly in knowledge/full/t7.json["t7q4"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  /* Structural comparison directly from knowledge/full/t7.json["t7q4"]:
     Cascaded (ASR -> text -> LLM -> text -> TTS) vs Native S2S (audio tokens -> audio tokens)
     vs Hybrid (native frontend -> text bottleneck -> streaming TTS).
     Every count (hops, text boundaries, attachable hooks, prosody support) is computed from these structures. */
  var ROUTES = [
    {
      id: "cascade",
      name: "級聯式",
      mobName: "級聯式（ASR+LLM+TTS）",
      hops: 3,
      textCuts: 2,
      hooks: [true, true, true],     // [轉寫審計, 合規過濾, 檢索/工具]
      prosody: false,
      overlap: false,
      annD: "2 處文字中間態：審計、過濾、檢索與工具都能掛上，但語氣與副語言在此丟失。",
      annM: ["2 處文字中間態：掛鉤齊全，", "但語氣與韻律在此丟失。"],
      failD: "典型失敗：ASR 聽錯同音詞或專名，LLM 把錯詞當事實合理化放大。",
      failM: ["失敗：ASR 聽錯專名後，", "LLM 合理化輸出自信錯答。"]
    },
    {
      id: "s2s",
      name: "原生 S2S",
      mobName: "原生 S2S（音訊→音訊）",
      hops: 1,
      textCuts: 0,
      hooks: [false, false, false],
      prosody: true,
      overlap: true,
      annD: "0 處文字邊界：保留韻律、情緒與全雙工重疊，但難插審計/工具，且難定位錯在哪一段。",
      annM: ["0 處文字邊界：保留韻律與重疊，", "難插審計/工具，音訊 token 更貴。"],
      failD: "典型失敗：無法審計與引用、幻覺出未說過的話；訓練資料稀缺、音訊 token 成本高。",
      failM: ["失敗：無法審計與引用，", "出錯難分聽錯、想錯還是說錯。"]
    },
    {
      id: "hybrid",
      name: "混合路線",
      mobName: "混合路線（原生前端+文字層）",
      hops: 2,
      textCuts: 1,
      hooks: [true, true, true],
      prosody: true,
      overlap: false,
      annD: "1 處文字瓶頸：前端用原生模型保留韻律與輪次，文字側掛工具與安全層，再由流式 TTS 合成。",
      annM: ["1 處文字瓶頸：前端留韻律，", "文字側掛工具與安全，再流式 TTS。"],
      failD: "工程取捨：兼顧體驗與可控性，介面上必須嚴格維護文字與音訊的時間對齊。",
      failM: ["取捨：兼顧體驗與可控性，", "需維護文字與音訊介面對齊。"]
    }
  ];

  var CAP_NAMES = ["轉寫審計", "安全過濾", "檢索與工具", "韻律 / 副語言"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一條路線（或 Tab 後按方向鍵）：對比文字中間態數量、可掛工程能力與副語言保留。";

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

  function hookCount(r) {
    var c = 0;
    for (var i = 0; i < r.hooks.length; i++) if (r.hooks[i]) c++;
    return c;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 444;

    svg = k.svgBox("級聯式 vs 原生 S2S：文字中間態決定可控性與韻律取捨");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "語音架構對比：級聯式有 3 段與 2 處文字中間態，可掛審計、安全與工具但丟韻律；原生 S2S 單段端到端保留韻律但無文字邊界；混合路線保留 1 處文字瓶頸。");

    if (mob) {
      T(12, 24, "文字中間態是核心分水嶺：", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "換來 3 項可控性，丟掉韻律", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "點任一路線，看序列段數與可掛能力", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "文字中間態是核心分水嶺：換來 3 項可控性，丟掉韻律", 18, { fill: INK, "font-weight": 700 });
      T(16, 50, "同一條“音訊入 → 音訊出”通道；◆ 標記文字邊界，點路線切換對照", 12.5, { fill: MUTE });
    }

    els = { lanes: [], caps: [], annLine: null, ann: [], fail: [] };

    if (!mob) {
      /* desktop aligned I/O columns */
      T(46, 76, "輸入", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(674, 76, "輸出", 11.5, { "text-anchor": "middle", fill: MUTE });
      R(16, 86, 60, 192, { fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1, rx: 3 });
      T(46, 178, "音訊", 12.5, { "text-anchor": "middle", fill: INK, "font-weight": 700 });
      T(46, 196, "輸入", 11.5, { "text-anchor": "middle", fill: MUTE });
      R(644, 86, 60, 192, { fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1, rx: 3 });
      T(674, 178, "音訊", 12.5, { "text-anchor": "middle", fill: INK, "font-weight": 700 });
      T(674, 196, "輸出", 11.5, { "text-anchor": "middle", fill: MUTE });

      var laneYs = [88, 156, 224];
      var laneH = 54;
      var px0 = 92, px1 = 628;

      for (var ri = 0; ri < ROUTES.length; ri++) {
        var r = ROUTES[ri];
        var ly = laneYs[ri];
        var midY = ly + laneH / 2;

        var bg = R(px0, ly, px1 - px0, laneH, {
          fill: "var(--bg)", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
        });
        /* I/O connectors */
        LN(76, midY, px0, midY, { stroke: MUTE, "stroke-width": 1.1 });
        LN(px1, midY, 644, midY, { stroke: MUTE, "stroke-width": 1.1 });

        /* route left label inside lane */
        var nameT = T(px0 + 12, midY - 4, r.name, 13, { fill: INK, "font-weight": 700 });
        var metaT = T(px0 + 12, midY + 14, r.hops + " 段 · " + r.textCuts + " 邊界", 11, { fill: MUTE });

        var nodes = [], cuts = [];
        var fx0 = px0 + 104, fx1 = px1 - 12;

        if (ri === 0) {
          /* Cascaded: ASR -> ◆文字 -> LLM -> ◆文字 -> TTS */
          var segs0 = [
            { x: fx0, w: 72, t: "ASR", cut: false },
            { x: fx0 + 82, w: 68, t: "◆ 文字", cut: true },
            { x: fx0 + 160, w: 86, t: "LLM", cut: false },
            { x: fx0 + 256, w: 68, t: "◆ 文字", cut: true },
            { x: fx0 + 334, w: 86, t: "TTS", cut: false }
          ];
          for (var s0 = 0; s0 < segs0.length; s0++) {
            var sg = segs0[s0];
            var nr = R(sg.x, ly + 11, sg.w, 32, {
              fill: sg.cut ? "var(--svg-tint-brown)" : "var(--bg-surface)",
              stroke: sg.cut ? BROWN : RULE,
              "stroke-width": sg.cut ? 1.4 : 1.1,
              "stroke-dasharray": sg.cut ? "3 2" : "none",
              rx: 3, "pointer-events": "none"
            });
            var nt = T(sg.x + sg.w / 2, midY + 4, sg.t, 12, {
              "text-anchor": "middle", fill: sg.cut ? BROWN : INK, "font-weight": 700
            });
            if (sg.cut) cuts.push({ r: nr, t: nt, cx: sg.x + sg.w / 2, bot: ly + 43 });
            else nodes.push({ r: nr, t: nt });
            if (s0 < segs0.length - 1) {
              LN(sg.x + sg.w, midY, segs0[s0 + 1].x, midY, { stroke: MUTE, "stroke-width": 1.1 });
            }
          }
        } else if (ri === 1) {
          /* Native S2S: single end-to-end span */
          var s2r = R(fx0, ly + 11, fx1 - fx0, 32, {
            fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1.1, rx: 3, "pointer-events": "none"
          });
          var s2t = T((fx0 + fx1) / 2, midY + 4, "端到端 SpeechLLM（音訊 token → 音訊 token，無文字切口）", 12, {
            "text-anchor": "middle", fill: INK, "font-weight": 700
          });
          nodes.push({ r: s2r, t: s2t });
        } else {
          /* Hybrid: Native frontend -> ◆文字瓶頸 -> Streaming TTS */
          var segs2 = [
            { x: fx0, w: 174, t: "原生語義前端（留韻律）", cut: false },
            { x: fx0 + 186, w: 98, t: "◆ 文字瓶頸", cut: true },
            { x: fx0 + 296, w: 124, t: "流式 TTS", cut: false }
          ];
          for (var s2 = 0; s2 < segs2.length; s2++) {
            var sg2 = segs2[s2];
            var nr2 = R(sg2.x, ly + 11, sg2.w, 32, {
              fill: sg2.cut ? "var(--svg-tint-brown)" : "var(--bg-surface)",
              stroke: sg2.cut ? BROWN : RULE,
              "stroke-width": sg2.cut ? 1.4 : 1.1,
              "stroke-dasharray": sg2.cut ? "3 2" : "none",
              rx: 3, "pointer-events": "none"
            });
            var nt2 = T(sg2.x + sg2.w / 2, midY + 4, sg2.t, 12, {
              "text-anchor": "middle", fill: sg2.cut ? BROWN : INK, "font-weight": 700
            });
            if (sg2.cut) cuts.push({ r: nr2, t: nt2, cx: sg2.x + sg2.w / 2, bot: ly + 43 });
            else nodes.push({ r: nr2, t: nt2 });
            if (s2 < segs2.length - 1) {
              LN(sg2.x + sg2.w, midY, segs2[s2 + 1].x, midY, { stroke: MUTE, "stroke-width": 1.1 });
            }
          }
        }

        var ring = R(px0 - 2, ly - 2, px1 - px0 + 4, laneH + 4, {
          fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
          rx: 5, display: "none", "pointer-events": "none"
        });
        var hit = R(px0, ly, px1 - px0, laneH, {
          fill: "transparent", "pointer-events": "all", cursor: "pointer"
        });
        hit.setAttribute("tabindex", "0");
        hit.setAttribute("role", "button");
        hit.setAttribute("data-route", String(ri));
        hit.setAttribute("aria-label",
          r.name + "：" + r.hops + " 段序列，" + r.textCuts + " 處文字邊界，可掛 " + hookCount(r) + "/3 項工程能力");

        bindLane(hit, ri, ring);
        els.lanes.push({ bg: bg, nameT: nameT, metaT: metaT, nodes: nodes, cuts: cuts, hit: hit });
      }

      /* capability comparison strip (4 aligned slots along one baseline) */
      LN(16, 304, 704, 304, { stroke: RULE, "stroke-width": 1 });
      T(16, 326, "結構能力對照：", 12, { fill: MUTE, "font-weight": 600 });
      var capX0 = 122, capW = 144;
      for (var ci = 0; ci < 4; ci++) {
        var cx = capX0 + ci * capW;
        var dot = k.S("circle", { cx: cx + 6, cy: 322, r: 5, fill: BP, "pointer-events": "none" });
        svg.appendChild(dot);
        var clab = T(cx + 18, 326, CAP_NAMES[ci], 12.5, { fill: INK, "font-weight": 700 });
        var cval = T(cx + 18, 344, "", 11.5, { fill: BP });
        els.caps.push({ dot: dot, lab: clab, val: cval });
      }

      /* pointed annotation & failure mode readout */
      els.ann.push(T(16, 380, "", 13, { fill: BP, "font-weight": 700 }));
      els.fail.push(T(16, 404, "", 12.5, { fill: INK }));
      T(16, 428, "選型判斷：要留轉寫證據與接工具選級聯或混合；重陪伴、情緒與低延遲對話選原生 S2S。", 11.5, { fill: MUTE });
    } else {
      /* mobile 360 x 506 */
      var mYs = [84, 158, 232];
      var mH = 64;
      var flowTxts = [
        "ASR → ◆文字 → LLM → ◆文字 → TTS",
        "音訊 token → 端到端 SpeechLLM → 音訊",
        "原生語義前端 → ◆文字瓶頸 → 流式 TTS"
      ];
      for (var mi = 0; mi < ROUTES.length; mi++) {
        var mr = ROUTES[mi];
        var my = mYs[mi];
        var mbg = R(10, my, 340, mH, {
          fill: "var(--bg)", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
        });
        var mn = T(20, my + 22, mr.mobName, 13, { fill: INK, "font-weight": 700 });
        var mm = T(340, my + 22, mr.hops + " 段 · " + mr.textCuts + " 邊界", 11.5, {
          "text-anchor": "end", fill: MUTE
        });
        var mf = T(20, my + 46, flowTxts[mi], 11.5, { fill: INK });
        var mring = R(8, my - 2, 344, mH + 4, {
          fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
          rx: 5, display: "none", "pointer-events": "none"
        });
        var mhit = R(10, my, 340, mH, {
          fill: "transparent", "pointer-events": "all", cursor: "pointer"
        });
        mhit.setAttribute("tabindex", "0");
        mhit.setAttribute("role", "button");
        mhit.setAttribute("data-route", String(mi));
        mhit.setAttribute("aria-label",
          mr.name + "：" + mr.hops + " 段，" + mr.textCuts + " 處文字邊界，可掛 " + hookCount(mr) + "/3 項工程能力");

        bindLane(mhit, mi, mring);
        els.lanes.push({ bg: mbg, nameT: mn, metaT: mm, flowT: mf, nodes: [], cuts: [], hit: mhit });
      }

      /* 2x2 capability grid */
      LN(10, 310, 350, 310, { stroke: RULE, "stroke-width": 1 });
      for (var mc = 0; mc < 4; mc++) {
        var col = mc % 2, row = Math.floor(mc / 2);
        var mcx = 16 + col * 172;
        var mcy = 334 + row * 34;
        var mdot = k.S("circle", { cx: mcx + 5, cy: mcy - 4, r: 4.5, fill: BP, "pointer-events": "none" });
        svg.appendChild(mdot);
        var mcl = T(mcx + 15, mcy, CAP_NAMES[mc], 12, { fill: INK, "font-weight": 700 });
        var mcv = T(mcx + 15, mcy + 16, "", 11.5, { fill: BP });
        els.caps.push({ dot: mdot, lab: mcl, val: mcv });
      }

      /* annotation & failure mode lines */
      els.ann.push(T(12, 412, "", 12.5, { fill: BP, "font-weight": 700 }));
      els.ann.push(T(12, 431, "", 12.5, { fill: BP, "font-weight": 700 }));
      els.fail.push(T(12, 456, "", 12, { fill: INK }));
      els.fail.push(T(12, 476, "", 12, { fill: MUTE }));
    }

    k.show(svg);
    update();
  }

  function bindLane(hit, idx, ring) {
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
        e.preventDefault(); select(Math.min(ROUTES.length - 1, idx + 1), true);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault(); select(Math.max(0, idx - 1), true);
      } else if (e.key === "Home") {
        e.preventDefault(); select(0, true);
      } else if (e.key === "End") {
        e.preventDefault(); select(ROUTES.length - 1, true);
      }
    });
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(ROUTES.length - 1, idx));
    update();
    if (moveFocus && els.lanes[sel] && els.lanes[sel].hit) {
      els.lanes[sel].hit.focus();
    }
  }

  function update() {
    var r = ROUTES[sel];
    var hc = hookCount(r);

    for (var i = 0; i < ROUTES.length; i++) {
      var l = els.lanes[i];
      var on = i === sel;
      l.bg.style.stroke = on ? BP : RULE;
      l.bg.setAttribute("stroke-width", on ? "1.8" : "1");
      l.bg.style.fill = on ? "var(--svg-tint-blue)" : "var(--bg)";
      l.nameT.style.fill = on ? BP : INK;
      l.metaT.style.fill = on ? INK : MUTE;
      if (l.flowT) l.flowT.style.fill = on ? INK : MUTE;
      l.hit.setAttribute("aria-pressed", on ? "true" : "false");

      for (var n = 0; n < l.nodes.length; n++) {
        l.nodes[n].r.style.stroke = on ? BP : RULE;
        l.nodes[n].r.style.fill = on ? "var(--svg-tint-blue)" : "var(--bg-surface)";
        l.nodes[n].t.style.fill = on ? INK : MUTE;
      }
      for (var c = 0; c < l.cuts.length; c++) {
        l.cuts[c].r.style.stroke = on ? BROWN : RULE;
        l.cuts[c].r.style.fill = on ? "var(--svg-tint-brown-hi)" : "var(--bg-surface)";
        l.cuts[c].t.style.fill = on ? BROWN : MUTE;
      }
    }

    var flags = [r.hooks[0], r.hooks[1], r.hooks[2], r.prosody];
    var texts = [
      r.hooks[0] ? "✓ 可存轉寫" : "✗ 無文字日誌",
      r.hooks[1] ? "✓ 文字側把關" : "✗ 難中途攔截",
      r.hooks[2] ? "✓ 可接 RAG/工具" : "✗ 難插工具呼叫",
      r.prosody ? (r.overlap ? "✓ 韻律 + 重疊" : "✓ 前端留韻律") : "✗ 轉寫丟失語氣"
    ];

    for (var ci = 0; ci < 4; ci++) {
      var ok = flags[ci];
      var col = ok ? (ci === 3 ? BROWN : BP) : MUTE;
      els.caps[ci].dot.style.fill = ok ? col : "none";
      els.caps[ci].dot.style.stroke = col;
      els.caps[ci].dot.setAttribute("stroke-width", ok ? "0" : "1.4");
      els.caps[ci].lab.style.fill = ok ? INK : MUTE;
      els.caps[ci].val.textContent = texts[ci];
      els.caps[ci].val.style.fill = col;
    }

    if (mob) {
      els.ann[0].textContent = r.annM[0];
      els.ann[1].textContent = r.annM[1];
      els.fail[0].textContent = r.failM[0];
      els.fail[1].textContent = r.failM[1];
    } else {
      els.ann[0].textContent = r.annD;
      els.fail[0].textContent = r.failD;
    }

    k.clearStats();
    k.addStat("選中路線", r.name);
    k.addStat("序列段數 / 文字邊界", r.hops + " 段 / " + r.textCuts + " 處");
    k.addStat("工程掛鉤（審計/安全/工具）", hc + " / 3 項");
    k.addStat("副語言保留", r.prosody ? (r.overlap ? "韻律 + 全雙工重疊" : "前端保留韻律") : "丟失（僅留文字）");
  }

  k.note.textContent = "圖中段數與邊界為架構結構計數，不代表實測延遲或價格。全雙工原生 S2S 才能保留重疊說話，回合制 S2S 仍會丟重疊；企業場景若需留證據、合規審計與工具呼叫，通常選級聯或混合路線。";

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
