/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Structured Output (format/constrained decoding, no side effects) vs Function Calling
 *   (control flow, call_id pairing, host semantic/ACL checks) + combined pipeline,
 *   grounded in knowledge/full/t3.json["t3q2"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "struct",
      shortM: "結構化輸出",
      shortD: "結構化輸出（純格式問題·無副作用）",
      nature: "輸出形狀約束（單輪 JSON Schema）",
      sideEffect: "無副作用（失敗可安全重試）",
      check: "約束解碼保語法 + 業務查列舉/日期/範圍",
      turns: "1 輪往返",
      warn: false,
      descD: "結構化輸出只管回覆形狀，靠約束解碼保證 JSON 語法天然合法，不執行外部動作；但 schema 過複雜可能降低表達品質。",
      descM1: "結構化輸出靠約束解碼保 JSON 語法合法，",
      descM2: "無外部副作用，但業務層仍須校驗範圍與列舉。"
    },
    {
      id: "func",
      shortM: "函式呼叫協議",
      shortD: "函式呼叫（控制流 + call_id 配對）",
      nature: "控制流請求（模型發起→宿主執行→回傳）",
      sideEffect: "寫工具會改外部狀態（讀工具無副作用）",
      check: "按 call_id 嚴格配對並行結果 + 宿主權限校驗",
      turns: "多輪往返（支援並行）",
      warn: false,
      descD: "函式呼叫是控制流：模型返回 tool_calls 陣列（含 id/名/參），宿主執行並帶同 id 回傳，配錯 id 會把 A 結果當 B 導致反結論。",
      descM1: "函式呼叫是控制流，須帶同 call_id 回傳結果；",
      descM2: "並行呼叫配錯 id 會讓模型在錯誤前提下推理。"
    },
    {
      id: "trap",
      shortM: "合法≠業務正確",
      shortD: "誤區：透過 JSON Schema 就直接執行寫操作",
      nature: "型別合法但值荒謬（如不存在的訂單號）",
      sideEffect: "高危：直接寫入髒資料且難以追溯",
      check: "宿主必須校驗資源存在性、權限與交叉欄位",
      turns: "直接執行將釀生產事故",
      warn: true,
      descD: "Schema 只保形狀不保含義！模型給出格式合法但根本不存在的訂單號或越權金額，跳過宿主語義與權限校驗就會寫髒資料。",
      descM1: "JSON Schema 只保欄位型別合法，不保業務正確！",
      descM2: "寫操作執行前宿主必須驗資源存在性與權限。"
    },
    {
      id: "combo",
      shortM: "二者組合最佳",
      shortD: "生產常態：先函式呼叫取數 → 再結構化定稿",
      nature: "兩階段協同（無需維護兩套提示詞）",
      sideEffect: "取數與定稿解耦，既能查數又能穩定入庫",
      check: "前半段走宿主校驗控制流，末輪走 Schema 定稿",
      turns: "先 N 輪取數 → 末輪結構化",
      warn: false,
      descD: "不必二選一：先用函式呼叫讓模型決定查哪些外部系統並驗權取數，最後一步用結構化輸出定稿入庫，各展所長。",
      descM1: "先用函式呼叫安全取數，末輪再用結構化定稿，",
      descM2: "兼得控制流能力與穩定可解析的入庫格式。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種模式（或 Tab + 方向鍵）：區分“輸出格式”與“控制流”，看 call_id 配對、宿主語義校驗與組合用法。";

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
    var H = mob ? 520 : 448;

    svg = k.svgBox("結構化輸出 vs 函式呼叫：格式約束與控制流協議對比");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "結構化輸出與函式呼叫語義及可靠性邊界對比互動圖");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "結構化輸出 vs 函式呼叫" : "結構化輸出（格式）vs 函式呼叫（控制流）：協議、校驗與組合（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種模式，看副作用、call_id 與業務校驗" : "點下方 4 種模式，區分約束解碼格式、多輪控制流配對與宿主語義/權限防線", 11.5, {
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
      // Top schematic flow strip
      var nodes = cur.id === "struct"
        ? ["模型約束解碼", "JSON Schema 校驗", "業務範圍/列舉校驗", "直接入庫/展示"]
        : (cur.id === "func"
          ? ["模型發 tool_calls[id]", "宿主語義+權限校驗", "執行外部讀寫工具", "帶同 id 回傳繼續"]
          : (cur.id === "trap"
            ? ["JSON 語法合法 ✓", "跳過宿主語義校驗 ✗", "不存在訂單號寫入!", "髒資料難追溯 ✗"]
            : ["輪 1：函式呼叫取數", "宿主驗權+同 id 回傳", "末輪：約束解碼定稿", "穩定 Schema 入庫 ✓"]));
      var nw = 148, ng = 22;
      nodes.forEach(function (nd, ni) {
        var nx = 28 + ni * (nw + ng), ny = pY + 22;
        var bad = cur.warn && ni >= 1;
        var nCol = bad ? BROWN : BP;
        S("rect", {
          x: nx, y: ny, width: nw, height: 48, rx: 5,
          fill: bad ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.08)",
          stroke: nCol, "stroke-width": 1.3, "stroke-dasharray": bad && ni === 1 ? "4 3" : "none"
        });
        T(nx + nw / 2, ny + 29, nd, 11.5, { "text-anchor": "middle", fill: nCol, "font-weight": "700" });
        if (ni < 3) {
          S("line", { x1: nx + nw + 3, y1: ny + 24, x2: nx + nw + ng - 5, y2: ny + 24, stroke: nCol, "stroke-width": 1.5 });
          S("polygon", { points: (nx + nw + ng - 3) + "," + (ny + 24) + " " + (nx + nw + ng - 9) + "," + (ny + 20) + " " + (nx + nw + ng - 9) + "," + (ny + 28), fill: nCol });
        }
      });

      // 3 structured comparison rows
      var specs = [
        { k: "核心定位", v: cur.nature },
        { k: "副作用與風險", v: cur.sideEffect },
        { k: "必做校驗防線", v: cur.check }
      ];
      specs.forEach(function (sp, si) {
        var sy = pY + 88 + si * 40;
        S("rect", { x: 28, y: sy, width: W - 56, height: 32, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: si === 2 ? mainCol : RULE });
        T(38, sy + 20, sp.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(142, sy + 20, sp.v, 12, { fill: si === 2 ? mainCol : INK, "font-weight": si === 2 ? "700" : "600" });
      });
    } else {
      T(26, pY + 21, cur.shortD.slice(0, 22), 12, { fill: mainCol, "font-weight": "700" });
      var mSpecs = [
        { k: "定位", v: cur.nature },
        { k: "副作用", v: cur.sideEffect },
        { k: "防線", v: cur.check },
        { k: "往返", v: cur.turns }
      ];
      mSpecs.forEach(function (sp, si) {
        var sy = pY + 34 + si * 54;
        S("rect", { x: 26, y: sy, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: si === 2 ? mainCol : RULE });
        T(34, sy + 18, sp.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, sy + 37, sp.v.slice(0, 24), 11.5, { fill: si === 2 ? mainCol : INK, "font-weight": "600" });
      });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "核心區分：結構化輸出解決“長什麼樣”，函式呼叫解決“做什麼並回傳繼續”", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "品質提示：複雜 schema 約束解碼可能損傷表達，可先自由生成再抽取欄位，或拆簡 schema。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "本質：一個是格式約束，一個是控制流", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "複雜 schema 可先自由生成再抽取，防壓低品質。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("協議語義與往返", cur.turns + " · " + cur.nature.split("（")[0]);
    k.addStat("副作用邊界", cur.sideEffect);
    k.addStat("宿主必做校驗", cur.check);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "結構化輸出保格式且無副作用，函式呼叫是帶 call_id 配對的控制流；JSON Schema 合法絕不等於業務正確，寫操作前宿主必須做語義與權限校驗。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
