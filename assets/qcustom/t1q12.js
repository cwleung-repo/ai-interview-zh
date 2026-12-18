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
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var SEGS = ["网关接入", "调度排队", "Prefill", "Decode", "流式回传"];
  var BASE = [20, 40, 120, 420, 20]; // total 620 ms, TTFT = 180 ms (示意基线)

  var CASES = [
    {
      name: "前缀缓存全失效", mobName: "模板破缓存",
      vals: [20, 55, 580, 420, 20], culprit: 2,
      action: "回滚 Prompt 模板 + 对比 prefix cache 命中率",
      descD: "最常见元凶：新 Prompt 模板改了开头字段致前缀缓存全失，Prefill 暴涨 4.8× 而 GPU 指标看似正常。",
      descM: ["新模板改了开头致前缀缓存全失，", "Prefill 暴涨但 GPU 硬件完全正常。"]
    },
    {
      name: "重试风暴放大排队", mobName: "重试放大",
      vals: [25, 490, 125, 430, 20], culprit: 1,
      action: "先核对监控口径与客户端重试率，再查限流",
      descD: "客户端超时阈值调紧引发重试放大 QPS，调度排队飙升 12×；直接查模型引擎会白忙一天。",
      descM: ["客户端重试放大流量致排队暴涨 12×；", "先核对监控口径，别盲目查 GPU。"]
    },
    {
      name: "长文 KV 换出卡顿", mobName: "KV换出卡顿",
      vals: [20, 60, 140, 960, 25], culprit: 3,
      action: "按 prompt 长度分桶查抢占换出次数与 token 预算",
      descD: "只看总均值看不出，按长度分桶发现长上下文触发 KV 换出至 CPU，Decode 耗时翻倍以上。",
      descM: ["按长度分桶发现长请求触发 KV 换出，", "PCIe 往返拖垮 Decode 尾延迟。"]
    },
    {
      name: "发布前健康基线", mobName: "健康基线",
      vals: [20, 40, 120, 420, 20], culprit: -1,
      action: "固化固定请求集重放基线（锁输入/并发/缓存）",
      descD: "发布前基线：TTFT 180 ms、总耗时 620 ms（示意）；排查坚持「回滚二分 + 单变量灰度」。",
      descM: ["健康基线 TTFT 180 / 总 620（示意）；", "排查坚持回滚二分与单变量灰度。"]
    }
  ];

  var cur = 0; // start on prefix cache miss (explicitly named "常见元凶" in t1q12)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同线上变慢元凶，逐段对比发布前后 Trace 耗时，避免一上来盲猜 GPU 故障（示意）。";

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

    var svg = k.svgBox("线上延迟回归排查：5 段分层 Trace 对比（示意）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "线上推理延迟回归五段 Trace 对比排查交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "延迟回归排查：5 段 Trace 定位" : "线上变慢排查顺序：先对齐口径 → 按维度切分 → 分层 Trace 定位", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "灰条=发布前基线，彩条=异常版本（示意 ms）" : "每段对比发布前基线（灰条）与当前版本（彩条，示意 ms）；一眼揪出唯一暴涨段再回滚二分", 11.5, { fill: MUTE }));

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
        "aria-label": item.name + "，端到端耗时 " + sum(item.vals) + " ms"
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
      svg.appendChild(T(padX + 12, botY + 69, "动作：" + c.action.slice(0, 20), 11.5, { "font-weight": 700, fill: isReg ? BROWN : BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "最快定位动作：" + c.action + "（灰度一次只动一个变量）", 11.5, { "font-weight": 600, fill: isReg ? BROWN : BP }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("TTFT 对比（前 3 段和）", baseTTFT + " → " + curTTFT + " ms（" + (curTTFT > baseTTFT ? "+" + (curTTFT - baseTTFT) : "持平") + " 示意）");
    k.addStat("端到端总延迟变化", curTot + " ms（+" + deltaTot + " ms / +" + Math.round(deltaTot / baseTot * 100) + "%）");
    k.addStat("主元凶段归因", isReg ? SEGS[c.culprit] + "（占增量 " + Math.round(culDelta / deltaTot * 100) + "%）" : "无回归（健康基线）");
    k.note.textContent = "点选不同回归场景：观察分段 Trace 如何把「整体变慢」精准落到单一环节，避免误判为 GPU 硬件故障。";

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
