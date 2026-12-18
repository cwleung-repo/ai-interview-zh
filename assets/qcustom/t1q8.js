/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: M/M/1 Queueing Delay Explosion 1/(1-ρ) & 4-Metric Serving SLO Map (TTFT/TPOT/ITL/Goodput)
 *   grounded strictly in knowledge/full/t1.json["t1q8"] (四个指标的测量点 / 排队让 p99 爆炸 / 吞吐口径).
 * - Exact queueing theory math: response multiplier = 1/(1-ρ), queue wait ratio = ρ/(1-ρ), headroom = 1-ρ.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q8"] = function (k) {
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

  var RHOS = [
    { r: 0.50, tag: "ρ=0.50 充裕余量", mobTag: "ρ=0.50", status: "安全余量区",
      descD: "留足 50% headroom：排队等待仅与服务时间持平，流量突发时 TTFT 与 ITL p99 稳健。",
      descM: ["留足 50% 余量，排队仅 1×，", "突发流量下 p99 与 Goodput 稳健。"] },
    { r: 0.70, tag: "ρ=0.70 线上警戒", mobTag: "ρ=0.70", status: "推荐运行上限",
      descD: "常规生产安全上限：排队等待已是服务时间 2.33×，再往上压利用率边际收益急剧变差。",
      descM: ["常规线上安全上限（余量 30%）：", "排队等待已达 2.33×，再高易抖动。"] },
    { r: 0.80, tag: "ρ=0.80 尾延迟抬头", mobTag: "ρ=0.80", status: "p99 风险抬头",
      descD: "排队等待跳升至 4.0×：单条长 prefill 插队就能引发连锁排队，必须靠准入控制限流。",
      descM: ["排队跳升至 4.0×；单条长请求", "即可引发连锁排队，需准入限流。"] },
    { r: 0.90, tag: "ρ=0.90 p99 爆炸", mobTag: "ρ=0.90", status: "SLO 违约高危",
      descD: "ρ 从 0.7 升到 0.9，排队等待暴涨 3.86 倍至 9.0×！裸吞吐好看但满足 SLO 的 Goodput 崩盘。",
      descM: ["ρ 升到 0.9，排队暴涨至 9.0×！", "裸吞吐虽高但 Goodput 严重违约。"] },
    { r: 0.95, tag: "ρ=0.95 队列雪崩", mobTag: "ρ=0.95", status: "雪崩超时",
      descD: "总延迟放大 20×，排队占 95% 耗时；客户端重试进一步放大 QPS，瞬间触发全线超时。",
      descM: ["总延迟放大 20×，排队占 95%，", "客户端重试进一步放大雪崩。"] }
  ];

  var cur = 3; // start on ρ=0.90 to highlight the 0.7 -> 0.9 explosion directly from the answer
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选系统利用率 ρ，看排队延迟按 1/(1−ρ) 陡峭爆炸，理解为何必须按峰值留 headroom。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var pt = RHOS[cur];
    var respMul = 1 / (1 - pt.r);
    var waitMul = pt.r / (1 - pt.r);
    var headroom = (1 - pt.r) * 100;
    var danger = pt.r >= 0.80;

    var svg = k.svgBox("推理服务指标：利用率 ρ 与排队延迟 1/(1−ρ) 爆炸曲线");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "利用率 ρ 与排队延迟倍数交互曲线及四大推理服务指标对照图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "排队让 p99 爆炸：1 / (1 − ρ)" : "排队让 p99 爆炸：利用率 ρ 逼近饱和时响应时间按 1/(1−ρ) 陡增", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "点选 ρ 看等待放大倍数与 Goodput 风险" : "M/M/1 排队基准：ρ 从 0.7 → 0.9，排队等待由 2.33× 飙至 9.0×；报吞吐不报 SLO 毫无意义", 11.5, { fill: MUTE }));

    // 5 rho selector buttons
    var btnH = 32, gap = 6;
    RHOS.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var r = idx < 3 ? 0 : 1, c = idx < 3 ? idx : idx - 3, cols = r === 0 ? 3 : 2;
        bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        bx = padX + c * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 4) / 5;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var col = item.r >= 0.80 ? BROWN : BP;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobTag : "ρ = " + item.r.toFixed(2), 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.tag + "，响应时间放大 " + (1 / (1 - item.r)).toFixed(1) + " 倍"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % RHOS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + RHOS.length - 1) % RHOS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Plot area: X = rho [0.2, 0.96], Y = response multiplier 1/(1-rho) [0, 22]
    var pY = mob ? 132 : 100;
    var pH = mob ? 228 : 218;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 44 : 58), cR = W - padX - (mob ? 18 : 28);
    var cT = pY + 26, cB = pY + pH - 36;
    var cW = cR - cL, cH = cB - cT;
    function px(r) { return cL + ((r - 0.20) / 0.78) * cW; }
    function py(m) { return cB - (Math.min(22, m) / 22) * cH; }

    // Danger zone shading rho >= 0.75
    var xWarn = px(0.75);
    svg.appendChild(k.S("rect", { x: xWarn, y: cT, width: cR - xWarn, height: cB - cT, fill: "var(--svg-tint-brown)" }));
    svg.appendChild(k.S("line", { x1: xWarn, y1: cT, x2: xWarn, y2: cB, stroke: BROWN, "stroke-width": 1.2, "stroke-dasharray": "4,3" }));
    svg.appendChild(T(cL + 8, cB - 8, "安全 headroom", 11.5, { "font-weight": 600, fill: BP }));

    // Grid Y: 0, 5, 10, 15, 20
    [0, 5, 10, 15, 20].forEach(function (v) {
      svg.appendChild(k.S("line", { x1: cL, y1: py(v), x2: cR, y2: py(v), stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, py(v) + 4, v + "×", 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    // X ticks
    [0.2, 0.5, 0.7, 0.9].forEach(function (r) {
      svg.appendChild(T(px(r), cB + 16, r.toFixed(1), 11.5, { "text-anchor": r === 0.2 ? "start" : "middle", fill: MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "端到端响应放大 1/(1−ρ)", 11.5, { "font-weight": 600, fill: INK }));
    svg.appendChild(T(cL + cW / 2, cB + 31, "系统利用率 ρ（峰值负荷）", 11.5, { "text-anchor": "middle", fill: INK }));

    // Smooth curve 1/(1-r) from 0.20 to 0.954
    var pts = [];
    for (var rv = 0.20; rv <= 0.955; rv += 0.015) pts.push(rv);
    var curveD = pts.map(function (r, i) { return (i === 0 ? "M " : "L ") + px(r) + " " + py(1 / (1 - r)); }).join(" ");
    svg.appendChild(k.S("path", { d: curveD, fill: "none", stroke: BP, "stroke-width": 2.6 }));

    // Interactive points
    RHOS.forEach(function (item, idx) {
      var x = px(item.r), y = py(1 / (1 - item.r));
      var active = idx === cur;
      var col = item.r >= 0.80 ? BROWN : BP;
      svg.appendChild(k.S("circle", { cx: x, cy: y, r: active ? 7 : 4.2, fill: active ? col : BG, stroke: col, "stroke-width": 2.2 }));
      if (active) {
        var labLeft = item.r >= 0.80;
        svg.appendChild(T(labLeft ? x - 10 : x + 10, y + (item.r >= 0.95 ? 12 : -8), (1 / (1 - item.r)).toFixed(1) + "×（排队 " + (item.r / (1 - item.r)).toFixed(1) + "×）", 11.5, {
          "text-anchor": labLeft ? "end" : "start", "font-weight": 700, fill: col
        }));
      }
    });

    // 4-Metric Measurement Reference Strip (from t1q8 [四个指标的测量点])
    var mY = pY + pH + 10;
    var metrics = mob
      ? ["TTFT 首字含排队", "TPOT 均生成耗时", "ITL p99 抓卡顿", "Goodput 达标吞吐"]
      : ["TTFT：排队+Prefill+网络", "TPOT：首字后均耗时", "ITL p99：相邻字卡顿", "Goodput：达 SLO 吞吐"];
    if (mob) {
      var mw = (W - padX * 2 - 6) / 2;
      metrics.forEach(function (mt, mi) {
        var bx = padX + (mi % 2) * (mw + 6), by = mY + Math.floor(mi / 2) * 30;
        svg.appendChild(k.S("rect", { x: bx, y: by, width: mw, height: 25, rx: 4, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
        svg.appendChild(T(bx + mw / 2, by + 16.5, mt, 11.5, { "text-anchor": "middle", "font-weight": 600, fill: BP }));
      });
    } else {
      var mwD = (W - padX * 2 - 18) / 4;
      metrics.forEach(function (mt, mi) {
        var bx = padX + mi * (mwD + 6);
        svg.appendChild(k.S("rect", { x: bx, y: mY, width: mwD, height: 28, rx: 5, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
        svg.appendChild(T(bx + mwD / 2, mY + 18, mt, 11.5, { "text-anchor": "middle", "font-weight": 600, fill: BP }));
      });
    }

    // Bottom takeaway
    var botY = mY + (mob ? 66 : 38);
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: danger ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: danger ? BROWN : BP, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, pt.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, pt.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "口径：按长短分桶报 p99，端到端对齐。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, pt.tag + "：" + pt.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "监控口径：网关、引擎、客户端三处对齐；按 prompt/输出长度与缓存命中分桶报 p99，不看总均值。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("排队等待倍数 ρ/(1−ρ)", waitMul.toFixed(2) + "×（总响应 " + respMul.toFixed(2) + "×）");
    k.addStat("可用安全余量 Headroom", headroom.toFixed(0) + "%（" + pt.status + "）");
    k.addStat("真实服务能力口径", "Goodput（满足 TTFT/ITL SLO 的请求量）");
    k.note.textContent = "点选不同利用率 ρ：观察 ρ 从 0.7 升到 0.9 时排队延迟的非线性暴涨，以及为何容量规划必须按峰值留余量。";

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
