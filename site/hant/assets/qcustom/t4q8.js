/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 7B Training Memory Exact Byte Stack (Weight + Grad + Optimizer + Activation + 15% Margin)
 *   grounded strictly in knowledge/full/t4.json["t4q8"] (逐項拆解 / 全量與LoRA / 啟用與checkpoint / ZeRO).
 * - Exact math: N=7B parameters; Mixed-Precision Full FT = 2+2+12 = 16 B/param = 112 GB;
 *   bf16-state Full FT = 2+2+4 = 8 B/param = 56 GB; ZeRO-3 (4 GPU) = 28 GB/GPU;
 *   bf16 LoRA = 14 GB base + <0.2 GB adapter; 4-bit QLoRA = 3.5 GB base + <0.2 GB adapter.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q8"] = function (k) {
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

  var N = 7; // 7B => 1 B/param = 7 GB
  var MARGIN = 1.15; // 15% framework buffer/fragmentation margin from answer ("高出一兩成")
  var ACT_BASE = 24; // schematic long-seq activation (示意)
  var ACT_CKPT = 8;  // gradient checkpointing ≈ 1/3 activation ("換數倍啟用視訊記憶體")

  var RECIPES = [
    {
      name: "混合精度全量", mobName: "混合全量",
      w: 2, g: 2, opt: 12, sharded: 1, // 2B w + 2B g + (4B m + 4B v + 4B fp32 master) = 16 B/param = 112 GB
      noteD: "預設混合精度：bf16 權重/梯度各 2B + fp32 主權重與 Adam m/v 共 12B = 16B/引數（112 GB）。",
      noteM: ["混合精度 16 B/引數 = 112 GB 靜態視訊記憶體，", "單張 80 GB 卡放不下，需多卡或 ZeRO。"]
    },
    {
      name: "bf16 狀態全量", mobName: "bf16全量",
      w: 2, g: 2, opt: 4, sharded: 1, // 8 B/param = 56 GB
      noteD: "權重、梯度與 Adam m/v 全用 bf16 共 8B/引數（56 GB），不含啟用與碎片餘量。",
      noteM: ["全 bf16 狀態 8 B/引數 = 56 GB，", "加上長序列啟用與餘量仍易逼近 80 GB。"]
    },
    {
      name: "ZeRO-3（4 卡）", mobName: "ZeRO3×4卡",
      w: 0.5, g: 0.5, opt: 3, sharded: 4, // 112 GB / 4 = 28 GB per GPU
      noteD: "ZeRO-3 將權重、梯度與最佳化器全分片到 4 卡，單卡靜態視訊記憶體降至 28 GB，代價是卡間通訊上升。",
      noteM: ["4 卡 ZeRO-3 單卡靜態視訊記憶體 28 GB，", "省視訊記憶體但受卡間互聯頻寬制約。"]
    },
    {
      name: "bf16 LoRA", mobName: "bf16 LoRA",
      w: 2, g: 0.015, opt: 0.015, sharded: 1, // 14 GB base + <0.2 GB adapter
      noteD: "LoRA 凍結基座省的是最佳化器狀態而非基座權重，視訊記憶體下限仍被 14 GB bf16 權重卡住。",
      noteM: ["LoRA 省狀態不省基座（14 GB 權重），", "介面卡梯度與狀態 < 0.2 GB 可忽略。"]
    },
    {
      name: "4-bit QLoRA", mobName: "QLoRA",
      w: 0.5, g: 0.015, opt: 0.015, sharded: 1, // 3.5 GB base + <0.2 GB adapter
      noteD: "QLoRA 把凍結基座壓到 4-bit（≈3.5 GB），視訊記憶體下限真正降下來，單消費卡可微調 7B。",
      noteM: ["基座壓至 4-bit（3.5 GB），", "視訊記憶體下限真正降低，但計算略增。"]
    }
  ];

  var cur = 0;
  var ckptOn = false;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 5 種 7B 訓練配方或切換 Gradient Checkpointing，算每卡真實視訊記憶體峰值。";

  function calc(r, ckpt) {
    var wGB = r.w * N;
    var gGB = r.g * N;
    var oGB = r.opt * N;
    var statGB = wGB + gGB + oGB;
    var actGB = ckpt ? ACT_CKPT : ACT_BASE;
    var rawGB = statGB + actGB;
    var peakGB = rawGB * MARGIN;
    var bpp = r.w + r.g + r.opt;
    var gpus80 = Math.max(r.sharded, Math.ceil(peakGB / 80));
    return { wGB: wGB, gGB: gGB, oGB: oGB, statGB: statGB, actGB: actGB, peakGB: peakGB, bpp: bpp, gpus80: gpus80 };
  }

  function draw(focusSel) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 550 : 460;
    var r = RECIPES[cur];
    var m = calc(r, ckptOn);

    var svg = k.svgBox("7B 訓練視訊記憶體賬：權重 + 梯度 + 最佳化器 + 啟用");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "7B 模型全量微調、ZeRO-3、LoRA 與 QLoRA 視訊記憶體堆疊互動計算圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "7B 訓練視訊記憶體賬（單卡 GB）" : "7B 訓練視訊記憶體拆解：權重 + 梯度 + 最佳化器狀態 + 啟用（單卡 GB）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "7B × 4B = 28 GB/格；啟用 24/8 GB 示意" : "每格 28 GB（7B × 4B/引數）；長序列啟用 24 GB（開 Checkpointing 降為 8 GB 示意），餘量 +15%", 11.5, { fill: MUTE }));

    // Checkpointing toggle button top-right (desktop) or full bar (mobile)
    var ckW = mob ? (W - padX * 2) : 238;
    var ckX = mob ? padX : (W - padX - ckW);
    var ckY = mob ? 52 : 52;
    svg.appendChild(k.S("rect", {
      x: ckX, y: ckY, width: ckW, height: 30, rx: 6,
      fill: ckptOn ? BP : BG, stroke: ckptOn ? BP : BROWN, "stroke-width": 1.4
    }));
    svg.appendChild(T(ckX + ckW / 2, ckY + 19, ckptOn ? "✓ Gradient Checkpointing（啟用 8 GB）" : "☐ 關閉 Checkpointing（啟用 24 GB）", 11.5, {
      "text-anchor": "middle", "font-weight": 700, fill: ckptOn ? "var(--on-accent)" : BROWN
    }));
    var ckHit = k.S("rect", {
      x: ckX, y: ckY, width: ckW, height: 30, rx: 6,
      fill: "transparent", tabindex: "0", role: "button",
      "data-sel": "ckpt",
      "aria-pressed": ckptOn ? "true" : "false",
      "aria-label": "切換 Gradient Checkpointing，當前" + (ckptOn ? "開啟，啟用 8 GB" : "關閉，啟用 24 GB")
    });
    ckHit.style.cursor = "pointer";
    ckHit.addEventListener("click", function () { ckptOn = !ckptOn; draw("ckpt"); });
    ckHit.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ckptOn = !ckptOn; draw("ckpt"); }
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (cur + 1) % RECIPES.length; draw("row-" + cur); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (cur + RECIPES.length - 1) % RECIPES.length; draw("row-" + cur); }
    });
    svg.appendChild(ckHit);

    // Legend row
    var legY = mob ? 98 : 72;
    var legs = [
      { col: BP, op: 1, lab: "權重", mobLab: "權重" },
      { col: BROWN, op: 0.95, lab: "梯度", mobLab: "梯度" },
      { col: BROWN, op: 0.45, lab: "最佳化器 m/v/主權重", mobLab: "最佳化器" },
      { col: BP, op: 0.30, lab: "啟用(示意)", mobLab: "啟用" }
    ];
    var lx = padX;
    legs.forEach(function (lg) {
      svg.appendChild(k.S("rect", { x: lx, y: legY - 10, width: 11, height: 11, rx: 2, fill: lg.col, "fill-opacity": lg.op }));
      svg.appendChild(T(lx + 15, legY, mob ? lg.mobLab : lg.lab, 11.5, { fill: MUTE }));
      lx += mob ? 78 : (lg.lab.length > 4 ? 142 : 66);
    });

    // Stacked Horizontal Bars (0 -> 168 GB, ticks every 28 GB; 80 GB GPU line!)
    var chY = mob ? 114 : 94;
    var chH = mob ? 306 : 270;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var axL = padX + (mob ? 76 : 114), axR = W - padX - (mob ? 18 : 28);
    var axW = axR - axL;
    var maxGB = 168; // 6 * 28 GB
    var rowY0 = chY + 26, rowStep = mob ? 48 : 42, barH = mob ? 24 : 24;
    var axisY = rowY0 + RECIPES.length * rowStep + 4;

    // Gridlines at 0, 28, 56, 84, 112, 140, 168
    var ticks = mob ? [0, 56, 112, 168] : [0, 28, 56, 84, 112, 140, 168];
    ticks.forEach(function (v) {
      var gx = axL + (v / maxGB) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 8, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 15, v + "G", 11.5, { "text-anchor": v === 0 ? "start" : (v === maxGB ? "end" : "middle"), fill: MUTE }));
    });

    // 80 GB single-GPU ceiling dashed line
    var x80 = axL + (80 / maxGB) * axW;
    svg.appendChild(k.S("line", { x1: x80, y1: rowY0 - 12, x2: x80, y2: axisY, stroke: BROWN, "stroke-width": 1.6, "stroke-dasharray": "5,3" }));
    svg.appendChild(T(x80, rowY0 - 14, "80 GB 單卡線", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));

    RECIPES.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var st = calc(item, ckptOn);
      var active = idx === cur;

      if (active) {
        svg.appendChild(k.S("rect", { x: padX + 4, y: ry - 5, width: W - padX * 2 - 8, height: barH + 10, rx: 6, fill: "var(--svg-tint-blue)", stroke: BP, "stroke-width": 1.4 }));
      }

      svg.appendChild(T(axL - 8, ry + 16, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "end", "font-weight": active ? 700 : 500, fill: active ? BP : INK
      }));

      // Draw stacked segments: weight, grad, opt, activation
      var xCur = axL;
      var segs = [
        { gb: st.wGB, col: BP, op: 1 },
        { gb: st.gGB, col: BROWN, op: 0.95 },
        { gb: st.oGB, col: BROWN, op: 0.45 },
        { gb: st.actGB, col: BP, op: 0.30 }
      ];
      segs.forEach(function (sg) {
        var sw = (sg.gb / maxGB) * axW;
        if (sw < 1.2 && sg.gb > 0) sw = 1.5;
        if (sw > 0) {
          svg.appendChild(k.S("rect", { x: xCur, y: ry, width: sw, height: barH, fill: sg.col, "fill-opacity": sg.op }));
          xCur += sw;
        }
      });

      var totalLabel = Math.round(st.statGB + st.actGB) + " GB";
      var labelInside = xCur > axR - 54;
      svg.appendChild(T(labelInside ? xCur - 6 : xCur + 6, ry + 16, totalLabel, 11.5, {
        "text-anchor": labelInside ? "end" : "start",
        "font-weight": active ? 700 : 500,
        fill: labelInside ? INK : (active ? BP : INK)
      }));

      var hit = k.S("rect", {
        x: padX + 4, y: ry - 5, width: W - padX * 2 - 8, height: barH + 10, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "row-" + idx,
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "：靜態 " + st.statGB.toFixed(1) + " GB，含啟用 " + Math.round(st.statGB + st.actGB) + " GB"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw("row-" + idx); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw("row-" + idx); }
        else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); cur = (idx + 1) % RECIPES.length; draw("row-" + cur); }
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); cur = (idx + RECIPES.length - 1) % RECIPES.length; draw("row-" + cur); }
      });
      svg.appendChild(hit);
    });

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, r.noteM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, r.noteM[1], 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, "拆解結論：" + r.noteD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "生產餘量：實測需再加 15% 通訊桶/碎片/儲存峰值（當前含餘量峰值 ≈ " + m.peakGB.toFixed(1) + " GB）。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("靜態視訊記憶體（權+梯+優）", m.statGB.toFixed(1) + " GB（" + m.bpp.toFixed(2) + " B/引數）");
    k.addStat("含啟用與 15% 餘量峰值", m.peakGB.toFixed(1) + " GB（啟用 " + m.actGB + " GB 示意）");
    k.addStat("80 GB 卡估算需求", m.peakGB <= 80 && r.sharded === 1 ? "單卡可裝下" : "需 " + m.gpus80 + " 卡並行/分片");
    k.note.textContent = "點選 5 行訓練配方或切換 Gradient Checkpointing：對比權重、最佳化器狀態與啟用怎樣決定是否撞上 80 GB 視訊記憶體牆。";

    if (focusSel) {
      var el = svg.querySelector('[data-sel="' + focusSel + '"]');
      if (el) el.focus();
    }
  }

  draw(null);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(null); }
  });
};
