/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Async Batch LLM Client Pipeline (Bounded Queue backpressure -> asyncio.Semaphore(N) ->
 *   Retry classification & exponential backoff with jitter min(cap, base*2^n)*U(0.5,1.5) -> Error isolation
 *   & TaskGroup cancellation), grounded in knowledge/full/t9.json["t9q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Disclosed backoff constants: base = 1s, cap = 16s, jitter = random(0.5, 1.5)
  var BASE = 1, CAP = 16;
  function backoffRange(n) {
    var raw = Math.min(CAP, BASE * Math.pow(2, n));
    return (raw * 0.5).toFixed(1) + "–" + (raw * 1.5).toFixed(1) + "s";
  }

  var MODES = [
    {
      id: "backpressure",
      shortM: "併發與背壓",
      shortD: "Semaphore(N) 控在途 + 有界佇列防 OOM",
      qUsed: "滿（put 阻塞背壓）",
      semUsed: "4 / 4 滿載",
      retryRule: "單任務 asyncio.timeout 限時",
      outcome: "記憶體恆定·穩態吞吐",
      warn: false,
      descD: "Semaphore 控同時在途請求數，有界佇列控待處理積壓；生產快於消費時 await queue.put() 阻塞背壓，防止 OOM。",
      descM1: "Semaphore 限在途併發，有界佇列限待處理積壓；",
      descM2: "佇列滿時 await put() 阻塞形成背壓，杜絕 OOM。"
    },
    {
      id: "retry",
      shortM: "429/5xx抖動退避",
      shortD: "可重試錯誤：429/5xx/超時 → 指數退避+抖動",
      qUsed: "2 / 8 排隊",
      semUsed: "3 / 4 在途",
      retryRule: "n=1:" + backoffRange(1) + "  n=2:" + backoffRange(2) + "  n=3:" + backoffRange(3),
      outcome: "削平同步重試風暴 + 尊重 Retry-After",
      warn: false,
      descD: "僅對 429/5xx/超時/斷連重試：按 min(cap, base·2^n)×random(0.5,1.5) 打散尖峰，遇 429 須尊重 Retry-After 不擅自縮短。",
      descM1: "僅 429/5xx/超時可重試，加 0.5–1.5× 抖動打散尖峰；",
      descM2: "429 須嚴格尊重 Retry-After，切勿擅自縮短。"
    },
    {
      id: "fatal",
      shortM: "4xx與致命取消",
      shortD: "4xx 禁重試 / 鑑權耗盡 → TaskGroup 取消兄弟",
      qUsed: "清空停止入隊",
      semUsed: "取消向下傳至 HTTP",
      retryRule: "4xx 直接隔離失敗；配額耗盡立即取消整組",
      outcome: "不放大風控封禁·不繼續燒錢",
      warn: true,
      descD: "4xx 引數錯絕不能重試（易觸發風控封禁）；鑑權/配額致命錯用 TaskGroup 取消兄弟任務，並向下傳取消釋放掛起 HTTP 連線。",
      descM1: "4xx 引數錯重試只會放大問題甚至招致封禁；",
      descM2: "配額耗盡須用 TaskGroup 取消兄弟並關閉 HTTP 連線。"
    },
    {
      id: "syncbug",
      shortM: "同步SDK與斷點",
      shortD: "避坑：同步 SDK 放 to_thread + 冪等檢查點",
      qUsed: "失敗落持久佇列",
      semUsed: "gather(return_exceptions=True)",
      retryRule: "冪等鍵記已完成項，崩後從檢查點恢復",
      outcome: "不阻塞事件迴圈·不重複計費",
      warn: true,
      descD: "同步 SDK 必須放進 asyncio.to_thread，否則堵死事件迴圈令併發限失效；用冪等鍵落檢查點，崩後重跑不丟單也不雙計費。",
      descM1: "同步 SDK 不放 to_thread 會堵死事件迴圈致全線超時；",
      descM2: "配 return_exceptions=True 與冪等檢查點防丟單雙計。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on jittered exponential backoff
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種執行態（或 Tab + 方向鍵）：聯動有界佇列背壓、Semaphore(N)、指數退避抖動公式與錯誤隔離取消。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function S(tag, attrs) {
    var el = k.S(tag, attrs || {});
    svg.appendChild(el);
    return el;
  }

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;

    svg = k.svgBox("非同步併發 LLM 批處理：背壓、Semaphore、抖動退避與錯誤隔離");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "非同步併發批處理管線與指數退避抖動互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "非同步批處理：背壓 + 退避 + 隔離" : "非同步併發批處理客戶端：有界佇列背壓 × Semaphore × 分類退避與取消", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種狀態（退避常量 base=1s, cap=16s）" : "點下方 4 種執行態（退避公式 min(16, 1·2^n)×U(0.5,1.5)），看併發控制與故障隔離", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var stages = [
      { t: "① 有界佇列", v: cur.qUsed, hi: cur.id === "backpressure" },
      { t: "② Semaphore(4)", v: cur.semUsed, hi: cur.id === "backpressure" || cur.id === "syncbug" },
      { t: "③ 分類退避/取消", v: cur.id === "retry" ? "抖動退避+Retry-After" : (cur.id === "fatal" ? "4xx禁試 / 取消兄弟" : "單任務 timeout"), hi: cur.id === "retry" || cur.id === "fatal" },
      { t: "④ 隔離與檢查點", v: cur.outcome.split("·")[0], hi: cur.id === "syncbug" }
    ];

    if (!mob) {
      var sw = 152, sg = 18;
      stages.forEach(function (st, si) {
        var sx = 28 + si * (sw + sg), sy = pY + 22;
        var stCol = st.hi ? mainCol : RULE;
        S("rect", {
          x: sx, y: sy, width: sw, height: 68, rx: 5,
          fill: st.hi ? (cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.10)") : "rgba(100,116,139,0.06)",
          stroke: stCol, "stroke-width": st.hi ? 1.6 : 1
        });
        T(sx + sw / 2, sy + 24, st.t, 12, { "text-anchor": "middle", fill: st.hi ? mainCol : INK, "font-weight": "700" });
        T(sx + sw / 2, sy + 50, st.v.length > 13 ? st.v.slice(0, 13) : st.v, 11.5, { "text-anchor": "middle", fill: INK });
        if (si < 3) {
          S("line", { x1: sx + sw + 2, y1: sy + 34, x2: sx + sw + sg - 4, y2: sy + 34, stroke: mainCol, "stroke-width": 1.4 });
          S("polygon", { points: (sx + sw + sg - 2) + "," + (sy + 34) + " " + (sx + sw + sg - 8) + "," + (sy + 30) + " " + (sx + sw + sg - 8) + "," + (sy + 38), fill: mainCol });
        }
      });

      // Lower panel: Exponential backoff + Error classification table
      S("rect", { x: 28, y: pY + 108, width: W - 56, height: 92, rx: 4, fill: "rgba(100,116,139,0.05)", stroke: mainCol, "stroke-width": 1.1 });
      T(38, pY + 130, "核心控制細則：" + cur.retryRule, 12, { fill: mainCol, "font-weight": "700" });
      T(38, pY + 156, "可重試：429（尊 Retry-After）、5xx、超時、斷連   ｜   不可重試：4xx 引數錯   ｜   致命立即取消：鑑權失敗/配額耗盡", 11.5, { fill: INK });
      T(38, pY + 182, "結果彙總：gather(..., return_exceptions=True) 隔離單條異常，失敗項落持久佇列配冪等鍵重跑。", 11.5, { fill: MUTE });
    } else {
      stages.forEach(function (st, si) {
        var sy = pY + 14 + si * 46;
        var stCol = st.hi ? mainCol : RULE;
        S("rect", {
          x: 26, y: sy, width: W - 52, height: 38, rx: 4,
          fill: st.hi ? (cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.10)") : "rgba(100,116,139,0.06)",
          stroke: stCol, "stroke-width": st.hi ? 1.5 : 1
        });
        T(34, sy + 23, st.t, 11.5, { fill: st.hi ? mainCol : INK, "font-weight": "700" });
        T(W - 34, sy + 23, st.v.slice(0, 14), 11.5, { "text-anchor": "end", fill: INK });
      });

      T(26, pY + 212, "退避區間(1s起)：" + backoffRange(1) + " → " + backoffRange(2) + " → " + backoffRange(3), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 238, "結果：" + cur.outcome, 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前焦點：" + cur.shortD + " → " + cur.outcome, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：切勿用固定 sleep 控速（慢請求拖垮整批且高峰仍超併發），也勿對所有錯誤一視同仁盲目重試三次。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "結果：" + cur.outcome.slice(0, 20), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "切勿用固定 sleep 替代 Semaphore 併發上限。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("佇列與併發狀態", cur.qUsed + " · " + cur.semUsed);
    k.addStat("退避/取消規則", cur.retryRule);
    k.addStat("系統可靠性收益", cur.outcome);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "生產非同步批處理由“有界佇列背壓 + Semaphore 在途限流 + 分類抖動退避 + TaskGroup/冪等檢查點”組成，同步 SDK 須放 to_thread 防止阻塞事件迴圈。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
