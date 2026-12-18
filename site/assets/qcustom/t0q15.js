/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: End-to-End Decoder-Only Transformer Tensor Shape Pipeline ([B,T] -> Gather [B,T,d] ->
 *   GQA Attention -> SwiGLU MLP ~2/3 params -> LM Head [B,T,V]), Training vs Inference (GEMM vs GEMV),
 *   per-op mixed precision (BF16/FP32/FP8 input-scale), and 3 classic silent bugs,
 *   grounded in knowledge/full/t0.json["t0q15"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q15"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var VIEWS = [
    {
      id: "shape",
      shortM: "形状流水线",
      shortD: "前向形状流水线（Embedding 是 Gather 非矩阵乘!）",
      nodes: [
        { t: "Token ID", s: "[B, T]", sub: "内存 Gather 查表" },
        { t: "GQA 注意力", s: "Q[B,T,H,dh]", sub: "KV[B,T,H_kv,dh]" },
        { t: "SwiGLU MLP", s: "[B, T, d]", sub: "3 矩阵占 ~2/3 参" },
        { t: "LM Head", s: "[B, T, V]", sub: "可与 Emb 共享" }
      ],
      detail: "Embedding 查表每 token 只取一行（内存 gather 无乘加），因此大词表参数大却不拖慢前向 GEMM。",
      warn: false,
      descD: "每层先 Norm 再投 Q/K/V（GQA 核内广播免复制），算完拼回 [B,T,d] 加残差，末层过 Final Norm 出 logits。",
      descM1: "Embedding 是内存 gather 而非矩阵乘，不拖慢 GEMM；",
      descM2: "GQA 算分数前在 kernel 内广播 KV 避免显存复制。"
    },
    {
      id: "params",
      shortM: "参数占比账",
      shortD: "参数量分布：MLP 约占 2/3 · 大词表 Emb 不可忽略",
      nodes: [
        { t: "Emb + Head", s: "2·V·d (或 1·V·d)", sub: "Tied 省一份限演化" },
        { t: "每层 Attention", s: "≤ 4d²", sub: "GQA 缩小 KV 投影" },
        { t: "每层 MLP", s: "3·d·d_ff ≈ 8d²", sub: "占总参约 2/3!" },
        { t: "Norm 参数", s: "极小 O(d)", sub: "每层 2 个 + 末尾 1 个" }
      ],
      detail: "单层看 MLP（≈8d²）通常是 Attention（≤4d²）的 2 倍以上；Tied embedding 省一份 V×d 但限制输入输出独立演化。",
      warn: false,
      descD: "参数大头在 MLP（约占总参 2/3）；大词表下 V×d 同样可观，是否共享 embedding 与 lm_head 须权衡显存。",
      descM1: "每层 MLP（3 矩阵 ≈8d²）通常占总参数约三分之二；",
      descM2: "Tied embedding 省一份 V×d，但限制输入输出独立演化。"
    },
    {
      id: "traininf",
      shortM: "训练vs推理图",
      shortD: "训练（存激活反向）vs 推理（Prefill GEMM / Decode GEMV）",
      nodes: [
        { t: "训练前向", s: "全序列交叉熵", sub: "须存每层激活供反向" },
        { t: "推理 Prefill", s: "大 GEMM 计算受限", sub: "一次写满历史 KV" },
        { t: "推理 Decode", s: "GEMV 带宽受限", sub: "仅读 KV Cache+权重" },
        { t: "优化分化", s: "两套 Kernel/瓶颈", sub: "切勿用同一指标套用" }
      ],
      detail: "推理无梯度只留 KV cache（不仅省显存更省重算！），Prefill 是大 GEMM 算力受限，Decode 是 GEMV 带宽受限。",
      warn: false,
      descD: "同一个模型在训练、Prefill 与 Decode 下的显存曲线、瓶颈与最优 kernel 完全不同：Prefill 吃算力，Decode 吃显存带宽。",
      descM1: "训练存激活供反向，推理留 KV Cache 省重算；",
      descM2: "Prefill 是大 GEMM 算力瓶颈，Decode 是 GEMV 带宽瓶颈。"
    },
    {
      id: "prec",
      shortM: "混合精度与3大坑",
      shortD: "逐算子精度（Softmax/Norm 留 FP32）& 3 大隐蔽 Bug",
      nodes: [
        { t: "权重与激活", s: "BF16（主体）", sub: "残差流尽量高精度" },
        { t: "Softmax/Norm", s: "必须 FP32!", sub: "BF16 仅 8 位尾数易偏" },
        { t: "FP8 缩放点", s: "放线性层输入!", sub: "放输出会被离群值吃掉" },
        { t: "3 大静默 Bug", s: "形状对语义错!", sub: "逐层数值比对排错" }
      ],
      detail: "三大高频坑：① RoPE 加在 Emb 而非 q/k；② KV cache 存了未旋转 K 致训推不一；③ Tied 共享转置错（loss 降但生成乱码）。",
      warn: true,
      descD: "混合精度须逐算子选择：Softmax/Norm/累加留 FP32，FP8 缩放放线性层输入；形状对不代表语义对，必逐层比数。",
      descM1: "Softmax/Norm 留 FP32，FP8 缩放放线性层输入；",
      descM2: "防 RoPE 加错位、KV 存未旋 K、共享权重转置错三大坑。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个工程视角（或 Tab + 方向键）：追踪 Decoder-Only Transformer 的张量形状、参数占比、训推分化与混合精度防坑。";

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

    svg = k.svgBox("Transformer 端到端数据流：形状、参数占比、训推图与混合精度");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Decoder-Only Transformer 形状流水线、参数占比与混合精度交互图");

    var cur = VIEWS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "Transformer 全链路：形状与精度" : "Transformer 全链路数据流：张量形状 × 参数分布 × 训推图 × 混合精度", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 个视角，看形状流转、参数账与三大隐蔽坑" : "点下方 4 个视角，逐层拆解前向形状、2/3 MLP 参数占比、GEMM/GEMV 分化与逐算子精度", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      VIEWS.forEach(function (v, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (v.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-view": v.id,
          "aria-label": v.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (v.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, v.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % VIEWS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + VIEWS.length - 1) % VIEWS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      VIEWS.forEach(function (v, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (v.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-view": v.id,
          "aria-label": v.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (v.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, v.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % VIEWS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + VIEWS.length - 1) % VIEWS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 24, cur.shortD, 12, { fill: mainCol, "font-weight": "700" });

      var nw = 152, ng = 18;
      cur.nodes.forEach(function (nd, ni) {
        var nx = 28 + ni * (nw + ng), ny = pY + 42;
        var hi = (cur.id === "params" && ni === 2) || (cur.id === "prec" && ni >= 1) || (cur.id === "shape");
        var col = hi ? mainCol : RULE;
        S("rect", {
          x: nx, y: ny, width: nw, height: 86, rx: 5,
          fill: hi ? (cur.warn ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.08)") : "rgba(100,116,139,0.06)",
          stroke: col, "stroke-width": hi ? 1.4 : 1
        });
        T(nx + nw / 2, ny + 22, nd.t, 12, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(nx + nw / 2, ny + 48, nd.s, 11.5, { "text-anchor": "middle", fill: hi ? mainCol : INK, "font-weight": "700" });
        T(nx + nw / 2, ny + 72, nd.sub, 11.5, { "text-anchor": "middle", fill: MUTE });

        if (ni < 3 && cur.id === "shape") {
          S("line", { x1: nx + nw + 2, y1: ny + 43, x2: nx + nw + ng - 4, y2: ny + 43, stroke: BP, "stroke-width": 1.5 });
          S("polygon", { points: (nx + nw + ng - 2) + "," + (ny + 43) + " " + (nx + nw + ng - 8) + "," + (ny + 39) + " " + (nx + nw + ng - 8) + "," + (ny + 47), fill: BP });
        }
      });

      S("rect", { x: 28, y: pY + 146, width: W - 56, height: 54, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 168, "关键细节：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38, pY + 189, cur.detail, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, cur.shortM + "（4 个核心节点）", 12, { fill: mainCol, "font-weight": "700" });
      var gw = (W - 52 - 8) / 2;
      cur.nodes.forEach(function (nd, ni) {
        var col = ni % 2, row = Math.floor(ni / 2);
        var gx = 26 + col * (gw + 8), gy = pY + 34 + row * 78;
        S("rect", {
          x: gx, y: gy, width: gw, height: 68, rx: 4,
          fill: cur.warn && ni >= 1 ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.07)",
          stroke: cur.warn && ni >= 1 ? BROWN : BP, "stroke-width": 1.1
        });
        T(gx + gw / 2, gy + 20, nd.t, 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(gx + gw / 2, gy + 41, nd.s, 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
        T(gx + gw / 2, gy + 60, nd.sub.slice(0, 11), 11.5, { "text-anchor": "middle", fill: MUTE });
      });

      T(26, pY + 208, cur.detail.slice(0, 24), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 232, cur.detail.slice(24, 48), 11.5, { fill: INK });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "核心提醒：形状对得上不代表语义对得上，上线与导出必须做逐层数值比对", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "精度细节：BF16 尾数仅 8 位，Softmax 的 exp 与长序列求和须在 FP32 累加后再写回 BF16。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "铁律：形状对不代表语义对，必逐层比对", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "混合精度须逐算子选择，切勿当作全局开关。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("当前工程视角", cur.shortM);
    k.addStat("参数与算子核心", "MLP 约占 2/3 参 · Embedding 为内存 Gather");
    k.addStat("关键排错防线", "BF16 权重 + FP32 Softmax/Norm + 逐层数值比对");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "掌握完整前向需同时看清形状流转（Embedding 是 gather）、MLP 占 2/3 参数、Prefill(GEMM) 与 Decode(GEMV) 分化，以及逐算子混合精度与三大静默 Bug。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
