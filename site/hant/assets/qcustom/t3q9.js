/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 4-Tier Action Reversibility Ladder + Two-Phase Prepare->Commit Execution Gate & 7-Field Audit
 *   grounded strictly in knowledge/full/t3.json["t3q9"] (可逆性分類 / 兩階段執行 / 撤銷設計 / 審計追到模型).
 * - Interactive risk-tier selector highlighting mandatory execution stages, undo strategy, and required audit fields.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  // 7 mandatory audit fields explicitly listed in t3q9 [審計要能追到模型]
  var AUDIT_FIELDS = ["Trace", "發起人", "模型/提示版本", "工具+引數", "影響物件/Diff", "批准人", "業務實態"];

  var TIERS = [
    {
      lvl: "L0 只讀查詢", mobLvl: "L0 只讀",
      ex: "查訂單 / 搜文件（無副作用）",
      stages: [true, false, false, false, true], // Exec, Prepare, Approve, Commit+Idemp, Audit
      undo: "無狀態變更，無需撤銷",
      ttl: "無需兩階段",
      auditMask: [0, 1, 2, 3, 6],
      high: false,
      descD: "只讀與預演可自由執行；注意同一工具不同引數風險不同（如改備註 vs 改金額），不能只按工具名一刀切。",
      descM: ["只讀/預演自由放行；", "分級要細到引數級，不能只按工具名。"]
    },
    {
      lvl: "L1 草稿 / 影子預演", mobLvl: "L1 草稿",
      ex: "生成郵件草稿 / 調影子預演介面",
      stages: [true, true, false, false, true],
      undo: "直接丟棄草稿，零外部影響",
      ttl: "草稿帶版本時間戳",
      auditMask: [0, 1, 2, 3, 4, 6],
      high: false,
      descD: "Prepare 階段必須真調預演介面算真實 Diff，而不是讓模型口頭描述「我覺得會發生什麼」。",
      descM: ["真調預演介面產出真實 Diff，", "絕不輕信模型口頭描述的後果。"]
    },
    {
      lvl: "L2 軟刪 / 可補償寫", mobLvl: "L2 可補償",
      ex: "軟刪除記錄 / 建立可衝正工單",
      stages: [false, true, true, true, true],
      undo: "軟刪留寬限期 + 補償事務狀態機",
      ttl: "批准帶超時失效（防舊計劃）",
      auditMask: [0, 1, 2, 3, 4, 5, 6],
      high: true,
      descD: "不指望外部系統支援事務：靠軟刪寬限期、補償狀態機與人工兜底，且批准後必須帶超時與冪等鍵。",
      descM: ["靠軟刪寬限期與補償狀態機兜底；", "批准帶超時失效 + 執行帶冪等鍵。"]
    },
    {
      lvl: "L3 不可逆支付 / 外發", mobLvl: "L3 不可逆",
      ex: "打款支付 / 物理刪除 / 對外群發",
      stages: [false, true, true, true, true],
      undo: "不可逆！必須事前兩階段硬攔截",
      ttl: "短 TTL 過期作廢 + 強制人工籤批",
      auditMask: [0, 1, 2, 3, 4, 5, 6],
      high: true,
      descD: "不可逆動作強制 Prepare → 審批 → Commit：由獨立執行狀態機核驗批准記錄，不信模型自述。",
      descM: ["不可逆動作必須 Prepare→審批→Commit，", "獨立狀態機核驗批准記錄，防模型假稱獲批。"]
    }
  ];

  var STAGE_NAMES = ["自由執行", "Prepare 預演", "策略/人批+TTL", "Commit+冪等", "防篡改審計"];
  var STAGE_MOB = ["放行", "預演", "審批", "提交", "審計"];

  var cur = 3; // start on L3 irreversible so two-phase Prepare->Commit is immediately shown
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 檔動作可逆性分級，看哪些動作可自由執行、哪些必須走 Prepare→審批→Commit 與 7 項審計。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var t = TIERS[cur];
    var colAccent = t.high ? BROWN : BP;

    var svg = k.svgBox("不可逆操作護欄：可逆性分級與 Prepare → Commit 兩階段執行");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 操作可逆性四檔分級與兩階段 Prepare-Commit 門禁審計互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var tx = k.text(x, y, s, o);
      tx.style.setProperty("font-size", size + "px", "important");
      tx.style.pointerEvents = "none";
      return tx;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "可逆性分級與兩階段執行門禁" : "不可逆動作治理：按引數級可逆性分層，高危必走 Prepare → Commit", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "點選 L0–L3 看攔截門禁與 7 項審計" : "先問哪一步不可逆再決定在哪加門禁；以獨立執行狀態機和業務實態為準，不信模型自述", 11.5, { fill: MUTE }));

    // 4 Tier selector buttons
    var btnH = 32, gap = 8;
    TIERS.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var r = Math.floor(idx / 2), col = idx % 2;
        bw = (W - padX * 2 - gap) / 2;
        bx = padX + col * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 3) / 4;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var colr = item.high ? BROWN : BP;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? colr : BG, stroke: active ? colr : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobLvl : item.lvl, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.lvl + "（" + item.ex + "）：" + item.undo
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % TIERS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + TIERS.length - 1) % TIERS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Stage 1 Panel: Two-Phase Gate Pipeline (5 nodes)
    var pY = mob ? 132 : 102;
    var pH = mob ? 124 : 114;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, pY + 21, "① 執行門禁鏈：" + t.ex, 11.5, { "font-weight": 700, fill: colAccent }));

    var innerL = padX + 12, innerW = W - padX * 2 - 24;
    var nGap = mob ? 6 : 12;
    var nW = (innerW - nGap * 4) / 5;
    var nY = pY + 36, nH = 44;
    // Connector line behind boxes
    svg.appendChild(k.S("line", { x1: innerL + nW / 2, y1: nY + nH / 2, x2: innerL + innerW - nW / 2, y2: nY + nH / 2, stroke: RULE, "stroke-width": 2 }));

    STAGE_NAMES.forEach(function (sn, si) {
      var nx = innerL + si * (nW + nGap);
      var on = t.stages[si];
      svg.appendChild(k.S("rect", { x: nx, y: nY, width: nW, height: nH, rx: 6, fill: BG }));
      svg.appendChild(k.S("rect", {
        x: nx, y: nY, width: nW, height: nH, rx: 6,
        fill: on ? (t.high && si >= 1 && si <= 3 ? BROWN : BP) : "var(--svg-track)",
        stroke: on ? (t.high && si >= 1 && si <= 3 ? BROWN : BP) : RULE,
        "stroke-width": on ? 1.5 : 1, "stroke-dasharray": on ? "" : "3,2"
      }));
      svg.appendChild(T(nx + nW / 2, nY + 19, mob ? STAGE_MOB[si] : sn, 11.5, {
        "text-anchor": "middle", "font-weight": on ? 700 : 400, fill: on ? "var(--on-accent)" : MUTE
      }));
      svg.appendChild(T(nx + nW / 2, nY + 36, on ? "必需" : "跳過", 11.5, {
        "text-anchor": "middle", fill: on ? "var(--on-accent-soft)" : MUTE
      }));
    });
    svg.appendChild(T(innerL, pY + pH - 11, "撤銷與超時：" + t.undo + (mob ? "" : "  ｜  " + t.ttl), 11.5, { "font-weight": 600, fill: INK }));

    // Stage 2 Panel: 7 Mandatory Audit Fields (traceable to model & prompt version!)
    var aY = pY + pH + 12;
    var aH = mob ? 148 : 112;
    svg.appendChild(k.S("rect", { x: padX, y: aY, width: W - padX * 2, height: aH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, aY + 21, mob ? "② 必記審計欄位（" + t.auditMask.length + "/7，含模型/提示版本）" : "② 防篡改審計必記欄位（已啟用 " + t.auditMask.length + " / 7 項，可追責至模型與提示版本）", 11.5, { "font-weight": 700, fill: BP }));

    AUDIT_FIELDS.forEach(function (fld, fi) {
      var active = t.auditMask.indexOf(fi) >= 0;
      var fx, fy, fw;
      if (mob) {
        var row = fi < 4 ? 0 : 1, col = fi < 4 ? fi : fi - 4, cols = row === 0 ? 4 : 3;
        fw = (innerW - (cols - 1) * 5) / cols;
        fx = innerL + col * (fw + 5);
        fy = aY + 34 + row * 40;
      } else {
        var rowD = fi < 4 ? 0 : 1, colD = fi < 4 ? fi : fi - 4, colsD = rowD === 0 ? 4 : 3;
        fw = (innerW - (colsD - 1) * 8) / colsD;
        fx = innerL + colD * (fw + 8);
        fy = aY + 34 + rowD * 36;
      }
      svg.appendChild(k.S("rect", {
        x: fx, y: fy, width: fw, height: 28, rx: 5,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": 1.1
      }));
      svg.appendChild(T(fx + fw / 2, fy + 18, mob && fld.length > 5 ? fld.slice(0, 5) : fld, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 400, fill: active ? "var(--on-accent)" : MUTE
      }));
    });
    if (mob) {
      svg.appendChild(T(innerL, aY + aH - 10, "無模型/提示版本則事後無法復現迴歸根因。", 11.5, { fill: MUTE }));
    }

    // Bottom takeaway
    var botY = aY + aH + 12;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: t.high ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: colAccent, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, t.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, t.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "嚴防：冪等鍵複用靜默吞請求、補償失敗懸空。", 11.5, { "font-weight": 600, fill: BROWN }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, t.lvl + "：" + t.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "典型失敗：補償失敗後狀態懸空、冪等鍵誤複用致二次操作被吞、模型自稱已批准卻無真實審批記錄。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("執行門禁模式", t.high ? "強制兩階段 Prepare → Commit" : "直接放行 / 影子預演");
    k.addStat("撤銷與兜底策略", t.undo);
    k.addStat("必記審計欄位", t.auditMask.length + " / 7 項（含模型與提示版本）");
    k.note.textContent = "點選 4 檔可逆性級別：對比只讀放行與不可逆動作的 Prepare 預演、審批 TTL、冪等 Commit 及 7 項防篡改審計。";

    if (restoreFocus) {
      var el = svg.querySelector('[data-idx="' + cur + '"]');
      if (el) el.focus();
    }
  }

  draw(false);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(false); }
  });
};
