/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 3-Layer Agent Memory Architecture (Working / Episodic / Semantic) showing distinct
 *   write cadence, lifecycle/TTL, recall scoring (relevance x importance x time decay), conflict versioning,
 *   and memory pollution failure mode, grounded in knowledge/full/t3.json["t3q6"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var LAYERS = [
    {
      id: "working",
      shortM: "工作记忆",
      shortD: "工作记忆（当前上下文窗口）",
      store: "当前会话 Context Window",
      write: "每轮实时更新（容量有限）",
      ttl: "随会话结束立即消失",
      recall: "直接可见；注入过多长期记忆会挤掉当前任务",
      warn: false,
      descD: "工作记忆就是当前窗口，容量有限、随会话消亡；外部记忆注入必须设预算上限，否则挤掉当前任务信息让回答变泛。",
      descM1: "工作记忆即当前上下文窗口，随会话消失；",
      descM2: "注入外部记忆须设预算上限，防挤掉当前任务。"
    },
    {
      id: "episodic",
      shortM: "情节记忆",
      shortD: "情节记忆（历史摘要与关键事件）",
      store: "事件日志 / 会话摘要索引",
      write: "按事件触发（任务完成 / 用户纠正 / 明确要求）",
      ttl: "带时间衰减与 TTL（旧任务状态会过期）",
      recall: "综合相关性 × 重要性 × 时间衰减",
      warn: false,
      descD: "回答“上次我们改了什么”；按事件触发写入而非每轮全写，召回时加时间衰减避免过期任务状态误导当前轮。",
      descM1: "记录历史会话摘要与关键事件，按事件触发写入，",
      descM2: "召回须叠加时间衰减，防止过期任务状态干扰。"
    },
    {
      id: "semantic",
      shortM: "语义记忆",
      shortD: "语义记忆（稳定偏好与确认事实）",
      store: "结构化键值 KV / 向量库（带时间戳与来源）",
      write: "去重比对后写入；新事实覆盖旧值并留历史版本",
      ttl: "长周期 + 用户可查看/纠正/显式删除",
      recall: "只取少量高置信条目；分数相近且冲突时宁不注入",
      warn: false,
      descD: "存放稳定偏好与已确认约束；冲突时带时间戳和来源覆盖旧值并留历史版本，无法判断则降权而非误删，并支持用户删改。",
      descM1: "存稳定偏好与约束，写入前去重并带时间戳与来源；",
      descM2: "必须开放用户查看、纠正与删除入口以保合规与信任。"
    },
    {
      id: "pollute",
      shortM: "污染与混库故障",
      shortD: "痛点：全量原文混存 / 错误摘要永久污染",
      store: "三层混成一库 + 跨用户共享（高危!）",
      write: "每轮无差别全写（噪声固化、矛盾并存）",
      ttl: "无 TTL 无删除（错误前提越用越像真的）",
      recall: "同时召回互相矛盾的记忆，行为不可复现",
      warn: true,
      descD: "最危险是记忆污染与跨用户泄密：错误摘要写入后每轮都顺着错前提推理；混库后也无法单独清理短期噪声。",
      descM1: "全量原文混存且每轮乱写会固化错误摘要，",
      descM2: "导致跨用户泄密、矛盾召回与无法分层删除。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on Semantic memory
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 3 层记忆与故障态（或 Tab + 方向键）：对比工作、情节、语义三层的写入时机、生命周期与防污染机制。";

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

    svg = k.svgBox("Agent 三层记忆架构：工作、情节、语义分离与防污染");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 三层记忆架构与冲突遗忘治理交互图");

    var cur = LAYERS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "Agent 记忆：三层分治防污染" : "Agent 记忆架构：工作 / 情节 / 语义三层分治与冲突遗忘（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 个视角，对比写入频次、TTL 与召回规则" : "点下方 4 个视角，看三层记忆如何分库隔离、按事件触发写入并治理冲突与遗忘", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      LAYERS.forEach(function (ly, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (ly.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-layer": ly.id,
          "aria-label": ly.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (ly.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, ly.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % LAYERS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + LAYERS.length - 1) % LAYERS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      LAYERS.forEach(function (ly, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (ly.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-layer": ly.id,
          "aria-label": ly.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (ly.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, ly.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % LAYERS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + LAYERS.length - 1) % LAYERS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Left 3-tier vertical stack visualization
      var sx = 28, sw = 200;
      var stack = [
        { idx: 0, t: "工作记忆 Working", sub: "当前窗口 · 随会话消" },
        { idx: 1, t: "情节记忆 Episodic", sub: "历史摘要 · 事件触发" },
        { idx: 2, t: "语义记忆 Semantic", sub: "偏好事实 · 版本+TTL" }
      ];
      stack.forEach(function (st, si) {
        var sy = pY + 22 + si * 62;
        var hi = (sel === st.idx) || cur.warn;
        var stCol = cur.warn ? BROWN : (sel === st.idx ? BP : RULE);
        S("rect", {
          x: sx, y: sy, width: sw, height: 50, rx: 5,
          fill: hi ? (cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "rgba(100,116,139,0.06)",
          stroke: stCol, "stroke-width": hi ? 1.5 : 1,
          "stroke-dasharray": cur.warn ? "4 3" : "none"
        });
        T(sx + 12, sy + 21, st.t, 12, { fill: hi ? stCol : INK, "font-weight": "700" });
        T(sx + 12, sy + 40, cur.warn ? "混成一库·无法分层删!" : st.sub, 11.5, { fill: cur.warn ? BROWN : MUTE });
      });

      // Right: Detailed governance panel for selected layer
      var rx = 248, rw = W - 28 - rx;
      T(rx, pY + 24, cur.shortD, 12.5, { fill: mainCol, "font-weight": "700" });
      var rows = [
        { k: "存储形态", v: cur.store },
        { k: "写入策略", v: cur.write },
        { k: "周期/治理", v: cur.ttl },
        { k: "召回约束", v: cur.recall }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 38 + ri * 42;
        S("rect", { x: rx, y: ry, width: rw, height: 34, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 1 || ri === 2 ? mainCol : RULE });
        T(rx + 10, ry + 21, r.k + "：" + r.v, 11.5, { fill: INK, "font-weight": ri === 1 ? "600" : "500" });
      });
    } else {
      T(26, pY + 21, cur.shortD.slice(0, 22), 12, { fill: mainCol, "font-weight": "700" });
      var mRows = [
        { k: "存储", v: cur.store },
        { k: "写入", v: cur.write },
        { k: "治理", v: cur.ttl },
        { k: "召回", v: cur.recall }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 34 + ri * 54;
        S("rect", { x: 26, y: ry, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 1 ? mainCol : RULE });
        T(34, ry + 18, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, ry + 37, r.v.slice(0, 24), 11.5, { fill: INK, "font-weight": "600" });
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
      T(28, rY + 23, "记忆 vs RAG：RAG 是只读外部知识源；记忆有写入、去重、冲突合并与合规删除，治理成本远高于 RAG", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "原则：少而准才敢注入；按用户严格隔离记忆库，冲突无法判断时降权保留溯源而非悄悄丢弃。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "记忆 ≠ RAG：写入与冲突治理成本高得多", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "严禁跨用户共享记忆库，少而准才敢注入。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("写入节奏", cur.write);
    k.addStat("生命周期与治理", cur.ttl);
    k.addStat("召回与防污染", cur.recall);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "工作、情节、语义三层记忆写入频次与生命周期不同，绝不能把全部对话原文混存一库；须按事件触发写入、按相关性×重要性×时间衰减召回，并支持用户删改。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
