/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 4-Slot × 12-Step GPU Timeline comparing Static Batching (tail padding waste) vs
 *   Continuous Iteration-Level Batching (immediate EOS eviction + refill), grounded in t1.json["t1q1"].
 * - Exact slot utilization computed directly from grid cells: Static = 25/48 (52.1%),
 *   Continuous = 45/48 (93.8%), plus Chunked Prefill & Paged KV preemption comparison.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q1"] = function (k) {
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

  // 4 GPU slots × 12 decode steps (示意)
  var STEPS = 12;
  var MODES = [
    {
      name: "静态批 Static", mobName: "静态批",
      slots: [
        [{ id: "R1", s: 0, len: 4, kind: "run" }, { id: "空等", s: 4, len: 8, kind: "pad" }],
        [{ id: "R2（长尾）", s: 0, len: 12, kind: "long" }],
        [{ id: "R3", s: 0, len: 6, kind: "run" }, { id: "空等", s: 6, len: 6, kind: "pad" }],
        [{ id: "R4", s: 0, len: 3, kind: "run" }, { id: "空等", s: 3, len: 9, kind: "pad" }]
      ],
      doneCount: 4, maxWait: 9,
      descD: "全批陪最长的 R2 跑到第 12 步才回收；R4 只跑 3 步却白等 9 步，padding 槽位白烧算力。",
      descM: ["全批陪最长 R2 跑完 12 步，", "短请求 R4 跑 3 步却空等 9 步。"]
    },
    {
      name: "连续批处理 Continuous", mobName: "连续批处理",
      slots: [
        [{ id: "R1", s: 0, len: 4, kind: "run" }, { id: "R5", s: 4, len: 5, kind: "run" }, { id: "R8", s: 9, len: 3, kind: "run" }],
        [{ id: "R2（长尾）", s: 0, len: 12, kind: "long" }],
        [{ id: "R3", s: 0, len: 6, kind: "run" }, { id: "R6", s: 6, len: 6, kind: "run" }],
        [{ id: "R4", s: 0, len: 3, kind: "run" }, { id: "R7", s: 3, len: 6, kind: "run" }, { id: "空", s: 9, len: 3, kind: "pad" }]
      ],
      doneCount: 8, maxWait: 0,
      descD: "每个 decode step 重新组批：EOS 立刻退出、新请求立刻补位，靠 PagedAttention 改指针免搬 KV。",
      descM: ["每步 EOS 立即退出并补入新请求，", "靠 PagedAttention 改指针无需搬 KV。"]
    },
    {
      name: "缺 Chunked Prefill 尖刺", mobName: "长Prefill尖刺",
      slots: [
        [{ id: "R1", s: 0, len: 4, kind: "run" }, { id: "长Prefill卡死", s: 4, len: 3, kind: "spike" }, { id: "R5", s: 7, len: 5, kind: "run" }],
        [{ id: "R2", s: 0, len: 4, kind: "long" }, { id: "被阻塞 ITL↑", s: 4, len: 3, kind: "spike" }, { id: "R2 续跑", s: 7, len: 5, kind: "long" }],
        [{ id: "R3", s: 0, len: 4, kind: "run" }, { id: "被阻塞 ITL↑", s: 4, len: 3, kind: "spike" }, { id: "R6", s: 7, len: 5, kind: "run" }],
        [{ id: "R4", s: 0, len: 3, kind: "run" }, { id: "空", s: 3, len: 1, kind: "pad" }, { id: "被阻塞", s: 4, len: 3, kind: "spike" }, { id: "R7", s: 7, len: 5, kind: "run" }]
      ],
      doneCount: 6, maxWait: 3,
      descD: "只开连续批不开 chunked prefill：一条长 prompt 插队占满 GPU 3 步，全批其余请求的 ITL 集体尖刺。",
      descM: ["未开 chunked prefill 时长 prompt 插队，", "导致同批所有请求 ITL 同步尖刺。"]
    }
  ];

  var cur = 1; // Continuous batching default
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选三种调度模式，直接数 4 槽 × 12 步时间线上的有效格数与短请求陪跑代价（示意）。";

  function calcStats(m) {
    var active = 0, waste = 0, spike = 0;
    m.slots.forEach(function (row) {
      row.forEach(function (seg) {
        if (seg.kind === "pad") waste += seg.len;
        else if (seg.kind === "spike") spike += seg.len;
        else active += seg.len;
      });
    });
    var total = 4 * STEPS;
    return { active: active, waste: waste, spike: spike, total: total, util: (active / total) * 100 };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;
    var m = MODES[cur];
    var st = calcStats(m);
    var isGood = cur === 1;

    var svg = k.svgBox("连续批处理：迭代级调度如何消除静态批尾等待");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "静态批、连续批处理与缺少 Chunked Prefill 尖刺的 4 槽时间线对比图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "连续批处理：每步退出与补位（示意）" : "连续批处理（Iteration-Level Scheduling）：消除静态批短请求陪跑", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "4 槽 × 12 步（48 格）实算利用率" : "4 条并发槽位 × 12 个 Decode Step（共 48 槽步示意）：按 token 预算而非请求数动态组批", 11.5, { fill: MUTE }));

    // 3 Mode buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 2) / 3;
    MODES.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      var col = idx === 1 ? BP : BROWN;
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
        "aria-label": item.name + "，槽位利用率 " + calcStats(item).util.toFixed(1) + "%"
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

    // Gantt timeline panel
    var gY = 100, gH = mob ? 270 : 236;
    svg.appendChild(k.S("rect", { x: padX, y: gY, width: W - padX * 2, height: gH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var axL = padX + (mob ? 46 : 64), axR = W - padX - (mob ? 14 : 22);
    var axW = axR - axL;
    var stepW = axW / STEPS;
    var rowY0 = gY + 34, rowStep = mob ? 48 : 42, barH = 30;
    var axisY = rowY0 + 4 * rowStep + 2;

    // Step gridlines (0, 3, 6, 9, 12)
    [0, 3, 6, 9, 12].forEach(function (s) {
      var gx = axL + s * stepW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 8, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": s === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 15, "t=" + s, 11.5, { "text-anchor": s === 0 ? "start" : (s === 12 ? "end" : "middle"), fill: MUTE }));
    });
    svg.appendChild(T(mob ? padX + 12 : axL, gY + 20, mob ? "蓝=解码 ｜ 虚灰=空等 ｜ 棕=长 Prefill 阻塞" : "有效 Decode = 蓝 ｜ 空等 Padding = 虚线灰 ｜ 长 Prefill 阻塞 = 棕", 11.5, { fill: MUTE }));

    m.slots.forEach(function (row, ri) {
      var ry = rowY0 + ri * rowStep;
      svg.appendChild(T(axL - 8, ry + 19, "槽 " + (ri + 1), 11.5, { "text-anchor": "end", "font-weight": 600, fill: INK }));
      row.forEach(function (seg) {
        var sx = axL + seg.s * stepW + 1.5;
        var sw = seg.len * stepW - 3;
        var fillCol = seg.kind === "pad" ? "var(--svg-track)" : (seg.kind === "spike" ? "var(--svg-bar-brown-strong)" : (seg.kind === "long" ? "var(--svg-bar-blue-strong)" : BP));
        var strokeCol = seg.kind === "pad" ? RULE : (seg.kind === "spike" ? BROWN : BP);
        svg.appendChild(k.S("rect", {
          x: sx, y: ry, width: sw, height: barH, rx: 4,
          fill: fillCol, stroke: strokeCol, "stroke-width": 1.1,
          "stroke-dasharray": seg.kind === "pad" ? "4,3" : ""
        }));
        if (sw > (mob ? 34 : 46)) {
          svg.appendChild(T(sx + sw / 2, ry + 19, mob && seg.id.length > 5 ? seg.id.slice(0, 4) : seg.id, 11.5, {
            "text-anchor": "middle", "font-weight": seg.kind === "pad" ? 400 : 700,
            fill: seg.kind === "pad" ? MUTE : "var(--on-accent)"
          }));
        }
      });
    });

    // Bottom takeaway
    var botY = gY + gH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: isGood ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: isGood ? BP : BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, m.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, m.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 72, "显存不足时：长前缀换出 CPU，短前缀丢弃重算。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, "调度机制：" + m.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "KV 显存抢占策略：前缀长重算贵则换出到 CPU（PCIe 代价），前缀短则直接丢弃 KV 重算。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("有效解码槽位利用率", st.util.toFixed(1) + "%（" + st.active + " / " + st.total + " 槽步）");
    k.addStat("12 步内服务请求数", m.doneCount + " 条（短请求最长陪跑 " + m.maxWait + " 步）");
    k.addStat("空等 / 阻塞浪费", (st.waste + st.spike) + " 槽步（" + ((st.waste + st.spike) / st.total * 100).toFixed(1) + "%）");
    k.note.textContent = "点选 3 种调度形态：对比静态批的尾等待浪费、连续批处理的满载补位，以及未开 Chunked Prefill 时的 ITL 尖刺。";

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
