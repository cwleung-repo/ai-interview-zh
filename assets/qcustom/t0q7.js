/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RoPE 4x Context Extension Frequency Spectrum (Original vs PI vs NTK-Aware vs YaRN)
 *   grounded strictly in knowledge/full/t0.json["t0q7"] (复数视角 / 插值伤高频 / NTK与YaRN分段).
 * - Exact RoPE frequency math across 8 dimension pairs (j=0..7, d=16, base=10000, scale s=4):
 *   Original: theta_j = base^(-2j/d); PI: theta_j / s; NTK: (base * s^(d/(d-2)))^(-2j/d);
 *   YaRN ramp: high-freq pairs (j<=2) unchanged, mid-freq smooth blend, low-freq (j>=5) divided by s.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q7"] = function (k) {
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

  var PAIRS = 8, D = 16, BASE = 10000, S = 4;

  function origTheta(j) { return Math.pow(BASE, -2 * j / D); }
  function methodTheta(id, j) {
    var th0 = origTheta(j);
    if (id === "orig") return th0;
    if (id === "pi") return th0 / S;
    if (id === "ntk") {
      var newBase = BASE * Math.pow(S, D / (D - 2));
      return Math.pow(newBase, -2 * j / D);
    }
    // YaRN ramp by wavelength band: j=0..2 unscaled (ramp=1), j=3..4 blend, j=5..7 full /S (ramp=0)
    var ramp = j <= 2 ? 1 : (j >= 5 ? 0 : (5 - j) / 3);
    return th0 * (ramp + (1 - ramp) / S);
  }

  var METHODS = [
    {
      id: "orig", name: "原始 RoPE (1×)", mobName: "原始 1×", good: true,
      descD: "基准频率谱 θ_j = 10000^(−2j/d)：低编号对转得快看局部顺序，高编号对转得慢看长程距离。",
      descM: ["高频维度分辨相邻局部顺序，", "低频维度覆盖长距离相对相位。"]
    },
    {
      id: "pi", name: "位置插值 PI (4×)", mobName: "位置插值 PI", good: false,
      descD: "把全部位置索引乘 1/4 等价于全频段 ÷4：长程对上了，但高频旋转也慢 4 倍，相邻顺序变糊。",
      descM: ["全频段一刀切 ÷4：长距离够了，", "但高频局部分辨率直接损失 75%！"]
    },
    {
      id: "ntk", name: "NTK-aware (4×)", mobName: "NTK-aware", good: true,
      descD: "不动位置索引，改为调大 base（10000 → 48735）：高频 j=0 完全不动，低频自然拉长。",
      descM: ["调大 base 让频谱整体右移：", "高频几乎保留，低频拉长覆盖 4×。"]
    },
    {
      id: "yarn", name: "YaRN 分段 (4×)", mobName: "YaRN 分段", good: true,
      descD: "按波长分段：高频段不插值保局部精度、低频段按 1/s 插值，并补注意力温度修正稳住 logits。",
      descM: ["短波长高频不动、长波长低频插值，", "再配注意力温度修正稳住长文质量。"]
    }
  ];

  var cur = 1; // start on PI to immediately show high-freq damage vs NTK/YaRN
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 4 种 RoPE 扩长方案（目标 4×），对比各维度对角频率保留比 θ_new / θ_orig。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var m = METHODS[cur];

    var hiRet = (methodTheta(m.id, 0) / origTheta(0)) * 100;
    var loStretch = origTheta(PAIRS - 1) / methodTheta(m.id, PAIRS - 1);

    var svg = k.svgBox("RoPE 4× 扩长频谱对比：高频局部分辨率 vs 低频长程拉伸");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RoPE 原始、位置插值 PI、NTK-aware 与 YaRN 分段频率保留比交互柱状图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "RoPE 4× 扩长：高频保局部，低频拉长" : "RoPE 4× 扩长频谱：为什么位置插值伤高频，而 NTK / YaRN 能保局部", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "纵轴 = 频率保留比 θ_new / θ_orig（100%=未损）" : "8 组复数维度对（d=16, base=10000, s=4×）：纵轴为角频率保留比 θ_new / θ_orig（实算）", 11.5, { fill: MUTE }));

    // 4 Method buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 3) / 4;
    METHODS.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      var col = item.good ? BP : BROWN;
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
        "aria-label": item.name + "，高频保留 " + Math.round(methodTheta(item.id, 0) / origTheta(0) * 100) + "%"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % METHODS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + METHODS.length - 1) % METHODS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Bar chart: retention ratio θ_new / θ_orig in [0%, 100%] across pairs j=0..7
    var chY = 100, chH = mob ? 286 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 20, mob ? "左=高频(局部顺序) → 右=低频(长程位置)" : "角频率保留比 θ_new / θ_orig：左侧高频应尽量保 100%，右侧低频需压到 25%（拉长 4×）", 11.5, { "font-weight": 700, fill: INK }));

    var cL = padX + (mob ? 44 : 58), cR = W - padX - (mob ? 18 : 28);
    var cT = chY + 42, cB = chY + chH - 46;
    var cW = cR - cL, cH = cB - cT;

    // Y ticks: 0%, 25% (target 1/4 for low-freq), 50%, 100%
    [0, 25, 50, 100].forEach(function (v) {
      var gy = cB - (v / 100) * cH;
      svg.appendChild(k.S("line", {
        x1: cL, y1: gy, x2: cR, y2: gy,
        stroke: v === 25 ? BROWN : RULE, "stroke-width": v === 25 ? 1.2 : 1,
        "stroke-dasharray": v === 0 ? "" : "4,3"
      }));
      svg.appendChild(T(cL - 6, gy + 4, v + "%", 11.5, { "text-anchor": "end", fill: v === 25 ? BROWN : MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));

    var slotW = cW / PAIRS;
    var barW = Math.min(mob ? 24 : 46, slotW - 10);
    for (var j = 0; j < PAIRS; j++) {
      var cx = cL + (j + 0.5) * slotW;
      var ratioPct = (methodTheta(m.id, j) / origTheta(j)) * 100;
      var bh = Math.max(4, (ratioPct / 100) * cH);
      var by = cB - bh;
      // High-freq pairs j<=2 damaged (<60%) => brown warning!
      var hiDamaged = j <= 2 && ratioPct < 60;
      var barCol = hiDamaged ? BROWN : (j <= 2 ? BP : "var(--svg-bar-blue-mid)");

      svg.appendChild(k.S("rect", { x: cx - barW / 2, y: by, width: barW, height: bh, rx: 3, fill: barCol }));
      svg.appendChild(T(cx, by - 5, Math.round(ratioPct) + "%", 11.5, {
        "text-anchor": "middle", "font-weight": (j === 0 || j === 7 || hiDamaged) ? 700 : 400,
        fill: hiDamaged ? BROWN : (j <= 2 ? BP : MUTE)
      }));
      svg.appendChild(T(cx, cB + 16, "j=" + j, 11.5, { "text-anchor": "middle", fill: INK }));
    }
    svg.appendChild(T(cL + 6, cB + 34, "← 高频（相邻顺序敏感）", 11.5, { "font-weight": 600, fill: BP }));
    svg.appendChild(T(cR - 4, cB + 34, "低频（长程波长） →", 11.5, { "text-anchor": "end", fill: MUTE }));

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: m.good ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: m.good ? BP : BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, m.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, m.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "4 处同步：config/tokenizer/引擎/微调长度。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, m.name + "：" + m.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "部署红线：rope_scaling、tokenizer 最大长度、推理引擎参数与继续微调长度分布必须 4 处同步。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("高频局部保留（j=0）", Math.round(hiRet) + "%（" + (hiRet >= 95 ? "局部顺序无损" : "相邻角度被压缩！") + "）");
    k.addStat("低频波长拉伸（j=7）", loStretch.toFixed(2) + "×（目标 4.0×）");
    k.addStat("模长守恒性", "|e^(imθ)| = 1（仅改相位差 n−m）");
    k.note.textContent = "点选 4 种 RoPE 策略：对比 PI 如何把高频一并压成 25% 伤局部，而 NTK-aware 与 YaRN 保住高频并拉伸低频。";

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
