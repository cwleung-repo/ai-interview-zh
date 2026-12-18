/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: HITL Approval Funnel — All-Popup Alert Fatigue (100/day) vs Risk-Tiered Sampling (7/day, -93%)
 *   + 3-Option Structured Write-Back (Approve / Modify-Rerun / Reject & Timeout-Deny), grounded in t3.json["t3q10"].
 * - Exact daily popup load calculation from disclosed 100-action schematic mix (85 low + 10 batch + 5 high 示意).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q10"] = function (k) {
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

  // Disclosed 100 daily agent actions (示意：85 低風險 + 10 批次中風險 + 5 高風險不可逆)
  var TOTAL_ACT = 100;

  var POLICIES = [
    {
      name: "全量彈窗審批（反面）", mobName: "全量彈窗",
      popups: 100, sampled: 0, autoPass: 0,
      approvalRate: "≈99%（無腦蓋章）",
      good: false,
      outcomeTitle: "結果：嚴重審批疲勞，比不審批更危險",
      descD: "100 次動作全彈窗轟炸 + 塞一屏原始 JSON：審批人迅速麻木點透過，流程看似有控制實則形同虛設。",
      descM: ["日均 100 次全量彈窗致嚴重疲勞，", "審批人無腦點透過，控制點形同虛設。"]
    },
    {
      name: "按風險分級 + 批次限額", mobName: "分級+抽樣",
      popups: 7, sampled: 8, autoPass: 85, // 5 high forced + 2 capped batches (5 each) = 7 popups; 10% post-audit on 85 low
      approvalRate: "有效攔截 + 修改重跑",
      good: true,
      outcomeTitle: "結果：人工彈窗驟降 93%，聚焦真正高危 Diff",
      descD: "5 高危單批 + 10 中危拆 2 批限額審批（異常暫停後續）+ 85 低危放行並事後 10% 抽檢。",
      descM: ["僅 5 高危 + 2 限額批次彈窗（降 93%），", "85 低風險放行並做 10% 事後抽檢。"]
    },
    {
      name: "三選一回寫 + 超時預設拒", mobName: "三選一+超時拒",
      popups: 7, sampled: 8, autoPass: 85,
      approvalRate: "結構化事件驅動 Agent",
      good: true,
      outcomeTitle: "結果：批准繼續 / 修改引數重跑 / 拒絕或超時終止",
      descD: "審批單展示 Diff 與最壞後果；支援批准/改參重跑/拒絕，超時強制預設拒絕。",
      descM: ["展示 Diff + 批准/修改重跑/拒絕三選一，", "超時強制預設拒絕，防無人看變授權。"]
    }
  ];

  var cur = 1; // start on risk-tiered sampling
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選不同審批策略，看 100 次日均動作如何從「全量彈窗疲勞」收束為「分級聚焦 + 三選一回寫」（示意）。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var p = POLICIES[cur];
    var cutPct = Math.round((1 - p.popups / TOTAL_ACT) * 100);
    var colAccent = p.good ? BP : BROWN;

    var svg = k.svgBox("Human-in-the-Loop 審批設計：防疲勞分級與三選一結構化回寫");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 人工審批全量彈窗疲勞與風險分級抽樣及三選一回寫對比互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var tx = k.text(x, y, s, o);
      tx.style.setProperty("font-size", size + "px", "important");
      tx.style.pointerEvents = "none";
      return tx;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "HITL 審批：分級降噪 + 三選一回寫" : "Human-in-the-Loop 審批設計：分級防疲勞，三選一與超時預設拒絕", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "日均 100 動作示意（85低 / 10批 / 5高）" : "基於日均 100 次動作示意（85 低風險 + 10 批次中風險 + 5 不可逆高風險）：把人類注意力留在高危 Diff", 11.5, { fill: MUTE }));

    // 3 Policy selector buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 2) / 3;
    POLICIES.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      var colr = item.good ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: active ? colr : BG, stroke: active ? colr : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + btnW / 2, btnY + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，每日人工彈窗 " + item.popups + " 次"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % POLICIES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + POLICIES.length - 1) % POLICIES.length; draw(true); }
      });
      svg.appendChild(hit);
    });
    var bw = btnW;

    // Top Panel: Daily Interrupt Load Proportional Bar (0 -> 100 popups)
    var pY = 100, pH = mob ? 148 : 122;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: W - padX * 2, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, pY + 21, "① 每日人工審批彈窗負荷（100 次總動作示意，比例尺 0–100）", 11.5, { "font-weight": 700, fill: INK }));

    var barL = padX + 14, barR = W - padX - 14, barW = barR - barL;
    var b1Y = pY + 38, bH = 26;
    var popW = Math.max(8, (p.popups / 100) * barW);
    var autoW = (p.autoPass / 100) * barW;

    svg.appendChild(k.S("rect", { x: barL, y: b1Y, width: barW, height: bH, rx: 4, fill: "var(--svg-track)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(k.S("rect", { x: barL, y: b1Y, width: popW, height: bH, rx: 4, fill: colAccent }));
    if (autoW > 0) {
      svg.appendChild(k.S("rect", { x: barL + barW - autoW, y: b1Y, width: autoW, height: bH, rx: 4, fill: "var(--svg-tint-blue-hi)" }));
      svg.appendChild(T(barL + barW - autoW / 2, b1Y + 17, mob ? "85 低危放行+抽檢" : "85 條低風險直通（事後審計 + 10% 抽樣複核）", 11.5, { "text-anchor": "middle", "font-weight": 600, fill: BP }));
    }
    svg.appendChild(T(popW > 95 ? barL + popW / 2 : barL + popW + 8, b1Y + 17, p.popups + " 次彈窗", 11.5, {
      "text-anchor": popW > 95 ? "middle" : "start", "font-weight": 700, fill: popW > 95 ? "var(--on-accent)" : colAccent
    }));
    svg.appendChild(T(barL, b1Y + bH + 22, p.outcomeTitle, 11.5, { "font-weight": 700, fill: colAccent }));
    if (mob) {
      svg.appendChild(T(barL, b1Y + bH + 44, "展示內容：動作 + 影響物件 + 真實 Diff + 最壞後果", 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(barL, b1Y + bH + 44, "審批單四要素：執行動作 + 影響物件 + 真實 Diff + 最壞後果（絕不塞一屏原始 JSON 逼人蓋章）。", 11.5, { fill: MUTE }));
    }

    // Middle Panel: 3-Option Structured Write-Back + Timeout Default Deny
    var mY = pY + pH + 12;
    var mH = mob ? 174 : 132;
    svg.appendChild(k.S("rect", { x: padX, y: mY, width: W - padX * 2, height: mH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, mY + 21, mob ? "② 三選一結構化回寫（超時預設拒絕）" : "② 三選一結構化回寫事件（非「透過/否決」二選一，超時預設拒絕）", 11.5, { "font-weight": 700, fill: BP }));

    var opts = [
      { t: "✓ 批准 Approve", mob: "批准繼續", sub: "帶審批人+上下文版本", act: "回寫 continue → 提交", col: BP },
      { t: "✎ 修改 Modify", mob: "改參重跑", sub: "改引數後免整輪重來", act: "回寫 retry(new_args)", col: BP },
      { t: "✕ 拒絕 / 超時預設拒", mob: "拒絕/超時拒", sub: "防無人看變成預設授權", act: "回寫 abort → 安全終止", col: BROWN }
    ];
    if (mob) {
      opts.forEach(function (op, oi) {
        var oy = mY + 34 + oi * 44;
        svg.appendChild(k.S("rect", { x: barL, y: oy, width: barW, height: 36, rx: 5, fill: BG, stroke: op.col, "stroke-width": 1.2 }));
        svg.appendChild(T(barL + 10, oy + 15, op.t + "：" + op.act, 11.5, { "font-weight": 700, fill: op.col }));
        svg.appendChild(T(barL + 10, oy + 31, op.sub, 11.5, { fill: MUTE }));
      });
    } else {
      var oGap = 10, oW = (barW - oGap * 2) / 3;
      opts.forEach(function (op, oi) {
        var ox = barL + oi * (oW + oGap), oy = mY + 36;
        svg.appendChild(k.S("rect", { x: ox, y: oy, width: oW, height: 80, rx: 6, fill: BG, stroke: op.col, "stroke-width": 1.3 }));
        svg.appendChild(T(ox + 10, oy + 22, op.t, 12, { "font-weight": 700, fill: op.col }));
        svg.appendChild(T(ox + 10, oy + 46, op.sub, 11.5, { fill: INK }));
        svg.appendChild(T(ox + 10, oy + 68, op.act, 11.5, { "font-weight": 600, fill: MUTE }));
      });
    }

    // Bottom takeaway
    var botY = mY + mH + 12;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: p.good ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: colAccent, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, p.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, p.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "健康指標：全通=形同虛設，高修改率=計劃差。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, p.name + "：" + p.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "流程覆盤指標：透過率接近 100% 說明審批形同虛設，修改率高說明 Agent 計劃品質差，應迴流改提示。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("每日人工彈窗負荷", p.popups + " 次 / 100 動作（降噪 " + cutPct + "% 示意）");
    k.addStat("超時預設策略", "嚴格預設拒絕（禁止靜默放行）");
    k.addStat("審批品質診斷", p.approvalRate);
    k.note.textContent = "點選 3 種策略：對比全量彈窗造成的無腦蓋章與風險分級降噪，並看三選一結構化事件如何驅動 Agent。";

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
