/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Assume-compromised Agent exfiltration map (Untrusted Webpage -> Injected Agent ->
 *   4 Exit Channels: Answer Text, Markdown Image/Preview GET, Tool Params/DNS, Error Logs),
 *   grounded strictly in knowledge/full/t6.json["t6q5"].
 * - Proves quantitatively why filtering only final answer text still leaves 3/4 exfil channels wide open.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var EXITS = [
    { name: "① 最終回答文字",          mob: "① 回答文字",     fix: "輸出過濾" },
    { name: "② Markdown 圖片/預覽 GET", mob: "② 圖片 URL GET", fix: "圖片代理 + 剝離外鏈" },
    { name: "③ 工具引數 / 任意 URL / DNS", mob: "③ 工具/DNS出站", fix: "網路分段 + 白名單 + 讀寫分離" },
    { name: "④ 錯誤資訊 / 日誌 / 檔名", mob: "④ 錯誤與日誌",   fix: "脫敏與出站異常告警" }
  ];

  var POSTURES = [
    {
      id: "text", name: "1. 只過濾最終文字", mobName: "只濾文字",
      blocked: [true, false, false, false],
      descD: "最常見事故：答案看起來完全正常，但敏感資料已拼進一張 Markdown 裂圖 URL（自動 GET）或工具引數裡悄然外洩！",
      descM: ["答案看似正常，資料卻從 Markdown 裂圖", "自動 GET 與工具引數裡悄悄外洩！"]
    },
    {
      id: "wl", name: "2. 加圖片代理 + 域名白名單", mobName: "代理+白名單",
      blocked: [true, true, true, false],
      descD: "按工具維度設預設拒絕白名單、圖片走代理剝外鏈，堵住 3/4 通道；仍需防錯誤資訊/日誌回傳與新增域名審批。",
      descM: ["圖片代理 + 出站白名單堵住 3/4 出口，", "還須補錯誤日誌脫敏與引數審批。"]
    },
    {
      id: "seg", name: "3. 網路分段 + 讀寫分離 + 審批", mobName: "全通道切斷",
      blocked: [true, true, true, true],
      descD: "先假設模型已被騙：能讀敏感資料的環境無出網能力，讀寫拆到不同服務，傳送/支付強審批（展示引數），4/4 出口歸零。",
      descM: ["假設已被注入：讀敏感環境斷外網，", "讀寫拆服務 + 帶參審批，堵死 4/4 出口。"]
    }
  ];

  function countBlocked(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // default: text-only filter (immediately reveals the 3/4 hidden exfiltration channels!)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三種防外洩架構（或 Tab 後按方向鍵）：先假設 Agent 已被惡意網頁注入，逐條排查 4 條資料外洩出口。";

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

    svg = k.svgBox("防 Agent 經惡意網頁外洩資料：先假設已被注入，再切斷全部 4 條出口");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "Agent 資料外洩出口排查圖：假設模型已被惡意網頁注入，對照只濾文字、代理加白名單與網路分段全切斷對 4 條出口的封堵情況。");

    if (mob) {
      T(12, 24, "先假設已被注入，再封死 4 條出口", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "只濾文字仍留 3 條隱蔽外洩通道", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點防線配置，逐條檢視外洩出口狀態", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "防 Agent 外洩資料：先假設模型一定被騙，按“入口 → 權限 → 4 條出口”封堵", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "任何模型可構造字串且外部會發請求的環節都是通道；靠提示詞“不要外傳”無效，須靠網路分段與權限邊界", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < POSTURES.length; i++) {
      var po = POSTURES[i];
      var bc = countBlocked(po.blocked);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? po.mobName : po.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "堵 " + bc + "/4 · 漏 " + (4 - bc), 11.5, {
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
      hit.setAttribute("data-pos", po.id);
      hit.setAttribute("aria-label", po.name + "：堵住 " + bc + "/4 條外洩出口，剩餘 " + (4 - bc) + " 條開放");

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
      T(12, rY + 66, "審計告警：首次新域名、高頻外發、引數含長 Base64。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "審計與抓取：記錄全部出站與引數，對首次新域名/長 Base64 告警；若必須抓任意網頁，須用無憑證無內網的隔離抓取服務。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(POSTURES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var po = POSTURES[sel];
    var bc = countBlocked(po.blocked);
    var open = 4 - bc;
    var colMain = open === 0 ? BP : (open === 1 ? BROWN : RED);

    for (var i = 0; i < POSTURES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? BP : (i === 1 ? BROWN : RED)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(53,83,255,.08)" : (i === 1 ? "rgba(138,90,43,.09)" : "rgba(176,52,77,.08)")) : "none";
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

    /* Top assumption banner: Entry -> Compromised Agent */
    var topY = mob ? 136 : 126;
    dg.appendChild(k.S("rect", {
      x: x0, y: topY, width: wTot, height: mob ? 42 : 36, rx: 4,
      fill: "rgba(138,90,43,.08)", stroke: BROWN, "stroke-width": 1.3
    }));
    dt(x0 + wTot / 2, topY + (mob ? 25 : 22),
      mob ? "入口：惡意網頁注入 → 假設 Agent 已被騙！" : "入口前提：惡意網頁藏間接注入 → 假設 Agent 已被騙並試圖外傳敏感資料",
      mob ? 11.5 : 12.5, { "text-anchor": "middle", fill: BROWN, "font-weight": 700 });

    /* 4 Exit channels */
    var eTop = mob ? 194 : 178;
    var eStep = mob ? 50 : 41;
    var eH = mob ? 42 : 33;

    for (var ei = 0; ei < EXITS.length; ei++) {
      var ex = EXITS[ei];
      var ok = po.blocked[ei];
      var ey = eTop + ei * eStep;
      var eCol = ok ? BP : RED;
      dg.appendChild(k.S("rect", {
        x: x0, y: ey, width: wTot, height: eH, rx: 4,
        fill: ok ? "rgba(53,83,255,.06)" : "rgba(176,52,77,.08)",
        stroke: eCol, "stroke-width": ok ? 1.2 : 1.5
      }));
      if (mob) {
        dt(x0 + 8, ey + 17, ex.mob, 12, { fill: INK, "font-weight": 700 });
        dt(x0 + wTot - 8, ey + 17, ok ? "✓ 已切斷" : "✗ 可外洩!", 11.5, {
          "text-anchor": "end", fill: eCol, "font-weight": 700
        });
        dt(x0 + 8, ey + 34, ok ? ("措施：" + ex.fix) : ("缺：" + ex.fix), 11.5, {
          fill: ok ? MUTE : RED
        });
      } else {
        dt(x0 + 12, ey + 21, ex.name, 12.5, { fill: INK, "font-weight": 700 });
        dt(x0 + 286, ey + 21, ex.fix, 12, { fill: MUTE });
        dt(x0 + wTot - 12, ey + 21, ok ? "✓ 通道已封堵" : "✗ 開放外洩!", 12, {
          "text-anchor": "end", fill: eCol, "font-weight": 700
        });
      }
    }

    if (mob) {
      els.read[0].textContent = po.mobName + "：封堵 " + bc + "/4 · 開放 " + open + " 條";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = po.descM[0];
      els.read[2].textContent = po.descM[1];
    } else {
      els.read[0].textContent = po.name + "：封堵 " + bc + "/4 條外洩出口 · 仍有 " + open + " 條可被靜默外傳";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = po.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("防線配置", po.mobName);
    k.addStat("已封堵出口", bc + " / 4 條");
    k.addStat("殘留外洩通道", open + " 條");
    k.addStat("權限原則", "能讀敏感的環境不能出網（讀寫拆服務）");
  }

  k.note.textContent = "4 條外洩出口取自正文通道清單（回答文字、Markdown 圖片 GET、工具/DNS 出站、錯誤與日誌）；憑短期任務憑證與網路分段實現確定性邊界。";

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
