/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 4-Tier Action Reversibility Ladder + Two-Phase Prepare->Commit Execution Gate & 7-Field Audit
 *   grounded strictly in knowledge/full/t3.json["t3q9"] (可逆性分类 / 两阶段执行 / 撤销设计 / 审计追到模型).
 * - Interactive risk-tier selector highlighting mandatory execution stages, undo strategy, and required audit fields.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q9"] = function (k) {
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

  // 7 mandatory audit fields explicitly listed in t3q9 [审计要能追到模型]
  var AUDIT_FIELDS = ["Trace", "发起人", "模型/提示版本", "工具+参数", "影响对象/Diff", "批准人", "业务实态"];

  var TIERS = [
    {
      lvl: "L0 只读查询", mobLvl: "L0 只读",
      ex: "查订单 / 搜文档（无副作用）",
      stages: [true, false, false, false, true], // Exec, Prepare, Approve, Commit+Idemp, Audit
      undo: "无状态变更，无需撤销",
      ttl: "无需两阶段",
      auditMask: [0, 1, 2, 3, 6],
      high: false,
      descD: "只读与预演可自由执行；注意同一工具不同参数风险不同（如改备注 vs 改金额），不能只按工具名一刀切。",
      descM: ["只读/预演自由放行；", "分级要细到参数级，不能只按工具名。"]
    },
    {
      lvl: "L1 草稿 / 影子预演", mobLvl: "L1 草稿",
      ex: "生成邮件草稿 / 调影子预演接口",
      stages: [true, true, false, false, true],
      undo: "直接丢弃草稿，零外部影响",
      ttl: "草稿带版本时间戳",
      auditMask: [0, 1, 2, 3, 4, 6],
      high: false,
      descD: "Prepare 阶段必须真调预演接口算真实 Diff，而不是让模型口头描述「我觉得会发生什么」。",
      descM: ["真调预演接口产出真实 Diff，", "绝不轻信模型口头描述的后果。"]
    },
    {
      lvl: "L2 软删 / 可补偿写", mobLvl: "L2 可补偿",
      ex: "软删除记录 / 创建可冲正工单",
      stages: [false, true, true, true, true],
      undo: "软删留宽限期 + 补偿事务状态机",
      ttl: "批准带超时失效（防旧计划）",
      auditMask: [0, 1, 2, 3, 4, 5, 6],
      high: true,
      descD: "不指望外部系统支持事务：靠软删宽限期、补偿状态机与人工兜底，且批准后必须带超时与幂等键。",
      descM: ["靠软删宽限期与补偿状态机兜底；", "批准带超时失效 + 执行带幂等键。"]
    },
    {
      lvl: "L3 不可逆支付 / 外发", mobLvl: "L3 不可逆",
      ex: "打款支付 / 物理删除 / 对外群发",
      stages: [false, true, true, true, true],
      undo: "不可逆！必须事前两阶段硬拦截",
      ttl: "短 TTL 过期作废 + 强制人工签批",
      auditMask: [0, 1, 2, 3, 4, 5, 6],
      high: true,
      descD: "不可逆动作强制 Prepare → 审批 → Commit：由独立执行状态机核验批准记录，不信模型自述。",
      descM: ["不可逆动作必须 Prepare→审批→Commit，", "独立状态机核验批准记录，防模型假称获批。"]
    }
  ];

  var STAGE_NAMES = ["自由执行", "Prepare 预演", "策略/人批+TTL", "Commit+幂等", "防篡改审计"];
  var STAGE_MOB = ["放行", "预演", "审批", "提交", "审计"];

  var cur = 3; // start on L3 irreversible so two-phase Prepare->Commit is immediately shown
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 4 档动作可逆性分级，看哪些动作可自由执行、哪些必须走 Prepare→审批→Commit 与 7 项审计。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var t = TIERS[cur];
    var colAccent = t.high ? BROWN : BP;

    var svg = k.svgBox("不可逆操作护栏：可逆性分级与 Prepare → Commit 两阶段执行");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 操作可逆性四档分级与两阶段 Prepare-Commit 门禁审计交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var tx = k.text(x, y, s, o);
      tx.style.setProperty("font-size", size + "px", "important");
      tx.style.pointerEvents = "none";
      return tx;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "可逆性分级与两阶段执行门禁" : "不可逆动作治理：按参数级可逆性分层，高危必走 Prepare → Commit", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "点选 L0–L3 看拦截门禁与 7 项审计" : "先问哪一步不可逆再决定在哪加门禁；以独立执行状态机和业务实态为准，不信模型自述", 11.5, { fill: MUTE }));

    // 4 Tier selector buttons
    var btnH = 32, gap = 8;
    TIERS.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var r = Math.floor(idx / 2), col = idx % 2;
        bw = (W - padX * 2 - gap) / 2;
        bx = padX + col * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 3) / 4;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var colr = item.high ? BROWN : BP;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? colr : BG, stroke: active ? colr : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobLvl : item.lvl, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.lvl + "（" + item.ex + "）：" + item.undo
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % TIERS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + TIERS.length - 1) % TIERS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Stage 1 Panel: Two-Phase Gate Pipeline (5 nodes)
    var pY = mob ? 132 : 102;
    var pH = mob ? 124 : 114;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, pY + 21, "① 执行门禁链：" + t.ex, 11.5, { "font-weight": 700, fill: colAccent }));

    var innerL = padX + 12, innerW = W - padX * 2 - 24;
    var nGap = mob ? 6 : 12;
    var nW = (innerW - nGap * 4) / 5;
    var nY = pY + 36, nH = 44;
    // Connector line behind boxes
    svg.appendChild(k.S("line", { x1: innerL + nW / 2, y1: nY + nH / 2, x2: innerL + innerW - nW / 2, y2: nY + nH / 2, stroke: RULE, "stroke-width": 2 }));

    STAGE_NAMES.forEach(function (sn, si) {
      var nx = innerL + si * (nW + nGap);
      var on = t.stages[si];
      svg.appendChild(k.S("rect", { x: nx, y: nY, width: nW, height: nH, rx: 6, fill: BG }));
      svg.appendChild(k.S("rect", {
        x: nx, y: nY, width: nW, height: nH, rx: 6,
        fill: on ? (t.high && si >= 1 && si <= 3 ? BROWN : BP) : "var(--svg-track)",
        stroke: on ? (t.high && si >= 1 && si <= 3 ? BROWN : BP) : RULE,
        "stroke-width": on ? 1.5 : 1, "stroke-dasharray": on ? "" : "3,2"
      }));
      svg.appendChild(T(nx + nW / 2, nY + 19, mob ? STAGE_MOB[si] : sn, 11.5, {
        "text-anchor": "middle", "font-weight": on ? 700 : 400, fill: on ? "var(--on-accent)" : MUTE
      }));
      svg.appendChild(T(nx + nW / 2, nY + 36, on ? "必需" : "跳过", 11.5, {
        "text-anchor": "middle", fill: on ? "var(--on-accent-soft)" : MUTE
      }));
    });
    svg.appendChild(T(innerL, pY + pH - 11, "撤销与超时：" + t.undo + (mob ? "" : "  ｜  " + t.ttl), 11.5, { "font-weight": 600, fill: INK }));

    // Stage 2 Panel: 7 Mandatory Audit Fields (traceable to model & prompt version!)
    var aY = pY + pH + 12;
    var aH = mob ? 148 : 112;
    svg.appendChild(k.S("rect", { x: padX, y: aY, width: W - padX * 2, height: aH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, aY + 21, mob ? "② 必记审计字段（" + t.auditMask.length + "/7，含模型/提示版本）" : "② 防篡改审计必记字段（已激活 " + t.auditMask.length + " / 7 项，可追责至模型与提示版本）", 11.5, { "font-weight": 700, fill: BP }));

    AUDIT_FIELDS.forEach(function (fld, fi) {
      var active = t.auditMask.indexOf(fi) >= 0;
      var fx, fy, fw;
      if (mob) {
        var row = fi < 4 ? 0 : 1, col = fi < 4 ? fi : fi - 4, cols = row === 0 ? 4 : 3;
        fw = (innerW - (cols - 1) * 5) / cols;
        fx = innerL + col * (fw + 5);
        fy = aY + 34 + row * 40;
      } else {
        var rowD = fi < 4 ? 0 : 1, colD = fi < 4 ? fi : fi - 4, colsD = rowD === 0 ? 4 : 3;
        fw = (innerW - (colsD - 1) * 8) / colsD;
        fx = innerL + colD * (fw + 8);
        fy = aY + 34 + rowD * 36;
      }
      svg.appendChild(k.S("rect", {
        x: fx, y: fy, width: fw, height: 28, rx: 5,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": 1.1
      }));
      svg.appendChild(T(fx + fw / 2, fy + 18, mob && fld.length > 5 ? fld.slice(0, 5) : fld, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 400, fill: active ? "var(--on-accent)" : MUTE
      }));
    });
    if (mob) {
      svg.appendChild(T(innerL, aY + aH - 10, "无模型/提示版本则事后无法复现回归根因。", 11.5, { fill: MUTE }));
    }

    // Bottom takeaway
    var botY = aY + aH + 12;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: t.high ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: colAccent, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, t.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, t.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "严防：幂等键复用静默吞请求、补偿失败悬空。", 11.5, { "font-weight": 600, fill: BROWN }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, t.lvl + "：" + t.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "典型失败：补偿失败后状态悬空、幂等键误复用致二次操作被吞、模型自称已批准却无真实审批记录。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("执行门禁模式", t.high ? "强制两阶段 Prepare → Commit" : "直接放行 / 影子预演");
    k.addStat("撤销与兜底策略", t.undo);
    k.addStat("必记审计字段", t.auditMask.length + " / 7 项（含模型与提示版本）");
    k.note.textContent = "点选 4 档可逆性级别：对比只读放行与不可逆动作的 Prepare 预演、审批 TTL、幂等 Commit 及 7 项防篡改审计。";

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
