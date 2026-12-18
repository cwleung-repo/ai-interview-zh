/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Benchmark Contamination Detection Matrix (4 contamination forms x 3 complementary detectors:
 *   13-gram overlap, embedding similarity, memorization/digit-swap probe) + temporal/private holdout rules,
 *   grounded in knowledge/full/t5.json["t5q5"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var FORMS = [
    {
      id: "exact",
      shortM: "原文照抄",
      shortD: "题目原文直接进入预训练语料",
      ngram: { hit: true, lbl: "强检出（13-gram 命中）" },
      embed: { hit: true, lbl: "强检出（向量近乎重合）" },
      probe: { hit: true, lbl: "检出（补全前半句+改数错）" },
      origAcc: "高分（背出原题）",
      swapAcc: "骤降（换数字算不对）",
      verdict: "已污染：分数不可用于路线决策",
      warn: true,
      descD: "13-gram 足够长，能区分真实照抄与巧合短语；重叠检测必须在训练前完成，训完再查只能知道却无法回退。",
      descM1: "13-gram 与嵌入相似度均可抓出原文照抄，",
      descM2: "检测必须在训练前跑，训完已无法回退。"
    },
    {
      id: "solution",
      shortM: "解析/答案泄露",
      shortD: "题目解析或答案被当成教程收录",
      ngram: { hit: true, lbl: "部分检出（解答片段重叠）" },
      embed: { hit: true, lbl: "检出（解题步骤高度相似）" },
      probe: { hit: true, lbl: "强检出（改数字套原答案）" },
      origAcc: "虚高（记住步骤模板）",
      swapAcc: "明显下降（步骤与数绑定）",
      verdict: "隐蔽污染：语料构建期即须过滤解析",
      warn: true,
      descD: "不只题目原文算污染，公开网页里的「题目解析」常被当教程喂入语料，把答案一起泄露，导致榜单分数虚高。",
      descM1: "网页里的“题目解析”常被当教程混入语料，",
      descM2: "须在语料构建期即过滤解析类内容。"
    },
    {
      id: "paraphrase",
      shortM: "翻译/近似改写",
      shortD: "翻译版或同分布近似改写（最隐蔽）",
      ngram: { hit: false, lbl: "漏检!（字面 13-gram 对不上）" },
      embed: { hit: true, lbl: "主检出（跨语/语义高相似）" },
      probe: { hit: true, lbl: "主检出（改数字立刻露馅）" },
      origAcc: "虚高（记住了同构套路）",
      swapAcc: "大幅下跌（记忆而非推理）",
      verdict: "最难查：单靠 13-gram 会放过！须三法联用",
      warn: true,
      descD: "翻译版与改写题字面 n-gram 完全对不上，却同样能大幅抬高分数；必须结合嵌入相似度与「换数字背题探测」。",
      descM1: "翻译与改写题会绕过 13-gram 字面查重！",
      descM2: "须靠嵌入相似度与换数字背题探测联手揪出。"
    },
    {
      id: "clean",
      shortM: "时间切分+动态题",
      shortD: "训练截止后新题 / 动态换数私有集",
      ngram: { hit: false, lbl: "0 异常（无历史重叠）" },
      embed: { hit: false, lbl: "正常分布（无复制簇）" },
      probe: { hit: false, lbl: "通过（换数字稳定答对）" },
      origAcc: "真实能力水平",
      swapAcc: "一致稳定（真推理）",
      verdict: "干净可比：附污染报告与截止时间方可报分",
      warn: false,
      descD: "按训练截止时间切分是最便宜且最难造假的防线；私有集也须限权、脱敏日志并提前备好替补集（假设它终将泄露）。",
      descM1: "按训练截止后时间切分 + 动态换数最难造假，",
      descM2: "对外报分须同时附污染检查结果与截止日期。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on Paraphrase/Translation (the sneakiest failure mode where 13-gram misses)
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种语料状态（或 Tab + 方向键）：对比 13-gram、嵌入相似度与改数字探测三种检测手段的盲区互补。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("基准污染检测：13-gram、嵌入相似度与背题探测三法互补");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "基准污染检测三手段互补交互图：展示原文照抄、解析泄露、翻译改写与干净新题的检出状态");

    var cur = FORMS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitCnt = (cur.ngram.hit ? 1 : 0) + (cur.embed.hit ? 1 : 0) + (cur.probe.hit ? 1 : 0);
    btnEls = [];

    T(16, 24, mob ? "基准污染检测：三法互补防漏检" : "基准污染检测：4 类形态 × 3 种检测手段互补与改数探测（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 类状态，看为何单用 13-gram 会放过改写" : "点下方 4 类状态，比较 13-gram 字面查重、嵌入相似度与“改数字背题探测”的检出盲区", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      FORMS.forEach(function (f, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (f.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-form": f.id,
          "aria-label": f.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (f.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, f.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % FORMS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + FORMS.length - 1) % FORMS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      FORMS.forEach(function (f, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (f.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-form": f.id,
          "aria-label": f.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (f.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, f.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % FORMS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + FORMS.length - 1) % FORMS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var detectors = [
      { name: "① 13-gram 字面重叠", res: cur.ngram },
      { name: "② 语义嵌入相似度", res: cur.embed },
      { name: "③ 补全/改数字背题探测", res: cur.probe }
    ];

    if (!mob) {
      var topY = 104, boxH = 216;
      // Left: 3 detectors
      var c1x = 16, c1w = 404;
      S("rect", { x: c1x, y: topY, width: c1w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(c1x + 12, topY + 23, "三种互补检测手段（任一项异常须人工复核）", 12, { fill: INK, "font-weight": "700" });

      detectors.forEach(function (d, di) {
        var dy = topY + 42 + di * 54;
        var isMissBug = cur.warn && !d.res.hit; // contaminated but detector missed!
        var isHit = d.res.hit;
        var col = isMissBug ? BROWN : (isHit ? BROWN : BP);
        S("rect", {
          x: c1x + 12, y: dy, width: c1w - 24, height: 42, rx: 4,
          fill: isHit ? "rgba(138,90,43,0.12)" : (isMissBug ? "rgba(138,90,43,0.06)" : "rgba(29,78,216,0.08)"),
          stroke: col, "stroke-width": (isHit || isMissBug) ? 1.4 : 1,
          "stroke-dasharray": isMissBug ? "4 3" : "none"
        });
        T(c1x + 22, dy + 25, d.name, 12, { fill: INK, "font-weight": "700" });
        T(c1x + c1w - 22, dy + 25, d.res.lbl, 11.5, { "text-anchor": "end", fill: col, "font-weight": "700" });
      });

      // Right: Memorization vs Reasoning probe (Original vs Digit-Swapped)
      var c2x = 434, c2w = 270;
      S("rect", { x: c2x, y: topY, width: c2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(c2x + 12, topY + 23, "背题强信号：原题 vs 换数字对比", 12, { fill: INK, "font-weight": "700" });
      T(c2x + 12, topY + 41, "状态：" + cur.shortD, 11.5, { fill: MUTE });

      S("rect", { x: c2x + 12, y: topY + 56, width: c2w - 24, height: 58, rx: 4, fill: "rgba(100,116,139,0.07)", stroke: RULE });
      T(c2x + 22, topY + 77, "原始基准题表现", 11.5, { fill: MUTE });
      T(c2x + 22, topY + 100, cur.origAcc, 12, { fill: INK, "font-weight": "700" });

      S("rect", {
        x: c2x + 12, y: topY + 126, width: c2w - 24, height: 64, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.3
      });
      T(c2x + 22, topY + 148, "换数字/改情境后表现", 11.5, { fill: MUTE });
      T(c2x + 22, topY + 173, cur.swapAcc, 12, { fill: mainCol, "font-weight": "700" });

      // Bottom readout
      var rY = 342;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "判定：" + cur.verdict, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "报分规范：必须附重叠率（按题统计）、是否含训练期题与私有 holdout 状态；宁报偏低干净分，不用污染分做决策。", 11.5, { fill: MUTE });
    } else {
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 158, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y1 + 21, "三法互补检测结果", 12, { fill: INK, "font-weight": "700" });
      detectors.forEach(function (d, di) {
        var dy = y1 + 34 + di * 38;
        var isMissBug = cur.warn && !d.res.hit;
        var col = (d.res.hit || isMissBug) ? BROWN : BP;
        S("rect", {
          x: 26, y: dy, width: W - 52, height: 30, rx: 4,
          fill: d.res.hit ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.07)",
          stroke: col, "stroke-width": 1.1, "stroke-dasharray": isMissBug ? "4 3" : "none"
        });
        T(34, dy + 19, d.name, 11.5, { fill: INK, "font-weight": "600" });
        T(W - 34, dy + 19, d.res.lbl.split("（")[0], 11.5, { "text-anchor": "end", fill: col, "font-weight": "700" });
      });

      var y2 = 296;
      S("rect", { x: 16, y: y2, width: W - 32, height: 86, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y2 + 22, "原题 vs 换数字背题探测", 12, { fill: INK, "font-weight": "700" });
      T(26, y2 + 46, "原题：" + cur.origAcc, 11.5, { fill: MUTE });
      T(26, y2 + 70, "改数：" + cur.swapAcc, 12, { fill: mainCol, "font-weight": "700" });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 108, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "结论：" + cur.verdict.slice(0, 20), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "宁可报偏低干净分，也不要用污染分做架构决策。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("告警检测手段数", cur.warn ? hitCnt + " / 3 种触发告警" : "0 / 3（干净无异常）");
    k.addStat("换数字推理检验", cur.swapAcc);
    k.addStat("架构决策可用性", cur.warn ? "不可用（会误导路线选择）" : "可用（须附截止期与检查脚本）");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "污染不止原文照抄，解析、翻译与改写会绕过 13-gram；须在训练前联用 13-gram、嵌入相似度与换数字探测，并以训练截止后时间切分与私有替补集兜底。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
