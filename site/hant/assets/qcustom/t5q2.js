/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Atomic Claim-level Hallucination Decomposition checking each claim against both
 *   Retrieved Context (Faithfulness) and Ground-Truth Reality (Factuality), proving high faithfulness
 *   on wrong retrieval still produces wrong answers, grounded in knowledge/full/t5.json["t5q2"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var CASES = [
    {
      id: "clean",
      shortM: "忠實且正確",
      shortD: "檢索正確 + 全 Claim 蘊含",
      retOk: true,
      retNote: "檢索命中最新《2026 退款政策》原文",
      claims: [
        { txt: "主體：標準會員商品", ctx: true, fact: true, tag: "支援+屬實" },
        { txt: "時限：簽收後 14 天內", ctx: true, fact: true, tag: "支援+屬實" },
        { txt: "條件：未拆封可全額退", ctx: true, fact: true, tag: "支援+屬實" }
      ],
      issueType: "無幻覺（引用可點選回溯原文）",
      fix: "保持強制引用 + 證據不足時顯式拒答",
      warn: false,
      descD: "3 條原子命題（主體/時間/條件）全部被檢索片段蘊含且符合事實，引用可點開原文段落核驗。",
      descM1: "3 條原子命題均被檢索原文蘊含且屬實，",
      descM2: "忠實度與客觀正確率同為 100%。"
    },
    {
      id: "wrongret",
      shortM: "忠實但檢索錯",
      shortD: "對“錯上下文”的忠實（仍答錯）",
      retOk: false,
      retNote: "檢索誤召回已廢止的《2022 舊版規則》",
      claims: [
        { txt: "主體：標準會員商品", ctx: true, fact: true, tag: "支援+屬實" },
        { txt: "時限：簽收後 7 天內", ctx: true, fact: false, tag: "忠實舊文·錯" },
        { txt: "條件：需扣 10% 手續費", ctx: true, fact: false, tag: "忠實舊文·錯" }
      ],
      issueType: "檢索召回錯誤（非生成不忠實）",
      fix: "先修檢索 recall 與文件時效，而非狂壓生成溫度",
      warn: true,
      descD: "忠實度 100%（全都能在召回舊文件裡找到出處），但因檢索錯了，答案仍錯！必須分層報檢索 recall 與忠實度。",
      descM1: "忠實度 100% 卻答錯：模型忠實引用了過時文件！",
      descM2: "不能只看忠實度，須同時測檢索 recall。"
    },
    {
      id: "coverage",
      shortM: "未提及但屬實",
      shortD: "上下文未提及但事實正確（覆蓋問題）",
      retOk: false,
      retNote: "檢索漏掉“運費險”條款段落",
      claims: [
        { txt: "主體：標準會員商品", ctx: true, fact: true, tag: "支援+屬實" },
        { txt: "時限：簽收後 14 天內", ctx: true, fact: true, tag: "支援+屬實" },
        { txt: "補充：免退貨運費險", ctx: false, fact: true, tag: "未提及·覆蓋缺" }
      ],
      issueType: "檢索覆蓋不足（≠捏造）",
      fix: "擴充檢索覆蓋；當忠實度修只會讓模型更愛拒答",
      warn: true,
      descD: "第 3 條事實正確但上下文未提——這是覆蓋問題而非編造；把它當忠實度硬修只會把模型調成過度拒答。",
      descM1: "上下文未提及但事實正確，屬於檢索覆蓋問題；",
      descM2: "誤當忠實度修只會讓模型過度拒答。"
    },
    {
      id: "mixed",
      shortM: "句內混編捏造",
      shortD: "半真半假捏造（Claim 級才抓出）",
      retOk: true,
      retNote: "檢索原文明確寫“不含生鮮品類”",
      claims: [
        { txt: "主體：標準會員商品", ctx: true, fact: true, tag: "支援+屬實" },
        { txt: "時限：簽收後 14 天內", ctx: true, fact: true, tag: "支援+屬實" },
        { txt: "範圍：含所有生鮮品類", ctx: false, fact: false, tag: "與原文矛盾!" }
      ],
      issueType: "忠實度違背 + 事實捏造",
      fix: "拆原子 Claim（保數字/否定）+ 強拒答與人工複核",
      warn: true,
      descD: "句子級打分常放過“前半句對、後半句編”的混編句；拆到原子 claim 並保留數字與否定詞才能精確定位矛盾。",
      descM1: "句子級評估會放過半真半假的混編句；",
      descM2: "拆到原子 claim 並保留數字與否定詞才抓得出。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on "faithful to wrong context" to immediately surface the core insight
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種幻覺分類（或 Tab + 方向鍵）：把回答拆成 3 條原子 Claim，同時對照檢索上下文與客觀事實。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("幻覺檢測：三分類、原子 Claim 校驗與“檢索錯也會忠實”");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 幻覺原子 Claim 校驗圖：區分與上下文矛盾、上下文未提及與檢索錯誤導致的忠實錯答");

    var cur = CASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var ctxSup = cur.claims.filter(function (c) { return c.ctx; }).length;
    var factOk = cur.claims.filter(function (c) { return c.fact; }).length;
    var faithPct = Math.round((ctxSup / cur.claims.length) * 100);
    var factPct = Math.round((factOk / cur.claims.length) * 100);
    btnEls = [];

    T(16, 24, mob ? "幻覺檢測：先分類，再拆 Claim 校驗" : "幻覺檢測：原子 Claim 級校驗（忠實度 ≠ 事實正確，須先分類）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 類場景，看忠實度與客觀正確率如何背離" : "點下方 4 類場景，將回答拆成 3 條原子 Claim 逐條對照“檢索上下文”與“客觀事實”", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      CASES.forEach(function (c, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      CASES.forEach(function (c, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (c.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": c.id,
          "aria-label": c.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (c.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, c.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    // Claim verification table
    var tY = mob ? 126 : 104;
    var tH = mob ? 258 : 220;
    S("rect", { x: 16, y: tY, width: W - 32, height: tH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    // Retrieval banner inside top of table
    S("rect", {
      x: 26, y: tY + 12, width: W - 52, height: 30, rx: 4,
      fill: cur.retOk ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.10)",
      stroke: cur.retOk ? BP : BROWN, "stroke-width": 1
    });
    T(36, tY + 31, (cur.retOk ? "檢索正常：" : "檢索異常：") + cur.retNote, 11.5, {
      fill: cur.retOk ? BP : BROWN, "font-weight": "700"
    });

    if (!mob) {
      // Column headers
      var c0 = 26, c1 = 304, c2 = 434, c3 = 564;
      T(c0 + 8, tY + 64, "原子 Claim（保留數字/時間/主體/否定）", 11.5, { fill: MUTE, "font-weight": "600" });
      T(c1 + 56, tY + 64, "檢索上下文蘊含", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });
      T(c2 + 56, tY + 64, "客觀事實正確", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });
      T(c3 + 64, tY + 64, "歸類判定", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "600" });

      cur.claims.forEach(function (cl, ci) {
        var ry = tY + 74 + ci * 44;
        var allOk = cl.ctx && cl.fact;
        S("rect", {
          x: 26, y: ry, width: W - 52, height: 36, rx: 4,
          fill: allOk ? "rgba(100,116,139,0.05)" : "rgba(138,90,43,0.09)",
          stroke: allOk ? RULE : BROWN, "stroke-width": allOk ? 0.9 : 1.2
        });
        T(c0 + 10, ry + 22, "C" + (ci + 1) + " · " + cl.txt, 12, { fill: INK, "font-weight": "600" });
        T(c1 + 56, ry + 22, cl.ctx ? "蘊含 ✓" : "未支援 ✗", 11.5, {
          "text-anchor": "middle", fill: cl.ctx ? BP : BROWN, "font-weight": "700"
        });
        T(c2 + 56, ry + 22, cl.fact ? "屬實 ✓" : "錯誤 ✗", 11.5, {
          "text-anchor": "middle", fill: cl.fact ? BP : BROWN, "font-weight": "700"
        });
        T(c3 + 64, ry + 22, cl.tag, 11.5, {
          "text-anchor": "middle", fill: allOk ? BP : BROWN, "font-weight": "700"
        });
      });
    } else {
      cur.claims.forEach(function (cl, ci) {
        var ry = tY + 52 + ci * 64;
        var allOk = cl.ctx && cl.fact;
        S("rect", {
          x: 26, y: ry, width: W - 52, height: 54, rx: 4,
          fill: allOk ? "rgba(100,116,139,0.06)" : "rgba(138,90,43,0.10)",
          stroke: allOk ? RULE : BROWN, "stroke-width": allOk ? 1 : 1.3
        });
        T(34, ry + 20, "C" + (ci + 1) + " · " + cl.txt, 11.5, { fill: INK, "font-weight": "700" });
        T(34, ry + 42, "上下文:" + (cl.ctx ? "蘊含✓" : "無✗") + "  事實:" + (cl.fact ? "對✓" : "錯✗"), 11.5, {
          fill: allOk ? BP : BROWN, "font-weight": "600"
        });
        T(W - 34, ry + 42, cl.tag, 11.5, { "text-anchor": "end", fill: allOk ? BP : BROWN, "font-weight": "700" });
      });
    }

    // Bottom readout
    var rY = mob ? 398 : 342;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "歸因：" + cur.issueType + " ｜ 忠實度 " + faithPct + "% vs 事實正確 " + factPct + "%", 12, {
        fill: mainCol, "font-weight": "700"
      });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "口徑注意：忠實度與無支撐主張率互補（1−x）勿重複報兩遍；須寫清分母並按醫療/閒聊等風險分檔設閾值。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "忠實度 " + faithPct + "% vs 事實正確 " + factPct + "%", 12, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "治理：" + cur.fix.slice(0, 22), 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("上下文忠實度", faithPct + "%（" + ctxSup + "/" + cur.claims.length + " Claim 蘊含）");
    k.addStat("客觀事實正確率", factPct + "%（" + factOk + "/" + cur.claims.length + " Claim 屬實）");
    k.addStat("缺陷分類與修法", cur.issueType);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "幻覺必須拆成“與上下文矛盾 / 上下文未提及 / 客觀捏造”三類並在原子 Claim 級校驗；單靠忠實度無法發現“檢索錯誤導致的忠實錯答”。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
