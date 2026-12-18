/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multi-Step Agent Goal Drift Trajectory (S1->S6) pinpointing Step 3 unverified premise
 *   compounding vs Rollback-to-Trusted-Anchor (Step 2), grounded in knowledge/full/t3.json["t3q11"].
 * - Interactive step inspection (S1..S6) + Rollback recovery toggle, computing cumulative drift (示意),
 *   wasted post-origin steps, and trusted anchor state live.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q11"] = function (k) {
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

  // 6-step schematic trace (drift 0..100% 示意)
  var STEPS = [
    {
      s: 1, lab: "S1 读目标", driftRaw: 4, driftFix: 4,
      tag: "可信锚点",
      rawD: "解析原始主目标并写入外部状态，证据与结论完全一致。",
      fixD: "解析原始主目标并落盘到外部状态清单，建立可回滚锚点。",
      rawM: ["解析主目标，结论与证据一致。", "当前处于可信状态。"],
      fixM: ["主目标写入外部状态落盘，", "建立可回滚可信锚点。"]
    },
    {
      s: 2, lab: "S2 查工具", driftRaw: 8, driftFix: 8,
      tag: "最后可信点",
      rawD: "工具返回原始记录（带字段缺失），仍是最后一步无假设污染的可信状态。",
      fixD: "工具返回原始记录并存为最后可信快照：任何后续漂移都可退回此处重跑。",
      rawM: ["工具返回原始数据，尚未污染；", "这是最后可信状态。"],
      fixM: ["保存最后可信状态快照，", "发现偏离时直接回退到 S2。"]
    },
    {
      s: 3, lab: "S3 越证推断", driftRaw: 42, driftFix: 14,
      tag: "漂移起点！",
      rawD: "起点：把摘要当原文并写入未验证假设，结论明显强于当时证据。",
      fixD: "纠偏触发：检查要求附来源，无来源标待验证，回滚 S2 补查工具而非盲猜。",
      rawM: ["漂移起点：结论强于证据！", "未验证假设被写进上下文状态。"],
      fixM: ["关键事实缺来源 → 触发拦截，", "回滚 S2 补查而非在错前提上修补。"]
    },
    {
      s: 4, lab: "S4 固化前提", driftRaw: 68, driftFix: 10,
      tag: "连锁放大",
      rawD: "下一轮把 S3 的错误假设当已知事实继续推理，模型越说越自信，追问也问不出。",
      fixD: "从 S2 锚点重读外部目标清单与已完成项，用新证据对齐主目标，偏移回落。",
      rawM: ["错误前提被当成已知事实引用，", "模型越自信，漂移越难靠追问纠正。"],
      fixM: ["从外部状态重读原始主目标，", "基于完整证据重新对齐方向。"]
    },
    {
      s: 5, lab: "S5 偏离主线", driftRaw: 86, driftFix: 7,
      tag: "子目标失焦",
      rawD: "上下文被长观察撑爆、原始目标被挤出注意力，开始执行无关子任务。",
      fixD: "压缩单步观察长度但强制保留原始目标，过滤干扰文档，稳步收敛。",
      rawM: ["长观察挤出原始目标，", "开始在错误支线上空转浪费步数。"],
      fixM: ["限制观察长度并强制保留目标，", "过滤干扰资料稳步推进。"]
    },
    {
      s: 6, lab: "S6 错动作", driftRaw: 96, driftFix: 5,
      tag: "线上事故",
      rawD: "基于错误前提调用外部写接口，代价不止延迟而是污染外部状态。",
      fixD: "任务沿可验证证据收敛，关键决策落盘可审计；超限偏离则升级人工介入。",
      rawM: ["基于错前提执行外部写动作，", "直接造成线上状态污染事故。"],
      fixM: ["沿可信证据收敛到正确结果，", "全轨迹可审计、可回滚。"]
    }
  ];

  var cur = 2; // Step 3 (index 2) — the divergence origin!
  var rollback = false;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选轨迹步 S1–S6 或切换「回滚纠偏」，看错误前提如何连锁放大与怎样从 S2 锚点拉回。";

  function draw(focusSel) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var st = STEPS[cur];
    var curDrift = rollback ? st.driftFix : st.driftRaw;
    var wasted = rollback ? 0 : 4; // S3..S6

    var svg = k.svgBox("多步 Agent 跑偏诊断：定位越证起点与回滚锚点");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "多步 Agent 目标漂移轨迹与回滚纠偏交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "多步跑偏：找越证起点 + 回滚锚点" : "多步 Agent 跑偏诊断：沿 Trace 找第一步「结论强于证据」的位置", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "纵轴为相对主目标偏移度（示意）" : "纵轴为偏离主目标程度（示意）：S3 误把假设写进状态后，后续全为连锁错误", 11.5, { fill: MUTE }));

    // Mode toggle strip (2 mode buttons: 无纠偏连锁漂移 vs 回滚S2锚点重跑)
    var mY = 54, mH = 32, mGap = 8;
    var mW = (W - padX * 2 - mGap) / 2;
    [
      { val: false, lab: mob ? "无纠偏：连锁漂移" : "无纠偏继续跑：错误前提逐轮固化", col: BROWN },
      { val: true, lab: mob ? "回滚 S2 锚点重跑" : "在线纠偏：定位起点 + 回滚 S2 可信锚点", col: BP }
    ].forEach(function (md, mi) {
      var bx = padX + mi * (mW + mGap);
      var on = rollback === md.val;
      svg.appendChild(k.S("rect", {
        x: bx, y: mY, width: mW, height: mH, rx: 6,
        fill: on ? md.col : BG, stroke: on ? md.col : RULE, "stroke-width": on ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + mW / 2, mY + 20, md.lab, 11.5, {
        "text-anchor": "middle", "font-weight": on ? 700 : 500, fill: on ? "var(--on-accent)" : INK
      }));
      var mHit = k.S("rect", {
        x: bx, y: mY, width: mW, height: mH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "mode-" + mi,
        "aria-pressed": on ? "true" : "false",
        "aria-label": md.lab
      });
      mHit.style.cursor = "pointer";
      mHit.addEventListener("click", function () { rollback = md.val; draw("mode-" + mi); });
      mHit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); rollback = md.val; draw("mode-" + mi); }
        else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); rollback = !rollback; draw("mode-" + (rollback ? 1 : 0)); }
      });
      svg.appendChild(mHit);
    });

    // Plot area: S1..S6 drift trajectory
    var pY = 98, pH = mob ? 248 : 230;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 44 : 58), cR = W - padX - (mob ? 16 : 26);
    var cT = pY + 26, cB = pY + pH - 42;
    var cW = cR - cL, cH = cB - cT;
    var xPad = mob ? 18 : 34;
    function px(i) { return cL + xPad + (i / (STEPS.length - 1)) * (cW - xPad * 2); }
    function py(v) { return cB - (v / 100) * cH; }

    // Gridlines 0%, 50%, 100%
    [0, 50, 100].forEach(function (v) {
      svg.appendChild(k.S("line", { x1: cL, y1: py(v), x2: cR, y2: py(v), stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, py(v) + 4, v + "%", 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(T(cL + 6, cT - 8, "偏离主目标程度（示意）", 11.5, { "font-weight": 600, fill: INK }));

    // Highlight Step 3 origin vertical marker
    var xOrig = px(2);
    svg.appendChild(k.S("line", { x1: xOrig, y1: cT, x2: xOrig, y2: cB, stroke: BROWN, "stroke-width": 1.2, "stroke-dasharray": "4,3", "stroke-opacity": 0.6 }));
    svg.appendChild(T(xOrig, cT + 12, "S3 越证起点", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));

    // Raw drift polyline (solid when !rollback, dashed ghost when rollback)
    var rawPath = STEPS.map(function (it, i) { return (i === 0 ? "M " : "L ") + px(i) + " " + py(it.driftRaw); }).join(" ");
    svg.appendChild(k.S("path", {
      d: rawPath, fill: "none", stroke: BROWN,
      "stroke-width": rollback ? 1.5 : 2.8,
      "stroke-dasharray": rollback ? "5,4" : "",
      "stroke-opacity": rollback ? 0.5 : 1
    }));

    // Rollback trajectory when enabled
    if (rollback) {
      var fixPath = STEPS.map(function (it, i) { return (i === 0 ? "M " : "L ") + px(i) + " " + py(it.driftFix); }).join(" ");
      svg.appendChild(k.S("path", { d: fixPath, fill: "none", stroke: BP, "stroke-width": 2.8 }));
    }

    // Clickable step nodes along the timeline
    var colW = (cW - xPad * 2) / (STEPS.length - 1);
    STEPS.forEach(function (it, idx) {
      var x = px(idx);
      var y = py(rollback ? it.driftFix : it.driftRaw);
      var active = idx === cur;
      var col = rollback ? BP : (idx >= 2 ? BROWN : BP);

      // Step pill below axis
      var pillW = mob ? 42 : 74;
      svg.appendChild(k.S("rect", {
        x: x - pillW / 2, y: cB + 8, width: pillW, height: 24, rx: 5,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.6 : 1
      }));
      svg.appendChild(T(x, cB + 24, mob ? "S" + it.s : it.lab, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));

      // Node dot
      svg.appendChild(k.S("circle", { cx: x, cy: y, r: active ? 7 : 4.5, fill: active ? col : BG, stroke: col, "stroke-width": 2.2 }));
      if (active) {
        svg.appendChild(T(x, y - 12, (rollback ? it.driftFix : it.driftRaw) + "%", 11.5, {
          "text-anchor": "middle", "font-weight": 700, fill: col
        }));
      }

      // Tall hit target spanning node + x-axis pill
      var hitW = Math.min(colW - 2, mob ? 48 : 84);
      var hit = k.S("rect", {
        x: x - hitW / 2, y: cT + 18, width: hitW, height: cB - cT + 16, rx: 5,
        fill: "transparent", tabindex: "0", role: "button",
        "data-sel": "step-" + idx,
        "aria-pressed": active ? "true" : "false",
        "aria-label": it.lab + "（" + it.tag + "），当前偏移 " + (rollback ? it.driftFix : it.driftRaw) + "%"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw("step-" + idx); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw("step-" + idx); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % STEPS.length; draw("step-" + cur); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + STEPS.length - 1) % STEPS.length; draw("step-" + cur); }
      });
      svg.appendChild(hit);
    });

    // Bottom detail panel
    var botY = pY + pH + 14;
    var botH = H - botY - 8;
    var isBad = !rollback && cur >= 2;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 8,
      fill: isBad ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: isBad ? BROWN : BP, "stroke-width": 1.3
    }));

    var titleStr = st.lab + " [" + (rollback ? "已启用锚点纠偏" : st.tag) + "]";
    svg.appendChild(T(padX + 12, botY + 23, titleStr, 12, { "font-weight": 700, fill: isBad ? BROWN : BP }));
    if (mob) {
      var lines = rollback ? st.fixM : st.rawM;
      svg.appendChild(T(padX + 12, botY + 47, lines[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 69, lines[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 95, "预防：目标与已完成清单落外部状态，不靠对话记忆。", 11.5, { fill: BP }));
      svg.appendChild(T(padX + 12, botY + 115, "回归：构造带干扰文档与失败工具的长链测试。", 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, botY + 50, "本步 Trace：" + (rollback ? st.fixD : st.rawD), 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 78, "架构预防：把原始目标与已完成项写入外部状态每次重读，限制单步观察长度并保留回滚锚点。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("当前步偏离度（示意）", st.lab + "：" + curDrift + "%（" + (rollback ? "纠偏收敛" : st.tag) + "）");
    k.addStat("越证起点 / 浪费步数", "S3 越证 → 连锁浪费 " + wasted + " / 6 步");
    k.addStat("回滚可信锚点", "S2 快照（外部状态落盘重读）");
    k.note.textContent = "点选轨迹步 S1–S6 或切换上方纠偏模式：定位 S3 结论强于证据的起点，看为何必须回滚 S2 而非在错前提上修补。";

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
