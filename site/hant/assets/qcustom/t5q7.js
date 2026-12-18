/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Prompt Token Prefix-Cache Invalidation & Release Governance visualization
 *   (Direct prod string edit vs Head system edit invalidating prefix cache vs Tail variable edit preserving
 *    prefix cache + schema validation vs Versioned hash canary + 3-owner governance),
 *   grounded in knowledge/full/t5.json["t5q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic prompt token blocks summing to 2000 tokens: System(600) + Template(900) + Tail/Vars(500)
  var BLOCKS = [
    { name: "System 拒答/角色", shortM: "System(600)", tok: 600, owner: "安全評審" },
    { name: "Template 結構指令", shortM: "Template(900)", tok: 900, owner: "工程評審" },
    { name: "尾部變數/使用者輸入", shortM: "尾部變數(500)", tok: 500, owner: "Schema 校驗" }
  ];
  var TOTAL_TOK = 2000;

  var MODES = [
    {
      id: "hotedit",
      shortM: "線上直改字串",
      shortD: "線上直接改字串（無版本號）",
      cachedTok: 0,
      editIdx: 0,
      traceVer: "缺失（無法歸因/回滾）",
      ttft: "快取全失效 + 無法回溯",
      ownerOk: false,
      warn: true,
      descD: "把 prompt 當配置線上上直改：trace 沒版本號無法歸因 A/B，安全拒答詞易被順手改掉，出事故只能憑記憶排查。",
      descM1: "線上直接改字串導致無法歸因與一鍵回滾，",
      descM2: "安全拒答措辭還易被產品順手改掉而失效。"
    },
    {
      id: "headedit",
      shortM: "改開頭System",
      shortD: "版本化改開頭 System（整段快取失效）",
      cachedTok: 0,
      editIdx: 0,
      traceVer: "v2.1.0（寫入 trace）",
      ttft: "TTFT 短時上升（須擴容/錯峰）",
      ownerOk: true,
      warn: true,
      descD: "字首快取按 token 序列從頭匹配：改了開頭 System，從改動點起 2000 token 全失效！釋出須避高峰、提前擴容並清舊快取。",
      descM1: "改開頭 System 會讓字首快取從改動點全失效，",
      descM2: "釋出時 TTFT 會短時上升，須錯峰與提前擴容。"
    },
    {
      id: "tailedit",
      shortM: "僅改尾部變數",
      shortD: "僅改尾部 + Schema 強校驗（保快取）",
      cachedTok: 1500,
      editIdx: 2,
      traceVer: "v2.1.1（寫入 trace）",
      ttft: "TTFT 穩定（保留 75% 字首）",
      ownerOk: true,
      warn: false,
      descD: "只改尾部時前 1500 token 的 System+Template 字首快取完全命中；變數按 schema 強校驗（缺欄位報錯、限長度、防注入）。",
      descM1: "只改尾部可保住前 1500 token 字首快取，",
      descM2: "變數須強 schema 校驗（缺欄位報錯、防注入）。"
    },
    {
      id: "canary",
      shortM: "雜湊灰度+三方治",
      shortD: "使用者雜湊灰度 + 快取按版隔離 + 三方評審",
      cachedTok: 1500,
      editIdx: 2,
      traceVer: "v2.2.0-canary（按會話固定）",
      ttft: "快取按版本鍵隔離 + 一鍵回滾",
      ownerOk: true,
      warn: false,
      descD: "按使用者雜湊灰度防抖動，快取鍵按版本隔離；產品改措辭、工程改結構、安全改拒答，強制分審。",
      descM1: "按使用者雜湊灰度防抖動，快取鍵按版本隔離；",
      descM2: "產品/工程/安全三方程式碼所有權強制分審。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on tail edit showing the prefix-cache boundary
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種 Prompt 變更場景（或 Tab + 方向鍵）：觀察改動位置對字首快取命中與 TTFT 的影響，以及版本治理邊界。";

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
    var H = mob ? 518 : 448;

    svg = k.svgBox("Prompt 版本管理：字首快取失效邊界、變數校驗與三方評審");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Prompt 版本管理與字首快取命中互動圖：對比改動開頭與改動尾部對字首快取的影響及治理邊界");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitPct = Math.round((cur.cachedTok / TOTAL_TOK) * 100);
    btnEls = [];

    T(16, 24, mob ? "Prompt 管理：字首快取與三方治理" : "Prompt 版本化釋出：字首快取失效邊界 × Schema 校驗 × 三方評審（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種變更（示意總長 2000 token 序列）" : "點下方 4 種變更場景（示意 2000 token Prompt），看改動點如何決定字首快取複用與 TTFT", 11.5, {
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

    // Token Sequence Prefix Cache panel
    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
    T(28, pY + 23, mob ? "字首快取（藍=複用，棕=改動起失效）" : "Prompt Token 序列字首快取狀態（藍=複用快取，棕=從改動點起失效）", 11.5, { fill: INK, "font-weight": "700" });

    var seqX = 28, seqW = W - 56, seqY = pY + 42, seqH = mob ? 48 : 54;
    var accX = seqX;
    var accTok = 0;
    BLOCKS.forEach(function (bl, bi) {
      var bw = (bl.tok / TOTAL_TOK) * seqW;
      var cached = accTok + bl.tok <= cur.cachedTok;
      var isEdited = bi === cur.editIdx;
      var fillC = cached ? "rgba(29,78,216,0.16)" : "rgba(138,90,43,0.14)";
      var strC = cached ? BP : BROWN;
      S("rect", {
        x: accX + 1, y: seqY, width: bw - 2, height: seqH, rx: 4,
        fill: fillC, stroke: strC, "stroke-width": isEdited ? 2 : 1.2,
        "stroke-dasharray": cached ? "none" : "4 3"
      });
      T(accX + bw / 2, seqY + (mob ? 20 : 23), mob ? bl.shortM : bl.name, 11.5, {
        "text-anchor": "middle", fill: cached ? BP : BROWN, "font-weight": "700"
      });
      T(accX + bw / 2, seqY + (mob ? 38 : 42), cached ? "快取命中" : (isEdited ? "改動點·重算" : "連帶失效"), 11.5, {
        "text-anchor": "middle", fill: cached ? BP : BROWN, "font-weight": "600"
      });
      accX += bw;
      accTok += bl.tok;
    });

    // Governance & Runtime Cards inside panel
    if (!mob) {
      var cards = [
        { title: "Trace 版本歸因", val: cur.traceVer, ok: cur.id !== "hotedit" },
        { title: "字首快取 / TTFT", val: hitPct + "% 命中 · " + cur.ttft, ok: !cur.warn },
        { title: "程式碼所有權分審", val: cur.ownerOk ? "產品(措辭)/工程(結構)/安全(拒答)" : "無評審邊界（安全詞易被誤刪）", ok: cur.ownerOk }
      ];
      var cw = (W - 56 - 16) / 3;
      cards.forEach(function (cd, ci) {
        var cx = 28 + ci * (cw + 8), cy = pY + 118;
        S("rect", {
          x: cx, y: cy, width: cw, height: 78, rx: 4,
          fill: cd.ok ? "rgba(29,78,216,0.06)" : "rgba(138,90,43,0.09)",
          stroke: cd.ok ? BP : BROWN, "stroke-width": 1.1
        });
        T(cx + 12, cy + 23, cd.title, 11.5, { fill: MUTE, "font-weight": "600" });
        T(cx + 12, cy + 50, cd.val.length > 17 ? cd.val.slice(0, 17) : cd.val, 11.5, {
          fill: cd.ok ? BP : BROWN, "font-weight": "700"
        });
        if (cd.val.length > 17) {
          T(cx + 12, cy + 68, cd.val.slice(17), 11.5, { fill: cd.ok ? BP : BROWN, "font-weight": "600" });
        }
      });
    } else {
      var mRows = [
        { k: "Trace 版本", v: cur.traceVer, ok: cur.id !== "hotedit" },
        { k: "快取命中", v: hitPct + "%（" + cur.cachedTok + "/2000）", ok: hitPct > 0 },
        { k: "TTFT 影響", v: cur.ttft, ok: !cur.warn },
        { k: "三方評審", v: cur.ownerOk ? "程式碼所有權強制分審" : "無邊界·安全詞易被改壞", ok: cur.ownerOk }
      ];
      mRows.forEach(function (mr, mi) {
        var my = pY + 106 + mi * 35;
        S("rect", {
          x: 26, y: my, width: W - 52, height: 28, rx: 4,
          fill: mr.ok ? "rgba(29,78,216,0.06)" : "rgba(138,90,43,0.09)",
          stroke: mr.ok ? RULE : BROWN, "stroke-width": 1
        });
        T(34, my + 18, mr.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(W - 34, my + 18, mr.v, 11.5, { "text-anchor": "end", fill: mr.ok ? BP : BROWN, "font-weight": "700" });
      });
    }

    // Bottom readout
    var rY = mob ? 398 : 340;
    var rH = mob ? 106 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "變更機制：" + cur.shortD + "（字首複用 " + hitPct + "%）", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "評估歸因：同版本 prompt 在不同模型上效果不同，trace 與評估歸檔必須同時記錄 prompt_version 與 model_version。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "結論：字首複用 " + hitPct + "% · " + (cur.ownerOk ? "可追溯可回滾" : "不可歸因"), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "Trace 須同時記錄 prompt 與模型雙版本號。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("字首快取命中（示意）", hitPct + "%（" + cur.cachedTok + " / " + TOTAL_TOK + " token）");
    k.addStat("Trace 版本與回滾", cur.traceVer);
    k.addStat("TTFT 與快取策略", cur.ttft);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "把 Prompt 當程式碼管理：存版本庫走三方評審、變數強 schema 校驗、改動開頭注意字首快取失效與錯峰擴容，並在每條 trace 寫入雙版本號。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
