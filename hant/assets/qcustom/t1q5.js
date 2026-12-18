/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Live INT4 Symmetric Quantization of an 8-element vector containing 1 outlier
 *   comparing Per-Tensor vs Per-Group (g=4) vs Salient-Channel Protection (AWQ/SmoothQuant),
 *   grounded strictly in knowledge/full/t1.json["t1q5"] (壓權重與壓啟用 / scale 粒度決定精度).
 * - Exact live math: q_i = round(x_i / s), s = max(|x|) / 7, x_hat_i = q_i * s; computes exact
 *   normal-channel MAE & quantized-zero collapse rate directly from the vector.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q5"] = function (k) {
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

  // Disclosed illustrative 8-channel vector with 1 outlier at index 7 (示意)
  var X = [0.42, -0.71, 0.88, -0.54, 0.63, -0.79, 0.35, 11.9];
  var QMAX = 7; // signed INT4 [-7..+7]

  var MODES = [
    {
      id: "tensor", name: "Per-Tensor（1 個 scale）", mobName: "Per-Tensor",
      hw: "只壓權重→提速 Decode；極省查表但精度崩塌",
      descD: "1 個 11.9 離群通道把全域性 scale 拉爆到 1.70，7 個正常通道幾乎全被壓成 0，整層表達塌陷。",
      descM: ["單個 11.9 離群值拉爆全域性 scale=1.70，", "7 個正常通道大量歸零，整層崩塌。"]
    },
    {
      id: "group", name: "Per-Group（每 4 個一組）", mobName: "Per-Group",
      hw: "反量化多一次組 scale 查表，業界 W4A16 主流",
      descD: "切分成兩組後，前 4 個正常通道不再受離群值汙染（scale=0.13），僅離群所在小組受損。",
      descM: ["拆成 2 組後，前組 scale 降至 0.13，", "只剩離群值所在後組受到精度牽連。"]
    },
    {
      id: "awq", name: "AWQ / 顯著通道保護", mobName: "顯著通道保護",
      hw: "保留極少數顯著通道高精度或遷移縮放因子",
      descD: "把離群通道單獨縮放/高精度保護，其餘 7 個正常通道共享極細 scale=0.13，誤差驟降 92%。",
      descM: ["單獨保護離群通道，其餘 7 通道共享", "細粒度 scale=0.13，誤差驟降 92%。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 3 種 INT4 量化粒度，看單個離群通道如何壓垮正常權重以及分組/保護的精度收益。";

  function quantize(modeId) {
    var out = [];
    if (modeId === "tensor") {
      var s = Math.max.apply(null, X.map(Math.abs)) / QMAX;
      X.forEach(function (v) {
        var q = Math.round(v / s);
        out.push({ x: v, q: q, xh: q * s, s: s, err: Math.abs(v - q * s) });
      });
    } else if (modeId === "group") {
      var s1 = Math.max.apply(null, X.slice(0, 4).map(Math.abs)) / QMAX;
      var s2 = Math.max.apply(null, X.slice(4, 8).map(Math.abs)) / QMAX;
      X.forEach(function (v, i) {
        var s = i < 4 ? s1 : s2;
        var q = Math.round(v / s);
        out.push({ x: v, q: q, xh: q * s, s: s, err: Math.abs(v - q * s) });
      });
    } else {
      // Salient channel #7 protected in fp16; normal channels 0..6 quantized together
      var sN = Math.max.apply(null, X.slice(0, 7).map(Math.abs)) / QMAX;
      X.forEach(function (v, i) {
        if (i === 7) {
          out.push({ x: v, q: "fp16", xh: v, s: 0, err: 0 });
        } else {
          var q = Math.round(v / sN);
          out.push({ x: v, q: q, xh: q * sN, s: sN, err: Math.abs(v - q * sN) });
        }
      });
    }
    var normErrs = out.slice(0, 7).map(function (o) { return o.err; });
    var mae = normErrs.reduce(function (a, b) { return a + b; }, 0) / 7;
    var zeros = out.slice(0, 7).filter(function (o) { return o.q === 0; }).length;
    return { items: out, mae: mae, zeros: zeros };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var m = MODES[cur];
    var res = quantize(m.id);
    var baseMae = quantize("tensor").mae;
    var errDrop = (1 - res.mae / baseMae) * 100;

    var svg = k.svgBox("量化粒度與離群值：INT4 即時反量化誤差對比");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "INT4 Per-Tensor、Per-Group 與顯著通道保護量化誤差即時計算圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "INT4 量化粒度：離群值如何毀掉整層" : "Scale 粒度決定精度：1 個離群通道在不同 INT4 粒度下的實算誤差", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "8 通道示意向量（#8 為 11.9 離群值）" : "8 通道示意向量（前 7 通道 ∈ [-0.8, 0.9]，第 8 通道離群值 11.9），實算 INT4 [-7, +7] 誤差", 11.5, { fill: MUTE }));

    // 3 Mode selector buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 2) / 3;
    MODES.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      var col = idx === 0 ? BROWN : BP;
      svg.appendChild(k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + btnW / 2, btnY + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，正常通道平均誤差 " + quantize(item.id).mae.toFixed(3)
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % MODES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + MODES.length - 1) % MODES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Main panel: Bar chart of per-channel quantization error |x - x_hat| for normal channels 1..7 + outlier #8 badge
    var chY = 100, chH = mob ? 290 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, mob ? "前 7 通道誤差 |x − x̂|（#8 為 11.9 離群）" : "7 個正常通道的反量化絕對誤差 |x − x̂|（越低越準；#8 為 11.9 離群通道）", 11.5, { "font-weight": 700, fill: INK }));

    var cL = padX + (mob ? 42 : 58), cR = W - padX - (mob ? 18 : 26);
    var cT = chY + 56, cB = chY + chH - (mob ? 60 : 52);
    var cW = cR - cL, cH = cB - cT;
    var maxErr = 0.90;

    // Group boundary divider in Per-Group mode
    if (m.id === "group") {
      var divX = cL + (4 / 8) * cW;
      svg.appendChild(k.S("line", { x1: divX, y1: cT - 14, x2: divX, y2: cB + 38, stroke: BP, "stroke-width": 1.3, "stroke-dasharray": "4,3" }));
      svg.appendChild(T(divX - 6, cT - 14, "組 1（s=0.13）", 11.5, { "text-anchor": "end", "font-weight": 600, fill: BP }));
      svg.appendChild(T(divX + 6, cT - 14, "組 2（s=1.70）", 11.5, { "font-weight": 600, fill: BROWN }));
    }

    // Y gridlines 0.0, 0.45, 0.90
    [0, 0.45, 0.90].forEach(function (v) {
      var gy = cB - (v / maxErr) * cH;
      svg.appendChild(k.S("line", { x1: cL, y1: gy, x2: cR, y2: gy, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, gy + 4, v.toFixed(2), 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));

    var slotW = cW / 8;
    var barW = Math.min(mob ? 24 : 44, slotW - 10);
    res.items.forEach(function (it, i) {
      var cx = cL + (i + 0.5) * slotW;
      var isOut = i === 7;
      if (isOut) {
        // Outlier callout pill column
        svg.appendChild(k.S("rect", {
          x: cx - barW / 2, y: cT + 18, width: barW, height: cB - cT - 18, rx: 4,
          fill: m.id === "awq" ? "var(--svg-tint-blue-hi)" : "var(--svg-tint-brown-hi)",
          stroke: m.id === "awq" ? BP : BROWN, "stroke-width": 1.2, "stroke-dasharray": "4,2"
        }));
        svg.appendChild(T(cx, cT + (cB - cT) / 2, m.id === "awq" ? "保" : "離", 12, { "text-anchor": "middle", "font-weight": 700, fill: m.id === "awq" ? BP : BROWN }));
        svg.appendChild(T(cx, cT + (cB - cT) / 2 + 18, "11.9", 11.5, { "text-anchor": "middle", fill: m.id === "awq" ? BP : BROWN }));
      } else {
        var bh = Math.max(3, (Math.min(maxErr, it.err) / maxErr) * cH);
        var by = cB - bh;
        var bad = it.err > 0.25;
        svg.appendChild(k.S("rect", {
          x: cx - barW / 2, y: by, width: barW, height: bh, rx: 3,
          fill: bad ? BROWN : BP
        }));
        svg.appendChild(T(cx, by - 5, it.err.toFixed(2), 11.5, {
          "text-anchor": "middle", "font-weight": 600, fill: bad ? BROWN : BP
        }));
      }
      // Channel index & quantized integer q_i
      svg.appendChild(T(cx, cB + 16, "#" + (i + 1), 11.5, { "text-anchor": "middle", fill: INK }));
      svg.appendChild(T(cx, cB + 33, isOut && m.id === "awq" ? "fp16" : ("q=" + it.q), 11.5, {
        "text-anchor": "middle", "font-weight": it.q === 0 ? 700 : 400,
        fill: it.q === 0 ? BROWN : MUTE
      }));
    });

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: cur === 0 ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: cur === 0 ? BROWN : BP, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, m.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, m.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "鐵律：只壓權重提 Decode，權+激同壓才提 Prefill。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, m.name + "：" + m.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "硬體區分：W4A16 只降視訊記憶體與 Decode 頻寬；W8A8 / FP8 同時壓啟用才用低精度 Tensor Core 提速 Prefill。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("正常通道平均誤差 MAE", res.mae.toFixed(3) + (cur === 0 ? "（基準）" : "（降 " + errDrop.toFixed(0) + "%）"));
    k.addStat("正常通道被壓成 q=0 數量", res.zeros + " / 7 個");
    k.addStat("加速與工程取捨", m.hw);
    k.note.textContent = "點選 3 種量化粒度：觀察 Per-Tensor 下 q=0 塌陷與誤差暴漲，以及 Per-Group / AWQ 如何精準恢復正常通道精度。";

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
