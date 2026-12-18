/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Log-Log Roofline Model for LLM Prefill vs Decode (Bandwidth-Bound vs Compute-Bound)
 *   grounded strictly in knowledge/full/t1.json["t1q0"] (兩個階段兩張圖 / roofline 決定方向 / batch 紅利).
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
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  // Disclosed reference GPU constants (示意參考卡：Peak 1000 TFLOPs/s, BW 3.2 TB/s => knee I* = 312.5)
  var PEAK = 1000;
  var BW = 3.2; // TB/s -> I (FLOPs/B) * 3.2 = TFLOPs/s
  var KNEE = PEAK / BW; // 312.5

  var POINTS = [
    {
      label: "Decode B=1", mobLab: "Dec B=1", I: 1, stage: "Decode（GEMV）",
      metric: "TPOT / ITL",
      opt: "GQA / KV 量化 / 投機解碼",
      descD: "單請求每步讀整份權重只算 1 個 token，算力幾乎空轉，完全被視訊記憶體頻寬卡死。",
      descM: ["每步讀整份權重僅算 1 token，", "算力幾乎閒置，完全受頻寬限制。"]
    },
    {
      label: "Decode B=16", mobLab: "Dec B=16", I: 16, stage: "Decode（小批）",
      metric: "吞吐 ↑ · TPOT 略升",
      opt: "繼續合批攤薄權重讀取",
      descD: "同一份權重攤給 16 條請求，算術強度漲 16×，仍處頻寬區，加 batch 仍有顯著紅利。",
      descM: ["同份權重攤給 16 請求，仍處頻寬區，", "繼續增大 batch 單位成本仍下降。"]
    },
    {
      label: "Decode B=128", mobLab: "Dec B=128", I: 128, stage: "Decode（大批）",
      metric: "逼近拐點 · 高吞吐",
      opt: "控 KV 預算防長文 OOM",
      descD: "算力利用率爬升至 41%，接近頻寬/算力拐點；此時 KV 快取讀取佔比顯著抬頭。",
      descM: ["利用率達 41% 逼近拐點，", "此時長上下文 KV 頻寬開始凸顯。"]
    },
    {
      label: "Decode B=512", mobLab: "Dec B=512", I: 512, stage: "Decode（過拐點）",
      metric: "延遲 ↑ · 吞吐封頂",
      opt: "換 FP8 / 切多卡降併發",
      descD: "越過拐點進入算力受限區：繼續加 batch 不再增吞吐，只會拉長每步 ITL 延遲。",
      descM: ["越過拐點進入算力區：", "再加 batch 只增延遲不增吞吐。"]
    },
    {
      label: "Prefill T=2048", mobLab: "Prefill 2k", I: 2048, stage: "Prefill（大 GEMM）",
      metric: "TTFT（首字延遲）",
      opt: "FP8 / FlashAttention / 大 Tile",
      descD: "整段 prompt 一次性大矩陣乘，穩落算力上限區；最佳化方向與 Decode 完全相反。",
      descM: ["整段 prompt 大矩陣乘打滿算力；", "應上 FP8 與 FlashAttention 降 TTFT。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選不同 Decode batch 與 Prefill 工況，在 Roofline 曲線上看瓶頸怎樣跨過拐點。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var pt = POINTS[cur];
    var perf = Math.min(PEAK, pt.I * BW);
    var util = (perf / PEAK) * 100;
    var isMem = pt.I < KNEE;

    var svg = k.svgBox("Prefill 與 Decode 的 Roofline 瓶頸分界");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "大模型推理 Prefill 與 Decode 在 Roofline 曲線上的算術強度互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "Roofline：Prefill 算力 vs Decode 頻寬" : "Roofline 決定最佳化方向：Prefill 卡算力，Decode 卡視訊記憶體頻寬", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "參考卡：1000T / 3.2TB/s（拐點 I*=313）" : "參考卡（示意）：峰值 1000 TFLOPs/s，頻寬 3.2 TB/s → 拐點 I* = 312.5 FLOPs/Byte（雙對數座標）", 11.5, { fill: MUTE }));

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
        "aria-label": item.label + "，算術強度 " + item.I + "，瓶頸：" + (item.I < KNEE ? "頻寬受限" : "算力受限")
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
    svg.appendChild(T(cL + cW / 2, cB + 31, "算術強度 I (FLOPs / Byte，對數軸)", 11.5, { "text-anchor": "middle", fill: INK }));

    // Knee vertical dashed line (starts at roofline corner so it never cuts the knee label above)
    svg.appendChild(k.S("line", { x1: xKnee, y1: ly(PEAK), x2: xKnee, y2: cB, stroke: INK, "stroke-width": 1.2, "stroke-dasharray": "4,3", "stroke-opacity": 0.6 }));
    svg.appendChild(T(xKnee - 6, cB - 8, "頻寬受限區", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BROWN }));
    svg.appendChild(T(xKnee + 6, cB - 8, "算力受限區", 11.5, { "font-weight": 700, fill: BP }));

    // Roofline ceiling line: (1, 3.2) -> (KNEE, 1000) -> (4096, 1000)
    var roofD = "M " + lx(1) + " " + ly(BW) + " L " + xKnee + " " + ly(PEAK) + " L " + lx(4096) + " " + ly(PEAK);
    svg.appendChild(k.S("path", { d: roofD, fill: "none", stroke: INK, "stroke-width": 2.4 }));
    svg.appendChild(T(xKnee, ly(PEAK) - 12, "拐點 I*≈313", 11.5, { "text-anchor": "middle", "font-weight": 600, fill: INK }));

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
      svg.appendChild(T(padX + 12, botY + 69, "對應手段：" + pt.opt, 11.5, { "font-weight": 700, fill: isMem ? BROWN : BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, pt.label + "：" + pt.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "對應指標：" + pt.metric + " ｜ 正確最佳化手段：" + pt.opt, 11.5, { "font-weight": 600, fill: isMem ? BROWN : BP }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("算術強度 I / 拐點 I*", pt.I + " / " + KNEE.toFixed(0) + " FLOPs/B");
    k.addStat("有效算力利用率", util.toFixed(1) + "%（" + perf.toFixed(1) + " / " + PEAK + " TFLOPs/s）");
    k.addStat("當前瓶頸與抓手", (isMem ? "頻寬受限 → " : "算力受限 → ") + pt.opt);
    k.note.textContent = "點選 5 個工況：觀察 Decode 靠增大 batch 爬坡攤薄權重讀取，而跨過拐點或進入 Prefill 後必須改用算力側最佳化。";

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
