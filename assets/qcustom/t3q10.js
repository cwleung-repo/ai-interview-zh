/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: HITL Approval Funnel — All-Popup Alert Fatigue (100/day) vs Risk-Tiered Sampling (7/day, -93%)
 *   + 3-Option Structured Write-Back (Approve / Modify-Rerun / Reject & Timeout-Deny), grounded in t3.json["t3q10"].
 * - Exact daily popup load calculation from disclosed 100-action schematic mix (85 low + 10 batch + 5 high 示意).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q10"] = function (k) {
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

  // Disclosed 100 daily agent actions (示意：85 低风险 + 10 批量中风险 + 5 高风险不可逆)
  var TOTAL_ACT = 100;

  var POLICIES = [
    {
      name: "全量弹窗审批（反面）", mobName: "全量弹窗",
      popups: 100, sampled: 0, autoPass: 0,
      approvalRate: "≈99%（无脑盖章）",
      good: false,
      outcomeTitle: "结果：严重审批疲劳，比不审批更危险",
      descD: "100 次动作全弹窗轰炸 + 塞一屏原始 JSON：审批人迅速麻木点通过，流程看似有控制实则形同虚设。",
      descM: ["日均 100 次全量弹窗致严重疲劳，", "审批人无脑点通过，控制点形同虚设。"]
    },
    {
      name: "按风险分级 + 批次限额", mobName: "分级+抽样",
      popups: 7, sampled: 8, autoPass: 85, // 5 high forced + 2 capped batches (5 each) = 7 popups; 10% post-audit on 85 low
      approvalRate: "有效拦截 + 修改重跑",
      good: true,
      outcomeTitle: "结果：人工弹窗骤降 93%，聚焦真正高危 Diff",
      descD: "5 高危单批 + 10 中危拆 2 批限额审批（异常暂停后续）+ 85 低危放行并事后 10% 抽检。",
      descM: ["仅 5 高危 + 2 限额批次弹窗（降 93%），", "85 低风险放行并做 10% 事后抽检。"]
    },
    {
      name: "三选一回写 + 超时默认拒", mobName: "三选一+超时拒",
      popups: 7, sampled: 8, autoPass: 85,
      approvalRate: "结构化事件驱动 Agent",
      good: true,
      outcomeTitle: "结果：批准继续 / 修改参数重跑 / 拒绝或超时终止",
      descD: "审批单展示 Diff 与最坏后果；支持批准/改参重跑/拒绝，超时强制默认拒绝。",
      descM: ["展示 Diff + 批准/修改重跑/拒绝三选一，", "超时强制默认拒绝，防无人看变授权。"]
    }
  ];

  var cur = 1; // start on risk-tiered sampling
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同审批策略，看 100 次日均动作如何从「全量弹窗疲劳」收束为「分级聚焦 + 三选一回写」（示意）。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var p = POLICIES[cur];
    var cutPct = Math.round((1 - p.popups / TOTAL_ACT) * 100);
    var colAccent = p.good ? BP : BROWN;

    var svg = k.svgBox("Human-in-the-Loop 审批设计：防疲劳分级与三选一结构化回写");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 人工审批全量弹窗疲劳与风险分级抽样及三选一回写对比交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var tx = k.text(x, y, s, o);
      tx.style.setProperty("font-size", size + "px", "important");
      tx.style.pointerEvents = "none";
      return tx;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "HITL 审批：分级降噪 + 三选一回写" : "Human-in-the-Loop 审批设计：分级防疲劳，三选一与超时默认拒绝", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "日均 100 动作示意（85低 / 10批 / 5高）" : "基于日均 100 次动作示意（85 低风险 + 10 批量中风险 + 5 不可逆高风险）：把人类注意力留在高危 Diff", 11.5, { fill: MUTE }));

    // 3 Policy selector buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 2) / 3;
    POLICIES.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      var colr = item.good ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: active ? colr : BG, stroke: active ? colr : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + btnW / 2, btnY + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，每日人工弹窗 " + item.popups + " 次"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % POLICIES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + POLICIES.length - 1) % POLICIES.length; draw(true); }
      });
      svg.appendChild(hit);
    });
    var bw = btnW;

    // Top Panel: Daily Interrupt Load Proportional Bar (0 -> 100 popups)
    var pY = 100, pH = mob ? 148 : 122;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, pY + 21, "① 每日人工审批弹窗负荷（100 次总动作示意，比例尺 0–100）", 11.5, { "font-weight": 700, fill: INK }));

    var barL = padX + 14, barR = W - padX - 14, barW = barR - barL;
    var b1Y = pY + 38, bH = 26;
    var popW = Math.max(8, (p.popups / 100) * barW);
    var autoW = (p.autoPass / 100) * barW;

    svg.appendChild(k.S("rect", { x: barL, y: b1Y, width: barW, height: bH, rx: 4, fill: "var(--svg-track)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(k.S("rect", { x: barL, y: b1Y, width: popW, height: bH, rx: 4, fill: colAccent }));
    if (autoW > 0) {
      svg.appendChild(k.S("rect", { x: barL + barW - autoW, y: b1Y, width: autoW, height: bH, rx: 4, fill: "var(--svg-tint-blue-hi)" }));
      svg.appendChild(T(barL + barW - autoW / 2, b1Y + 17, mob ? "85 低危放行+抽检" : "85 条低风险直通（事后审计 + 10% 抽样复核）", 11.5, { "text-anchor": "middle", "font-weight": 600, fill: BP }));
    }
    svg.appendChild(T(popW > 95 ? barL + popW / 2 : barL + popW + 8, b1Y + 17, p.popups + " 次弹窗", 11.5, {
      "text-anchor": popW > 95 ? "middle" : "start", "font-weight": 700, fill: popW > 95 ? "var(--on-accent)" : colAccent
    }));
    svg.appendChild(T(barL, b1Y + bH + 22, p.outcomeTitle, 11.5, { "font-weight": 700, fill: colAccent }));
    if (mob) {
      svg.appendChild(T(barL, b1Y + bH + 44, "展示内容：动作 + 影响对象 + 真实 Diff + 最坏后果", 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(barL, b1Y + bH + 44, "审批单四要素：执行动作 + 影响对象 + 真实 Diff + 最坏后果（绝不塞一屏原始 JSON 逼人盖章）。", 11.5, { fill: MUTE }));
    }

    // Middle Panel: 3-Option Structured Write-Back + Timeout Default Deny
    var mY = pY + pH + 12;
    var mH = mob ? 174 : 132;
    svg.appendChild(k.S("rect", { x: padX, y: mY, width: W - padX * 2, height: mH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, mY + 21, mob ? "② 三选一结构化回写（超时默认拒绝）" : "② 三选一结构化回写事件（非「通过/否决」二选一，超时默认拒绝）", 11.5, { "font-weight": 700, fill: BP }));

    var opts = [
      { t: "✓ 批准 Approve", mob: "批准继续", sub: "带审批人+上下文版本", act: "回写 continue → 提交", col: BP },
      { t: "✎ 修改 Modify", mob: "改参重跑", sub: "改参数后免整轮重来", act: "回写 retry(new_args)", col: BP },
      { t: "✕ 拒绝 / 超时默认拒", mob: "拒绝/超时拒", sub: "防无人看变成默认授权", act: "回写 abort → 安全终止", col: BROWN }
    ];
    if (mob) {
      opts.forEach(function (op, oi) {
        var oy = mY + 34 + oi * 44;
        svg.appendChild(k.S("rect", { x: barL, y: oy, width: barW, height: 36, rx: 5, fill: BG, stroke: op.col, "stroke-width": 1.2 }));
        svg.appendChild(T(barL + 10, oy + 15, op.t + "：" + op.act, 11.5, { "font-weight": 700, fill: op.col }));
        svg.appendChild(T(barL + 10, oy + 31, op.sub, 11.5, { fill: MUTE }));
      });
    } else {
      var oGap = 10, oW = (barW - oGap * 2) / 3;
      opts.forEach(function (op, oi) {
        var ox = barL + oi * (oW + oGap), oy = mY + 36;
        svg.appendChild(k.S("rect", { x: ox, y: oy, width: oW, height: 80, rx: 6, fill: BG, stroke: op.col, "stroke-width": 1.3 }));
        svg.appendChild(T(ox + 10, oy + 22, op.t, 12, { "font-weight": 700, fill: op.col }));
        svg.appendChild(T(ox + 10, oy + 46, op.sub, 11.5, { fill: INK }));
        svg.appendChild(T(ox + 10, oy + 68, op.act, 11.5, { "font-weight": 600, fill: MUTE }));
      });
    }

    // Bottom takeaway
    var botY = mY + mH + 12;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: p.good ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: colAccent, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, p.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, p.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "健康指标：全通=形同虚设，高修改率=计划差。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, p.name + "：" + p.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "流程复盘指标：通过率接近 100% 说明审批形同虚设，修改率高说明 Agent 计划质量差，应回流改提示。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("每日人工弹窗负荷", p.popups + " 次 / 100 动作（降噪 " + cutPct + "% 示意）");
    k.addStat("超时默认策略", "严格默认拒绝（禁止静默放行）");
    k.addStat("审批质量诊断", p.approvalRate);
    k.note.textContent = "点选 3 种策略：对比全量弹窗造成的无脑盖章与风险分级降噪，并看三选一结构化事件如何驱动 Agent。";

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
