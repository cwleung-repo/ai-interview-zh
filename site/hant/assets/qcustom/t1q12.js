/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 5-Segment Layered Trace Diff (Gateway -> Queue -> Prefill -> Decode -> Stream)
 *   for Latency Regression Triage grounded strictly in knowledge/full/t1.json["t1q12"].
 * - Interactive failure signatures (Baseline / Prefix Cache Miss / Retry Storm / KV Swap Spike)
 *   computing exact segment deltas (示意 ms) and pointing to the fastest binary-search verification.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q12"] = function (k) {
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

  var SEGS = ["閘道器接入", "排程排隊", "Prefill", "Decode", "流式回傳"];
  var BASE = [20, 40, 120, 420, 20]; // total 620 ms, TTFT = 180 ms (示意基線)

  var CASES = [
    {
      name: "字首快取全失效", mobName: "模板破快取",
      vals: [20, 55, 580, 420, 20], culprit: 2,
      action: "回滾 Prompt 模板 + 對比 prefix cache 命中率",
      descD: "最常見元兇：新 Prompt 模板改了開頭欄位致字首快取全失，Prefill 暴漲 4.8× 而 GPU 指標看似正常。",
      descM: ["新模板改了開頭致字首快取全失，", "Prefill 暴漲但 GPU 硬體完全正常。"]
    },
    {
      name: "重試風暴放大排隊", mobName: "重試放大",
      vals: [25, 490, 125, 430, 20], culprit: 1,
      action: "先核對監控口徑與客戶端重試率，再查限流",
      descD: "客戶端超時閾值調緊引發重試放大 QPS，排程排隊飆升 12×；直接查模型引擎會白忙一天。",
      descM: ["客戶端重試放大流量致排隊暴漲 12×；", "先核對監控口徑，別盲目查 GPU。"]
    },
    {
      name: "長文 KV 換出卡頓", mobName: "KV換出卡頓",
      vals: [20, 60, 140, 960, 25], culprit: 3,
      action: "按 prompt 長度分桶查搶佔換出次數與 token 預算",
      descD: "只看總均值看不出，按長度分桶發現長上下文觸發 KV 換出至 CPU，Decode 耗時翻倍以上。",
      descM: ["按長度分桶發現長請求觸發 KV 換出，", "PCIe 往返拖垮 Decode 尾延遲。"]
    },
    {
      name: "釋出前健康基線", mobName: "健康基線",
      vals: [20, 40, 120, 420, 20], culprit: -1,
      action: "固化固定請求集重放基線（鎖輸入/併發/快取）",
      descD: "釋出前基線：TTFT 180 ms、總耗時 620 ms（示意）；排查堅持「回滾二分 + 單變數灰度」。",
      descM: ["健康基線 TTFT 180 / 總 620（示意）；", "排查堅持回滾二分與單變數灰度。"]
    }
  ];

  var cur = 0; // start on prefix cache miss (explicitly named "常見元兇" in t1q12)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選不同線上變慢元兇，逐段對比釋出前後 Trace 耗時，避免一上來盲猜 GPU 故障（示意）。";

  function sum(arr, n) {
    var s = 0;
    for (var i = 0; i < (n || arr.length); i++) s += arr[i];
    return s;
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CASES[cur];
    var baseTot = sum(BASE), curTot = sum(c.vals);
    var baseTTFT = sum(BASE, 3), curTTFT = sum(c.vals, 3);
    var deltaTot = curTot - baseTot;
    var culDelta = c.culprit >= 0 ? (c.vals[c.culprit] - BASE[c.culprit]) : 0;

    var svg = k.svgBox("線上延遲迴歸排查：5 段分層 Trace 對比（示意）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "線上推理延遲迴歸五段 Trace 對比排查互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "延遲迴歸排查：5 段 Trace 定位" : "線上變慢排查順序：先對齊口徑 → 按維度切分 → 分層 Trace 定位", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "灰條=釋出前基線，彩條=異常版本（示意 ms）" : "每段對比釋出前基線（灰條）與當前版本（彩條，示意 ms）；一眼揪出唯一暴漲段再回滾二分", 11.5, { fill: MUTE }));

    // 4 Scenario selector buttons (mobile 2x2, desktop 1x4)
    var btnH = 32, gap = 8;
    CASES.forEach(function (item, idx) {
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
      var colr = item.culprit >= 0 ? BROWN : BP;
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
        "aria-label": item.name + "，端到端耗時 " + sum(item.vals) + " ms"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % CASES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + CASES.length - 1) % CASES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Layered paired horizontal bar chart (0 -> 1000 ms)
    var chY = mob ? 132 : 100;
    var chH = mob ? 290 : 258;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var axL = padX + (mob ? 72 : 96), axR = W - padX - (mob ? 18 : 28);
    var axW = axR - axL;
    var maxMs = 1000;
    var rowY0 = chY + 26, rowStep = mob ? 47 : 42;
    var axisY = rowY0 + SEGS.length * rowStep + 2;

    [0, 250, 500, 750, 1000].forEach(function (v) {
      var gx = axL + (v / maxMs) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 6, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 15, v + (mob ? "" : " ms"), 11.5, { "text-anchor": v === 0 ? "start" : (v === 1000 ? "end" : "middle"), fill: MUTE }));
    });

    SEGS.forEach(function (segName, i) {
      var ry = rowY0 + i * rowStep;
      var bv = BASE[i], cv = c.vals[i];
      var isCul = i === c.culprit;
      var wBase = Math.max(4, (bv / maxMs) * axW);
      var wCur = Math.max(4, (cv / maxMs) * axW);

      if (isCul) {
        svg.appendChild(k.S("rect", {
          x: padX + 4, y: ry - 4, width: W - padX * 2 - 8, height: 34, rx: 6,
          fill: "var(--svg-tint-brown)", stroke: BROWN, "stroke-width": 1.3
        }));
      }

      svg.appendChild(T(axL - 8, ry + 17, segName, 11.5, {
        "text-anchor": "end", "font-weight": isCul ? 700 : 500, fill: isCul ? BROWN : INK
      }));

      // Baseline bar (top slim bar)
      svg.appendChild(k.S("rect", { x: axL, y: ry + 2, width: wBase, height: 10, rx: 2, fill: "var(--svg-bar-base)" }));
      // Current bar (bottom thicker bar)
      svg.appendChild(k.S("rect", { x: axL, y: ry + 14, width: wCur, height: 13, rx: 2, fill: isCul ? BROWN : BP }));

      var diff = cv - bv;
      var lab = cv + "ms" + (diff > 20 ? " (+" + diff + ")" : "");
      var inside = wCur > (mob ? 110 : 145);
      svg.appendChild(T(inside ? axL + wCur - 6 : axL + wCur + 6, ry + 24, mob && diff > 20 ? "+" + diff + "ms" : lab, 11.5, {
        "text-anchor": inside ? "end" : "start", "font-weight": isCul ? 700 : 400,
        fill: inside ? "var(--on-accent)" : (isCul ? BROWN : MUTE)
      }));
    });

    // Bottom diagnosis strip
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    var isReg = c.culprit >= 0;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: isReg ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: isReg ? BROWN : BP, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, c.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, c.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "動作：" + c.action.slice(0, 20), 11.5, { "font-weight": 700, fill: isReg ? BROWN : BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "最快定位動作：" + c.action + "（灰度一次只動一個變數）", 11.5, { "font-weight": 600, fill: isReg ? BROWN : BP }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("TTFT 對比（前 3 段和）", baseTTFT + " → " + curTTFT + " ms（" + (curTTFT > baseTTFT ? "+" + (curTTFT - baseTTFT) : "持平") + " 示意）");
    k.addStat("端到端總延遲變化", curTot + " ms（+" + deltaTot + " ms / +" + Math.round(deltaTot / baseTot * 100) + "%）");
    k.addStat("主元兇段歸因", isReg ? SEGS[c.culprit] + "（佔增量 " + Math.round(culDelta / deltaTot * 100) + "%）" : "無迴歸（健康基線）");
    k.note.textContent = "點選不同迴歸場景：觀察分段 Trace 如何把「整體變慢」精準落到單一環節，避免誤判為 GPU 硬體故障。";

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
