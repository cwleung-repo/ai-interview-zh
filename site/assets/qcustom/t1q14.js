/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Prefill/Decode Disaggregation Interconnect Break-Even (KV Transfer Time = KV_GB / BW)
 *   grounded strictly in knowledge/full/t1.json["t1q14"] (两类负载冲突 / KV传输成本 / 什么场景划算).
 * - Exact transfer math: 70B GQA-8 KV = 0.32 GB/1k tokens (10.24 GB @ 32k, 0.64 GB @ 2k);
 *   t_xfer = KV_GB / Link_GBps * 1000 ms across NVLink (400 GB/s), IB/RDMA (50 GB/s), and 100GbE (10 GB/s).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q14"] = function (k) {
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

  var KV_PER_1K = 0.32; // GB per 1k tokens for 70B GQA-8 bf16

  // Disclosed scenarios: exact link bandwidth + schematic prefill duration for ratio context (示意)
  var CASES = [
    {
      name: "32k + NVLink", mobName: "32k+NVLink",
      ctxK: 32, linkGBs: 400, prefillMs: 1200, worth: true,
      verdict: "非常划算（层间流水可掩盖）",
      descD: "10.24 GB KV 经 400 GB/s NVLink 仅需 25.6 ms（占 Prefill 2%），边算边传几乎零额外延迟。",
      descM: ["10.24 GB 经 400 GB/s 仅 25.6 ms，", "层间流水掩盖传输，彻底消除 P/D 互相打架。"]
    },
    {
      name: "32k + IB / RDMA", mobName: "32k+RDMA",
      ctxK: 32, linkGBs: 50, prefillMs: 1200, worth: true,
      verdict: "划算（需 KV-aware 路由）",
      descD: "50 GB/s RDMA 传 10.24 GB 需 205 ms（占 Prefill 17%）；配合前缀亲和路由与流水可收回成本。",
      descM: ["50 GB/s RDMA 传输约 205 ms，", "高负载长上下文配合 KV-aware 路由划算。"]
    },
    {
      name: "32k + 普通 100GbE", mobName: "32k+以太网",
      ctxK: 32, linkGBs: 10, prefillMs: 1200, worth: false,
      verdict: "不划算（传输变新瓶颈）",
      descD: "普通以太网仅 ~10 GB/s，迁移 10.24 GB 耗时 1024 ms，几乎与 Prefill 等长，p99 反而更差。",
      descM: ["普通以太网传输耗时 1024 ms，", "比省下的时间还长，直接成为新瓶颈。"]
    },
    {
      name: "2k 短文 + RDMA", mobName: "2k短文+RDMA",
      ctxK: 2, linkGBs: 50, prefillMs: 45, worth: false,
      verdict: "不划算（不如单池部署）",
      descD: "短 Prompt 的 Prefill 本身仅 ~45 ms（示意），加上传输与跨池调度固定开销得不偿失。",
      descM: ["短 Prompt 本身 Prefill 极快，", "传输+调度固定开销占比高，不如单池。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同互联带宽与 Prompt 长度，算 70B KV 迁移耗时，判断 P/D 分离何时划算、何时反成瓶颈。";

  function calc(c) {
    var kvGB = c.ctxK * KV_PER_1K;
    var xferMs = (kvGB / c.linkGBs) * 1000;
    var ratio = (xferMs / c.prefillMs) * 100;
    return { kvGB: kvGB, xferMs: xferMs, ratio: ratio };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CASES[cur];
    var m = calc(c);

    var svg = k.svgBox("Prefill / Decode 分离：KV 迁移带宽与收益边界");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Prefill 与 Decode 分离架构 KV 传输耗时与互联带宽收益边界交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "P/D 分离：KV 迁移耗时算账" : "Prefill / Decode 分离账本：只有高速互联 + 长 Prompt 才划算", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "70B GQA-8（0.32 GB/1k）；实算 KV ÷ 带宽" : "70B GQA-8（0.32 GB/1k token）精确迁移耗时 t = KV / 带宽；分离解决的是资源错配而非单卡性能", 11.5, { fill: MUTE }));

    // 4 scenario buttons (mobile 2x2, desktop 1x4)
    var btnH = 32, gap = 8;
    CASES.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var r = Math.floor(idx / 2), col = idx % 2;
        bw = (W - padX * 2 - gap) / 2;
        bx = padX + col * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 3) / 4;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var colr = item.worth ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? colr : BG, stroke: active ? colr : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，KV 传输耗时 " + Math.round(calc(item).xferMs) + " ms，" + item.verdict
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % CASES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + CASES.length - 1) % CASES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Top Pipeline Diagram: Prefill Pool ===[KV Transfer]===> Decode Pool
    var pipeY = mob ? 132 : 100;
    var pipeH = mob ? 112 : 96;
    svg.appendChild(k.S("rect", { x: padX, y: pipeY, width: W - padX * 2, height: pipeH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));

    var boxW = mob ? 98 : 190, boxH = mob ? 66 : 64, boxY = pipeY + (pipeH - boxH) / 2;
    var leftX = padX + 12, rightX = W - padX - 12 - boxW;
    // Pipe connecting line
    var lineY = boxY + boxH / 2;
    svg.appendChild(k.S("line", { x1: leftX + boxW, y1: lineY, x2: rightX, y2: lineY, stroke: c.worth ? BP : BROWN, "stroke-width": 3 }));

    // Left box: Prefill Pool
    svg.appendChild(k.S("rect", { x: leftX, y: boxY, width: boxW, height: boxH, rx: 6, fill: BG, stroke: BP, "stroke-width": 1.4 }));
    svg.appendChild(T(leftX + boxW / 2, boxY + 23, "Prefill 池", 12, { "text-anchor": "middle", "font-weight": 700, fill: BP }));
    svg.appendChild(T(leftX + boxW / 2, boxY + 44, mob ? "大Tile·高算力" : "大 Tile · FP8 · 高算力", 11.5, { "text-anchor": "middle", fill: MUTE }));

    // Right box: Decode Pool
    svg.appendChild(k.S("rect", { x: rightX, y: boxY, width: boxW, height: boxH, rx: 6, fill: BG, stroke: BP, "stroke-width": 1.4 }));
    svg.appendChild(T(rightX + boxW / 2, boxY + 23, "Decode 池", 12, { "text-anchor": "middle", "font-weight": 700, fill: BP }));
    svg.appendChild(T(rightX + boxW / 2, boxY + 44, mob ? "大批·KV亲和" : "大 Batch · KV 亲和路由", 11.5, { "text-anchor": "middle", fill: MUTE }));

    // Center transfer badge with opaque backing
    var midX = W / 2, midW = mob ? 116 : 226, midH = 50;
    svg.appendChild(k.S("rect", { x: midX - midW / 2, y: lineY - midH / 2, width: midW, height: midH, rx: 6, fill: BG }));
    svg.appendChild(k.S("rect", {
      x: midX - midW / 2, y: lineY - midH / 2, width: midW, height: midH, rx: 6,
      fill: c.worth ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: c.worth ? BP : BROWN, "stroke-width": 1.4
    }));
    svg.appendChild(T(midX, lineY - 5, m.kvGB.toFixed(2) + " GB @ " + c.linkGBs + " GB/s", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: c.worth ? BP : BROWN }));
    svg.appendChild(T(midX, lineY + 14, "传输 " + m.xferMs.toFixed(1) + " ms", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: INK }));

    // Bottom Comparison Bar Chart (KV Transfer Time across all 4 cases, 0..1100 ms)
    var chY = pipeY + pipeH + 12;
    var chH = mob ? 182 : 162;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 20, "4 种场景单请求 KV 迁移耗时对比（ms，实算 = KV ÷ 带宽）", 11.5, { "font-weight": 700, fill: INK }));

    var axL = padX + (mob ? 86 : 124), axR = W - padX - (mob ? 16 : 26), axW = axR - axL;
    var maxMs = 1100;
    var rowY0 = chY + 34, rowStep = mob ? 30 : 26, barH = 16;
    var axisY = rowY0 + CASES.length * rowStep + 2;

    [0, 300, 600, 900, 1100].forEach(function (v) {
      var gx = axL + (v / maxMs) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 4, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 14, String(v), 11.5, { "text-anchor": v === 0 ? "start" : (v === 1100 ? "end" : "middle"), fill: MUTE }));
    });

    CASES.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var st = calc(item);
      var active = idx === cur;
      var bw = Math.max(4, (st.xferMs / maxMs) * axW);
      var col = item.worth ? BP : BROWN;
      svg.appendChild(T(axL - 8, ry + 12, mob ? item.mobName : item.name, 11.5, { "text-anchor": "end", "font-weight": active ? 700 : 400, fill: active ? col : INK }));
      svg.appendChild(k.S("rect", { x: axL, y: ry, width: bw, height: barH, rx: 3, fill: active ? col : (item.worth ? "var(--svg-bar-blue-mid)" : "var(--svg-bar-brown-mid)") }));
      var inside = bw > (mob ? 84 : 110);
      svg.appendChild(T(inside ? axL + bw - 6 : axL + bw + 6, ry + 12, st.xferMs.toFixed(0) + " ms", 11.5, {
        "text-anchor": inside ? "end" : "start", "font-weight": active ? 700 : 400, fill: inside ? (active ? "var(--on-accent)" : INK) : (active ? col : MUTE)
      }));
    });

    // Bottom takeaway
    var botY = chY + chH + 12;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: c.worth ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: c.worth ? BP : BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, c.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, c.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "难点：KV-aware 路由 + 两池弹性扩缩容对齐。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 25, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 48, "真正难点：Decode 池需 KV 亲和路由（防反复搬迁）且两池扩缩容必须联动，否则一边空转一边排队。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("单请求迁移 KV 量", m.kvGB.toFixed(2) + " GB（" + c.ctxK + "k 上下文）");
    k.addStat("精确链路传输耗时", m.xferMs.toFixed(1) + " ms（占 Prefill " + m.ratio.toFixed(0) + "% 示意）");
    k.addStat("P/D 分离收益判定", c.verdict);
    k.note.textContent = "点选 4 种互联与长度组合：看 100GbE 以太网如何让传输变成新瓶颈，而高速互联+长 Prompt 才能发挥分离红利。";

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
