/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: MHA vs GQA vs MQA head-sharing fan-in + exact KV cache byte/bandwidth bar
 *   grounded strictly in knowledge/full/t0.json["t0q2"] (差別只在 KV 頭數 / 省的是頻寬不是算力).
 * - Exact formula: KV bytes/token/layer = 2 * H_kv * d_head * 2 B (fp16), H=32, d=128, L=32.
 *   Compression ratio = H / H_kv; 32k context KV = L * 32768 * bytes_per_tok_layer / 1e9 GB.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q2"] = function (k) {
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

  var H_Q = 32, D_HEAD = 128, LAYERS = 32, CTX = 32768;
  var MODES = [
    {
      name: "MHA", shortM: "MHA (32)", hkv: 32,
      tag: "每 Q 頭獨享 1 組 KV",
      descD: "32 個 Q 頭各自讀寫獨立 KV，長上下文大 batch 下 decode 頻寬最快撞牆。",
      descM: ["32 個 Q 頭各配獨立 KV；", "長上下文 decode 最先吃滿頻寬。"]
    },
    {
      name: "GQA-8", shortM: "GQA-8", hkv: 8,
      tag: "每 4 個 Q 頭共享 1 組 KV",
      descD: "KV 快取與 decode 讀頻寬立降 4×，Q 頭算力不變；現代大模型主流折中。",
      descM: ["4 個 Q 頭共享 1 組 KV，快取降 4×；", "Q 計算量不變，吞吐與品質折中最佳。"]
    },
    {
      name: "GQA-4", shortM: "GQA-4", hkv: 4,
      tag: "每 8 個 Q 頭共享 1 組 KV",
      descD: "KV 再減半至 1/8；適合超長上下文高併發，需迴歸長程回憶與程式碼切片。",
      descM: ["8 個 Q 頭共享 1 組 KV，快取降 8×；", "轉換後需迴歸長文回憶與小語種。"]
    },
    {
      name: "MQA", shortM: "MQA (1)", hkv: 1,
      tag: "全部 32 個 Q 頭共享 1 組 KV",
      descD: "KV 壓至 1/32，視訊記憶體與讀頻寬最省；表達力受限，需注意多卡 TP 切分對齊。",
      descM: ["32 個 Q 頭共用 1 組 KV，壓縮 32×；", "表達力更緊，TP 切分與 kernel 需同步。"]
    }
  ];

  var cur = 1; // default GQA-8
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 MHA / GQA / MQA，對比 Q→KV 共享拓撲與 32 層 fp16 快取位元組。";

  function kvBytesTokLayer(hkv) { return 2 * hkv * D_HEAD * 2; } // K+V * hkv * d * fp16(2B)
  function kvKBAllLayers(hkv) { return (kvBytesTokLayer(hkv) * LAYERS) / 1024; }
  function kvGB32k(hkv) { return (kvBytesTokLayer(hkv) * LAYERS * CTX) / 1e9; }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;
    var m = MODES[cur];
    var ratio = H_Q / m.hkv;
    var kbTok = kvKBAllLayers(m.hkv);
    var gb32k = kvGB32k(m.hkv);
    var mhaGB = kvGB32k(H_Q);

    var svg = k.svgBox("MHA / GQA / MQA：KV 頭數與解碼頻寬賬");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "MHA、GQA 與 MQA 共享拓撲及 32 層 KV 快取互動對比");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    // Header
    svg.appendChild(T(mob ? 12 : 24, 24, mob ? "KV 頭數決定頻寬：壓縮比 = H / H_kv" : "差別只在 KV 頭數：壓縮比 = H / H_kv（省的是 decode 頻寬，非算力）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(mob ? 12 : 24, 43, mob ? "固定 H=32、d=128、32 層、fp16" : "固定 H_q = 32、d_head = 128、L = 32 層、fp16；Q 頭數與注意力 FLOPs 不變", 11.5, { fill: MUTE }));

    // Selector buttons (4 items)
    var btnY = 56, btnH = 34, padX = mob ? 12 : 24, gap = 8;
    var btnW = (W - padX * 2 - gap * 3) / 4;
    MODES.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      svg.appendChild(k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: active ? BP : BG,
        stroke: active ? BP : RULE,
        "stroke-width": active ? 1.8 : 1.2
      }));
      svg.appendChild(T(bx + btnW / 2, btnY + 21, mob ? item.shortM : item.name + "（H_kv=" + item.hkv + "）", 12, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500,
        fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，KV 頭數 " + item.hkv + "，壓縮比 " + (H_Q / item.hkv) + " 倍"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % MODES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + MODES.length - 1) % MODES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Top panel: Q heads -> KV heads wiring diagram (schematic 8 Q-slots representing 32 Q heads)
    var topY = 104, topH = mob ? 150 : 138;
    svg.appendChild(k.S("rect", { x: padX, y: topY, width: W - padX * 2, height: topH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, topY + 20, mob ? "頭共享拓撲（示意：每格 = 4 個 Q 頭）" : "頭共享拓撲（示意：8 格代表 32 個 Q 頭 → 對映到 " + m.hkv + " 組 KV 頭）", 11.5, { "font-weight": 600, fill: INK }));

    var qN = 8;
    var kvVis = m.hkv === 32 ? 8 : (m.hkv === 8 ? 4 : (m.hkv === 4 ? 2 : 1));
    var innerL = padX + 18, innerR = W - padX - 18, innerW = innerR - innerL;
    var qY = topY + 34, qH = 24, qGap = mob ? 4 : 8;
    var qBoxW = (innerW - qGap * (qN - 1)) / qN;
    var kvY = topY + (mob ? 104 : 94), kvH = 26;
    var kvGap = mob ? 8 : 14;
    var kvBoxW = Math.min(mob ? 68 : 110, (innerW - kvGap * (kvVis - 1)) / kvVis);
    var kvTotalW = kvVis * kvBoxW + (kvVis - 1) * kvGap;
    var kvStartX = innerL + (innerW - kvTotalW) / 2;

    // Fan-in lines first
    for (var qi = 0; qi < qN; qi++) {
      var qcx = innerL + qi * (qBoxW + qGap) + qBoxW / 2;
      var kvi = Math.floor(qi * kvVis / qN);
      var kvcx = kvStartX + kvi * (kvBoxW + kvGap) + kvBoxW / 2;
      svg.appendChild(k.S("line", {
        x1: qcx, y1: qY + qH, x2: kvcx, y2: kvY,
        stroke: BP, "stroke-width": mob ? 1.2 : 1.5, "stroke-opacity": 0.65
      }));
    }
    // Q boxes
    for (var qi2 = 0; qi2 < qN; qi2++) {
      var qx = innerL + qi2 * (qBoxW + qGap);
      svg.appendChild(k.S("rect", { x: qx, y: qY, width: qBoxW, height: qH, rx: 4, fill: BG, stroke: RULE, "stroke-width": 1.1 }));
      svg.appendChild(T(qx + qBoxW / 2, qY + 16, mob ? "Q" + (qi2 + 1) : "Q" + (qi2 * 4 + 1) + "-" + ((qi2 + 1) * 4), 11.5, { "text-anchor": "middle", fill: INK }));
    }
    // KV boxes
    for (var ki = 0; ki < kvVis; ki++) {
      var kx = kvStartX + ki * (kvBoxW + kvGap);
      svg.appendChild(k.S("rect", { x: kx, y: kvY, width: kvBoxW, height: kvH, rx: 5, fill: BG }));
      svg.appendChild(k.S("rect", { x: kx, y: kvY, width: kvBoxW, height: kvH, rx: 5, fill: "var(--svg-tint-blue-hi)", stroke: BP, "stroke-width": 1.6 }));
      var kvLab = m.hkv === 1 ? "共享 KV×1" : (m.hkv === 32 ? (mob ? "KV" : "4×KV") : (mob ? "KV" : (m.hkv / kvVis) + "×KV"));
      svg.appendChild(T(kx + kvBoxW / 2, kvY + 17, kvLab, 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BP }));
    }
    if (mob) {
      svg.appendChild(T(W / 2, topY + topH - 8, m.tag, 11.5, { "text-anchor": "middle", fill: BROWN, "font-weight": 600 }));
    } else {
      svg.appendChild(T(innerR, topY + 20, m.tag, 12, { "text-anchor": "end", fill: BROWN, "font-weight": 600 }));
    }

    // Bottom panel: Real proportional bar chart (0 -> 17.2 GB for 32k context, 32 layers)
    var barTop = topY + topH + 14;
    var barPanelH = mob ? 176 : 138;
    svg.appendChild(k.S("rect", { x: padX, y: barTop, width: W - padX * 2, height: barPanelH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, barTop + 21, mob ? "32k 上下文單請求 KV 視訊記憶體（GB）" : "32k 上下文單請求 KV 視訊記憶體對比（32 層 fp16，橫軸真實比例 0–18 GB）", 12, { "font-weight": 700, fill: INK }));

    var axL = padX + (mob ? 62 : 96), axR = W - padX - (mob ? 16 : 26);
    var axW = axR - axL;
    var maxGB = 18;
    var rowY0 = barTop + 34, rowStep = mob ? 28 : 22, barH = mob ? 17 : 15;
    var axisY = rowY0 + MODES.length * rowStep + 2;

    // Grid & ticks
    [0, 6, 12, 18].forEach(function (v) {
      var gx = axL + (v / maxGB) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 4, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 14, v + " GB", 11.5, { "text-anchor": v === 0 ? "start" : (v === 18 ? "end" : "middle"), fill: MUTE }));
    });

    MODES.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var gbv = kvGB32k(item.hkv);
      var bw = Math.max(4, (gbv / maxGB) * axW);
      var isSel = idx === cur;
      svg.appendChild(T(axL - 8, ry + 13, item.name, 11.5, { "text-anchor": "end", "font-weight": isSel ? 700 : 500, fill: isSel ? BP : INK }));
      svg.appendChild(k.S("rect", {
        x: axL, y: ry, width: bw, height: barH, rx: 3,
        fill: isSel ? BP : "var(--svg-tint-blue-hi)",
        stroke: isSel ? BP : "none"
      }));
      var valStr = gbv.toFixed(2) + " GB（1/" + (H_Q / item.hkv) + "）";
      var inside = bw > (mob ? 72 : 140);
      svg.appendChild(T(inside ? axL + bw - 8 : axL + bw + 6, ry + 12.5, mob ? gbv.toFixed(2) + " GB" : valStr, 11.5, {
        "text-anchor": inside ? "end" : "start",
        "font-weight": isSel ? 700 : 500,
        fill: inside ? (isSel ? "var(--on-accent)" : INK) : (isSel ? BP : MUTE)
      }));
    });

    // Callout takeaway strip
    var callY = barTop + barPanelH + 12;
    var callH = H - callY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: callY, width: W - padX * 2, height: callH, rx: 7, fill: "var(--svg-tint-brown)", stroke: BROWN, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, callY + 21, m.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, callY + 41, m.descM[1], 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, callY + 26, "要點：" + m.descD, 12, { fill: INK }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("KV 壓縮比 H/H_kv", ratio + "×（" + m.hkv + " / " + H_Q + " 頭）");
    k.addStat("每 token 全 32 層 KV", kbTok.toFixed(0) + " KB（相對 MHA 省 " + ((1 - 1 / ratio) * 100).toFixed(1) + "%）");
    k.addStat("32k 單請求 KV 視訊記憶體", gb32k.toFixed(2) + " GB（MHA 為 " + mhaGB.toFixed(2) + " GB）");
    k.note.textContent = "點選或用方向鍵切換 MHA / GQA-8 / GQA-4 / MQA：觀察共享頭連線與 32k 上下文 KV 視訊記憶體按 H_kv 線性縮放。";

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
