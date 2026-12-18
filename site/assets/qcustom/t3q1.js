window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* 三类错误、三套动作都取自本题答案。CAP 只是「重试上限」的结构示意：
     真实预算按工具和会话分别配，退避间隔也不给具体秒数。 */
  var CAP = 3;
  var CLS = [
    {
      name: "可重试", term: "arrow",
      kinds: ["超时", "429 限流", "5xx"],
      kindD: ["超时 · 429 限流 · 5xx"],
      kindM: ["超时 · 429 限流 · 5xx"],
      actD: ["带幂等键重试", "间隔逐次拉长 + 抖动（示意）", "预算耗尽 → 放弃并留记录"],
      actM: ["带幂等键重试：间隔逐次拉长 + 抖动", "预算耗尽 → 放弃并留记录"],
      aria: "可重试：超时、429 限流、5xx。带幂等键重试，退避间隔逐次拉长并加抖动，上限三次示意；预算耗尽就放弃并记录。"
    },
    {
      name: "不可重试", term: "back",
      kinds: ["参数错", "权限不足", "业务规则拒绝"],
      kindD: ["参数错 · 权限不足", "业务规则拒绝"],
      kindM: ["参数错 · 权限不足 · 业务规则拒绝"],
      actD: ["不重试；回传字段级错误", "字段名 · 期望类型 · 合法取值", "→ 模型改参数或换工具"],
      actM: ["不重试；回传字段名、期望类型、合法取值", "→ 模型改参数或换工具"],
      aria: "不可重试：参数错、权限不足、业务规则拒绝。一次都不重试；把字段名、期望类型、合法取值回给模型，让它改参数或换工具。"
    },
    {
      name: "需人工授权", term: "stop",
      kinds: ["授权", "审批"],
      kindD: ["授权 · 审批"],
      kindM: ["授权 · 审批"],
      actD: ["停：等授权，不进重试循环", "把待授权项交给人"],
      actM: ["停下等授权，不放进自动重试", "人的决定不塞进重试"],
      aria: "需人工授权：授权、审批。停下等人点头，不进入自动重试循环。"
    }
  ];

  var TOT = 0;
  CLS.forEach(function (c) { TOT += c.kinds.length; });
  var WASTE = (TOT - CLS[0].kinds.length) * CAP;

  var SEL = 0;
  var mob = window.innerWidth <= 640;
  var svg = null;
  var rows = [];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", SOFT = "var(--ink-soft)",
      RULE = "var(--rule-soft)", BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  function T(p, x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    if (p) p.appendChild(t);
    return t;
  }
  function line(p, x1, y1, x2, y2, stroke, w) {
    var n = k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke, "stroke-width": w });
    p.appendChild(n);
    return n;
  }

  var L = null;

  function draw() {
    var W = mob ? 360 : 720;
    var H = mob ? 516 : 480;

    L = mob
      ? { x0: 30, titleX: 14, busX: 18, busTop: 88, busBot: 398, gateLab: 78, gateLabX: 14,
          rowTop: 100, pitch: 120,
          nameDY: 16, kindDY: 32, kindGap: 15, railDY: 58, tickDY: 13,
          tickPad: 16, gaps: [22, 36, 60],
          actX: 30, actDY: 30, actGap: 16, railX0: 18, railX1: 342,
          titleFs: 17, subFs: 11.3, nameFs: 13.5, kindFs: 10.8, budFs: 10,
          tickFs: 9.5, actFs: 11.3, footFs: 10.6,
          yT1: 24, yS: 46 }
      : { x0: 24, titleX: 24, busX: 240, busTop: 100, busBot: 396, gateLab: 92, gateLabX: 24,
          rowTop: 112, pitch: 108,
          nameDY: 22, kindDY: 40, kindGap: 16, railDY: 64, tickDY: 13,
          tickPad: 16, gaps: [24, 40, 64],
          actX: 476, actDY: 4, actGap: 16, railX0: 240, railX1: 456,
          titleFs: 17.5, subFs: 12, nameFs: 14, kindFs: 11.2, budFs: 10.2,
          tickFs: 9.5, actFs: 11.6, footFs: 11.3,
          yT1: 32, yS: 54 };

    svg = k.svgBox("工具调用错误的三路分类：可重试、不可重试、需人工授权，各自的尝试轨与动作");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "一次工具调用失败，按错误类别分成三条轨：可重试走幂等键加退避重试，" +
      "不可重试一次都不重试、把字段级错误回给模型，需人工授权则停下等人。" +
      "三条轨的终点形状不同；点选一行或按 Tab 后方向键切换。");
    rows = [];

    /* ---- 标题与分叉母线：一次失败从左边进，三条轨各挂一类 ---- */
    if (mob) {
      T(svg, L.titleX, L.yT1, "失败先分类：出口不同，动作不同", L.titleFs, { fill: INK, "font-weight": 700 });
      T(svg, L.titleX, L.yS, "同一个报错，走哪条轨决定下一步动作", L.subFs, { fill: MUTE });
      T(svg, L.gateLabX, L.gateLab, "一次失败 → 先分类", 10.5, { fill: INK, "font-weight": 700 });
      line(svg, L.busX, L.busTop, L.busX, L.busBot, MUTE, 1.2);
      svg.appendChild(k.S("circle", { cx: L.busX, cy: L.busTop, r: 2.4, fill: INK }));
    } else {
      T(svg, L.titleX, L.yT1, "失败先分类：三种出口，三种动作", L.titleFs, { fill: INK, "font-weight": 700 });
      T(svg, L.x0, L.yS, "同一个报错，走哪条轨决定动作：重试、回模型改、停下等人", L.subFs, { fill: MUTE });
      T(svg, L.busX, L.gateLab, "一次失败 → 先分类", 10.5, { "text-anchor": "middle", fill: INK, "font-weight": 700 });
      line(svg, L.busX, L.busTop, L.busX, L.busBot, MUTE, 1.2);
      svg.appendChild(k.S("circle", { cx: L.busX, cy: L.busTop, r: 2.4, fill: INK }));
    }

    /* ---- 三行：类别 → 尝试轨 → 动作 ---- */
    CLS.forEach(function (c, i) {
      var top = L.rowTop + i * L.pitch;
      var ry = top + L.railDY;

      var tint = k.S("rect", { x: 8, y: top - 4, width: W - 16, height: L.pitch, fill: BP, opacity: 0 });
      svg.appendChild(tint);

      var nm = T(svg, L.x0, top + L.nameDY, c.name, L.nameFs, { fill: INK, "font-weight": 600 });

      var kinds = (mob ? c.kindM : c.kindD).map(function (s, j) {
        return T(svg, L.x0, top + L.kindDY + j * L.kindGap, s, L.kindFs, { fill: MUTE });
      });

      /* 轨：起点是一次已经失败的调用 */
      var railEnd = c.term === "arrow" ? L.railX1 - 7 : (c.term === "back" ? L.railX1 : L.railX1 - 2);
      var rail = line(svg, L.railX0, ry, railEnd, ry, MUTE, 1.2);

      var callDot = k.S("circle", { cx: L.railX0 + L.tickPad, cy: ry, r: 3.3, fill: INK });
      svg.appendChild(callDot);

      var budget = T(svg, L.railX0 + 2, ry - 12,
        c.term === "arrow" ? "≤" + CAP + " 次重试（示意）" : "0 次重试", L.budFs,
        { fill: INK, "font-weight": 700 });

      if (c.term === "arrow") {
        var x = L.railX0 + L.tickPad;
        L.gaps.forEach(function (g, j) {
          x += g;
          var tk = k.S("circle", { cx: x, cy: ry, r: 2.9, fill: "none", stroke: BP, "stroke-width": 1.5 });
          svg.appendChild(tk);
          T(svg, x, ry + L.tickDY, String(j + 1), L.tickFs, { "text-anchor": "middle", fill: MUTE });
        });
      }

      /* 轨的终点：前箭头 / 掉头回模型 / 挡板停下 */
      var glyphs = [];
      var ex = L.railX1;
      if (c.term === "arrow") {
        glyphs.push(k.S("path", {
          d: "M" + (ex - 7) + "," + (ry - 3.4) + " L" + ex + "," + ry + " L" + (ex - 7) + "," + (ry + 3.4) + " Z",
          fill: INK
        }));
      } else if (c.term === "back") {
        var upY = ry - 18;
        glyphs.push(k.S("path", {
          d: "M" + ex + "," + ry + " L" + ex + "," + (ry - 10) + " Q" + ex + "," + upY + " " + (ex - 8) + "," + upY +
             " L" + (ex - 36) + "," + upY,
          fill: "none", stroke: INK, "stroke-width": 1.2
        }));
        glyphs.push(k.S("path", {
          d: "M" + (ex - 36) + "," + (upY - 3.4) + " L" + (ex - 43) + "," + upY + " L" + (ex - 36) + "," + (upY + 3.4) + " Z",
          fill: INK
        }));
        T(svg, ex - 36, upY - 8, "回给模型", 9.5, { "text-anchor": "end", fill: MUTE });
      } else {
        glyphs.push(k.S("rect", { x: ex - 2, y: ry - 11, width: 3.4, height: 22, fill: INK }));
      }
      glyphs.forEach(function (g) { svg.appendChild(g); });

      /* 动作：第一行是做什么，后面是约束和后果 */
      var acts = (mob ? c.actM : c.actD).map(function (s, j) {
        return T(svg, L.actX, ry + L.actDY + j * L.actGap, s, L.actFs,
          { fill: j === 0 ? SOFT : MUTE });
      });

      var hit = k.S("rect", { x: 4, y: top - 4, width: W - 8, height: L.pitch,
        fill: "#000", "fill-opacity": "0.001" });
      hit.style.cursor = "pointer";
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("aria-pressed", "false");
      hit.setAttribute("data-cls", String(i));
      hit.setAttribute("aria-label", c.aria + " 按 Enter 或空格选中；方向键切换类别。");
      svg.appendChild(hit);

      rows.push({ tint: tint, name: nm, kinds: kinds, rail: rail,
        glyphs: glyphs, acts: acts, budget: budget, hit: hit });
      bind(hit, i);
    });

    /* ---- 底部：两个方向的误判收敛成同一个症状 ---- */
    var gy = mob ? 462 : 441;
    var gx = L.x0;
    line(svg, gx, gy - 7, gx + 18, gy, BROWN, 1.1);
    line(svg, gx, gy + 7, gx + 18, gy, BROWN, 1.1);
    svg.appendChild(k.S("circle", { cx: gx + 22, cy: gy, r: 2.4, fill: BROWN }));

    if (mob) {
      T(svg, gx + 36, gy + 4, "「全部重试 3 次」= " + (TOT * CAP) + " 次重试", L.footFs, { fill: BROWN, "font-weight": 600 });
      T(svg, gx, gy + 22, "其中 " + WASTE + " 次打给不该重试的错误", L.footFs, { fill: BROWN, "font-weight": 600 });
      T(svg, gx, gy + 38, "两个方向分错，对外都是「笼统的失败」", L.footFs, { fill: MUTE });
    } else {
      T(svg, gx + 34, gy + 4, "「全部重试 3 次」：" + TOT + " 种 × " + CAP + " = " + (TOT * CAP) +
        " 次重试，其中 " + WASTE + " 次打给不该重试的错误", L.footFs, { fill: BROWN, "font-weight": 600 });
      T(svg, L.x0, gy + 22, "两个方向的误判——该放弃的被重试到超时、该重试的被直接判死——对外都只是同一个「笼统的失败」",
        L.footFs, { fill: MUTE });
    }

    k.show(svg);
    update();
  }

  function bind(hit, id) {
    hit.addEventListener("click", function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      SEL = id;
      update();
    });
    hit.addEventListener("focus", function () {
      if (SEL !== id) { SEL = id; update(); }
    });
    hit.addEventListener("keydown", function (e) {
      var n = -1;
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        SEL = id;
        update();
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") n = id - 1;
      else if (e.key === "ArrowDown" || e.key === "ArrowRight") n = id + 1;
      else if (e.key === "Home") n = 0;
      else if (e.key === "End") n = CLS.length - 1;
      if (n >= 0 && n < CLS.length) {
        e.preventDefault();
        SEL = n;
        update();
        rows[n].hit.focus();
      }
    });
  }

  function update() {
    rows.forEach(function (r, i) {
      var on = i === SEL;
      r.tint.setAttribute("opacity", on ? "0.07" : "0");
      r.name.style.fill = on ? BP : INK;
      r.name.setAttribute("font-weight", on ? 700 : 600);
      r.kinds.forEach(function (t) { t.style.fill = on ? SOFT : MUTE; });
      r.rail.style.stroke = on ? BP : MUTE;
      r.rail.style.strokeWidth = on ? "1.8" : "1.2";
      r.budget.style.fill = on ? BP : INK;
      r.glyphs.forEach(function (g) {
        if (g.getAttribute("fill") === "none") { g.style.stroke = on ? BP : INK; g.style.strokeWidth = on ? "1.8" : "1.2"; }
        else g.style.fill = on ? BP : INK;
      });
      r.acts.forEach(function (t, j) {
        t.style.fill = j === 0 ? (on ? BP : SOFT) : MUTE;
      });
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
    });

    var c = CLS[SEL];
    k.clearStats();
    k.addStat("错误种类", TOT + "（" + CLS.map(function (x) { return x.kinds.length; }).join(" / ") + "）");
    k.addStat("选中", c.name + " · " + c.kinds.length + " 种");
    k.addStat("本类重试", (c.term === "arrow" ? "≤" + c.kinds.length * CAP : "0") + " 次");
    k.addStat("一律重试三次", (TOT * CAP) + " 次（" + WASTE + " 次白打）");
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点一行（或 Tab 后按方向键）看这一类的动作；三种出口的形状不同：拉长的重试、掉头回模型、挡板停下。";
  k.note.textContent = "重试上限 3 次是结构示意：真实预算按工具和会话分别配置，退避只画「间隔逐次拉长」，不标具体秒数；" +
    "错误种数按答案列出的三类例子计数（3 / 3 / 2）。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var m = window.innerWidth <= 640;
      if (m !== mob) { mob = m; draw(); }
    }, 150);
  });
};
