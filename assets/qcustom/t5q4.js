/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Benchmark Mean vs Production Traffic Subgroup Divergence (Simpson-style slice masking)
 *   grounded strictly in knowledge/full/t5.json["t5q4"] (先排除非质量因素 / 分群看退化 / 基准不代表流量).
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
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  // Disclosed schematic slices (示意：流量占比和为 100%)
  var SLICES = [
    {
      name: "学术推理（公开基准重）", mobName: "学术推理",
      share: 0.10, benchW: 0.55, delta: +12.0,
      causeD: "公开基准占比极高、题目干净；此切片大涨把总平均分拉红，但仅占真实流量 10%。",
      causeM: ["公开基准权重高，拉升均值，", "但仅占线上真实流量 10%。"]
    },
    {
      name: "中文标准问答", mobName: "中文常规",
      share: 0.45, benchW: 0.35, delta: +1.0,
      causeD: "主力常规请求略有微涨，但被回答变啰嗦（刷评委分代理目标）部分抵消。",
      causeM: ["常规流量微涨 +1pp，", "若刷长度代理目标反而降体验。"]
    },
    {
      name: "多语 / 口语脏流量", mobName: "多语长尾",
      share: 0.30, benchW: 0.10, delta: -9.0,
      causeD: "真实流量短、带错字与跨语种；公开基准几乎未覆盖，分群报表一拆立刻露馅。",
      causeM: ["口语错字与多语长尾暴跌 -9pp，", "公开基准几乎不覆盖此分布。"]
    },
    {
      name: "前端渲染 / 延迟故障", mobName: "延迟与渲染",
      share: 0.15, benchW: 0.00, delta: -14.0,
      causeD: "格式变更致前端解析失败、流式卡顿或引用消失；基准完全测不到，先排非质量因素。",
      causeM: ["流式卡顿或格式破坏前端解析，", "基准测不到，必须最先排查。"]
    }
  ];

  var cur = 3; // start on non-quality/rendering slice to highlight first troubleshooting step
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同流量切片，看为什么公开基准均值上涨而线上用户体感反而变差（示意）。";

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

    var svg = k.svgBox("基准涨但体感变差：整体均值掩盖分群退化（示意）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "公开基准与线上流量分群变化对比交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "均值涨 vs 体感跌：分群拆解（示意）" : "基准分涨但体感变差：公开基准权重 vs 线上真实流量分群（示意）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "按占比加权实算：基准 +6.0 vs 线上 -4.1" : "同一版模型在不同切片涨跌相反：按权重实算公开基准 +" + benchNet.toFixed(1) + " pp，线上流量 " + prodNet.toFixed(1) + " pp", 11.5, { fill: MUTE }));

    // Top summary comparison strip (2 cards: Benchmark Avg vs Prod Weighted)
    var topY = 54, topH = 50, cardGap = 10;
    var cardW = (W - padX * 2 - cardGap) / 2;
    svg.appendChild(k.S("rect", { x: padX, y: topY, width: cardW, height: topH, rx: 7, fill: "var(--svg-tint-blue)", stroke: BP, "stroke-width": 1.2 }));
    svg.appendChild(T(padX + 12, topY + 20, "公开基准加权均值（示意）", 11.5, { fill: MUTE }));
    svg.appendChild(T(padX + 12, topY + 40, "+" + benchNet.toFixed(1) + " pp（学术权重 55%）", mob ? 12 : 13, { "font-weight": 700, fill: BP }));

    var cx2 = padX + cardW + cardGap;
    svg.appendChild(k.S("rect", { x: cx2, y: topY, width: cardW, height: topH, rx: 7, fill: "var(--svg-tint-brown)", stroke: BROWN, "stroke-width": 1.2 }));
    svg.appendChild(T(cx2 + 12, topY + 20, "线上流量加权净变化（示意）", 11.5, { fill: MUTE }));
    svg.appendChild(T(cx2 + 12, topY + 40, prodNet.toFixed(1) + " pp（" + Math.round(hurtShare * 100) + "% 流量受损）", mob ? 12 : 13, { "font-weight": 700, fill: BROWN }));

    // Diverging bar chart panel (-16 pp to +16 pp)
    var chY = topY + topH + 12;
    var chH = mob ? 286 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, "点选任意切片排查（横轴：相对上版变化 pp，示意）", 11.5, { "font-weight": 700, fill: INK }));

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
      svg.appendChild(T(axL - 8, ry + 26, "线上 " + Math.round(item.share * 100) + "%", 11.5, {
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
        "aria-label": item.name + "，线上占比 " + Math.round(item.share * 100) + "%，变化 " + valStr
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
      svg.appendChild(T(padX + 12, botY + 67, "闭环：先排延迟渲染 → 分群 diff → 脏流量回流", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 25, "切片归因：" + sl.causeD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "排查顺序：① 先看 TTFT/错误率/前端渲染 → ② 按意图/语种分群 diff → ③ 盲评校对代理目标。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("公开基准 vs 线上加权", "+" + benchNet.toFixed(1) + " pp vs " + prodNet.toFixed(1) + " pp（示意）");
    k.addStat("当前切片贡献", sl.mobName + "：" + (sl.delta * sl.share >= 0 ? "+" : "") + (sl.delta * sl.share).toFixed(2) + " pp（占比 " + Math.round(sl.share * 100) + "%）");
    k.addStat("受损流量总占比", Math.round(hurtShare * 100) + "%（被总均值掩盖）");
    k.note.textContent = "点选或用方向键切换 4 个切片：看高权重的公开基准如何掩盖占线上 45% 的长尾退化与渲染故障。";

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
