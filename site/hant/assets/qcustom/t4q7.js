/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 2x2 Knowledge-vs-Behavior quadrant decision map grounded in knowledge/full/t4.json["t4q7"].
 * - Zero invented latency ms or dollar prices: encodes ordinal cost/latency structure strictly from the answer.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* 4 decision quadrants along 2 axes:
     X = knowledge volatility / citation / ACL need (0 = static/known, 1 = dynamic/cited)
     Y = behavior / format / terminology strictness (0 = general, 1 = strict) */
  var QUADS = [
    {
      id: "prompt", qx: 0, qy: 0,
      name: "提示工程（Prompt）", mobName: "提示基線",
      short: "知識穩 · 行為通用",
      costRank: 1, latNote: "短提示最低；超長 few-shot prefill 線性漲",
      maintLayers: ["提示模板 + 評估集"],
      fitD: "先跑基線：1 周內測出瓶頸是缺知識還是缺行為；只有 token 成本，最便宜。",
      fitM: ["先跑 1 周基線定位瓶頸；", "僅 token 成本，超長 few-shot 拖慢 prefill。"],
      trapD: "忌：把長尾規則不斷堆進 prompt，上下文拉長既貴又拖慢首包。",
      trapM: "忌：不斷往 prompt 堆長尾規則，越堆越慢越脆。"
    },
    {
      id: "rag", qx: 1, qy: 0,
      name: "RAG 檢索增強", mobName: "RAG 檢索",
      short: "知識常變 · 要引用權限",
      costRank: 2, latNote: "增加檢索 + 重排段（尾延遲波動大）",
      maintLayers: ["嵌入/索引與檢索服務", "檢索+生成評估集"],
      fitD: "知識會變、要給引用出處、要做文件權限過濾時必選；更新文件不用重訓模型。",
      fitM: ["知識會變、要溯源與權限必選；", "更新文件只改索引，不重訓。"],
      trapD: "忌：拿 RAG 硬解格式/語氣問題，把規則全堆進提示詞，長尾一多就崩。",
      trapM: "忌：用 RAG 解格式/語氣，長尾一多就崩。"
    },
    {
      id: "lora", qx: 0, qy: 1,
      name: "LoRA 行為微調", mobName: "LoRA 微調",
      short: "知識已有 · 嚴控格式術語",
      costRank: 3, latNote: "合併後與基座同價（0 額外檢索段）",
      maintLayers: ["標註/訓練管線", "介面卡版本與評估集"],
      fitD: "修正格式、語氣、內部縮寫與拒答策略；合併權重後延遲低於 RAG 與超長 few-shot。",
      fitM: ["調格式、術語、拒答策略；", "合併後延遲低於 RAG 與長提示。"],
      trapD: "忌：拿微調灌事實知識——模型記住的是措辭，換個問法就錯且給不出出處。",
      trapM: "忌：用微調灌知識，換問法就露餡且無出處。"
    },
    {
      id: "hybrid", qx: 1, qy: 1,
      name: "RAG + LoRA 混合", mobName: "RAG + LoRA",
      short: "動態事實 + 嚴格行為",
      costRank: 4, latNote: "檢索段 + 合併 LoRA（0 額外推理段）",
      maintLayers: ["檢索索引（獨立回滾）", "LoRA 介面卡（獨立回滾）", "雙層消融評估集"],
      fitD: "生產常見組合：RAG 供證據與引用，LoRA 教模型“只用給定證據作答並穩定輸出格式”。",
      fitM: ["RAG 供證據，LoRA 穩格式；", "索引與介面卡分開迭代與回滾。"],
      trapD: "注意：評估必須能單獨關掉檢索或介面卡做消融，否則說不清收益來自哪一層。",
      trapM: "注意：須分別消融檢索與介面卡，獨立歸因。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // default: RAG + LoRA hybrid (the production synthesis)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一象限（或 Tab 後按方向鍵）：先分清缺“知識”還是缺“行為”，再看延遲鏈路、維護面與常見錯配坑。";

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
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 496 : 446;

    svg = k.svgBox("提示、RAG 與微調二維決策框架：先分知識與行為，再比成本與延遲");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "二維決策象限圖：橫軸為知識是否動態且需引用權限，縱軸為行為與格式是否嚴格；四個象限分別對應提示工程、RAG、LoRA 與 RAG+LoRA 混合。");

    if (mob) {
      T(12, 24, "先分缺知識還是缺行為：", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "RAG 管事實，LoRA 管行為", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "點選象限，看成本位次、額外延遲段與錯配坑", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "先問缺知識還是缺行為：RAG 管動態事實與引用，LoRA 管穩定行為", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "二維決策圖（不做虛構毫秒或報價）：點選任一象限檢視適用條件、維護層數與典型錯配坑", 12.5, { fill: MUTE });
    }

    /* Quadrant coordinate box */
    var x0 = mob ? 46 : 112;
    var x1 = mob ? 344 : 684;
    var y0 = mob ? 98 : 84;
    var y1 = mob ? 286 : 276;
    var mx = (x0 + x1) / 2;
    var my = (y0 + y1) / 2;

    /* Axes frame & midlines */
    LN(x0, y1, x1, y1, { stroke: INK, "stroke-width": 1.3 });
    LN(x0, y0, x0, y1, { stroke: INK, "stroke-width": 1.3 });
    LN(mx, y0, mx, y1, { stroke: RULE, "stroke-width": 1.2, "stroke-dasharray": "4 3" });
    LN(x0, my, x1, my, { stroke: RULE, "stroke-width": 1.2, "stroke-dasharray": "4 3" });

    /* Axis labels */
    T(x0 + (mx - x0) / 2, y1 + 18, "知識靜態/已有", 11.5, { "text-anchor": "middle", fill: MUTE });
    T(mx + (x1 - mx) / 2, y1 + 18, "知識常變/要引用權限 →", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": 600 });

    if (mob) {
      T(x0 - 6, y0 + (my - y0) / 2 - 4, "行為", 11.5, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 6, y0 + (my - y0) / 2 + 11, "嚴格", 11.5, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 6, my + (y1 - my) / 2 - 4, "行為", 11.5, { "text-anchor": "end", fill: MUTE });
      T(x0 - 6, my + (y1 - my) / 2 + 11, "通用", 11.5, { "text-anchor": "end", fill: MUTE });
    } else {
      T(x0 - 10, y0 + (my - y0) / 2 - 4, "行為/格式", 12, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 10, y0 + (my - y0) / 2 + 13, "嚴格 ↑", 12, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 10, my + (y1 - my) / 2 - 4, "行為/格式", 12, { "text-anchor": "end", fill: MUTE });
      T(x0 - 10, my + (y1 - my) / 2 + 13, "通用", 12, { "text-anchor": "end", fill: MUTE });
    }

    els = { cells: [], annLine: null, annTxt: null, read: [], trap: null };
    var pad = mob ? 6 : 10;

    for (var i = 0; i < QUADS.length; i++) {
      var q = QUADS[i];
      var qx0 = (q.qx === 0 ? x0 : mx) + pad;
      var qw = (mx - x0) - pad * 2;
      var qy0 = (q.qy === 1 ? y0 : my) + pad;
      var qh = (my - y0) - pad * 2;
      var cx = qx0 + qw / 2;
      var cy = qy0 + qh / 2;

      var bg = R(qx0, qy0, qw, qh, {
        fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var title = T(cx, cy - (mob ? 12 : 12), mob ? q.mobName : q.name, mob ? 12.5 : 14, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var subL = T(cx, cy + (mob ? 6 : 8), q.short, mob ? 11.5 : 12, {
        "text-anchor": "middle", fill: MUTE
      });
      var meta = T(cx, cy + (mob ? 23 : 26),
        "成本序 #" + q.costRank + " · " + q.maintLayers.length + " 維護層",
        11.5, { "text-anchor": "middle", fill: MUTE });

      var ring = R(qx0 - 2, qy0 - 2, qw + 4, qh + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(qx0, qy0, qw, qh, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-quad", q.id);
      hit.setAttribute("aria-label", q.name + "：" + q.short + "，成本排序第 " + q.costRank + " 位");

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
            e.preventDefault(); select((idx + 1) % QUADS.length, true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select((idx + QUADS.length - 1) % QUADS.length, true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(QUADS.length - 1, true);
          }
        });
      })(i, ring);

      els.cells.push({ bg: bg, title: title, subL: subL, meta: meta, hit: hit, cx: cx, bot: qy0 + qh });
    }

    /* Pointed annotation band below axis */
    var annY = y1 + (mob ? 44 : 44);
    els.annLine = LN(mx, y1 + 22, mx, annY - 12, { stroke: BP, "stroke-width": 1.3 });
    els.annTxt = T(mob ? 12 : 16, annY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 });

    /* Readout + trap lines */
    var rY = annY + 23;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 20, "", mob ? 12 : 12.5, { fill: INK }));
    els.trap = T(mob ? 12 : 16, rY + (mob ? 44 : 24), "", mob ? 12 : 12.5, { fill: BROWN, "font-weight": 600 });
    T(mob ? 12 : 16, rY + (mob ? 68 : 48),
      mob ? "檢驗法：同題換問法即退化，說明微調只記了措辭。" : "快速鑑別：把同一批問題換個問法，若微調模型明顯退化，就是記住了措辭而非學會能力。",
      11.5, { fill: MUTE });

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(QUADS.length - 1, idx));
    update();
    if (moveFocus && els.cells[sel] && els.cells[sel].hit) {
      els.cells[sel].hit.focus();
    }
  }

  function update() {
    var q = QUADS[sel];
    for (var i = 0; i < QUADS.length; i++) {
      var c = els.cells[i];
      var on = i === sel;
      c.bg.style.stroke = on ? BP : RULE;
      c.bg.setAttribute("stroke-width", on ? "2" : "1.1");
      c.bg.style.fill = on ? "rgba(53,83,255,.08)" : "var(--bg-surface)";
      c.title.style.fill = on ? BP : INK;
      c.subL.style.fill = on ? INK : MUTE;
      c.meta.style.fill = on ? BROWN : MUTE;
      c.meta.setAttribute("font-weight", on ? 700 : 400);
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    var activeCell = els.cells[sel];
    els.annLine.setAttribute("x1", activeCell.cx);
    els.annLine.setAttribute("x2", activeCell.cx);

    if (mob) {
      els.annTxt.textContent = q.name + "（成本 #" + q.costRank + "/4 · " + q.maintLayers.length + " 維護層）";
      els.read[0].textContent = q.fitM[0];
      els.read[1].textContent = q.fitM[1];
      els.trap.textContent = q.trapM;
    } else {
      els.annTxt.textContent =
        "選中 " + q.name + "：成本序 #" + q.costRank + "/4 · 延遲特徵＝" + q.latNote;
      els.read[0].textContent = q.fitD;
      els.read[1].textContent = "";
      els.trap.textContent = q.trapD;
    }

    k.clearStats();
    k.addStat("選中方案", q.name);
    k.addStat("成本序（低→高）", "#" + q.costRank + " / 4（未含繼續預訓練）");
    k.addStat("需維護層數", q.maintLayers.length + " 層（" + q.maintLayers.join(" + ") + "）");
    k.addStat("延遲結構", q.latNote);
  }

  k.note.textContent = "圖中成本序與延遲結構取自正文排序（提示 < RAG < LoRA < 全量/繼續預訓練；合併後 LoRA 延遲低於 RAG 與超長 few-shot），不含虛構報價或毫秒數。";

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
