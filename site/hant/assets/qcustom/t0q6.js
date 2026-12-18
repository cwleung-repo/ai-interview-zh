/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RoPE (Rotary Position Embedding) dual-frequency 2D rotation phase dials (High-freq pair for
 *   local order vs Low-freq pair for long-range distance) + relative dot-product property R(m)^T R(n)=R(n-m)
 *   across in-context, naive extrapolation, PI compression, and Base-theta / YaRN band scaling,
 *   grounded in knowledge/full/t0.json["t0q6"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "inlen",
      shortM: "訓練長度內",
      shortD: "訓練區間內：高頻管區域性 + 低頻管長距",
      hiAngle: 120, loAngle: 35, // degrees on phase dials (schematic)
      hiStatus: "角度清晰（分辨相鄰 token）",
      loStatus: "單調慢轉（分辨長距偏移）",
      extrap: "R(m)ᵀR(n) = R(n−m) 精確相對性",
      warn: false,
      descD: "RoPE 無額外引數，把每對維度做旋轉使內積只剩位置差 n−m；高頻快轉保區域性順序，低頻慢轉保長距離。",
      descM1: "RoPE 旋轉 q/k 使內積僅依賴相對距離 n−m，",
      descM2: "高頻維度快轉管區域性，低頻維度慢轉管長距。"
    },
    {
      id: "naive",
      shortM: "直接超長外推!",
      shortD: "直接外推（只改 max_pos 不配 rope_scaling）",
      hiAngle: 315, loAngle: 245,
      hiStatus: "高頻先入未見角度→區域性亂!",
      loStatus: "分數分佈漂移→復讀/跑題",
      extrap: "配置能載入，一超訓練長度立刻崩壞!",
      warn: true,
      descD: "只改 max_position_embeddings 不配 rope_scaling 會讓高頻先進入未見角度、分數漂移，表現為復讀、跑題或漏指令。",
      descM1: "只改 max_pos 不配 scaling 會進入未見旋轉角，",
      descM2: "高頻維度先亂，模型出現復讀、跑題與漏指令。"
    },
    {
      id: "pi",
      shortM: "位置插值 PI",
      shortD: "線性位置插值（PI）：壓回訓練區間但擠扁高頻",
      hiAngle: 40, loAngle: 18,
      hiStatus: "高頻被等比壓縮→區域性辨識下降",
      loStatus: "低頻留在訓練區（無未見角）",
      extrap: "緩解崩潰，代價是近鄰解析度受損",
      warn: true,
      descD: "線性插值把超長位置等比壓回訓練區間，避免了未見角度，但把負責區域性順序的高頻也一起壓扁，犧牲了近鄰分辨力。",
      descM1: "位置插值把超長位置等比壓回訓練範圍，",
      descM2: "代價是高頻區域性順序解析度被同步壓縮。"
    },
    {
      id: "yarn",
      shortM: "調大Base / YaRN",
      shortD: "調大 Base(θ) 或 YaRN 分頻段插值 + 溫度補償",
      hiAngle: 115, loAngle: 28,
      hiStatus: "保留高頻區域性（少插或不插）",
      loStatus: "拉長低頻週期 + 溫度補償",
      extrap: "兼顧長距外推與區域性細節（訓推須同參!）",
      warn: false,
      descD: "調大 base(θ) 拉長低頻週期，YaRN 進一步分頻段插值並加溫度補償；訓推 base/scaling 必須一致，字首快取須對齊偏移。",
      descM1: "調大 base(θ) 拉長低頻，YaRN 分頻插值保高頻；",
      descM2: "訓推 base/scaling 須一致，字首快取須對齊位置。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // start on Base-theta / YaRN
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種長度狀態（或 Tab + 方向鍵）：對比 RoPE 高頻區域性旋轉與低頻長距旋轉在外推時的表現。";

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

  function drawDial(cx, cy, r, deg, title, subTxt, col, unseen) {
    S("circle", { cx: cx, cy: cy, r: r, fill: unseen ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.06)", stroke: col, "stroke-width": 1.4 });
    // Reference 0-deg axis (m=0)
    S("line", { x1: cx, y1: cy, x2: cx + r - 4, y2: cy, stroke: MUTE, "stroke-width": 1, "stroke-dasharray": "3 2" });
    // Rotated vector at deg
    var rad = (-deg * Math.PI) / 180;
    var ex = cx + (r - 6) * Math.cos(rad);
    var ey = cy + (r - 6) * Math.sin(rad);
    S("line", { x1: cx, y1: cy, x2: ex, y2: ey, stroke: col, "stroke-width": 2.2 });
    S("circle", { cx: ex, cy: ey, r: 3.5, fill: col });
    S("circle", { cx: cx, cy: cy, r: 2.5, fill: INK });
    T(cx, cy - r - 10, title, 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
    T(cx, cy + r + 18, subTxt, 11.5, { "text-anchor": "middle", fill: col, "font-weight": "600" });
  }

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;

    svg = k.svgBox("RoPE 旋轉位置編碼：高低頻分工與長度外推機制");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RoPE 高低頻二維旋轉相量與長度外推機制互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "RoPE：高低頻分工與長度外推" : "RoPE 旋轉位置編碼：R(m)ᵀR(n)=R(n−m) 相對性與高低頻外推（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 狀態，看高頻區域性與低頻長距旋轉角" : "點下方 4 種長度狀態，觀察高頻維度（區域性順序）與低頻維度（長距偏移）的相角變化", 11.5, {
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
      // Left two phase dials: High-freq vs Low-freq
      drawDial(124, pY + 108, 48, cur.hiAngle, "高頻維度對（區域性順序）", "Δθ=" + cur.hiAngle + "°", cur.warn ? BROWN : BP, cur.warn);
      drawDial(286, pY + 108, 48, cur.loAngle, "低頻維度對（長距偏移）", "Δθ=" + cur.loAngle + "°", cur.id === "naive" ? BROWN : BP, cur.id === "naive");

      S("line", { x1: 378, y1: pY + 16, x2: 378, y2: pY + pH - 16, stroke: RULE, "stroke-width": 1 });

      // Right 3 status rows
      var rx = 392, rw = W - 28 - rx;
      T(rx, pY + 24, cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "高頻區域性表現", v: cur.hiStatus },
        { k: "低頻長距表現", v: cur.loStatus },
        { k: "外推與工程性", v: cur.extrap }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 42 + ri * 54;
        S("rect", { x: rx, y: ry, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 2 ? mainCol : RULE });
        T(rx + 10, ry + 17, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, ry + 35, r.v, 11.5, { fill: ri === 2 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      // Mobile: Dual small dials on top + 2 compact status boxes below
      drawDial(104, pY + 68, 34, cur.hiAngle, "高頻(區域性)", "Δθ=" + cur.hiAngle + "°", cur.warn ? BROWN : BP, cur.warn);
      drawDial(256, pY + 68, 34, cur.loAngle, "低頻(長距)", "Δθ=" + cur.loAngle + "°", cur.id === "naive" ? BROWN : BP, cur.id === "naive");

      S("rect", { x: 26, y: pY + 138, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(34, pY + 156, "高頻：" + cur.hiStatus.slice(0, 20), 11.5, { fill: INK, "font-weight": "600" });
      T(34, pY + 176, "低頻：" + cur.loStatus.slice(0, 20), 11.5, { fill: MUTE });

      S("rect", { x: 26, y: pY + 194, width: W - 52, height: 48, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol });
      T(34, pY + 213, "外推表現：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 233, cur.extrap.slice(0, 23), 11.5, { fill: mainCol, "font-weight": "700" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "核心區分：RoPE 無可學引數且不是加到 embedding 上，而是旋轉 q/k 相容 KV cache（不相容線性注意力）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "對比 ALiBi：ALiBi 加線性距離懲罰天然單調外推，但強行壓制長距離資訊；字首快取複用須保位置偏移一致。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "性質：旋轉 q/k 無額外引數，相容 KV Cache", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "字首快取塊須對應相同位置偏移，否則 KV 錯位。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("高頻區域性維度狀態", cur.hiStatus);
    k.addStat("低頻長距維度狀態", cur.loStatus);
    k.addStat("相對位置與外推", cur.extrap);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "自注意力本身置換等變，RoPE 用無參旋轉矩陣讓點積僅依賴相對距離 n−m；高頻管區域性、低頻管長距，外推須調大 base(θ) 或做 YaRN 分頻插值並保訓推配置一致。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
