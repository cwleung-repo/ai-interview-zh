/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Recursive Token-Aware Document Chunker comparing Fixed-char slicing vs
 *   Hierarchy-first (structure > sentence > char) splitting, header-path metadata + bounded overlap,
 *   and short-chunk merge + unpunctuated fallback, grounded in knowledge/full/t9.json["t9q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var MODES = [
    {
      id: "fixed",
      shortM: "固定字符硬切",
      shortD: "误区：按固定字符数硬切（切断代码与表格）",
      chunks: [
        { lbl: "块1：标题+半句", tok: 240, broken: true },
        { lbl: "块2：半段+半代码!", tok: 260, broken: true },
        { lbl: "块3：残代码+无表头!", tok: 270, broken: true },
        { lbl: "块4：孤立表尾", tok: 90, broken: true }
      ],
      unit: "按字符计（中文 token 严重超限）",
      intact: "0 / 2 结构单元完整（代码/表均被斩断）",
      warn: true,
      descD: "按固定字符数硬切会把代码块与表格从中间腰斩，且中英文字符/token 比悬殊，中文严重超限而片段既不可读也没法引用。",
      descM1: "固定字符硬切腰斩代码块与表格，且中文 token 超限，",
      descM2: "召回的片段残缺不可读，模型只能靠猜。"
    },
    {
      id: "recur",
      shortM: "递归边界按Token",
      shortD: "结构 > 句 > 字符递归切分（按 Token 计）",
      chunks: [
        { lbl: "块1：标题+正文段", tok: 210, broken: false },
        { lbl: "块2：完整代码块", tok: 240, broken: false },
        { lbl: "块3：完整表(含表头)", tok: 220, broken: false }
      ],
      unit: "按 Token 计（空行→句号/问号→硬切兜底）",
      intact: "2 / 2 结构单元完整保留",
      warn: false,
      descD: "优先级为结构单元 > 句子 > 字符：宁可在结构边界留小块也不斩断代码与表格；超长无标点日志才走硬切兜底防死循环。",
      descM1: "优先级：结构单元 > 句子 > 字符，全按 token 计数；",
      descM2: "宁留小块也不斩断代码块与表格，无标点才硬切。"
    },
    {
      id: "meta",
      shortM: "标题路径+小重叠",
      shortD: "拼入标题路径 + 仅邻块小重叠（不跨节）",
      chunks: [
        { lbl: "块1：[§2 鉴权] 正文", tok: 230, broken: false },
        { lbl: "块2：[§2 鉴权] +尾重叠", tok: 250, broken: false },
        { lbl: "块3：[§2 鉴权] 完整表", tok: 235, broken: false }
      ],
      unit: "标题路径写入文本 + 页码/更新时间元数据",
      intact: "不跨结构边界重叠（防两节语义污染）",
      warn: false,
      descD: "将 Markdown 标题路径拼进块文本提供语境，重叠只加在同节相邻块且比例要小（检索后须去重，防 Top-K 被同段占满）。",
      descM1: "把标题路径拼进块文本补齐上下文，引用直达小节；",
      descM2: "小比例重叠不跨节，检索后须去重防占满 Top-K。"
    },
    {
      id: "merge",
      shortM: "短块合并+调优",
      shortD: "过短块向上合并重算 Token + 真实题扫参",
      chunks: [
        { lbl: "块1：短标题并入正文", tok: 255, broken: false },
        { lbl: "块2：完整代码(重算)", tok: 240, broken: false },
        { lbl: "块3：按行切表+复表头", tok: 220, broken: false }
      ],
      unit: "合并后必须重新计算 Token 数",
      intact: "用真实问题扫 recall@k 与答案完整率定块大小",
      warn: false,
      descD: "单句或孤立标题嵌入没信息量须向上合并并重算 token；块大小不靠拍脑袋，用真实题测 recall@k 并盯“引用答不上”比例。",
      descM1: "孤立短块向上合并并重算 token，大表按行切复表头；",
      descM2: "用真实题扫 recall@k 与完整率定最佳块大小。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on recursive token-aware chunking
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种分块策略（或 Tab + 方向键）：观察同一篇含“标题+正文+代码块+表格”文档的切块边界与结构完整度。";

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

    svg = k.svgBox("文档递归分块器：结构优先级、按 Token 计数与标题路径");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "递归文档分块策略与代码块表格结构保真对比交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var brokenCnt = cur.chunks.filter(function (c) { return c.broken; }).length;
    btnEls = [];

    T(16, 24, mob ? "文档分块：结构优先 + 按 Token 计" : "文档递归分块器：结构单元 > 句子 > 字符 × Token 计数与标题路径（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种策略，看代码块与表格是否被斩断" : "点下方 4 种策略，对比同一文档（标题 + 正文 + 代码块 + 表格）切块后的结构完整性", 11.5, {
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

    // Source Document Strip (4 natural units)
    var docUnits = ["§2 标题+正文", "Python 代码块", "配置参数表（含表头）"];
    if (!mob) {
      T(28, pY + 22, "原始文档自然结构单元：", 11.5, { fill: MUTE, "font-weight": "600" });
      var ux = 166, uw = (W - 28 - ux - 16) / 3;
      docUnits.forEach(function (u, ui) {
        S("rect", { x: ux + ui * (uw + 8), y: pY + 8, width: uw, height: 24, rx: 3, fill: "rgba(100,116,139,0.10)", stroke: RULE });
        T(ux + ui * (uw + 8) + uw / 2, pY + 24, u, 11.5, { "text-anchor": "middle", fill: INK, "font-weight": "600" });
      });

      // Output Chunks visual
      T(28, pY + 56, "切分产出块（共 " + cur.chunks.length + " 块；蓝=结构完整，棕=被斩断/残缺）：", 12, { fill: INK, "font-weight": "700" });
      var chGap = 10;
      var chW = (W - 56 - chGap * (cur.chunks.length - 1)) / cur.chunks.length;
      cur.chunks.forEach(function (ch, ci) {
        var cx = 28 + ci * (chW + chGap), cy = pY + 68;
        var col = ch.broken ? BROWN : BP;
        S("rect", {
          x: cx, y: cy, width: chW, height: 74, rx: 5,
          fill: ch.broken ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.10)",
          stroke: col, "stroke-width": 1.4, "stroke-dasharray": ch.broken ? "4 3" : "none"
        });
        T(cx + chW / 2, cy + 28, ch.lbl, 11.5, { "text-anchor": "middle", fill: col, "font-weight": "700" });
        T(cx + chW / 2, cy + 54, "≈ " + ch.tok + " tok " + (ch.broken ? "✗" : "✓"), 11.5, { "text-anchor": "middle", fill: INK });
      });

      S("rect", { x: 28, y: pY + 158, width: W - 56, height: 42, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 183, "计量/规则：" + cur.unit + "   ｜   " + cur.intact, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, "切分产出（共 " + cur.chunks.length + " 块，棕=斩断结构）", 12, { fill: INK, "font-weight": "700" });
      cur.chunks.forEach(function (ch, ci) {
        var cy = pY + 32 + ci * 40;
        var col = ch.broken ? BROWN : BP;
        S("rect", {
          x: 26, y: cy, width: W - 52, height: 32, rx: 4,
          fill: ch.broken ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.10)",
          stroke: col, "stroke-width": 1.2, "stroke-dasharray": ch.broken ? "4 3" : "none"
        });
        T(34, cy + 20, ch.lbl, 11.5, { fill: col, "font-weight": "700" });
        T(W - 34, cy + 20, ch.tok + " tok " + (ch.broken ? "✗" : "✓"), 11.5, { "text-anchor": "end", fill: INK });
      });
      T(26, pY + 214, "计量：" + cur.unit.slice(0, 22), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 238, "状态：" + cur.intact.slice(0, 22), 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "当前策略：" + cur.shortD + "（残缺块：" + brokenCnt + "/" + cur.chunks.length + "）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "上线监控：盯“引用片段答不上问题”的比例与块 token 长尾分布，它往往直接指向切分漏洞而非模型能力。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "残缺块：" + brokenCnt + "/" + cur.chunks.length + " ｜ " + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "块太小会丢失条件，用真实题扫参定块大小。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("产出块数与完整度", cur.chunks.length + " 块（残缺 " + brokenCnt + " 块）");
    k.addStat("计量与边界规则", cur.unit);
    k.addStat("结构保真与验证", cur.intact);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "递归分块按“结构单元 > 句子 > 字符”并按 token 计数，把标题路径拼入块文本、小比例不跨节重叠，合并过短块后重算 token，并用真实问题扫 recall@k 定档位。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
