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
    { name: "System 拒答/角色", shortM: "System(600)", tok: 600, owner: "安全评审" },
    { name: "Template 结构指令", shortM: "Template(900)", tok: 900, owner: "工程评审" },
    { name: "尾部变量/用户输入", shortM: "尾部变量(500)", tok: 500, owner: "Schema 校验" }
  ];
  var TOTAL_TOK = 2000;

  var MODES = [
    {
      id: "hotedit",
      shortM: "线上直改字符串",
      shortD: "线上直接改字符串（无版本号）",
      cachedTok: 0,
      editIdx: 0,
      traceVer: "缺失（无法归因/回滚）",
      ttft: "缓存全失效 + 无法回溯",
      ownerOk: false,
      warn: true,
      descD: "把 prompt 当配置在线上直改：trace 没版本号无法归因 A/B，安全拒答词易被顺手改掉，出事故只能凭记忆排查。",
      descM1: "线上直接改字符串导致无法归因与一键回滚，",
      descM2: "安全拒答措辞还易被产品顺手改掉而失效。"
    },
    {
      id: "headedit",
      shortM: "改开头System",
      shortD: "版本化改开头 System（整段缓存失效）",
      cachedTok: 0,
      editIdx: 0,
      traceVer: "v2.1.0（写入 trace）",
      ttft: "TTFT 短时上升（须扩容/错峰）",
      ownerOk: true,
      warn: true,
      descD: "前缀缓存按 token 序列从头匹配：改了开头 System，从改动点起 2000 token 全失效！发布须避高峰、提前扩容并清旧缓存。",
      descM1: "改开头 System 会让前缀缓存从改动点全失效，",
      descM2: "发布时 TTFT 会短时上升，须错峰与提前扩容。"
    },
    {
      id: "tailedit",
      shortM: "仅改尾部变量",
      shortD: "仅改尾部 + Schema 强校验（保缓存）",
      cachedTok: 1500,
      editIdx: 2,
      traceVer: "v2.1.1（写入 trace）",
      ttft: "TTFT 稳定（保留 75% 前缀）",
      ownerOk: true,
      warn: false,
      descD: "只改尾部时前 1500 token 的 System+Template 前缀缓存完全命中；变量按 schema 强校验（缺字段报错、限长度、防注入）。",
      descM1: "只改尾部可保住前 1500 token 前缀缓存，",
      descM2: "变量须强 schema 校验（缺字段报错、防注入）。"
    },
    {
      id: "canary",
      shortM: "哈希灰度+三方治",
      shortD: "用户哈希灰度 + 缓存按版隔离 + 三方评审",
      cachedTok: 1500,
      editIdx: 2,
      traceVer: "v2.2.0-canary（按会话固定）",
      ttft: "缓存按版本键隔离 + 一键回滚",
      ownerOk: true,
      warn: false,
      descD: "按用户哈希灰度防抖动，缓存键按版本隔离；产品改措辞、工程改结构、安全改拒答，强制分审。",
      descM1: "按用户哈希灰度防抖动，缓存键按版本隔离；",
      descM2: "产品/工程/安全三方代码所有权强制分审。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on tail edit showing the prefix-cache boundary
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种 Prompt 变更场景（或 Tab + 方向键）：观察改动位置对前缀缓存命中与 TTFT 的影响，以及版本治理边界。";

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

    svg = k.svgBox("Prompt 版本管理：前缀缓存失效边界、变量校验与三方评审");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Prompt 版本管理与前缀缓存命中交互图：对比改动开头与改动尾部对前缀缓存的影响及治理边界");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitPct = Math.round((cur.cachedTok / TOTAL_TOK) * 100);
    btnEls = [];

    T(16, 24, mob ? "Prompt 管理：前缀缓存与三方治理" : "Prompt 版本化发布：前缀缓存失效边界 × Schema 校验 × 三方评审（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种变更（示意总长 2000 token 序列）" : "点下方 4 种变更场景（示意 2000 token Prompt），看改动点如何决定前缀缓存复用与 TTFT", 11.5, {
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
    T(28, pY + 23, mob ? "前缀缓存（蓝=复用，棕=改动起失效）" : "Prompt Token 序列前缀缓存状态（蓝=复用缓存，棕=从改动点起失效）", 11.5, { fill: INK, "font-weight": "700" });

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
      T(accX + bw / 2, seqY + (mob ? 38 : 42), cached ? "缓存命中" : (isEdited ? "改动点·重算" : "连带失效"), 11.5, {
        "text-anchor": "middle", fill: cached ? BP : BROWN, "font-weight": "600"
      });
      accX += bw;
      accTok += bl.tok;
    });

    // Governance & Runtime Cards inside panel
    if (!mob) {
      var cards = [
        { title: "Trace 版本归因", val: cur.traceVer, ok: cur.id !== "hotedit" },
        { title: "前缀缓存 / TTFT", val: hitPct + "% 命中 · " + cur.ttft, ok: !cur.warn },
        { title: "代码所有权分审", val: cur.ownerOk ? "产品(措辞)/工程(结构)/安全(拒答)" : "无评审边界（安全词易被误删）", ok: cur.ownerOk }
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
        { k: "缓存命中", v: hitPct + "%（" + cur.cachedTok + "/2000）", ok: hitPct > 0 },
        { k: "TTFT 影响", v: cur.ttft, ok: !cur.warn },
        { k: "三方评审", v: cur.ownerOk ? "代码所有权强制分审" : "无边界·安全词易被改坏", ok: cur.ownerOk }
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
      T(28, rY + 23, "变更机制：" + cur.shortD + "（前缀复用 " + hitPct + "%）", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "评估归因：同版本 prompt 在不同模型上效果不同，trace 与评估归档必须同时记录 prompt_version 与 model_version。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "结论：前缀复用 " + hitPct + "% · " + (cur.ownerOk ? "可追溯可回滚" : "不可归因"), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "Trace 须同时记录 prompt 与模型双版本号。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("前缀缓存命中（示意）", hitPct + "%（" + cur.cachedTok + " / " + TOTAL_TOK + " token）");
    k.addStat("Trace 版本与回滚", cur.traceVer);
    k.addStat("TTFT 与缓存策略", cur.ttft);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "把 Prompt 当代码管理：存版本库走三方评审、变量强 schema 校验、改动开头注意前缀缓存失效与错峰扩容，并在每条 trace 写入双版本号。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
