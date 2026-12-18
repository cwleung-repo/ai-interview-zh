/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: MHA -> GQA -> MQA head-grouping map (8 Q heads -> H_kv KV heads) with exact parameter
 *   and KV-cache memory formulas, plus repeat_interleave vs repeat ordering bug callout,
 *   grounded in knowledge/full/t9.json["t9q1"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q1"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Concrete model constants: H = 8 Q heads, d = 4096 (dh = 512)
  var H_Q = 8, D = 4096, DH = 512;
  var MODES = [
    {
      id: "mha",
      shortM: "MHA (8:8)",
      shortD: "MHA：8 Q 頭對 8 KV 頭（G=1）",
      hkv: 8,
      orderNote: "每頭獨立 K/V，無需分組對齊",
      warn: false,
      descD: "MHA 中 Q/K/V/O 引數各佔 d²（共 4d²），每步 decode 需讀取全部 8 份 KV 快取，視訊記憶體頻寬壓力最大。",
      descM1: "Q/K/V/O 引數共 4d²，decode 每步讀滿 8 份 KV，",
      descM2: "長上下文下視訊記憶體頻寬成為主要瓶頸。"
    },
    {
      id: "gqa4",
      shortM: "GQA-4 (8:4)",
      shortD: "GQA：8 Q 頭對 4 KV 頭（G=2）",
      hkv: 4,
      orderNote: "repeat_interleave(2) → [k0,k0,k1,k1,k2,k2,k3,k3]",
      warn: false,
      descD: "Q 仍是 8 個頭、輸出維度不變，僅將 K/V 減半為 4 份；KV 讀頻寬減半，精度幾乎不掉。",
      descM1: "Q 頭數不變，僅把 KV 投影減半至 4 頭，",
      descM2: "KV 快取與 decode 讀 KV 位元組直接省 50%。"
    },
    {
      id: "gqa2",
      shortM: "GQA-2 (8:2)",
      shortD: "GQA：8 Q 頭對 2 KV 頭（G=4）",
      hkv: 2,
      orderNote: "repeat_interleave(4) → [k0,k0,k0,k0,k1,k1,k1,k1]",
      warn: false,
      descD: "每 4 個 Q 頭共享 1 份 KV（KV 省 75%）；推理用 stride 檢視或 enable_gqa=True，避免真 repeat 複製視訊記憶體。",
      descM1: "每 4 個 Q 頭共享 1 份 KV，快取直降 75%，",
      descM2: "實務用 stride 檢視或 enable_gqa=True 免複製。"
    },
    {
      id: "mqa",
      shortM: "MQA (8:1)",
      shortD: "MQA 極端：8 Q 頭共享 1 KV 頭（G=8）",
      hkv: 1,
      orderNote: "所有 Q 頭共看 1 份 k0（快取最省但品質損最大）",
      warn: true,
      descD: "MQA 是 H_kv=1 的極端：KV 快取省 87.5%，但表達受限、品質損失最大；注意權重讀取固定，端到端加速看 KV 佔比。",
      descM1: "MQA 是 H_kv=1 的極端，省 87.5% KV 快取，",
      descM2: "但品質損失最大，生產多取 GQA 折中。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on GQA-2 (8:2)
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種頭分組配比（或 Tab + 方向鍵）：觀察 8 個 Q 頭如何按組對映到 H_kv 個 KV 頭，及引數與 KV 快取縮減。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("MHA / GQA / MQA 頭分組對映與 KV 快取縮減");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "MHA、GQA 與 MQA 多頭分組對映和 KV 快取比例互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var G = H_Q / cur.hkv;
    var kvPct = Math.round((cur.hkv / H_Q) * 1000) / 10;
    // Exact projection params in millions: 2*d^2 + 2*d*H_kv*dh
    var paramsM = Math.round(((2 * D * D + 2 * D * cur.hkv * DH) / 1e6) * 10) / 10;
    var mhaParamsM = Math.round(((4 * D * D) / 1e6) * 10) / 10;
    btnEls = [];

    T(16, 24, mob ? "MHA → GQA → MQA 頭分組對映" : "多頭注意力拆維與 GQA 改寫：Q 保持 H 頭，僅 K/V 按組共享", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "常量：H=8, d=4096 (dh=512)，點切換 H_kv" : "公開常量：H=8, d=4096 (dh=512)；點下方 4 檔 H_kv，對比對映分組、引數量與 KV 快取", 11.5, {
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

    // Head Grouping Visual Panel
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var padX = mob ? 24 : 36;
    var usableW = W - padX * 2;
    var qSlotW = usableW / H_Q;
    var kvSlotW = usableW / cur.hkv;
    var qY = pY + (mob ? 38 : 36);
    var kvY = pY + (mob ? 122 : 114);

    T(padX, pY + 21, mob ? "Q(H=8 維度不變) → KV(H_kv=" + cur.hkv + ", G=" + G + ")" : "Q 頭（始終 H=8，輸出維度不變） → KV 頭（H_kv=" + cur.hkv + "，每組 G=" + G + "）", 11.5, { fill: INK, "font-weight": "700" });

    // Connecting lines first
    for (var qi = 0; qi < H_Q; qi++) {
      var kvi = Math.floor(qi / G);
      var qx = padX + qi * qSlotW + qSlotW / 2;
      var kvx = padX + kvi * kvSlotW + kvSlotW / 2;
      var grpCol = (kvi % 2 === 0) ? BP : BROWN;
      S("line", { x1: qx, y1: qY + 28, x2: kvx, y2: kvY, stroke: grpCol, "stroke-width": 1.5, opacity: "0.75" });
    }

    // Draw 8 Q heads
    for (var qj = 0; qj < H_Q; qj++) {
      var kGroup = Math.floor(qj / G);
      var qCol = (kGroup % 2 === 0) ? BP : BROWN;
      var qBoxX = padX + qj * qSlotW + 3;
      var qBoxW = qSlotW - 6;
      S("rect", {
        x: qBoxX, y: qY, width: qBoxW, height: 28, rx: 4,
        fill: (kGroup % 2 === 0) ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.10)",
        stroke: qCol, "stroke-width": 1.2
      });
      T(qBoxX + qBoxW / 2, qY + 18, "Q" + qj, 11.5, { "text-anchor": "middle", fill: qCol, "font-weight": "700" });
    }

    // Draw H_kv KV heads
    for (var ki = 0; ki < cur.hkv; ki++) {
      var kCol = (ki % 2 === 0) ? BP : BROWN;
      var kBoxW = Math.min(mob ? 72 : 120, kvSlotW - 8);
      var kBoxX = padX + ki * kvSlotW + (kvSlotW - kBoxW) / 2;
      S("rect", {
        x: kBoxX, y: kvY, width: kBoxW, height: 32, rx: 4,
        fill: (ki % 2 === 0) ? "rgba(29,78,216,0.18)" : "rgba(138,90,43,0.18)",
        stroke: kCol, "stroke-width": 1.5
      });
      T(kBoxX + kBoxW / 2, kvY + 20, "KV" + ki, 12, { "text-anchor": "middle", fill: kCol, "font-weight": "700" });
    }

    // Alignment rule & live KV bar inside panel bottom
    if (!mob) {
      S("rect", { x: 28, y: pY + 160, width: W - 56, height: 42, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 185, "分組對齊：" + cur.orderNote + "  ｜  錯用 repeat 會變 [k0,k1,k0,k1] 張冠李戴！", 11.5, {
        fill: mainCol, "font-weight": "700"
      });
    } else {
      T(24, pY + 182, "對齊：" + cur.orderNote.slice(0, 26), 11.5, { fill: mainCol, "font-weight": "700" });
      T(24, pY + 206, "KV 快取：" + kvPct + "%（引數 " + paramsM + "M / " + mhaParamsM + "M）", 11.5, { fill: INK, "font-weight": "600" });
      T(24, pY + 232, "錯用 repeat 會得 k0,k1,k0,k1 導致張冠李戴！", 11.5, { fill: BROWN });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "投影引數：" + paramsM + "M（MHA 為 " + mhaParamsM + "M）｜ KV 快取佔用：" + kvPct + "%（省 " + (100 - kvPct) + "%）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "實現避坑：真 repeat 會複製視訊記憶體；SDPA 開 enable_gqa=True 免複製，且須確保 H 整除 H_kv、dh 為 8 倍數。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "KV 省 " + (100 - kvPct) + "% ｜ 引數 " + paramsM + "M", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "SDPA 用 enable_gqa=True 免複製，dh 須為 8 倍數。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("KV 快取佔比（相對 MHA）", kvPct + "%（節省 " + (100 - kvPct) + "% KV 讀頻寬）");
    k.addStat("Q/K/V/O 投影引數量", paramsM + "M（2d²+2d·H_kv·dh，d=4096）");
    k.addStat("頭分組對齊規則", "每組 G=" + G + "，用 repeat_interleave 而非 repeat");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "GQA 只縮減 K/V 頭數而保持 Q 頭數與輸出維不變，核心收益是減少 decode 期的 KV 視訊記憶體頻寬讀取；程式碼實現須用 repeat_interleave 對齊分組或開啟 SDPA enable_gqa=True。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
