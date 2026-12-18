window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* 三類錯誤、三套動作都取自本題答案。CAP 只是「重試上限」的結構示意：
     真實預算按工具和會話分別配，退避間隔也不給具體秒數。 */
  var CAP = 3;
  var CLS = [
    {
      name: "可重試", term: "arrow",
      kinds: ["超時", "429 限流", "5xx"],
      kindD: ["超時 · 429 限流 · 5xx"],
      kindM: ["超時 · 429 限流 · 5xx"],
      actD: ["帶冪等鍵重試", "間隔逐次拉長 + 抖動（示意）", "預算耗盡 → 放棄並留記錄"],
      actM: ["帶冪等鍵重試：間隔逐次拉長 + 抖動", "預算耗盡 → 放棄並留記錄"],
      aria: "可重試：超時、429 限流、5xx。帶冪等鍵重試，退避間隔逐次拉長並加抖動，上限三次示意；預算耗盡就放棄並記錄。"
    },
    {
      name: "不可重試", term: "back",
      kinds: ["引數錯", "權限不足", "業務規則拒絕"],
      kindD: ["引數錯 · 權限不足", "業務規則拒絕"],
      kindM: ["引數錯 · 權限不足 · 業務規則拒絕"],
      actD: ["不重試；回傳欄位級錯誤", "欄位名 · 期望型別 · 合法取值", "→ 模型改引數或換工具"],
      actM: ["不重試；回傳欄位名、期望型別、合法取值", "→ 模型改引數或換工具"],
      aria: "不可重試：引數錯、權限不足、業務規則拒絕。一次都不重試；把欄位名、期望型別、合法取值回給模型，讓它改引數或換工具。"
    },
    {
      name: "需人工授權", term: "stop",
      kinds: ["授權", "審批"],
      kindD: ["授權 · 審批"],
      kindM: ["授權 · 審批"],
      actD: ["停：等授權，不進重試迴圈", "把待授權項交給人"],
      actM: ["停下等授權，不放進自動重試", "人的決定不塞進重試"],
      aria: "需人工授權：授權、審批。停下等人點頭，不進入自動重試迴圈。"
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

    svg = k.svgBox("工具呼叫錯誤的三路分類：可重試、不可重試、需人工授權，各自的嘗試軌與動作");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "一次工具呼叫失敗，按錯誤類別分成三條軌：可重試走冪等鍵加退避重試，" +
      "不可重試一次都不重試、把欄位級錯誤回給模型，需人工授權則停下等人。" +
      "三條軌的終點形狀不同；點選一行或按 Tab 後方向鍵切換。");
    rows = [];

    /* ---- 標題與分叉母線：一次失敗從左邊進，三條軌各掛一類 ---- */
    if (mob) {
      T(svg, L.titleX, L.yT1, "失敗先分類：出口不同，動作不同", L.titleFs, { fill: INK, "font-weight": 700 });
      T(svg, L.titleX, L.yS, "同一個報錯，走哪條軌決定下一步動作", L.subFs, { fill: MUTE });
      T(svg, L.gateLabX, L.gateLab, "一次失敗 → 先分類", 10.5, { fill: INK, "font-weight": 700 });
      line(svg, L.busX, L.busTop, L.busX, L.busBot, MUTE, 1.2);
      svg.appendChild(k.S("circle", { cx: L.busX, cy: L.busTop, r: 2.4, fill: INK }));
    } else {
      T(svg, L.titleX, L.yT1, "失敗先分類：三種出口，三種動作", L.titleFs, { fill: INK, "font-weight": 700 });
      T(svg, L.x0, L.yS, "同一個報錯，走哪條軌決定動作：重試、回模型改、停下等人", L.subFs, { fill: MUTE });
      T(svg, L.busX, L.gateLab, "一次失敗 → 先分類", 10.5, { "text-anchor": "middle", fill: INK, "font-weight": 700 });
      line(svg, L.busX, L.busTop, L.busX, L.busBot, MUTE, 1.2);
      svg.appendChild(k.S("circle", { cx: L.busX, cy: L.busTop, r: 2.4, fill: INK }));
    }

    /* ---- 三行：類別 → 嘗試軌 → 動作 ---- */
    CLS.forEach(function (c, i) {
      var top = L.rowTop + i * L.pitch;
      var ry = top + L.railDY;

      var tint = k.S("rect", { x: 8, y: top - 4, width: W - 16, height: L.pitch, fill: BP, opacity: 0 });
      svg.appendChild(tint);

      var nm = T(svg, L.x0, top + L.nameDY, c.name, L.nameFs, { fill: INK, "font-weight": 600 });

      var kinds = (mob ? c.kindM : c.kindD).map(function (s, j) {
        return T(svg, L.x0, top + L.kindDY + j * L.kindGap, s, L.kindFs, { fill: MUTE });
      });

      /* 軌：起點是一次已經失敗的呼叫 */
      var railEnd = c.term === "arrow" ? L.railX1 - 7 : (c.term === "back" ? L.railX1 : L.railX1 - 2);
      var rail = line(svg, L.railX0, ry, railEnd, ry, MUTE, 1.2);

      var callDot = k.S("circle", { cx: L.railX0 + L.tickPad, cy: ry, r: 3.3, fill: INK });
      svg.appendChild(callDot);

      var budget = T(svg, L.railX0 + 2, ry - 12,
        c.term === "arrow" ? "≤" + CAP + " 次重試（示意）" : "0 次重試", L.budFs,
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

      /* 軌的終點：前箭頭 / 掉頭回模型 / 擋板停下 */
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
        T(svg, ex - 36, upY - 8, "回給模型", 9.5, { "text-anchor": "end", fill: MUTE });
      } else {
        glyphs.push(k.S("rect", { x: ex - 2, y: ry - 11, width: 3.4, height: 22, fill: INK }));
      }
      glyphs.forEach(function (g) { svg.appendChild(g); });

      /* 動作：第一行是做什麼，後面是約束和後果 */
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
      hit.setAttribute("aria-label", c.aria + " 按 Enter 或空格選中；方向鍵切換類別。");
      svg.appendChild(hit);

      rows.push({ tint: tint, name: nm, kinds: kinds, rail: rail,
        glyphs: glyphs, acts: acts, budget: budget, hit: hit });
      bind(hit, i);
    });

    /* ---- 底部：兩個方向的誤判收斂成同一個症狀 ---- */
    var gy = mob ? 462 : 441;
    var gx = L.x0;
    line(svg, gx, gy - 7, gx + 18, gy, BROWN, 1.1);
    line(svg, gx, gy + 7, gx + 18, gy, BROWN, 1.1);
    svg.appendChild(k.S("circle", { cx: gx + 22, cy: gy, r: 2.4, fill: BROWN }));

    if (mob) {
      T(svg, gx + 36, gy + 4, "「全部重試 3 次」= " + (TOT * CAP) + " 次重試", L.footFs, { fill: BROWN, "font-weight": 600 });
      T(svg, gx, gy + 22, "其中 " + WASTE + " 次打給不該重試的錯誤", L.footFs, { fill: BROWN, "font-weight": 600 });
      T(svg, gx, gy + 38, "兩個方向分錯，對外都是「籠統的失敗」", L.footFs, { fill: MUTE });
    } else {
      T(svg, gx + 34, gy + 4, "「全部重試 3 次」：" + TOT + " 種 × " + CAP + " = " + (TOT * CAP) +
        " 次重試，其中 " + WASTE + " 次打給不該重試的錯誤", L.footFs, { fill: BROWN, "font-weight": 600 });
      T(svg, L.x0, gy + 22, "兩個方向的誤判——該放棄的被重試到超時、該重試的被直接判死——對外都只是同一個「籠統的失敗」",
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
    k.addStat("錯誤種類", TOT + "（" + CLS.map(function (x) { return x.kinds.length; }).join(" / ") + "）");
    k.addStat("選中", c.name + " · " + c.kinds.length + " 種");
    k.addStat("本類重試", (c.term === "arrow" ? "≤" + c.kinds.length * CAP : "0") + " 次");
    k.addStat("一律重試三次", (TOT * CAP) + " 次（" + WASTE + " 次白打）");
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點一行（或 Tab 後按方向鍵）看這一類的動作；三種出口的形狀不同：拉長的重試、掉頭回模型、擋板停下。";
  k.note.textContent = "重試上限 3 次是結構示意：真實預算按工具和會話分別配置，退避只畫「間隔逐次拉長」，不標具體秒數；" +
    "錯誤種數按答案列出的三類例子計數（3 / 3 / 2）。";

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
