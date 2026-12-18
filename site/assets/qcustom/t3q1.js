/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Tool-Call Failure Classification Router (Retryable / Actionable 400 / Non-Retryable 403 / Circuit Open)
 *   + Exponential Backoff with Jitter & Idempotency Key rule grounded strictly in knowledge/full/t3.json["t3q1"].
 * - Computes exact retry count, cumulative backoff wait ceiling (1+2+4=7s 示意), and circuit-breaker state.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q1"] = function (k) {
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

  var CLASSES = [
    {
      name: "瞬时故障（429 / 5xx）", mobName: "429 / 5xx",
      retries: 3, waitS: 7, cb: "CLOSED（计入故障窗口）", idemp: "写操作必带 Idempotency-Key",
      route: "指数退避 + 随机抖动（1s→2s→4s）",
      feedback: "重试耗尽后回报「下游暂不可用，请换备用工具」",
      good: true,
      descD: "只有超时、限流、5xx 允许自动重试；退避必须带抖动防惊群，写接口必带幂等键防重复下单。",
      descM: ["超时/限流/5xx 才可重试：", "指数退避加抖动 + 写接口必带幂等键。"]
    },
    {
      name: "参数格式错（400）", mobName: "400 参数错",
      retries: 0, waitS: 0, cb: "CLOSED（模型侧错误）", idemp: "不重试，交回模型修正参数",
      route: "立刻短路，零自动重试",
      feedback: "「start_date 须为 ISO 日期且 ≤ end_date」（禁露堆栈）",
      good: true,
      descD: "同一错参数重试 100 次还是 400！必须返回字段名、合法类型与建议值，让模型一次改对。",
      descM: ["原样重试毫无意义！返回字段名、", "类型与合法约束，让模型立刻自修。"]
    },
    {
      name: "权限 / 规则拒绝（403）", mobName: "403 越权",
      retries: 0, waitS: 0, cb: "CLOSED（策略拦截）", idemp: "停止执行，转人工授权",
      route: "立即终止该调用分支",
      feedback: "「缺少退款审批权限，需发起人工确认单」",
      good: false,
      descD: "权限不足或业务规则拒绝属于不可重试错误：单独归类并升级人工授权，绝不能静默循环重试。",
      descM: ["权限/业务规则拒绝不可重试，", "立刻停止并按需触发人工授权审批。"]
    },
    {
      name: "连续失败（触发熔断）", mobName: "连续失败熔断",
      retries: 0, waitS: 0, cb: "OPEN → HALF-OPEN 探测", idemp: "切换同结构降级实现",
      route: "熔断器短路，不再打向下游",
      feedback: "「工具已熔断，切备用源（保持返回 Schema 一致）」",
      good: false,
      descD: "连续失败立刻短路保护整轮预算；降级备用实现必须保持同返回结构，并定期半开探测自动恢复。",
      descM: ["短路该工具防拖垮整轮会话；", "降级保 Schema 一致，定期半开探测恢复。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 4 类工具调用故障，看错误分类如何决定重试预算、幂等要求、熔断状态与回传模型的话术。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CLASSES[cur];

    var svg = k.svgBox("Agent 工具容错路由器：分类、幂等重试与熔断降级");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 工具调用四类故障的路由决策、幂等与熔断机制交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "工具容错：先分类，再定重试/熔断" : "工具调用容错机制：先对错误分类，再决定退避重试、可操作提示或熔断", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "点选 4 类错误看路由动作与回传信息" : "分类错了会把 400 重试到超时，或把瞬时抖动直接判死；每次调用须串在同一 Trace 复盘", 11.5, { fill: MUTE }));

    // 4 error class selector buttons (mobile 2x2, desktop 1x4)
    var btnH = 32, gap = 8;
    CLASSES.forEach(function (item, idx) {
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
      var colr = item.good ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? colr : BG, stroke: active ? colr : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "：" + item.route
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % CLASSES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + CLASSES.length - 1) % CLASSES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // 3-Stage Decision Pipeline panel
    var pY = mob ? 132 : 102;
    var pH = mob ? 278 : 244;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var colAccent = c.good ? BP : BROWN;
    if (mob) {
      // Vertical 3-box stack on mobile
      var bx = padX + 12, bw = W - padX * 2 - 24;
      var boxes = [
        { y: pY + 14, h: 66, t: "① 分类与执行路由", l1: c.route, l2: "允许重试：" + c.retries + " 次（预算上限）" },
        { y: pY + 98, h: 66, t: "② 幂等与熔断状态", l1: c.idemp, l2: "熔断器：" + c.cb },
        { y: pY + 182, h: 80, t: "③ 回传给模型的可操作提示", l1: c.feedback.slice(0, 22), l2: c.feedback.slice(22) || "（严禁外泄内部堆栈与路径）" }
      ];
      boxes.forEach(function (b, bi) {
        if (bi > 0) {
          svg.appendChild(k.S("line", { x1: W / 2, y1: boxes[bi - 1].y + boxes[bi - 1].h, x2: W / 2, y2: b.y, stroke: colAccent, "stroke-width": 1.8 }));
        }
        svg.appendChild(k.S("rect", { x: bx, y: b.y, width: bw, height: b.h, rx: 6, fill: bi === 2 ? "var(--svg-tint-blue)" : BG, stroke: bi === 0 ? colAccent : RULE, "stroke-width": bi === 0 ? 1.5 : 1.1 }));
        svg.appendChild(T(bx + 10, b.y + 20, b.t, 11.5, { "font-weight": 700, fill: bi === 0 ? colAccent : INK }));
        svg.appendChild(T(bx + 10, b.y + 40, b.l1, 11.5, { fill: INK }));
        svg.appendChild(T(bx + 10, b.y + 58, b.l2, 11.5, { fill: MUTE }));
      });
    } else {
      // Desktop: Left-to-right 3 cards + bottom Backoff/Budget bar inside panel
      var cGap = 14, cardY = pY + 18, cardH = 124;
      var cardW = (W - padX * 2 - 28 - cGap * 2) / 3;
      var cards = [
        { t: "① 故障分类与路由", a: c.route, b: "自动重试：" + c.retries + " 次", c: "退避上限：" + c.waitS + "s（示意）" },
        { t: "② 幂等与熔断护栏", a: c.idemp, b: "状态：" + c.cb, c: "按工具与会话双设预算" },
        { t: "③ 回传模型（去堆栈）", a: c.feedback.slice(0, 15), b: c.feedback.slice(15), c: "结构化字段便于模型自修" }
      ];
      // Connecting line behind cards
      svg.appendChild(k.S("line", { x1: padX + 20, y1: cardY + cardH / 2, x2: W - padX - 20, y2: cardY + cardH / 2, stroke: colAccent, "stroke-width": 2 }));
      cards.forEach(function (cd, ci) {
        var cx = padX + 14 + ci * (cardW + cGap);
        svg.appendChild(k.S("rect", { x: cx, y: cardY, width: cardW, height: cardH, rx: 7, fill: BG }));
        svg.appendChild(k.S("rect", { x: cx, y: cardY, width: cardW, height: cardH, rx: 7, fill: ci === 0 ? (c.good ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)") : BG, stroke: ci === 0 ? colAccent : RULE, "stroke-width": ci === 0 ? 1.6 : 1.1 }));
        svg.appendChild(T(cx + 12, cardY + 24, cd.t, 12, { "font-weight": 700, fill: ci === 0 ? colAccent : BP }));
        svg.appendChild(T(cx + 12, cardY + 52, cd.a, 11.5, { "font-weight": 600, fill: INK }));
        svg.appendChild(T(cx + 12, cardY + 76, cd.b, 11.5, { fill: INK }));
        svg.appendChild(T(cx + 12, cardY + 104, cd.c, 11.5, { fill: MUTE }));
      });

      // Exponential backoff visualization strip inside panel bottom
      var bY = cardY + cardH + 20, bH = 66;
      svg.appendChild(k.S("rect", { x: padX + 14, y: bY, width: W - padX * 2 - 28, height: bH, rx: 6, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
      svg.appendChild(T(padX + 26, bY + 22, c.retries > 0 ? "指数退避 + 随机抖动时间轴（示意：1s → 2s → 4s，总预算 7s）" : "零盲目重试：立即短路，节省等待延迟并防止打爆下游", 11.5, { "font-weight": 700, fill: colAccent }));

      if (c.retries > 0) {
        var steps = [{ lab: "尝试 #1（失败）", x: padX + 26, w: 120 }, { lab: "退避 1s±抖动 → #2", x: padX + 162, w: 148 }, { lab: "退避 2s±抖动 → #3", x: padX + 326, w: 148 }, { lab: "退避 4s → 降级/熔断", x: padX + 490, w: 158 }];
        steps.forEach(function (st, si) {
          svg.appendChild(k.S("rect", { x: st.x, y: bY + 32, width: st.w, height: 24, rx: 4, fill: si === 3 ? BROWN : BP, "fill-opacity": si === 3 ? 0.85 : (0.45 + si * 0.22) }));
          svg.appendChild(T(st.x + st.w / 2, bY + 48, st.lab, 11.5, { "text-anchor": "middle", "font-weight": 600, fill: "var(--on-accent)" }));
        });
      } else {
        svg.appendChild(T(padX + 26, bY + 48, "Trace 记录必含：工具名、参数摘要、耗时、状态码、重试次数与最终结果（用于区分模型选错 vs 下游故障）。", 11.5, { fill: MUTE }));
      }
    }

    // Bottom takeaway
    var botY = pY + pH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: c.good ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: colAccent, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, c.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, c.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "复盘：同 Trace 记工具名/参数/状态码/重试数。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "架构兜底：重试预算按工具与会话双设；熔断器必须能半开自动探测恢复，绝不能永久关死。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("允许自动重试次数", c.retries + " 次（累计退避上限 " + c.waitS + "s 示意）");
    k.addStat("幂等与熔断状态", c.cb);
    k.addStat("写操作防护动作", c.idemp);
    k.note.textContent = "点选 4 类工具故障：对比可重试瞬时错、可自修 400、不可重试 403 与连续失败熔断的不同路由与回传策略。";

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
