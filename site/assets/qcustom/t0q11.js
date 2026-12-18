/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Live Softmax(z/T) + Top-p Truncation + JSON FSM Constrained Decoding Mask
 *   grounded strictly in knowledge/full/t0.json["t0q11"] (温度与截断 / 约束解码更可靠 / 失败模式).
 * - Exact live math over 6 concrete next-token logits [3.2, 2.8, 2.5, 1.9, 1.4, 0.8] (示意):
 *   recomputes exact probabilities p_i, Shannon entropy H = -sum(p log2 p), valid-JSON mass, and kept count.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q11"] = function (k) {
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

  // 6 illustrative next-token candidates at start of a JSON response (only "{" and "[" are valid JSON starts)
  var TOKS = [
    { s: "{", z: 3.2, valid: true },
    { s: "好的", z: 2.8, valid: false },
    { s: "[", z: 2.5, valid: true },
    { s: "```", z: 1.9, valid: false },
    { s: "结果", z: 1.4, valid: false },
    { s: "当然", z: 0.8, valid: false }
  ];

  var MODES = [
    {
      name: "低温 T=0.3", mobName: "T=0.3 低温", T: 0.3, topP: 1.0, fsm: false,
      descD: "logits ÷ 0.3 放大差距，分布极尖：适合抽取/翻译，但「好的」仍有 20% 概率破坏 JSON 格式。",
      descM: ["T=0.3 分布变尖适合确定性任务，", "但无约束时仍可能吐出非 JSON 废话。"]
    },
    {
      name: "T=1.0 + Top-p 0.85", mobName: "Top-p 0.85", T: 1.0, topP: 0.85, fsm: false,
      descD: "Top-p 自适应保留累计概率 ≥85% 的最小集合（截断尾部 2 词），兼顾多样性并滤掉离谱长尾。",
      descM: ["Top-p 按分布形状自适应截断尾部，", "保留前 4 候选，但仍含非法前缀词。"]
    },
    {
      name: "高温 T=1.8 发散", mobName: "T=1.8 高温", T: 1.8, topP: 1.0, fsm: false,
      descD: "logits ÷ 1.8 拉平分布，熵升至 2.48 bits：创作发散度高，但合法 JSON 开头概率跌破 42%。",
      descM: ["高温显著拉平概率、提高香农熵，", "开放创作有创意，结构化极易跑偏。"]
    },
    {
      name: "JSON 约束解码", mobName: "JSON 约束", T: 1.0, topP: 1.0, fsm: true,
      descD: "状态机在每步把所有非法 token 的 logit 置为 −∞：合法 JSON 概率 100%，彻底告别偶发格式错。",
      descM: ["FSM 每步将非法 token 置 −∞，", "结构合法率 100%，不再靠 Prompt 赌运气。"]
    }
  ];

  var cur = 1; // start on Top-p 0.85
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同温度、Top-p 与约束解码模式，看 Softmax(z/T) 概率分布、香农熵与 JSON 合法率实时重算。";

  function computeDist(m) {
    // Step 1: mask if FSM, then softmax(z / T)
    var masked = TOKS.map(function (t) { return (m.fsm && !t.valid) ? -Infinity : (t.z / m.T); });
    var maxZ = Math.max.apply(null, masked);
    var exps = masked.map(function (v) { return isFinite(v) ? Math.exp(v - maxZ) : 0; });
    var sumE = exps.reduce(function (a, b) { return a + b; }, 0);
    var rawP = exps.map(function (e) { return e / sumE; });

    // Step 2: Top-p truncation (TOKS is already sorted descending by z)
    var kept = [], cum = 0;
    for (var i = 0; i < TOKS.length; i++) {
      if (rawP[i] === 0) { kept.push(false); continue; }
      if (cum < m.topP || i === 0) {
        kept.push(true);
        cum += rawP[i];
      } else {
        kept.push(false);
      }
    }
    var keptSum = 0;
    for (var j = 0; j < TOKS.length; j++) if (kept[j]) keptSum += rawP[j];
    var finalP = rawP.map(function (p, idx) { return kept[idx] ? (p / keptSum) : 0; });

    // Entropy H & valid JSON probability mass
    var H = 0, validMass = 0, keptCount = 0;
    for (var u = 0; u < TOKS.length; u++) {
      if (finalP[u] > 1e-9) {
        H -= finalP[u] * Math.log2(finalP[u]);
        keptCount++;
      }
      if (TOKS[u].valid) validMass += finalP[u];
    }
    return { p: finalP, kept: kept, H: H, validMass: validMass, keptCount: keptCount };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var m = MODES[cur];
    var dist = computeDist(m);

    var svg = k.svgBox("解码与采样：温度 T、Top-p 截断与约束解码（Softmax 实算）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "温度缩放、Top-p 截断与 JSON 约束解码 Softmax 概率分布交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "温度、Top-p 与 JSON 约束解码" : "解码策略实算：温度 T 改尖锐度，Top-p 截长尾，状态机置 −∞ 保格式", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "蓝=合法 JSON 开头，棕=非 JSON，灰=已截断" : "6 个候选词（蓝 = 合法 JSON 开头「{」「[」，棕 = 非法闲聊前缀，虚灰 = 被 Top-p 或 −∞ 掩码剔除）", 11.5, { fill: MUTE }));

    // 4 mode selector buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 3) / 4;
    MODES.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      var col = item.fsm ? BP : (item.T > 1.2 ? BROWN : BP);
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
        "aria-label": item.name + "，合法 JSON 概率 " + Math.round(computeDist(item).validMass * 100) + "%"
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

    // Bar chart of post-processing probabilities [0%, 100%]
    var chY = 100, chH = mob ? 286 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, mob ? "下一 Token 采样概率分布（Softmax 实算）" : "下一 Token 采样概率分布（logits 示意：[3.2, 2.8, 2.5, 1.9, 1.4, 0.8]）", 11.5, { "font-weight": 700, fill: INK }));

    var cL = padX + (mob ? 44 : 58), cR = W - padX - (mob ? 18 : 28);
    var cT = chY + 42, cB = chY + chH - 52;
    var cW = cR - cL, cH = cB - cT;

    [0, 25, 50, 75, 100].forEach(function (v) {
      var gy = cB - (v / 100) * cH;
      svg.appendChild(k.S("line", { x1: cL, y1: gy, x2: cR, y2: gy, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, gy + 4, v + "%", 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));

    var slotW = cW / TOKS.length;
    var barW = Math.min(mob ? 34 : 62, slotW - 12);
    TOKS.forEach(function (tk, i) {
      var cx = cL + (i + 0.5) * slotW;
      var prob = dist.p[i];
      var pct = prob * 100;
      var dropped = !dist.kept[i];

      if (dropped) {
        svg.appendChild(k.S("rect", {
          x: cx - barW / 2, y: cB - 20, width: barW, height: 20, rx: 3,
          fill: "var(--svg-track)", stroke: RULE, "stroke-width": 1, "stroke-dasharray": "3,2"
        }));
        svg.appendChild(T(cx, cB - 26, m.fsm ? "−∞" : "截断", 11.5, { "text-anchor": "middle", fill: MUTE }));
      } else {
        var bh = Math.max(4, (pct / 100) * cH);
        var by = cB - bh;
        var col = tk.valid ? BP : BROWN;
        svg.appendChild(k.S("rect", { x: cx - barW / 2, y: by, width: barW, height: bh, rx: 3, fill: col }));
        svg.appendChild(T(cx, by - 6, pct.toFixed(1) + "%", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: col }));
      }

      svg.appendChild(T(cx, cB + 17, "「" + tk.s + "」", 11.5, {
        "text-anchor": "middle", "font-weight": tk.valid ? 700 : 500, fill: dropped ? MUTE : (tk.valid ? BP : INK)
      }));
      svg.appendChild(T(cx, cB + 34, "z=" + tk.z.toFixed(1), 11.5, { "text-anchor": "middle", fill: MUTE }));
    });

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: m.fsm ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: m.fsm ? BP : RULE, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, m.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, m.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "坑：T=0 不保证可复现；约束+Top-p 勿截成空集。", 11.5, { "font-weight": 600, fill: BROWN }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, m.name + "：" + m.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "工程避坑：T=0 受 batch/kernel/MoE 路由影响仍不完全可复现；约束解码与 Top-p 叠加需防合法 token 被截空。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("合法 JSON 概率质量", (dist.validMass * 100).toFixed(1) + "%（" + (m.fsm ? "FSM 硬保证" : "存在非 JSON 泄露") + "）");
    k.addStat("分布香农熵 H", dist.H.toFixed(2) + " bits（越低越确定）");
    k.addStat("有效候选词数", dist.keptCount + " / " + TOKS.length + " 个");
    k.note.textContent = "点选 4 种解码配置：对比温度缩放、Top-p 自适应截断与 JSON 状态机 −∞ 掩码如何改写同一组 logits 的概率分布。";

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
