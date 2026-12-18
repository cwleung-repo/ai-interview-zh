/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 2-stage feedback-source architecture (Stage 1 SL -> Stage 2 RL) comparing RLHF,
 *   Constitutional AI (CAI), and general RLAIF, grounded in knowledge/full/t6.json["t6q4"].
 * - Emphasizes the core thesis: difference is feedback source (not RL algorithm), and CAI does NOT replace
 *   system-layer permissions or output guardrails.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var REGIMES = [
    {
      id: "rlhf", name: "1. RLHF（人類偏好）", mobName: "RLHF",
      sl: { actor: "human", title: "SFT：人類寫示範回答", sub: "人工逐條編寫高品質答案" },
      rl: { actor: "human", title: "RM：人類逐條排序成對回答", sub: "標註員長期暴露於有害內容" },
      cal: { actor: "human", title: "人類校準：直接產出全部標籤", sub: "成本高、迭代慢、難審計原則" },
      humanStages: 2, aiStages: 0, hasSLCritique: "否（人工示範）",
      descD: "最佳化演算法相同，但 SFT 與偏好排序均靠人類逐條標註：標註成本高，標註者需長期接觸有害樣本。",
      descM: ["SFT 與偏好排序全靠人類逐條標，", "成本高且標註者暴露於有害內容。"]
    },
    {
      id: "cai", name: "2. Constitutional AI", mobName: "CAI (SL+RL)",
      sl: { actor: "ai", title: "SL：模型按書面原則自評並改寫", sub: "用改寫資料做 SFT（決定上限）" },
      rl: { actor: "ai", title: "RL (RLAIF)：AI 按原則給成對回答打分", sub: "訓練 AI 偏好模型替代人工排序" },
      cal: { actor: "human", title: "人類職責：寫原則 + 少量抽檢校準", sub: "不逐條標，但須防過度拒答與盲區" },
      humanStages: 0, aiStages: 2, hasSLCritique: "是（SL 自評改寫）",
      descD: "CAI 是 RLAIF 的代表實現（含 SL + RL 兩階段）：原則可審計、可擴充套件，但受強基座能力與自身盲點限制。",
      descM: ["含 SL 自評改寫 + RL 的 AI 打分；", "人類只寫原則與抽檢，受基座上限限制。"]
    },
    {
      id: "rlaif", name: "3. 廣義 RLAIF", mobName: "廣義 RLAIF",
      sl: { actor: "opt", title: "SL 階段：可選（未必含自評改寫）", sub: "可用常規 SFT 或 CAI 改寫模型" },
      rl: { actor: "ai", title: "RL：用 AI 回饋替代人類偏好排序", sub: "評判依據可是原則、打分 rubric 或強模型" },
      cal: { actor: "human", title: "人類職責：設計評判標準 + 盲評抽檢", sub: "防 AI 評委偏差與版本間拒答率漂移" },
      humanStages: 0, aiStages: 1, hasSLCritique: "可選（非必需）",
      descD: "RLAIF 泛指在 RL 階段用 AI 回饋替代人類排序；CAI 更具體，明確包含書面原則驅動的 SL 改寫 + RL 兩階段。",
      descM: ["泛指 RL 用 AI 回饋替人類排序；", "與 CAI 非同義詞，CAI 含 SL+RL。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // default: Constitutional AI
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種對齊路線（或 Tab 後按方向鍵）：藍＝AI 按原則評判，棕＝人類參與；差別在回饋來源，而非 RL 演算法。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 446;

    svg = k.svgBox("Constitutional AI 與 RLHF / RLAIF：差別在回饋來源，而非最佳化演算法");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "對齊回饋來源結構圖：對比 RLHF、Constitutional AI（SL+RL）與廣義 RLAIF 在監督階段、強化學習階段與人類校準上的分工。");

    if (mob) {
      T(12, 24, "CAI 與 RLHF 差在回饋來源：", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "人類寫原則抽檢，AI 逐條評判", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "藍＝AI 按原則評判 · 棕＝人類參與；點路線對照", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "CAI 與 RLHF 差在回饋來源而非演算法：人類寫原則並抽檢，AI 逐條評判", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "對比兩階段流程（SL 監督 → RL 強化學習）與人類職責；藍色＝AI 驅動，棕色＝人類參與", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 3 regime chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < REGIMES.length; i++) {
      var rg = REGIMES[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? rg.mobName : rg.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "AI " + rg.aiStages + " 段 · 人標 " + rg.humanStages + " 段", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-regime", rg.id);
      hit.setAttribute("aria-label", rg.name + "：AI 評判 " + rg.aiStages + " 段，人類逐條標 " + rg.humanStages + " 段");

      (function (idx, rEl) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          rEl.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { rEl.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault(); select(Math.min(2, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(2, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "安全邊界：CAI 管意願，絕不替代權限控制與輸出過濾。", 11.5, { fill: BROWN, "font-weight": 600 });
    } else {
      T(16, rY + 46, "別當成充分條件：CAI 最佳化的是“模型想不想配合”，絕不替代系統層的紅隊、權限控制與輸出過濾。", 11.5, {
        fill: BROWN, "font-weight": 600
      });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(REGIMES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var rg = REGIMES[sel];

    for (var i = 0; i < REGIMES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 0 ? BROWN : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 0 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)") : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    var blocks = [
      { tag: "階段 1 · 監督微調 (SL)", data: rg.sl },
      { tag: "階段 2 · 偏好強化學習 (RL)", data: rg.rl },
      { tag: "校準與治理 · 原則 / 抽檢", data: rg.cal }
    ];

    var xL = mob ? 10 : 16;
    var wBox = mob ? 340 : 688;
    var ys = mob ? [138, 224, 310] : [126, 200, 274];
    var hBox = mob ? 68 : 58;

    for (var bi = 0; bi < blocks.length; bi++) {
      var b = blocks[bi];
      var act = b.data.actor;
      var stroke = act === "ai" ? BP : (act === "human" ? BROWN : MUTE);
      var fill = act === "ai" ? "rgba(53,83,255,.07)" : (act === "human" ? "rgba(138,90,43,.08)" : "var(--bg-surface)");
      var badge = act === "ai" ? "AI 按原則評判" : (act === "human" ? "人類參與" : "可選路徑");

      dg.appendChild(k.S("rect", {
        x: xL, y: ys[bi], width: wBox, height: hBox, rx: 4,
        fill: fill, stroke: stroke, "stroke-width": act === "opt" ? 1.2 : 1.5,
        "stroke-dasharray": act === "opt" ? "4 3" : "none"
      }));
      dt(xL + 10, ys[bi] + 19, b.tag, 11.5, { fill: MUTE, "font-weight": 600 });
      dt(xL + wBox - 10, ys[bi] + 19, badge, 11.5, { "text-anchor": "end", fill: stroke, "font-weight": 700 });
      if (mob) {
        dt(xL + 10, ys[bi] + 40, b.data.title, 12, { fill: INK, "font-weight": 700 });
        dt(xL + 10, ys[bi] + 58, b.data.sub, 11.5, { fill: MUTE });
      } else {
        dt(xL + 10, ys[bi] + 43, b.data.title + " — " + b.data.sub, 12.5, { fill: INK, "font-weight": 600 });
      }
      if (bi < 2) {
        var mx = xL + wBox / 2;
        dg.appendChild(k.S("line", { x1: mx, y1: ys[bi] + hBox, x2: mx, y2: ys[bi + 1] - 2, stroke: MUTE, "stroke-width": 1.3 }));
      }
    }

    if (mob) {
      els.read[0].textContent = rg.mobName + "：AI " + rg.aiStages + " 段 / 人標 " + rg.humanStages + " 段";
      els.read[0].style.fill = sel === 0 ? BROWN : BP;
      els.read[1].textContent = rg.descM[0];
      els.read[2].textContent = rg.descM[1];
    } else {
      els.read[0].textContent =
        rg.name + "：AI 評判環節 " + rg.aiStages + "/2 · 人類逐條標註 " + rg.humanStages + "/2 · SL 自評改寫＝" + rg.hasSLCritique;
      els.read[0].style.fill = sel === 0 ? BROWN : BP;
      els.read[1].textContent = rg.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("對齊路線", rg.mobName);
    k.addStat("人類逐條標註環節", rg.humanStages + " / 2（SL 與 RL）");
    k.addStat("AI 按原則評判環節", rg.aiStages + " / 2");
    k.addStat("SL 自我批評改寫", rg.hasSLCritique);
  }

  k.note.textContent = "結構對比取自正文：RLHF 與 CAI/RLAIF 的核心差別在於回饋來源而非 RL 演算法；原則須有衝突優先順序（如生命安全 > 隱私 > 有用性）並獨立監控過度拒答率。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var now = window.innerWidth <= 640;
      if (now !== mob) draw();
    }, 120);
  });
};
