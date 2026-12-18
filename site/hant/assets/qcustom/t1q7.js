/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 70B bf16 GPU Capacity Planning (Fixed Weights + Mandatory Margin -> Remaining KV Budget
 *   -> Max Concurrent Requests) grounded strictly in knowledge/full/t1.json["t1q7"] (先算權重再算 KV / 算例).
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
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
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
  if (sub) sub.textContent = "點選 80 GB 卡數與上下文長度，先減 140 GB 權重與 10% 餘量，再反推最大安全併發數。";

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

    var svg = k.svgBox("70B bf16 視訊記憶體容量賬：先減權重與餘量，再算 KV 併發");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "70B bf16 多卡視訊記憶體分配與上下文最大併發互動計算圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "70B 容量賬：先減權重再算 KV" : "70B bf16 容量規劃：先減 140 GB 權重與 10% 餘量，剩下的才是 KV 預算", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "GQA-8 80層 ≈ 0.32 GB/1k；餘量 8GB/卡" : "70B bf16 權重固定 140 GB；每張 80 GB 卡預留 8 GB 框架/啟用餘量；GQA-8 32k 單條 ≈ 10.2 GB", 11.5, { fill: MUTE }));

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
      svg.appendChild(T(bx + bW / 2, b2Y + 19, mob ? ct.mobLab + " (" + (ct.k * KV_PER_1K).toFixed(1) + "G)" : ct.label + "（單條 " + (ct.k * KV_PER_1K).toFixed(1) + " GB）", 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: b2Y, width: bW, height: bH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "ctx-" + idx,
        "aria-pressed": active ? "true" : "false",
        "aria-label": ct.label + "，單條 KV " + (ct.k * KV_PER_1K).toFixed(1) + " GB"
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
    svg.appendChild(T(barL, pY + 24, mob ? "叢集總視訊記憶體拆解（0–320G，當前 " + totalGB + "G）" : "叢集總視訊記憶體拆解（真實比例 0–320 GB：當前總容量 " + totalGB + " GB）", 12, { "font-weight": 700, fill: INK }));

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
    svg.appendChild(T(barL + wW / 2, barY + 23, "權重 140G", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: "var(--on-accent)" }));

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
    svg.appendChild(T(barL, legY, mob ? "藍=權重140G ｜ 棕=餘量" + marginGB + "G ｜ 淺藍=KV" + kvBudget + "G" : "藍=固定權重(140G) ｜ 棕=必留10%餘量(" + marginGB + "G) ｜ 淺藍框=可用 KV(" + kvBudget + "G)", 11.5, { fill: MUTE }));

    // Concurrency slot visualization
    var slY = legY + 20;
    svg.appendChild(T(barL, slY, "按 p99 長度 " + ctxK + "k（單條 " + reqKV.toFixed(1) + " GB）反推可裝併發數：" + maxConc + " 條", 12, { "font-weight": 700, fill: tight ? BROWN : BP }));

    var slotsY = slY + 14;
    var showSlots = Math.min(maxConc, mob ? 12 : 24);
    if (maxConc === 0) {
      svg.appendChild(k.S("rect", { x: barL, y: slotsY, width: barW, height: 34, rx: 6, fill: "var(--svg-tint-brown-hi)", stroke: BROWN, "stroke-width": 1.3 }));
      svg.appendChild(T(barL + barW / 2, slotsY + 21, "KV 僅剩 " + kvBudget + " GB < 單條 " + reqKV.toFixed(1) + " GB → 無法承載 1 條 32k！", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));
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
        svg.appendChild(T(barL, slotsY + (showSlots > perRow ? 68 : 42), "… 合計可同時承載 " + maxConc + " 條 " + ctxK + "k 併發請求", 11.5, { fill: MUTE }));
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
      ? "2 張 80 GB 卡放 70B bf16 後 KV 僅剩 4 GB，32k 長請求直接爆倉；必須擴至 3–4 卡或量化權重/KV。"
      : gpus + " 張 80 GB 卡扣完權重與 10% 餘量後剩餘 " + kvBudget + " GB，可穩定承載 " + maxConc + " 條 " + ctxK + "k 併發。";
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, tight ? "2×80G 扣權重與餘量後只剩 4 GB KV，" : gpus + "×80G 剩餘 " + kvBudget + " GB KV 預算，", 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, tight ? "無法跑 32k 併發，需 3–4 卡或量化。" : "可承載 " + maxConc + " 條 " + ctxK + "k 請求（按 p99 估）。", 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "注意：若 TP 度 > KV 頭數，KV 會複製不省視訊記憶體。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, "選型結論：" + msgD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "常見坑：按 p99 長度而非平均長度規劃；若 TP 度超過 KV 頭數，KV 只能複製，加卡不會等比降 KV 視訊記憶體。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("可用 KV 視訊記憶體預算", kvBudget + " GB（總 " + totalGB + " − 權重 140 − 餘量 " + marginGB + "）");
    k.addStat("單條 " + ctxK + "k KV 佔用", reqKV.toFixed(2) + " GB（GQA-8 80層 bf16）");
    k.addStat("最大安全併發數", maxConc + " 條（" + (tight ? "容量告急，需加卡/量化" : "滿足併發規劃") + "）");
    k.note.textContent = "點選卡數與上下文長度：驗證 2×80 GB 跑 70B bf16 為何撐不住 32k 併發，以及擴卡後可用 KV 預算如何迅速放大。";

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
