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
      shortM: "① 預訓練",
      shortD: "預訓練：無標註海量文字學語言與世界知識",
      lossMask: "全序列 Token 均算交叉熵損失",
      models: "1 個底座模型（注入知識的唯一主力階段）",
      goal: "學下一個 token 分佈、語言能力與世界知識",
      risk: "知識在此階段注入；後續 SFT 幾乎教不進新知識",
      warn: false,
      descD: "預訓練決定模型知道什麼；後續 SFT 資料量遠小於預訓練，只能調輸出分佈，想注新知識須靠繼續預訓練或 RAG。",
      descM1: "預訓練注入語言能力與世界知識；",
      descM2: "SFT 教不進新知識，新知識須靠繼續預訓練或 RAG。"
    },
    {
      id: "sft",
      shortM: "② SFT指令微調",
      shortD: "SFT：學“怎麼回答”（須 Mask 掉 User 損失!）",
      lossMask: "User 與 Padding 掩碼為 0，僅 Assistant 算損失",
      models: "1 個策略模型（少量高品質一致示範 > 海量噪聲）",
      goal: "對齊格式、語氣、任務遵循與多輪上下文跟隨",
      risk: "若對 User 也算 loss 會自問自答；不做偏好最佳化仍不懂拒答",
      warn: false,
      descD: "SFT 損失只算在 assistant 回覆上並保留完整多輪歷史；少量高一致示範遠勝海量噪聲，不能拿 SFT 替代偏好最佳化。",
      descM1: "SFT 只對 assistant token 算損失，user 必須 mask；",
      descM2: "少量高品質格式一致示範勝過大量噪聲樣本。"
    },
    {
      id: "pref",
      shortM: "③ PPO/DPO/GRPO",
      shortD: "偏好最佳化：成對比較學“哪種回答更好”",
      lossMask: "PPO(4模線上) / DPO(2模離線) / GRPO(組內均值省價值網)",
      models: "PPO: 策略+參考+獎勵+價值 ｜ GRPO: 省價值網省視訊記憶體",
      goal: "提升有用性與無害性（學會安全拒答）",
      risk: "DPO 對分佈外敏感；PPO 工程複雜但能線上探索",
      warn: false,
      descD: "PPO 線上取樣可控但需 4 模；DPO 離線直接最佳化簡單但怕分佈偏移；GRPO 靠同題多採樣組內均值做基線，省掉價值網。",
      descM1: "PPO 線上可控需 4 模；DPO 離線簡單但怕分佈偏移；",
      descM2: "GRPO 用同題多採樣組內均值作基線，省掉價值模型。"
    },
    {
      id: "tax",
      shortM: "④ 對齊稅與作弊",
      shortD: "隱性代價：對齊稅 & Reward Hacking（獎勵駭客）",
      lossMask: "模型迎合獎勵模型偏見（訓練分漲但線上答偏）",
      models: "緩解：多樣偏好資料 + 獨立評測集 + 人工抽檢",
      goal: "防止有用性提升壓低多樣性或損害知識準確率",
      risk: "標註標準不一令獎勵學到噪聲；切勿拿訓練集評測",
      warn: true,
      descD: "偏好最佳化可能損害多樣性與知識準確率（對齊稅），獎勵模型有偏更會誘發迎合刷分；須用獨立評測集配人工抽檢。",
      descM1: "偏好最佳化可能壓低多樣性與知識準確率（對齊稅），",
      descM2: "獎勵模型有偏會誘發迎合刷分，須獨立評測加人工抽檢。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on SFT masking visual
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個視角（或 Tab + 方向鍵）：區分預訓練、SFT（User 掩碼）與偏好最佳化（PPO/DPO/GRPO）的職責邊界。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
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

    svg = k.svgBox("預訓練、SFT 與偏好最佳化（PPO/DPO/GRPO）三階段職責對比");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "LLM 預訓練、SFT 損失掩碼與 PPO/DPO/GRPO 偏好最佳化三階段對比互動圖");

    var cur = STAGES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "預訓練 → SFT → 偏好最佳化" : "LLM 三階段訓練：預訓練（知識）→ SFT（格式）→ 偏好最佳化（優劣）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 個視角，看損失掩碼與 PPO/DPO/GRPO 分歧" : "點下方 4 個視角，看各階段職責、SFT 掩碼細節、PPO/DPO/GRPO 模型數與對齊稅", 11.5, {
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
          { t: "System / User 提問", w: 220, mask: true },
          { t: "Assistant 回覆（算 Loss = 1）", w: 290, mask: false },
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
          { t: "PPO（線上·4 模）", s: "策略+參考+獎勵+價值" },
          { t: "DPO（離線·2 模）", s: "隱式獎勵·怕分佈偏移" },
          { t: "GRPO（線上·省價值網）", s: "組內多採樣均值作基線" }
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
        var fl = ["① 預訓練（知識底座）", "② SFT（示範格式）", "③ 偏好最佳化（有用/無害）"];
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
        { k: "損失與機制", v: cur.lossMask },
        { k: "模型/資料開銷", v: cur.models },
        { k: "核心目標與邊界", v: cur.goal + " ｜ " + cur.risk }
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
        { k: "機制", v: cur.lossMask },
        { k: "開銷", v: cur.models },
        { k: "目標", v: cur.goal },
        { k: "風險", v: cur.risk }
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
      T(28, rY + 23, "職責分界：預訓練學知識 · SFT 學格式 · 偏好最佳化學好壞與拒答（三者不可互相替代）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "避坑：RLHF 不在預訓練階段進行；SFT 切勿對 user token 算損失，也不應盲目堆噪聲資料替代一致性。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "分界：預訓練(知識) · SFT(格式) · 偏好(優劣)", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "三階段各有資料與評測，切勿混為一談。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("損失與訓練機制", cur.lossMask);
    k.addStat("模型與資料需求", cur.models);
    k.addStat("典型失效風險", cur.risk);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "預訓練注入世界知識、SFT（須 mask 掉 user 損失）對齊格式與遵循、偏好最佳化（PPO/DPO/GRPO）塑造有用與拒答；須警惕對齊稅與獎勵駭客。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
