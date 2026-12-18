/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Prefill/Decode Disaggregation Interconnect Break-Even (KV Transfer Time = KV_GB / BW)
 *   grounded strictly in knowledge/full/t1.json["t1q14"] (兩類負載衝突 / KV傳輸成本 / 什麼場景划算).
 * - Exact transfer math: 70B GQA-8 KV = 0.32 GB/1k tokens (10.24 GB @ 32k, 0.64 GB @ 2k);
 *   t_xfer = KV_GB / Link_GBps * 1000 ms across NVLink (400 GB/s), IB/RDMA (50 GB/s), and 100GbE (10 GB/s).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q14"] = function (k) {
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

  var KV_PER_1K = 0.32; // GB per 1k tokens for 70B GQA-8 bf16

  // Disclosed scenarios: exact link bandwidth + schematic prefill duration for ratio context (示意)
  var CASES = [
    {
      name: "32k + NVLink", mobName: "32k+NVLink",
      ctxK: 32, linkGBs: 400, prefillMs: 1200, worth: true,
      verdict: "非常划算（層間流水可掩蓋）",
      descD: "10.24 GB KV 經 400 GB/s NVLink 僅需 25.6 ms（佔 Prefill 2%），邊算邊傳幾乎零額外延遲。",
      descM: ["10.24 GB 經 400 GB/s 僅 25.6 ms，", "層間流水掩蓋傳輸，徹底消除 P/D 互相打架。"]
    },
    {
      name: "32k + IB / RDMA", mobName: "32k+RDMA",
      ctxK: 32, linkGBs: 50, prefillMs: 1200, worth: true,
      verdict: "划算（需 KV-aware 路由）",
      descD: "50 GB/s RDMA 傳 10.24 GB 需 205 ms（佔 Prefill 17%）；配合字首親和路由與流水可收回成本。",
      descM: ["50 GB/s RDMA 傳輸約 205 ms，", "高負載長上下文配合 KV-aware 路由划算。"]
    },
    {
      name: "32k + 普通 100GbE", mobName: "32k+乙太網",
      ctxK: 32, linkGBs: 10, prefillMs: 1200, worth: false,
      verdict: "不划算（傳輸變新瓶頸）",
      descD: "普通乙太網僅 ~10 GB/s，遷移 10.24 GB 耗時 1024 ms，幾乎與 Prefill 等長，p99 反而更差。",
      descM: ["普通乙太網傳輸耗時 1024 ms，", "比省下的時間還長，直接成為新瓶頸。"]
    },
    {
      name: "2k 短文 + RDMA", mobName: "2k短文+RDMA",
      ctxK: 2, linkGBs: 50, prefillMs: 45, worth: false,
      verdict: "不划算（不如單池部署）",
      descD: "短 Prompt 的 Prefill 本身僅 ~45 ms（示意），加上傳輸與跨池排程固定開銷得不償失。",
      descM: ["短 Prompt 本身 Prefill 極快，", "傳輸+排程固定開銷佔比高，不如單池。"]
    }
  ];

  var cur = 0;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選不同互聯頻寬與 Prompt 長度，算 70B KV 遷移耗時，判斷 P/D 分離何時划算、何時反成瓶頸。";

  function calc(c) {
    var kvGB = c.ctxK * KV_PER_1K;
    var xferMs = (kvGB / c.linkGBs) * 1000;
    var ratio = (xferMs / c.prefillMs) * 100;
    return { kvGB: kvGB, xferMs: xferMs, ratio: ratio };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CASES[cur];
    var m = calc(c);

    var svg = k.svgBox("Prefill / Decode 分離：KV 遷移頻寬與收益邊界");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Prefill 與 Decode 分離架構 KV 傳輸耗時與互聯頻寬收益邊界互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "P/D 分離：KV 遷移耗時算賬" : "Prefill / Decode 分離賬本：只有高速互聯 + 長 Prompt 才划算", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "70B GQA-8（0.32 GB/1k）；實算 KV ÷ 頻寬" : "70B GQA-8（0.32 GB/1k token）精確遷移耗時 t = KV / 頻寬；分離解決的是資源錯配而非單卡效能", 11.5, { fill: MUTE }));

    // 4 scenario buttons (mobile 2x2, desktop 1x4)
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
      var colr = item.worth ? BP : BROWN;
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
        "aria-label": item.name + "，KV 傳輸耗時 " + Math.round(calc(item).xferMs) + " ms，" + item.verdict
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

    // Top Pipeline Diagram: Prefill Pool ===[KV Transfer]===> Decode Pool
    var pipeY = mob ? 132 : 100;
    var pipeH = mob ? 112 : 96;
    svg.appendChild(k.S("rect", { x: padX, y: pipeY, width: W - padX * 2, height: pipeH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));

    var boxW = mob ? 98 : 190, boxH = mob ? 66 : 64, boxY = pipeY + (pipeH - boxH) / 2;
    var leftX = padX + 12, rightX = W - padX - 12 - boxW;
    // Pipe connecting line
    var lineY = boxY + boxH / 2;
    svg.appendChild(k.S("line", { x1: leftX + boxW, y1: lineY, x2: rightX, y2: lineY, stroke: c.worth ? BP : BROWN, "stroke-width": 3 }));

    // Left box: Prefill Pool
    svg.appendChild(k.S("rect", { x: leftX, y: boxY, width: boxW, height: boxH, rx: 6, fill: BG, stroke: BP, "stroke-width": 1.4 }));
    svg.appendChild(T(leftX + boxW / 2, boxY + 23, "Prefill 池", 12, { "text-anchor": "middle", "font-weight": 700, fill: BP }));
    svg.appendChild(T(leftX + boxW / 2, boxY + 44, mob ? "大Tile·高算力" : "大 Tile · FP8 · 高算力", 11.5, { "text-anchor": "middle", fill: MUTE }));

    // Right box: Decode Pool
    svg.appendChild(k.S("rect", { x: rightX, y: boxY, width: boxW, height: boxH, rx: 6, fill: BG, stroke: BP, "stroke-width": 1.4 }));
    svg.appendChild(T(rightX + boxW / 2, boxY + 23, "Decode 池", 12, { "text-anchor": "middle", "font-weight": 700, fill: BP }));
    svg.appendChild(T(rightX + boxW / 2, boxY + 44, mob ? "大批·KV親和" : "大 Batch · KV 親和路由", 11.5, { "text-anchor": "middle", fill: MUTE }));

    // Center transfer badge with opaque backing
    var midX = W / 2, midW = mob ? 116 : 226, midH = 50;
    svg.appendChild(k.S("rect", { x: midX - midW / 2, y: lineY - midH / 2, width: midW, height: midH, rx: 6, fill: BG }));
    svg.appendChild(k.S("rect", {
      x: midX - midW / 2, y: lineY - midH / 2, width: midW, height: midH, rx: 6,
      fill: c.worth ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: c.worth ? BP : BROWN, "stroke-width": 1.4
    }));
    svg.appendChild(T(midX, lineY - 5, m.kvGB.toFixed(2) + " GB @ " + c.linkGBs + " GB/s", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: c.worth ? BP : BROWN }));
    svg.appendChild(T(midX, lineY + 14, "傳輸 " + m.xferMs.toFixed(1) + " ms", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: INK }));

    // Bottom Comparison Bar Chart (KV Transfer Time across all 4 cases, 0..1100 ms)
    var chY = pipeY + pipeH + 12;
    var chH = mob ? 182 : 162;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 20, "4 種場景單請求 KV 遷移耗時對比（ms，實算 = KV ÷ 頻寬）", 11.5, { "font-weight": 700, fill: INK }));

    var axL = padX + (mob ? 86 : 124), axR = W - padX - (mob ? 16 : 26), axW = axR - axL;
    var maxMs = 1100;
    var rowY0 = chY + 34, rowStep = mob ? 30 : 26, barH = 16;
    var axisY = rowY0 + CASES.length * rowStep + 2;

    [0, 300, 600, 900, 1100].forEach(function (v) {
      var gx = axL + (v / maxMs) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 4, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 14, String(v), 11.5, { "text-anchor": v === 0 ? "start" : (v === 1100 ? "end" : "middle"), fill: MUTE }));
    });

    CASES.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var st = calc(item);
      var active = idx === cur;
      var bw = Math.max(4, (st.xferMs / maxMs) * axW);
      var col = item.worth ? BP : BROWN;
      svg.appendChild(T(axL - 8, ry + 12, mob ? item.mobName : item.name, 11.5, { "text-anchor": "end", "font-weight": active ? 700 : 400, fill: active ? col : INK }));
      svg.appendChild(k.S("rect", { x: axL, y: ry, width: bw, height: barH, rx: 3, fill: active ? col : (item.worth ? "var(--svg-bar-blue-mid)" : "var(--svg-bar-brown-mid)") }));
      var inside = bw > (mob ? 84 : 110);
      svg.appendChild(T(inside ? axL + bw - 6 : axL + bw + 6, ry + 12, st.xferMs.toFixed(0) + " ms", 11.5, {
        "text-anchor": inside ? "end" : "start", "font-weight": active ? 700 : 400, fill: inside ? (active ? "var(--on-accent)" : INK) : (active ? col : MUTE)
      }));
    });

    // Bottom takeaway
    var botY = chY + chH + 12;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: c.worth ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: c.worth ? BP : BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, c.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, c.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "難點：KV-aware 路由 + 兩池彈性擴縮容對齊。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 25, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 48, "真正難點：Decode 池需 KV 親和路由（防反覆搬遷）且兩池擴縮容必須聯動，否則一邊空轉一邊排隊。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("單請求遷移 KV 量", m.kvGB.toFixed(2) + " GB（" + c.ctxK + "k 上下文）");
    k.addStat("精確鏈路傳輸耗時", m.xferMs.toFixed(1) + " ms（佔 Prefill " + m.ratio.toFixed(0) + "% 示意）");
    k.addStat("P/D 分離收益判定", c.verdict);
    k.note.textContent = "點選 4 種互聯與長度組合：看 100GbE 乙太網如何讓傳輸變成新瓶頸，而高速互聯+長 Prompt 才能發揮分離紅利。";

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
