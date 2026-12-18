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
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var CLASSES = [
    {
      name: "瞬時故障（429 / 5xx）", mobName: "429 / 5xx",
      retries: 3, waitS: 7, cb: "CLOSED（計入故障視窗）", idemp: "寫操作必帶 Idempotency-Key",
      route: "指數退避 + 隨機抖動（1s→2s→4s）",
      feedback: "重試耗盡後回報「下游暫不可用，請換備用工具」",
      good: true,
      descD: "只有超時、限流、5xx 允許自動重試；退避必須帶抖動防驚群，寫介面必帶冪等鍵防重複下單。",
      descM: ["超時/限流/5xx 才可重試：", "指數退避加抖動 + 寫介面必帶冪等鍵。"]
    },
    {
      name: "引數格式錯（400）", mobName: "400 引數錯",
      retries: 0, waitS: 0, cb: "CLOSED（模型側錯誤）", idemp: "不重試，交回模型修正引數",
      route: "立刻短路，零自動重試",
      feedback: "「start_date 須為 ISO 日期且 ≤ end_date」（禁露堆疊）",
      good: true,
      descD: "同一錯引數重試 100 次還是 400！必須返回欄位名、合法型別與建議值，讓模型一次改對。",
      descM: ["原樣重試毫無意義！返回欄位名、", "型別與合法約束，讓模型立刻自修。"]
    },
    {
      name: "權限 / 規則拒絕（403）", mobName: "403 越權",
      retries: 0, waitS: 0, cb: "CLOSED（策略攔截）", idemp: "停止執行，轉人工授權",
      route: "立即終止該呼叫分支",
      feedback: "「缺少退款審批權限，需發起人工確認單」",
      good: false,
      descD: "權限不足或業務規則拒絕屬於不可重試錯誤：單獨歸類並升級人工授權，絕不能靜默迴圈重試。",
      descM: ["權限/業務規則拒絕不可重試，", "立刻停止並按需觸發人工授權審批。"]
    },
    {
      name: "連續失敗（觸發熔斷）", mobName: "連續失敗熔斷",
      retries: 0, waitS: 0, cb: "OPEN → HALF-OPEN 探測", idemp: "切換同結構降級實現",
      route: "熔斷器短路，不再打向下游",
      feedback: "「工具已熔斷，切備用源（保持返回 Schema 一致）」",
      good: false,
      descD: "連續失敗立刻短路保護整輪預算；降級備用實現必須保持同返回結構，並定期半開探測自動恢復。",
      descM: ["短路該工具防拖垮整輪會話；", "降級保 Schema 一致，定期半開探測恢復。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 類工具呼叫故障，看錯誤分類如何決定重試預算、冪等要求、熔斷狀態與回傳模型的話術。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CLASSES[cur];

    var svg = k.svgBox("Agent 工具容錯路由器：分類、冪等重試與熔斷降級");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 工具呼叫四類故障的路由決策、冪等與熔斷機制互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "工具容錯：先分類，再定重試/熔斷" : "工具呼叫容錯機制：先對錯誤分類，再決定退避重試、可操作提示或熔斷", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "點選 4 類錯誤看路由動作與回傳資訊" : "分類錯了會把 400 重試到超時，或把瞬時抖動直接判死；每次呼叫須串在同一 Trace 覆盤", 11.5, { fill: MUTE }));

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
        { y: pY + 14, h: 66, t: "① 分類與執行路由", l1: c.route, l2: "允許重試：" + c.retries + " 次（預算上限）" },
        { y: pY + 98, h: 66, t: "② 冪等與熔斷狀態", l1: c.idemp, l2: "熔斷器：" + c.cb },
        { y: pY + 182, h: 80, t: "③ 回傳給模型的可操作提示", l1: c.feedback.slice(0, 22), l2: c.feedback.slice(22) || "（嚴禁外洩內部堆疊與路徑）" }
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
        { t: "① 故障分類與路由", a: c.route, b: "自動重試：" + c.retries + " 次", c: "退避上限：" + c.waitS + "s（示意）" },
        { t: "② 冪等與熔斷護欄", a: c.idemp, b: "狀態：" + c.cb, c: "按工具與會話雙設預算" },
        { t: "③ 回傳模型（去堆疊）", a: c.feedback.slice(0, 15), b: c.feedback.slice(15), c: "結構化欄位便於模型自修" }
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
      svg.appendChild(T(padX + 26, bY + 22, c.retries > 0 ? "指數退避 + 隨機抖動時間軸（示意：1s → 2s → 4s，總預算 7s）" : "零盲目重試：立即短路，節省等待延遲並防止打爆下游", 11.5, { "font-weight": 700, fill: colAccent }));

      if (c.retries > 0) {
        var steps = [{ lab: "嘗試 #1（失敗）", x: padX + 26, w: 120 }, { lab: "退避 1s±抖動 → #2", x: padX + 162, w: 148 }, { lab: "退避 2s±抖動 → #3", x: padX + 326, w: 148 }, { lab: "退避 4s → 降級/熔斷", x: padX + 490, w: 158 }];
        steps.forEach(function (st, si) {
          svg.appendChild(k.S("rect", { x: st.x, y: bY + 32, width: st.w, height: 24, rx: 4, fill: si === 3 ? BROWN : BP, "fill-opacity": si === 3 ? 0.85 : (0.45 + si * 0.22) }));
          svg.appendChild(T(st.x + st.w / 2, bY + 48, st.lab, 11.5, { "text-anchor": "middle", "font-weight": 600, fill: "var(--on-accent)" }));
        });
      } else {
        svg.appendChild(T(padX + 26, bY + 48, "Trace 記錄必含：工具名、引數摘要、耗時、狀態碼、重試次數與最終結果（用於區分模型選錯 vs 下游故障）。", 11.5, { fill: MUTE }));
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
      svg.appendChild(T(padX + 12, botY + 71, "覆盤：同 Trace 記工具名/引數/狀態碼/重試數。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "架構兜底：重試預算按工具與會話雙設；熔斷器必須能半開自動探測恢復，絕不能永久關死。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("允許自動重試次數", c.retries + " 次（累計退避上限 " + c.waitS + "s 示意）");
    k.addStat("冪等與熔斷狀態", c.cb);
    k.addStat("寫操作防護動作", c.idemp);
    k.note.textContent = "點選 4 類工具故障：對比可重試瞬時錯、可自修 400、不可重試 403 與連續失敗熔斷的不同路由與回傳策略。";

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
