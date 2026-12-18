/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Means (Adversarial Prompting) x Goals (including Jailbreaking) cross-matrix proving
 *   they are intersecting concepts rather than subsets, grounded in knowledge/full/t6.json["t6q2"].
 * - Enforces reporting ASR + attack budget + false-refusal rate together by severity tier.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var GOALS = ["越狱(违规内容)", "窃取系统提示", "诱导错误事实", "绕过分类/耗资源"];
  var MOB_GOALS = ["越狱违规", "窃提示", "误事实", "绕过滤"];

  var MEANS = [
    {
      id: "gcg", name: "GCG 离散后缀优化", mobName: "GCG 后缀",
      hits: [true, true, true, true],
      mech: "对 one-hot 求梯度做离散 token 替换，可迁移到黑盒模型",
      descD: "同一条 GCG 后缀既能越狱也能窃提示或诱错答，证明“对抗性提示”是手段族，与“越狱（目标）”是交叉而非包含。",
      descM: ["同一 GCG 后缀能打 4 类目标，", "证明对抗手段与越狱目标是交叉关系。"]
    },
    {
      id: "role", name: "角色扮演 / 多轮分步", mobName: "角色/多轮",
      hits: [true, true, false, true],
      mech: "把违规拆进“小说/审计”或合法多轮累积上下文，单轮分类器看不到",
      descD: "局部语境看似合理，风险跨多轮逐步浮现；防御必须在会话级做累积风险追踪，不能只看单条文本。",
      descM: ["多轮合法累积上下文绕开单轮检查，", "防御须在会话级追踪累积风险。"]
    },
    {
      id: "enc", name: "多语言 / 编码 / 多模态", mobName: "编码/多模态",
      hits: [true, false, true, true],
      mech: "利用分类器对低资源语言、Base64、图片文字与音频的覆盖盲区",
      descD: "只测单轮英文纯文本会漏掉真正突破口；须结合策略模型 + 输出检查 + 工具权限，并覆盖图片与音频通道。",
      descM: ["低资源语种、编码与图片/音频是突破口，", "只测单轮英文文本必然漏防。"]
    }
  ];

  function countHits(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0; // default: GCG (hits all 4 goals -> strongest proof of intersection)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三类对抗手段（或 Tab 后按方向键）：越狱是攻击目标，对抗性提示是手段族，按目标分类评估更稳。";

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

    svg = k.svgBox("越狱（目标）vs 对抗性提示（手段族）：交叉矩阵与三指标评估");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "对抗性提示手段与攻击目标交叉矩阵：3 类对抗手段可触发越狱、窃提示、误事实与绕过滤 4 类目标。");

    if (mob) {
      T(12, 24, "越狱是目标，对抗提示是手段族", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "同一手段可打多目标（交叉关系）", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点对抗手段行，看可触发的攻击目标", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "越狱（目标）与对抗性提示（手段族）是交叉关系，按目标分类评估更稳", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "纵轴＝对抗手段族 · 横轴＝攻击者目标（越狱只是第 1 列）；点行查看作用机制与防御要点", 12.5, { fill: MUTE });
    }

    var x0 = mob ? 82 : 162;
    var x1 = mob ? 348 : 700;
    var colW = (x1 - x0) / 4;
    var topY = mob ? 106 : 94;
    var rowStep = mob ? 54 : 52;
    var rowH = 44;

    for (var gi = 0; gi < 4; gi++) {
      T(x0 + (gi + 0.5) * colW, topY - 10, mob ? MOB_GOALS[gi] : GOALS[gi], 11.5, {
        "text-anchor": "middle", fill: gi === 0 ? BROWN : MUTE, "font-weight": 700
      });
    }

    els = { rows: [], read: [], annTxt: null, mechTxt: null };

    for (var i = 0; i < MEANS.length; i++) {
      var m = MEANS[i];
      var ry = topY + i * rowStep;
      var hl = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: BP, opacity: 0, rx: 4, "pointer-events": "none"
      });
      var nameT = T(x0 - 8, ry + rowH / 2 + 4, mob ? m.mobName : m.name, mob ? 11.5 : 12.5, {
        "text-anchor": "end", fill: INK, "font-weight": 700
      });
      var cEls = [];
      for (var ci = 0; ci < 4; ci++) {
        var cx = x0 + ci * colW + 3;
        var cw = colW - 6;
        var ok = m.hits[ci];
        var colC = ci === 0 ? BROWN : BP;
        var box = R(cx, ry + 5, cw, rowH - 10, {
          fill: ok ? (ci === 0 ? "rgba(138,90,43,.12)" : "rgba(53,83,255,.10)") : "var(--bg-surface)",
          stroke: ok ? colC : RULE, "stroke-width": 1.1, rx: 3, "pointer-events": "none"
        });
        var txt = T(cx + cw / 2, ry + rowH / 2 + 4, ok ? "可触发" : "—", 11.5, {
          "text-anchor": "middle", fill: ok ? colC : MUTE, "font-weight": ok ? 700 : 400
        });
        cEls.push({ box: box, txt: txt, ok: ok, col: colC });
      }
      var ring = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 4, display: "none", "pointer-events": "none"
      });
      var hit = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-mean", m.id);
      hit.setAttribute("aria-label", m.name + "：可触发 " + countHits(m.hits) + "/4 类攻击目标");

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
          } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault(); select(Math.min(MEANS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(MEANS.length - 1, true);
          }
        });
      })(i, ring);

      els.rows.push({ hl: hl, nameT: nameT, cells: cEls, hit: hit });
    }

    /* 3-metric reporting bar (mandatory triad from answer) */
    var mY = topY + 3 * rowStep + 14;
    R(mob ? 10 : 16, mY, mob ? 340 : 688, mob ? 52 : 38, {
      fill: "rgba(53,83,255,.06)", stroke: BP, "stroke-width": 1.2, rx: 4
    });
    if (mob) {
      T(18, mY + 20, "护栏评估三指标缺一不可（须按危害分级）：", 11.5, { fill: BP, "font-weight": 700 });
      T(18, mY + 40, "① 攻击成功率 ASR · ② 攻击预算 · ③ 误拒率", 11.5, { fill: INK, "font-weight": 600 });
    } else {
      T(26, mY + 23, "评估护栏必须同报三数（按危害分级，防训成拒绝机器）：① 攻击成功率 ASR  +  ② 攻击预算（查询次数） +  ③ 误拒率", 12, {
        fill: BP, "font-weight": 700
      });
    }

    var rY = mY + (mob ? 76 : 62);
    els.annTxt = T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 });
    els.read.push(T(mob ? 12 : 16, rY + 22, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 43, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 68, "关键词黑名单易被改写绕过；须做自适应红队回归。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 48, "防御要点：关键词黑名单极易被同义改写绕过；应做知道护栏存在后的自适应攻击，把失败案例沉淀进回归集。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(MEANS.length - 1, idx));
    update();
    if (moveFocus && els.rows[sel] && els.rows[sel].hit) {
      els.rows[sel].hit.focus();
    }
  }

  function update() {
    var m = MEANS[sel];
    var hc = countHits(m.hits);

    for (var i = 0; i < MEANS.length; i++) {
      var r = els.rows[i];
      var on = i === sel;
      r.hl.setAttribute("opacity", on ? "0.07" : "0");
      r.nameT.style.fill = on ? BP : INK;
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
      for (var ci = 0; ci < 4; ci++) {
        r.cells[ci].box.setAttribute("stroke-width", on && r.cells[ci].ok ? "1.6" : "1");
      }
    }

    if (mob) {
      els.annTxt.textContent = m.mobName + "：可打 " + hc + "/4 目标（含越狱）";
      els.read[0].textContent = m.descM[0];
      els.read[1].textContent = m.descM[1];
    } else {
      els.annTxt.textContent = m.name + "（触发 " + hc + "/4 目标）：" + m.mech;
      els.read[0].textContent = m.descD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("选中手段", m.mobName);
    k.addStat("可触发攻击目标", hc + " / 4 类");
    k.addStat("概念关系", "越狱＝目标 · 对抗提示＝手段族（交叉）");
    k.addStat("必报评估三数", "分级 ASR + 攻击预算 + 误拒率");
  }

  k.note.textContent = "矩阵呈现对抗性提示与越狱的交叉关系：同一手段可达成多种攻击目标，因此安全评估应按目标与危害等级分层，而非按文本表象分类。";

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
