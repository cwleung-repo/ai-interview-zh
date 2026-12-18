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
      name: "提示工程（Prompt）", mobName: "提示基线",
      short: "知识稳 · 行为通用",
      costRank: 1, latNote: "短提示最低；超长 few-shot prefill 线性涨",
      maintLayers: ["提示模板 + 评估集"],
      fitD: "先跑基线：1 周内测出瓶颈是缺知识还是缺行为；只有 token 成本，最便宜。",
      fitM: ["先跑 1 周基线定位瓶颈；", "仅 token 成本，超长 few-shot 拖慢 prefill。"],
      trapD: "忌：把长尾规则不断堆进 prompt，上下文拉长既贵又拖慢首包。",
      trapM: "忌：不断往 prompt 堆长尾规则，越堆越慢越脆。"
    },
    {
      id: "rag", qx: 1, qy: 0,
      name: "RAG 检索增强", mobName: "RAG 检索",
      short: "知识常变 · 要引用权限",
      costRank: 2, latNote: "增加检索 + 重排段（尾延迟波动大）",
      maintLayers: ["嵌入/索引与检索服务", "检索+生成评估集"],
      fitD: "知识会变、要给引用出处、要做文档权限过滤时必选；更新文档不用重训模型。",
      fitM: ["知识会变、要溯源与权限必选；", "更新文档只改索引，不重训。"],
      trapD: "忌：拿 RAG 硬解格式/语气问题，把规则全堆进提示词，长尾一多就崩。",
      trapM: "忌：用 RAG 解格式/语气，长尾一多就崩。"
    },
    {
      id: "lora", qx: 0, qy: 1,
      name: "LoRA 行为微调", mobName: "LoRA 微调",
      short: "知识已有 · 严控格式术语",
      costRank: 3, latNote: "合并后与基座同价（0 额外检索段）",
      maintLayers: ["标注/训练管线", "适配器版本与评估集"],
      fitD: "修正格式、语气、内部缩写与拒答策略；合并权重后延迟低于 RAG 与超长 few-shot。",
      fitM: ["调格式、术语、拒答策略；", "合并后延迟低于 RAG 与长提示。"],
      trapD: "忌：拿微调灌事实知识——模型记住的是措辞，换个问法就错且给不出出处。",
      trapM: "忌：用微调灌知识，换问法就露馅且无出处。"
    },
    {
      id: "hybrid", qx: 1, qy: 1,
      name: "RAG + LoRA 混合", mobName: "RAG + LoRA",
      short: "动态事实 + 严格行为",
      costRank: 4, latNote: "检索段 + 合并 LoRA（0 额外推理段）",
      maintLayers: ["检索索引（独立回滚）", "LoRA 适配器（独立回滚）", "双层消融评估集"],
      fitD: "生产常见组合：RAG 供证据与引用，LoRA 教模型“只用给定证据作答并稳定输出格式”。",
      fitM: ["RAG 供证据，LoRA 稳格式；", "索引与适配器分开迭代与回滚。"],
      trapD: "注意：评估必须能单独关掉检索或适配器做消融，否则说不清收益来自哪一层。",
      trapM: "注意：须分别消融检索与适配器，独立归因。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 3; // default: RAG + LoRA hybrid (the production synthesis)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点任一象限（或 Tab 后按方向键）：先分清缺“知识”还是缺“行为”，再看延迟链路、维护面与常见错配坑。";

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

    svg = k.svgBox("提示、RAG 与微调二维决策框架：先分知识与行为，再比成本与延迟");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "二维决策象限图：横轴为知识是否动态且需引用权限，纵轴为行为与格式是否严格；四个象限分别对应提示工程、RAG、LoRA 与 RAG+LoRA 混合。");

    if (mob) {
      T(12, 24, "先分缺知识还是缺行为：", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "RAG 管事实，LoRA 管行为", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "点选象限，看成本位次、额外延迟段与错配坑", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "先问缺知识还是缺行为：RAG 管动态事实与引用，LoRA 管稳定行为", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "二维决策图（不做虚构毫秒或报价）：点击任一象限查看适用条件、维护层数与典型错配坑", 12.5, { fill: MUTE });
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
    T(x0 + (mx - x0) / 2, y1 + 18, "知识静态/已有", 11.5, { "text-anchor": "middle", fill: MUTE });
    T(mx + (x1 - mx) / 2, y1 + 18, "知识常变/要引用权限 →", 11.5, { "text-anchor": "middle", fill: INK, "font-weight": 600 });

    if (mob) {
      T(x0 - 6, y0 + (my - y0) / 2 - 4, "行为", 11.5, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 6, y0 + (my - y0) / 2 + 11, "严格", 11.5, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 6, my + (y1 - my) / 2 - 4, "行为", 11.5, { "text-anchor": "end", fill: MUTE });
      T(x0 - 6, my + (y1 - my) / 2 + 11, "通用", 11.5, { "text-anchor": "end", fill: MUTE });
    } else {
      T(x0 - 10, y0 + (my - y0) / 2 - 4, "行为/格式", 12, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 10, y0 + (my - y0) / 2 + 13, "严格 ↑", 12, { "text-anchor": "end", fill: INK, "font-weight": 600 });
      T(x0 - 10, my + (y1 - my) / 2 - 4, "行为/格式", 12, { "text-anchor": "end", fill: MUTE });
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
        "成本序 #" + q.costRank + " · " + q.maintLayers.length + " 维护层",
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
      mob ? "检验法：同题换问法即退化，说明微调只记了措辞。" : "快速鉴别：把同一批问题换个问法，若微调模型明显退化，就是记住了措辞而非学会能力。",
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
      els.annTxt.textContent = q.name + "（成本 #" + q.costRank + "/4 · " + q.maintLayers.length + " 维护层）";
      els.read[0].textContent = q.fitM[0];
      els.read[1].textContent = q.fitM[1];
      els.trap.textContent = q.trapM;
    } else {
      els.annTxt.textContent =
        "选中 " + q.name + "：成本序 #" + q.costRank + "/4 · 延迟特征＝" + q.latNote;
      els.read[0].textContent = q.fitD;
      els.read[1].textContent = "";
      els.trap.textContent = q.trapD;
    }

    k.clearStats();
    k.addStat("选中方案", q.name);
    k.addStat("成本序（低→高）", "#" + q.costRank + " / 4（未含继续预训练）");
    k.addStat("需维护层数", q.maintLayers.length + " 层（" + q.maintLayers.join(" + ") + "）");
    k.addStat("延迟结构", q.latNote);
  }

  k.note.textContent = "图中成本序与延迟结构取自正文排序（提示 < RAG < LoRA < 全量/继续预训练；合并后 LoRA 延迟低于 RAG 与超长 few-shot），不含虚构报价或毫秒数。";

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
