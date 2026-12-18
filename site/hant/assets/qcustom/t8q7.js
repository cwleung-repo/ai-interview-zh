/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 3-signal action-item owner voting (Voiceprint + Named-in-Dialogue + Follow-up Claim)
 *   paired with multi-track capture & topic-segmented summary, grounded in knowledge/full/t8.json["t8q7"].
 * - Computes exact signal consensus (x/3) and enforces confirm-before-ticket when confidence is low.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var SIGNALS = [
    { n: "① 聲紋 + 日曆對齊", mob: "① 聲紋對齊" },
    { n: "② 對話中被點名",    mob: "② 被點名" },
    { n: "③ 後續對話認領",    mob: "③ 後續認領" }
  ];

  var CASES = [
    {
      id: "clear", name: "1. 明確認領（3/3 訊號）", mobName: "3/3 認領",
      votes: [true, true, true], track: "多軌（每人一路）",
      quote: "“@小陳 下週三前發壓測報告。” — 小陳：“好，我來跟進。”",
      mobQuote: "“@小陳 下週三前發報告”→“好，我跟進”",
      owner: "小陳（待使用者一鍵確認）", deadline: "2026-12-23（相對時間轉絕對+時區）",
      action: "生成待辦草稿（4/4 欄位齊全）→ 確認後寫入",
      descD: "三訊號一致且多軌無重疊混音：換算相對日期為絕對日期+時區，附原文引用與時間戳，經使用者確認後按會議權限寫入。",
      descM: ["三訊號一致，換算絕對日期與時區，", "帶原文引用與時間戳，確認後再建單。"]
    },
    {
      id: "overlap", name: "2. 單軌短句重疊（1/3 訊號）", mobName: "1/3 重疊",
      votes: [true, false, false], track: "單軌混音（頻譜混疊）",
      quote: "（多人重疊+笑聲）“行，那個週五前弄好。”",
      mobQuote: "（重疊+笑聲）“行，那個週五前弄好”",
      owner: "未知（禁止硬指派）", deadline: "待確認（須人工指定 owner）",
      action: "標“未知”留人工確認（寧可漏派，絕不亂派）",
      descD: "單軌重疊與笑聲會讓聲紋聚類出錯：僅 1/3 訊號絕不自動建單，寧可標未知也不把待辦派給錯人。",
      descM: ["短句重疊易聚錯，僅 1/3 訊號：", "標未知待人工確認，寧漏派不亂派。"]
    },
    {
      id: "bilingual", name: "3. 跨語種雙語發言（2/3 訊號）", mobName: "2/3 跨語種",
      votes: [true, false, true], track: "多語種聲紋嵌入（不硬做 LID）",
      quote: "“I'll handle the API migration — 明早同步大家。”",
      mobQuote: "“I'll handle migration — 明早同步”",
      owner: "Alex（同一說話人未拆裂）", deadline: "2026-12-19（按會議日+時區換算）",
      action: "2/3 訊號匹配 → 進確認列表，沿用會議可見權限",
      descD: "跨語言會議用多語種聲紋嵌入即可；語種識別（LID）只用於 ASR 路由而非聚類前提，硬做 LID 會把同一雙語人拆成兩人。",
      descM: ["用多語種聲紋，LID 只路由 ASR，", "不作聚類前提，避免拆裂雙語說話人。"]
    }
  ];

  function voteCount(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: 1/3 single-track overlap (spotlights the core diarization/owner failure mode)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種會議片段（或 Tab 後按方向鍵）：歸屬錯比摘要差更嚴重，用三訊號投票且低置信寧標未知不亂派。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 446;

    svg = k.svgBox("會議助手：三訊號待辦歸屬投票 + 分段滾動摘要 + 隱私合規邊界");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "會議助手待辦歸屬三訊號投票圖：對比 3/3 明確認領、1/3 單軌重疊短句與 2/3 跨語種發言的歸屬判定與建單策略。");

    if (mob) {
      T(12, 24, "會議助手：三訊號投票定 Owner", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "低置信寧標未知，絕不亂派待辦", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點 3 類發言片段，檢視投票與待辦欄位", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "會議助手：聲紋 + 點名 + 認領三訊號投票定 Owner，低置信寧標未知不亂派", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "優先多軌採集與議程熱詞表；長會議按話題分段摘要再滾動合併（保留時間戳與原話引用回跳核對）", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < CASES.length; i++) {
      var ca = CASES[i];
      var vc = voteCount(ca.votes);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? ca.mobName : ca.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, vc + "/3 訊號 · " + (vc >= 2 ? "可提名" : "標未知"), 11.5, {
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
      hit.setAttribute("data-case", ca.id);
      hit.setAttribute("aria-label", ca.name + "：" + vc + "/3 訊號，" + ca.owner);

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
      T(12, rY + 66, "隱私合規：事先同意、中途停錄、日誌不留原文、沿用權限。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "隱私與整合：錄音須事先同意且支援中途停錄；摘要日誌不留原文，整合到文件/IM 嚴格沿用原會議可見權限。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(CASES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var ca = CASES[sel];
    var vc = voteCount(ca.votes);
    var colMain = vc === 3 ? BP : (vc === 1 ? RED : BROWN);

    for (var i = 0; i < CASES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 0 ? BP : (i === 1 ? RED : BROWN)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 0 ? "rgba(53,83,255,.08)" : (i === 1 ? "rgba(176,52,77,.08)" : "rgba(138,90,43,.09)")) : "none";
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

    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;

    /* Transcript snippet box */
    var qY = mob ? 136 : 126;
    dg.appendChild(k.S("rect", {
      x: x0, y: qY, width: wTot, height: mob ? 52 : 48, rx: 4,
      fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1.2
    }));
    dt(x0 + 10, qY + 19, "採集路徑：" + ca.track, 11.5, { fill: MUTE, "font-weight": 600 });
    dt(x0 + 10, qY + (mob ? 40 : 38), mob ? ca.mobQuote : ca.quote, mob ? 11.5 : 12.5, { fill: INK, "font-weight": 700 });

    /* 3 Signal voting cards */
    var sY = mob ? 202 : 188;
    var sGap = mob ? 6 : 14;
    var sW = (wTot - sGap * 2) / 3;
    var sH = 54;
    for (var si = 0; si < 3; si++) {
      var ok = ca.votes[si];
      var sx = x0 + si * (sW + sGap);
      var sCol = ok ? BP : MUTE;
      dg.appendChild(k.S("rect", {
        x: sx, y: sY, width: sW, height: sH, rx: 4,
        fill: ok ? "rgba(53,83,255,.09)" : "none",
        stroke: sCol, "stroke-width": ok ? 1.5 : 1,
        "stroke-dasharray": ok ? "none" : "4 3"
      }));
      dt(sx + sW / 2, sY + 22, mob ? SIGNALS[si].mob : SIGNALS[si].n, mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: ok ? BP : MUTE, "font-weight": 700
      });
      dt(sx + sW / 2, sY + 42, ok ? "✓ 命中" : "✗ 無訊號", 11.5, {
        "text-anchor": "middle", fill: ok ? BP : MUTE, "font-weight": ok ? 700 : 400
      });
    }

    /* Action-item output card */
    var oY = mob ? 272 : 258;
    var oH = mob ? 118 : 82;
    dg.appendChild(k.S("rect", {
      x: x0, y: oY, width: wTot, height: oH, rx: 4,
      fill: vc === 1 ? "rgba(176,52,77,.07)" : "rgba(53,83,255,.06)",
      stroke: colMain, "stroke-width": 1.4
    }));
    dt(x0 + 10, oY + 21, "待辦判定（" + vc + "/3 訊號投票）→ " + (vc >= 2 ? "生成待辦草稿" : "阻斷自動派單"), 12, {
      fill: colMain, "font-weight": 700
    });
    if (mob) {
      dt(x0 + 10, oY + 44, "Owner：" + ca.owner, 11.5, { fill: INK, "font-weight": 600 });
      dt(x0 + 10, oY + 66, "期限：" + ca.deadline, 11.5, { fill: INK });
      dt(x0 + 10, oY + 88, "動作：" + ca.action.slice(0, 24), 11.5, { fill: colMain });
      dt(x0 + 10, oY + 108, "摘要：按話題分段 + 滾動合併 + 原話引用", 11.5, { fill: MUTE });
    } else {
      dt(x0 + 10, oY + 46, "Owner：" + ca.owner + "   |   Deadline：" + ca.deadline, 12, { fill: INK, "font-weight": 600 });
      dt(x0 + 10, oY + 69, "寫入門禁：" + ca.action + "（附原文引用 + 時間戳）", 12, { fill: colMain });
    }

    if (mob) {
      els.read[0].textContent = ca.mobName + "：" + ca.owner;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = ca.descM[0];
      els.read[2].textContent = ca.descM[1];
    } else {
      els.read[0].textContent = ca.name + "：三訊號投票 " + vc + "/3 · Owner＝" + ca.owner;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = ca.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("訊號共識", vc + " / 3（聲紋 / 點名 / 認領）");
    k.addStat("採集與聲紋", ca.track);
    k.addStat("Owner 歸屬", ca.owner);
    k.addStat("摘要架構", "話題分段摘要 → 滾動合併 + 時間戳引用");
  }

  k.note.textContent = "待辦必須攜帶 owner、絕對日期、原文引用與時間戳並在寫入任務系統前經使用者確認；切勿把兩小時全文一次塞給模型或僅靠聲紋硬派單。";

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
