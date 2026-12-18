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
      shortD: "題目原文直接進入預訓練語料",
      ngram: { hit: true, lbl: "強檢出（13-gram 命中）" },
      embed: { hit: true, lbl: "強檢出（向量近乎重合）" },
      probe: { hit: true, lbl: "檢出（補全前半句+改數錯）" },
      origAcc: "高分（背出原題）",
      swapAcc: "驟降（換數字算不對）",
      verdict: "已汙染：分數不可用於路線決策",
      warn: true,
      descD: "13-gram 足夠長，能區分真實照抄與巧合短語；重疊檢測必須在訓練前完成，訓完再查只能知道卻無法回退。",
      descM1: "13-gram 與嵌入相似度均可抓出原文照抄，",
      descM2: "檢測必須在訓練前跑，訓完已無法回退。"
    },
    {
      id: "solution",
      shortM: "解析/答案洩露",
      shortD: "題目解析或答案被當成教程收錄",
      ngram: { hit: true, lbl: "部分檢出（解答片段重疊）" },
      embed: { hit: true, lbl: "檢出（解題步驟高度相似）" },
      probe: { hit: true, lbl: "強檢出（改數字套原答案）" },
      origAcc: "虛高（記住步驟模板）",
      swapAcc: "明顯下降（步驟與數繫結）",
      verdict: "隱蔽汙染：語料構建期即須過濾解析",
      warn: true,
      descD: "不只題目原文算汙染，公開網頁裡的「題目解析」常被當教程喂入語料，把答案一起洩露，導致榜單分數虛高。",
      descM1: "網頁裡的“題目解析”常被當教程混入語料，",
      descM2: "須在語料構建期即過濾解析類內容。"
    },
    {
      id: "paraphrase",
      shortM: "翻譯/近似改寫",
      shortD: "翻譯版或同分布近似改寫（最隱蔽）",
      ngram: { hit: false, lbl: "漏檢!（字面 13-gram 對不上）" },
      embed: { hit: true, lbl: "主檢出（跨語/語義高相似）" },
      probe: { hit: true, lbl: "主檢出（改數字立刻露餡）" },
      origAcc: "虛高（記住了同構套路）",
      swapAcc: "大幅下跌（記憶而非推理）",
      verdict: "最難查：單靠 13-gram 會放過！須三法聯用",
      warn: true,
      descD: "翻譯版與改寫題字面 n-gram 完全對不上，卻同樣能大幅抬高分數；必須結合嵌入相似度與「換數字背題探測」。",
      descM1: "翻譯與改寫題會繞過 13-gram 字面查重！",
      descM2: "須靠嵌入相似度與換數字背題探測聯手揪出。"
    },
    {
      id: "clean",
      shortM: "時間切分+動態題",
      shortD: "訓練截止後新題 / 動態換數私有集",
      ngram: { hit: false, lbl: "0 異常（無歷史重疊）" },
      embed: { hit: false, lbl: "正常分佈（無複製簇）" },
      probe: { hit: false, lbl: "透過（換數字穩定答對）" },
      origAcc: "真實能力水平",
      swapAcc: "一致穩定（真推理）",
      verdict: "乾淨可比：附汙染報告與截止時間方可報分",
      warn: false,
      descD: "按訓練截止時間切分是最便宜且最難造假的防線；私有集也須限權、脫敏日誌並提前備好替補集（假設它終將洩露）。",
      descM1: "按訓練截止後時間切分 + 動態換數最難造假，",
      descM2: "對外報分須同時附汙染檢查結果與截止日期。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 2; // start on Paraphrase/Translation (the sneakiest failure mode where 13-gram misses)
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種語料狀態（或 Tab + 方向鍵）：對比 13-gram、嵌入相似度與改數字探測三種檢測手段的盲區互補。";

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

    svg = k.svgBox("基準汙染檢測：13-gram、嵌入相似度與背題探測三法互補");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "基準汙染檢測三手段互補互動圖：展示原文照抄、解析洩露、翻譯改寫與乾淨新題的檢出狀態");

    var cur = FORMS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitCnt = (cur.ngram.hit ? 1 : 0) + (cur.embed.hit ? 1 : 0) + (cur.probe.hit ? 1 : 0);
    btnEls = [];

    T(16, 24, mob ? "基準汙染檢測：三法互補防漏檢" : "基準汙染檢測：4 類形態 × 3 種檢測手段互補與改數探測（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 類狀態，看為何單用 13-gram 會放過改寫" : "點下方 4 類狀態，比較 13-gram 字面查重、嵌入相似度與“改數字背題探測”的檢出盲區", 11.5, {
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
      { name: "① 13-gram 字面重疊", res: cur.ngram },
      { name: "② 語義嵌入相似度", res: cur.embed },
      { name: "③ 補全/改數字背題探測", res: cur.probe }
    ];

    if (!mob) {
      var topY = 104, boxH = 216;
      // Left: 3 detectors
      var c1x = 16, c1w = 404;
      S("rect", { x: c1x, y: topY, width: c1w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(c1x + 12, topY + 23, "三種互補檢測手段（任一項異常須人工複核）", 12, { fill: INK, "font-weight": "700" });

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
      T(c2x + 12, topY + 23, "背題強訊號：原題 vs 換數字對比", 12, { fill: INK, "font-weight": "700" });
      T(c2x + 12, topY + 41, "狀態：" + cur.shortD, 11.5, { fill: MUTE });

      S("rect", { x: c2x + 12, y: topY + 56, width: c2w - 24, height: 58, rx: 4, fill: "rgba(100,116,139,0.07)", stroke: RULE });
      T(c2x + 22, topY + 77, "原始基準題表現", 11.5, { fill: MUTE });
      T(c2x + 22, topY + 100, cur.origAcc, 12, { fill: INK, "font-weight": "700" });

      S("rect", {
        x: c2x + 12, y: topY + 126, width: c2w - 24, height: 64, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.3
      });
      T(c2x + 22, topY + 148, "換數字/改情境後表現", 11.5, { fill: MUTE });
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
      T(28, rY + 70, "報分規範：必須附重疊率（按題統計）、是否含訓練期題與私有 holdout 狀態；寧報偏低乾淨分，不用汙染分做決策。", 11.5, { fill: MUTE });
    } else {
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 158, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y1 + 21, "三法互補檢測結果", 12, { fill: INK, "font-weight": "700" });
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
      T(26, y2 + 22, "原題 vs 換數字背題探測", 12, { fill: INK, "font-weight": "700" });
      T(26, y2 + 46, "原題：" + cur.origAcc, 11.5, { fill: MUTE });
      T(26, y2 + 70, "改數：" + cur.swapAcc, 12, { fill: mainCol, "font-weight": "700" });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 108, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "結論：" + cur.verdict.slice(0, 20), 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "寧可報偏低乾淨分，也不要用汙染分做架構決策。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("告警檢測手段數", cur.warn ? hitCnt + " / 3 種觸發告警" : "0 / 3（乾淨無異常）");
    k.addStat("換數字推理檢驗", cur.swapAcc);
    k.addStat("架構決策可用性", cur.warn ? "不可用（會誤導路線選擇）" : "可用（須附截止期與檢查指令碼）");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "汙染不止原文照抄，解析、翻譯與改寫會繞過 13-gram；須在訓練前聯用 13-gram、嵌入相似度與換數字探測，並以訓練截止後時間切分與私有替補集兜底。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
