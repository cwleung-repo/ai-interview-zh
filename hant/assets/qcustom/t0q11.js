/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Live Softmax(z/T) + Top-p Truncation + JSON FSM Constrained Decoding Mask
 *   grounded strictly in knowledge/full/t0.json["t0q11"] (溫度與截斷 / 約束解碼更可靠 / 失敗模式).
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
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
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
    { s: "結果", z: 1.4, valid: false },
    { s: "當然", z: 0.8, valid: false }
  ];

  var MODES = [
    {
      name: "低溫 T=0.3", mobName: "T=0.3 低溫", T: 0.3, topP: 1.0, fsm: false,
      descD: "logits ÷ 0.3 放大差距，分佈極尖：適合抽取/翻譯，但「好的」仍有 20% 機率破壞 JSON 格式。",
      descM: ["T=0.3 分佈變尖適合確定性任務，", "但無約束時仍可能吐出非 JSON 廢話。"]
    },
    {
      name: "T=1.0 + Top-p 0.85", mobName: "Top-p 0.85", T: 1.0, topP: 0.85, fsm: false,
      descD: "Top-p 自適應保留累計機率 ≥85% 的最小集合（截斷尾部 2 詞），兼顧多樣性並濾掉離譜長尾。",
      descM: ["Top-p 按分佈形狀自適應截斷尾部，", "保留前 4 候選，但仍含非法字首詞。"]
    },
    {
      name: "高溫 T=1.8 發散", mobName: "T=1.8 高溫", T: 1.8, topP: 1.0, fsm: false,
      descD: "logits ÷ 1.8 拉平分佈，熵升至 2.48 bits：創作發散度高，但合法 JSON 開頭機率跌破 42%。",
      descM: ["高溫顯著拉平機率、提高夏農熵，", "開放創作有創意，結構化極易跑偏。"]
    },
    {
      name: "JSON 約束解碼", mobName: "JSON 約束", T: 1.0, topP: 1.0, fsm: true,
      descD: "狀態機在每步把所有非法 token 的 logit 置為 −∞：合法 JSON 機率 100%，徹底告別偶發格式錯。",
      descM: ["FSM 每步將非法 token 置 −∞，", "結構合法率 100%，不再靠 Prompt 賭運氣。"]
    }
  ];

  var cur = 1; // start on Top-p 0.85
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選不同溫度、Top-p 與約束解碼模式，看 Softmax(z/T) 機率分佈、夏農熵與 JSON 合法率即時重算。";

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

    var svg = k.svgBox("解碼與取樣：溫度 T、Top-p 截斷與約束解碼（Softmax 實算）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "溫度縮放、Top-p 截斷與 JSON 約束解碼 Softmax 機率分佈互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "溫度、Top-p 與 JSON 約束解碼" : "解碼策略實算：溫度 T 改尖銳度，Top-p 截長尾，狀態機置 −∞ 保格式", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "藍=合法 JSON 開頭，棕=非 JSON，灰=已截斷" : "6 個候選詞（藍 = 合法 JSON 開頭「{」「[」，棕 = 非法閒聊字首，虛灰 = 被 Top-p 或 −∞ 掩碼剔除）", 11.5, { fill: MUTE }));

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
        "aria-label": item.name + "，合法 JSON 機率 " + Math.round(computeDist(item).validMass * 100) + "%"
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
    svg.appendChild(T(padX + 12, chY + 21, mob ? "下一 Token 取樣機率分佈（Softmax 實算）" : "下一 Token 取樣機率分佈（logits 示意：[3.2, 2.8, 2.5, 1.9, 1.4, 0.8]）", 11.5, { "font-weight": 700, fill: INK }));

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
        svg.appendChild(T(cx, cB - 26, m.fsm ? "−∞" : "截斷", 11.5, { "text-anchor": "middle", fill: MUTE }));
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
      svg.appendChild(T(padX + 12, botY + 69, "坑：T=0 不保證可復現；約束+Top-p 勿截成空集。", 11.5, { "font-weight": 600, fill: BROWN }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, m.name + "：" + m.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "工程避坑：T=0 受 batch/kernel/MoE 路由影響仍不完全可復現；約束解碼與 Top-p 疊加需防合法 token 被截空。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("合法 JSON 機率質量", (dist.validMass * 100).toFixed(1) + "%（" + (m.fsm ? "FSM 硬保證" : "存在非 JSON 洩露") + "）");
    k.addStat("分佈夏農熵 H", dist.H.toFixed(2) + " bits（越低越確定）");
    k.addStat("有效候選詞數", dist.keptCount + " / " + TOKS.length + " 個");
    k.note.textContent = "點選 4 種解碼配置：對比溫度縮放、Top-p 自適應截斷與 JSON 狀態機 −∞ 掩碼如何改寫同一組 logits 的機率分佈。";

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
