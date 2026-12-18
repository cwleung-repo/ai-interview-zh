/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multi-provider LLM Gateway control plane (4-tier failover chain + pre-hold/reconcile
 *   hard token budget bar + 4-part versioned cache key), grounded strictly in knowledge/full/t8.json["t8q8"].
 * - Disclosed schematic tenant token budget (10,000 tok) shows exact pre-hold by max_tokens vs actual usage
 *   refund, and immediate rejection when a long request exceeds remaining hard budget.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var CAP = 10000;      // schematic tenant window token budget
  var SPENT_BEFORE = 6200;
  var REM_BEFORE = CAP - SPENT_BEFORE; // 3800 tok left

  var SCENARIOS = [
    {
      id: "ok", name: "1. 正常路由（預扣 + 回填）", mobName: "預扣回填",
      maxTok: 2000, actualTok: 750, allowed: true, failoverIdx: 0,
      chainState: ["命中執行", "熱備待命", "兜底待命", "空閒"],
      descD: "請求前按 max_tokens=2000 預扣防超支，結束後按實耗 750 回填退還 1250 額度；快取鍵必含租戶+模型版+模板版+權限域。",
      descM: ["請求前按 max_tokens=2000 預扣，", "完成後按實耗 750 回填退還 1250。"]
    },
    {
      id: "failover", name: "2. 主商超時（熔斷切備援）", mobName: "熔斷備援",
      maxTok: 2000, actualTok: 900, allowed: true, failoverIdx: 1,
      chainState: ["熔斷(半開探測)", "接管成功", "兜底待命", "空閒"],
      descD: "統一適配層遮蔽各家流式/工具協議差異：主供應商超時即熔斷並按預演降級鏈切同檔備援（半開探測恢復防打滿）。",
      descM: ["主商超時熔斷並半開探測，", "經統一適配層切同檔備援，不拋 500。"]
    },
    {
      id: "over", name: "3. 長上下文超預算（硬拒）", mobName: "超預算拒",
      maxTok: 4500, actualTok: 0, allowed: false, failoverIdx: -1,
      chainState: ["未放行", "未放行", "未放行", "預算硬拒(429)"],
      descD: "剩餘額度 3800 < 預扣 4500 → 請求前直接拒絕！僅按 QPS 限流會漏過單個超長上下文請求把全天預算一擊打穿。",
      descM: ["餘量 3800 < 預扣 4500 直接硬拒：", "只按 QPS 限流會被單條長請求打穿預算。"]
    }
  ];

  var CHAIN = ["① 主供應商", "② 同檔備援", "③ 小模型降級", "④ 排隊 / 限流"];
  var MOB_CHAIN = ["① 主商", "② 備援", "③ 小模", "④ 排隊"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // default: pre-hold & reconcile
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種閘道器場景（或 Tab 後按方向鍵）：閘道器同時管統一適配、降級鏈、版本化快取與“預扣+回填”硬預算。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 446;

    svg = k.svgBox("LLM 閘道器：四級降級鏈 + 租戶預扣回填硬預算 + 隔離快取鍵");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "LLM 閘道器控制面圖：展示四級故障轉移降級鏈與 10,000 token 示意租戶預算池的預扣、回填與超限硬拒。");

    if (mob) {
      T(12, 24, "LLM 閘道器：降級鏈 + 硬預算預扣", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "不只限 QPS，必按 Token 預扣回填", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "租戶示意預算 10K（已用 6.2K）；點場景重算", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "LLM 閘道器：統一適配層 + 四級降級鏈 + 按 Token 預扣回填硬預算", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "以 10,000 token 示意租戶預算池（已耗 6,200、餘 3,800）演示併發與預算硬上限及熔斷切換", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < SCENARIOS.length; i++) {
      var sc = SCENARIOS[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? sc.mobName : sc.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, sc.allowed ? ("實耗 " + sc.actualTok) : "硬拒 429", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-sc", sc.id);
      hit.setAttribute("aria-label", sc.name + "：預扣 " + sc.maxTok + "，實際消耗 " + sc.actualTok);

      (function (idx, rEl) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          rEl.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { rEl.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault(); select(Math.min(2, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(2, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "獨立告警三大故障：重試風暴、配額算錯、語義快取串資料。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "三類必配獨立告警與開關：重試風暴、配額算錯擠爆租戶、語義快取未隔離串資料（快取鍵須含租戶+模型版+模板版+權限）。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(SCENARIOS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var sc = SCENARIOS[sel];
    var colMain = !sc.allowed ? RED : (sel === 1 ? BROWN : BP);
    var refund = sc.allowed ? (sc.maxTok - sc.actualTok) : 0;
    var remAfter = REM_BEFORE - sc.actualTok;

    for (var i = 0; i < SCENARIOS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? RED : (i === 1 ? BROWN : BP)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(176,52,77,.08)" : (i === 1 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)")) : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;

    /* Top: 4-tier failover chain */
    var chY = mob ? 148 : 138;
    var chGap = mob ? 5 : 14;
    var chW = (wTot - chGap * 3) / 4;
    var chH = 52;
    dt(x0, chY - 10, "預演降級鏈（統一內部 Schema 適配層）", 12, { fill: INK, "font-weight": 700 });

    for (var ci = 0; ci < 4; ci++) {
      var cx = x0 + ci * (chW + chGap);
      var isHit = ci === sc.failoverIdx;
      var isTrip = (sel === 1 && ci === 0) || (!sc.allowed && ci === 3);
      var cCol = isTrip ? RED : (isHit ? colMain : RULE);
      var cFill = isTrip ? "rgba(176,52,77,.09)" : (isHit ? (sel === 1 ? "rgba(138,90,43,.11)" : "rgba(53,83,255,.10)") : "var(--bg-surface)");

      dg.appendChild(k.S("rect", {
        x: cx, y: chY, width: chW, height: chH, rx: 4,
        fill: cFill, stroke: cCol, "stroke-width": isHit || isTrip ? 1.6 : 1
      }));
      dt(cx + chW / 2, chY + 21, mob ? MOB_CHAIN[ci] : CHAIN[ci], mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: isTrip ? RED : (isHit ? colMain : INK), "font-weight": 700
      });
      dt(cx + chW / 2, chY + 40, sc.chainState[ci], 11.5, {
        "text-anchor": "middle", fill: isTrip ? RED : (isHit ? colMain : MUTE), "font-weight": isHit || isTrip ? 700 : 400
      });
      if (ci < 3) {
        dg.appendChild(k.S("line", {
          x1: cx + chW, y1: chY + chH / 2, x2: cx + chW + chGap, y2: chY + chH / 2,
          stroke: MUTE, "stroke-width": 1.1
        }));
      }
    }

    /* Bottom quantitative budget bar (0 .. 10,000 tok) */
    var bX0 = mob ? 10 : 16;
    var bX1 = mob ? 350 : 704;
    var bY = mob ? 248 : 232;
    var bH = 26;
    function BX(tok) { return bX0 + Math.min(1.06, tok / CAP) * (bX1 - bX0); }

    dt(bX0, bY - 12, "租戶硬預算池（0–10K tok）：已耗 6.2K + 預扣 " + sc.maxTok + (sc.allowed ? (" → 實耗 " + sc.actualTok) : " > 10K 拒絕"), 11.5, {
      fill: INK, "font-weight": 700
    });
    dg.appendChild(k.S("rect", {
      x: bX0, y: bY, width: bX1 - bX0, height: bH, rx: 3,
      fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1.1
    }));
    /* Already spent 6200 */
    var wSpent = (SPENT_BEFORE / CAP) * (bX1 - bX0);
    dg.appendChild(k.S("rect", { x: bX0, y: bY, width: wSpent, height: bH, rx: 3, fill: MUTE, opacity: 0.48 }));
    dt(bX0 + wSpent / 2, bY + 17, "已用 6,200", 11.5, { "text-anchor": "middle", fill: "#fff", "font-weight": 700 });

    if (sc.allowed) {
      var wAct = (sc.actualTok / CAP) * (bX1 - bX0);
      var wRef = (refund / CAP) * (bX1 - bX0);
      dg.appendChild(k.S("rect", { x: bX0 + wSpent, y: bY, width: wAct, height: bH, fill: colMain, opacity: 0.9 }));
      dg.appendChild(k.S("rect", {
        x: bX0 + wSpent + wAct, y: bY, width: wRef, height: bH,
        fill: "none", stroke: colMain, "stroke-width": 1.4, "stroke-dasharray": "3 2"
      }));
      dt(bX0 + wSpent + wAct + wRef / 2, bY + 17, "退 " + refund, 11.5, {
        "text-anchor": "middle", fill: colMain, "font-weight": 700
      });
    } else {
      var wOver = (bX1 - bX0) - wSpent;
      dg.appendChild(k.S("rect", {
        x: bX0 + wSpent, y: bY, width: wOver, height: bH,
        fill: "rgba(176,52,77,.18)", stroke: RED, "stroke-width": 1.6, "stroke-dasharray": "4 2"
      }));
      dt(bX0 + wSpent + wOver / 2, bY + 17, "需 4,500 > 餘 3,800!", 11.5, {
        "text-anchor": "middle", fill: RED, "font-weight": 700
      });
    }

    /* Axis ticks under budget bar */
    var tks = [0, 2500, 5000, 7500, 10000];
    for (var ti = 0; ti < tks.length; ti++) {
      var tx = bX0 + (tks[ti] / CAP) * (bX1 - bX0);
      dg.appendChild(k.S("line", { x1: tx, y1: bY + bH, x2: tx, y2: bY + bH + 4, stroke: INK, "stroke-width": 1 }));
      dt(tx, bY + bH + 17, (tks[ti] / 1000) + "K", 11.5, {
        "text-anchor": ti === tks.length - 1 ? "end" : (ti === 0 ? "start" : "middle"),
        fill: ti === tks.length - 1 ? RED : MUTE, "font-weight": ti === tks.length - 1 ? 700 : 400
      });
    }

    /* Cache-key isolation pill strip */
    var cY = bY + bH + (mob ? 34 : 30);
    dg.appendChild(k.S("rect", {
      x: x0, y: cY, width: wTot, height: mob ? 50 : 32, rx: 4,
      fill: "rgba(138,90,43,.07)", stroke: BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      dt(x0 + 8, cY + 19, "快取鍵隔離（4/4 必填防串資料）：", 11.5, { fill: BROWN, "font-weight": 700 });
      dt(x0 + 8, cY + 39, "租戶 + 模型版本 + 模板版本 + 權限域", 11.5, { fill: INK, "font-weight": 600 });
    } else {
      dt(x0 + 12, cY + 21, "安全快取鍵（4/4 必填，缺一項即串資料或返過期政策）：租戶 ID + 模型版本 + 模板版本 + 權限域", 12, {
        fill: BROWN, "font-weight": 700
      });
    }

    if (mob) {
      els.read[0].textContent = sc.mobName + "：預扣 " + sc.maxTok + " · 餘 " + remAfter;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = sc.descM[0];
      els.read[2].textContent = sc.descM[1];
    } else {
      els.read[0].textContent =
        sc.name + "：預扣 " + sc.maxTok + " → 實耗 " + sc.actualTok +
        (sc.allowed ? ("（回填退還 " + refund + "，餘 " + remAfter + " tok）") : "（直接 429 硬拒，餘 3,800 tok）");
      els.read[0].style.fill = colMain;
      els.read[1].textContent = sc.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("預扣 / 實耗", sc.maxTok + " / " + sc.actualTok + " tok");
    k.addStat("回填退還 / 剩餘額度", refund + " / " + remAfter + " tok");
    k.addStat("放行與降級結果", sc.allowed ? CHAIN[sc.failoverIdx] : "預算超限直接拒絕");
    k.addStat("限流架構", "三層令牌桶 + 並發訊號量");
  }

  k.note.textContent = "以 10,000 token 示意租戶額度演示閘道器“預扣+回填”硬預算機制；批任務應與線上流量隔離預算池，防止擠爆線上額度。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var now = window.innerWidth <= 640;
      if (now !== mob) draw();
    }, 120);
  });
};
