/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Live INT4 Symmetric Quantization of an 8-element vector containing 1 outlier
 *   comparing Per-Tensor vs Per-Group (g=4) vs Salient-Channel Protection (AWQ/SmoothQuant),
 *   grounded strictly in knowledge/full/t1.json["t1q5"] (压权重与压激活 / scale 粒度决定精度).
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
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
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
      id: "tensor", name: "Per-Tensor（1 个 scale）", mobName: "Per-Tensor",
      hw: "只压权重→提速 Decode；极省查表但精度崩塌",
      descD: "1 个 11.9 离群通道把全局 scale 拉爆到 1.70，7 个正常通道几乎全被压成 0，整层表达塌陷。",
      descM: ["单个 11.9 离群值拉爆全局 scale=1.70，", "7 个正常通道大量归零，整层崩塌。"]
    },
    {
      id: "group", name: "Per-Group（每 4 个一组）", mobName: "Per-Group",
      hw: "反量化多一次组 scale 查表，业界 W4A16 主流",
      descD: "切分成两组后，前 4 个正常通道不再受离群值污染（scale=0.13），仅离群所在小组受损。",
      descM: ["拆成 2 组后，前组 scale 降至 0.13，", "只剩离群值所在后组受到精度牵连。"]
    },
    {
      id: "awq", name: "AWQ / 显著通道保护", mobName: "显著通道保护",
      hw: "保留极少数显著通道高精度或迁移缩放因子",
      descD: "把离群通道单独缩放/高精度保护，其余 7 个正常通道共享极细 scale=0.13，误差骤降 92%。",
      descM: ["单独保护离群通道，其余 7 通道共享", "细粒度 scale=0.13，误差骤降 92%。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 3 种 INT4 量化粒度，看单个离群通道如何压垮正常权重以及分组/保护的精度收益。";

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

    var svg = k.svgBox("量化粒度与离群值：INT4 实时反量化误差对比");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "INT4 Per-Tensor、Per-Group 与显著通道保护量化误差实时计算图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "INT4 量化粒度：离群值如何毁掉整层" : "Scale 粒度决定精度：1 个离群通道在不同 INT4 粒度下的实算误差", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "8 通道示意向量（#8 为 11.9 离群值）" : "8 通道示意向量（前 7 通道 ∈ [-0.8, 0.9]，第 8 通道离群值 11.9），实算 INT4 [-7, +7] 误差", 11.5, { fill: MUTE }));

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
        "aria-label": item.name + "，正常通道平均误差 " + quantize(item.id).mae.toFixed(3)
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
    svg.appendChild(T(padX + 12, chY + 21, mob ? "前 7 通道误差 |x − x̂|（#8 为 11.9 离群）" : "7 个正常通道的反量化绝对误差 |x − x̂|（越低越准；#8 为 11.9 离群通道）", 11.5, { "font-weight": 700, fill: INK }));

    var cL = padX + (mob ? 42 : 58), cR = W - padX - (mob ? 18 : 26);
    var cT = chY + 56, cB = chY + chH - (mob ? 60 : 52);
    var cW = cR - cL, cH = cB - cT;
    var maxErr = 0.90;

    // Group boundary divider in Per-Group mode
    if (m.id === "group") {
      var divX = cL + (4 / 8) * cW;
      svg.appendChild(k.S("line", { x1: divX, y1: cT - 14, x2: divX, y2: cB + 38, stroke: BP, "stroke-width": 1.3, "stroke-dasharray": "4,3" }));
      svg.appendChild(T(divX - 6, cT - 14, "组 1（s=0.13）", 11.5, { "text-anchor": "end", "font-weight": 600, fill: BP }));
      svg.appendChild(T(divX + 6, cT - 14, "组 2（s=1.70）", 11.5, { "font-weight": 600, fill: BROWN }));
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
        svg.appendChild(T(cx, cT + (cB - cT) / 2, m.id === "awq" ? "保" : "离", 12, { "text-anchor": "middle", "font-weight": 700, fill: m.id === "awq" ? BP : BROWN }));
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
      svg.appendChild(T(padX + 12, botY + 69, "铁律：只压权重提 Decode，权+激同压才提 Prefill。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, m.name + "：" + m.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "硬件区分：W4A16 只降显存与 Decode 带宽；W8A8 / FP8 同时压激活才用低精度 Tensor Core 提速 Prefill。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("正常通道平均误差 MAE", res.mae.toFixed(3) + (cur === 0 ? "（基准）" : "（降 " + errDrop.toFixed(0) + "%）"));
    k.addStat("正常通道被压成 q=0 数量", res.zeros + " / 7 个");
    k.addStat("加速与工程取舍", m.hw);
    k.note.textContent = "点选 3 种量化粒度：观察 Per-Tensor 下 q=0 塌陷与误差暴涨，以及 Per-Group / AWQ 如何精准恢复正常通道精度。";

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
