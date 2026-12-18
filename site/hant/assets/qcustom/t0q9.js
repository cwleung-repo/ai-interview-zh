/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Mixture-of-Experts (MoE) 8-Expert Top-2 Sparse Routing showing Total Params (VRAM) vs
 *   Active Params (FLOPs), All-to-All cross-GPU communication bottleneck at small decode batches,
 *   and routing collapse / silent token dropping governance, grounded in knowledge/full/t0.json["t0q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var NUM_EXP = 8, TOP_K = 2;
  var MODES = [
    {
      id: "sparse",
      shortM: "稀疏啟用賬本",
      shortD: "總參決定視訊記憶體（8 專家），啟用參決定算力（Top-2）",
      loads: [2, 2, 2, 2, 2, 2, 2, 2], // balanced schematic tokens per expert
      activeMask: [0, 1, 0, 0, 0, 1, 0, 0], // current token hits E1 & E5
      comm: "單 token 僅算 2/8 專家 FFN，但視訊記憶體須裝全 8 專家",
      metric: "視訊記憶體 = 總引數 · 每 token FLOPs = 啟用引數",
      warn: false,
      descD: "MoE 讓更大容量不再等於更貴前向，但視訊記憶體必須裝下全部專家；切勿把總引數當成每 token 計算量，容量與成本要分開算。",
      descM1: "總引數決定視訊記憶體（裝全 8 專家），Top-2 決定算力；",
      descM2: "容量與每 token 計算量解耦，視訊記憶體成為新門檻。"
    },
    {
      id: "bigbatch",
      shortM: "大Batch吞吐優",
      shortD: "推理大 Batch：各專家矩陣乘填滿，權重攤薄",
      loads: [8, 7, 9, 8, 8, 7, 9, 8],
      activeMask: [1, 1, 1, 1, 1, 1, 1, 1],
      comm: "權重讀取被大量 token 攤薄，吞吐超越稠密模型",
      metric: "專家矩陣乘利用率高，All-to-All 佔比可控",
      warn: false,
      descD: "大 batch 時每個被選中的專家都能分到足夠多的 token 把矩陣乘填滿，權重讀頻寬被攤薄，MoE 吞吐優勢才真正兌現。",
      descM1: "大 batch 下各專家分到足夠 token 把矩陣乘填滿，",
      descM2: "權重讀取被攤薄，MoE 吞吐優勢才真正顯現。"
    },
    {
      id: "smallbatch",
      shortM: "小Batch通訊慢!",
      shortD: "Decode 小 Batch：All-to-All 通訊佔比飆升反變慢",
      loads: [1, 0, 0, 1, 0, 0, 0, 0],
      activeMask: [1, 0, 0, 1, 0, 0, 0, 0],
      comm: "跨卡 many-to-many All-to-All 固定開銷壓過省下的算力!",
      metric: "同啟用量下可能比稠密模型更慢（難排程根因）",
      warn: true,
      descD: "專家跨卡部署時 token 須經 All-to-All 傳送再傳回（量∝batch×hidden）；小 batch 固定通訊佔比高、權重攤不薄，反慢過稠密。",
      descM1: "專家並行需跨卡 All-to-All 收發，小 batch 固定開銷高，",
      descM2: "權重讀頻寬攤不薄，反可能慢過同啟用稠密模型！"
    },
    {
      id: "collapse",
      shortM: "路由塌縮/丟棄",
      shortD: "微調/訓練痛點：路由塌縮至 2 專家 + 靜默丟棄",
      loads: [14, 13, 1, 0, 1, 0, 1, 0],
      activeMask: [1, 1, 0, 0, 0, 0, 0, 0],
      comm: "容量溢位 token 被靜默丟棄/繞過；單分佈微調易塌縮",
      metric: "須自埋點監控“路由熵”與專家負載分佈（非總 loss）",
      warn: true,
      descD: "輔助負載均衡損失管訓練品質（權太大亦傷質），容量因子防尖峰但溢位會靜默丟棄 token；須自埋點盯路由熵防塌縮。",
      descM1: "輔助損失管均衡，容量因子防尖峰但會靜默丟 token；",
      descM2: "須自埋點監控路由熵與專家負載，比看總 loss 早預警。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種執行狀態（或 Tab + 方向鍵）：觀察 8 專家 Top-2 路由的負載分佈、All-to-All 通訊代價與路由塌縮風險。";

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

    svg = k.svgBox("MoE 混合專家：總參管視訊記憶體、啟用參管算力與 All-to-All 通訊");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "MoE 8 專家 Top-2 稀疏路由負載分佈與通訊代價互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var maxLoad = Math.max.apply(null, cur.loads);
    var totalTok = cur.loads.reduce(function (a, b) { return a + b; }, 0);
    var usedExp = cur.loads.filter(function (v) { return v > 0; }).length;
    btnEls = [];

    T(16, 24, mob ? "MoE：總參管視訊記憶體，啟用管算力" : "MoE（混合專家）：8 專家 Top-2 路由 × All-to-All 通訊 × 負載均衡（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種狀態，看 8 個專家負載與通訊開銷" : "點下方 4 種執行態（示意 8 專家 Top-2，啟用率 25%），看容量、通訊與路由熵變化", 11.5, {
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

    // 8-Expert Load Bar Chart with Capacity Factor ceiling line (Cap = 10 schematic)
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var cLeft = mob ? 38 : 48, cRight = W - 28;
    var cTop = pY + (mob ? 44 : 42), cBot = pY + (mob ? 150 : 148);
    var cH = cBot - cTop;
    var yMax = 15, capVal = 10;
    function yOf(v) { return cBot - (v / yMax) * cH; }

    T(28, pY + 22, mob ? "8 專家 Token 負載（虛線=容量上限 10）" : "8 個專家接收 Token 負載分佈（示意；虛線 = 單專家容量因子上限 10，超限靜默丟棄）", 11.5, {
      fill: INK, "font-weight": "700"
    });

    // Baseline & capacity dashed line
    S("line", { x1: cLeft, y1: cBot, x2: cRight, y2: cBot, stroke: INK, "stroke-width": 1.2 });
    var capY = yOf(capVal);
    S("line", { x1: cLeft, y1: capY, x2: cRight, y2: capY, stroke: BROWN, "stroke-width": 1.3, "stroke-dasharray": "5 3" });
    T(cLeft - 4, capY + 4, "10", 11.5, { "text-anchor": "end", fill: BROWN, "font-weight": "700" });
    T(cLeft - 4, cBot + 4, "0", 11.5, { "text-anchor": "end", fill: MUTE });

    var slotW = (cRight - cLeft) / NUM_EXP;
    var barW = Math.min(mob ? 24 : 46, slotW * 0.62);
    for (var ei = 0; ei < NUM_EXP; ei++) {
      var v = cur.loads[ei];
      var bx = cLeft + ei * slotW + (slotW - barW) / 2;
      var overCap = v > capVal;
      var active = cur.activeMask[ei] === 1;
      var col = overCap ? BROWN : (active ? BP : "rgba(100,116,139,0.35)");
      if (v > 0) {
        var by = yOf(Math.min(yMax, v));
        S("rect", { x: bx, y: by, width: barW, height: Math.max(3, cBot - by), rx: 3, fill: col, opacity: active || overCap ? "0.86" : "0.55" });
        T(bx + barW / 2, by - 5, String(v), 11.5, { "text-anchor": "middle", fill: overCap ? BROWN : (active ? BP : MUTE), "font-weight": "700" });
      }
      T(bx + barW / 2, cBot + 16, "E" + (ei + 1), 11.5, { "text-anchor": "middle", fill: overCap ? BROWN : INK, "font-weight": (active || overCap) ? "700" : "400" });
    }

    // Bottom info strip inside panel
    if (!mob) {
      T(28, pY + 188, "通訊與負載：" + cur.comm + "  ｜  " + cur.metric, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 194, "通訊：" + cur.comm.slice(0, 22), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 218, "規律：" + cur.metric.slice(0, 22), 11.5, { fill: INK });
      T(26, pY + 240, "活躍專家：" + usedExp + "/8（單 token 啟用 Top-2）", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前態：" + cur.shortD + "（本批命中 " + usedExp + "/8 專家，最高負載 " + maxLoad + "）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "選 k 權衡：常見 k=2 兼顧品質與通訊；k 越大算力、頻寬與 All-to-All 壓力同步上升，須按硬體實測。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "命中 " + usedExp + "/8 專家 · 峰值負載 " + maxLoad + "（上限 10）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "常見 Top-2 兼顧品質與 All-to-All 通訊壓力。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("單 Token 啟用比例", TOP_K + " / " + NUM_EXP + " 專家（25% 算力，100% 視訊記憶體）");
    k.addStat("本批專家命中 / 峰值", usedExp + "/8 專家 · 最高 " + maxLoad + "（上限 10，" + (maxLoad > capVal ? "存在溢位丟棄!" : "無溢位") + "）");
    k.addStat("核心瓶頸與監控", cur.metric);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "MoE 用總引數換容量（佔滿視訊記憶體）、用 Top-k 啟用引數省前向 FLOPs；但跨卡 All-to-All 通訊讓小 batch decode 易變慢，微調須自埋點盯路由熵防塌縮與靜默丟棄。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
