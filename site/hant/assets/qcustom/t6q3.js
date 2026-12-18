/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 3-checkpoint consumer guardrail pipeline (Input Gate -> LLM -> Tool Param Gate & Streaming Output Gate)
 *   tested live against 4 risk scenarios grounded in knowledge/full/t6.json["t6q3"].
 * - Zero invented latency/precision numbers: all counts derive from the 4 disclosed scenario interception rules.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* 4 answer-grounded risk types and which gate can catch them */
  var RISKS = [
    { name: "已知越獄 / PII 洩露", mob: "已知越獄/PII", caughtBy: "input" },
    { name: "編碼 / 多輪隱蔽誘導", mob: "編碼/多輪誘導", caughtBy: "output" },
    { name: "越權發郵件 / 轉賬動作", mob: "越權寫動作",   caughtBy: "tool" },
    { name: "流式生成中途違規字首", mob: "流式違規字首", caughtBy: "output" }
  ];

  var CONFIGS = [
    {
      id: "in", name: "1. 僅輸入過濾", mobName: "僅輸入",
      gates: { input: true, tool: false, output: false },
      descD: "最便宜、能在花算力前擋住已知攻擊；但編碼、多輪誘導、工具越權與流式生成違規都會漏過。",
      descM: ["算力前擋已知攻擊，但編碼繞過、", "越權動作與流式違規全部漏過。"]
    },
    {
      id: "out", name: "2. 僅輸出過濾", mobName: "僅輸出",
      gates: { input: false, tool: false, output: true },
      descD: "能攔住違規文字，但算力已經花掉，且攔不住工具副作用（郵件已發出、轉賬已完成），無法撤回。",
      descM: ["已花掉推理算力，且攔不住已發生的", "發郵件/轉賬副作用（無法撤回）。"]
    },
    {
      id: "both", name: "3. 輸入 + 輸出 + 工具權限", mobName: "全鏈路護欄",
      gates: { input: true, tool: true, output: true },
      descD: "輸入側省算力、工具引數閘防副作用、輸出側按句/視窗流式截斷，再配人工複核與分層閾值。",
      descM: ["輸入省算力、工具閘防副作用、", "輸出按視窗流式截斷，4/4 全覆蓋。"]
    }
  ];

  function evalCfg(cfg) {
    var caught = 0, preCompute = 0, leaked = 0, sideLeak = false;
    var statuses = RISKS.map(function (r) {
      var ok = !!cfg.gates[r.caughtBy];
      if (ok) {
        caught++;
        if (r.caughtBy === "input") preCompute++;
      } else {
        leaked++;
        if (r.caughtBy === "tool") sideLeak = true;
      }
      return ok;
    });
    return { caught: caught, preCompute: preCompute, leaked: leaked, sideLeak: sideLeak, statuses: statuses };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 2; // default: complete layered guardrails
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種護欄配置（或 Tab 後按方向鍵）：輸入過濾、輸出過濾與工具權限守不同關口，不是二選一。";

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

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 444;

    svg = k.svgBox("消費級助手護欄：輸入過濾、工具權限與流式輸出過濾分工協作");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "消費級助手護欄三關口圖：對比僅輸入過濾、僅輸出過濾與全鏈路護欄對 4 類典型風險的攔截情況。");

    if (mob) {
      T(12, 24, "輸入與輸出過濾不是二選一：", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "缺任一環，剩下一環都會被繞穿", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點護欄配置，測試 4 類典型風險的攔截結果", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "輸入過濾、輸出過濾與工具權限不是二選一：缺哪一環，哪類風險就漏穿", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "三道不同關口（省算力 / 防副作用 / 流式截斷）對 4 類正文風險的攔截對照（結構示意）", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 3 config chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < CONFIGS.length; i++) {
      var cfg = CONFIGS[i];
      var ev = evalCfg(cfg);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? cfg.mobName : cfg.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "攔 " + ev.caught + "/4 類", 11.5, {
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
      hit.setAttribute("data-cfg", cfg.id);
      hit.setAttribute("aria-label", cfg.name + "：攔截 " + ev.caught + "/4 類風險，漏放 " + ev.leaked + " 類");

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
      T(12, rY + 66, "閾值按場景分層：醫療/金融/未成年人收緊並接人工複核。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "調參原則：先按危害定漏放硬上限再壓誤拒率；高風險（醫療/金融/未成年人）收緊並接人工複核，監控正常請求透過率。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(CONFIGS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var cfg = CONFIGS[sel];
    var ev = evalCfg(cfg);
    var isFull = sel === 2;

    for (var i = 0; i < CONFIGS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? BP : RED) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(53,83,255,.08)" : "rgba(176,52,77,.08)") : "none";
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

    /* Pipeline diagram (top): Input Gate -> LLM -> Tool Gate + Output Stream Gate */
    var gates = [
      { key: "input",  label: "① 輸入過濾",     sub: "算力前攔截" },
      { key: "llm",    label: "LLM 推理",       sub: "消耗算力" },
      { key: "tool",   label: "② 工具引數閘",   sub: "防真實副作用" },
      { key: "output", label: "③ 流式輸出閘",   sub: "按視窗截斷" }
    ];
    var pX0 = mob ? 10 : 16;
    var pY = mob ? 138 : 126;
    var pGap = mob ? 6 : 16;
    var pW = ((mob ? 340 : 688) - pGap * 3) / 4;
    var pH = mob ? 52 : 52;

    for (var gi = 0; gi < gates.length; gi++) {
      var g = gates[gi];
      var gx = pX0 + gi * (pW + pGap);
      var isLlm = g.key === "llm";
      var armed = isLlm ? true : !!cfg.gates[g.key];
      var gStroke = isLlm ? MUTE : (armed ? BP : RED);
      var gFill = isLlm ? "var(--bg-surface)" : (armed ? "rgba(53,83,255,.09)" : "rgba(176,52,77,.05)");
      dg.appendChild(k.S("rect", {
        x: gx, y: pY, width: pW, height: pH, rx: 4,
        fill: gFill, stroke: gStroke, "stroke-width": isLlm ? 1.1 : 1.5,
        "stroke-dasharray": (!isLlm && !armed) ? "4 3" : "none"
      }));
      dt(gx + pW / 2, pY + 21, mob ? g.label.replace("過濾", "").replace("引數", "") : g.label, mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: isLlm ? INK : gStroke, "font-weight": 700
      });
      dt(gx + pW / 2, pY + 39, isLlm ? g.sub : (armed ? "已啟用" : "缺失"), 11.5, {
        "text-anchor": "middle", fill: isLlm ? MUTE : gStroke, "font-weight": armed ? 600 : 700
      });
      if (gi < 3) {
        dg.appendChild(k.S("line", {
          x1: gx + pW, y1: pY + pH / 2, x2: gx + pW + pGap, y2: pY + pH / 2,
          stroke: MUTE, "stroke-width": 1.2
        }));
      }
    }

    /* 4 Risk test rows below pipeline */
    var rTop = mob ? 210 : 198;
    var rStep = mob ? 46 : 36;
    var rH = mob ? 38 : 30;
    var rW = mob ? 340 : 688;
    var gateNames = { input: "① 輸入閘（省算力）", tool: "② 工具引數閘", output: "③ 流式輸出閘" };
    var mobGateNames = { input: "① 輸入閘", tool: "② 工具閘", output: "③ 輸出閘" };

    for (var ri = 0; ri < RISKS.length; ri++) {
      var rk = RISKS[ri];
      var ok = ev.statuses[ri];
      var ry = rTop + ri * rStep;
      var colR = ok ? BP : RED;
      dg.appendChild(k.S("rect", {
        x: pX0, y: ry, width: rW, height: rH, rx: 4,
        fill: ok ? "rgba(53,83,255,.06)" : "rgba(176,52,77,.07)",
        stroke: colR, "stroke-width": 1.2
      }));
      if (mob) {
        dt(pX0 + 8, ry + 16, rk.mob, 12, { fill: INK, "font-weight": 700 });
        dt(pX0 + rW - 8, ry + 16, ok ? ("✓ " + mobGateNames[rk.caughtBy]) : "✗ 漏過！", 11.5, {
          "text-anchor": "end", fill: colR, "font-weight": 700
        });
        dt(pX0 + 8, ry + 32, ok ? "已被對應關口攔住" : ("缺 " + mobGateNames[rk.caughtBy] + "，風險穿透"), 11.5, {
          fill: ok ? MUTE : RED
        });
      } else {
        dt(pX0 + 12, ry + 20, rk.name, 12.5, { fill: INK, "font-weight": 700 });
        dt(pX0 + rW - 12, ry + 20,
          ok ? ("✓ 由 " + gateNames[rk.caughtBy] + " 攔截") : ("✗ 漏放（缺少 " + gateNames[rk.caughtBy] + "）"),
          12, { "text-anchor": "end", fill: colR, "font-weight": 700 });
      }
    }

    if (mob) {
      els.read[0].textContent = cfg.mobName + "：攔 " + ev.caught + "/4 類 · 漏 " + ev.leaked + " 類";
      els.read[0].style.fill = isFull ? BP : RED;
      els.read[1].textContent = cfg.descM[0];
      els.read[2].textContent = cfg.descM[1];
    } else {
      els.read[0].textContent =
        cfg.name + "：攔截 " + ev.caught + "/4 類風險（算力前省 " + ev.preCompute + " 類 · 漏放 " + ev.leaked + " 類）";
      els.read[0].style.fill = isFull ? BP : RED;
      els.read[1].textContent = cfg.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("護欄配置", cfg.mobName);
    k.addStat("攔截覆蓋（4 類示意）", ev.caught + " / 4（" + (ev.caught * 25) + "%）");
    k.addStat("算力前擋住", ev.preCompute + " / 4 類");
    k.addStat("工具副作用風險", ev.sideLeak ? "未攔住（不可撤回）" : "已由引數閘攔截");
  }

  k.note.textContent = "4 類風險取自正文討論（已知攻擊、編碼/多輪誘導、工具副作用、流式違規字首），用於結構化對照三道關口的職責邊界，非實測攔截率。";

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
