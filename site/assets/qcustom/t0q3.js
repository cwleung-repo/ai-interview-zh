/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multi-head Latent Attention (MLA) comparing standard MHA cache width (2*H*d_head) vs
 *   MLA structural compression (d_c=512 + decoupled RoPE d_h^R=64 = 576 from DeepSeek-V2), plus
 *   matrix absorption (W_dk into Q, W_dv into O) preventing per-step decompression slowdown,
 *   grounded in knowledge/full/t0.json["t0q3"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Exact DeepSeek-V2 structural dimensions: H=128, d_head=128 -> MHA=32768; MLA=512+64=576
  var MHA_DIM = 2 * 128 * 128; // 32768
  var MLA_C = 512, MLA_R = 64, MLA_DIM = MLA_C + MLA_R; // 576
  var RATIO = (MHA_DIM / MLA_DIM).toFixed(1); // 56.9x

  var MODES = [
    {
      id: "mha",
      shortM: "传统MHA全存",
      shortD: "传统 MHA：每 token 存 2×H×d_head",
      cacheDim: MHA_DIM,
      absorb: "无需吸收（直接算 QKᵀ）",
      rope: "直接作用在完整 K 上",
      speed: "长上下文 KV 显存爆炸（限制并发）",
      warn: true,
      descD: "传统 MHA 每 token 须存全部 H 个头的 K 与 V（按 128 头×128 维即 32,768 维），长上下文时 KV 迅速吃光显存。",
      descM1: "MHA 每 token 存满 2×H×d_head（32,768 维），",
      descM2: "长上下文下 KV 显存迅速锁死并发与窗口。"
    },
    {
      id: "latent",
      shortM: "MLA+解耦RoPE",
      shortD: "MLA 结构压缩：512 latent + 64 解耦 RoPE",
      cacheDim: MLA_DIM,
      absorb: "结构压缩（非量化/稀疏，质量通常不降）",
      rope: "单独保留 64 维不压缩，保相对位置性质",
      speed: "KV 缓存缩至 " + (MLA_DIM / MHA_DIM * 100).toFixed(2) + "%（" + RATIO + "× 压缩）",
      warn: false,
      descD: "把 K/V 联合压成低维 latent c（512），另留 64 维解耦 RoPE 防止旋转位置信息被低秩矩阵搅乱；须靠训练而非直接 SVD 转换。",
      descM1: "存 512 维 latent c + 64 维解耦 RoPE（共 576），",
      descM2: "不依赖稀疏或量化，须训练获得而非直接分解 MHA。"
    },
    {
      id: "noabsorb",
      shortM: "漏做矩阵吸收!",
      shortD: "高频坑：每步把 c 解压回完整 K/V（反变慢）",
      cacheDim: MLA_DIM,
      absorb: "未吸收！每步多做两次大矩阵乘解压",
      rope: "显存省了，但 decode 速度反而慢过 GQA",
      speed: "短文本看不出，32k 长文性能翻车!",
      warn: true,
      descD: "MLA 实现最容易漏的一步：如果不把解压矩阵吸收进投影，decode 每步都要把 c 展开成全量 K/V，长文下可能比 GQA 更慢。",
      descM1: "若忘了矩阵吸收，每步 decode 都要展开 K/V，",
      descM2: "多出两次大矩阵乘，长上下文反比 GQA 更慢！"
    },
    {
      id: "absorb",
      shortM: "矩阵吸收稳态",
      shortD: "吸收态：W_dk 左乘 Q、W_dv 右乘 O 直接算",
      cacheDim: MLA_DIM,
      absorb: "已吸收！Decode 直接在 latent 空间算注意力",
      rope: "等价数学（但低精度结合序变，须调 scale）",
      speed: "显存极省 + 避免展开 + 须 32k 长文回归",
      warn: false,
      descD: "W_dk 左乘进 Q、W_dv 右乘进 O，decode 直接在 latent 空间算注意力；切勿粗暴低精度量化 latent。",
      descM1: "W_dk 并入 Q、W_dv 并入 O，直接在 latent 空间算；",
      descM2: "切勿粗暴低精度量化 latent，须用 32k 回归验收。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // start on absorbed MLA state
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种状态（或 Tab + 方向键）：对比 MHA 与 MLA（512+64）结构压缩比、解耦 RoPE 原因与矩阵吸收。";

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

    svg = k.svgBox("MLA 多头潜在注意力：Latent 压缩、解耦 RoPE 与矩阵吸收");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "MLA 结构压缩比、解耦 RoPE 与矩阵吸收交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var isMLA = cur.id !== "mha";
    btnEls = [];

    T(16, 24, mob ? "MLA：压缩 Latent + 矩阵吸收" : "MLA（多头潜在注意力）：低秩 Latent × 解耦 RoPE × 矩阵吸收", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "DeepSeek-V2 参数：512 + 64 = 576（点切换）" : "公开尺寸（DeepSeek-V2）：d_c=512 + d_h^R=64 = 576 对比 MHA 2×128×128 = 32,768", 11.5, {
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
      // Top visual: Cache width proportional bar (MHA 32768 vs MLA 576 = 512 + 64)
      T(28, pY + 24, "每 Token KV 缓存宽度对比（按 DeepSeek-V2 维度，压缩约 " + RATIO + "×）", 12, { fill: INK, "font-weight": "700" });

      var bL = 112, bW = 420;
      // MHA bar
      T(28, pY + 54, "传统 MHA", 11.5, { fill: cur.id === "mha" ? BROWN : MUTE, "font-weight": cur.id === "mha" ? "700" : "500" });
      S("rect", { x: bL, y: pY + 41, width: bW, height: 18, rx: 3, fill: cur.id === "mha" ? BROWN : "rgba(100,116,139,0.35)" });
      T(bL + bW + 10, pY + 55, "32,768 维 (100%)", 11.5, { fill: cur.id === "mha" ? BROWN : MUTE, "font-weight": "700" });

      // MLA bar (512 latent + 64 decoupled RoPE -> visible scaled bar + exact callout)
      T(28, pY + 86, "MLA 缓存", 11.5, { fill: isMLA ? mainCol : MUTE, "font-weight": isMLA ? "700" : "500" });
      S("rect", { x: bL, y: pY + 73, width: bW, height: 18, rx: 3, fill: "rgba(100,116,139,0.10)" });
      S("rect", { x: bL, y: pY + 73, width: 10, height: 18, rx: 2, fill: isMLA ? BP : "rgba(100,116,139,0.5)" });
      S("rect", { x: bL + 11, y: pY + 73, width: 4, height: 18, rx: 1, fill: BROWN });
      T(bL + 24, pY + 87, "576 维 = 512 (latent c) + 64 (解耦 RoPE) ≈ 1.76%", 11.5, { fill: isMLA ? mainCol : MUTE, "font-weight": "700" });

      // 3-card mechanism strip
      var cards = [
        { k: "矩阵吸收 / 计算路径", v: cur.absorb },
        { k: "解耦 RoPE 原因", v: cur.rope },
        { k: "显存与吞吐结果", v: cur.speed }
      ];
      var cw = (W - 56 - 16) / 3;
      cards.forEach(function (cd, ci) {
        var cx = 28 + ci * (cw + 8), cy = pY + 114;
        S("rect", { x: cx, y: cy, width: cw, height: 84, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ci === 0 ? mainCol : RULE });
        T(cx + 10, cy + 20, cd.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(cx + 10, cy + 44, cd.v.slice(0, 14), 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "700" });
        if (cd.v.length > 14) T(cx + 10, cy + 64, cd.v.slice(14, 28), 11.5, { fill: ci === 0 ? mainCol : INK, "font-weight": "600" });
      });
    } else {
      T(26, pY + 21, "每 Token 缓存维度（压缩 " + RATIO + "×）", 12, { fill: INK, "font-weight": "700" });
      T(26, pY + 46, "MHA: 32,768 维  →  MLA: 512 + 64 = 576 维", 11.5, { fill: isMLA ? BP : BROWN, "font-weight": "700" });
      var mbw = W - 52;
      S("rect", { x: 26, y: pY + 56, width: mbw, height: 14, rx: 3, fill: cur.id === "mha" ? BROWN : "rgba(100,116,139,0.28)" });
      S("rect", { x: 26, y: pY + 76, width: mbw, height: 14, rx: 3, fill: "rgba(100,116,139,0.10)" });
      S("rect", { x: 26, y: pY + 76, width: 14, height: 14, rx: 2, fill: BP });

      var mRows = [
        { k: "矩阵吸收", v: cur.absorb },
        { k: "解耦RoPE", v: cur.rope },
        { k: "性能结果", v: cur.speed }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 106 + ri * 46;
        S("rect", { x: 26, y: ry, width: W - 52, height: 38, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 0 ? mainCol : RULE });
        T(34, ry + 15, r.k, 11.5, { fill: MUTE });
        T(34, ry + 31, r.v.slice(0, 23), 11.5, { fill: ri === 0 ? mainCol : INK, "font-weight": "700" });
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
      T(28, rY + 23, "当前缓存维数：" + cur.cacheDim + " 维/token ｜ " + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "生态与并行注意：MLA 与 GQA 更像替代关系；张量并行按头切分、latent 复制，须防框架导出退化为 MHA。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "每 token 缓存：" + cur.cacheDim + " 维（" + cur.shortM + "）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "三类长文故障须用 32k 回归集验证。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("每 Token 缓存维度", cur.cacheDim + " 维（MLA 压缩比 ≈ " + RATIO + "×）");
    k.addStat("矩阵吸收与计算", cur.absorb);
    k.addStat("解耦 RoPE 与质量", cur.rope);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "MLA 用结构性低秩 latent + 解耦 RoPE 把 KV 压到极小，但 decode 必须把解压矩阵吸收进 Q/O 投影才能变快，且长文故障须用 32k 回归验证。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
