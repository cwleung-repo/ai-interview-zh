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
      id: "rlhf", name: "1. RLHF（人类偏好）", mobName: "RLHF",
      sl: { actor: "human", title: "SFT：人类写示范回答", sub: "人工逐条编写高质量答案" },
      rl: { actor: "human", title: "RM：人类逐条排序成对回答", sub: "标注员长期暴露于有害内容" },
      cal: { actor: "human", title: "人类校准：直接产出全部标签", sub: "成本高、迭代慢、难审计原则" },
      humanStages: 2, aiStages: 0, hasSLCritique: "否（人工示范）",
      descD: "优化算法相同，但 SFT 与偏好排序均靠人类逐条标注：标注成本高，标注者需长期接触有害样本。",
      descM: ["SFT 与偏好排序全靠人类逐条标，", "成本高且标注者暴露于有害内容。"]
    },
    {
      id: "cai", name: "2. Constitutional AI", mobName: "CAI (SL+RL)",
      sl: { actor: "ai", title: "SL：模型按书面原则自评并改写", sub: "用改写数据做 SFT（决定上限）" },
      rl: { actor: "ai", title: "RL (RLAIF)：AI 按原则给成对回答打分", sub: "训练 AI 偏好模型替代人工排序" },
      cal: { actor: "human", title: "人类职责：写原则 + 少量抽检校准", sub: "不逐条标，但须防过度拒答与盲区" },
      humanStages: 0, aiStages: 2, hasSLCritique: "是（SL 自评改写）",
      descD: "CAI 是 RLAIF 的代表实现（含 SL + RL 两阶段）：原则可审计、可扩展，但受强基座能力与自身盲点限制。",
      descM: ["含 SL 自评改写 + RL 的 AI 打分；", "人类只写原则与抽检，受基座上限限制。"]
    },
    {
      id: "rlaif", name: "3. 广义 RLAIF", mobName: "广义 RLAIF",
      sl: { actor: "opt", title: "SL 阶段：可选（未必含自评改写）", sub: "可用常规 SFT 或 CAI 改写模型" },
      rl: { actor: "ai", title: "RL：用 AI 反馈替代人类偏好排序", sub: "评判依据可是原则、打分 rubric 或强模型" },
      cal: { actor: "human", title: "人类职责：设计评判标准 + 盲评抽检", sub: "防 AI 评委偏差与版本间拒答率漂移" },
      humanStages: 0, aiStages: 1, hasSLCritique: "可选（非必需）",
      descD: "RLAIF 泛指在 RL 阶段用 AI 反馈替代人类排序；CAI 更具体，明确包含书面原则驱动的 SL 改写 + RL 两阶段。",
      descM: ["泛指 RL 用 AI 反馈替人类排序；", "与 CAI 非同义词，CAI 含 SL+RL。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // default: Constitutional AI
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种对齐路线（或 Tab 后按方向键）：蓝＝AI 按原则评判，棕＝人类参与；差别在反馈来源，而非 RL 算法。";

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

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 446;

    svg = k.svgBox("Constitutional AI 与 RLHF / RLAIF：差别在反馈来源，而非优化算法");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "对齐反馈来源结构图：对比 RLHF、Constitutional AI（SL+RL）与广义 RLAIF 在监督阶段、强化学习阶段与人类校准上的分工。");

    if (mob) {
      T(12, 24, "CAI 与 RLHF 差在反馈来源：", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "人类写原则抽检，AI 逐条评判", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "蓝＝AI 按原则评判 · 棕＝人类参与；点路线对照", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "CAI 与 RLHF 差在反馈来源而非算法：人类写原则并抽检，AI 逐条评判", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "对比两阶段流程（SL 监督 → RL 强化学习）与人类职责；蓝色＝AI 驱动，棕色＝人类参与", 12.5, { fill: MUTE });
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
      var t2 = T(cx + chipW / 2, chipY + 34, "AI " + rg.aiStages + " 段 · 人标 " + rg.humanStages + " 段", 11.5, {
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
      hit.setAttribute("aria-label", rg.name + "：AI 评判 " + rg.aiStages + " 段，人类逐条标 " + rg.humanStages + " 段");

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
      T(12, rY + 66, "安全边界：CAI 管意愿，绝不替代权限控制与输出过滤。", 11.5, { fill: BROWN, "font-weight": 600 });
    } else {
      T(16, rY + 46, "别当成充分条件：CAI 优化的是“模型想不想配合”，绝不替代系统层的红队、权限控制与输出过滤。", 11.5, {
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
      { tag: "阶段 1 · 监督微调 (SL)", data: rg.sl },
      { tag: "阶段 2 · 偏好强化学习 (RL)", data: rg.rl },
      { tag: "校准与治理 · 原则 / 抽检", data: rg.cal }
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
      var badge = act === "ai" ? "AI 按原则评判" : (act === "human" ? "人类参与" : "可选路径");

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
      els.read[0].textContent = rg.mobName + "：AI " + rg.aiStages + " 段 / 人标 " + rg.humanStages + " 段";
      els.read[0].style.fill = sel === 0 ? BROWN : BP;
      els.read[1].textContent = rg.descM[0];
      els.read[2].textContent = rg.descM[1];
    } else {
      els.read[0].textContent =
        rg.name + "：AI 评判环节 " + rg.aiStages + "/2 · 人类逐条标注 " + rg.humanStages + "/2 · SL 自评改写＝" + rg.hasSLCritique;
      els.read[0].style.fill = sel === 0 ? BROWN : BP;
      els.read[1].textContent = rg.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("对齐路线", rg.mobName);
    k.addStat("人类逐条标注环节", rg.humanStages + " / 2（SL 与 RL）");
    k.addStat("AI 按原则评判环节", rg.aiStages + " / 2");
    k.addStat("SL 自我批评改写", rg.hasSLCritique);
  }

  k.note.textContent = "结构对比取自正文：RLHF 与 CAI/RLAIF 的核心差别在于反馈来源而非 RL 算法；原则须有冲突优先级（如生命安全 > 隐私 > 有用性）并独立监控过度拒答率。";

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
