/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Same-sentence ASR WER vs Entity Error Rate vs Downstream Task Success contrast +
 *   normalization manipulation & end-to-end voice evaluation, grounded in knowledge/full/t7.json["t7q5"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // 10-token reference utterance (2 critical entities: "阿司匹林" & "500元")
  var REF = ["請", "幫", "我", "把", "阿司匹林", "的", "退款", "改成", "500元", "吧"];
  var IS_ENT = [false, false, false, false, true, false, false, false, true, false];

  var CASES = [
    {
      id: "func",
      shortM: "虛詞錯3處",
      shortD: "場景 A：虛詞錯 3 處（WER 高但可用）",
      hyp: ["親", "幫", "我", "把", "阿司匹林", "得", "退款", "改成", "500元", "啊"],
      normNote: "未做文字歸一化",
      taskOk: true,
      taskLabel: "下游任務成功（實體全對）",
      warn: false,
      descD: "WER 高達 30%，但錯的都是“請/的/吧”虛詞，核心藥名與金額完全正確，使用者幾乎無感。",
      descM1: "WER=30% 看似很差，但全錯在虛詞，",
      descM2: "藥名與金額零失誤，下游任務正常完成。"
    },
    {
      id: "entity",
      shortM: "實體錯1處",
      shortD: "場景 B：金額錯 1 處（WER 低卻致命）",
      hyp: ["請", "幫", "我", "把", "阿司匹林", "的", "退款", "改成", "50元", "吧"],
      normNote: "未做文字歸一化",
      taskOk: false,
      taskLabel: "下游任務失敗（金額少一位）",
      warn: true,
      descD: "WER 僅 10% 看似漂亮，卻把“500元”錯成“50元”——金額、藥名、人名錯一個就徹底不可用。",
      descM1: "WER 僅 10% 看似優秀，卻把 500元 錯成 50元，",
      descM2: "實體錯一個的業務代價遠超虛詞錯三個。"
    },
    {
      id: "norm",
      shortM: "歸一化操縱",
      shortD: "場景 C：換歸一化指令碼“洗低”WER",
      hyp: ["請", "幫", "我", "把", "阿司匹林", "的", "退款", "改成", "五百元", "吧"],
      normNote: "數字轉寫歸一化後判為 0 錯（隱瞞格式差異）",
      normZero: true,
      taskOk: true,
      taskLabel: "同一系統換指令碼可差幾個點",
      warn: true,
      descD: "去標點、數字轉寫、繁簡統一能讓 WER 賬面驟降；報告 WER 時必須寫清文字預處理規則。",
      descM1: "換一套數字/標點歸一化指令碼 WER 能差好幾個點，",
      descM2: "不寫明預處理口徑，跨系統 WER 毫無可比性。"
    },
    {
      id: "e2e",
      shortM: "端到端語音評",
      shortD: "場景 D：語音進/出（含打斷與 TTS）",
      hyp: ["請", "幫", "我", "把", "阿斯匹林", "的", "退款", "改成", "500元", "吧"],
      normNote: "ASR 僅差 1 音近字，但 TTS 念數字斷句怪+打斷接不上",
      taskOk: false,
      taskLabel: "分段分高，端到端任務失敗",
      warn: true,
      descD: "自動指標（UTMOS/SECS）僅用於篩選；驗收須用人工成對 CMOS + 含打斷/噪聲/弱網的端到端任務成功率。",
      descM1: "UTMOS/SECS 僅作篩選，驗收靠人工 CMOS，",
      descM2: "須整條鏈路實測打斷、插話、噪聲與弱網。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on fatal low-WER entity error
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個評測場景（或 Tab + 方向鍵）：對比同一句 10 詞參考文字下，WER 平均值、實體錯誤率與端到端任務成功率的背離。";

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

    svg = k.svgBox("ASR 與 TTS 評估：為什麼平均 WER 不夠用");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "ASR 與 TTS 評估對比圖：展示平均 WER、實體錯誤率、歸一化口徑與端到端任務成功率的背離");

    var cur = CASES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    // Live calculation from REF vs cur.hyp
    var errs = 0, entErrs = 0, entTotal = 0;
    for (var i = 0; i < REF.length; i++) {
      if (IS_ENT[i]) entTotal++;
      if (REF[i] !== cur.hyp[i]) {
        errs++;
        if (IS_ENT[i]) entErrs++;
      }
    }
    var rawWer = Math.round((errs / REF.length) * 100);
    var dispWer = cur.normZero ? 0 : rawWer;
    var entRate = Math.round((entErrs / entTotal) * 100);

    T(16, 24, mob ? "語音評估：為什麼只看 WER 會失真" : "ASR / TTS 評估：同句對比 WER 平均值、實體錯誤率與端到端成敗（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種場景（共 10 詞，含 2 個關鍵實體）" : "點下方 4 種場景（10 詞參考句，含 2 個關鍵實體“阿司匹林”“500元”），看指標如何背離體驗", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      CASES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": m.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % CASES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + CASES.length - 1) % CASES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      CASES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-case": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM + (idx === 0 ? " (30%)" : idx === 1 ? " (10%)" : ""), {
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

    if (!mob) {
      // Desktop: Top token diff strip (10 tokens) + Bottom 3-metric comparison bar chart
      var stripY = 102;
      S("rect", { x: 16, y: stripY, width: W - 32, height: 100, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(28, stripY + 22, "參考句 vs 識別結果（藍框 = 關鍵業務實體；棕框 = 識別錯誤）", 12, { fill: INK, "font-weight": "700" });

      var tx = 28;
      var tokWidths = [46, 46, 46, 46, 94, 46, 62, 62, 86, 46];
      for (var ti = 0; ti < REF.length; ti++) {
        var tw = tokWidths[ti];
        var diff = REF[ti] !== cur.hyp[ti];
        var ent = IS_ENT[ti];
        var fillCol = diff ? "rgba(138,90,43,0.16)" : (ent ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.06)");
        var strokeCol = diff ? BROWN : (ent ? BP : RULE);
        S("rect", { x: tx, y: stripY + 34, width: tw - 6, height: 52, rx: 4, fill: fillCol, stroke: strokeCol, "stroke-width": (diff || ent) ? 1.4 : 0.9 });
        T(tx + (tw - 6) / 2, stripY + 54, REF[ti], 11.5, { "text-anchor": "middle", fill: MUTE });
        T(tx + (tw - 6) / 2, stripY + 76, cur.hyp[ti], 12, {
          "text-anchor": "middle", fill: diff ? BROWN : (ent ? BP : INK), "font-weight": (diff || ent) ? "700" : "500"
        });
        tx += tw;
      }

      // Metric comparison panel
      var mY = 216;
      S("rect", { x: 16, y: mY, width: W - 32, height: 112, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(28, mY + 22, "指標對照（賬面 WER vs 實體錯誤率 vs 業務結果）", 12, { fill: INK, "font-weight": "700" });
      T(W - 28, mY + 22, cur.normNote, 11.5, { "text-anchor": "end", fill: MUTE });

      var bL = 148, bW = 290;
      // Bar 1: Reported WER
      T(28, mY + 54, "賬面 WER", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: mY + 41, width: bW, height: 18, rx: 3, fill: "rgba(100,116,139,0.12)" });
      if (dispWer > 0) S("rect", { x: bL, y: mY + 41, width: Math.max(8, bW * (dispWer / 100)), height: 18, rx: 3, fill: BP, opacity: "0.8" });
      T(bL + bW + 10, mY + 55, dispWer + "% (" + (cur.normZero ? "0/10 經歸一化" : errs + "/10 詞") + ")", 11.5, { fill: BP, "font-weight": "700" });

      // Bar 2: Entity Error Rate
      T(28, mY + 88, "關鍵實體錯誤率", 12, { fill: INK, "font-weight": "600" });
      S("rect", { x: bL, y: mY + 75, width: bW, height: 18, rx: 3, fill: "rgba(100,116,139,0.12)" });
      if (entRate > 0) S("rect", { x: bL, y: mY + 75, width: Math.max(8, bW * (entRate / 100)), height: 18, rx: 3, fill: BROWN, opacity: "0.85" });
      T(bL + bW + 10, mY + 89, entRate + "% (" + entErrs + "/" + entTotal + " 實體)", 11.5, { fill: entRate > 0 ? BROWN : BP, "font-weight": "700" });

      // Bottom readout
      var rY = 344;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 86, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "端到端判定：" + cur.taskLabel, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 69, "TTS 驗收：UTMOS/SECS 僅用於篩選；上線須靠固定裝置人工成對 CMOS + 數字/專名/長句難例。", 11.5, { fill: MUTE });
    } else {
      // Mobile stacked layout
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 136, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y1 + 20, "參考 vs 識別（2行×5詞，棕=錯）", 12, { fill: INK, "font-weight": "700" });

      var mw = (W - 52) / 5;
      for (var mi = 0; mi < REF.length; mi++) {
        var mc = mi % 5, mr = Math.floor(mi / 5);
        var mx = 26 + mc * mw, my = y1 + 30 + mr * 48;
        var md = REF[mi] !== cur.hyp[mi];
        var me = IS_ENT[mi];
        S("rect", {
          x: mx + 2, y: my, width: mw - 4, height: 42, rx: 3,
          fill: md ? "rgba(138,90,43,0.16)" : (me ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.06)"),
          stroke: md ? BROWN : (me ? BP : RULE), "stroke-width": (md || me) ? 1.3 : 0.8
        });
        T(mx + mw / 2, my + 16, REF[mi].length > 3 ? REF[mi].slice(0, 3) + "…" : REF[mi], 11.5, { "text-anchor": "middle", fill: MUTE });
        T(mx + mw / 2, my + 34, cur.hyp[mi].length > 3 ? cur.hyp[mi].slice(0, 3) + "…" : cur.hyp[mi], 11.5, {
          "text-anchor": "middle", fill: md ? BROWN : (me ? BP : INK), "font-weight": (md || me) ? "700" : "500"
        });
      }

      var y2 = 276;
      S("rect", { x: 16, y: y2, width: W - 32, height: 118, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y2 + 21, "賬面 WER vs 實體錯誤率", 12, { fill: INK, "font-weight": "700" });
      var mbL = 112, mbW = W - 186;
      T(26, y2 + 54, "賬面 WER", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: y2 + 42, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      if (dispWer > 0) S("rect", { x: mbL, y: y2 + 42, width: Math.max(8, mbW * (dispWer / 100)), height: 16, rx: 3, fill: BP, opacity: "0.85" });
      T(mbL + mbW + 8, y2 + 55, dispWer + "%", 11.5, { fill: BP, "font-weight": "700" });

      T(26, y2 + 88, "實體錯誤率", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: mbL, y: y2 + 76, width: mbW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      if (entRate > 0) S("rect", { x: mbL, y: y2 + 76, width: Math.max(8, mbW * (entRate / 100)), height: 16, rx: 3, fill: BROWN, opacity: "0.85" });
      T(mbL + mbW + 8, y2 + 89, entRate + "%", 11.5, { fill: entRate > 0 ? BROWN : BP, "font-weight": "700" });

      var rYm = 408;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 96, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "判定：" + cur.taskLabel, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("賬面 WER", dispWer + "%（" + (cur.normZero ? "歸一化口徑" : errs + "/10 詞") + "）");
    k.addStat("關鍵實體錯誤率", entRate + "%（" + entErrs + "/" + entTotal + " 實體）");
    k.addStat("端到端任務結果", cur.taskLabel);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "平均 WER 既會被文字歸一化指令碼操縱，也掩蓋了“虛詞 vs 金額/專名”的錯誤落點差異；語音系統驗收須報實體錯誤率與端到端任務成功率。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
