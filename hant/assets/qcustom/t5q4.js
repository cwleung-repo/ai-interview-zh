/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Benchmark Mean vs Production Traffic Subgroup Divergence (Simpson-style slice masking)
 *   grounded strictly in knowledge/full/t5.json["t5q4"] (先排除非品質因素 / 分群看退化 / 基準不代表流量).
 * - Exact weighted average calculation from disclosed schematic slice shares & deltas (示意):
 *   Benchmark mean = +6.0 pp, while Production weighted net = sum(w_i * delta_i) = -4.1 pp.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  // Disclosed schematic slices (示意：流量佔比和為 100%)
  var SLICES = [
    {
      name: "學術推理（公開基準重）", mobName: "學術推理",
      share: 0.10, benchW: 0.55, delta: +12.0,
      causeD: "公開基準佔比極高、題目乾淨；此切片大漲把總平均分拉紅，但僅佔真實流量 10%。",
      causeM: ["公開基準權重高，拉昇均值，", "但僅佔線上真實流量 10%。"]
    },
    {
      name: "中文標準問答", mobName: "中文常規",
      share: 0.45, benchW: 0.35, delta: +1.0,
      causeD: "主力常規請求略有微漲，但被回答變囉嗦（刷評委分代理目標）部分抵消。",
      causeM: ["常規流量微漲 +1pp，", "若刷長度代理目標反而降體驗。"]
    },
    {
      name: "多語 / 口語髒流量", mobName: "多語長尾",
      share: 0.30, benchW: 0.10, delta: -9.0,
      causeD: "真實流量短、帶錯字與跨語種；公開基準幾乎未覆蓋，分群報表一拆立刻露餡。",
      causeM: ["口語錯字與多語長尾暴跌 -9pp，", "公開基準幾乎不覆蓋此分佈。"]
    },
    {
      name: "前端渲染 / 延遲故障", mobName: "延遲與渲染",
      share: 0.15, benchW: 0.00, delta: -14.0,
      causeD: "格式變更致前端解析失敗、流式卡頓或引用消失；基準完全測不到，先排非品質因素。",
      causeM: ["流式卡頓或格式破壞前端解析，", "基準測不到，必須最先排查。"]
    }
  ];

  var cur = 3; // start on non-quality/rendering slice to highlight first troubleshooting step
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選不同流量切片，看為什麼公開基準均值上漲而線上使用者體感反而變差（示意）。";

  function weightedDelta(field) {
    var s = 0;
    SLICES.forEach(function (x) { s += x[field] * x.delta; });
    return s;
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var sl = SLICES[cur];
    var benchNet = weightedDelta("benchW");
    var prodNet = weightedDelta("share");
    var hurtShare = SLICES.filter(function (x) { return x.delta < 0; }).reduce(function (a, b) { return a + b.share; }, 0);

    var svg = k.svgBox("基準漲但體感變差：整體均值掩蓋分群退化（示意）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "公開基準與線上流量分群變化對比互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "均值漲 vs 體感跌：分群拆解（示意）" : "基準分漲但體感變差：公開基準權重 vs 線上真實流量分群（示意）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "按佔比加權實算：基準 +6.0 vs 線上 -4.1" : "同一版模型在不同切片漲跌相反：按權重實算公開基準 +" + benchNet.toFixed(1) + " pp，線上流量 " + prodNet.toFixed(1) + " pp", 11.5, { fill: MUTE }));

    // Top summary comparison strip (2 cards: Benchmark Avg vs Prod Weighted)
    var topY = 54, topH = 50, cardGap = 10;
    var cardW = (W - padX * 2 - cardGap) / 2;
    svg.appendChild(k.S("rect", { x: padX, y: topY, width: cardW, height: topH, rx: 7, fill: "var(--svg-tint-blue)", stroke: BP, "stroke-width": 1.2 }));
    svg.appendChild(T(padX + 12, topY + 20, "公開基準加權均值（示意）", 11.5, { fill: MUTE }));
    svg.appendChild(T(padX + 12, topY + 40, "+" + benchNet.toFixed(1) + " pp（學術權重 55%）", mob ? 12 : 13, { "font-weight": 700, fill: BP }));

    var cx2 = padX + cardW + cardGap;
    svg.appendChild(k.S("rect", { x: cx2, y: topY, width: cardW, height: topH, rx: 7, fill: "var(--svg-tint-brown)", stroke: BROWN, "stroke-width": 1.2 }));
    svg.appendChild(T(cx2 + 12, topY + 20, "線上流量加權淨變化（示意）", 11.5, { fill: MUTE }));
    svg.appendChild(T(cx2 + 12, topY + 40, prodNet.toFixed(1) + " pp（" + Math.round(hurtShare * 100) + "% 流量受損）", mob ? 12 : 13, { "font-weight": 700, fill: BROWN }));

    // Diverging bar chart panel (-16 pp to +16 pp)
    var chY = topY + topH + 12;
    var chH = mob ? 286 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, "點選任意切片排查（橫軸：相對上版變化 pp，示意）", 11.5, { "font-weight": 700, fill: INK }));

    var axL = padX + (mob ? 92 : 178), axR = W - padX - (mob ? 16 : 28);
    var axW = axR - axL;
    var zeroX = axL + axW / 2;
    var maxAbs = 16;
    var rowY0 = chY + 38, rowStep = mob ? 52 : 46, barH = 22;
    var axisY = rowY0 + SLICES.length * rowStep + 2;

    // Gridlines -16, -8, 0, +8, +16
    [-16, -8, 0, 8, 16].forEach(function (v) {
      var gx = zeroX + (v / maxAbs) * (axW / 2);
      svg.appendChild(k.S("line", {
        x1: gx, y1: rowY0 - 6, x2: gx, y2: axisY,
        stroke: v === 0 ? INK : RULE, "stroke-width": v === 0 ? 1.4 : 1,
        "stroke-dasharray": v === 0 ? "" : "3,3"
      }));
      svg.appendChild(T(gx, axisY + 15, (v > 0 ? "+" : "") + v, 11.5, {
        "text-anchor": v === -16 ? "start" : (v === 16 ? "end" : "middle"), fill: MUTE
      }));
    });

    SLICES.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var active = idx === cur;
      var pos = item.delta >= 0;
      var bw = (Math.abs(item.delta) / maxAbs) * (axW / 2);
      var bx = pos ? zeroX : zeroX - bw;
      var col = pos ? BP : BROWN;

      if (active) {
        svg.appendChild(k.S("rect", {
          x: padX + 4, y: ry - 6, width: W - padX * 2 - 8, height: barH + 22, rx: 6,
          fill: pos ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)", stroke: col, "stroke-width": 1.4
        }));
      }

      svg.appendChild(T(axL - 8, ry + 11, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "end", "font-weight": active ? 700 : 500, fill: active ? col : INK
      }));
      svg.appendChild(T(axL - 8, ry + 26, "線上 " + Math.round(item.share * 100) + "%", 11.5, {
        "text-anchor": "end", fill: MUTE
      }));

      svg.appendChild(k.S("rect", {
        x: bx, y: ry + 2, width: Math.max(4, bw), height: barH, rx: 3,
        fill: col, "fill-opacity": active ? 1 : 0.72
      }));

      var valStr = (pos ? "+" : "") + item.delta.toFixed(0) + " pp";
      var inside = bw > (mob ? 44 : 52);
      var tx = pos ? (inside ? bx + bw - 6 : bx + bw + 6) : (inside ? bx + 6 : bx - 6);
      var anc = pos ? (inside ? "end" : "start") : (inside ? "start" : "end");
      svg.appendChild(T(tx, ry + 17, valStr, 11.5, {
        "text-anchor": anc, "font-weight": 700, fill: inside ? "var(--on-accent)" : col
      }));

      var hit = k.S("rect", {
        x: padX + 4, y: ry - 6, width: W - padX * 2 - 8, height: barH + 22, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，線上佔比 " + Math.round(item.share * 100) + "%，變化 " + valStr
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); cur = (idx + 1) % SLICES.length; draw(true); }
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); cur = (idx + SLICES.length - 1) % SLICES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Bottom diagnosis strip
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, sl.causeM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, sl.causeM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 67, "閉環：先排延遲渲染 → 分群 diff → 髒流量回流", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 25, "切片歸因：" + sl.causeD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "排查順序：① 先看 TTFT/錯誤率/前端渲染 → ② 按意圖/語種分群 diff → ③ 盲評校對代理目標。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("公開基準 vs 線上加權", "+" + benchNet.toFixed(1) + " pp vs " + prodNet.toFixed(1) + " pp（示意）");
    k.addStat("當前切片貢獻", sl.mobName + "：" + (sl.delta * sl.share >= 0 ? "+" : "") + (sl.delta * sl.share).toFixed(2) + " pp（佔比 " + Math.round(sl.share * 100) + "%）");
    k.addStat("受損流量總佔比", Math.round(hurtShare * 100) + "%（被總均值掩蓋）");
    k.note.textContent = "點選或用方向鍵切換 4 個切片：看高權重的公開基準如何掩蓋佔線上 45% 的長尾退化與渲染故障。";

    if (restoreFocus) {
      var el = svg.querySelector('[data-idx="' + cur + '"]');
      if (el) el.focus();
    }
  }

  draw(false);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(false); }
  });
};
