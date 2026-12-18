/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 7B Training Memory Exact Byte Stack (Weight + Grad + Optimizer + Activation + 15% Margin)
 *   grounded strictly in knowledge/full/t4.json["t4q8"] (逐项拆解 / 全量与LoRA / 激活与checkpoint / ZeRO).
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
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var N = 7; // 7B => 1 B/param = 7 GB
  var MARGIN = 1.15; // 15% framework buffer/fragmentation margin from answer ("高出一两成")
  var ACT_BASE = 24; // schematic long-seq activation (示意)
  var ACT_CKPT = 8;  // gradient checkpointing ≈ 1/3 activation ("换数倍激活显存")

  var RECIPES = [
    {
      name: "混合精度全量", mobName: "混合全量",
      w: 2, g: 2, opt: 12, sharded: 1, // 2B w + 2B g + (4B m + 4B v + 4B fp32 master) = 16 B/param = 112 GB
      noteD: "默认混合精度：bf16 权重/梯度各 2B + fp32 主权重与 Adam m/v 共 12B = 16B/参数（112 GB）。",
      noteM: ["混合精度 16 B/参数 = 112 GB 静态显存，", "单张 80 GB 卡放不下，需多卡或 ZeRO。"]
    },
    {
      name: "bf16 状态全量", mobName: "bf16全量",
      w: 2, g: 2, opt: 4, sharded: 1, // 8 B/param = 56 GB
      noteD: "权重、梯度与 Adam m/v 全用 bf16 共 8B/参数（56 GB），不含激活与碎片余量。",
      noteM: ["全 bf16 状态 8 B/参数 = 56 GB，", "加上长序列激活与余量仍易逼近 80 GB。"]
    },
    {
      name: "ZeRO-3（4 卡）", mobName: "ZeRO3×4卡",
      w: 0.5, g: 0.5, opt: 3, sharded: 4, // 112 GB / 4 = 28 GB per GPU
      noteD: "ZeRO-3 将权重、梯度与优化器全分片到 4 卡，单卡静态显存降至 28 GB，代价是卡间通信上升。",
      noteM: ["4 卡 ZeRO-3 单卡静态显存 28 GB，", "省显存但受卡间互联带宽制约。"]
    },
    {
      name: "bf16 LoRA", mobName: "bf16 LoRA",
      w: 2, g: 0.015, opt: 0.015, sharded: 1, // 14 GB base + <0.2 GB adapter
      noteD: "LoRA 冻结基座省的是优化器状态而非基座权重，显存下限仍被 14 GB bf16 权重卡住。",
      noteM: ["LoRA 省状态不省基座（14 GB 权重），", "适配器梯度与状态 < 0.2 GB 可忽略。"]
    },
    {
      name: "4-bit QLoRA", mobName: "QLoRA",
      w: 0.5, g: 0.015, opt: 0.015, sharded: 1, // 3.5 GB base + <0.2 GB adapter
      noteD: "QLoRA 把冻结基座压到 4-bit（≈3.5 GB），显存下限真正降下来，单消费卡可微调 7B。",
      noteM: ["基座压至 4-bit（3.5 GB），", "显存下限真正降低，但计算略增。"]
    }
  ];

  var cur = 0;
  var ckptOn = false;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 5 种 7B 训练配方或切换 Gradient Checkpointing，算每卡真实显存峰值。";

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

    var svg = k.svgBox("7B 训练显存账：权重 + 梯度 + 优化器 + 激活");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "7B 模型全量微调、ZeRO-3、LoRA 与 QLoRA 显存堆叠交互计算图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "7B 训练显存账（单卡 GB）" : "7B 训练显存拆解：权重 + 梯度 + 优化器状态 + 激活（单卡 GB）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "7B × 4B = 28 GB/格；激活 24/8 GB 示意" : "每格 28 GB（7B × 4B/参数）；长序列激活 24 GB（开 Checkpointing 降为 8 GB 示意），余量 +15%", 11.5, { fill: MUTE }));

    // Checkpointing toggle button top-right (desktop) or full bar (mobile)
    var ckW = mob ? (W - padX * 2) : 238;
    var ckX = mob ? padX : (W - padX - ckW);
    var ckY = mob ? 52 : 52;
    svg.appendChild(k.S("rect", {
      x: ckX, y: ckY, width: ckW, height: 30, rx: 6,
      fill: ckptOn ? BP : BG, stroke: ckptOn ? BP : BROWN, "stroke-width": 1.4
    }));
    svg.appendChild(T(ckX + ckW / 2, ckY + 19, ckptOn ? "✓ Gradient Checkpointing（激活 8 GB）" : "☐ 关闭 Checkpointing（激活 24 GB）", 11.5, {
      "text-anchor": "middle", "font-weight": 700, fill: ckptOn ? "var(--on-accent)" : BROWN
    }));
    var ckHit = k.S("rect", {
      x: ckX, y: ckY, width: ckW, height: 30, rx: 6,
      fill: "transparent", tabindex: "0", role: "button",
      "data-sel": "ckpt",
      "aria-pressed": ckptOn ? "true" : "false",
      "aria-label": "切换 Gradient Checkpointing，当前" + (ckptOn ? "开启，激活 8 GB" : "关闭，激活 24 GB")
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
      { col: BP, op: 1, lab: "权重", mobLab: "权重" },
      { col: BROWN, op: 0.95, lab: "梯度", mobLab: "梯度" },
      { col: BROWN, op: 0.45, lab: "优化器 m/v/主权重", mobLab: "优化器" },
      { col: BP, op: 0.30, lab: "激活(示意)", mobLab: "激活" }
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
    svg.appendChild(T(x80, rowY0 - 14, "80 GB 单卡线", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));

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
        "aria-label": item.name + "：静态 " + st.statGB.toFixed(1) + " GB，含激活 " + Math.round(st.statGB + st.actGB) + " GB"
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
      svg.appendChild(T(padX + 14, botY + 26, "拆解结论：" + r.noteD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 49, "生产余量：实测需再加 15% 通信桶/碎片/保存峰值（当前含余量峰值 ≈ " + m.peakGB.toFixed(1) + " GB）。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("静态显存（权+梯+优）", m.statGB.toFixed(1) + " GB（" + m.bpp.toFixed(2) + " B/参数）");
    k.addStat("含激活与 15% 余量峰值", m.peakGB.toFixed(1) + " GB（激活 " + m.actGB + " GB 示意）");
    k.addStat("80 GB 卡估算需求", m.peakGB <= 80 && r.sharded === 1 ? "单卡可装下" : "需 " + m.gpus80 + " 卡并行/分片");
    k.note.textContent = "点选 5 行训练配方或切换 Gradient Checkpointing：对比权重、优化器状态与激活怎样决定是否撞上 80 GB 显存墙。";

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
