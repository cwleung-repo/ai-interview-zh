window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  var BLUE = "var(--blueprint)";
  var BRWN = "var(--lab-brown-1, #8a5a2b)";
  var INK = "var(--ink)";
  var SOFT = "var(--ink-soft)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var EDGE = "var(--rule-strong)";
  var TINT = "var(--blueprint-tint, rgba(53,83,255,.08))";

  /* 审计字段：答案给的 9 项；直行调用不产生 diff 与批准人 */
  var FIELDS = [
    { n: "trace", d: 1, h: 1 },
    { n: "发起人", d: 1, h: 1 },
    { n: "模型+提示版本", d: 1, h: 1 },
    { n: "工具", d: 1, h: 1 },
    { n: "参数", d: 1, h: 1 },
    { n: "影响对象", d: 1, h: 1 },
    { n: "diff", d: 0, h: 1 },
    { n: "批准人", d: 0, h: 1 },
    { n: "结果", d: 1, h: 1 }
  ];
  var NFD = 0, NFH = 0;
  FIELDS.forEach(function (f) { NFD += f.d; NFH += f.h; });

  /* 8 个示意调用：同一工具、不同参数会走不同路线 */
  var CALLS = [
    {
      chip: "读", tool: "get_order", cls: "只读", held: 0, key: -1,
      params: [["order", "A-1042"], ["fields", "status · total"]],
      basis: "判据：只读，不改任何状态",
      undo: "无副作用"
    },
    {
      chip: "草稿", tool: "save_draft", cls: "草稿", held: 0, key: -1,
      params: [["thread", "reply-1"], ["state", "草稿，未发送"]],
      basis: "判据：只写草稿箱，随时可删",
      undo: "删草稿"
    },
    {
      chip: "预演", tool: "quote_preview", cls: "预演", held: 0, key: -1,
      params: [["order", "A-1042"], ["env", "影子 / 校验接口"]],
      basis: "判据：真跑预演，不落业务状态",
      undo: "无副作用"
    },
    {
      chip: "写入·备注", tool: "update_order", cls: "写入", held: 1, key: 1,
      params: [["order", "A-1042"], ["note", "「加急」"], ["amount", "——"]],
      basis: "判据：写入 note 字段 → 策略批准",
      appr: "策略自动",
      undo: "写回原备注（补偿）"
    },
    {
      chip: "写入·金额", tool: "update_order", cls: "写入", held: 1, key: 2,
      params: [["order", "A-1042"], ["note", "——"], ["amount", "1200"]],
      basis: "判据：同工具，改的是 amount → 人工批准",
      appr: "人工",
      undo: "反向调整金额（补偿）",
      wrongName: 1
    },
    {
      chip: "支付", tool: "order_refund", cls: "支付", held: 1, key: 1,
      params: [["order", "A-1042"], ["amount", "1200"]],
      basis: "判据：退款出了钱，收回要补偿",
      appr: "人工",
      undo: "反向入账 / 取消（补偿）"
    },
    {
      chip: "删除", tool: "delete_order", cls: "删除", held: 1, key: 1,
      params: [["order", "A-1042"], ["scope", "整单"]],
      basis: "判据：删除，先软删进宽限期",
      appr: "人工",
      undo: "软删 + 宽限期内恢复"
    },
    {
      chip: "外发", tool: "send_email", cls: "外发", held: 1, key: -1,
      params: [["to", "customer"], ["template", "refund-notice"]],
      basis: "判据：对外发送，发出即收不回",
      appr: "人工",
      undo: "无法补偿（已发出）"
    }
  ];
  var NHELD = 0;
  CALLS.forEach(function (c) { NHELD += c.held; });
  var NDIR = CALLS.length - NHELD;

  var sel = 4, pending = null;
  var mob = window.innerWidth <= 640, lastMob = mob;

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    return t;
  }

  function lane2Lines(i, c, mo) {
    if (i === 0) {
      return mo
        ? ["① prepare", "计划 / 影响面 / diff", "依据 / 真预演 / 影子", "不是模型口述"]
        : ["① prepare", "计划 / 影响面 / diff / 依据", "真调预演 / 影子环境", "不是模型口述"];
    }
    if (i === 1) {
      return ["② 批准", "策略 或 人", c.held ? ("本例：" + c.appr + "批准") : "直行不经此", "批准人写进记录"];
    }
    return ["③ commit", "执行这次调用", "并写结果记录", "审计 " + NFH + "/9 字段"];
  }

  function ariaFor(c, i) {
    return "第 " + (i + 1) + " 个调用：" + c.tool + "（" + c.cls + "），" +
      (c.held ? "需 prepare 与批准，走不可逆路线" : "可直接执行，走可逆路线");
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 526 : 440;
    var MX = mob ? 12 : 16;
    var X1 = mob ? 348 : 704;
    var c = CALLS[sel];
    var held = c.held === 1;

    var chipCols = mob ? 4 : 8;
    var chipY = mob ? 58 : 60;
    var chipH = mob ? 26 : 28;
    var chipGap = 6;
    var chipW = (X1 - MX - (chipCols - 1) * chipGap) / chipCols;

    var panY = mob ? 124 : 104;
    var panH = mob ? 98 : 126;
    var panW = X1 - MX;

    var gx = mob ? 20 : 286;
    var lane1Top = mob ? 242 : 126;
    var lane1H = mob ? 46 : 52;
    var lane2Top = mob ? 296 : 236;
    var lane2H = mob ? 76 : 78;
    var nodeGap = mob ? 4 : 10;

    var svg = k.svgBox("可逆性闸门：8 个调用按参数分到直行与两段执行");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "可逆性闸门：点选 8 个调用，看它走直行还是 prepare 与 commit");

    var css = k.S("style", {});
    css.textContent = "[data-hit]{outline:none}[data-hit]:focus{stroke:var(--ink)!important;stroke-width:2.4px!important}";
    svg.appendChild(css);

    /* ---------------------------------------------------------- 标题 */
    svg.appendChild(T(MX, mob ? 27 : 28,
      mob ? "可逆性闸门：参数决定路线" : "可逆性闸门：同一次调用，参数决定走哪条路",
      mob ? 16 : 18, { fill: INK, "font-weight": 700 }));
    svg.appendChild(T(MX, mob ? 45 : 47,
      mob ? "棕色 = 判定依据 · 两条路线常显" : "棕色 = 闸门所依据的参数或类别；两条路线常显，当前调用高亮",
      mob ? 10.2 : 11, { fill: MUTE }));

    /* ---------------------------------------------------------- 调用选择 */
    CALLS.forEach(function (cc, i) {
      var col = i % chipCols, row = Math.floor(i / chipCols);
      var x = MX + col * (chipW + chipGap);
      var y = chipY + row * (chipH + chipGap);
      var on = i === sel;
      var r = k.S("rect", {
        x: x, y: y, width: chipW, height: chipH, rx: 3,
        fill: on ? BLUE : "transparent",
        stroke: on ? BLUE : EDGE,
        "stroke-width": 1
      });
      r.setAttribute("data-hit", "call:" + i);
      r.setAttribute("tabindex", "0");
      r.setAttribute("role", "button");
      r.setAttribute("aria-pressed", on ? "true" : "false");
      r.setAttribute("aria-label", ariaFor(cc, i));
      if (on) r.setAttribute("data-on", "1");
      r.style.cursor = "pointer";
      r.addEventListener("focus", function () {
        r.style.setProperty("stroke", INK);
        r.style.setProperty("stroke-width", "2.4");
      });
      r.addEventListener("blur", function () {
        r.style.setProperty("stroke", on ? BLUE : EDGE);
        r.style.setProperty("stroke-width", "1");
      });
      r.addEventListener("click", function () {
        sel = i; pending = "call:" + i; draw();
      });
      r.addEventListener("keydown", function (e) {
        var kn = e.key;
        if (kn === "Enter" || kn === " " || kn === "Spacebar") {
          e.preventDefault(); sel = i; pending = "call:" + i; draw();
        } else if (kn === "ArrowRight" || kn === "ArrowDown" || kn === "ArrowLeft" || kn === "ArrowUp") {
          e.preventDefault();
          var dir = (kn === "ArrowRight" || kn === "ArrowDown") ? 1 : -1;
          sel = (i + dir + CALLS.length) % CALLS.length;
          pending = "call:" + sel; draw();
        }
      });
      svg.appendChild(r);
      svg.appendChild(T(x + chipW / 2, y + chipH / 2 + 4, cc.chip, mob ? 10.6 : 10.8, {
        "text-anchor": "middle",
        fill: on ? "var(--bg)" : SOFT,
        "font-weight": on ? 700 : 400
      }));
    });

    /* ---------------------------------------------------------- 本次调用 */
    svg.appendChild(k.S("rect", { x: MX, y: panY, width: panW, height: panH, fill: TINT, stroke: "none" }));
    svg.appendChild(k.S("rect", { x: MX, y: panY, width: 3, height: panH, fill: BLUE, stroke: "none" }));

    if (!mob) {
      svg.appendChild(T(MX + 12, panY + 15, "本次调用", 8.8, { fill: MUTE, "letter-spacing": "0.08em" }));
    }
    var toolY = panY + (mob ? 17 : 34);
    svg.appendChild(T(MX + 12, toolY, c.tool, mob ? 12.6 : 13.4, { fill: INK, "font-weight": 700 }));
    svg.appendChild(T(MX + panW - 12, toolY, c.cls, 9.4, {
      fill: c.key < 0 ? BRWN : SOFT,
      "font-weight": c.key < 0 ? 700 : 400,
      "text-anchor": "end"
    }));

    var pY = panY + (mob ? 34 : 54);
    var pStep = mob ? 14 : 16;
    var pKeySize = mob ? 9.1 : 9.3;
    var pValSize = mob ? 9.6 : 10.3;
    c.params.forEach(function (p, i) {
      var y = pY + i * pStep;
      var hot = i === c.key;
      if (hot) {
        svg.appendChild(k.S("rect", { x: MX + 6, y: y - pKeySize + 1, width: 2.2, height: pKeySize + 3, fill: BRWN, stroke: "none" }));
      }
      svg.appendChild(T(MX + 14, y, p[0], pKeySize, { fill: hot ? BRWN : MUTE }));
      svg.appendChild(T(MX + (mob ? 62 : 70), y, p[1], pValSize, {
        fill: hot ? BRWN : INK,
        "font-weight": hot ? 700 : 400
      }));
    });

    var bY = panY + (mob ? 77 : 106);
    svg.appendChild(T(MX + 12, bY, c.basis, mob ? 9.5 : 10.3, { fill: BRWN }));
    if (c.wrongName) {
      svg.appendChild(T(MX + 12, bY + 16,
        "按工具名 update_order 放行 → 漏掉这次", mob ? 9.3 : 9.4, {
          fill: SOFT, "text-decoration": "line-through"
        }));
    }

    /* ---------------------------------------------------------- 闸门 */
    var gateTop = lane1Top - 8, gateBot = lane2Top + lane2H;
    svg.appendChild(k.S("line", {
      x1: gx, y1: gateTop, x2: gx, y2: gateBot,
      stroke: EDGE, "stroke-width": 1, "stroke-dasharray": "2 3"
    }));
    svg.appendChild(T(gx + 6, mob ? gateTop + 2 : gateTop - 8, "闸门 · 按本次参数判：可逆直行 / 不可逆停留", mob ? 9.4 : 10.2, {
      fill: INK, "font-weight": 700
    }));
    [[lane1Top + lane1H / 2, !held], [lane2Top + lane2H / 2, held]].forEach(function (d) {
      var x = gx, y = d[0], a = d[1];
      svg.appendChild(k.S("path", {
        d: "M" + x + "," + (y - 4.5) + " L" + (x + 4.5) + "," + y + " L" + x + "," + (y + 4.5) + " L" + (x - 4.5) + "," + y + " Z",
        fill: a ? BLUE : "none",
        stroke: a ? BLUE : EDGE,
        "stroke-width": 1
      }));
    });

    /* ---------------------------------------------------------- 可逆 → 直行 */
    var lane1Fill = held ? "none" : TINT;
    var lane1Stroke = held ? RULE : BLUE;
    var l1 = { x: gx, y: lane1Top, width: X1 - gx, height: lane1H, fill: lane1Fill, stroke: lane1Stroke, "stroke-width": held ? 1 : 1.4 };
    if (held) l1["stroke-dasharray"] = "3 3";
    svg.appendChild(k.S("rect", l1));
    svg.appendChild(T(gx + 12, lane1Top + (mob ? 17 : 18), "可逆 → 直接执行", mob ? 10.8 : 11.4, {
      fill: held ? MUTE : INK, "font-weight": 700
    }));
    svg.appendChild(T(gx + 12, lane1Top + (mob ? 33 : 36), "读 / 草稿 / 预演：只写结果记录，不等待批准", mob ? 9.2 : 9.8, {
      fill: held ? MUTE : SOFT
    }));
    svg.appendChild(T(X1 - 12, lane1Top + (mob ? 33 : 36), "记录 " + NFD + "/9 字段", mob ? 9.2 : 9.6, {
      fill: held ? MUTE : BLUE, "text-anchor": "end"
    }));

    /* ---------------------------------------------------------- 不可逆 → 两段 */
    var laneW = X1 - gx;
    var nw = (laneW - 2 * nodeGap) / 3;
    var pCx = gx + nw / 2;
    var kCx = gx + 2 * (nw + nodeGap) + nw / 2;

    for (var i = 0; i < 3; i++) {
      var nx = gx + i * (nw + nodeGap);
      var n = { x: nx, y: lane2Top, width: nw, height: lane2H, fill: held ? TINT : "none", stroke: held ? BLUE : RULE, "stroke-width": held ? 1.3 : 1 };
      if (!held) n["stroke-dasharray"] = "3 3";
      svg.appendChild(k.S("rect", n));
      var lines = lane2Lines(i, c, mob);
      for (var j = 0; j < lines.length; j++) {
        svg.appendChild(T(nx + 9, lane2Top + (mob ? 14 : 16) + j * (mob ? 13.5 : 14.5), lines[j],
          j === 0 ? (mob ? 10.2 : 10.8) : (mob ? 9.5 : 9.4), {
            fill: j === 0 ? (held ? INK : SOFT) : (held ? SOFT : MUTE),
            "font-weight": j === 0 ? 700 : 400
          }));
      }
    }

    if (!mob) {
      var upY = lane2Top - 10;
      svg.appendChild(k.S("path", {
        d: "M" + kCx + "," + lane2Top + " L" + kCx + "," + upY + " L" + pCx + "," + upY + " L" + pCx + "," + (lane2Top - 4),
        fill: "none", stroke: BLUE, "stroke-width": 1.2, "stroke-dasharray": "4 3"
      }));
      svg.appendChild(k.S("polygon", {
        points: (pCx - 3.4) + "," + (lane2Top - 5) + " " + (pCx + 3.4) + "," + (lane2Top - 5) + " " + pCx + "," + lane2Top,
        fill: BLUE, stroke: "none"
      }));
      svg.appendChild(T((pCx + kCx) / 2, upY - 4, "超时 / 对象已变 → 计划失效，重做 prepare", 9.8, {
        fill: BLUE, "text-anchor": "middle"
      }));
    } else {
      svg.appendChild(T(gx, lane2Top + lane2H + 14, "↺ 超时 / 对象已变 → prepare 计划失效，重做", 9.4, { fill: BLUE }));
    }

    /* ---------------------------------------------------------- 撤销 */
    var uY = mob ? 398 : 330;
    var uH = mob ? 38 : 48;
    svg.appendChild(k.S("rect", {
      x: gx, y: uY, width: X1 - gx, height: uH,
      fill: BRWN, "fill-opacity": 0.05, stroke: BRWN, "stroke-width": 1, "stroke-dasharray": "4 3"
    }));
    svg.appendChild(T(gx + 10, uY + (mob ? 14 : 20), "撤销：本例 " + c.undo, mob ? 9.4 : 10, {
      fill: BRWN, "font-weight": 700
    }));
    svg.appendChild(T(gx + 10, uY + (mob ? 29 : 38),
      mob ? "机制 = 补偿 / 软删宽限 / 回滚；失败 → 状态悬空 → 人工兜底"
        : "机制 = 补偿事务 / 软删宽限期 / 版本回滚；补偿失败 → 状态悬空 → 人工兜底",
      mob ? 9.2 : 9.4, { fill: BRWN }));

    svg.appendChild(k.S("line", { x1: kCx, y1: lane2Top + lane2H, x2: kCx, y2: uY - 5, stroke: BRWN, "stroke-width": 1.2 }));
    svg.appendChild(k.S("polygon", {
      points: (kCx - 3.4) + "," + (uY - 5) + " " + (kCx + 3.4) + "," + (uY - 5) + " " + kCx + "," + uY,
      fill: BRWN, stroke: "none"
    }));

    /* ---------------------------------------------------------- 审计字段 */
    svg.appendChild(T(MX, mob ? 452 : 398,
      "审计字段（至少 9 项）· 直行记 " + NFD + " / 两段记 " + NFH, mob ? 9.3 : 9.8, { fill: SOFT }));

    var cols = mob ? 3 : 9;
    var cGap = mob ? 4 : 5;
    var cw = (X1 - MX - (cols - 1) * cGap) / cols;
    var chH = mob ? 17 : 22;
    var cTop = mob ? 460 : 406;
    FIELDS.forEach(function (f, i) {
      var col = i % cols, row = Math.floor(i / cols);
      var x = MX + col * (cw + cGap);
      var y = cTop + row * (chH + (mob ? 2 : 0));
      var on = held ? f.h : f.d;
      var rr = { x: x, y: y, width: cw, height: chH, fill: on ? TINT : "none", stroke: on ? BLUE : RULE, "stroke-width": 1 };
      if (!on) rr["stroke-dasharray"] = "2 2";
      svg.appendChild(k.S("rect", rr));
      svg.appendChild(T(x + cw / 2, y + chH / 2 + (mob ? 3.2 : 3.6), f.n, mob ? 9.3 : 9.6, {
        "text-anchor": "middle",
        fill: on ? BLUE : MUTE
      }));
    });

    k.show(svg);

    if (pending) {
      var want = pending;
      pending = null;
      var target = svg.querySelector('[data-hit="' + want + '"]');
      if (target) {
        try { target.focus({ preventScroll: true }); } catch (e1) {
          try { target.focus(); } catch (e2) { /* noop */ }
        }
      }
    }

    k.clearStats();
    k.addStat("路线", held ? "prepare → 批准 → commit" : "直行，1 跳");
    k.addStat("批准", held ? c.appr : "不需要");
    k.addStat("审计字段", (held ? NFH : NFD) + "/9" + (held ? "" : "（无 diff、批准人）"));
    k.addStat("撤销", c.undo);
    k.addStat("本组 " + CALLS.length + " 个调用", "直行 " + NDIR + " · 停留 " + NHELD);
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点下方任一调用，看它被放行还是被拦下；棕色标出闸门判断所依据的那一项。";

  k.note.textContent = "8 个调用、参数值与批准方式均为示意。闸门按这次调用的参数判，不按工具名：update_order 改备注与改金额都是写入，本例让改金额走人工批准；按工具名整体放行就会漏掉后者。prepare 要真调预演接口或影子环境，产出计划、影响面、diff 与依据（意图记录），而不是让模型口述；prepare 与 commit 之间超时或对象变化，计划就失效、要重做。撤销靠补偿事务、软删宽限期和版本回滚，补偿本身也会失败，要有状态机与人工兜底，并事先写明哪些动作补偿不了——对外发送就在其中；删除留宽限期，宽限期内还要有人确认状态。审计至少记 9 项：trace、发起人、模型与提示版本、工具、参数、影响对象、diff、批准人、结果；直行路线不经过 prepare，没有 diff 与批准人，所以按 7/9 计。日志还要防篡改、可按时间检索，并与业务系统对账；不能只看模型自述的“已批准”，要以业务系统的实际状态为准。";

  draw();

  function relayout() {
    var now = window.innerWidth <= 640;
    if (now !== lastMob) {
      lastMob = now;
      pending = null;
      draw();
    }
  }
  window.addEventListener("resize", relayout);
  if (window.ResizeObserver) {
    new window.ResizeObserver(relayout).observe(k.stage);
  }
};
