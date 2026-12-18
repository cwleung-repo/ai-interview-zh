/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Tool-Call vs Direct-Answer Decision Matrix by data nature (Time-sensitive, Private/Exact,
 *   Common-sense, Ambiguous boundary) tracking Under-calling vs Over-calling error rates separately,
 *   grounded in knowledge/full/t3.json["t3q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var QUERIES = [
    {
      id: "fresh",
      shortM: "時效性資料",
      shortD: "時效性資料（價格 / 庫存 / 天氣）",
      sample: "“SKU-882 現在還有庫存嗎？今日售價多少？”",
      shouldCall: true,
      route: "強制先調工具（禁止憑引數記憶直答）",
      errType: "漏呼叫風險（答出過期假數字）",
      fix: "系統提示硬規則 + 工具觸發詞 + 強要求標來源",
      warn: true,
      descD: "判斷依據不是題難不難而是資料性質：涉及價格、庫存、天氣等時效資訊必須強制先查，不能“先直答錯了再補查”。",
      descM1: "價格、庫存、天氣等時效資料必須強制先查工具，",
      descM2: "不能為了省平均延遲而先憑引數記憶盲答。"
    },
    {
      id: "private",
      shortM: "私有/精確資料",
      shortD: "私有資料 / 精確型號與條款編號",
      sample: "“幫我查訂單 #90421 的退款進度與合同第 4.2 條”",
      shouldCall: true,
      route: "強制先調工具（無來源直接判不合格）",
      errType: "漏呼叫風險（編造使用者訂單或條款）",
      fix: "清單硬規則（金額/賬戶/編號必查）+ 來源硬門禁",
      warn: true,
      descD: "私有訂單、內部文件與精確型號絕不在預訓練引數裡；讓“無來源直接判不合格”使漏呼叫的代價對模型可見。",
      descM1: "私有訂單、內部文件與精確編號必須調工具，",
      descM2: "要求答案必標來源，讓不呼叫的代價顯性可見。"
    },
    {
      id: "common",
      shortM: "常識/定義寫作",
      shortD: "常識 / 概念定義 / 潤色寫作",
      sample: "“用三句話解釋 HTTP 冪等性是什麼”",
      shouldCall: false,
      route: "直接回答（壓住過度呼叫與無效延遲）",
      errType: "過度呼叫風險（一句常識查三次撞延遲預算）",
      fix: "反向直答清單 + 工具描述寫清“不適用” + 複用已查結果",
      warn: false,
      descD: "同時寫清“可直接回答”的反向清單與工具不適用範圍，否則模型會把每句常識都送進檢索，高頻場景瞬間撞延遲預算。",
      descM1: "常識與寫作題應直接回答，寫清反向清單，",
      descM2: "並單獨盯過度呼叫率，避免簡單題連查三次。"
    },
    {
      id: "border",
      shortM: "模糊邊界對齊",
      shortD: "模糊邊界（同一問題時調時不調）",
      sample: "“今年這款標準支援的最大併發上限是多少？”",
      shouldCall: true,
      route: "可執行清單 + few-shot 固定走同一路徑",
      errType: "邊界遊移（提示與工具描述衝突時模型聽描述!）",
      fix: "系統提示與工具描述同步改 + 二分類集分桶測兩類錯誤",
      warn: true,
      descD: "提示與工具描述衝突時模型常聽描述，必須兩邊同步改並用一致 few-shot 固定邊界；二分類評估須分開報過度/漏調率。",
      descM1: "提示與工具描述衝突時模型往往聽描述，須同步改；",
      descM2: "用二分類集分別盯過度呼叫率與漏呼叫率防抵消。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 類問題性質（或 Tab + 方向鍵）：決定調工具還是直答看資料性質，評估必須分開統計“漏呼叫”與“過度呼叫”。";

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

    svg = k.svgBox("工具呼叫決策：按資料性質分流與過度/漏調雙指標");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "何時呼叫工具與直接回答決策矩陣互動圖");

    var cur = QUERIES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "調工具 vs 直答：看資料性質" : "工具呼叫決策：按 4 類資料性質設硬規則 + 分開統計漏調與過度呼叫", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 類問題，看應走路徑與對應修法" : "點下方 4 類問題，看為什麼不能“等模型自己感覺”，以及總準確率為何會掩蓋方向性偏差", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      QUERIES.forEach(function (q, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-q": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      QUERIES.forEach(function (q, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-q": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 24, "示例提問：" + cur.sample, 12, { fill: INK, "font-weight": "700" });

      // 2x2 Decision Confusion Matrix on Left + Actionable Fix on Right
      var mx = 28, my = pY + 42, mw = 310, mh = 152;
      S("rect", { x: mx, y: my, width: mw, height: mh, rx: 5, fill: "rgba(100,116,139,0.05)", stroke: RULE });
      T(mx + 12, my + 22, "二分類評測矩陣（切勿合併成一個總準確率）", 11.5, { fill: MUTE, "font-weight": "600" });

      var cells = [
        { x: mx + 12, y: my + 36, t: "該調且已調 ✓", s: "正確檢索/取數", on: cur.shouldCall, bad: false },
        { x: mx + 160, y: my + 36, t: "該調卻直答 ✗", s: "漏呼叫（編造高危）", on: cur.shouldCall, bad: true },
        { x: mx + 12, y: my + 92, t: "不該調卻調 ✗", s: "過度呼叫（燒延遲）", on: !cur.shouldCall, bad: true },
        { x: mx + 160, y: my + 92, t: "不該調且直答 ✓", s: "高效直答省成本", on: !cur.shouldCall, bad: false }
      ];
      cells.forEach(function (cl) {
        var cCol = cl.on ? (cl.bad ? BROWN : BP) : RULE;
        S("rect", {
          x: cl.x, y: cl.y, width: 138, height: 46, rx: 4,
          fill: cl.on ? (cl.bad ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: cCol, "stroke-width": cl.on ? 1.5 : 0.9
        });
        T(cl.x + 69, cl.y + 19, cl.t, 11.5, { "text-anchor": "middle", fill: cl.on ? cCol : MUTE, "font-weight": cl.on ? "700" : "400" });
        T(cl.x + 69, cl.y + 37, cl.s, 11.5, { "text-anchor": "middle", fill: cl.on ? INK : MUTE });
      });

      // Right decision details
      var rx = 354, rw = W - 28 - rx;
      var details = [
        { k: "目標路徑", v: cur.route, hi: true },
        { k: "主要錯判風險", v: cur.errType, hi: false },
        { k: "工程調優手段", v: cur.fix, hi: true }
      ];
      details.forEach(function (d, di) {
        var dy = pY + 42 + di * 52;
        S("rect", { x: rx, y: dy, width: rw, height: 44, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: d.hi ? mainCol : RULE });
        T(rx + 10, dy + 17, d.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(rx + 10, dy + 35, d.v, 11.5, { fill: d.hi ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "例：" + cur.sample.slice(0, 21), 11.5, { fill: INK, "font-weight": "700" });
      var mDetails = [
        { k: "目標決策", v: cur.shouldCall ? "必須調工具 ✓" : "直接回答 ✓" },
        { k: "路由規則", v: cur.route },
        { k: "主要錯判", v: cur.errType },
        { k: "調優修法", v: cur.fix }
      ];
      mDetails.forEach(function (d, di) {
        var dy = pY + 34 + di * 54;
        S("rect", { x: 26, y: dy, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: di === 0 || di === 3 ? mainCol : RULE });
        T(34, dy + 18, d.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, dy + 37, d.v.slice(0, 24), 11.5, { fill: di === 0 || di === 3 ? mainCol : INK, "font-weight": "700" });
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
      T(28, rY + 23, "決策核心：" + (cur.shouldCall ? "該調工具（防漏呼叫）" : "直接回答（壓過度呼叫）") + " ｜ 兩類錯誤修法相反，不可混調", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：只看總準確率會掩蓋過度呼叫與漏呼叫此消彼長；每次改提示或工具描述後須重跑二分類四桶集。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "結論：" + (cur.shouldCall ? "強制先查工具" : "直接回答防過度呼叫"), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "切勿只看總準確率，須分開盯過度/漏調率。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("應走路徑", cur.shouldCall ? "強制呼叫工具" : "直接回答");
    k.addStat("重點監控錯誤", cur.errType);
    k.addStat("對應修法", cur.fix);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "何時調工具取決於資料性質（時效/私有/精確必查，常識直答），不能靠模型臨場猜；須同步對齊系統提示與工具描述，並用二分類集分開評估漏呼叫與過度呼叫。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
