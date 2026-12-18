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
    { id: 0, start: 0, dur: 22, trueRole: "醫生", txt: "今天哪裡不舒服？" },
    { id: 1, start: 24, dur: 26, trueRole: "患者", txt: "咳嗽三天，有點低燒。" },
    { id: 2, start: 52, dur: 18, trueRole: "醫生", txt: "先測體溫，開點藥。" },
    { id: 3, start: 72, dur: 24, trueRole: "患者", txt: "好的，謝謝醫生。" }
  ];

  var MODES = [
    {
      id: "clean",
      shortM: "正確分離+對映",
      shortD: "正常分離 + 外部證據對映",
      clusters: ["SPK_0", "SPK_1", "SPK_0", "SPK_1"],
      roles: ["醫生", "患者", "醫生", "患者"],
      derMiss: 2, derFA: 1, derConf: 2,
      evidence: "自我介紹 + 問診結構先驗 + 置信度校驗",
      warn: false,
      descD: "先用聲紋聚類分出 SPK_0/SPK_1，再用“誰提問/名單/聲紋庫”獨立對映角色，分離與歸屬雙雙準確。",
      descM1: "聚類只產無語義編號，獨立對映層結合對話結構",
      descM2: "與業務名單定角色，並保留人工糾正入口。"
    },
    {
      id: "swap",
      shortM: "編號直當角色",
      shortD: "誤區：聚類編號直當角色（整段錯）",
      clusters: ["SPK_1", "SPK_0", "SPK_1", "SPK_0"],
      roles: ["患者", "醫生", "患者", "醫生"],
      derMiss: 2, derFA: 1, derConf: 2,
      evidence: "無對映層（硬編碼 SPK_0=醫生，簇號隨機翻轉）",
      warn: true,
      descD: "DER 依然極低（僅 5%），但聚類編號順序隨機，把編號直接當角色導致整段醫患病歷全寫反！",
      descM1: "DER 仍只有 5% 看似完美，但簇編號順序隨機，",
      descM2: "把編號直當角色導致整段醫患角色全反（0%準確）。"
    },
    {
      id: "overlap",
      shortM: "重疊與極短句",
      shortD: "痛點：重疊語音與極短回合",
      clusters: ["SPK_0", "SPK_1", "漏檢", "SPK_0"],
      roles: ["醫生", "患者", "丟失", "醫生"],
      derMiss: 14, derFA: 3, derConf: 11,
      evidence: "傳統流水線遇插話漏檢 + 短句被併入鄰人",
      warn: true,
      descD: "重疊語音與極短回合是 DER 最大誤差源（漏檢+混淆飆升）；重疊比例高時應考慮端到端 EEND/pyannote。",
      descM1: "重疊插話易整體漏檢，極短句常被併入相鄰說話人，",
      descM2: "高重疊場景需選端到端模型並按重疊率分桶評估。"
    },
    {
      id: "similar",
      shortM: "音色相近糾偏",
      shortD: "對策：音色相近 + 結構約束 + 人工糾偏",
      clusters: ["SPK_0", "SPK_1", "SPK_0", "SPK_1"],
      roles: ["醫生", "患者", "醫生", "患者"],
      derMiss: 3, derFA: 2, derConf: 4,
      evidence: "參與名單約束聚類 + 問答先驗 + 低置信人工改判",
      warn: false,
      descD: "兩人音色相近只靠聲紋易編號互換；加參與者名單約束聚類、問答結構先驗與低置信人工改判最穩。",
      descM1: "音色相近不能只靠聲紋：加入名單約束聚類、",
      descM2: "問答結構先驗與低置信人工改判即可低成本止損。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on the classic mistake: low DER but 0% role accuracy
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種場景（或 Tab + 方向鍵）：說話人分離（聚類算 DER）與角色歸屬（獨立對映）是兩件不同的事。";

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
    var H = mob ? 522 : 454;

    svg = k.svgBox("說話人分離（DER 聚類）vs 角色歸屬（獨立對映）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "說話人分離與角色歸屬兩階段互動圖：對比聚類編號 DER 與獨立角色對映準確率");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var derTotal = cur.derMiss + cur.derFA + cur.derConf;
    var roleCorrect = 0;
    for (var i = 0; i < TURNS.length; i++) {
      if (cur.roles[i] === TURNS[i].trueRole) roleCorrect++;
    }
    var roleAcc = Math.round((roleCorrect / TURNS.length) * 100);
    btnEls = [];

    T(16, 24, mob ? "說話人分離 ≠ 角色歸屬" : "說話人分離（聚類·DER）vs 角色歸屬（對映·準確率）兩階段解耦（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 場景：看為何 DER 很低角色仍可全錯" : "點下方 4 場景，觀察聚類簇編號（SPK_0/1）與業務角色（醫生/患者）為何必須拆成獨立兩層", 11.5, {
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
      T(26, pTop + 34, "真實說話人", 12, { fill: MUTE, "font-weight": "600" });
      // Row 1: Stage 1 Diarization cluster IDs
      T(26, pTop + 90, "① 聚類編號", 12, { fill: INK, "font-weight": "700" });
      T(26, pTop + 106, "（DER 評測）", 11.5, { fill: MUTE });
      // Row 2: Stage 2 Role attribution
      T(26, pTop + 166, "② 角色對映", 12, { fill: mainCol, "font-weight": "700" });
      T(26, pTop + 182, "（獨立準確率）", 11.5, { fill: MUTE });
    } else {
      T(24, pTop + 19, "① 真實 vs 聚類編號（SPK 順序隨機）", 11.5, { fill: INK, "font-weight": "700" });
      T(24, pTop + 114, "② 角色歸屬輸出（綠/藍=對，棕=錯）", 11.5, { fill: mainCol, "font-weight": "700" });
    }

    TURNS.forEach(function (tr, idx) {
      var sx = tL + idx * (segW + 6);
      var cl = cur.clusters[idx];
      var rl = cur.roles[idx];
      var roleOk = rl === tr.trueRole;
      var clMiss = cl === "漏檢";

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
      T(26, dY + 12, "DER 構成（示意）= 漏檢 " + cur.derMiss + "% + 誤檢 " + cur.derFA + "% + 混淆 " + cur.derConf + "% = " + derTotal + "%   ｜   角色歸屬準確率 = " + roleAcc + "%", 11.5, {
        fill: mainCol, "font-weight": "700"
      });
    } else {
      T(24, dY + 10, "DER = 漏" + cur.derMiss + "% + 誤" + cur.derFA + "% + 混" + cur.derConf + "% = " + derTotal + "%", 11.5, { fill: INK, "font-weight": "600" });
      T(24, dY + 32, "角色歸屬準確率 = " + roleAcc + "%（與 DER 獨立）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(24, dY + 54, "對映依據：" + cur.evidence.slice(0, 18), 11.5, { fill: MUTE });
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
      T(28, rY + 23, "對映依據：" + cur.evidence, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "生產提醒：實驗室錄音難復現遠場與混響，上線前須用真實錄音按重疊比例與回合長度分桶重測。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "結論：DER 低不代表角色對映正確", 12, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "上線前須用真實遠場混響錄音分桶重測。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("分離 DER（漏+誤+混 示意）", derTotal + "%（" + cur.derMiss + "+" + cur.derFA + "+" + cur.derConf + "%）");
    k.addStat("角色歸屬準確率", roleAcc + "%（" + roleCorrect + "/" + TURNS.length + " 回合）");
    k.addStat("核心解耦原則", "聚類編號無語義，角色對映須獨立評測與兜底");

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "說話人分離（聚類產編號，用 DER 評）與角色歸屬（外部證據對映身份，獨立算準確率）必須拆層；對映錯了不會反映在 DER 裡，卻會汙染整段業務記錄。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
