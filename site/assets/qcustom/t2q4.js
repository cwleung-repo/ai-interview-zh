/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: HyDE (Hypothetical Document Embeddings) query-to-doc vector bridge showing when it helps
 *   (short/colloquial or cross-lingual queries) vs when it backfires (exact error codes/models or
 *   hallucinated/stale API names) and how multi-sample averaging + query fusion mitigates risk,
 *   grounded in knowledge/full/t2.json["t2q4"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var CASES = [
    {
      id: "short",
      shortM: "口语短问句",
      shortD: "口语/短 query（HyDE 显著提召回）",
      query: "“接口老超时咋办？”",
      hydeDoc: "假想文档：排查连接池耗尽、重试退避与 upstream timeout 配置…",
      qSim: 0.42, hSim: 0.86, // schematic cosine match to target doc
      recommend: "推荐启用（补出书面术语）",
      extraCalls: "+1 次生成调用（高频须缓存）",
      warn: false,
      descD: "短问句信息量低、向量易落通用语义区；HyDE 把疑问变成文档式陈述并补出术语，命中后再用原文替换假想稿。",
      descM1: "短问句缺少文档术语，HyDE 转成书面陈述，",
      descM2: "显著拉近与库内段落的距离（生成时扔掉假想稿）。"
    },
    {
      id: "xling",
      shortM: "跨语言查询",
      shortD: "跨语言口语问句（转目标语书面段落）",
      query: "“怎么调分布式锁续期？”（库为英文文档）",
      hydeDoc: "假想英文段：Distributed lock lease renewal & watchdog TTL extension…",
      qSim: 0.38, hSim: 0.82,
      recommend: "条件启用（留意翻译偏差）",
      extraCalls: "+1 次目标语生成调用",
      warn: false,
      descD: "跨语言检索时生成目标语言的假想段落效果常优于直接查原问句，但需注意模型自身的翻译偏差会带入检索。",
      descM1: "生成目标语书面段落缩小跨语言措辞鸿沟，",
      descM2: "但须留意生成模型的翻译偏差带入检索。"
    },
    {
      id: "exact",
      shortM: "精确错误码",
      shortD: "型号 / 错误码 / 订单号（负收益!）",
      query: "“报错 ERR_TLS_0419”",
      hydeDoc: "假想文档：TLS 握手失败通常由证书过期、CA 链不完整导致…",
      qSim: 0.91, hSim: 0.48,
      recommend: "禁止默认开启（直走关键词/BM25）",
      extraCalls: "徒增延迟且冲淡原词信号",
      warn: true,
      descD: "精确查询上 HyDE 通常是负收益！大段假想文本把“ERR_TLS_0419”的字面信号冲淡，不如直接查原词或 BM25+重排。",
      descM1: "精确错误码/型号上 HyDE 是负收益！",
      descM2: "假想长文会冲淡原词字面信号，应直走关键词检索。"
    },
    {
      id: "halluc",
      shortM: "幻觉/过期带偏",
      shortD: "假想答案编出假 API（多份均值+融合收敛）",
      query: "“新版 v3 如何关限流？”",
      hydeDoc: "单次编错旧配置 → 稳命中过期文档；改用多份均值 + 原 query 融合",
      qSim: 0.72, hSim: 0.36,
      recommend: "仅召回不足时开：多份平均 + 原问融合",
      extraCalls: "多份假想降方差，保留原词兜底",
      warn: true,
      descD: "模型若凭过期记忆编出不存在的 API，单次 HyDE 会把检索稳稳带偏；收敛法：多份假想取平均向量 + 与原 query 融合检索。",
      descM1: "编错或过期 API 会把检索稳稳带偏且看似合理；",
      descM2: "须多份假想取平均并与原 query 融合，别全量默认开。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 类查询场景（或 Tab + 方向键）：对比“原 Query 直检”与“HyDE 假想文档检索”何时提效、何时反成负收益。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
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

    svg = k.svgBox("HyDE 假想文档嵌入：何时提召回、何时冲淡或带偏");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "HyDE 假想文档嵌入机制与适用边界交互图");

    var cur = CASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var gainPp = Math.round((cur.hSim - cur.qSim) * 100);
    btnEls = [];

    T(16, 24, mob ? "HyDE：改检索形态，切勿全量默认开" : "HyDE（假想文档嵌入）：把疑问转为文档形态检索的收益与反噬（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 类查询，看原问句 vs 假想文档匹配变化" : "点下方 4 类查询，对比“直接查原问句”与“编假想答案再检索”对正确原文的相对匹配度（示意）", 11.5, {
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

    // Query + Hypothetical Doc cards
    if (!mob) {
      T(28, pY + 23, "① 输入问句：" + cur.query, 12, { fill: INK, "font-weight": "700" });
      S("rect", {
        x: 28, y: pY + 36, width: W - 56, height: 38, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.09)" : "rgba(29,78,216,0.08)",
        stroke: mainCol, "stroke-width": 1.1
      });
      T(38, pY + 59, "② HyDE 假想输出（仅用于定位，生成前丢弃）：" + cur.hydeDoc, 11.5, { fill: mainCol, "font-weight": "600" });

      // Similarity comparison bars (0 to 1.0 schematic)
      var bL = 176, bW = 360;
      T(28, pY + 114, "直接查原 Query", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: pY + 100, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 100, width: bW * cur.qSim, height: 20, rx: 3, fill: "rgba(100,116,139,0.55)" });
      T(bL + bW + 12, pY + 115, Math.round(cur.qSim * 100) + "%（相对匹配示意）", 11.5, { fill: MUTE, "font-weight": "600" });

      T(28, pY + 158, "单次 HyDE 检索", 12, { fill: mainCol, "font-weight": "700" });
      S("rect", { x: bL, y: pY + 144, width: bW, height: 20, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: bL, y: pY + 144, width: bW * cur.hSim, height: 20, rx: 3, fill: mainCol, opacity: "0.85" });
      T(bL + bW + 12, pY + 159, Math.round(cur.hSim * 100) + "%（" + (gainPp >= 0 ? "+" : "") + gainPp + " pp）", 11.5, {
        fill: mainCol, "font-weight": "700"
      });

      T(28, pY + 198, "策略建议：" + cur.recommend + "   ｜   成本：" + cur.extraCalls, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, "问句：" + cur.query.slice(0, 18), 11.5, { fill: INK, "font-weight": "700" });
      S("rect", {
        x: 26, y: pY + 32, width: W - 52, height: 48, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.09)" : "rgba(29,78,216,0.08)",
        stroke: mainCol, "stroke-width": 1
      });
      T(34, pY + 50, "HyDE 假想稿（仅定位，随后丢弃）：", 11.5, { fill: MUTE });
      T(34, pY + 70, cur.hydeDoc.slice(0, 22) + "…", 11.5, { fill: mainCol, "font-weight": "600" });

      var mbL = 108, mbW = W - 186;
      T(26, pY + 116, "原 Query", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: pY + 104, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 104, width: mbW * cur.qSim, height: 16, rx: 3, fill: "rgba(100,116,139,0.55)" });
      T(mbL + mbW + 8, pY + 117, Math.round(cur.qSim * 100) + "%", 11.5, { fill: MUTE, "font-weight": "600" });

      T(26, pY + 152, "HyDE 检索", 11.5, { fill: mainCol, "font-weight": "700" });
      S("rect", { x: mbL, y: pY + 140, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: mbL, y: pY + 140, width: mbW * cur.hSim, height: 16, rx: 3, fill: mainCol, opacity: "0.85" });
      T(mbL + mbW + 8, pY + 153, Math.round(cur.hSim * 100) + "%", 11.5, { fill: mainCol, "font-weight": "700" });

      T(26, pY + 194, "变化：" + (gainPp >= 0 ? "+" : "") + gainPp + " pp（示意相对匹配）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 220, "建议：" + cur.recommend, 11.5, { fill: INK, "font-weight": "600" });
      T(26, pY + 242, "开销：" + cur.extraCalls, 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 106 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "HyDE vs Query 改写：改写仍保持疑问形态，HyDE 直接变成文档形态（作用更强也更易带偏）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "稳妥上线法：不要全量默认开；仅对短/口语且召回不足的查询启用，配多份假想平均 + 与原 query 融合。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "策略：" + cur.recommend.slice(0, 18), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "与原 query 融合检索可在提召回同时保字面精准。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("匹配度变化（示意）", Math.round(cur.qSim * 100) + "% → " + Math.round(cur.hSim * 100) + "%（" + (gainPp >= 0 ? "+" : "") + gainPp + " pp）");
    k.addStat("启用建议", cur.recommend);
    k.addStat("调用成本与收敛", cur.extraCalls);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "HyDE 通过先编一段假想文档缩小短/跨语言问句与正文的距离，但在精确错误码与强时效问题上常为负收益；须多份平均并与原 query 融合，按需开启。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
