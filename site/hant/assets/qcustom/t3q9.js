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

  /* 審計欄位：答案給的 9 項；直行呼叫不產生 diff 與批准人 */
  var FIELDS = [
    { n: "trace", d: 1, h: 1 },
    { n: "發起人", d: 1, h: 1 },
    { n: "模型+提示版本", d: 1, h: 1 },
    { n: "工具", d: 1, h: 1 },
    { n: "引數", d: 1, h: 1 },
    { n: "影響物件", d: 1, h: 1 },
    { n: "diff", d: 0, h: 1 },
    { n: "批准人", d: 0, h: 1 },
    { n: "結果", d: 1, h: 1 }
  ];
  var NFD = 0, NFH = 0;
  FIELDS.forEach(function (f) { NFD += f.d; NFH += f.h; });

  /* 8 個示意呼叫：同一工具、不同引數會走不同路線 */
  var CALLS = [
    {
      chip: "讀", tool: "get_order", cls: "只讀", held: 0, key: -1,
      params: [["order", "A-1042"], ["fields", "status · total"]],
      basis: "判據：只讀，不改任何狀態",
      undo: "無副作用"
    },
    {
      chip: "草稿", tool: "save_draft", cls: "草稿", held: 0, key: -1,
      params: [["thread", "reply-1"], ["state", "草稿，未傳送"]],
      basis: "判據：只寫草稿箱，隨時可刪",
      undo: "刪草稿"
    },
    {
      chip: "預演", tool: "quote_preview", cls: "預演", held: 0, key: -1,
      params: [["order", "A-1042"], ["env", "影子 / 校驗介面"]],
      basis: "判據：真跑預演，不落業務狀態",
      undo: "無副作用"
    },
    {
      chip: "寫入·備註", tool: "update_order", cls: "寫入", held: 1, key: 1,
      params: [["order", "A-1042"], ["note", "「加急」"], ["amount", "——"]],
      basis: "判據：寫入 note 欄位 → 策略批准",
      appr: "策略自動",
      undo: "寫回原備註（補償）"
    },
    {
      chip: "寫入·金額", tool: "update_order", cls: "寫入", held: 1, key: 2,
      params: [["order", "A-1042"], ["note", "——"], ["amount", "1200"]],
      basis: "判據：同工具，改的是 amount → 人工批准",
      appr: "人工",
      undo: "反向調整金額（補償）",
      wrongName: 1
    },
    {
      chip: "支付", tool: "order_refund", cls: "支付", held: 1, key: 1,
      params: [["order", "A-1042"], ["amount", "1200"]],
      basis: "判據：退款出了錢，收回要補償",
      appr: "人工",
      undo: "反向入賬 / 取消（補償）"
    },
    {
      chip: "刪除", tool: "delete_order", cls: "刪除", held: 1, key: 1,
      params: [["order", "A-1042"], ["scope", "整單"]],
      basis: "判據：刪除，先軟刪進寬限期",
      appr: "人工",
      undo: "軟刪 + 寬限期內恢復"
    },
    {
      chip: "外發", tool: "send_email", cls: "外發", held: 1, key: -1,
      params: [["to", "customer"], ["template", "refund-notice"]],
      basis: "判據：對外傳送，發出即收不回",
      appr: "人工",
      undo: "無法補償（已發出）"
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
        ? ["① prepare", "計劃 / 影響面 / diff", "依據 / 真預演 / 影子", "不是模型口述"]
        : ["① prepare", "計劃 / 影響面 / diff / 依據", "真調預演 / 影子環境", "不是模型口述"];
    }
    if (i === 1) {
      return ["② 批准", "策略 或 人", c.held ? ("本例：" + c.appr + "批准") : "直行不經此", "批准人寫進記錄"];
    }
    return ["③ commit", "執行這次呼叫", "並寫結果記錄", "審計 " + NFH + "/9 欄位"];
  }

  function ariaFor(c, i) {
    return "第 " + (i + 1) + " 個呼叫：" + c.tool + "（" + c.cls + "），" +
      (c.held ? "需 prepare 與批准，走不可逆路線" : "可直接執行，走可逆路線");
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

    var svg = k.svgBox("可逆性閘門：8 個呼叫按引數分到直行與兩段執行");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "可逆性閘門：點選 8 個呼叫，看它走直行還是 prepare 與 commit");

    var css = k.S("style", {});
    css.textContent = "[data-hit]{outline:none}[data-hit]:focus{stroke:var(--ink)!important;stroke-width:2.4px!important}";
    svg.appendChild(css);

    /* ---------------------------------------------------------- 標題 */
    svg.appendChild(T(MX, mob ? 27 : 28,
      mob ? "可逆性閘門：引數決定路線" : "可逆性閘門：同一次呼叫，引數決定走哪條路",
      mob ? 16 : 18, { fill: INK, "font-weight": 700 }));
    svg.appendChild(T(MX, mob ? 45 : 47,
      mob ? "棕色 = 判定依據 · 兩條路線常顯" : "棕色 = 閘門所依據的引數或類別；兩條路線常顯，當前呼叫高亮",
      mob ? 10.2 : 11, { fill: MUTE }));

    /* ---------------------------------------------------------- 呼叫選擇 */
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

    /* ---------------------------------------------------------- 本次呼叫 */
    svg.appendChild(k.S("rect", { x: MX, y: panY, width: panW, height: panH, fill: TINT, stroke: "none" }));
    svg.appendChild(k.S("rect", { x: MX, y: panY, width: 3, height: panH, fill: BLUE, stroke: "none" }));

    if (!mob) {
      svg.appendChild(T(MX + 12, panY + 15, "本次呼叫", 8.8, { fill: MUTE, "letter-spacing": "0.08em" }));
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
        "按工具名 update_order 放行 → 漏掉這次", mob ? 9.3 : 9.4, {
          fill: SOFT, "text-decoration": "line-through"
        }));
    }

    /* ---------------------------------------------------------- 閘門 */
    var gateTop = lane1Top - 8, gateBot = lane2Top + lane2H;
    svg.appendChild(k.S("line", {
      x1: gx, y1: gateTop, x2: gx, y2: gateBot,
      stroke: EDGE, "stroke-width": 1, "stroke-dasharray": "2 3"
    }));
    svg.appendChild(T(gx + 6, mob ? gateTop + 2 : gateTop - 8, "閘門 · 按本次引數判：可逆直行 / 不可逆停留", mob ? 9.4 : 10.2, {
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
    svg.appendChild(T(gx + 12, lane1Top + (mob ? 17 : 18), "可逆 → 直接執行", mob ? 10.8 : 11.4, {
      fill: held ? MUTE : INK, "font-weight": 700
    }));
    svg.appendChild(T(gx + 12, lane1Top + (mob ? 33 : 36), "讀 / 草稿 / 預演：只寫結果記錄，不等待批准", mob ? 9.2 : 9.8, {
      fill: held ? MUTE : SOFT
    }));
    svg.appendChild(T(X1 - 12, lane1Top + (mob ? 33 : 36), "記錄 " + NFD + "/9 欄位", mob ? 9.2 : 9.6, {
      fill: held ? MUTE : BLUE, "text-anchor": "end"
    }));

    /* ---------------------------------------------------------- 不可逆 → 兩段 */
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
      svg.appendChild(T((pCx + kCx) / 2, upY - 4, "超時 / 物件已變 → 計劃失效，重做 prepare", 9.8, {
        fill: BLUE, "text-anchor": "middle"
      }));
    } else {
      svg.appendChild(T(gx, lane2Top + lane2H + 14, "↺ 超時 / 物件已變 → prepare 計劃失效，重做", 9.4, { fill: BLUE }));
    }

    /* ---------------------------------------------------------- 撤銷 */
    var uY = mob ? 398 : 330;
    var uH = mob ? 38 : 48;
    svg.appendChild(k.S("rect", {
      x: gx, y: uY, width: X1 - gx, height: uH,
      fill: BRWN, "fill-opacity": 0.05, stroke: BRWN, "stroke-width": 1, "stroke-dasharray": "4 3"
    }));
    svg.appendChild(T(gx + 10, uY + (mob ? 14 : 20), "撤銷：本例 " + c.undo, mob ? 9.4 : 10, {
      fill: BRWN, "font-weight": 700
    }));
    svg.appendChild(T(gx + 10, uY + (mob ? 29 : 38),
      mob ? "機制 = 補償 / 軟刪寬限 / 回滾；失敗 → 狀態懸空 → 人工兜底"
        : "機制 = 補償事務 / 軟刪寬限期 / 版本回滾；補償失敗 → 狀態懸空 → 人工兜底",
      mob ? 9.2 : 9.4, { fill: BRWN }));

    svg.appendChild(k.S("line", { x1: kCx, y1: lane2Top + lane2H, x2: kCx, y2: uY - 5, stroke: BRWN, "stroke-width": 1.2 }));
    svg.appendChild(k.S("polygon", {
      points: (kCx - 3.4) + "," + (uY - 5) + " " + (kCx + 3.4) + "," + (uY - 5) + " " + kCx + "," + uY,
      fill: BRWN, stroke: "none"
    }));

    /* ---------------------------------------------------------- 審計欄位 */
    svg.appendChild(T(MX, mob ? 452 : 398,
      "審計欄位（至少 9 項）· 直行記 " + NFD + " / 兩段記 " + NFH, mob ? 9.3 : 9.8, { fill: SOFT }));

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
    k.addStat("路線", held ? "prepare → 批准 → commit" : "直行，1 跳");
    k.addStat("批准", held ? c.appr : "不需要");
    k.addStat("審計欄位", (held ? NFH : NFD) + "/9" + (held ? "" : "（無 diff、批准人）"));
    k.addStat("撤銷", c.undo);
    k.addStat("本組 " + CALLS.length + " 個呼叫", "直行 " + NDIR + " · 停留 " + NHELD);
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點下方任一呼叫，看它被放行還是被攔下；棕色標出閘門判斷所依據的那一項。";

  k.note.textContent = "8 個呼叫、引數值與批准方式均為示意。閘門按這次呼叫的引數判，不按工具名：update_order 改備註與改金額都是寫入，本例讓改金額走人工批准；按工具名整體放行就會漏掉後者。prepare 要真調預演介面或影子環境，產出計劃、影響面、diff 與依據（意圖記錄），而不是讓模型口述；prepare 與 commit 之間超時或物件變化，計劃就失效、要重做。撤銷靠補償事務、軟刪寬限期和版本回滾，補償本身也會失敗，要有狀態機與人工兜底，並事先寫明哪些動作補償不了——對外傳送就在其中；刪除留寬限期，寬限期內還要有人確認狀態。審計至少記 9 項：trace、發起人、模型與提示版本、工具、引數、影響物件、diff、批准人、結果；直行路線不經過 prepare，沒有 diff 與批准人，所以按 7/9 計。日誌還要防篡改、可按時間檢索，並與業務系統對賬；不能只看模型自述的“已批准”，要以業務系統的實際狀態為準。";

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
