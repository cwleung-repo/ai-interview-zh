window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* 5 個動作、5 個工具純屬結構示意；判據是可區分性，不是數量。 */
  var ACT = ["查訂單", "改地址", "取消訂單", "查物流", "退款"];

  var SCHEMES = [
    {
      chip: "A 現狀 · 籠統命名",
      chipM: "A 現狀 · 籠統命名",
      tools: [
        { name: "訂單服務", desc: "處理訂單相關請求。", covers: [0, 1, 2] },
        { name: "訂單查詢", desc: "查詢訂單。", covers: [0] },
        { name: "地址服務", desc: "處理地址相關請求。", covers: [1] },
        { name: "物流查詢", desc: "查詢物流。", covers: [3] },
        { name: "退款處理", desc: "處理退款。", covers: [4] }
      ]
    },
    {
      chip: "B 修正 · 動詞開頭 + 邊界",
      chipM: "B 修正 · 動詞開頭",
      tools: [
        { name: "查訂單", desc: "僅當使用者要查訂單狀態時使用；不要用於修改地址或取消訂單。", covers: [0] },
        { name: "改地址", desc: "僅當使用者要改收貨地址時使用；不要用於查詢訂單。", covers: [1] },
        { name: "取消訂單", desc: "僅當使用者要取消訂單時使用；不要用於發起退款。", covers: [2] },
        { name: "查物流", desc: "僅當使用者要查物流進度時使用；不要用於查詢訂單狀態。", covers: [3] },
        { name: "發起退款", desc: "僅當使用者要發起退款時使用；不要用於取消訂單。", covers: [4] }
      ]
    }
  ];

  var si = 0, sel = 0;
  /* 切換寫法時把選中行對映到語義最近的工具，避免描述突然換義。 */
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
        ? "覆蓋 " + acts + " · 與 " + ov.length + " 個工具重疊"
        : "覆蓋 " + acts + " · 無重疊";
    }
    return ov.length
      ? "覆蓋：" + acts + " · 與「" + ov.join("」「") + "」重疊"
      : "覆蓋：" + acts + " · 無重疊";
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
    var boundary = S.tools.filter(function (t) { return t.desc.indexOf("不要用於") >= 0; }).length;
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
      ? (si === 0 ? nTools + " 個工具，" + ambCount + " 個動作各有兩個入口"
        : "還是 " + nTools + " 個工具，雙入口動作 " + ambCount + " 個")
      : (si === 0 ? nTools + " 個工具、" + ambCount + " 個動作各有兩個入口——數量不是判據"
        : "還是 " + nTools + " 個工具，雙入口動作 " + ambCount + " 個——邊界由名字與描述劃出");

    var svg = k.svgBox("工具 × 動作覆蓋矩陣：" + nTools + " 個工具，雙入口動作 " + ambCount + " 個");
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
      svg.appendChild(T(14, 44, "數量相同，只換名字與描述", 11, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(14, 60, "行 = 工具 · 列 = 動作 · 實心 = 覆蓋 · 棕 = 重疊", 11, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(16, 50, "行 = 工具 · 列 = 動作 · 實心格 = 該工具覆蓋該動作 · 棕 = 兩個工具重疊（示意）", 11.5, {
        fill: "var(--ink-mute)"
      }));
    }

    /* 寫法切換 */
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
          idx === 0 ? "切到現狀寫法：籠統命名，兩個動作各有兩個入口"
            : "切到修正寫法：動詞開頭，描述寫清何時不該用");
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

    /* 表頭 */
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

    /* 行：工具名 + 覆蓋格 */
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

    /* 標註：單入口 vs 雙入口 */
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
      ? (mob ? "2 個動作各 2 個入口 → 分不清" : "兩個動作各有 2 個入口：模型分不清該走哪個")
      : (mob ? "5 個動作各 1 個入口，邊界唯一" : "每個動作只剩 1 個入口：名字 + 描述劃清邊界");
    svg.appendChild(T((bx0 + bx1) / 2, annY, ann, 11, {
      "text-anchor": "middle",
      fill: hasAmb ? brown : "var(--ink-mute)",
      "font-weight": hasAmb ? 700 : 400
    }));

    /* 選中工具的描述 */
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

    /* 行點選區最後放，透明、覆蓋整行 */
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
        "工具「" + t.name + "」；描述：" + t.desc + "；覆蓋 " +
        t.covers.map(function (a) { return ACT[a]; }).join("、") +
        (overlaps(S, t).length ? "；與 " + overlaps(S, t).join("、") + " 重疊" : "；無重疊"));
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
    k.addStat("工具數", String(S.tools.length) + "（A/B 相同）");
    k.addStat("雙入口動作", ambCount + " / " + ACT.length);
    k.addStat("每動作平均入口", (totalEntries / ACT.length).toFixed(2) + "（" + totalEntries + "/" + ACT.length + "）");
    k.addStat("描述含「不要用於」", boundary + " / " + S.tools.length);
    k.addStat("選中工具", "「" + tool.name + "」· " + tool.covers.length + " 個動作");
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點 A / B 切換兩種寫法；點任一工具，看它的描述與覆蓋範圍。";
  var amb0 = coverage(SCHEMES[0]).filter(function (n) { return n > 1; }).length;
  var amb1 = coverage(SCHEMES[1]).filter(function (n) { return n > 1; }).length;
  k.note.textContent = SCHEMES[0].tools.length + " 個工具、" + ACT.length + " 個動作只是結構示意：A 用「訂單服務」包住查詢與修改，再留一個別名；B 每個動作只留一個動詞開頭的入口。工具數同為 " + SCHEMES[0].tools.length + "，雙入口動作從 " + amb0 + " 降到 " + amb1 + "——判據不是數量，而是模型能否穩定區分適用場景。答案引用的 30–50 個可見工具是 Anthropic 文件的經驗拐點，隨模型與工具相似度變化，不是硬閾值。";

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
