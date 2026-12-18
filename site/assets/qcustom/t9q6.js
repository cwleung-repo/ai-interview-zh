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
      shortM: "允许短时突发",
      shortD: "单机令牌桶：按时间差补桶，允许突发",
      prev: 4, dt: 3, cost: 8, // refilled = min(10, 4+6) = 10 -> deduct 8 -> left 2 (PASS)
      exec: "单调时钟算差值（无需起定时器）",
      verdict: "放行（余 2 令牌）· 容量与速率解耦",
      warn: false,
      descD: "按 now − last_ts 惰性补桶并截断至容量 C=10，无需后台定时器；容量与速率分离，既控长期均速又容许短时突发。",
      descM1: "按单调时钟时间差惰性补桶，无需起定时器；",
      descM2: "容量与速率分离，允许短时突发而不超长期均速。"
    },
    {
      id: "lua",
      shortM: "Redis Lua原子",
      shortD: "分布式 Redis Lua：用服务端 TIME 一次原子扣减",
      prev: 2, dt: 2, cost: 7, // refilled = min(10, 2+4) = 6 < 7 -> REJECT + Retry-After
      exec: "单个 Lua 脚本内用 redis.call('TIME') 补扣写回",
      verdict: "拒绝并返回 Retry-After（缺 1 令牌）",
      warn: false,
      descD: "Redis 单线程执行 Lua 脚本，天然原子消除读-改-写竞态且省去加锁往返；时间必须取 redis.call('TIME') 避客户端时钟漂移。",
      descM1: "tokens 与 last_ts 同存 Hash，Lua 单脚本原子补扣；",
      descM2: "必须取 redis.call('TIME') 防客户端时钟漂移。"
    },
    {
      id: "windowbug",
      shortM: "固定窗口双倍坑",
      shortD: "误区：固定窗口边界放过 2× 突发 / 客户端时间",
      prev: 10, dt: 0, cost: 10,
      exec: "0.99s 打满 C + 1.01s 再打满 C = 20 突发!",
      verdict: "边界瞬间放过 2×C 流量（保护失效!）",
      warn: true,
      descD: "固定窗口计数在跨窗边界会瞬间放过 2 倍容量流量；若分布式再用客户端时钟算补桶，跨地域漂移会让限流整体偏松。",
      descM1: "固定窗口在跨窗瞬间会放过 2× 容量突发；",
      descM2: "用客户端时间算补桶还会因时钟漂移导致偏松。"
    },
    {
      id: "llm",
      shortM: "LLM按Token扣",
      shortD: "LLM 生产：全局/租户/用户三层桶按 Token 计 cost",
      prev: 8, dt: 1, cost: 9, // refilled = min(10, 8+2) = 10 -> deduct 9 (long ctx) -> left 1
      exec: "三层桶任一超限即拒 + 热点本地预取设上限",
      verdict: "按真实 Token 扣费（长请求不挤死短问答）",
      warn: false,
      descD: "LLM 单请求成本差几个量级，cost 须按 token 扣；全局/租户/用户三层桶独立，Redis 故障须明确降级策略。",
      descM1: "LLM 限流须按 token 扣 cost 而非按请求计数，",
      descM2: "配全局/租户/用户三层桶，明确 fail-open/closed。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Redis Lua atomic
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个场景（或 Tab + 方向键）：观察令牌桶 min(C, prev+Δt·r) 水位计算、Redis Lua 原子脚本与 LLM 按 Token 计费。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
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

    svg = k.svgBox("分布式令牌桶限流：惰性补桶、Redis Lua 原子脚本与 LLM Token 计费");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "分布式令牌桶水位公式与 Redis Lua 原子扣减交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var refilled = Math.min(CAP, cur.prev + cur.dt * RATE);
    var allow = (cur.id !== "windowbug") && (refilled >= cur.cost);
    var after = allow ? (refilled - cur.cost) : refilled;
    btnEls = [];

    T(16, 24, mob ? "分布式令牌桶：Lua 原子 + 按 Token 扣" : "分布式令牌桶限流：惰性时间差补桶 × Redis Lua 原子性 × LLM 按 Token 计费", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "常量示意：桶容 C=10，速率 r=2/s，点切换场景" : "公开常量示意：桶容量 C = 10，补给速率 r = 2/s；点下方 4 场景看水位演化与分布式防坑", 11.5, {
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
      T(bx + bw / 2, by + 22, "补后：" + refilled + "/10", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
      T(bx + bw / 2, by + bh - 10, "扣后：" + after, 11.5, { "text-anchor": "middle", fill: aftH > 24 ? "#fff" : INK, "font-weight": "700" });
      T(28, pY + 198, "漏桶匀速无突发 · 令牌桶容突发", 11.5, { fill: MUTE });

      // Right: Step-by-step formula & execution contract
      var rx = 200, rw = W - 28 - rx;
      T(rx, pY + 24, "原子计算与分布式约束", 12, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "① 惰性补桶", v: "min(10, " + cur.prev + " + " + cur.dt + "s × 2/s) = " + refilled + " 令牌" },
        { k: "② 请求扣减", v: "需 cost = " + cur.cost + " → " + (cur.id === "windowbug" ? "跨窗双倍突发失守!" : (allow ? "放行（余 " + after + "）" : "拒绝 429 + Retry-After")) },
        { k: "③ 工程机制", v: cur.exec }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 42 + ri * 52;
        S("rect", { x: rx, y: ry, width: rw, height: 42, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 1 ? mainCol : RULE });
        T(rx + 10, ry + 17, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, ry + 35, r.v, 11.5, { fill: ri === 1 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "桶水位（C=10, r=2/s）：补后 " + refilled + " → 扣后 " + after, 11.5, { fill: INK, "font-weight": "700" });
      var mbw = W - 52;
      S("rect", { x: 26, y: pY + 34, width: mbw, height: 22, rx: 4, fill: "rgba(100,116,139,0.10)", stroke: RULE });
      S("rect", { x: 26, y: pY + 34, width: mbw * (refilled / CAP), height: 22, rx: 4, fill: "rgba(29,78,216,0.18)" });
      if (after > 0) S("rect", { x: 26, y: pY + 34, width: mbw * (after / CAP), height: 22, rx: 4, fill: mainCol, opacity: "0.85" });

      var mRows = [
        { k: "补桶", v: "min(10, " + cur.prev + "+" + cur.dt + "×2) = " + refilled },
        { k: "扣减", v: "cost=" + cur.cost + " → " + (cur.id === "windowbug" ? "跨窗2×失守!" : (allow ? "放行(余" + after + ")" : "拒429+Retry")) },
        { k: "机制", v: cur.exec }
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
      T(28, rY + 70, "热点优化：单 key 成 Redis 热点可本地预取小批令牌（须设上限），防 Redis 故障时成倍放大突发流量。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "判定：" + cur.verdict.slice(0, 20), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "热点本地预取须设上限，Redis 须设 TTL 防漏。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("补桶公式（C=10, r=2/s）", "min(10, " + cur.prev + "+" + cur.dt + "×2) = " + refilled + " 令牌");
    k.addStat("请求判定（cost=" + cur.cost + "）", cur.verdict);
    k.addStat("分布式核心保障", cur.exec);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "分布式令牌桶将 tokens 与 last_ts 存入同 Hash，由 Redis Lua 脚本取服务端 TIME 一次原子补扣；LLM 场景须按 token 数扣 cost 并分全局/租户/用户三层桶。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
