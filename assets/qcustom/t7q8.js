/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Two decoupled stages — Speaker Diarization (clustering -> SPK_0/SPK_1, measured by DER)
 *   vs Role Attribution (external evidence mapping -> Doctor/Patient, measured independently),
 *   proving role swap errors do not show up in DER. Grounded in knowledge/full/t7.json["t7q8"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // 4 conversational turns in a schematic clinic recording
  var TURNS = [
    { id: 0, start: 0, dur: 22, trueRole: "医生", txt: "今天哪里不舒服？" },
    { id: 1, start: 24, dur: 26, trueRole: "患者", txt: "咳嗽三天，有点低烧。" },
    { id: 2, start: 52, dur: 18, trueRole: "医生", txt: "先测体温，开点药。" },
    { id: 3, start: 72, dur: 24, trueRole: "患者", txt: "好的，谢谢医生。" }
  ];

  var MODES = [
    {
      id: "clean",
      shortM: "正确分离+映射",
      shortD: "正常分离 + 外部证据映射",
      clusters: ["SPK_0", "SPK_1", "SPK_0", "SPK_1"],
      roles: ["医生", "患者", "医生", "患者"],
      derMiss: 2, derFA: 1, derConf: 2,
      evidence: "自我介绍 + 问诊结构先验 + 置信度校验",
      warn: false,
      descD: "先用声纹聚类分出 SPK_0/SPK_1，再用“谁提问/名单/声纹库”独立映射角色，分离与归属双双准确。",
      descM1: "聚类只产无语义编号，独立映射层结合对话结构",
      descM2: "与业务名单定角色，并保留人工纠正入口。"
    },
    {
      id: "swap",
      shortM: "编号直当角色",
      shortD: "误区：聚类编号直当角色（整段错）",
      clusters: ["SPK_1", "SPK_0", "SPK_1", "SPK_0"],
      roles: ["患者", "医生", "患者", "医生"],
      derMiss: 2, derFA: 1, derConf: 2,
      evidence: "无映射层（硬编码 SPK_0=医生，簇号随机翻转）",
      warn: true,
      descD: "DER 依然极低（仅 5%），但聚类编号顺序随机，把编号直接当角色导致整段医患病历全写反！",
      descM1: "DER 仍只有 5% 看似完美，但簇编号顺序随机，",
      descM2: "把编号直当角色导致整段医患角色全反（0%准确）。"
    },
    {
      id: "overlap",
      shortM: "重叠与极短句",
      shortD: "痛点：重叠语音与极短回合",
      clusters: ["SPK_0", "SPK_1", "漏检", "SPK_0"],
      roles: ["医生", "患者", "丢失", "医生"],
      derMiss: 14, derFA: 3, derConf: 11,
      evidence: "传统流水线遇插话漏检 + 短句被并入邻人",
      warn: true,
      descD: "重叠语音与极短回合是 DER 最大误差源（漏检+混淆飙升）；重叠比例高时应考虑端到端 EEND/pyannote。",
      descM1: "重叠插话易整体漏检，极短句常被并入相邻说话人，",
      descM2: "高重叠场景需选端到端模型并按重叠率分桶评估。"
    },
    {
      id: "similar",
      shortM: "音色相近纠偏",
      shortD: "对策：音色相近 + 结构约束 + 人工纠偏",
      clusters: ["SPK_0", "SPK_1", "SPK_0", "SPK_1"],
      roles: ["医生", "患者", "医生", "患者"],
      derMiss: 3, derFA: 2, derConf: 4,
      evidence: "参与名单约束聚类 + 问答先验 + 低置信人工改判",
      warn: false,
      descD: "两人音色相近只靠声纹易编号互换；加参与者名单约束聚类、问答结构先验与低置信人工改判最稳。",
      descM1: "音色相近不能只靠声纹：加入名单约束聚类、",
      descM2: "问答结构先验与低置信人工改判即可低成本止损。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on the classic mistake: low DER but 0% role accuracy
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种场景（或 Tab + 方向键）：说话人分离（聚类算 DER）与角色归属（独立映射）是两件不同的事。";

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
    var H = mob ? 522 : 454;

    svg = k.svgBox("说话人分离（DER 聚类）vs 角色归属（独立映射）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "说话人分离与角色归属两阶段交互图：对比聚类编号 DER 与独立角色映射准确率");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var derTotal = cur.derMiss + cur.derFA + cur.derConf;
    var roleCorrect = 0;
    for (var i = 0; i < TURNS.length; i++) {
      if (cur.roles[i] === TURNS[i].trueRole) roleCorrect++;
    }
    var roleAcc = Math.round((roleCorrect / TURNS.length) * 100);
    btnEls = [];

    T(16, 24, mob ? "说话人分离 ≠ 角色归属" : "说话人分离（聚类·DER）vs 角色归属（映射·准确率）两阶段解耦（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 场景：看为何 DER 很低角色仍可全错" : "点下方 4 场景，观察聚类簇编号（SPK_0/1）与业务角色（医生/患者）为何必须拆成独立两层", 11.5, {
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

    // Two-stage timeline panel
    var pTop = mob ? 126 : 102;
    var pH = mob ? 256 : 228;
    S("rect", { x: 16, y: pTop, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    var tL = mob ? 24 : 116;
    var tR = W - 24;
    var tW = tR - tL;
    var segW = (tW - 18) / 4;

    if (!mob) {
      // Row 0: Ground truth
      T(26, pTop + 34, "真实说话人", 12, { fill: MUTE, "font-weight": "600" });
      // Row 1: Stage 1 Diarization cluster IDs
      T(26, pTop + 90, "① 聚类编号", 12, { fill: INK, "font-weight": "700" });
      T(26, pTop + 106, "（DER 评测）", 11.5, { fill: MUTE });
      // Row 2: Stage 2 Role attribution
      T(26, pTop + 166, "② 角色映射", 12, { fill: mainCol, "font-weight": "700" });
      T(26, pTop + 182, "（独立准确率）", 11.5, { fill: MUTE });
    } else {
      T(24, pTop + 19, "① 真实 vs 聚类编号（SPK 顺序随机）", 11.5, { fill: INK, "font-weight": "700" });
      T(24, pTop + 114, "② 角色归属输出（绿/蓝=对，棕=错）", 11.5, { fill: mainCol, "font-weight": "700" });
    }

    TURNS.forEach(function (tr, idx) {
      var sx = tL + idx * (segW + 6);
      var cl = cur.clusters[idx];
      var rl = cur.roles[idx];
      var roleOk = rl === tr.trueRole;
      var clMiss = cl === "漏检";

      if (!mob) {
        // Ground truth strip
        S("rect", { x: sx, y: pTop + 16, width: segW, height: 30, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
        T(sx + segW / 2, pTop + 35, tr.trueRole + "：" + tr.txt.slice(0, 5), 11.5, { "text-anchor": "middle", fill: MUTE });

        // Stage 1: Cluster box
        S("rect", {
          x: sx, y: pTop + 68, width: segW, height: 42, rx: 4,
          fill: clMiss ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.08)",
          stroke: clMiss ? BROWN : BP, "stroke-width": 1.2,
          "stroke-dasharray": clMiss ? "4 3" : "none"
        });
        T(sx + segW / 2, pTop + 93, cl, 12, { "text-anchor": "middle", fill: clMiss ? BROWN : BP, "font-weight": "700" });

        // Downward arrow from Stage 1 -> Stage 2
        S("line", { x1: sx + segW / 2, y1: pTop + 112, x2: sx + segW / 2, y2: pTop + 138, stroke: roleOk ? BP : BROWN, "stroke-width": 1.4 });
        S("polygon", {
          points: (sx + segW / 2) + "," + (pTop + 141) + " " + (sx + segW / 2 - 4) + "," + (pTop + 134) + " " + (sx + segW / 2 + 4) + "," + (pTop + 134),
          fill: roleOk ? BP : BROWN
        });

        // Stage 2: Mapped role
        S("rect", {
          x: sx, y: pTop + 144, width: segW, height: 42, rx: 4,
          fill: roleOk ? "rgba(29,78,216,0.12)" : "rgba(138,90,43,0.16)",
          stroke: roleOk ? BP : BROWN, "stroke-width": 1.5
        });
        T(sx + segW / 2, pTop + 169, rl + (roleOk ? " ✓" : " ✗"), 12, {
          "text-anchor": "middle", fill: roleOk ? BP : BROWN, "font-weight": "700"
        });
      } else {
        // Mobile compact 4-column strips
        S("rect", { x: sx, y: pTop + 28, width: segW, height: 64, rx: 4, fill: clMiss ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.07)", stroke: clMiss ? BROWN : RULE });
        T(sx + segW / 2, pTop + 48, "真:" + tr.trueRole, 11.5, { "text-anchor": "middle", fill: MUTE });
        T(sx + segW / 2, pTop + 76, cl, 11.5, { "text-anchor": "middle", fill: clMiss ? BROWN : BP, "font-weight": "700" });

        S("rect", {
          x: sx, y: pTop + 124, width: segW, height: 42, rx: 4,
          fill: roleOk ? "rgba(29,78,216,0.12)" : "rgba(138,90,43,0.16)",
          stroke: roleOk ? BP : BROWN, "stroke-width": 1.4
        });
        T(sx + segW / 2, pTop + 149, rl + (roleOk ? "✓" : "✗"), 11.5, {
          "text-anchor": "middle", fill: roleOk ? BP : BROWN, "font-weight": "700"
        });
      }
    });

    // DER breakdown bar inside panel bottom
    var dY = pTop + (mob ? 186 : 204);
    if (!mob) {
      T(26, dY + 12, "DER 构成（示意）= 漏检 " + cur.derMiss + "% + 误检 " + cur.derFA + "% + 混淆 " + cur.derConf + "% = " + derTotal + "%   ｜   角色归属准确率 = " + roleAcc + "%", 11.5, {
        fill: mainCol, "font-weight": "700"
      });
    } else {
      T(24, dY + 10, "DER = 漏" + cur.derMiss + "% + 误" + cur.derFA + "% + 混" + cur.derConf + "% = " + derTotal + "%", 11.5, { fill: INK, "font-weight": "600" });
      T(24, dY + 32, "角色归属准确率 = " + roleAcc + "%（与 DER 独立）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(24, dY + 54, "映射依据：" + cur.evidence.slice(0, 18), 11.5, { fill: MUTE });
    }

    // Bottom readout
    var rY = mob ? 398 : 346;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "映射依据：" + cur.evidence, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "生产提醒：实验室录音难复现远场与混响，上线前须用真实录音按重叠比例与回合长度分桶重测。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "结论：DER 低不代表角色映射正确", 12, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "上线前须用真实远场混响录音分桶重测。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("分离 DER（漏+误+混 示意）", derTotal + "%（" + cur.derMiss + "+" + cur.derFA + "+" + cur.derConf + "%）");
    k.addStat("角色归属准确率", roleAcc + "%（" + roleCorrect + "/" + TURNS.length + " 回合）");
    k.addStat("核心解耦原则", "聚类编号无语义，角色映射须独立评测与兜底");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "说话人分离（聚类产编号，用 DER 评）与角色归属（外部证据映射身份，独立算准确率）必须拆层；映射错了不会反映在 DER 里，却会污染整段业务记录。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
