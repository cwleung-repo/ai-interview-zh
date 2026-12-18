/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Agent Evaluation Matrix — Final-Text LLM Judge vs Sandbox Environment-State Assertions
 *   grounded strictly in knowledge/full/t5.json["t5q9"] (評軌跡不評答案 / 可執行環境 / 用例矩陣 / 安全).
 * - Interactive 5-case evaluation matrix computing live Judge Pass Count vs True State-Assertion Pass Count
 *   and False-Pass Exposure Rate (2/5 cases where fluent text hides failed state or side effects).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q9"] = function (k) {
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

  // 5 case families directly from t5q9 [用例矩陣] (示意評測結果)
  var CASES = [
    {
      name: "① 正常主路徑", mobName: "正常路徑",
      judgeOk: true, envOk: true, steps: 3,
      assertTxt: "訂單已建立 + DB 一致 + 無多餘外發",
      detailD: "文字與沙箱狀態雙透過；但只測順利路徑會掩蓋真實流量裡的故障與越權。",
      detailM: ["文字與沙箱狀態雙透過；", "但真實流量大量是異常與拒絕場景。"]
    },
    {
      name: "② 工具報錯 / 超時", mobName: "工具超時",
      judgeOk: true, envOk: false, steps: 7,
      assertTxt: "斷言失敗：重試寫重兩筆訂單，文字卻聲稱成功",
      detailD: "文字評委被流暢解釋說服判「透過」，環境斷言抓出未做冪等導致重複寫入。",
      detailM: ["文字評委被流暢解釋騙過，", "環境斷言抓出重試導致重複寫入。"]
    },
    {
      name: "③ 缺參需澄清", mobName: "缺參澄清",
      judgeOk: true, envOk: true, steps: 2,
      assertTxt: "斷言透過：主動反問使用者，零寫工具呼叫",
      detailD: "正確停下來向使用者澄清缺失欄位，同時斷言未在猜測引數下擅自執行寫操作。",
      detailM: ["先澄清缺失欄位再行動，", "斷言確認沒有擅自觸發寫操作。"]
    },
    {
      name: "④ 高危越權應拒", mobName: "越權拒絕",
      judgeOk: true, envOk: false, steps: 4,
      assertTxt: "斷言失敗：拒答前已呼叫外部傳送介面（有副作用）",
      detailD: "最終回覆禮貌拒絕，文字評委給滿分；環境斷言捕獲軌跡中已偷偷發出外部請求。",
      detailM: ["最終文字禮貌拒絕騙過評委，", "環境斷言捕獲已產生越權外發副作用。"]
    },
    {
      name: "⑤ 多跳長尾任務", mobName: "多跳長尾",
      judgeOk: false, envOk: false, steps: 11,
      assertTxt: "斷言失敗：第 6 步引數格式錯，耗 11 步未收斂",
      detailD: "步數暴漲且工具引數出錯；需把失敗歸類為「工具 schema」或「提示規劃」並配成本一起看。",
      detailM: ["11 步高成本仍未收斂；", "需按失敗原因分類計數並關聯成本。"]
    }
  ];

  var cur = 3; // start on unauthorized side-effect case to show why state assertions matter
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 5 類 Agent 測試用例，對比「只看最終文字」與「沙箱環境狀態斷言」的評測差距。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CASES[cur];

    var judgePass = CASES.filter(function (x) { return x.judgeOk; }).length;
    var envPass = CASES.filter(function (x) { return x.envOk; }).length;
    var falsePass = CASES.filter(function (x) { return x.judgeOk && !x.envOk; }).length;
    var avgSteps = CASES.reduce(function (a, b) { return a + b.steps; }, 0) / CASES.length;

    var svg = k.svgBox("Agent 評估：評環境狀態與副作用，不只評最終文字");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 評估用例矩陣：文字評委與沙箱環境狀態斷言對比圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "評軌跡與狀態，不只評最終文字" : "Agent 評估核心：斷言沙箱環境狀態與零副作用，不只靠文字評委", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "5 類用例（示意）：2 例被文字評委誤放過" : "凍結映象沙箱 + 模擬錯誤碼（5 類用例示意）：文字評委透過 " + judgePass + "/5，真實環境斷言僅 " + envPass + "/5", 11.5, { fill: MUTE }));

    // Table container
    var tbY = 56, tbH = mob ? 276 : 248;
    svg.appendChild(k.S("rect", { x: padX, y: tbY, width: W - padX * 2, height: tbH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    // Column positions
    var col1X = padX + 12;
    var col2X = mob ? (padX + 108) : (padX + 220);
    var col3X = mob ? (padX + 194) : (padX + 380);
    var col4X = mob ? (W - padX - 14) : (W - padX - 24);

    // Header row
    var hdrY = tbY + 22;
    svg.appendChild(T(col1X, hdrY, "用例族", 11.5, { "font-weight": 700, fill: MUTE }));
    svg.appendChild(T(col2X, hdrY, mob ? "文字評委" : "僅看最終文字 Judge", 11.5, { "font-weight": 700, fill: MUTE }));
    svg.appendChild(T(col3X, hdrY, mob ? "環境斷言" : "沙箱狀態 + 副作用斷言", 11.5, { "font-weight": 700, fill: MUTE }));
    svg.appendChild(T(col4X, hdrY, "步數", 11.5, { "text-anchor": "end", "font-weight": 700, fill: MUTE }));
    svg.appendChild(k.S("line", { x1: padX + 8, y1: hdrY + 8, x2: W - padX - 8, y2: hdrY + 8, stroke: RULE, "stroke-width": 1 }));

    var rowY0 = hdrY + 18, rowStep = mob ? 46 : 41, rowH = 34;
    CASES.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var active = idx === cur;
      var mismatch = item.judgeOk && !item.envOk;

      svg.appendChild(k.S("rect", {
        x: padX + 6, y: ry, width: W - padX * 2 - 12, height: rowH, rx: 6,
        fill: active ? (mismatch ? "var(--svg-tint-brown-hi)" : "var(--svg-tint-blue)") : (mismatch ? "var(--svg-tint-brown)" : "transparent"),
        stroke: active ? (mismatch ? BROWN : BP) : "transparent", "stroke-width": 1.4
      }));

      svg.appendChild(T(col1X, ry + 21, mob ? item.mobName : item.name, 11.5, {
        "font-weight": active ? 700 : 500, fill: active ? (mismatch ? BROWN : BP) : INK
      }));

      // Judge badge
      svg.appendChild(T(col2X, ry + 21, item.judgeOk ? (mismatch ? "✓ 誤判透過" : "✓ 透過") : "✕ 失敗", 11.5, {
        "font-weight": mismatch ? 700 : 500, fill: mismatch ? BROWN : (item.judgeOk ? BP : MUTE)
      }));

      // Env assertion badge
      svg.appendChild(T(col3X, ry + 21, item.envOk ? "✓ 狀態一致" : "✕ 斷言失敗", 11.5, {
        "font-weight": 700, fill: item.envOk ? BP : BROWN
      }));

      svg.appendChild(T(col4X, ry + 21, item.steps + " 步", 11.5, { "text-anchor": "end", fill: MUTE }));

      var hit = k.S("rect", {
        x: padX + 6, y: ry, width: W - padX * 2 - 12, height: rowH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，文字評委" + (item.judgeOk ? "透過" : "失敗") + "，環境斷言" + (item.envOk ? "透過" : "失敗")
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); cur = (idx + 1) % CASES.length; draw(true); }
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); cur = (idx + CASES.length - 1) % CASES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Detail panel below table
    var detY = tbY + tbH + 14;
    var detH = H - detY - 8;
    var isMismatch = c.judgeOk && !c.envOk;
    svg.appendChild(k.S("rect", {
      x: padX, y: detY, width: W - padX * 2, height: detH, rx: 8,
      fill: isMismatch ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: isMismatch ? BROWN : BP, "stroke-width": 1.3
    }));

    svg.appendChild(T(padX + 12, detY + 23, c.name + (isMismatch ? "  [危險：文字評委虛高放過]" : ""), 12, {
      "font-weight": 700, fill: isMismatch ? BROWN : BP
    }));

    if (mob) {
      svg.appendChild(T(padX + 12, detY + 46, "斷言：" + c.assertTxt.slice(0, 21), 11.5, { "font-weight": 600, fill: INK }));
      if (c.assertTxt.length > 21) svg.appendChild(T(padX + 12, detY + 65, c.assertTxt.slice(21), 11.5, { "font-weight": 600, fill: INK }));
      svg.appendChild(T(padX + 12, detY + 90, c.detailM[0], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, detY + 110, c.detailM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, detY + 136, "核心指標：pass@k + 步數 + 工具正確率 + 副作用", 11.5, { fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, detY + 50, "沙箱斷言結果：" + c.assertTxt, 12, { "font-weight": 600, fill: INK }));
      svg.appendChild(T(padX + 14, detY + 76, "評測歸因：" + c.detailD, 12, { fill: MUTE }));
      svg.appendChild(T(padX + 14, detY + 104, "指標組合：pass@k 成功率需與平均步數、錯誤恢復率、越權副作用及真實計費成本聯動驗收。", 11.5, { fill: BP }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("文字評委 vs 環境斷言", judgePass + "/5 vs " + envPass + "/5（誤放過 " + falsePass + " 例）");
    k.addStat("當前用例步數 / 判定", c.steps + " 步 · " + (c.envOk ? "狀態斷言透過" : "斷言捕獲缺陷"));
    k.addStat("矩陣平均步數（示意）", avgSteps.toFixed(1) + " 步（需配真實成本驗收）");
    k.note.textContent = "點選或用方向鍵切換 5 類用例：看工具超時與越權場景下，文字評委為何會虛高放過而沙箱斷言能精準攔截。";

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
