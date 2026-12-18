/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 5D parallelism topology placement (NVLink intra-node vs inter-node) paired with exact
 *   pipeline bubble curve (p-1)/(m+p-1) for p=4 stages, grounded strictly in knowledge/full/t1.json["t1q6"].
 * - Zero invented network bandwidth numbers: encodes exact communication primitives & topology rules.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var PARS = [
    {
      id: "tp", name: "TP 張量並行", mobName: "TP",
      cuts: "切每層權重矩陣", comm: "每層 2 次 all-reduce（啟用量級）",
      topo: "僅限單機 NVLink 內（≤8 卡）", crossNode: false,
      failD: "嚴禁跨節點走乙太網：頻繁 all-reduce 直接吃掉大部分時間，加卡反而變慢。",
      failM: ["每層 2 次 all-reduce 通訊極大，", "必須留在單機 NVLink（≤8 卡）。"]
    },
    {
      id: "pp", name: "PP 流水線並行", mobName: "PP",
      cuts: "按層切分階段流水", comm: "僅階段邊界傳點對點啟用",
      topo: "適合跨節點（代價：流水氣泡）", crossNode: true,
      failD: "氣泡比例 (p−1)/(m+p−1)：微批 m 太少時利用率極低（p=4, m=4 氣泡 42.9%），靠增微批或 interleaved 1F1B 壓低。",
      failM: ["僅階段邊界傳啟用可跨機；", "微批越多氣泡越小（見下曲線）。"]
    },
    {
      id: "dp", name: "DP / ZeRO", mobName: "DP/ZeRO",
      cuts: "切資料批（ZeRO 切狀態）", comm: "步末梯度歸約（ZeRO-3 加前向 all-gather）",
      topo: "最外層跨機擴吞吐", crossNode: true,
      failD: "ZeRO-1 切最佳化器、ZeRO-2 再切梯度、ZeRO-3 再切引數（僅 ZeRO-3 每層 all-gather）；規模超臨界點同步蓋過計算。",
      failM: ["ZeRO-1/2/3 逐級省視訊記憶體，", "僅 ZeRO-3 產生每層 all-gather。"]
    },
    {
      id: "sp", name: "SP / CP 序列並行", mobName: "SP/CP",
      cuts: "切序列維啟用/注意力", comm: "SP 複用 TP 通訊；CP 環傳 KV",
      topo: "SP 隨 TP 機內；CP 可跨機", crossNode: true,
      failD: "SP 切 LayerNorm/dropout 啟用省視訊記憶體；超長上下文須靠 CP / Ring Attention 切整段序列與注意力計算。",
      failM: ["SP 省 LayerNorm 啟用視訊記憶體；", "超長上下文用 CP 切整段注意力。"]
    },
    {
      id: "ep", name: "EP 專家並行", mobName: "EP (MoE)",
      cuts: "切 MoE 專家權重", comm: "按路由做 all-to-all 分發",
      topo: "優先高速域內（控負載不均）", crossNode: false,
      failD: "專為 MoE 設計：每加一種並行維度都須重算通訊預算與負載均衡，否則單熱點專家拖慢全組。",
      failM: ["切 MoE 專家走 all-to-all，", "須與 TP/PP 重算通訊與負載預算。"]
    }
  ];

  var P_STAGES = 4;
  var MS = [2, 4, 8, 16, 32];
  function bubblePct(m) { return ((P_STAGES - 1) / (m + P_STAGES - 1)) * 100; }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // default: PP (pairs directly with the live bubble curve below)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點五種並行維度（或 Tab 後按方向鍵）：通訊量決定拓撲位置（機內 TP → 跨機 PP → 最外層 DP），下圖為精確 PP 氣泡公式。";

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
    var H = mob ? 512 : 450;

    svg = k.svgBox("五維並行拓撲與通訊約束：節點內 TP → 節點間 PP → 最外層 DP");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "5D 並行拓撲與 PP 氣泡圖：展示 TP、PP、DP/ZeRO、SP/CP、EP 的切分物件、通訊原語與跨機邊界，並繪出 p=4 時 PP 氣泡佔比隨微批數 m 的精確曲線。");

    if (mob) {
      T(12, 24, "通訊量決定並行拓撲層級：", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "機內 TP → 跨機 PP → 最外層 DP", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點並行維度看通訊約束；下圖為 PP 氣泡公式", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "通訊量決定並行拓撲：節點內 TP → 節點間 PP → 最外層 DP（按需疊加 CP/EP）", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "點五種並行檢視切分物件與通訊原語；下方定量曲線為 PP 氣泡精確公式 (p−1)/(m+p−1)（設 p=4 階段）", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 10;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 4) / 5;

    for (var i = 0; i < PARS.length; i++) {
      var pr = PARS[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, pr.mobName, mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, pr.crossNode ? "可跨機" : "機內優", 11.5, {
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
      hit.setAttribute("data-par", pr.id);
      hit.setAttribute("aria-label", pr.name + "：" + pr.cuts + "，" + pr.topo);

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
            e.preventDefault(); select(Math.min(PARS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(PARS.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Static quantitative chart (bottom half): PP bubble % = (p-1)/(m+p-1) for p=4 across m = 2..32 */
    var axX0 = mob ? 48 : 74;
    var axX1 = mob ? 344 : 684;
    var axY0 = mob ? 236 : 216;
    var axY1 = mob ? 364 : 332;
    function bX(idx) { return axX0 + (idx / (MS.length - 1)) * (axX1 - axX0); }
    function bY(pct) { return axY1 - (pct / 70) * (axY1 - axY0); }

    T(mob ? 12 : 16, axY0 - 12,
      mob ? "PP 氣泡 = (p−1)/(m+p−1)（p=4，按微批 m 實算）" : "PP 流水氣泡佔比 = (p−1)/(m+p−1)（p=4 階段，按微批數 m 實算）",
      mob ? 11.5 : 12, { fill: INK, "font-weight": 700 });
    var yTks = [0, 20, 40, 60];
    for (var yi = 0; yi < yTks.length; yi++) {
      var yy = bY(yTks[yi]);
      LN(axX0, yy, axX1, yy, { stroke: yTks[yi] === 0 ? INK : RULE, "stroke-width": yTks[yi] === 0 ? 1.3 : 1 });
      T(axX0 - 8, yy + 4, yTks[yi] + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    }
    LN(axX0, axY0, axX0, axY1, { stroke: INK, "stroke-width": 1.2 });

    var pts = [];
    for (var mi = 0; mi < MS.length; mi++) {
      var pct = bubblePct(MS[mi]);
      var px = bX(mi), py = bY(pct);
      pts.push(px.toFixed(1) + "," + py.toFixed(1));
      LN(px, axY1, px, axY1 + 4, { stroke: INK, "stroke-width": 1 });
      T(px, axY1 + 17, "m=" + MS[mi], 11.5, {
        "text-anchor": mi === MS.length - 1 ? "end" : (mi === 0 ? "start" : "middle"), fill: MUTE
      });
    }
    svg.appendChild(k.S("polyline", { points: pts.join(" "), fill: "none", stroke: BP, "stroke-width": 2.2 }));
    for (var m2 = 0; m2 < MS.length; m2++) {
      var pct2 = bubblePct(MS[m2]);
      var px2 = bX(m2), py2 = bY(pct2);
      var hi = m2 === 1 || m2 === 3;
      svg.appendChild(k.S("circle", { cx: px2, cy: py2, r: hi ? 4.8 : 3.5, fill: m2 === 1 ? BROWN : BP }));
      if (!mob || m2 !== 2) {
        T(px2, py2 - 9, pct2.toFixed(1) + "%", 11.5, {
          "text-anchor": m2 === MS.length - 1 ? "end" : (m2 === 0 ? "start" : "middle"),
          fill: m2 === 1 ? BROWN : BP, "font-weight": hi ? 700 : 500
        });
      }
    }

    /* Dynamic active-parallelism spec banner between chips and curve */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = axY1 + (mob ? 44 : 42);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "組合順序：先機內 TP 裝下單層 → 跨機 PP → 最外層 DP。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "組合原則：先用機內 TP 讓單層放得下，再跨機 PP 鋪開層數，最外層 DP 擴吞吐；超長上下文加 CP，MoE 加 EP。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(PARS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var pr = PARS[sel];
    var colMain = pr.crossNode ? BP : BROWN;

    for (var i = 0; i < PARS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (PARS[i].crossNode ? BP : BROWN) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (PARS[i].crossNode ? "rgba(53,83,255,.08)" : "rgba(138,90,43,.09)") : "none";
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

    var xL = mob ? 10 : 16;
    var wBox = mob ? 340 : 688;
    var yBox = mob ? 136 : 122;
    var hBox = mob ? 72 : 66;

    dg.appendChild(k.S("rect", {
      x: xL, y: yBox, width: wBox, height: hBox, rx: 4,
      fill: pr.crossNode ? "rgba(53,83,255,.06)" : "rgba(138,90,43,.08)",
      stroke: colMain, "stroke-width": 1.4
    }));
    dt(xL + 10, yBox + 20, pr.name + " · " + pr.cuts, 12.5, { fill: colMain, "font-weight": 700 });
    dt(xL + wBox - 10, yBox + 20, pr.crossNode ? "可跨節點" : "限高速互聯域內", 11.5, {
      "text-anchor": "end", fill: colMain, "font-weight": 700
    });
    if (mob) {
      dt(xL + 10, yBox + 41, "通訊：" + pr.comm, 11.5, { fill: INK });
      dt(xL + 10, yBox + 60, "拓撲：" + pr.topo, 11.5, { fill: MUTE });
    } else {
      dt(xL + 10, yBox + 47, "通訊原語：" + pr.comm + "   |   推薦位置：" + pr.topo, 12, { fill: INK });
    }

    if (mob) {
      els.read[0].textContent = pr.name + "（" + (pr.crossNode ? "可跨機" : "機內優") + "）";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = pr.failM[0];
      els.read[2].textContent = pr.failM[1];
    } else {
      els.read[0].textContent =
        "選中 " + pr.name + "：" + pr.topo + "（PP 參考：p=4 時 m=4 氣泡 " + bubblePct(4).toFixed(1) + "% → m=16 降至 " + bubblePct(16).toFixed(1) + "%）";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = pr.failD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("選中並行", pr.name);
    k.addStat("切分物件", pr.cuts);
    k.addStat("跨節點可行性", pr.topo);
    k.addStat("PP 氣泡參考 (p=4)", "m=4: " + bubblePct(4).toFixed(1) + "% → m=16: " + bubblePct(16).toFixed(1) + "%");
  }

  k.note.textContent = "拓撲邊界取自正文通訊原語分析；下方 PP 氣泡曲線由公式 (p−1)/(m+p−1)（p=4）精確算出，interleaved 1F1B 可用更多通訊進一步壓低氣泡。";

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
