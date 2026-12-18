/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: FlashAttention HBM vs SRAM IO-Awareness (Standard O(T^2) HBM round-trips vs
 *   SRAM tiling + exact Online Softmax rescaling + Backward recomputation O(T) memory +
 *   FlashDecoding split-KV & causal upper-triangle skip), grounded in knowledge/full/t0.json["t0q4"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "std",
      shortM: "标准注意力",
      shortD: "标准实现：物化 T×T 矩阵反复读写 HBM",
      hbmMem: "O(T²)（存满 T×T 分数与概率矩阵）",
      exact: "数学精确（一次性 Softmax）",
      flops: "标准 FLOPs（但算力卡死在慢速 HBM IO）",
      hbmTrips: 4, // schematic HBM full-matrix passes
      warn: true,
      descD: "瓶颈是 IO 不是 FLOPs！标准实现要把 T×T 分数矩阵反复写回慢速 HBM 再读出做 softmax，读写量随 T² 爆炸。",
      descM1: "标准注意力反复把 T×T 分数矩阵写回慢速 HBM，",
      descM2: "瓶颈是显存 IO 而非 FLOPs，长序列直接 OOM。"
    },
    {
      id: "fwd",
      shortM: "片上分块前向",
      shortD: "FlashAttention 前向：SRAM 分块 + Online Softmax",
      hbmMem: "O(T)（不物化 T×T，只存输出与行统计）",
      exact: "数学完全等价!（非近似/非稀疏注意力）",
      flops: "FLOPs 没少，但大幅砍掉慢速 HBM 往返",
      hbmTrips: 1,
      warn: false,
      descD: "把 Q/K/V 分块搬进比 HBM 快一个量级的片上 SRAM，维护 running max 与 sum 按指数差重缩放，精确等价一次性 softmax。",
      descM1: "分块进高速 SRAM 用 running max/sum 精确重缩放，",
      descM2: "与标准 softmax 数学完全等价，绝非近似注意力。"
    },
    {
      id: "bwd",
      shortM: "反向重算省显存",
      shortD: "反向传播：用算力重算换 O(T) 激活显存",
      hbmMem: "O(T)（前向只留输出 O 与行统计 m, l）",
      exact: "误差仅来自浮点结合序，无精度损失",
      flops: "多一次前向重算，但比读写 T×T HBM 更划算",
      hbmTrips: 1,
      warn: false,
      descD: "前向不存 T×T 矩阵，反向时按保存的统计量在 SRAM 重算分数块；用廉价算力换珍贵显存与带宽，让长序列训练落地。",
      descM1: "前向只存输出与行统计量，反向在 SRAM 重算分数，",
      descM2: "把激活显存从 O(T²) 降到 O(T) 让长序列能训练。"
    },
    {
      id: "limits",
      shortM: "短序列/Decode",
      shortD: "适用边界：短序列 / Decode(FlashDecoding) / 因果跳块",
      hbmMem: "因果掩码跳过上三角块 → 省近半计算",
      exact: "注意 head_dim 超限静默回退与 mask 漏洞",
      flops: "Decode 仅 1 行 Q → 改切 KV 并行（FlashDecoding）",
      hbmTrips: 1,
      warn: false,
      descD: "极短序列分块反增开销；Decode 每步只有 1 行 Q 须改切 KV 维并行归约（FlashDecoding）；因果掩码跳上三角块省近半算力。",
      descM1: "Decode 只有 1 行 Q 须改切 KV（FlashDecoding），",
      descM2: "因果掩码跳过上三角省近半计算，防 head_dim 回退。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on SRAM tiling + online softmax
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个机制视角（或 Tab + 方向键）：理解 FlashAttention 如何通过 SRAM 分块与在线 Softmax 打破 HBM IO 墙。";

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

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;

    svg = k.svgBox("FlashAttention：HBM IO 瓶颈、SRAM 分块在线 Softmax 与反向重算");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "FlashAttention HBM 与 SRAM 分块 IO 架构交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "FlashAttention：省的是 HBM IO" : "FlashAttention 核心：减少 HBM 往返而非 FLOPs，数学完全精确", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 个视角，看片上 SRAM 分块与显存 O(T)" : "点下方 4 个视角，对比标准 O(T²) HBM 读写与片上 SRAM 在线 Softmax、反向重算", 11.5, {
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
      // Left: GPU Memory Hierarchy (HBM <-> SRAM) visual
      var hbmX = 28, hbmW = 282, hbmY = pY + 22;
      // HBM Box
      S("rect", {
        x: hbmX, y: hbmY, width: hbmW, height: 68, rx: 5,
        fill: cur.id === "std" ? "rgba(138,90,43,0.12)" : "rgba(100,116,139,0.08)",
        stroke: cur.id === "std" ? BROWN : RULE, "stroke-width": cur.id === "std" ? 1.5 : 1.1
      });
      T(hbmX + 12, hbmY + 22, "HBM 高带宽显存（容量大·速度慢）", 12, { fill: cur.id === "std" ? BROWN : INK, "font-weight": "700" });
      T(hbmX + 12, hbmY + 46, cur.id === "std" ? "存 Q,K,V + 反复读写完整 T×T 分数/概率矩阵!" : "仅读写 Q,K,V,O 与 O(T) 行统计量 (m, l)", 11.5, {
        fill: cur.id === "std" ? BROWN : BP, "font-weight": "600"
      });

      // Arrows between HBM and SRAM
      var midX = hbmX + hbmW / 2;
      S("line", { x1: midX, y1: hbmY + 70, x2: midX, y2: hbmY + 104, stroke: mainCol, "stroke-width": cur.id === "std" ? 3 : 1.6 });
      T(midX + 10, hbmY + 92, cur.id === "std" ? "O(T²) 频繁往返（IO 墙!）" : "分块载入·一次写回 O(T)", 11.5, {
        fill: mainCol, "font-weight": "700"
      });

      // SRAM Box
      var srY = hbmY + 106;
      S("rect", {
        x: hbmX, y: srY, width: hbmW, height: 68, rx: 5,
        fill: cur.id !== "std" ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.06)",
        stroke: cur.id !== "std" ? BP : RULE, "stroke-width": cur.id !== "std" ? 1.5 : 1
      });
      T(hbmX + 12, srY + 22, "片上 SRAM（容量小·快一个量级）", 12, { fill: cur.id !== "std" ? BP : INK, "font-weight": "700" });
      T(hbmX + 12, srY + 46, cur.id === "std" ? "算完一块即写回 HBM，未融合算子" : (cur.id === "limits" ? "跳因果上三角块 / Decode 切 KV 并行" : "融合 QKᵀ→Online Softmax→PV 算完丢弃"), 11.5, {
        fill: INK, "font-weight": "600"
      });

      // Right: 3-item specification cards
      var rx = 328, rw = W - 28 - rx;
      T(rx, pY + 24, cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      var cards = [
        { k: "激活显存复杂度", v: cur.hbmMem },
        { k: "数学精度与等价性", v: cur.exact },
        { k: "算力与 IO 账本", v: cur.flops }
      ];
      cards.forEach(function (cd, ci) {
        var cy = pY + 42 + ci * 54;
        S("rect", { x: rx, y: cy, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 0 ? mainCol : RULE });
        T(rx + 10, cy + 17, cd.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, cy + 35, cd.v, 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      S("rect", {
        x: 26, y: pY + 14, width: W - 52, height: 48, rx: 4,
        fill: cur.id === "std" ? "rgba(138,90,43,0.12)" : "rgba(100,116,139,0.08)",
        stroke: cur.id === "std" ? BROWN : RULE
      });
      T(34, pY + 32, "HBM 显存：" + (cur.id === "std" ? "反复读写完整 T×T!" : "仅存 Q,K,V,O + 行统计 O(T)"), 11.5, {
        fill: cur.id === "std" ? BROWN : BP, "font-weight": "700"
      });
      T(34, pY + 52, "↕ 片上 SRAM（带宽快 1 个量级）", 11.5, { fill: MUTE });

      var mCards = [
        { k: "显存", v: cur.hbmMem },
        { k: "精度", v: cur.exact },
        { k: "IO账", v: cur.flops }
      ];
      mCards.forEach(function (cd, ci) {
        var cy = pY + 76 + ci * 56;
        S("rect", { x: 26, y: cy, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 0 ? mainCol : RULE });
        T(34, cy + 18, cd.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, cy + 37, cd.v.slice(0, 24), 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "700" });
      });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "核心澄清：FlashAttention 是精确注意力（不是稀疏/近似），省的是 HBM IO 而非理论 FLOPs", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "工程排错：若观察到输出明显偏差，多半是 mask 或缩放系数写错；另防 head_dim 超限静默回退到慢路径。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "本质：精确注意力，靠分块省 HBM IO", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "输出明显偏差多半是 mask/缩放错，非 kernel 精度差。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("训练激活显存", cur.hbmMem);
    k.addStat("数学等价性", cur.exact);
    k.addStat("瓶颈与算力账", cur.flops);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "FlashAttention 通过片上 SRAM 分块与在线 Softmax（running max/sum 重缩放）消灭 T×T 矩阵的 HBM 往返，并在反向靠重算将显存压至 O(T)，数学上完全精确。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
