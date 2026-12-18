window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q10"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* One mechanism: human-in-the-loop approval as one informed decision.
     Three human exits plus the timeout default; every exit writes a
     structured event that tells the agent what to do next. */

  var EXITS = [
    { id: "approve", label: "批准", short: "批准", sub: "继续执行", next: "继续", stop: false },
    { id: "modify", label: "修改", short: "修改", sub: "改参数后重跑", next: "重跑", stop: false },
    { id: "reject", label: "拒绝", short: "拒绝", sub: "终止", next: "终止", stop: true },
    { id: "timeout", label: "超时未响应", short: "超时", sub: "默认拒绝", next: "终止", stop: true }
  ];
  var CONTEXT = ["动作", "影响对象", "依据", "最坏后果"];
  var VALUES = ["删除生产库表（不可逆）", "生产库 + 下游报表", "迁移计划（见 diff）", "不可恢复，只能从备份重建"];
  var EVENT_FIELDS = ["决策", "下一步", "审批人", "时间", "理由", "上下文版本"];

  var BLUE = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var INK = "var(--ink)";
  var SOFT = "var(--ink-soft)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var STRONG = "var(--rule-strong)";
  var BG = "var(--bg-surface)";

  var sel = "approve";
  var pending = null;
  var mob = window.innerWidth <= 640;
  var lastMob = mob;
  var root = null;
  var ro = null;

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    if (root) root.appendChild(t);
    return t;
  }

  function byId(id) {
    for (var i = 0; i < EXITS.length; i++) {
      if (EXITS[i].id === id) return EXITS[i];
    }
    return EXITS[0];
  }

  function tone(e) { return e.stop ? BROWN : BLUE; }
  function inkFor(active) { return active ? BG : INK; }
  function subFor(active) { return active ? BG : MUTE; }

  function bind(node, key, act) {
    node.setAttribute("data-hit", key);
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.setAttribute("aria-pressed", "false");
    node.style.cursor = "pointer";
    node.addEventListener("click", function () {
      act();
      pending = key;
      draw();
    });
    node.addEventListener("keydown", function (ev) {
      var keyName = ev.key;
      if (keyName === "Enter" || keyName === " " || keyName === "Spacebar") {
        ev.preventDefault();
        act();
        pending = key;
        draw();
      } else if (keyName === "ArrowRight" || keyName === "ArrowDown" ||
                 keyName === "ArrowLeft" || keyName === "ArrowUp") {
        ev.preventDefault();
        var i = 0;
        var dir = (keyName === "ArrowRight" || keyName === "ArrowDown") ? 1 : -1;
        var fromId = key.indexOf("exit:") === 0 ? key.slice(5) : sel;
        for (var j = 0; j < EXITS.length; j++) {
          if (EXITS[j].id === fromId) i = j;
        }
        sel = EXITS[(i + dir + EXITS.length) % EXITS.length].id;
        pending = "exit:" + sel;
        draw();
      }
    });
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 530 : 426;
    var svg = k.svgBox("审批门：三个出口 + 超时默认拒绝");
    root = svg;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");

    var css = k.S("style", {});
    css.textContent =
      '[data-hit]:focus-visible{stroke:var(--ink)!important;stroke-width:2.5px!important;stroke-dasharray:none!important}' +
      '[data-hit][data-active="1"]:focus-visible{stroke:var(--bg-surface)!important}';
    svg.appendChild(css);

    var cur = byId(sel);
    var curTone = tone(cur);

    function arrow(x1, y1, x2, y2, color, w, dash, op) {
      var ln = k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color, "stroke-width": w });
      if (dash) ln.setAttribute("stroke-dasharray", dash);
      if (op != null) ln.setAttribute("opacity", op);
      svg.appendChild(ln);
      var pts;
      if (y1 === y2) {
        pts = [[x2, y2], [x2 - 7, y2 - 3.6], [x2 - 7, y2 + 3.6]];
      } else {
        var baseY = y2 + (y2 < y1 ? 7 : -7);
        pts = [[x2, y2], [x2 - 3.6, baseY], [x2 + 3.6, baseY]];
      }
      var head = k.S("polygon", {
        points: pts.map(function (p) { return p.join(","); }).join(" "),
        fill: color
      });
      if (op != null) head.setAttribute("opacity", op);
      svg.appendChild(head);
    }

    function drawCard(x, y, w, h, mobile) {
      svg.appendChild(k.S("rect", {
        x: x, y: y, width: w, height: h,
        fill: BG, stroke: INK, "stroke-width": 1.2
      }));
      var px = x + 12;
      var valX = x + (mobile ? 68 : 72);
      T(px, y + 21, "审批卡 · 示意动作", mobile ? 12.5 : 13, { fill: INK, "font-weight": 700 });
      var rows = mobile
        ? [y + 41, y + 61, y + 81, y + 101]
        : [y + 44, y + 66, y + 88, y + 110];
      CONTEXT.forEach(function (name, i) {
        T(px, rows[i], name, 11, { fill: MUTE });
        T(valX, rows[i], VALUES[i], mobile ? 11.2 : 11.5, { fill: INK });
      });
      var divY = mobile ? y + 111 : y + 122;
      svg.appendChild(k.S("line", {
        x1: px, y1: divY, x2: x + w - 12, y2: divY,
        stroke: RULE, "stroke-width": 1
      }));
      var boxY = mobile ? y + 120 : y + 130;
      var boxH = mobile ? 50 : 56;
      svg.appendChild(k.S("rect", {
        x: px, y: boxY, width: w - 24, height: boxH,
        fill: "var(--bg)", stroke: RULE, "stroke-width": 1
      }));
      T(px + 8, boxY + (mobile ? 12 : 14), "diff · 逐条可展开", 10.2, { fill: MUTE });
      T(px + 10, boxY + (mobile ? 28 : 32), "− DROP TABLE orders", mobile ? 10.2 : 10.5, { fill: BROWN });
      T(px + 10, boxY + (mobile ? 43 : 48), "+ DROP TABLE orders_old", mobile ? 10.2 : 10.5, { fill: BLUE });
      if (!mobile) {
        T(px, y + h - 18, "审批人读的是卡片，不是一屏裸 JSON。", 10.5, { fill: SOFT });
      }
    }

    function drawVerdict(x, y, w, h, e, mobile) {
      var active = sel === e.id;
      var c = tone(e);
      svg.appendChild(k.S("rect", {
        x: x, y: y, width: w, height: h, rx: 4,
        fill: active ? c : "transparent",
        stroke: active ? c : STRONG,
        "stroke-width": active ? 1.5 : 1.1
      }));
      T(x + w / 2, y + (mobile ? 18 : 17), e.label, mobile ? 11.8 : 12.5, {
        "text-anchor": "middle", fill: inkFor(active), "font-weight": 700
      });
      T(x + w / 2, y + 33, e.sub, mobile ? 10 : 10, {
        "text-anchor": "middle", fill: subFor(active)
      });
    }

    function drawTimeout(x, y, w, h, mobile) {
      var active = sel === "timeout";
      var c = active ? BG : BROWN;
      svg.appendChild(k.S("rect", {
        x: x, y: y, width: w, height: h, rx: 4,
        fill: active ? BROWN : "transparent",
        stroke: BROWN, "stroke-width": 1.2, "stroke-dasharray": "4 3"
      }));
      var cx = x + (mobile ? 14 : 12);
      var cy = y + h / 2;
      svg.appendChild(k.S("circle", { cx: cx, cy: cy, r: 6.5, fill: "none", stroke: c, "stroke-width": 1.2 }));
      svg.appendChild(k.S("line", { x1: cx, y1: cy, x2: cx, y2: cy - 4.2, stroke: c, "stroke-width": 1.2 }));
      svg.appendChild(k.S("line", { x1: cx, y1: cy, x2: cx + 3.8, y2: cy + 1.2, stroke: c, "stroke-width": 1.2 }));
      if (mobile) {
        T(x + 24, y + 15, "超时未响应", 11, { fill: c, "font-weight": 700 });
        T(x + w - 8, y + 15, "默认拒绝", 10.5, { "text-anchor": "end", fill: c });
        T(x + 24, y + 30, "没有人回应，不等于授权；落到同一个终止出口", 10.2, { fill: active ? BG : MUTE });
      } else {
        T(x + 22, y + 16, "超时未响应", 11, { fill: c, "font-weight": 700 });
        T(x + 22, y + 30, "默认拒绝", 10, { fill: c });
      }
    }

    function drawNode(x, y, w, h, head, sub, active, c, stop, mobile) {
      svg.appendChild(k.S("rect", {
        x: x, y: y, width: w, height: h, rx: 4,
        fill: active ? c : "transparent",
        stroke: active ? c : STRONG,
        "stroke-width": active ? 1.5 : 1.1
      }));
      T(x + w / 2, y + 19, head, mobile ? 11.2 : 12.5, {
        "text-anchor": "middle", fill: inkFor(active), "font-weight": 700
      });
      var sc = active ? BG : (stop ? BROWN : MUTE);
      T(x + w / 2, y + 35, sub, mobile ? 10 : 10, {
        "text-anchor": "middle", fill: sc
      });
    }

    function drawEvent(x, y, w, h, mobile) {
      svg.appendChild(k.S("rect", {
        x: x, y: y, width: w, height: h,
        fill: "var(--blueprint-tint)", stroke: RULE, "stroke-width": 1
      }));
      svg.appendChild(k.S("rect", {
        x: x, y: y, width: 3, height: h, fill: BLUE
      }));
      T(x + 12, y + (mobile ? 21 : 22), "结构化事件回写", 12.5, { fill: INK, "font-weight": 700 });
      T(x + w - 12, y + (mobile ? 21 : 22), "agent 不猜", 10.5, {
        "text-anchor": "end", fill: BROWN, "font-weight": 700
      });

      var y1 = y + (mobile ? 42 : 45);
      var decValX = x + 84;
      var nextLabX = x + (mobile ? 204 : 234);
      var nextValX = x + (mobile ? 246 : 284);
      T(x + 12, y1, "决策 =", mobile ? 10 : 10.5, { fill: MUTE });
      T(decValX, y1, cur.id === "timeout" ? "超时（默认拒绝）" : cur.short, mobile ? 11.5 : 12, {
        fill: curTone, "font-weight": 700
      });
      T(nextLabX, y1, "下一步 =", mobile ? 10 : 10.5, { fill: MUTE });
      T(nextValX, y1, cur.next, mobile ? 11.5 : 12, { fill: curTone, "font-weight": 700 });

      var y2 = y + (mobile ? 63 : 67);
      T(x + 12, y2, "记录：", mobile ? 10 : 10.8, { fill: MUTE });
      T(x + (mobile ? 46 : 48), y2, "审批人 · 时间 · 理由 · 上下文版本", mobile ? 10 : 10.8, { fill: SOFT });

      var y3 = y + h - (mobile ? 9 : 9);
      T(x + 12, y3, "事件决定 agent 继续、重跑还是终止；超时按拒绝写回。", mobile ? 10 : 10.5, { fill: MUTE });
    }

    /* title */
    T(16, 27, "审批门：三个出口 + 超时默认拒绝", mob ? 16 : 18, { fill: INK, "font-weight": 700 });
    T(16, 47, mob ? "审批卡带 diff，结果写回结构化事件" : "审批卡给足上下文；每个出口写回结构化事件，决定 agent 的下一步",
      mob ? 11 : 11.5, { fill: MUTE });

    if (mob) {
      /* card */
      drawCard(12, 56, 336, 176, true);

      /* gate rail: three verdicts, timeout outside it */
      T(12, 253, "审批人：三选一", 10.8, { fill: MUTE });
      svg.appendChild(k.S("line", { x1: 36, y1: 260, x2: 324, y2: 260, stroke: STRONG, "stroke-width": 1.1 }));
      [68, 180, 292].forEach(function (cx) {
        svg.appendChild(k.S("line", { x1: cx, y1: 260, x2: cx, y2: 266, stroke: RULE, "stroke-width": 1 }));
      });
      arrow(180, 232, 180, 257, SOFT, 1.3, null, null);

      var xs = [12, 124, 236];
      EXITS.slice(0, 3).forEach(function (e, i) {
        drawVerdict(xs[i], 266, 112, 40, e, true);
        var active = sel === e.id;
        arrow(xs[i] + 56, 306, xs[i] + 56, 318,
          active ? tone(e) : STRONG, active ? 2 : 1.1, null, active ? 1 : 0.5);
      });

      /* agent next states */
      drawNode(12, 320, 112, 46, "agent 继续", "按原参数执行", cur.next === "继续", BLUE, false, true);
      drawNode(124, 320, 112, 46, "agent 重跑", "不整轮重来", cur.next === "重跑", BLUE, false, true);
      drawNode(236, 320, 112, 46, "agent 终止", "拒绝 / 超时", cur.next === "终止", BROWN, true, true);

      /* timeout is outside the three-way gate; it joins the terminate node */
      drawTimeout(12, 380, 336, 40, true);
      arrow(292, 380, 292, 366, BROWN,
        sel === "timeout" ? 2 : 1.2, "4 3", sel === "timeout" ? 1 : 0.55);

      drawEvent(12, 432, 336, 90, true);

      /* hit targets */
      var hs = [12, 124, 236];
      EXITS.slice(0, 3).forEach(function (e, i) {
        var h = k.S("rect", {
          x: hs[i], y: 266, width: 112, height: 40, rx: 4,
          fill: "transparent", stroke: "none", "stroke-width": 2
        });
        h.setAttribute("aria-label", e.label + "：" + (e.id === "approve" ? "agent 继续执行" :
          e.id === "modify" ? "agent 带改参数重跑" : "agent 终止"));
        if (sel === e.id) h.setAttribute("data-active", "1");
        bind(h, "exit:" + e.id, function () { sel = e.id; });
        h.setAttribute("aria-pressed", sel === e.id ? "true" : "false");
        svg.appendChild(h);
      });
      var ht = k.S("rect", {
        x: 12, y: 380, width: 336, height: 40, rx: 4,
        fill: "transparent", stroke: "none", "stroke-width": 2
      });
      ht.setAttribute("aria-label", "超时未响应：默认拒绝，和拒绝落到同一个终止出口");
      if (sel === "timeout") ht.setAttribute("data-active", "1");
      bind(ht, "exit:timeout", function () { sel = "timeout"; });
      ht.setAttribute("aria-pressed", sel === "timeout" ? "true" : "false");
      svg.appendChild(ht);
    } else {
      /* card */
      drawCard(16, 64, 248, 228, false);

      /* card -> gate */
      arrow(266, 160, 303, 160, SOFT, 1.3, null, null);

      /* vertical bracket groups the three human options */
      T(388, 82, "审批人：三选一", 11.5, { "text-anchor": "middle", fill: MUTE });
      svg.appendChild(k.S("line", { x1: 306, y1: 90, x2: 306, y2: 236, stroke: STRONG, "stroke-width": 1.2 }));
      [116, 164, 212].forEach(function (cy) {
        svg.appendChild(k.S("line", { x1: 306, y1: cy, x2: 315, y2: cy, stroke: RULE, "stroke-width": 1 }));
      });

      /* three verdicts */
      drawVerdict(316, 96, 144, 40, EXITS[0], false);
      drawVerdict(316, 144, 144, 40, EXITS[1], false);
      drawVerdict(316, 192, 144, 40, EXITS[2], false);

      /* arrows into agent next states */
      arrow(460, 116, 518, 116, sel === "approve" ? BLUE : STRONG,
        sel === "approve" ? 2 : 1.2, null, sel === "approve" ? 1 : 0.55);
      arrow(460, 164, 518, 164, sel === "modify" ? BLUE : STRONG,
        sel === "modify" ? 2 : 1.2, null, sel === "modify" ? 1 : 0.55);
      arrow(460, 212, 518, 212, sel === "reject" ? BROWN : STRONG,
        sel === "reject" ? 2 : 1.2, null, sel === "reject" ? 1 : 0.55);

      /* timeout, deliberately outside the bracket */
      drawTimeout(316, 252, 144, 40, false);
      arrow(460, 272, 518, 272, BROWN,
        sel === "timeout" ? 2 : 1.2, "4 3", sel === "timeout" ? 1 : 0.55);

      /* agent next states */
      T(612, 82, "agent 下一状态", 11.5, { "text-anchor": "middle", fill: MUTE });
      drawNode(520, 94, 184, 44, "agent 继续", "按原参数执行", cur.next === "继续", BLUE, false, false);
      drawNode(520, 142, 184, 44, "agent 带改参数重跑", "不整轮重来", cur.next === "重跑", BLUE, false, false);

      var termActive = cur.next === "终止";
      svg.appendChild(k.S("rect", {
        x: 520, y: 194, width: 184, height: 106, rx: 4,
        fill: termActive ? BROWN : "transparent",
        stroke: termActive ? BROWN : STRONG,
        "stroke-width": termActive ? 1.5 : 1.1
      }));
      T(612, 242, "agent 终止", 13, {
        "text-anchor": "middle", fill: inkFor(termActive), "font-weight": 700
      });
      T(612, 261, "拒绝 / 超时 共用这一出口", 10, {
        "text-anchor": "middle", fill: termActive ? BG : BROWN
      });
      svg.appendChild(k.S("circle", {
        cx: 520, cy: 212, r: 2.6,
        fill: sel === "reject" ? BROWN : STRONG
      }));
      svg.appendChild(k.S("circle", {
        cx: 520, cy: 272, r: 2.6,
        fill: sel === "timeout" ? BROWN : STRONG
      }));

      drawEvent(16, 316, 688, 94, false);

      /* hit targets */
      EXITS.slice(0, 3).forEach(function (e, i) {
        var h = k.S("rect", {
          x: 316, y: 96 + i * 48, width: 144, height: 40, rx: 4,
          fill: "transparent", stroke: "none", "stroke-width": 2
        });
        h.setAttribute("aria-label", e.label + "：" + (e.id === "approve" ? "agent 继续执行" :
          e.id === "modify" ? "agent 带改参数重跑" : "agent 终止"));
        if (sel === e.id) h.setAttribute("data-active", "1");
        bind(h, "exit:" + e.id, function () { sel = e.id; });
        h.setAttribute("aria-pressed", sel === e.id ? "true" : "false");
        svg.appendChild(h);
      });
      var ht = k.S("rect", {
        x: 316, y: 252, width: 144, height: 40, rx: 4,
        fill: "transparent", stroke: "none", "stroke-width": 2
      });
      ht.setAttribute("aria-label", "超时未响应：默认拒绝，和拒绝落到同一个终止出口");
      if (sel === "timeout") ht.setAttribute("data-active", "1");
      bind(ht, "exit:timeout", function () { sel = "timeout"; });
      ht.setAttribute("aria-pressed", sel === "timeout" ? "true" : "false");
      svg.appendChild(ht);
    }

    k.show(svg);

    if (pending) {
      var want = pending;
      pending = null;
      var target = svg.querySelector('[data-hit="' + want + '"]');
      if (target) {
        try { target.focus({ preventScroll: true }); }
        catch (e1) {
          try { target.focus(); } catch (e2) { /* noop */ }
        }
      }
    }

    var stopN = EXITS.filter(function (e) { return e.next === "终止"; }).length;
    var nextKinds = [];
    EXITS.forEach(function (e) {
      if (nextKinds.indexOf(e.next) < 0) nextKinds.push(e.next);
    });
    k.clearStats();
    k.addStat("出口", EXITS.length + " 条 · 终止 " + stopN + " 条");
    k.addStat("下一状态", nextKinds.length + " 种");
    k.addStat("选中", cur.short + " → " + cur.next);
    k.addStat("事件", EVENT_FIELDS.length + " 字段");
    k.addStat("审批卡", CONTEXT.length + " 项 + diff");
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三个出口或时钟：看 agent 的下一状态，以及超时怎么并进拒绝。";
  k.note.textContent = "示意动作是删除一张生产库表；卡片上的动作、影响对象、依据、最坏后果和逐条 diff 就是审批人做决定的信息。批准 / 修改 / 拒绝是三个出口，超时不是第四个选项而是默认拒绝，和拒绝落到同一个终止出口；结果以结构化事件回写，agent 按事件里的下一步继续、重跑或终止。";

  draw();

  function relayout() {
    var now = window.innerWidth <= 640;
    if (now !== lastMob) {
      lastMob = now;
      pending = null;
      draw();
    }
  }
  var resizeTimer = null;
  function scheduleLayout() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(relayout, 60);
  }
  window.addEventListener("resize", scheduleLayout);
  window.addEventListener("orientationchange", scheduleLayout);
  if (window.ResizeObserver) {
    ro = new window.ResizeObserver(scheduleLayout);
    ro.observe(k.stage);
  }
};
