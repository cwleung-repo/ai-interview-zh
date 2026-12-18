/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Verifiable Citations Pipeline (Stable chunk IDs [1][2][3] -> JSON structured output ->
 *   Hard post-verification: ID existence + per-sentence entailment + sentence-offset highlight),
 *   exposing fake IDs, keyword-only weak support, and misaligned multi-citations,
 *   grounded in knowledge/full/t2.json["t2q11"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q11"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // 3 stable numbered context chunks: [1], [2], [3]
  var CASES = [
    {
      id: "valid",
      shortM: "校驗全透過",
      shortD: "有效引用（JSON結構 + 逐句蘊含 + 句子高亮）",
      sents: [
        { txt: "企業版預設保留審計日誌 180 天", cite: "[1]", idOk: true, entOk: true, note: "偏移 L12 精確蘊含 ✓" },
        { txt: "支援匯出 CSV 與 JSON 兩種格式", cite: "[2]", idOk: true, entOk: true, note: "偏移 L28 精確蘊含 ✓" },
        { txt: "過期歸檔需管理員二次審批", cite: "[3]", idOk: true, entOk: true, note: "偏移 L41 精確蘊含 ✓" }
      ],
      action: "放行展示：點選編號直跳並高亮原句",
      warn: false,
      descD: "先抽證據句再按 JSON 輸出 {claim, cite}，後校驗逐句驗證編號存在且原文真蘊含，前端按句偏移高亮原句供核對。",
      descM1: "JSON 逐句繫結穩定編號，後校驗驗證蘊含，",
      descM2: "展示按句子偏移高亮原文，而非只給文件標題。"
    },
    {
      id: "fakeid",
      shortM: "編造不存在編號",
      shortD: "幻覺編號 [9]（存在性硬約束直接攔截）",
      sents: [
        { txt: "企業版預設保留審計日誌 180 天", cite: "[1]", idOk: true, entOk: true, note: "蘊含 ✓" },
        { txt: "同時支援免費無限期冷備儲存", cite: "[9]", idOk: false, entOk: false, note: "編號 [9] 不存在!" },
        { txt: "過期歸檔需管理員二次審批", cite: "[3]", idOk: true, entOk: true, note: "蘊含 ✓" }
      ],
      action: "直接判失敗並重新生成（切勿強行修補編號）",
      warn: true,
      descD: "編號存在性是最廉價硬約束：引用不存在的 [9] 說明整句是編的，須直接判失敗重生成，切勿修補編號。",
      descM1: "出現不存在的 [9] 通常說明整句都是編造的，",
      descM2: "存在性硬約束直接攔下重生成，不要試圖修補編號。"
    },
    {
      id: "weak",
      shortM: "關鍵詞弱支援",
      shortD: "編號存在但原文僅提關鍵詞（未給結論）",
      sents: [
        { txt: "企業版預設保留審計日誌 180 天", cite: "[1]", idOk: true, entOk: true, note: "蘊含 ✓" },
        { txt: "因此可完全免除年度合規審計", cite: "[1]", idOk: true, entOk: false, note: "僅提關鍵詞·無此結論!" },
        { txt: "過期歸檔需管理員二次審批", cite: "[3]", idOk: true, entOk: true, note: "蘊含 ✓" }
      ],
      action: "刪掉該句或標不確定（寧少說勿錯引）",
      warn: true,
      descD: "編號 [1] 存在且含關鍵詞，但原文沒給該結論；須靠逐句蘊含校驗抓出並刪除，寧可少說也不錯引。",
      descM1: "編號存在不代表原文支援：片段僅出現關鍵詞！",
      descM2: "逐句蘊含校驗刪掉弱支援句，寧少說也勿錯引。"
    },
    {
      id: "misalign",
      shortM: "錯位與堆砌編號",
      shortD: "編號錯位 + 一句亂貼 [1][2][3]（按句核對）",
      sents: [
        { txt: "企業版預設保留審計日誌 180 天", cite: "[2]", idOk: true, entOk: false, note: "錯位（實為 [1]）!" },
        { txt: "匯出與審批流程全自動化完成", cite: "[1][2][3]", idOk: true, entOk: false, note: "堆砌編號·實僅1句相關!" },
        { txt: "過期歸檔需管理員二次審批", cite: "[3]", idOk: true, entOk: true, note: "蘊含 ✓" }
      ],
      action: "按句而非按段校驗，重抽證據句重生成",
      warn: true,
      descD: "錯位引用或一句亂貼多個編號難靠人眼發現；須固定片段編號不重排，並按單句逐條核對支撐片段。",
      descM1: "錯位引用與一句亂貼多個編號最難靠人眼察覺，",
      descM2: "必須固定編號不重排，並按單句逐條蘊含核對。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on keyword-only weak support (most deceptive production failure)
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種引用場景（或 Tab + 方向鍵）：對比編號存在性檢查與逐句蘊含後校驗如何攔截假號、弱支援與錯位引用。";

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

    svg = k.svgBox("可核對引用（Grounded Citations）：編號校驗、逐句蘊含與句子高亮");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "可核對引用逐句後校驗互動圖：檢查編號存在性、逐句蘊含支援度與原文句偏移定位");

    var cur = CASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var idPass = cur.sents.filter(function (s) { return s.idOk; }).length;
    var entPass = cur.sents.filter(function (s) { return s.entOk; }).length;
    var citeAcc = Math.round((entPass / cur.sents.length) * 100);
    btnEls = [];

    T(16, 24, mob ? "可核對引用：有編號≠真有依據" : "可核對引用（Grounded Citations）：生成約束 × 逐句後校驗 × 句偏移高亮", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 類場景（固定證據片段 [1][2][3]）" : "點下方 4 類場景（穩定上下文證據 [1][2][3]），看逐句後校驗如何抓出假號、弱支援與錯位", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      CASES.forEach(function (c, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      CASES.forEach(function (c, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Context evidence chips
      T(28, pY + 23, "穩定編號上下文（禁止中途重排）： [1] 保留180天   [2] 匯出CSV/JSON   [3] 歸檔二次審批", 11.5, { fill: MUTE, "font-weight": "600" });

      var c0 = 28, c1 = 330, c2 = 416, c3 = 524;
      T(c0 + 8, pY + 50, "JSON 結構化輸出句（claim）", 11.5, { fill: MUTE });
      T(c1 + 36, pY + 50, "引用號", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(c2 + 46, pY + 50, "編號存在", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(c3 + 84, pY + 50, "逐句蘊含 + 原句定位", 11.5, { "text-anchor": "middle", fill: MUTE });

      cur.sents.forEach(function (st, si) {
        var sy = pY + 60 + si * 48;
        var ok = st.idOk && st.entOk;
        S("rect", {
          x: 28, y: sy, width: W - 56, height: 38, rx: 4,
          fill: ok ? "rgba(29,78,216,0.06)" : "rgba(138,90,43,0.11)",
          stroke: ok ? RULE : BROWN, "stroke-width": ok ? 1 : 1.3
        });
        T(c0 + 10, sy + 23, "S" + (si + 1) + " · " + st.txt, 11.5, { fill: INK, "font-weight": "600" });
        T(c1 + 36, sy + 23, st.cite, 11.5, { "text-anchor": "middle", fill: st.idOk ? BP : BROWN, "font-weight": "700" });
        T(c2 + 46, sy + 23, st.idOk ? "存在 ✓" : "偽造 ✗", 11.5, { "text-anchor": "middle", fill: st.idOk ? BP : BROWN, "font-weight": "700" });
        T(c3 + 84, sy + 23, st.note, 11.5, { "text-anchor": "middle", fill: ok ? BP : BROWN, "font-weight": "700" });
      });
    } else {
      T(26, pY + 21, "逐句後校驗（證據：[1]180天 [2]匯出 [3]審批）", 11.5, { fill: MUTE, "font-weight": "600" });
      cur.sents.forEach(function (st, si) {
        var sy = pY + 34 + si * 70;
        var ok = st.idOk && st.entOk;
        S("rect", {
          x: 26, y: sy, width: W - 52, height: 60, rx: 4,
          fill: ok ? "rgba(29,78,216,0.06)" : "rgba(138,90,43,0.11)",
          stroke: ok ? RULE : BROWN, "stroke-width": ok ? 1 : 1.3
        });
        T(34, sy + 21, "S" + (si + 1) + " " + st.txt.slice(0, 15) + " " + st.cite, 11.5, { fill: INK, "font-weight": "700" });
        T(34, sy + 46, "存在:" + (st.idOk ? "✓" : "✗") + "  " + st.note, 11.5, { fill: ok ? BP : BROWN, "font-weight": "700" });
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
      T(28, rY + 23, "後校驗動作：" + cur.action + "（引用準確率 " + citeAcc + "%）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "準確 vs 覆蓋權衡：強校驗會刪弱支援句導致覆蓋下降，寧可少說勿錯引；缺口靠補檢索或追問解決。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "校驗：" + cur.action.slice(0, 19), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "寧少說勿錯引，缺口靠追問或補檢索解決。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("編號存在性硬檢查", idPass + " / " + cur.sents.length + " 句透過");
    k.addStat("逐句蘊含引用準確率", citeAcc + "%（" + entPass + "/" + cur.sents.length + " 句真支援）");
    k.addStat("後校驗處置", cur.action);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "有編號不等於有依據：用 JSON 繫結穩定片段號，生成後逐句跑編號存在性與蘊含校驗（寧少說勿錯引），並在前端按句子偏移高亮原文供核對。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
