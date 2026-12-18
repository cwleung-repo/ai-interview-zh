/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Batch=1 Decode Bandwidth Division Ceiling (tok/s <= BW / (Weights + KV))
 *   grounded strictly in knowledge/full/t1.json["t1q9"] (頻寬除法 / 實際打折 / 量化線性 / 長上下文 KV 佔比).
 * - Exact math on a disclosed reference 2000 GB/s HBM GPU running a 7B GQA-8 model (32L, 8 KV heads, d=128):
 *   theoretical tok/s = 2000 / (weightGB + kvGB); realistic estimate = theoretical * 0.75 (示意效率因子).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q9"] = function (k) {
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

  var BW = 2000; // GB/s reference HBM bandwidth (示意參考卡)
  var EFF = 0.75; // realistic GEMV / kernel-launch / attention efficiency factor (示意)

  // 7B GQA-8 (32 layers, 8 KV heads, d=128 => 0.131 GB/1k tokens in bf16)
  var CONFIGS = [
    {
      name: "bf16 · 4k 短文", mobName: "bf16 4k",
      wGB: 14.0, kvGB: 0.52,
      descD: "權重讀取佔 96%：每步必須把 14 GB 權重從 HBM 讀一遍，算力幾乎閒置，換更強算力卡無用。",
      descM: ["權重佔 96% HBM 讀量，算力幾乎閒置；", "理論上限直接由 頻寬 ÷ 14.5 GB 決定。"]
    },
    {
      name: "bf16 · 32k 長文", mobName: "bf16 32k",
      wGB: 14.0, kvGB: 4.19,
      descD: "長上下文下 KV 讀取佔比飆升至 23%，每步總讀量漲到 18.2 GB，單條吐字速度直接掉 20%。",
      descM: ["32k 下 KV 讀取佔 23% 總訪存，", "單條生成 tok/s 比短文直接降 20%。"]
    },
    {
      name: "INT8 · 4k 短文", mobName: "INT8 4k",
      wGB: 7.0, kvGB: 0.52,
      descD: "權重位元組減半至 7 GB，頻寬除法上限近乎翻倍；但融合反量化與 launch 開銷會使實測略低於 2×。",
      descM: ["權重位元組減半，上限近乎翻倍；", "實際受反量化指令與 kernel 效率打折。"]
    },
    {
      name: "INT4 · 4k 融合核", mobName: "INT4 4k",
      wGB: 3.5, kvGB: 0.52,
      descD: "權重壓到 3.5 GB 理論逼近 500 tok/s；必須配合融合反量化 kernel，否則額外訪存吃掉紅利。",
      descM: ["權重僅 3.5 GB，理論逼近 500 tok/s；", "必須用融合反量化核，否則白省位元組。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選精度與上下文長度，用「HBM 頻寬 ÷ 每步讀位元組」算 Batch=1 的理論與實測吐字速度上限。";

  function calc(c) {
    var total = c.wGB + c.kvGB;
    var theo = BW / total;
    var real = theo * EFF;
    var kvPct = (c.kvGB / total) * 100;
    return { total: total, theo: theo, real: real, kvPct: kvPct };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var c = CONFIGS[cur];
    var m = calc(c);

    var svg = k.svgBox("Batch=1 吐字上限：頻寬除法 tok/s ≤ BW / (權重 + KV)");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Batch=1 大模型解碼頻寬除法上限與實測折扣對比互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "Batch=1 頻寬除法：BW ÷ (權重+KV)" : "Batch=1 吐字上限由頻寬除法鎖死：tok/s ≤ BW ÷ (權重 + KV 讀取)", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "7B GQA-8 · 參考 2000 GB/s HBM（實測 ×0.75 示意）" : "參考卡 HBM 頻寬 2000 GB/s（示意），7B GQA-8 模型；藍=理論頻寬上限，淺藍=計入 GEMV/launch 75% 實測估算", 11.5, { fill: MUTE }));

    // 4 Config selector buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 3) / 4;
    CONFIGS.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      svg.appendChild(k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + btnW / 2, btnY + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "#fff" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，理論上限 " + Math.round(calc(item).theo) + " tok/s"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % CONFIGS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + CONFIGS.length - 1) % CONFIGS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Bar chart comparing all 4 configs on real 0..550 tok/s scale (both theoretical & realistic 0.75x)
    var chY = 100, chH = mob ? 286 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, mob ? "單條吐字速度（tok/s）：空心框=理論，實心=75%實測" : "Batch=1 生成速度對比（橫軸 tok/s）：淡藍全長 = 頻寬硬上限，深藍 = 75% 實測估算（示意）", 11.5, { "font-weight": 700, fill: INK }));

    var axL = padX + (mob ? 72 : 124), axR = W - padX - (mob ? 18 : 28);
    var axW = axR - axL;
    var maxTok = 550;
    var rowY0 = chY + 38, rowStep = mob ? 52 : 46, barH = 22;
    var axisY = rowY0 + CONFIGS.length * rowStep + 2;

    [0, 150, 300, 450, 550].forEach(function (v) {
      var gx = axL + (v / maxTok) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 6, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 15, v === 550 ? "550" : String(v), 11.5, { "text-anchor": v === 0 ? "start" : (v === 550 ? "end" : "middle"), fill: MUTE }));
    });

    CONFIGS.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var st = calc(item);
      var active = idx === cur;
      var wTheo = (st.theo / maxTok) * axW;
      var wReal = (st.real / maxTok) * axW;

      if (active) {
        svg.appendChild(k.S("rect", {
          x: padX + 4, y: ry - 6, width: W - padX * 2 - 8, height: barH + 20, rx: 6,
          fill: "rgba(38,93,140,0.07)", stroke: BP, "stroke-width": 1.3
        }));
      }

      svg.appendChild(T(axL - 8, ry + 11, mob ? item.mobName : item.name, 11.5, { "text-anchor": "end", "font-weight": active ? 700 : 500, fill: active ? BP : INK }));
      svg.appendChild(T(axL - 8, ry + 26, st.total.toFixed(1) + " GB/步", 11.5, { "text-anchor": "end", fill: MUTE }));

      // Theoretical bar (light tint + dashed border)
      svg.appendChild(k.S("rect", {
        x: axL, y: ry + 2, width: wTheo, height: barH, rx: 3,
        fill: "rgba(38,93,140,0.16)", stroke: active ? BP : RULE, "stroke-width": 1.1, "stroke-dasharray": "3,2"
      }));
      // Realistic bar (solid)
      svg.appendChild(k.S("rect", {
        x: axL, y: ry + 2, width: wReal, height: barH, rx: 3,
        fill: active ? BP : "rgba(38,93,140,0.55)"
      }));

      var lab = Math.round(st.real) + " / " + Math.round(st.theo);
      var inside = wTheo > (mob ? 130 : 210);
      svg.appendChild(T(inside ? axL + wTheo - 6 : axL + wTheo + 6, ry + 17, mob ? Math.round(st.real) + "t/s" : lab + " tok/s", 11.5, {
        "text-anchor": inside ? "end" : "start", "font-weight": active ? 700 : 500,
        fill: inside ? (active ? BP : INK) : (active ? BP : MUTE)
      }));
    });

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: "rgba(38,93,140,0.05)", stroke: RULE, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, c.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, c.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "切忌拿 batch=1 的 tok/s 推算生產併發吞吐。", 11.5, { "font-weight": 600, fill: BROWN }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "外推紅線：切勿把 batch=1 的 tok/s 當生產吞吐，也別把首字 TTFT 混進解碼速率；找拐點應掃 batch 曲線。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("每步 HBM 讀取總量", m.total.toFixed(2) + " GB（權重 " + c.wGB.toFixed(1) + " + KV " + c.kvGB.toFixed(2) + "）");
    k.addStat("理論上限 / 75% 估算", Math.round(m.theo) + " / " + Math.round(m.real) + " tok/s");
    k.addStat("KV 讀取佔比", m.kvPct.toFixed(1) + "%（長上下文拖慢根因）");
    k.note.textContent = "點選 4 種精度與上下文配置：看權重減半如何近乎線性推高上限，以及 32k 長文 KV 如何吃掉單條吐字速度。";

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
