/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Incremental RAG Index Freshness showing 4 chunk blocks (C1..C4) across 4 lifecycle events
 *   (Partial edit -> chunk hash skips unchanged 3/4, Source deletion -> Tombstone + reconciliation,
 *    Update visibility window -> versioned filtering + versioned cache key, Embedding model upgrade ->
 *    mandatory full re-embed due to vector space change), grounded in knowledge/full/t2.json["t2q10"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q10"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var EVENTS = [
    {
      id: "partial",
      shortM: "局部修改1块",
      shortD: "文档局部修改（块级哈希跳过未变块）",
      chunks: [
        { id: "C1", hash: "a7f2", state: "skip", lbl: "哈希未变·跳过" },
        { id: "C2", hash: "9d4e*", state: "reembed", lbl: "变更·仅重嵌此块" },
        { id: "C3", hash: "3c10", state: "skip", lbl: "哈希未变·跳过" },
        { id: "C4", hash: "8b05", state: "skip", lbl: "哈希未变·跳过" }
      ],
      reembedCnt: 1,
      visRule: "块文本+面包屑联合哈希，省 75% 嵌入算力",
      cacheRule: "仅刷新 C2 版本，避免无意义缓存失效",
      warn: false,
      descD: "先比文档哈希再比“块文本+面包屑”哈希：只重嵌改动的 C2，其余 3 块跳过，同模型版本向量可比。",
      descM1: "对块文本连同面包屑做哈希，仅重嵌改动的 C2，",
      descM2: "跳过未变 3 块省 75% 算力，且不无谓刷缓存。"
    },
    {
      id: "delete",
      shortM: "删除与孤儿块",
      shortD: "源系统删除文档（Tombstone + 对账）",
      chunks: [
        { id: "C1", hash: "tomb", state: "tomb", lbl: "Tombstone 屏蔽" },
        { id: "C2", hash: "tomb", state: "tomb", lbl: "Tombstone 屏蔽" },
        { id: "C3", hash: "tomb", state: "tomb", lbl: "Tombstone 屏蔽" },
        { id: "C4", hash: "tomb", state: "tomb", lbl: "缓存同步失效" }
      ],
      reembedCnt: 0,
      visRule: "写 Tombstone 状态过滤 + 定期源清单对账",
      cacheRule: "同步清理摘要与答案缓存，防孤儿块回流",
      warn: true,
      descD: "删除常无事件且缓存留副本；须写 tombstone 查询过滤 + 定期源清单对账清孤儿块，并监控孤儿比例。",
      descM1: "删除常缺事件且缓存/摘要留副本，最易生孤儿块；",
      descM2: "须写 tombstone 过滤 + 定期源清单对账清理。"
    },
    {
      id: "window",
      shortM: "版本可见窗口",
      shortD: "近实时更新窗口（版本过滤防双份重复）",
      chunks: [
        { id: "C1 v2", hash: "ver=2", state: "skip", lbl: "按 ver=2 过滤" },
        { id: "C2 v2", hash: "ver=2*", state: "reembed", lbl: "新块生效·旧块屏蔽" },
        { id: "C3 v2", hash: "ver=2", state: "skip", lbl: "按 ver=2 过滤" },
        { id: "C4 v2", hash: "ver=2", state: "skip", lbl: "缓存键带 ver=2" }
      ],
      reembedCnt: 1,
      visRule: "写入带版本号与生效时间（或双索引切流）",
      cacheRule: "缓存键必须带版本号，防旧答案一直命中",
      warn: false,
      descD: "先插新再删旧易查出新旧两份重复占位；写入带版本号与生效时间，查询与缓存键按版本过滤防混读。",
      descM1: "先插新再删旧易出现新旧两份同时被召回；",
      descM2: "查询与缓存键均按版本号过滤（或双索引切流）。"
    },
    {
      id: "modelup",
      shortM: "升级嵌入模型",
      shortD: "升级嵌入模型（向量空间换了→全量重嵌!）",
      chunks: [
        { id: "C1", hash: "emb_v2", state: "reembed", lbl: "必须全量重嵌!" },
        { id: "C2", hash: "emb_v2", state: "reembed", lbl: "必须全量重嵌!" },
        { id: "C3", hash: "emb_v2", state: "reembed", lbl: "必须全量重嵌!" },
        { id: "C4", hash: "emb_v2", state: "reembed", lbl: "双索引追平切流" }
      ],
      reembedCnt: 4,
      visRule: "跨模型新旧向量不可比！须建双索引全量重嵌",
      cacheRule: "新索引追平后再原子切流，保留旧索引回滚",
      warn: true,
      descD: "同模型版本内增量更新可比，但嵌入模型升级换了整套向量空间！跨版本增量向量不可比，必须全量重嵌并走双索引追平切流。",
      descM1: "嵌入模型升级等于更换整套向量空间，不可增量混用！",
      descM2: "必须全量重嵌并采用双索引追平后切换流量。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种文档生命周期事件（或 Tab + 方向键）：观察块级哈希增量重嵌、Tombstone 删除、版本可见性与模型升级边界。";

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
    var H = mob ? 520 : 448;

    svg = k.svgBox("RAG 索引新鲜度：块级哈希增量、Tombstone 删除与版本可见性");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 增量更新与索引新鲜度交互图：展示 4 个文档块在修改、删除、更新窗口与模型升级时的处理");

    var cur = EVENTS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var savedPct = Math.round(((4 - cur.reembedCnt) / 4) * 100);
    btnEls = [];

    T(16, 24, mob ? "索引新鲜度：增量哈希 + Tombstone" : "RAG 索引新鲜度与增量更新：块级哈希 × Tombstone × 版本可见性（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 类事件（4 块文档 C1–C4），看重嵌比例" : "点下方 4 类变更事件（以 4 块文档 C1–C4 示意），看如何避开全量重建又防孤儿块与旧内容回流", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      EVENTS.forEach(function (ev, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (ev.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-ev": ev.id,
          "aria-label": ev.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (ev.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, ev.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % EVENTS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + EVENTS.length - 1) % EVENTS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      EVENTS.forEach(function (ev, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (ev.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-ev": ev.id,
          "aria-label": ev.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (ev.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, ev.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % EVENTS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + EVENTS.length - 1) % EVENTS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 23, "文档 4 个分块（C1–C4）处理状态（Webhook/CDC 去重保序 + 版本号防乱序覆盖）", 12, { fill: INK, "font-weight": "700" });

      var cw = (W - 56 - 24) / 4;
      cur.chunks.forEach(function (ch, ci) {
        var cx = 28 + ci * (cw + 8), cy = pY + 42;
        var isRe = ch.state === "reembed";
        var isTomb = ch.state === "tomb";
        var fillC = isRe ? "rgba(29,78,216,0.12)" : (isTomb ? "rgba(138,90,43,0.14)" : "rgba(100,116,139,0.06)");
        var strC = isRe ? BP : (isTomb ? BROWN : RULE);
        S("rect", {
          x: cx, y: cy, width: cw, height: 84, rx: 5,
          fill: fillC, stroke: strC, "stroke-width": (isRe || isTomb) ? 1.5 : 1,
          "stroke-dasharray": isTomb ? "4 3" : "none"
        });
        T(cx + cw / 2, cy + 24, ch.id, 12.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(cx + cw / 2, cy + 46, "hash: " + ch.hash, 11.5, { "text-anchor": "middle", fill: MUTE });
        T(cx + cw / 2, cy + 70, ch.lbl, 11.5, {
          "text-anchor": "middle", fill: isRe ? BP : (isTomb ? BROWN : MUTE), "font-weight": (isRe || isTomb) ? "700" : "400"
        });
      });

      S("rect", { x: 28, y: pY + 144, width: W - 56, height: 54, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: RULE });
      T(38, pY + 166, "一致性机制：" + cur.visRule, 11.5, { fill: INK, "font-weight": "600" });
      T(38, pY + 188, "缓存与监控：" + cur.cacheRule + " ｜ 监控滞后百分位(非均值)、积压量与源/索引文档数差", 11.5, { fill: MUTE });
    } else {
      T(26, pY + 21, "4 个分块（C1–C4）增量处理状态", 12, { fill: INK, "font-weight": "700" });
      var mgw = (W - 52 - 8) / 2;
      cur.chunks.forEach(function (ch, ci) {
        var col = ci % 2, row = Math.floor(ci / 2);
        var cx = 26 + col * (mgw + 8), cy = pY + 34 + row * 68;
        var isRe = ch.state === "reembed";
        var isTomb = ch.state === "tomb";
        S("rect", {
          x: cx, y: cy, width: mgw, height: 58, rx: 4,
          fill: isRe ? "rgba(29,78,216,0.12)" : (isTomb ? "rgba(138,90,43,0.14)" : "rgba(100,116,139,0.06)"),
          stroke: isRe ? BP : (isTomb ? BROWN : RULE), "stroke-width": (isRe || isTomb) ? 1.4 : 1,
          "stroke-dasharray": isTomb ? "4 3" : "none"
        });
        T(cx + mgw / 2, cy + 22, ch.id + " (" + ch.hash + ")", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
        T(cx + mgw / 2, cy + 44, ch.lbl, 11.5, {
          "text-anchor": "middle", fill: isRe ? BP : (isTomb ? BROWN : MUTE), "font-weight": (isRe || isTomb) ? "700" : "400"
        });
      });

      T(26, pY + 190, "策略：" + cur.visRule.slice(0, 22), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 216, "缓存：" + cur.cacheRule.slice(0, 22), 11.5, { fill: INK });
      T(26, pY + 240, "监控：滞后百分位、孤儿块比例与源/索引差", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "当前动作：重嵌 " + cur.reembedCnt + "/4 块（省 " + savedPct + "% 算力）｜ " + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：不要动不动“每天全量重建”，也不要等用户投诉才查新鲜度——须监控滞后百分位并定期抽查近期修改文档。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "重嵌 " + cur.reembedCnt + "/4 块（省 " + savedPct + "% 嵌入算力）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "监控滞后百分位而非均值，防长尾掩盖陈旧。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("需重嵌分块（示意）", cur.reembedCnt + " / 4 块（节省 " + savedPct + "% 嵌入计算）");
    k.addStat("可见性与对账", cur.visRule);
    k.addStat("缓存与模型边界", cur.cacheRule);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "增量更新靠 Webhook/CDC 去重保序与块级（含面包屑）哈希跳算；删除靠 tombstone 加对账，版本过滤消混读，升级嵌入模型则必须双索引全量重嵌。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
