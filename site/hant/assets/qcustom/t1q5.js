window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q5"] = function (k) {
  "use strict";

  k.ctrls.innerHTML = "";
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) {
    sub.textContent = "8 檔格式的位預算：指數位給範圍，尾數位給精度；整數檔沒有指數位，只能靠 scale 把網格挪到資料上。點一行，看這一檔壞在哪。";
  }

  var BLUE = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BROWNF = "rgba(138,90,43,.16)";
  var MFILL = "rgba(53,83,255,.14)";
  var SFILL = "rgba(70,80,95,.26)";
  var SELBG = "rgba(53,83,255,.07)";
  var MUTE = "var(--ink-mute)";

  /* 結構常數：每檔的總位數與 符號/指數/尾數 的位數（標準排布，1 格 = 1 位）。
     FP4 為 NVFP4 的 E2M1；NF4 為 16 檔非均勻網格，不按位段分。 */
  var RUNGS = [
    { id: "bf16", name: "BF16", bits: 16, e: 8, m: 7, kind: "fp", cover: "none",
      scale: "不需要（自帶指數位）",
      hurts: "範圍夠、精度一般：尾數 7 位；與 fp32 同指數範圍，訓練預設。" },
    { id: "fp16", name: "FP16", bits: 16, e: 5, m: 10, kind: "fp", cover: "none",
      scale: "不需要（自帶指數位）",
      hurts: "同 16 位，指數換給尾數：範圍小、易溢位；尾數 10 位，比 bf16 細 {x} 倍。" },
    { id: "e4m3", name: "FP8 E4M3", bits: 8, e: 4, m: 3, kind: "fp", cover: "both",
      scale: "需要縮放（per-tensor / per-token）",
      hurts: "指數砍到 4 位、尾數只剩 3 位：不縮放裝不下；權重和啟用一起壓，才用上低精度 tensor core。" },
    { id: "e5m2", name: "FP8 E5M2", bits: 8, e: 5, m: 2, kind: "fp", cover: "grad",
      scale: "只用於梯度（反向）",
      hurts: "範圍大但尾數只有 2 位：留給反向梯度避免下溢，權重和啟用不用它。" },
    { id: "int8", name: "INT8", bits: 8, e: 0, m: 7, kind: "int", cover: "both",
      scale: "逐通道 per-channel",
      hurts: "沒有指數位：網格固定，靠逐通道 scale 挪到資料上；間距也是 1/128，但範圍只能由 scale 給。" },
    { id: "int4", name: "INT4", bits: 4, e: 0, m: 3, kind: "int", cover: "w",
      scale: "逐組 per-group（幾十個元素一組）",
      hurts: "16 檔定點：per-tensor 一個 scale 時，一個離群通道就能毀掉整層；一般只壓權重、配 group scale。" },
    { id: "nf4", name: "NF4", bits: 4, e: 0, m: 0, kind: "nf4", cover: "w",
      scale: "逐組 per-group",
      hurts: "同樣 16 檔，但網格按正態分佈排：比均勻 INT4 更省精度；一般也只壓權重。" },
    { id: "fp4", name: "FP4 (NVFP4)", bits: 4, e: 2, m: 1, kind: "fp", cover: "w",
      scale: "塊級（每塊一個 scale）",
      hurts: "只剩 2 位指數、1 位尾數：靠塊級 scale 救範圍；精度損失最大，視訊記憶體最省。" }
  ];

  var BF16M = RUNGS[0].m;
  var sel = 5, focusKey = "";
  var mob = window.innerWidth <= 640;
  var W, H, PX, X0, RAILW, ROWH, RY0, SH;
  var svg = null, rown = [], panelG = null;

  function hurtsOf(r) {
    return r.hurts.replace("{x}", String(Math.pow(2, r.m - BF16M)));
  }
  function bytesFrac(bits) {
    return bits === 16 ? "1" : bits === 8 ? "1/2" : bits === 4 ? "1/4" : String(bits / 16);
  }
  function stepDen(r) {
    return r.e > 0 ? Math.pow(2, r.m) : Math.pow(2, r.bits - 1);
  }
  function coverText(c) {
    if (c === "both") return "權重 + 啟用：才能用上低精度 tensor core，提速 prefill";
    if (c === "w") return "僅權重：省視訊記憶體與 decode 讀取位元組，prefill 算力不變";
    if (c === "grad") return "只用於梯度：反向不下溢，不用於權重/啟用";
    return "不量化：這是基準檔";
  }
  function coverShort(c) {
    if (c === "both") return "權重 + 啟用";
    if (c === "w") return "僅權重";
    if (c === "grad") return "梯度";
    return "基準檔";
  }
  function wrap(s, maxW, size) {
    var lines = [], start = 0, i = 0, last = -1, w = 0;
    while (i < s.length) {
      var cw = s.charCodeAt(i) >= 0x2e80 ? size : size * 0.56;
      if (w + cw > maxW && i > start) {
        var cut = last > start ? last : i;
        lines.push(s.slice(start, cut).replace(/\s+$/, ""));
        start = cut;
        i = cut;
        last = -1;
        w = 0;
        continue;
      }
      w += cw;
      if ("，。；、：,.;: ".indexOf(s.charAt(i)) >= 0) last = i + 1;
      i++;
    }
    if (start < s.length) lines.push(s.slice(start));
    return lines;
  }

  function T(x, y, s, size, extra, parent) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    (parent || svg).appendChild(t);
    return t;
  }
  function hair(x1, y1, x2, y2, col, w, dash, parent) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: col, "stroke-width": w || 1 };
    if (dash) a["stroke-dasharray"] = dash;
    var n = k.S("line", a);
    (parent || svg).appendChild(n);
    return n;
  }
  function box(x, y, w, h, fill, stroke, extra, parent) {
    var a = { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none", stroke: stroke || "none" };
    if (extra) Object.keys(extra).forEach(function (q) { a[q] = extra[q]; });
    var n = k.S("rect", a);
    (parent || svg).appendChild(n);
    return n;
  }

  /* 一段位：寬 = 位數 × 每格畫素；段內畫 1 位的細線。 */
  function seg(x, y, bits, fill, stroke, label, lcol, lsize, minW) {
    var w = bits * PX;
    box(x + 0.5, y, w - 1, SH, fill, stroke, { "stroke-width": 1 });
    if (label && w >= (minW || 22)) {
      T(x + w / 2, y + SH / 2 + (lsize || 9) * 0.35, label, lsize || 9,
        { "text-anchor": "middle", fill: lcol || "var(--ink)" });
    }
    for (var b = 1; b < bits; b++) {
      hair(x + b * PX, y + 0.5, x + b * PX, y + SH - 0.5, "var(--bg)", 1, null);
    }
    return x + w;
  }

  function build() {
    mob = window.innerWidth <= 640;
    W = mob ? 360 : 720;
    H = mob ? 608 : 510;
    PX = mob ? 9 : 12;
    X0 = mob ? 96 : 104;
    RAILW = 16 * PX;
    ROWH = mob ? 34 : 32;
    RY0 = mob ? 108 : 100;
    SH = mob ? 13 : 15;

    svg = k.svgBox("精度梯隊：同一塊權重在 8 檔格式下的位預算——指數位給範圍，尾數位給精度，整數檔靠 scale 平移");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "8 檔精度格式的位佈局對比：選一行檢視它壞在哪");
    var ttl = svg.querySelector("title");
    if (ttl && ttl.parentNode) ttl.parentNode.removeChild(ttl);

    rown = [];
    panelG = k.S("g", {});
    var L = mob ? 12 : 14;

    /* 標題與說明 */
    if (mob) {
      T(L, 24, "每降一檔，丟掉的是範圍還是精度", 16.5, { fill: "var(--ink)", "font-weight": 700 });
      T(L, 45, "同一塊權重的位預算：指數位給範圍，尾數位給精度", 11.5, { fill: MUTE });
      T(L, 61, "整數檔沒有指數位，只能靠 scale 把網格挪到資料上", 11.5, { fill: MUTE });
      T(L, 77, "1 格 = 1 位；W/A 實心 = 已量化", 11.5, { fill: MUTE });
    } else {
      T(14, 29, "每降一檔，丟掉的是範圍還是精度", 18, { fill: "var(--ink)", "font-weight": 700 });
      T(14, 51, "同一塊權重的位預算：指數位給範圍，尾數位給精度；整數檔沒有指數位，只能靠 scale 把網格挪到資料上；W/A 實心 = 已量化", 12, { fill: MUTE });
    }

    /* 圖例 */
    var lg = [
      ["指數位：範圍", BLUE, "none"],
      ["尾數位：精度", MFILL, BLUE],
      ["定點：靠 scale", BROWNF, BROWN]
    ];
    var ly = mob ? 96 : 71, lx = mob ? [12, 118, 222] : [14, 168, 322], lsz = mob ? 11 : 11.5;
    lg.forEach(function (item, i) {
      var x = lx[i];
      box(x, ly - 9, 11, 11, item[1], item[2], { "stroke-width": 1 });
      T(x + 15, ly, item[0], lsz, { fill: MUTE });
    });

    /* 列頭（桌面才排得下；手機版把列含義寫進副標題） */
    if (!mob) {
      var hy = 88;
      T(L, hy, "格式", 10, { fill: MUTE });
      T(X0, hy, "位佈局（16 位預算，1 格 = 1 位）", 10, { fill: MUTE });
      T(302, hy, "位寬", 10, { fill: MUTE });
      T(344, hy, "範圍（2 的冪檔）", 10, { fill: MUTE });
      T(440, hy, "W A", 10, { fill: MUTE });
      T(486, hy, "scale 粒度", 10, { fill: MUTE });
    }

    RUNGS.forEach(function (r, i) {
      var y = RY0 + i * ROWH;
      var sy = y + (ROWH - SH) / 2;

      var bg = box(6, y + 1, W - 12, ROWH - 2, SELBG, "none", { opacity: 0, rx: 3 });
      var bar = box(6, y + 5, 3, ROWH - 10, BLUE, "none", { opacity: 0 });

      /* 16 位預算的虛軌：條沒佔滿的部分就是被砍掉的位 */
      box(X0, sy, RAILW, SH, "none", "var(--rule-soft)", { "stroke-width": 1, "stroke-dasharray": "2 3" });

      var sx = X0;
      sx = seg(sx, sy, 1, SFILL, "none", "S", MUTE, 7.5, 8);
      if (r.e > 0) sx = seg(sx, sy, r.e, BLUE, "none", "E", "#fff", 8.5);
      var nb = r.bits - 1 - r.e;
      if (r.kind === "fp") sx = seg(sx, sy, nb, MFILL, BLUE, "M", "var(--ink)", 9);
      else if (r.kind === "int") sx = seg(sx, sy, nb, BROWNF, BROWN, "定點", BROWN, 8.5);
      else sx = seg(sx, sy, nb, BROWNF, BROWN, "16 檔", BROWN, 8.5);

      var nameT = T(L, y + ROWH / 2 + 4.5, r.name, mob ? 11.5 : 12.5, { fill: "var(--ink)" });
      T(mob ? 246 : 302, y + ROWH / 2 + 4, r.bits + " 位", mob ? 11 : 11.5, { fill: MUTE });
      if (!mob) {
        T(344, y + ROWH / 2 + 4, r.e > 0 ? String(Math.pow(2, r.e)) : "靠 scale", 11.5,
          { fill: r.e > 0 ? "var(--ink)" : BROWN });
      }

      var gy = y + (ROWH - 13) / 2;
      var gx = mob ? 292 : 440;
      [["W", r.cover === "both" || r.cover === "w"], ["A", r.cover === "both"]].forEach(function (g, j) {
        var on = g[1];
        box(gx + j * 17, gy, 13, 13, on ? BLUE : "none", on ? BLUE : "var(--rule-strong)",
          { "stroke-width": 1, rx: 2 });
        T(gx + j * 17 + 6.5, gy + 10, g[0], 8, { "text-anchor": "middle", fill: on ? "#fff" : MUTE });
      });

      if (!mob) {
        T(486, y + ROWH / 2 + 4, r.scale, 11, { fill: r.cover === "grad" ? BROWN : MUTE });
      }

      var hit = box(6, y + 1, W - 12, ROWH - 2, "transparent", "none", { "stroke-width": 1.5, rx: 3 });
      hit.setAttribute("data-rung", r.id);
      hit.setAttribute("data-i", String(i));
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("aria-pressed", i === sel ? "true" : "false");
      hit.setAttribute("aria-label", r.name + "：" + r.bits + " 位，" +
        (r.e > 0 ? "指數 " + r.e + " 位、尾數 " + r.m + " 位" : "無指數位、定點") +
        "；" + r.scale);
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function (ev) { ev.preventDefault(); pick(i); });
      hit.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") { ev.preventDefault(); pick(i); }
        else if (ev.key === "ArrowDown" || ev.key === "ArrowRight") { ev.preventDefault(); pick((i + 1) % RUNGS.length); rown[(i + 1) % RUNGS.length].hit.focus(); }
        else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") { ev.preventDefault(); pick((i + RUNGS.length - 1) % RUNGS.length); rown[(i + RUNGS.length - 1) % RUNGS.length].hit.focus(); }
      });
      hit.addEventListener("focus", function () { focusKey = r.id; update(); });
      hit.addEventListener("blur", function () { if (focusKey === r.id) { focusKey = ""; update(); } });

      rown.push({ bg: bg, bar: bar, nameT: nameT, hit: hit, id: r.id });
    });

    hair(14, mob ? 392 : 372, W - 14, mob ? 392 : 372, "var(--rule-soft)", 1, null);

    svg.appendChild(panelG);
    k.show(svg);
    update();
  }

  function pick(i) {
    sel = Math.max(0, Math.min(RUNGS.length - 1, i));
    update();
  }

  function drawPanel(r) {
    panelG.innerHTML = "";
    var L = mob ? 12 : 14;

    if (mob) {
      T(L, 410, "選中：" + r.name + " · " + r.bits + " 位", 13, { fill: "var(--ink)", "font-weight": 700 }, panelG);

      var rowsM = [
        ["權重位元組 / BF16", bytesFrac(r.bits) + "×", "var(--ink)"],
        ["範圍（2^指數位）", r.e > 0 ? String(Math.pow(2, r.e)) + " 檔" : "1 檔", r.e > 0 ? "var(--ink)" : BROWN],
        ["最小相對間距", r.kind === "nf4" ? "16 檔非均勻" : "1/" + stepDen(r), "var(--ink)"]
      ];
      rowsM.forEach(function (m, i) {
        var y = 434 + i * 22;
        T(L, y, m[0], 11.5, { fill: MUTE }, panelG);
        T(348, y, m[1], 13, { fill: m[2], "font-weight": 700, "text-anchor": "end" }, panelG);
      });
      T(L, 500, "scale 粒度：" + r.scale, 11.5, { fill: r.e > 0 ? MUTE : BROWN }, panelG);

      var cov = wrap("覆蓋：" + coverText(r.cover), 334, 11.5);
      cov.forEach(function (s, i) { T(L, 522 + i * 16, s, 11.5, { fill: MUTE }, panelG); });

      var hurt = wrap("壞在哪：" + hurtsOf(r), 334, 11.5);
      hurt.forEach(function (s, i) { T(L, 562 + i * 16, s, 11.5, { fill: "var(--ink)" }, panelG); });
    } else {
      T(414, 396, "選中：" + r.name + " · " + r.bits + " 位", 13, { fill: "var(--ink)", "font-weight": 700 }, panelG);

      var rowsD = [
        ["權重位元組 / BF16", bytesFrac(r.bits) + "×",
          r.bits === 16 ? "與 bf16 同寬：權重位元組不省" : "權重位元組與 decode 讀取都按這個比例"],
        ["範圍（2^指數位）", r.e > 0 ? String(Math.pow(2, r.e)) + " 檔" : "1 檔",
          r.e > 0 ? (r.id === "bf16" ? "指數 8 位：與 fp32 同範圍" : "指數 " + r.e + " 位，每多 1 位範圍翻倍") : "沒有指數位：滿量程由 scale 決定"],
        ["最小相對間距", r.kind === "nf4" ? "16 檔" : "1/" + stepDen(r),
          r.kind === "nf4" ? "非均勻網格：按正態分佈取 16 個值" : (r.e > 0 ? "尾數 " + r.m + " 位：相鄰值的相對間距上限" : "滿量程的 1/" + stepDen(r) + "，滿量程由 scale 定")]
      ];
      rowsD.forEach(function (m, i) {
        var y = 398 + i * 26;
        T(14, y, m[0], 11.5, { fill: MUTE }, panelG);
        T(196, y, m[1], 16, { fill: m[2] === "1 檔" ? BROWN : "var(--ink)", "font-weight": 700, "text-anchor": "end" }, panelG);
        T(208, y, m[2], 10.5, { fill: MUTE }, panelG);
      });
      T(14, 474, "scale 粒度", 11.5, { fill: MUTE }, panelG);
      T(96, 474, r.scale, 11.5, { fill: r.e > 0 ? "var(--ink)" : BROWN }, panelG);

      var covD = wrap("覆蓋：" + coverText(r.cover), 286, 11.5);
      covD.forEach(function (s, i) { T(414, 418 + i * 16, s, 11.5, { fill: MUTE }, panelG); });

      var hurtD = wrap("壞在哪：" + hurtsOf(r), 286, 11.5);
      hurtD.forEach(function (s, i) { T(414, 458 + i * 16, s, 11.5, { fill: "var(--ink)" }, panelG); });
    }
  }

  function stats(r) {
    k.clearStats();
    k.addStat("權重位元組 / BF16", (r.bits / 16).toFixed(2) + "×（" + r.bits + "/16 位）");
    k.addStat("範圍 2^指數位", r.e > 0 ? "2^" + r.e + " = " + Math.pow(2, r.e) + " 個 2 的冪檔" : "0 位 → 靠 scale 平移");
    k.addStat("最小相對間距", r.kind === "nf4" ? "16 檔非均勻" : "1/" + stepDen(r));
    k.addStat("覆蓋", coverShort(r.cover));
  }

  function update() {
    var r = RUNGS[sel];
    rown.forEach(function (n, i) {
      var on = i === sel;
      n.bg.setAttribute("opacity", on ? "1" : "0");
      n.bar.setAttribute("opacity", on ? "1" : "0");
      n.nameT.style.fontWeight = on ? "700" : "400";
      n.nameT.style.fill = on ? "var(--ink)" : "var(--ink-soft, var(--ink-mute))";
      n.hit.setAttribute("aria-pressed", on ? "true" : "false");
      n.hit.style.stroke = focusKey === n.id ? BLUE : "none";
      n.hit.style.strokeDasharray = focusKey === n.id ? "3 2" : "none";
    });
    drawPanel(r);
    stats(r);
  }

  k.note.textContent = "條的長度就是位寬：16 位虛軌是被砍掉的預算，實心藍是給範圍的指數位，淺藍是給精度的尾數位。整數檔和 NF4 沒有指數位，只能靠 scale 把網格挪到資料上——粒度越細，一個離群通道能毀掉的範圍就越小。只壓權重省的是視訊記憶體和 decode 讀取位元組，壓啟用才能用上低精度 tensor core、提速 prefill。";

  build();
  window.addEventListener("resize", function () {
    var m = window.innerWidth <= 640;
    if (m !== mob) build();
  });
};
