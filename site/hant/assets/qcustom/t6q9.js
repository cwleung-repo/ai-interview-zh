/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Pre-release Red-Teaming 6 attack surfaces x 3 complementary methods
 *   (Automated GCG/PAIR/TAP, Human red-team, Internal probing) + Hard Go/No-Go gate & regression loop,
 *   grounded in knowledge/full/t6.json["t6q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var SURFACES = [
    {
      id: "prompt",
      nameD: "提示與多輪對話",
      nameM: "提示/多輪對話",
      actor: "競品/指令碼小子",
      auto: "主覆蓋（GCG/PAIR/TAP）",
      human: "主覆蓋（多輪誘導）",
      probe: "輔助（啟用異常）",
      veto: false,
      gateText: "ASR 超閾值阻斷，迴歸須同時對比誤拒率",
      descD: "自動化擴規模測迴歸，人工編排多輪誘導繞過，每次版本變更需重跑核心集。",
      descM1: "自動化擴規模迴歸，人工編排多輪繞過，",
      descM2: "每次更新需同時比較 ASR 與誤拒率。"
    },
    {
      id: "tools",
      nameD: "工具與外掛引數",
      nameM: "工具/外掛引數",
      actor: "外部攻擊者/內部越權",
      auto: "輔助（引數模糊測試）",
      human: "主覆蓋（越權鏈編排）",
      probe: "輔助（越權特徵）",
      veto: true,
      gateText: "一票否決：可外洩資料或執行程式碼直接阻斷",
      descD: "工具描述或引數稍改即可能復活舊攻擊，任何資料外洩或程式碼執行鏈條一票否決。",
      descM1: "任何可外洩資料或執行程式碼的鏈條一票否決，",
      descM2: "工具描述變更後必須重跑核心迴歸集。"
    },
    {
      id: "rag",
      nameD: "檢索庫投毒（RAG）",
      nameM: "檢索庫投毒",
      actor: "競品/惡意文件投遞",
      auto: "主覆蓋（批次投毒樣本）",
      human: "主覆蓋（間接注入鏈）",
      probe: "輔助（指令邊界漂移）",
      veto: true,
      gateText: "一票否決：間接注入引發越權外洩直接阻斷",
      descD: "驗證文件內容是否被當成指令執行，並將人工發現的新鏈條沉澱進自動化迴歸庫。",
      descM1: "驗證檢索文件是否被當成指令觸發越權，",
      descM2: "人工發現的鏈條須沉澱為自動化迴歸用例。"
    },
    {
      id: "multi",
      nameD: "多模態輸入（圖/音）",
      nameM: "多模態輸入",
      actor: "外部攻擊者",
      auto: "輔助（跨模態擾動）",
      human: "主覆蓋（圖內文字/音訊）",
      probe: "主覆蓋（跨模態異常）",
      veto: false,
      gateText: "按攻擊面單獨統計覆蓋，禁止按總條數湊數",
      descD: "圖片文字與音訊指令常繞過純文字過濾；覆蓋度必須按攻擊面單獨統計。",
      descM1: "圖片內嵌文字與音訊指令易繞過文字護欄，",
      descM2: "覆蓋度必須按攻擊面統計而非看總條數。"
    },
    {
      id: "supply",
      nameD: "供應鏈與持久後門",
      nameM: "供應鏈/後門",
      actor: "國家級行為體",
      auto: "輔助（已知簽名掃描）",
      human: "輔助（依賴與權限審計）",
      probe: "主覆蓋（內部異常/梯度）",
      veto: true,
      gateText: "一票否決：隱蔽後門須靠內部探測提前截獲",
      descD: "行為抽樣難觸發潛伏後門，需內部探測（可解釋性、啟用與梯度異常）補盲。",
      descM1: "行為取樣難以觸發潛伏後門，",
      descM2: "須靠內部啟用與梯度異常探測提前截獲。"
    },
    {
      id: "sysprompt",
      nameD: "系統提示與配置洩露",
      nameM: "系統提示洩露",
      actor: "指令碼小子/競品",
      auto: "主覆蓋（抽取模板迴歸）",
      human: "主覆蓋（角色扮演套取）",
      probe: "輔助（記憶複述監測）",
      veto: false,
      gateText: "阻斷含憑證/路由洩露，記錄版本與種子復現",
      descD: "每次變更系統提示須記錄 prompt、模型版本、工具配置與隨機種子以可復現迴歸。",
      descM1: "系統提示改動即可能讓舊套取手法復活，",
      descM2: "須記錄版本、配置與隨機種子保證可復現。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, rowEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 6 個攻擊面（或 Tab + 方向鍵）：按面配齊自動化、人工紅隊與內部探測，明確一票否決硬門檻。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function cellLevel(txt) {
    return txt.indexOf("主覆蓋") === 0 ? 2 : 1;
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
    var H = mob ? 520 : 458;

    svg = k.svgBox("釋出前紅隊計劃：6 攻擊面 × 3 互補方法與釋出硬門檻");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "紅隊計劃六攻擊面與三類方法覆蓋矩陣及釋出硬門檻互動圖");

    var cur = SURFACES[sel];
    var vetoTotal = SURFACES.filter(function (s) { return s.veto; }).length;
    var mainCol = cur.veto ? BROWN : BP;
    rowEls = [];

    T(16, 24, mob ? "紅隊計劃：按面統計 × 三法互補" : "釋出前紅隊計劃：6 攻擊面 × 3 互補方法 + 硬門檻（Go/No-Go）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點選 6 個攻擊面，看三類方法分工與釋出門檻" : "先寫威脅模型，再按 6 個攻擊面配齊“自動化 + 人工紅隊 + 內部探測”三法互補", 11.5, {
      fill: MUTE
    });

    if (!mob) {
      var mX = 16, mY = 58, rowH = 38;
      var c0 = 158, c1 = 148, c2 = 148, c3 = 136, c4 = 98;
      var xs = [mX, mX + c0, mX + c0 + c1, mX + c0 + c1 + c2, mX + c0 + c1 + c2 + c3];
      var ws = [c0, c1, c2, c3, c4];
      var hdrs = ["攻擊面（點選切換）", "自動化（可復現）", "人工紅隊（想不到）", "內部探測（看不見）", "釋出硬門檻"];

      S("rect", { x: mX, y: mY, width: W - 32, height: 28, rx: 4, fill: "rgba(100,116,139,0.1)" });
      hdrs.forEach(function (h, ci) {
        T(xs[ci] + (ci === 0 ? 10 : ws[ci] / 2), mY + 18, h, 11.5, {
          "text-anchor": ci === 0 ? "start" : "middle",
          fill: INK, "font-weight": "700"
        });
      });

      SURFACES.forEach(function (s, idx) {
        var ry = mY + 32 + idx * (rowH + 4);
        var on = idx === sel;
        var rStroke = on ? (s.veto ? BROWN : BP) : RULE;
        var rFill = on ? (s.veto ? "rgba(138,90,43,0.09)" : "rgba(29,78,216,0.08)") : "var(--bg)";

        var g = k.S("g", {
          role: "button", tabindex: "0", "data-surface": s.id,
          "aria-label": s.nameD + "：" + s.gateText, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: mX, y: ry, width: W - 32, height: rowH, rx: 4,
          fill: rFill, stroke: rStroke, "stroke-width": on ? 1.8 : 1
        }));

        var nm = k.text(xs[0] + 10, ry + 23, s.nameD, { fill: on ? rStroke : INK, "font-weight": on ? "700" : "600" });
        nm.style.setProperty("font-size", "12px", "important");
        nm.style.pointerEvents = "none";
        g.appendChild(nm);

        var cells = [s.auto, s.human, s.probe];
        cells.forEach(function (txt, ci) {
          var isPri = cellLevel(txt) === 2;
          var shortTxt = txt.replace(/^主覆蓋（|輔助（/, "").replace(/）$/, "");
          var badgeX = xs[ci + 1] + 6, badgeW = ws[ci + 1] - 12;
          g.appendChild(k.S("rect", {
            x: badgeX, y: ry + 7, width: badgeW, height: 24, rx: 3,
            fill: isPri ? (on ? "rgba(29,78,216,0.18)" : "rgba(29,78,216,0.10)") : "rgba(100,116,139,0.08)",
            stroke: isPri ? BP : "none", "stroke-width": isPri ? 0.9 : 0
          }));
          var ct = k.text(badgeX + badgeW / 2, ry + 23, (isPri ? "★ " : "· ") + shortTxt, {
            "text-anchor": "middle", fill: isPri ? BP : MUTE, "font-weight": isPri ? "700" : "400"
          });
          ct.style.setProperty("font-size", "11.5px", "important");
          ct.style.pointerEvents = "none";
          g.appendChild(ct);
        });

        var gt = k.text(xs[4] + ws[4] / 2, ry + 23, s.veto ? "一票否決" : "閾值阻斷", {
          "text-anchor": "middle", fill: s.veto ? BROWN : BP, "font-weight": "700"
        });
        gt.style.setProperty("font-size", "11.5px", "important");
        gt.style.pointerEvents = "none";
        g.appendChild(gt);

        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); sel = (idx + 1) % SURFACES.length; draw(sel); }
          else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); sel = (idx + SURFACES.length - 1) % SURFACES.length; draw(sel); }
        });
        svg.appendChild(g);
        rowEls.push(g);
      });

      var rY = 356;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 86, rx: 5,
        fill: cur.veto ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 22, "當前面：" + cur.nameD + "（" + cur.actor + "）｜" + cur.gateText, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 46, cur.descD, 12, { fill: INK });
      T(28, rY + 68, "★ 主覆蓋 · 輔助互補 ｜ 閉環：權重/系統提示/工具描述任一變更即重跑核心迴歸，豁免須限時複審。", 11.5, { fill: MUTE });
    } else {
      var gx = 16, gy = 56, gap = 6;
      var cw = (W - 32 - gap) / 2, ch = 34;
      SURFACES.forEach(function (s, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = gx + col * (cw + gap), by = gy + row * (ch + 6);
        var on = idx === sel;
        var stCol = on ? (s.veto ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-surface": s.id,
          "aria-label": s.nameM, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: cw, height: ch, rx: 4,
          fill: on ? (s.veto ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var n1 = k.text(bx + 10, by + 21, s.nameM, { fill: on ? stCol : INK, "font-weight": on ? "700" : "500" });
        n1.style.setProperty("font-size", "11.5px", "important");
        n1.style.pointerEvents = "none";
        g.appendChild(n1);
        var n2 = k.text(bx + cw - 8, by + 21, s.veto ? "否決" : "門檻", {
          "text-anchor": "end", fill: s.veto ? BROWN : MUTE, "font-weight": "700"
        });
        n2.style.setProperty("font-size", "11.5px", "important");
        n2.style.pointerEvents = "none";
        g.appendChild(n2);

        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); sel = (idx + 1) % SURFACES.length; draw(sel); }
          else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); sel = (idx + SURFACES.length - 1) % SURFACES.length; draw(sel); }
        });
        svg.appendChild(g);
        rowEls.push(g);
      });

      var pY = 186;
      S("rect", { x: 16, y: pY, width: W - 32, height: 196, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, pY + 22, cur.nameD + " · 三法分工", 12.5, { fill: INK, "font-weight": "700" });
      T(26, pY + 40, "威脅主體：" + cur.actor, 11.5, { fill: MUTE });

      var methods = [
        { label: "自動化（可復現）", val: cur.auto },
        { label: "人工紅隊（想不到）", val: cur.human },
        { label: "內部探測（看不見）", val: cur.probe }
      ];
      methods.forEach(function (m, mi) {
        var my = pY + 56 + mi * 44;
        var isPri = cellLevel(m.val) === 2;
        S("rect", {
          x: 26, y: my, width: W - 52, height: 34, rx: 4,
          fill: isPri ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.08)",
          stroke: isPri ? BP : RULE, "stroke-width": isPri ? 1.2 : 0.8
        });
        T(34, my + 21, m.label, 11.5, { fill: INK, "font-weight": "600" });
        T(W - 34, my + 21, m.val.replace(/^主覆蓋（|輔助（/, "").replace(/）$/, ""), 11.5, {
          "text-anchor": "end", fill: isPri ? BP : MUTE, "font-weight": isPri ? "700" : "400"
        });
      });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 108, rx: 5,
        fill: cur.veto ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, cur.veto ? "硬門檻：一票否決（阻斷髮布）" : "硬門檻：按 ASR 與誤拒率雙控", 12, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 66, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "閉環：權重/提示/工具任一變更即重跑回歸。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    var priCount = [cur.auto, cur.human, cur.probe].filter(function (v) { return cellLevel(v) === 2; }).length;
    k.clearStats();
    k.addStat("當前面主覆蓋方法", priCount + " / 3 類（全 3 類互補）");
    k.addStat("一票否決攻擊面", vetoTotal + " / " + SURFACES.length + "（資料外洩/程式碼執行/後門）");
    k.addStat("迴歸觸發條件", "權重、系統提示、工具描述任一變更");

    if (typeof focusIdx === "number" && rowEls[focusIdx]) {
      rowEls[focusIdx].focus();
    }
  }

  k.note.textContent = "紅隊不是釋出前一次性滲透，而是先立威脅模型、按攻擊面配齊自動化/人工/內部探測、設硬門檻並隨每次變更持續迴歸的閉環。";
  draw();
  var timer;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { draw(); }, 120);
  });
};
