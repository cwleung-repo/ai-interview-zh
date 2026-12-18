/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RAG 2x2 Diagnostic Attribution Quadrant (Retrieval Recall × Generation Faithfulness)
 *   grounded strictly in knowledge/full/t2.json["t2q3"] (先把兩段拆開 / 檢索怎麼標 / 生成看忠實度 / 線上補離線).
 * - Interactive 4-quadrant selector directly exposing the core diagnostic law:
 *   High Faithfulness + Low Correctness => Retrieval fault; High Recall + Low Faithfulness => Generation hallucination.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q3"] = function (k) {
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

  var QUADS = [
    {
      r: 0, c: 0, tag: "檢索錯了（最隱蔽）", sub: "忠實但答錯", ok: false,
      fixLayer: "修檢索層（切塊/混合檢索/困難負樣本）",
      offline: "Recall@k ↓ · nDCG/MRR ↓ · 忠實度 ↑",
      online: "無答案率↑ / 追問率↑ / 引用點選後流失",
      descD: "答案忠實於引文但最終答錯：幾乎一定是檢索沒找回正確片段，狂改 Prompt 或換大模型毫無作用。",
      descM: ["忠實度高但正確性低 → 必是檢索錯了，", "狂改 Prompt 治標不治本，先修召回與排序。"]
    },
    {
      r: 0, c: 1, tag: "健康達標區", sub: "找得準且答得忠實", ok: true,
      fixLayer: "持續監控 + 線上行為訊號防分佈漂移",
      offline: "Recall@k ↑ · MRR ↑ · 主張核驗忠實度 ↑",
      online: "盯引用點選率、追問率、拒答正確率分桶",
      descD: "兩段均達標：離線用固定評分細則 + 交換順序校準評委一致性，線上按 query 分桶盯追問率與點選率。",
      descM: ["檢索與生成雙達標；離線校準評委偏差，", "線上按 query 型別分桶監控追問與點選。"]
    },
    {
      r: 1, c: 0, tag: "雙段失效（先修檢索）", sub: "沒找回還胡編", ok: false,
      fixLayer: "強制順序：① 先修檢索召回 → ② 再收緊生成拒答",
      offline: "Recall@k ↓ · 拒答正確率 ↓ · 主張支援率 ↓",
      online: "高差評 + 虛假引用點選後立刻中止會話",
      descD: "既沒召回又編造流暢廢話：切勿先調生成模型潤色！必須先拉高 Recall@k，再要求無證據時明確拒答。",
      descM: ["檢索漏召 + 模型胡編：必須先拉高 Recall@k，", "再要求無證據時拒答，絕不能用流暢度遮醜。"]
    },
    {
      r: 1, c: 1, tag: "生成幻覺 / 漏關鍵點", sub: "找回了卻答歪", ok: false,
      fixLayer: "修生成層（主張級引用校驗 / 壓縮上下文噪聲）",
      offline: "Recall@k ↑ · 主張級忠實度 ↓ · 完整性 ↓",
      online: "引用與正文矛盾，使用者追問「原文沒這麼說」",
      descD: "正確片段已在上下文但模型忽視或編造：按主張逐條核驗是否被所引片段支援，壓縮無關 chunk 干擾。",
      descM: ["證據已在上下文裡卻答歪或腦補：", "把回答拆成主張逐條核驗，並壓縮無關片段。"]
    }
  ];

  var cur = 0; // start on "檢索錯了" (the exact signature rule in t2q3!)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 2×2 診斷象限，把端到端失敗拆成「檢索層」與「生成層」獨立歸因。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var q = QUADS[cur];

    var svg = k.svgBox("RAG 評估歸因：拆開檢索層與生成層的 2×2 診斷象限");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 評估檢索召回與生成忠實度二維診斷象限互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "RAG 評估：先拆檢索層與生成層" : "RAG 評估鐵律：把端到端黑盒拆成「檢索層 × 生成層」獨立歸因", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "點選象限定位該修哪一段與看什麼指標" : "縱軸 = 生成忠實度（主張被所引片段支援），橫軸 = 檢索召回品質（Recall@k / MRR）", 11.5, { fill: MUTE }));

    // 2x2 Quadrant Grid
    var gTop = 64;
    var yLabW = mob ? 56 : 92;
    var gap = 10;
    var gridW = W - padX * 2 - yLabW;
    var cellW = (gridW - gap) / 2;
    var cellH = mob ? 104 : 96;

    // Y-axis labels
    svg.appendChild(T(padX + yLabW - 8, gTop + cellH / 2 + 4, mob ? "忠實高" : "生成忠實度高", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BP }));
    svg.appendChild(T(padX + yLabW - 8, gTop + cellH + gap + cellH / 2 + 4, mob ? "忠實低" : "生成忠實度低", 11.5, { "text-anchor": "end", "font-weight": 700, fill: BROWN }));

    // X-axis headers at bottom of grid
    var xLabY = gTop + cellH * 2 + gap + 20;
    svg.appendChild(T(padX + yLabW + cellW / 2, xLabY, "檢索召回低（Recall@k ↓）", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BROWN }));
    svg.appendChild(T(padX + yLabW + cellW + gap + cellW / 2, xLabY, "檢索召回高（Recall@k ↑）", 11.5, { "text-anchor": "middle", "font-weight": 700, fill: BP }));

    QUADS.forEach(function (item, idx) {
      var x = padX + yLabW + item.c * (cellW + gap);
      var y = gTop + item.r * (cellH + gap);
      var active = idx === cur;
      var baseCol = item.ok ? BP : BROWN;

      svg.appendChild(k.S("rect", {
        x: x, y: y, width: cellW, height: cellH, rx: 8,
        fill: active ? baseCol : (item.ok ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)"),
        stroke: active ? baseCol : (item.ok ? BP : RULE),
        "stroke-width": active ? 2.4 : 1.2
      }));
      svg.appendChild(T(x + cellW / 2, y + (mob ? 38 : 38), item.tag, mob ? 12 : 13.5, {
        "text-anchor": "middle", "font-weight": 700, fill: active ? "var(--on-accent)" : (item.ok ? BP : BROWN)
      }));
      svg.appendChild(T(x + cellW / 2, y + (mob ? 62 : 62), item.sub, 11.5, {
        "text-anchor": "middle", fill: active ? "var(--on-accent-soft)" : MUTE
      }));
      svg.appendChild(T(x + cellW / 2, y + (mob ? 84 : 82), item.ok ? "持續監控" : (item.c === 0 ? "優先修檢索" : "優先修生成"), 11.5, {
        "text-anchor": "middle", "font-weight": 600, fill: active ? "var(--on-accent)" : INK
      }));

      var hit = k.S("rect", {
        x: x, y: y, width: cellW, height: cellH, rx: 8,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.tag + "（" + item.sub + "）：" + item.fixLayer
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        var nr = item.r, nc = item.c;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); return; }
        if (e.key === "ArrowRight") nc = 1 - nc;
        else if (e.key === "ArrowLeft") nc = 1 - nc;
        else if (e.key === "ArrowDown") nr = 1 - nr;
        else if (e.key === "ArrowUp") nr = 1 - nr;
        else return;
        e.preventDefault();
        cur = nr * 2 + nc;
        draw(true);
      });
      svg.appendChild(hit);
    });

    // Bottom detail panel
    var detY = xLabY + 14;
    var detH = H - detY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: detY, width: W - padX * 2, height: detH, rx: 8,
      fill: q.ok ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: q.ok ? BP : BROWN, "stroke-width": 1.3
    }));
    svg.appendChild(T(padX + 12, detY + 24, q.tag + "  →  " + (mob ? q.fixLayer.slice(0, 16) : q.fixLayer), 12, {
      "font-weight": 700, fill: q.ok ? BP : BROWN
    }));

    if (mob) {
      svg.appendChild(T(padX + 12, detY + 48, q.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, detY + 69, q.descM[1], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, detY + 95, "離線：" + q.offline, 11.5, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 12, detY + 118, "線上：" + q.online, 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, detY + 142, "評委校準：隨機換序 + 人工標註算一致性。", 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, detY + 52, "診斷歸因：" + q.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, detY + 80, "離線特徵：" + q.offline + "  ｜  線上行為訊號：" + q.online, 11.5, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 14, detY + 108, "評委防偏：固定評分細則、隨機交換候選順序、用人工子集算一致性，且跨版本不換裁判模型。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("優先修復層", q.fixLayer.split("（")[0]);
    k.addStat("離線指標特徵", q.offline);
    k.addStat("線上補位訊號", q.online.split(" / ")[0]);
    k.note.textContent = "點選或用方向鍵遍歷 4 個象限：牢記「忠實高而正確低必是檢索錯」，先拆層定位再動手最佳化。";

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
