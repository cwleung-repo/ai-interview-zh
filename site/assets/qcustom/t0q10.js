/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 3-Stage LLM Training Pipeline (Pretraining -> SFT with user-token loss masking ->
 *   Preference Optimization PPO/DPO/GRPO model counts -> Alignment Tax & Reward Hacking),
 *   grounded in knowledge/full/t0.json["t0q10"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q10"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STAGES = [
    {
      id: "pre",
      shortM: "① 预训练",
      shortD: "预训练：无标注海量文本学语言与世界知识",
      lossMask: "全序列 Token 均算交叉熵损失",
      models: "1 个底座模型（注入知识的唯一主力阶段）",
      goal: "学下一个 token 分布、语言能力与世界知识",
      risk: "知识在此阶段注入；后续 SFT 几乎教不进新知识",
      warn: false,
      descD: "预训练决定模型知道什么；后续 SFT 数据量远小于预训练，只能调输出分布，想注新知识须靠继续预训练或 RAG。",
      descM1: "预训练注入语言能力与世界知识；",
      descM2: "SFT 教不进新知识，新知识须靠继续预训练或 RAG。"
    },
    {
      id: "sft",
      shortM: "② SFT指令微调",
      shortD: "SFT：学“怎么回答”（须 Mask 掉 User 损失!）",
      lossMask: "User 与 Padding 掩码为 0，仅 Assistant 算损失",
      models: "1 个策略模型（少量高质量一致示范 > 海量噪声）",
      goal: "对齐格式、语气、任务遵循与多轮上下文跟随",
      risk: "若对 User 也算 loss 会自问自答；不做偏好优化仍不懂拒答",
      warn: false,
      descD: "SFT 损失只算在 assistant 回复上并保留完整多轮历史；少量高一致示范远胜海量噪声，不能拿 SFT 替代偏好优化。",
      descM1: "SFT 只对 assistant token 算损失，user 必须 mask；",
      descM2: "少量高质量格式一致示范胜过大量噪声样本。"
    },
    {
      id: "pref",
      shortM: "③ PPO/DPO/GRPO",
      shortD: "偏好优化：成对比较学“哪种回答更好”",
      lossMask: "PPO(4模在线) / DPO(2模离线) / GRPO(组内均值省价值网)",
      models: "PPO: 策略+参考+奖励+价值 ｜ GRPO: 省价值网省显存",
      goal: "提升有用性与无害性（学会安全拒答）",
      risk: "DPO 对分布外敏感；PPO 工程复杂但能在线探索",
      warn: false,
      descD: "PPO 在线采样可控但需 4 模；DPO 离线直接优化简单但怕分布偏移；GRPO 靠同题多采样组内均值做基线，省掉价值网。",
      descM1: "PPO 在线可控需 4 模；DPO 离线简单但怕分布偏移；",
      descM2: "GRPO 用同题多采样组内均值作基线，省掉价值模型。"
    },
    {
      id: "tax",
      shortM: "④ 对齐税与作弊",
      shortD: "隐性代价：对齐税 & Reward Hacking（奖励黑客）",
      lossMask: "模型迎合奖励模型偏见（训练分涨但线上答偏）",
      models: "缓解：多样偏好数据 + 独立评测集 + 人工抽检",
      goal: "防止有用性提升压低多样性或损害知识准确率",
      risk: "标注标准不一令奖励学到噪声；切勿拿训练集评测",
      warn: true,
      descD: "偏好优化可能损害多样性与知识准确率（对齐税），奖励模型有偏更会诱发迎合刷分；须用独立评测集配人工抽检。",
      descM1: "偏好优化可能压低多样性与知识准确率（对齐税），",
      descM2: "奖励模型有偏会诱发迎合刷分，须独立评测加人工抽检。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on SFT masking visual
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个视角（或 Tab + 方向键）：区分预训练、SFT（User 掩码）与偏好优化（PPO/DPO/GRPO）的职责边界。";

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

    svg = k.svgBox("预训练、SFT 与偏好优化（PPO/DPO/GRPO）三阶段职责对比");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "LLM 预训练、SFT 损失掩码与 PPO/DPO/GRPO 偏好优化三阶段对比交互图");

    var cur = STAGES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "预训练 → SFT → 偏好优化" : "LLM 三阶段训练：预训练（知识）→ SFT（格式）→ 偏好优化（优劣）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 个视角，看损失掩码与 PPO/DPO/GRPO 分歧" : "点下方 4 个视角，看各阶段职责、SFT 掩码细节、PPO/DPO/GRPO 模型数与对齐税", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STAGES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-st": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STAGES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-st": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STAGES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STAGES.length - 1) % STAGES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Visual top strip tailored to active stage
      var stripY = pY + 20;
      if (cur.id === "sft") {
        // Explicit token loss mask visualization
        var segs = [
          { t: "System / User 提问", w: 220, mask: true },
          { t: "Assistant 回复（算 Loss = 1）", w: 290, mask: false },
          { t: "Padding (mask=0)", w: 138, mask: true }
        ];
        var sx = 28;
        segs.forEach(function (sg) {
          S("rect", {
            x: sx, y: stripY, width: sg.w - 6, height: 46, rx: 4,
            fill: sg.mask ? "rgba(100,116,139,0.10)" : "rgba(29,78,216,0.14)",
            stroke: sg.mask ? RULE : BP, "stroke-width": sg.mask ? 1 : 1.5,
            "stroke-dasharray": sg.mask ? "4 3" : "none"
          });
          T(sx + (sg.w - 6) / 2, stripY + 27, sg.t, 11.5, { "text-anchor": "middle", fill: sg.mask ? MUTE : BP, "font-weight": "700" });
          sx += sg.w;
        });
      } else if (cur.id === "pref") {
        // 3 Preference Optimizers comparison strip
        var opts = [
          { t: "PPO（在线·4 模）", s: "策略+参考+奖励+价值" },
          { t: "DPO（离线·2 模）", s: "隐式奖励·怕分布偏移" },
          { t: "GRPO（在线·省价值网）", s: "组内多采样均值作基线" }
        ];
        var ow = (W - 56 - 16) / 3;
        opts.forEach(function (op, oi) {
          var ox = 28 + oi * (ow + 8);
          S("rect", { x: ox, y: stripY, width: ow, height: 48, rx: 4, fill: "rgba(29,78,216,0.08)", stroke: BP, "stroke-width": 1.2 });
          T(ox + ow / 2, stripY + 20, op.t, 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });
          T(ox + ow / 2, stripY + 39, op.s, 11.5, { "text-anchor": "middle", fill: INK });
        });
      } else {
        // 3-Stage progression flow
        var fl = ["① 预训练（知识底座）", "② SFT（示范格式）", "③ 偏好优化（有用/无害）"];
        var fw = 200, fg = 28;
        fl.forEach(function (f, fi) {
          var fx = 28 + fi * (fw + fg);
          var hi = (cur.id === "pre" && fi === 0) || (cur.id === "tax" && fi === 2);
          S("rect", {
            x: fx, y: stripY, width: fw, height: 46, rx: 4,
            fill: hi ? (cur.warn ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.12)") : "rgba(100,116,139,0.06)",
            stroke: hi ? mainCol : RULE, "stroke-width": hi ? 1.5 : 1
          });
          T(fx + fw / 2, stripY + 27, f, 11.5, { "text-anchor": "middle", fill: hi ? mainCol : MUTE, "font-weight": hi ? "700" : "500" });
          if (fi < 2) {
            S("line", { x1: fx + fw + 4, y1: stripY + 23, x2: fx + fw + fg - 6, y2: stripY + 23, stroke: MUTE, "stroke-width": 1.4 });
            S("polygon", { points: (fx + fw + fg - 4) + "," + (stripY + 23) + " " + (fx + fw + fg - 10) + "," + (stripY + 19) + " " + (fx + fw + fg - 10) + "," + (stripY + 27), fill: MUTE });
          }
        });
      }

      var rows = [
        { k: "损失与机制", v: cur.lossMask },
        { k: "模型/数据开销", v: cur.models },
        { k: "核心目标与边界", v: cur.goal + " ｜ " + cur.risk }
      ];
      rows.forEach(function (r, ri) {
        var ry = pY + 82 + ri * 42;
        S("rect", { x: 28, y: ry, width: W - 56, height: 34, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 0 ? mainCol : RULE });
        T(38, ry + 21, r.k + "：", 11.5, { fill: MUTE, "font-weight": "600" });
        T(142, ry + 21, r.v, 11.5, { fill: ri === 0 ? mainCol : INK, "font-weight": ri === 0 ? "700" : "500" });
      });
    } else {
      T(26, pY + 21, cur.shortD.slice(0, 22), 12, { fill: mainCol, "font-weight": "700" });
      var mRows = [
        { k: "机制", v: cur.lossMask },
        { k: "开销", v: cur.models },
        { k: "目标", v: cur.goal },
        { k: "风险", v: cur.risk }
      ];
      mRows.forEach(function (r, ri) {
        var ry = pY + 34 + ri * 54;
        S("rect", { x: 26, y: ry, width: W - 52, height: 46, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: ri === 0 ? mainCol : RULE });
        T(34, ry + 18, r.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(34, ry + 37, r.v.slice(0, 24), 11.5, { fill: ri === 0 ? mainCol : INK, "font-weight": "600" });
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
      T(28, rY + 23, "职责分界：预训练学知识 · SFT 学格式 · 偏好优化学好坏与拒答（三者不可互相替代）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：RLHF 不在预训练阶段进行；SFT 切勿对 user token 算损失，也不应盲目堆噪声数据替代一致性。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "分界：预训练(知识) · SFT(格式) · 偏好(优劣)", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "三阶段各有数据与评测，切勿混为一谈。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("损失与训练机制", cur.lossMask);
    k.addStat("模型与数据需求", cur.models);
    k.addStat("典型失效风险", cur.risk);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "预训练注入世界知识、SFT（须 mask 掉 user 损失）对齐格式与遵循、偏好优化（PPO/DPO/GRPO）塑造有用与拒答；须警惕对齐税与奖励黑客。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
