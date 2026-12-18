/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Distributed Token-Bucket Rate Limiter showing lazy time-delta refill min(C, prev+dt*r),
 *   atomic Redis Lua script using redis.call('TIME'), fixed-window boundary double-burst flaw, and
 *   LLM 3-tier token-cost accounting, grounded in knowledge/full/t9.json["t9q6"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Disclosed schematic constants: Capacity C = 10 tokens, Refill rate r = 2 tokens/s
  var CAP = 10, RATE = 2;

  var MODES = [
    {
      id: "burst",
      shortM: "允許短時突發",
      shortD: "單機令牌桶：按時間差補桶，允許突發",
      prev: 4, dt: 3, cost: 8, // refilled = min(10, 4+6) = 10 -> deduct 8 -> left 2 (PASS)
      exec: "單調時鐘算差值（無需起定時器）",
      verdict: "放行（餘 2 令牌）· 容量與速率解耦",
      warn: false,
      descD: "按 now − last_ts 惰性補桶並截斷至容量 C=10，無需後臺定時器；容量與速率分離，既控長期均速又容許短時突發。",
      descM1: "按單調時鐘時間差惰性補桶，無需起定時器；",
      descM2: "容量與速率分離，允許短時突發而不超長期均速。"
    },
    {
      id: "lua",
      shortM: "Redis Lua原子",
      shortD: "分散式 Redis Lua：用服務端 TIME 一次原子扣減",
      prev: 2, dt: 2, cost: 7, // refilled = min(10, 2+4) = 6 < 7 -> REJECT + Retry-After
      exec: "單個 Lua 指令碼內用 redis.call('TIME') 補釦寫回",
      verdict: "拒絕並返回 Retry-After（缺 1 令牌）",
      warn: false,
      descD: "Redis 單執行緒執行 Lua 指令碼，天然原子消除讀-改-寫競態且省去加鎖往返；時間必須取 redis.call('TIME') 避客戶端時鐘漂移。",
      descM1: "tokens 與 last_ts 同存 Hash，Lua 單指令碼原子補釦；",
      descM2: "必須取 redis.call('TIME') 防客戶端時鐘漂移。"
    },
    {
      id: "windowbug",
      shortM: "固定視窗雙倍坑",
      shortD: "誤區：固定視窗邊界放過 2× 突發 / 客戶端時間",
      prev: 10, dt: 0, cost: 10,
      exec: "0.99s 打滿 C + 1.01s 再打滿 C = 20 突發!",
      verdict: "邊界瞬間放過 2×C 流量（保護失效!）",
      warn: true,
      descD: "固定視窗計數在跨窗邊界會瞬間放過 2 倍容量流量；若分散式再用客戶端時鐘算補桶，跨地域漂移會讓限流整體偏松。",
      descM1: "固定視窗在跨窗瞬間會放過 2× 容量突發；",
      descM2: "用客戶端時間算補桶還會因時鐘漂移導致偏松。"
    },
    {
      id: "llm",
      shortM: "LLM按Token扣",
      shortD: "LLM 生產：全域性/租戶/使用者三層桶按 Token 計 cost",
      prev: 8, dt: 1, cost: 9, // refilled = min(10, 8+2) = 10 -> deduct 9 (long ctx) -> left 1
      exec: "三層桶任一超限即拒 + 熱點本地預取設上限",
      verdict: "按真實 Token 扣費（長請求不擠死短問答）",
      warn: false,
      descD: "LLM 單請求成本差幾個量級，cost 須按 token 扣；全域性/租戶/使用者三層桶獨立，Redis 故障須明確降級策略。",
      descM1: "LLM 限流須按 token 扣 cost 而非按請求計數，",
      descM2: "配全域性/租戶/使用者三層桶，明確 fail-open/closed。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Redis Lua atomic
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個場景（或 Tab + 方向鍵）：觀察令牌桶 min(C, prev+Δt·r) 水位計算、Redis Lua 原子指令碼與 LLM 按 Token 計費。";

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

    svg = k.svgBox("分散式令牌桶限流：惰性補桶、Redis Lua 原子指令碼與 LLM Token 計費");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "分散式令牌桶水位公式與 Redis Lua 原子扣減互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var refilled = Math.min(CAP, cur.prev + cur.dt * RATE);
    var allow = (cur.id !== "windowbug") && (refilled >= cur.cost);
    var after = allow ? (refilled - cur.cost) : refilled;
    btnEls = [];

    T(16, 24, mob ? "分散式令牌桶：Lua 原子 + 按 Token 扣" : "分散式令牌桶限流：惰性時間差補桶 × Redis Lua 原子性 × LLM 按 Token 計費", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "常量示意：桶容 C=10，速率 r=2/s，點切換場景" : "公開常量示意：桶容量 C = 10，補給速率 r = 2/s；點下方 4 場景看水位演化與分散式防坑", 11.5, {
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

    if (!mob) {
      // Left: Visual Token Bucket Gauge (0 to 10)
      var bx = 46, by = pY + 46, bw = 110, bh = 132;
      T(28, pY + 24, "令牌桶水位（C=10）", 12, { fill: INK, "font-weight": "700" });
      S("rect", { x: bx, y: by, width: bw, height: bh, rx: 6, fill: "rgba(100,116,139,0.08)", stroke: INK, "stroke-width": 1.5 });

      // Refilled level (dashed) & after-deduct level (filled)
      var refH = (refilled / CAP) * bh;
      var aftH = (after / CAP) * bh;
      S("rect", { x: bx + 4, y: by + bh - refH, width: bw - 8, height: Math.max(2, refH), rx: 3, fill: "rgba(29,78,216,0.14)", stroke: BP, "stroke-dasharray": "4 3" });
      if (aftH > 0) {
        S("rect", { x: bx + 4, y: by + bh - aftH, width: bw - 8, height: aftH, rx: 3, fill: cur.warn ? BROWN : BP, opacity: "0.78" });
      }
      T(bx + bw / 2, by + 22, "補後：" + refilled + "/10", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
      T(bx + bw / 2, by + bh - 10, "扣後：" + after, 11.5, { "text-anchor": "middle", fill: aftH > 24 ? "#fff" : INK, "font-weight": "700" });
      T(28, pY + 198, "漏桶勻速無突發 · 令牌桶容突發", 11.5, { fill: MUTE });

      // Right: Step-by-step formula & execution contract
      var rx = 200, rw = W - 28 - rx;
      T(rx, pY + 24, "原子計算與分散式約束", 12, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "① 惰性補桶", v: "min(10, " + cur.prev + " + " + cur.dt + "s × 2/s) = " + refilled + " 令牌" },
        { k: "② 請求扣減", v: "需 cost = " + cur.cost + " → " + (cur.id === "windowbug" ? "跨窗雙倍突發失守!" : (allow ? "放行（餘 " + after + "）" : "拒絕 429 + Retry-After")) },
        { k: "③ 工程機制", v: cur.exec }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 42 + ri * 52;
        S("rect", { x: rx, y: ry, width: rw, height: 42, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 1 ? mainCol : RULE });
        T(rx + 10, ry + 17, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, ry + 35, r.v, 11.5, { fill: ri === 1 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "桶水位（C=10, r=2/s）：補後 " + refilled + " → 扣後 " + after, 11.5, { fill: INK, "font-weight": "700" });
      var mbw = W - 52;
      S("rect", { x: 26, y: pY + 34, width: mbw, height: 22, rx: 4, fill: "rgba(100,116,139,0.10)", stroke: RULE });
      S("rect", { x: 26, y: pY + 34, width: mbw * (refilled / CAP), height: 22, rx: 4, fill: "rgba(29,78,216,0.18)" });
      if (after > 0) S("rect", { x: 26, y: pY + 34, width: mbw * (after / CAP), height: 22, rx: 4, fill: mainCol, opacity: "0.85" });

      var mRows = [
        { k: "補桶", v: "min(10, " + cur.prev + "+" + cur.dt + "×2) = " + refilled },
        { k: "扣減", v: "cost=" + cur.cost + " → " + (cur.id === "windowbug" ? "跨窗2×失守!" : (allow ? "放行(餘" + after + ")" : "拒429+Retry")) },
        { k: "機制", v: cur.exec }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 72 + ri * 58;
        S("rect", { x: 26, y: ry, width: W - 52, height: 48, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 1 ? mainCol : RULE });
        T(34, ry + 19, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, ry + 39, r.v.slice(0, 24), 11.5, { fill: ri === 1 ? mainCol : INK, "font-weight": "700" });
      });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "判定：" + cur.verdict, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "熱點最佳化：單 key 成 Redis 熱點可本地預取小批令牌（須設上限），防 Redis 故障時成倍放大突發流量。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "判定：" + cur.verdict.slice(0, 20), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "熱點本地預取須設上限，Redis 須設 TTL 防漏。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("補桶公式（C=10, r=2/s）", "min(10, " + cur.prev + "+" + cur.dt + "×2) = " + refilled + " 令牌");
    k.addStat("請求判定（cost=" + cur.cost + "）", cur.verdict);
    k.addStat("分散式核心保障", cur.exec);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "分散式令牌桶將 tokens 與 last_ts 存入同 Hash，由 Redis Lua 指令碼取服務端 TIME 一次原子補釦；LLM 場景須按 token 數扣 cost 並分全域性/租戶/使用者三層桶。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
