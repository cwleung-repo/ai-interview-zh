/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RoPE (Rotary Position Embedding) dual-frequency 2D rotation phase dials (High-freq pair for
 *   local order vs Low-freq pair for long-range distance) + relative dot-product property R(m)^T R(n)=R(n-m)
 *   across in-context, naive extrapolation, PI compression, and Base-theta / YaRN band scaling,
 *   grounded in knowledge/full/t0.json["t0q6"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "inlen",
      shortM: "训练长度内",
      shortD: "训练区间内：高频管局部 + 低频管长距",
      hiAngle: 120, loAngle: 35, // degrees on phase dials (schematic)
      hiStatus: "角度清晰（分辨相邻 token）",
      loStatus: "单调慢转（分辨长距偏移）",
      extrap: "R(m)ᵀR(n) = R(n−m) 精确相对性",
      warn: false,
      descD: "RoPE 无额外参数，把每对维度做旋转使内积只剩位置差 n−m；高频快转保局部顺序，低频慢转保长距离。",
      descM1: "RoPE 旋转 q/k 使内积仅依赖相对距离 n−m，",
      descM2: "高频维度快转管局部，低频维度慢转管长距。"
    },
    {
      id: "naive",
      shortM: "直接超长外推!",
      shortD: "直接外推（只改 max_pos 不配 rope_scaling）",
      hiAngle: 315, loAngle: 245,
      hiStatus: "高频先入未见角度→局部乱!",
      loStatus: "分数分布漂移→复读/跑题",
      extrap: "配置能加载，一超训练长度立刻崩坏!",
      warn: true,
      descD: "只改 max_position_embeddings 不配 rope_scaling 会让高频先进入未见角度、分数漂移，表现为复读、跑题或漏指令。",
      descM1: "只改 max_pos 不配 scaling 会进入未见旋转角，",
      descM2: "高频维度先乱，模型出现复读、跑题与漏指令。"
    },
    {
      id: "pi",
      shortM: "位置插值 PI",
      shortD: "线性位置插值（PI）：压回训练区间但挤扁高频",
      hiAngle: 40, loAngle: 18,
      hiStatus: "高频被等比压缩→局部辨识下降",
      loStatus: "低频留在训练区（无未见角）",
      extrap: "缓解崩溃，代价是近邻分辨率受损",
      warn: true,
      descD: "线性插值把超长位置等比压回训练区间，避免了未见角度，但把负责局部顺序的高频也一起压扁，牺牲了近邻分辨力。",
      descM1: "位置插值把超长位置等比压回训练范围，",
      descM2: "代价是高频局部顺序分辨率被同步压缩。"
    },
    {
      id: "yarn",
      shortM: "调大Base / YaRN",
      shortD: "调大 Base(θ) 或 YaRN 分频段插值 + 温度补偿",
      hiAngle: 115, loAngle: 28,
      hiStatus: "保留高频局部（少插或不插）",
      loStatus: "拉长低频周期 + 温度补偿",
      extrap: "兼顾长距外推与局部细节（训推须同参!）",
      warn: false,
      descD: "调大 base(θ) 拉长低频周期，YaRN 进一步分频段插值并加温度补偿；训推 base/scaling 必须一致，前缀缓存须对齐偏移。",
      descM1: "调大 base(θ) 拉长低频，YaRN 分频插值保高频；",
      descM2: "训推 base/scaling 须一致，前缀缓存须对齐位置。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // start on Base-theta / YaRN
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种长度状态（或 Tab + 方向键）：对比 RoPE 高频局部旋转与低频长距旋转在外推时的表现。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function S(tag, attrs) {
    var el = k.S(tag, attrs || {});
    svg.appendChild(el);
    return el;
  }

  function drawDial(cx, cy, r, deg, title, subTxt, col, unseen) {
    S("circle", { cx: cx, cy: cy, r: r, fill: unseen ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.06)", stroke: col, "stroke-width": 1.4 });
    // Reference 0-deg axis (m=0)
    S("line", { x1: cx, y1: cy, x2: cx + r - 4, y2: cy, stroke: MUTE, "stroke-width": 1, "stroke-dasharray": "3 2" });
    // Rotated vector at deg
    var rad = (-deg * Math.PI) / 180;
    var ex = cx + (r - 6) * Math.cos(rad);
    var ey = cy + (r - 6) * Math.sin(rad);
    S("line", { x1: cx, y1: cy, x2: ex, y2: ey, stroke: col, "stroke-width": 2.2 });
    S("circle", { cx: ex, cy: ey, r: 3.5, fill: col });
    S("circle", { cx: cx, cy: cy, r: 2.5, fill: INK });
    T(cx, cy - r - 10, title, 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
    T(cx, cy + r + 18, subTxt, 11.5, { "text-anchor": "middle", fill: col, "font-weight": "600" });
  }

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;

    svg = k.svgBox("RoPE 旋转位置编码：高低频分工与长度外推机制");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RoPE 高低频二维旋转相量与长度外推机制交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "RoPE：高低频分工与长度外推" : "RoPE 旋转位置编码：R(m)ᵀR(n)=R(n−m) 相对性与高低频外推（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 状态，看高频局部与低频长距旋转角" : "点下方 4 种长度状态，观察高频维度（局部顺序）与低频维度（长距偏移）的相角变化", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Left two phase dials: High-freq vs Low-freq
      drawDial(124, pY + 108, 48, cur.hiAngle, "高频维度对（局部顺序）", "Δθ=" + cur.hiAngle + "°", cur.warn ? BROWN : BP, cur.warn);
      drawDial(286, pY + 108, 48, cur.loAngle, "低频维度对（长距偏移）", "Δθ=" + cur.loAngle + "°", cur.id === "naive" ? BROWN : BP, cur.id === "naive");

      S("line", { x1: 378, y1: pY + 16, x2: 378, y2: pY + pH - 16, stroke: RULE, "stroke-width": 1 });

      // Right 3 status rows
      var rx = 392, rw = W - 28 - rx;
      T(rx, pY + 24, cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "高频局部表现", v: cur.hiStatus },
        { k: "低频长距表现", v: cur.loStatus },
        { k: "外推与工程性", v: cur.extrap }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 42 + ri * 54;
        S("rect", { x: rx, y: ry, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 2 ? mainCol : RULE });
        T(rx + 10, ry + 17, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, ry + 35, r.v, 11.5, { fill: ri === 2 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      // Mobile: Dual small dials on top + 2 compact status boxes below
      drawDial(104, pY + 68, 34, cur.hiAngle, "高频(局部)", "Δθ=" + cur.hiAngle + "°", cur.warn ? BROWN : BP, cur.warn);
      drawDial(256, pY + 68, 34, cur.loAngle, "低频(长距)", "Δθ=" + cur.loAngle + "°", cur.id === "naive" ? BROWN : BP, cur.id === "naive");

      S("rect", { x: 26, y: pY + 138, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(34, pY + 156, "高频：" + cur.hiStatus.slice(0, 20), 11.5, { fill: INK, "font-weight": "600" });
      T(34, pY + 176, "低频：" + cur.loStatus.slice(0, 20), 11.5, { fill: MUTE });

      S("rect", { x: 26, y: pY + 194, width: W - 52, height: 48, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(34, pY + 213, "外推表现：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 233, cur.extrap.slice(0, 23), 11.5, { fill: mainCol, "font-weight": "700" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "核心区分：RoPE 无可学参数且不是加到 embedding 上，而是旋转 q/k 兼容 KV cache（不兼容线性注意力）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "对比 ALiBi：ALiBi 加线性距离惩罚天然单调外推，但强行压制长距离信息；前缀缓存复用须保位置偏移一致。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "性质：旋转 q/k 无额外参数，兼容 KV Cache", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "前缀缓存块须对应相同位置偏移，否则 KV 错位。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("高频局部维度状态", cur.hiStatus);
    k.addStat("低频长距维度状态", cur.loStatus);
    k.addStat("相对位置与外推", cur.extrap);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "自注意力本身置换等变，RoPE 用无参旋转矩阵让点积仅依赖相对距离 n−m；高频管局部、低频管长距，外推须调大 base(θ) 或做 YaRN 分频插值并保训推配置一致。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
