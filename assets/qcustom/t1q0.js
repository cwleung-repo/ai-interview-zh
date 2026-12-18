/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Log-Log Roofline Model for LLM Prefill vs Decode (Bandwidth-Bound vs Compute-Bound)
 *   grounded strictly in knowledge/full/t1.json["t1q0"] (两个阶段两张图 / roofline 决定方向 / batch 红利).
 * - Exact roofline math on a disclosed reference fp16 GPU (Peak=1000 TFLOPs/s, BW=3.2 TB/s, knee I*=312.5 FLOPs/B):
 *   effective perf = min(Peak, I * BW), compute utilization = min(1, I / I*).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q0"] = function (k) {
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

  // Disclosed reference GPU constants (示意参考卡：Peak 1000 TFLOPs/s, BW 3.2 TB/s => knee I* = 312.5)
  var PEAK = 1000;
  var BW = 3.2; // TB/s -> I (FLOPs/B) * 3.2 = TFLOPs/s
  var KNEE = PEAK / BW; // 312.5

  var POINTS = [
    {
      label: "Decode B=1", mobLab: "Dec B=1", I: 1, stage: "Decode（GEMV）",
      metric: "TPOT / ITL",
      opt: "GQA / KV 量化 / 投机解码",
      descD: "单请求每步读整份权重只算 1 个 token，算力几乎空转，完全被显存带宽卡死。",
      descM: ["每步读整份权重仅算 1 token，", "算力几乎闲置，完全受带宽限制。"]
    },
    {
      label: "Decode B=16", mobLab: "Dec B=16", I: 16, stage: "Decode（小批）",
      metric: "吞吐 ↑ · TPOT 略升",
      opt: "继续合批摊薄权重读取",
      descD: "同一份权重摊给 16 条请求，算术强度涨 16×，仍处带宽区，加 batch 仍有显著红利。",
      descM: ["同份权重摊给 16 请求，仍处带宽区，", "继续增大 batch 单位成本仍下降。"]
    },
    {
      label: "Decode B=128", mobLab: "Dec B=128", I: 128, stage: "Decode（大批）",
      metric: "逼近拐点 · 高吞吐",
      opt: "控 KV 预算防长文 OOM",
      descD: "算力利用率爬升至 41%，接近带宽/算力拐点；此时 KV 缓存读取占比显著抬头。",
      descM: ["利用率达 41% 逼近拐点，", "此时长上下文 KV 带宽开始凸显。"]
    },
    {
      label: "Decode B=512", mobLab: "Dec B=512", I: 512, stage: "Decode（过拐点）",
      metric: "延迟 ↑ · 吞吐封顶",
      opt: "换 FP8 / 切多卡降并发",
      descD: "越过拐点进入算力受限区：继续加 batch 不再增吞吐，只会拉长每步 ITL 延迟。",
      descM: ["越过拐点进入算力区：", "再加 batch 只增延迟不增吞吐。"]
    },
    {
      label: "Prefill T=2048", mobLab: "Prefill 2k", I: 2048, stage: "Prefill（大 GEMM）",
      metric: "TTFT（首字延迟）",
      opt: "FP8 / FlashAttention / 大 Tile",
      descD: "整段 prompt 一次性大矩阵乘，稳落算力上限区；优化方向与 Decode 完全相反。",
      descM: ["整段 prompt 大矩阵乘打满算力；", "应上 FP8 与 FlashAttention 降 TTFT。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同 Decode batch 与 Prefill 工况，在 Roofline 曲线上看瓶颈怎样跨过拐点。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var pt = POINTS[cur];
    var perf = Math.min(PEAK, pt.I * BW);
    var util = (perf / PEAK) * 100;
    var isMem = pt.I < KNEE;

    var svg = k.svgBox("Prefill 与 Decode 的 Roofline 瓶颈分界");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "大模型推理 Prefill 与 Decode 在 Roofline 曲线上的算术强度交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "Roofline：Prefill 算力 vs Decode 带宽" : "Roofline 决定优化方向：Prefill 卡算力，Decode 卡显存带宽", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "参考卡：1000T / 3.2TB/s（拐点 I*=313）" : "参考卡（示意）：峰值 1000 TFLOPs/s，带宽 3.2 TB/s → 拐点 I* = 312.5 FLOPs/Byte（双对数坐标）", 11.5, { fill: MUTE }));

    // 5 operating point selector buttons
    var btnH = 32, gap = 6;
    POINTS.forEach(function (item, idx) {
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
      var col = item.I < KNEE ? BROWN : BP;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobLab : item.label, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.label + "，算术强度 " + item.I + "，瓶颈：" + (item.I < KNEE ? "带宽受限" : "算力受限")
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % POINTS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + POINTS.length - 1) % POINTS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Log-log Roofline Plot: X in [1, 4096], Y in [1, 2000]
    var pY = mob ? 132 : 100;
    var pH = mob ? 276 : 262;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 48 : 64), cR = W - padX - (mob ? 18 : 28);
    var cT = pY + 26, cB = pY + pH - 38;
    var cW = cR - cL, cH = cB - cT;
    var logXMin = 0, logXMax = Math.log10(4096);
    var logYMin = 0, logYMax = Math.log10(2000);
    function lx(v) { return cL + ((Math.log10(v) - logXMin) / (logXMax - logXMin)) * cW; }
    function ly(v) { return cB - ((Math.log10(v) - logYMin) / (logYMax - logYMin)) * cH; }

    // Background zone shading left/right of KNEE
    var xKnee = lx(KNEE);
    svg.appendChild(k.S("rect", { x: cL, y: cT, width: xKnee - cL, height: cB - cT, fill: "var(--svg-tint-brown)" }));
    svg.appendChild(k.S("rect", { x: xKnee, y: cT, width: cR - xKnee, height: cB - cT, fill: "var(--svg-tint-blue)" }));

    // Grid ticks X: 1, 10, 100, 1000
    [1, 10, 100, 1000].forEach(function (v) {
      var gx = lx(v);
      svg.appendChild(k.S("line", { x1: gx, y1: cT, x2: gx, y2: cB, stroke: RULE, "stroke-width": 1, "stroke-dasharray": "3,3" }));
      svg.appendChild(T(gx, cB + 15, String(v), 11.5, { "text-anchor": "middle", fill: MUTE }));
    });
    // Grid ticks Y: 1, 10, 100, 1000
    [1, 10, 100, 1000].forEach(function (v) {
      var gy = ly(v);
      svg.appendChild(k.S("line", { x1: cL, y1: gy, x2: cR, y2: gy, stroke: RULE, "stroke-width": 1, "stroke-dasharray": "3,3" }));
      svg.appendChild(T(cL - 6, gy + 4, v === 1000 ? "1k" : String(v), 11.5, { "text-anchor": "end", fill: MUTE }));
    });

    // Axes & titles
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "有效算力 (TFLOPs/s)", 11.5, { "font-weight": 600, fill: INK }));
    svg.appendChild(T(cL + cW / 2, cB + 31, "算术强度 I (FLOPs / Byte，对数轴)", 11.5, { "text-anchor": "middle", fill: INK }));

    // Knee vertical dashed line (starts at roofline corner so it never cuts the knee label above)
    svg.appendChild(k.S("line", { x1: xKnee, y1: ly(PEAK), x2: xKnee, y2: cB, stroke: INK, "stroke-width": 1.2, "stroke-dasharray": "4,3", "stroke-opacity": 0.6 }));
    svg.appendChild(T(xKnee - 6, cB - 8, "带宽受限区", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BROWN }));
    svg.appendChild(T(xKnee + 6, cB - 8, "算力受限区", 11.5, { "font-weight": 700, fill: BP }));

    // Roofline ceiling line: (1, 3.2) -> (KNEE, 1000) -> (4096, 1000)
    var roofD = "M " + lx(1) + " " + ly(BW) + " L " + xKnee + " " + ly(PEAK) + " L " + lx(4096) + " " + ly(PEAK);
    svg.appendChild(k.S("path", { d: roofD, fill: "none", stroke: INK, "stroke-width": 2.4 }));
    svg.appendChild(T(xKnee, ly(PEAK) - 12, "拐点 I*≈313", 11.5, { "text-anchor": "middle", "font-weight": 600, fill: INK }));

    // Plot all 5 operating points
    POINTS.forEach(function (item, idx) {
      var x = lx(item.I), y = ly(Math.min(PEAK, item.I * BW));
      var active = idx === cur;
      var col = item.I < KNEE ? BROWN : BP;
      if (active) {
        svg.appendChild(k.S("line", { x1: x, y1: y, x2: x, y2: cB, stroke: col, "stroke-width": 1.3, "stroke-dasharray": "3,3" }));
      }
      svg.appendChild(k.S("circle", { cx: x, cy: y, r: active ? 7.5 : 4.5, fill: active ? col : BG, stroke: col, "stroke-width": 2.2 }));
      if (active) {
        var labRight = idx < 3;
        svg.appendChild(T(labRight ? x + 10 : x - 10, y + (idx >= 3 ? 18 : 4), item.mobLab + " (" + Math.round(Math.min(PEAK, item.I * BW)) + "T)", 11.5, {
          "text-anchor": labRight ? "start" : "end", "font-weight": 700, fill: col
        }));
      }
    });

    // Bottom takeaway strip
    var botY = pY + pH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: isMem ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: isMem ? BROWN : BP, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, pt.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, pt.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "对应手段：" + pt.opt, 11.5, { "font-weight": 700, fill: isMem ? BROWN : BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, pt.label + "：" + pt.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "对应指标：" + pt.metric + " ｜ 正确优化手段：" + pt.opt, 11.5, { "font-weight": 600, fill: isMem ? BROWN : BP }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("算术强度 I / 拐点 I*", pt.I + " / " + KNEE.toFixed(0) + " FLOPs/B");
    k.addStat("有效算力利用率", util.toFixed(1) + "%（" + perf.toFixed(1) + " / " + PEAK + " TFLOPs/s）");
    k.addStat("当前瓶颈与抓手", (isMem ? "带宽受限 → " : "算力受限 → ") + pt.opt);
    k.note.textContent = "点选 5 个工况：观察 Decode 靠增大 batch 爬坡摊薄权重读取，而跨过拐点或进入 Prefill 后必须改用算力侧优化。";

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
