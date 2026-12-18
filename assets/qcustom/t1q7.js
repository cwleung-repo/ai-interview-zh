/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 70B bf16 GPU Capacity Planning (Fixed Weights + Mandatory Margin -> Remaining KV Budget
 *   -> Max Concurrent Requests) grounded strictly in knowledge/full/t1.json["t1q7"] (先算权重再算 KV / 算例).
 * - Exact math: 70B bf16 = 140 GB weights; 10% mandatory per-GPU runtime/fragmentation margin (8 GB/80GB GPU);
 *   Llama-3 70B GQA-8 KV = 2 * 80 layers * 8 kv_heads * 128 d * 2 B = 327.68 KB/tok = 0.32 GB/1k -> 10.24 GB @ 32k!
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q7"] = function (k) {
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

  var WEIGHT_GB = 140; // 70B * 2 B (bf16)
  var GPU_GB = 80;
  var MARGIN_PER_GPU = 8; // 10% CUDA context + NCCL + workspace + fragmentation
  var KV_PER_1K = 0.32; // 80 layers * 2 * 8 kv_heads * 128 * 2B * 1000 / 1e9 ≈ 0.327 GB (≈10.24 GB @ 32k)

  var CLUSTERS = [
    { gpus: 2, label: "2 × 80 GB（160 GB）", mobLab: "2×80G" },
    { gpus: 3, label: "3 × 80 GB（240 GB）", mobLab: "3×80G" },
    { gpus: 4, label: "4 × 80 GB（320 GB）", mobLab: "4×80G" }
  ];
  var CTXS = [
    { k: 4, label: "4k 上下文", mobLab: "4k" },
    { k: 16, label: "16k 上下文", mobLab: "16k" },
    { k: 32, label: "32k 上下文", mobLab: "32k" }
  ];

  var gIdx = 0; // start on 2x80 GB (exact answer warning case!)
  var cIdx = 2; // start on 32k (10.24 GB/req -> 0 concurrent on 2x80G!)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 80 GB 卡数与上下文长度，先减 140 GB 权重与 10% 余量，再反推最大安全并发数。";

  function draw(focusSel) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;

    var gpus = CLUSTERS[gIdx].gpus;
    var ctxK = CTXS[cIdx].k;
    var totalGB = gpus * GPU_GB;
    var marginGB = gpus * MARGIN_PER_GPU;
    var kvBudget = Math.max(0, totalGB - WEIGHT_GB - marginGB);
    var reqKV = ctxK * KV_PER_1K;
    var maxConc = Math.floor(kvBudget / reqKV);
    var tight = maxConc < 2;

    var svg = k.svgBox("70B bf16 显存容量账：先减权重与余量，再算 KV 并发");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "70B bf16 多卡显存分配与上下文最大并发交互计算图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "70B 容量账：先减权重再算 KV" : "70B bf16 容量规划：先减 140 GB 权重与 10% 余量，剩下的才是 KV 预算", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "GQA-8 80层 ≈ 0.32 GB/1k；余量 8GB/卡" : "70B bf16 权重固定 140 GB；每张 80 GB 卡预留 8 GB 框架/激活余量；GQA-8 32k 单条 ≈ 10.2 GB", 11.5, { fill: MUTE }));

    // Row 1: GPU cluster selector (3 buttons)
    var b1Y = 54, bH = 30, gap = 8;
    var bW = (W - padX * 2 - gap * 2) / 3;
    CLUSTERS.forEach(function (cl, idx) {
      var bx = padX + idx * (bW + gap);
      var active = idx === gIdx;
      svg.appendChild(k.S("rect", {
        x: bx, y: b1Y, width: bW, height: bH, rx: 6,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bW / 2, b1Y + 19, mob ? cl.mobLab : cl.label, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: b1Y, width: bW, height: bH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "gpu-" + idx,
        "aria-pressed": active ? "true" : "false",
        "aria-label": cl.label
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { gIdx = idx; draw("gpu-" + idx); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); gIdx = idx; draw("gpu-" + idx); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); gIdx = (idx + 1) % CLUSTERS.length; draw("gpu-" + gIdx); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); gIdx = (idx + CLUSTERS.length - 1) % CLUSTERS.length; draw("gpu-" + gIdx); }
      });
      svg.appendChild(hit);
    });

    // Row 2: Context length selector (3 buttons)
    var b2Y = 92;
    CTXS.forEach(function (ct, idx) {
      var bx = padX + idx * (bW + gap);
      var active = idx === cIdx;
      svg.appendChild(k.S("rect", {
        x: bx, y: b2Y, width: bW, height: bH, rx: 6,
        fill: active ? BROWN : BG, stroke: active ? BROWN : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bW / 2, b2Y + 19, mob ? ct.mobLab + " (" + (ct.k * KV_PER_1K).toFixed(1) + "G)" : ct.label + "（单条 " + (ct.k * KV_PER_1K).toFixed(1) + " GB）", 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: b2Y, width: bW, height: bH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "ctx-" + idx,
        "aria-pressed": active ? "true" : "false",
        "aria-label": ct.label + "，单条 KV " + (ct.k * KV_PER_1K).toFixed(1) + " GB"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cIdx = idx; draw("ctx-" + idx); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cIdx = idx; draw("ctx-" + idx); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cIdx = (idx + 1) % CTXS.length; draw("ctx-" + cIdx); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cIdx = (idx + CTXS.length - 1) % CTXS.length; draw("ctx-" + cIdx); }
      });
      svg.appendChild(hit);
    });

    // Main visualization panel: Total VRAM Proportional Bar (scale 0..320 GB) + Request Slot Strip
    var pY = 136, pH = mob ? 278 : 230;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var barL = padX + 16, barR = W - padX - 16, barW = barR - barL;
    var maxScale = 320;
    var barY = pY + 46, barH = 38;
    svg.appendChild(T(barL, pY + 24, mob ? "集群总显存拆解（0–320G，当前 " + totalGB + "G）" : "集群总显存拆解（真实比例 0–320 GB：当前总容量 " + totalGB + " GB）", 12, { "font-weight": 700, fill: INK }));

    // Axis ticks 0, 80, 160, 240, 320
    [0, 80, 160, 240, 320].forEach(function (v) {
      var gx = barL + (v / maxScale) * barW;
      svg.appendChild(k.S("line", { x1: gx, y1: barY - 6, x2: gx, y2: barY + barH + 6, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, barY + barH + 21, v + "G", 11.5, { "text-anchor": v === 0 ? "start" : (v === 320 ? "end" : "middle"), fill: MUTE }));
    });

    // Stacked bar: Weight (140G) + Margin (8*gpus) + Remaining KV Budget
    var wW = (WEIGHT_GB / maxScale) * barW;
    var mW = (marginGB / maxScale) * barW;
    var kW = (kvBudget / maxScale) * barW;

    svg.appendChild(k.S("rect", { x: barL, y: barY, width: wW, height: barH, fill: BP }));
    svg.appendChild(T(barL + wW / 2, barY + 23, "权重 140G", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: "var(--on-accent)" }));

    svg.appendChild(k.S("rect", { x: barL + wW, y: barY, width: mW, height: barH, fill: BROWN, "fill-opacity": 0.78 }));
    if (mW > 32) {
      svg.appendChild(T(barL + wW + mW / 2, barY + 23, marginGB + "G", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: "var(--on-accent)" }));
    }

    if (kW > 0) {
      svg.appendChild(k.S("rect", { x: barL + wW + mW, y: barY, width: kW, height: barH, fill: "var(--svg-tint-blue-hi)", stroke: BP, "stroke-width": 1.4 }));
      if (kW > (mob ? 44 : 68)) {
        svg.appendChild(T(barL + wW + mW + kW / 2, barY + 23, "KV " + kvBudget + "G", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BP }));
      }
    }

    // Legend under bar
    var legY = barY + barH + 40;
    svg.appendChild(T(barL, legY, mob ? "蓝=权重140G ｜ 棕=余量" + marginGB + "G ｜ 浅蓝=KV" + kvBudget + "G" : "蓝=固定权重(140G) ｜ 棕=必留10%余量(" + marginGB + "G) ｜ 浅蓝框=可用 KV(" + kvBudget + "G)", 11.5, { fill: MUTE }));

    // Concurrency slot visualization
    var slY = legY + 20;
    svg.appendChild(T(barL, slY, "按 p99 长度 " + ctxK + "k（单条 " + reqKV.toFixed(1) + " GB）反推可装并发数：" + maxConc + " 条", 12, { "font-weight": 700, fill: tight ? BROWN : BP }));

    var slotsY = slY + 14;
    var showSlots = Math.min(maxConc, mob ? 12 : 24);
    if (maxConc === 0) {
      svg.appendChild(k.S("rect", { x: barL, y: slotsY, width: barW, height: 34, rx: 6, fill: "var(--svg-tint-brown-hi)", stroke: BROWN, "stroke-width": 1.3 }));
      svg.appendChild(T(barL + barW / 2, slotsY + 21, "KV 仅剩 " + kvBudget + " GB < 单条 " + reqKV.toFixed(1) + " GB → 无法承载 1 条 32k！", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));
    } else {
      var perRow = mob ? 6 : 12;
      var sGap = 6;
      var sW = (barW - (perRow - 1) * sGap) / perRow;
      for (var i = 0; i < showSlots; i++) {
        var r = Math.floor(i / perRow), c = i % perRow;
        var sx = barL + c * (sW + sGap), sy = slotsY + r * 30;
        svg.appendChild(k.S("rect", { x: sx, y: sy, width: sW, height: 24, rx: 4, fill: "var(--svg-tint-blue-hi)", stroke: BP, "stroke-width": 1.1 }));
        svg.appendChild(T(sx + sW / 2, sy + 16, "#" + (i + 1), 11.5, { "text-anchor": "middle", "font-weight": 600, fill: BP }));
      }
      if (maxConc > showSlots) {
        svg.appendChild(T(barL, slotsY + (showSlots > perRow ? 68 : 42), "… 合计可同时承载 " + maxConc + " 条 " + ctxK + "k 并发请求", 11.5, { fill: MUTE }));
      }
    }

    // Bottom takeaway
    var botY = pY + pH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: tight ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: tight ? BROWN : BP, "stroke-width": 1.2
    }));
    var msgD = tight
      ? "2 张 80 GB 卡放 70B bf16 后 KV 仅剩 4 GB，32k 长请求直接爆仓；必须扩至 3–4 卡或量化权重/KV。"
      : gpus + " 张 80 GB 卡扣完权重与 10% 余量后剩余 " + kvBudget + " GB，可稳定承载 " + maxConc + " 条 " + ctxK + "k 并发。";
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, tight ? "2×80G 扣权重与余量后只剩 4 GB KV，" : gpus + "×80G 剩余 " + kvBudget + " GB KV 预算，", 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, tight ? "无法跑 32k 并发，需 3–4 卡或量化。" : "可承载 " + maxConc + " 条 " + ctxK + "k 请求（按 p99 估）。", 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "注意：若 TP 度 > KV 头数，KV 会复制不省显存。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, "选型结论：" + msgD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "常见坑：按 p99 长度而非平均长度规划；若 TP 度超过 KV 头数，KV 只能复制，加卡不会等比降 KV 显存。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("可用 KV 显存预算", kvBudget + " GB（总 " + totalGB + " − 权重 140 − 余量 " + marginGB + "）");
    k.addStat("单条 " + ctxK + "k KV 占用", reqKV.toFixed(2) + " GB（GQA-8 80层 bf16）");
    k.addStat("最大安全并发数", maxConc + " 条（" + (tight ? "容量告急，需加卡/量化" : "满足并发规划") + "）");
    k.note.textContent = "点选卡数与上下文长度：验证 2×80 GB 跑 70B bf16 为何撑不住 32k 并发，以及扩卡后可用 KV 预算如何迅速放大。";

    if (focusSel) {
      var el = svg.querySelector('[data-sel="' + focusSel + '"]');
      if (el) el.focus();
    }
  }

  draw(null);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(null); }
  });
};
