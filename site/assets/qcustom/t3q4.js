window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* 5 个动作、5 个工具纯属结构示意；判据是可区分性，不是数量。 */
  var ACT = ["查订单", "改地址", "取消订单", "查物流", "退款"];

  var SCHEMES = [
    {
      chip: "A 现状 · 笼统命名",
      chipM: "A 现状 · 笼统命名",
      tools: [
        { name: "订单服务", desc: "处理订单相关请求。", covers: [0, 1, 2] },
        { name: "订单查询", desc: "查询订单。", covers: [0] },
        { name: "地址服务", desc: "处理地址相关请求。", covers: [1] },
        { name: "物流查询", desc: "查询物流。", covers: [3] },
        { name: "退款处理", desc: "处理退款。", covers: [4] }
      ]
    },
    {
      chip: "B 修正 · 动词开头 + 边界",
      chipM: "B 修正 · 动词开头",
      tools: [
        { name: "查订单", desc: "仅当用户要查订单状态时使用；不要用于修改地址或取消订单。", covers: [0] },
        { name: "改地址", desc: "仅当用户要改收货地址时使用；不要用于查询订单。", covers: [1] },
        { name: "取消订单", desc: "仅当用户要取消订单时使用；不要用于发起退款。", covers: [2] },
        { name: "查物流", desc: "仅当用户要查物流进度时使用；不要用于查询订单状态。", covers: [3] },
        { name: "发起退款", desc: "仅当用户要发起退款时使用；不要用于取消订单。", covers: [4] }
      ]
    }
  ];

  var si = 0, sel = 0;
  /* 切换写法时把选中行映射到语义最近的工具，避免描述突然换义。 */
  var SEL_MAP = [
    [0, 0, 1, 3, 4],
    [0, 2, 1, 3, 4]
  ];
  var mob = window.innerWidth <= 640, lastMob = mob;
  var pending = null;
  var brown = "var(--lab-brown-1, #8a5a2b)";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    return t;
  }

  function wrapText(s, size, maxW) {
    var out = [], line = "", w = 0, i, cw;
    for (i = 0; i < s.length; i++) {
      cw = (s.charCodeAt(i) > 255 ? 1 : 0.62) * size;
      if (w + cw > maxW && line) {
        out.push(line);
        line = s.charAt(i);
        w = cw;
      } else {
        line += s.charAt(i);
        w += cw;
      }
    }
    if (line) out.push(line);
    return out.length ? out : [""];
  }

  function coverage(scheme) {
    var c = [0, 0, 0, 0, 0];
    scheme.tools.forEach(function (t) {
      t.covers.forEach(function (a) { c[a] += 1; });
    });
    return c;
  }

  function overlaps(scheme, tool) {
    var out = [];
    scheme.tools.forEach(function (o) {
      if (o === tool) return;
      var shared = false;
      tool.covers.forEach(function (a) {
        if (o.covers.indexOf(a) >= 0) shared = true;
      });
      if (shared) out.push(o.name);
    });
    return out;
  }

  function coverageLine(scheme, idx) {
    var t = scheme.tools[idx];
    var acts = t.covers.map(function (a) { return ACT[a]; }).join("、");
    var ov = overlaps(scheme, t);
    if (mob) {
      return ov.length
        ? "覆盖 " + acts + " · 与 " + ov.length + " 个工具重叠"
        : "覆盖 " + acts + " · 无重叠";
    }
    return ov.length
      ? "覆盖：" + acts + " · 与「" + ov.join("」「") + "」重叠"
      : "覆盖：" + acts + " · 无重叠";
  }

  function bind(node, key, act, arrow, ring) {
    node.setAttribute("data-hit", key);
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.style.cursor = "pointer";
    var restStroke = node.style.getPropertyValue("stroke");
    var restWidth = node.style.getPropertyValue("stroke-width");
    node.addEventListener("click", function () { act(); pending = key; draw(); });
    node.addEventListener("keydown", function (e) {
      var kn = e.key;
      if (kn === "Enter" || kn === " " || kn === "Spacebar") {
        e.preventDefault();
        act();
        pending = key;
        draw();
      } else if (arrow && (kn === "ArrowRight" || kn === "ArrowLeft" || kn === "ArrowUp" || kn === "ArrowDown")) {
        e.preventDefault();
        arrow(kn === "ArrowRight" || kn === "ArrowDown" ? 1 : -1);
      }
    });
    node.addEventListener("focus", function () {
      node.style.setProperty("stroke", ring || "var(--ink)");
      node.style.setProperty("stroke-width", "2.5");
    });
    node.addEventListener("blur", function () {
      if (!node.isConnected) return;
      if (restStroke) node.style.setProperty("stroke", restStroke); else node.style.removeProperty("stroke");
      if (restWidth) node.style.setProperty("stroke-width", restWidth); else node.style.removeProperty("stroke-width");
    });
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var S = SCHEMES[si];
    var cts = coverage(S);
    var ambCount = cts.filter(function (n) { return n > 1; }).length;
    var totalEntries = cts.reduce(function (a, b) { return a + b; }, 0);
    var boundary = S.tools.filter(function (t) { return t.desc.indexOf("不要用于") >= 0; }).length;
    var tool = S.tools[sel];
    var ov = overlaps(S, tool);
    var covLines = wrapText(coverageLine(S, sel), 11, (mob ? 360 : 720) - 32);

    var W = mob ? 360 : 720;
    var X0 = mob ? 104 : 154;
    var COLW = mob ? 48 : 100;
    var ROWH = mob ? 36 : 38;
    var Y0 = mob ? 146 : 142;
    var cellW = mob ? 26 : 32;
    var cellH = mob ? 20 : 22;
    var nameSize = mob ? 11.5 : 12.5;
    var descSize = mob ? 11 : 11.5;
    var descLines = wrapText(tool.desc, descSize, W - 32);

    var rowsEnd = Y0 + 5 * ROWH;
    var brY = rowsEnd + 6;
    var annY = brY + 18;
    var ruleY = annY + 12;
    var dTitleY = ruleY + 16;
    var descY = dTitleY + 16;
    var covY = descY + (descLines.length - 1) * 14 + 17;
    var H = covY + (covLines.length - 1) * 13 + 20;

    var nTools = S.tools.length;
    var title = mob
      ? (si === 0 ? nTools + " 个工具，" + ambCount + " 个动作各有两个入口"
        : "还是 " + nTools + " 个工具，双入口动作 " + ambCount + " 个")
      : (si === 0 ? nTools + " 个工具、" + ambCount + " 个动作各有两个入口——数量不是判据"
        : "还是 " + nTools + " 个工具，双入口动作 " + ambCount + " 个——边界由名字与描述划出");

    var svg = k.svgBox("工具 × 动作覆盖矩阵：" + nTools + " 个工具，双入口动作 " + ambCount + " 个");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    var css = k.S("style", {});
    css.textContent =
      '[data-hit]:focus-visible{stroke:var(--ink)!important;stroke-width:2.5px!important}';
    svg.appendChild(css);

    svg.appendChild(T(16, mob ? 26 : 28, title, mob ? 16 : 18, {
      fill: "var(--ink)", "font-weight": 700
    }));
    if (mob) {
      svg.appendChild(T(14, 44, "数量相同，只换名字与描述", 11, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(14, 60, "行 = 工具 · 列 = 动作 · 实心 = 覆盖 · 棕 = 重叠", 11, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(16, 50, "行 = 工具 · 列 = 动作 · 实心格 = 该工具覆盖该动作 · 棕 = 两个工具重叠（示意）", 11.5, {
        fill: "var(--ink-mute)"
      }));
    }

    /* 写法切换 */
    var chipW = mob ? (W - 28 - 8) / 2 : 300;
    var chipY = mob ? 70 : 62;
    var chipH = mob ? 28 : 30;
    for (var ci = 0; ci < 2; ci++) {
      (function (idx) {
        var active = idx === si;
        var bg = k.S("rect", {
          x: 14 + idx * (chipW + (mob ? 8 : 12)), y: chipY, width: chipW, height: chipH,
          fill: active ? "var(--blueprint-tint)" : "transparent",
          stroke: active ? "var(--blueprint)" : "var(--rule-strong)",
          "stroke-width": active ? 1.5 : 1
        });
        bg.setAttribute("aria-pressed", active ? "true" : "false");
        bg.setAttribute("aria-label",
          idx === 0 ? "切到现状写法：笼统命名，两个动作各有两个入口"
            : "切到修正写法：动词开头，描述写清何时不该用");
        bind(bg, "scheme:" + idx,
          function () { if (idx !== si) { sel = SEL_MAP[si][sel]; si = idx; } },
          function (dir) {
            var j = dir > 0 ? 1 : 0;
            if (j === si) return;
            sel = SEL_MAP[si][sel];
            si = j; pending = "scheme:" + j; draw();
          },
          "var(--ink)");
        svg.appendChild(bg);
        var label = mob ? SCHEMES[idx].chipM : SCHEMES[idx].chip;
        svg.appendChild(T(14 + idx * (chipW + (mob ? 8 : 12)) + chipW / 2, chipY + chipH / 2 + 4, label,
          mob ? 11 : 11.5, {
            "text-anchor": "middle",
            fill: active ? "var(--blueprint)" : "var(--ink-soft)",
            "font-weight": active ? 700 : 400
          }));
      })(ci);
    }

    /* 表头 */
    ACT.forEach(function (a, i) {
      var cx = X0 + COLW * (i + 0.5);
      svg.appendChild(T(cx, Y0 - 30, a, mob ? 10.5 : 11.5, {
        "text-anchor": "middle", fill: "var(--ink)"
      }));
      var n = cts[i];
      svg.appendChild(T(cx, Y0 - 14, n + " 入口", 10, {
        "text-anchor": "middle",
        fill: n > 1 ? brown : "var(--ink-mute)",
        "font-weight": n > 1 ? 700 : 400
      }));
    });
    svg.appendChild(k.S("line", {
      x1: X0, y1: Y0 - 5, x2: X0 + 5 * COLW, y2: Y0 - 5,
      stroke: "var(--ink)", "stroke-width": 1.2
    }));

    /* 行：工具名 + 覆盖格 */
    S.tools.forEach(function (t, r) {
      var rowY = Y0 + r * ROWH;
      var midY = rowY + ROWH / 2;
      svg.appendChild(T(16, midY + 4, t.name, nameSize, {
        fill: r === sel ? "var(--ink)" : "var(--ink-soft)",
        "font-weight": r === sel ? 700 : 400
      }));
      for (var a = 0; a < 5; a++) {
        var x = X0 + COLW * a + (COLW - cellW) / 2;
        var y = rowY + (ROWH - cellH) / 2;
        var covered = t.covers.indexOf(a) >= 0;
        var amb = cts[a] > 1;
        if (covered) {
          svg.appendChild(k.S("rect", {
            x: x, y: y, width: cellW, height: cellH,
            fill: amb ? brown : "var(--blueprint)",
            "fill-opacity": r === sel ? 1 : 0.86,
            stroke: amb ? brown : "var(--blueprint)", "stroke-width": 1
          }));
        } else {
          svg.appendChild(k.S("rect", {
            x: x, y: y, width: cellW, height: cellH,
            fill: "transparent", stroke: "var(--rule-soft)", "stroke-width": 1
          }));
        }
      }
      if (r === sel) {
        svg.appendChild(k.S("rect", {
          x: 8, y: rowY + 2, width: W - 16, height: ROWH - 4,
          fill: "none", stroke: "var(--ink)", "stroke-width": 1.4
        }));
      }
    });

    /* 标注：单入口 vs 双入口 */
    var firstAmb = -1, lastAmb = -1;
    cts.forEach(function (n, i) {
      if (n > 1) { if (firstAmb < 0) firstAmb = i; lastAmb = i; }
    });
    var hasAmb = firstAmb >= 0;
    var bx0 = hasAmb ? X0 + COLW * firstAmb + 5 : X0 + 5;
    var bx1 = hasAmb ? X0 + COLW * (lastAmb + 1) - 5 : X0 + 5 * COLW - 5;
    var bcol = hasAmb ? brown : "var(--ink-mute)";
    svg.appendChild(k.S("line", { x1: bx0, y1: brY, x2: bx1, y2: brY, stroke: bcol, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: bx0, y1: brY, x2: bx0, y2: brY - 6, stroke: bcol, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: bx1, y1: brY, x2: bx1, y2: brY - 6, stroke: bcol, "stroke-width": 1.3 }));
    var ann = hasAmb
      ? (mob ? "2 个动作各 2 个入口 → 分不清" : "两个动作各有 2 个入口：模型分不清该走哪个")
      : (mob ? "5 个动作各 1 个入口，边界唯一" : "每个动作只剩 1 个入口：名字 + 描述划清边界");
    svg.appendChild(T((bx0 + bx1) / 2, annY, ann, 11, {
      "text-anchor": "middle",
      fill: hasAmb ? brown : "var(--ink-mute)",
      "font-weight": hasAmb ? 700 : 400
    }));

    /* 选中工具的描述 */
    svg.appendChild(k.S("line", {
      x1: 16, y1: ruleY, x2: W - 16, y2: ruleY,
      stroke: "var(--rule-soft)", "stroke-width": 1
    }));
    svg.appendChild(T(16, dTitleY, "描述 · 「" + tool.name + "」", mob ? 11 : 11.5, {
      fill: "var(--ink)", "font-weight": 700
    }));
    descLines.forEach(function (ln, i) {
      svg.appendChild(T(16, descY + i * 14, ln, descSize, { fill: "var(--ink-soft)" }));
    });
    covLines.forEach(function (ln, i) {
      svg.appendChild(T(16, covY + i * 13, ln, 11, {
        fill: ov.length ? brown : "var(--ink-mute)"
      }));
    });

    /* 行点击区最后放，透明、覆盖整行 */
    S.tools.forEach(function (t, r) {
      var rowY = Y0 + r * ROWH;
      var hit = k.S("rect", {
        x: 8, y: rowY + 1, width: W - 16, height: ROWH - 2,
        fill: "transparent", stroke: "none"
      });
      bind(hit, "row:" + r,
        function () { sel = r; },
        function (dir) {
          var j = (r + dir + 5) % 5;
          sel = j; pending = "row:" + j; draw();
        }, "var(--ink)");
      hit.setAttribute("aria-pressed", r === sel ? "true" : "false");
      hit.setAttribute("aria-label",
        "工具「" + t.name + "」；描述：" + t.desc + "；覆盖 " +
        t.covers.map(function (a) { return ACT[a]; }).join("、") +
        (overlaps(S, t).length ? "；与 " + overlaps(S, t).join("、") + " 重叠" : "；无重叠"));
      svg.appendChild(hit);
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
    k.addStat("工具数", String(S.tools.length) + "（A/B 相同）");
    k.addStat("双入口动作", ambCount + " / " + ACT.length);
    k.addStat("每动作平均入口", (totalEntries / ACT.length).toFixed(2) + "（" + totalEntries + "/" + ACT.length + "）");
    k.addStat("描述含「不要用于」", boundary + " / " + S.tools.length);
    k.addStat("选中工具", "「" + tool.name + "」· " + tool.covers.length + " 个动作");
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点 A / B 切换两种写法；点任一工具，看它的描述与覆盖范围。";
  var amb0 = coverage(SCHEMES[0]).filter(function (n) { return n > 1; }).length;
  var amb1 = coverage(SCHEMES[1]).filter(function (n) { return n > 1; }).length;
  k.note.textContent = SCHEMES[0].tools.length + " 个工具、" + ACT.length + " 个动作只是结构示意：A 用「订单服务」包住查询与修改，再留一个别名；B 每个动作只留一个动词开头的入口。工具数同为 " + SCHEMES[0].tools.length + "，双入口动作从 " + amb0 + " 降到 " + amb1 + "——判据不是数量，而是模型能否稳定区分适用场景。答案引用的 30–50 个可见工具是 Anthropic 文档的经验拐点，随模型与工具相似度变化，不是硬阈值。";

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
