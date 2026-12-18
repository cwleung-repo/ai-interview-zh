/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Exact Reciprocal Rank Fusion (RRF = 1/(k+r_bm25) + 1/(k+r_dense), k=60)
 *   comparing BM25-only vs Dense-only vs RRF across 3 complementary query archetypes,
 *   grounded strictly in knowledge/full/t2.json["t2q1"] (兩路各管一段 / RRF 省心 / 融合後重排).
 * - Exact live math: computes 1/(60+r1) + 1/(60+r2) and re-ranks candidates live for every query type.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q1"] = function (k) {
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

  var K = 60;
  var QUERIES = [
    {
      name: "錯誤碼 / 型號查詢", mobName: "錯誤碼查詢",
      qText: "ERR_4092 閘道器超時排查",
      docs: [
        { title: "D1: ERR_4092 故障手冊（真答案）", mob: "D1: ERR_4092(真)", rB: 1, rD: 18, gold: true },
        { title: "D2: 通用網路延遲最佳化指南", mob: "D2: 通用延遲指南", rB: 14, rD: 1, gold: false },
        { title: "D3: 閘道器超時排障清單", mob: "D3: 閘道器排障清單", rB: 4, rD: 5, gold: false },
        { title: "D4: HTTP 504 常見原因", mob: "D4: HTTP 504", rB: 9, rD: 3, gold: false }
      ],
      descD: "罕見錯誤碼稠密排第 18，BM25 穩居第 1；RRF 免歸一化保住真答案再交重排。",
      descM: ["錯誤碼稠密排第 18，BM25 穩居第 1；", "RRF 保住真答案進候選池再交重排。"]
    },
    {
      name: "口語改寫語義查詢", mobName: "口語改寫",
      qText: "忘了密碼登不進去怎麼辦",
      docs: [
        { title: "D1: 賬號重置憑據流程（真答案）", mob: "D1: 重置憑據(真)", rB: 22, rD: 1, gold: true },
        { title: "D2: 密碼複雜度合規說明", mob: "D2: 密碼複雜度", rB: 1, rD: 16, gold: false },
        { title: "D3: 登入失敗常見排查", mob: "D3: 登入失敗排查", rB: 3, rD: 4, gold: false },
        { title: "D4: 賬號鎖定申訴表單", mob: "D4: 賬號鎖定申訴", rB: 11, rD: 2, gold: false }
      ],
      descD: "字面幾乎無重合（「忘了密碼」vs「重置憑據」），BM25 掉到第 22，稠密排第 1；雙路互補避免單路漏召。",
      descM: ["詞面不重合時 BM25 掉至第 22，", "稠密排第 1，雙路互補防漏召。"]
    },
    {
      name: "雙路共識反超單路", mobName: "雙路共識",
      qText: "退款到賬延遲原因",
      docs: [
        { title: "D1: 退款到賬週期與對賬（真答案）", mob: "D1: 到賬週期(真)", rB: 2, rD: 2, gold: true },
        { title: "D2: 退款申請入口頁", mob: "D2: 退款申請頁", rB: 1, rD: 25, gold: false },
        { title: "D3: 銀行清算通用科普", mob: "D3: 清算科普", rB: 24, rD: 1, gold: false },
        { title: "D4: 訂單狀態碼說明", mob: "D4: 狀態碼說明", rB: 8, rD: 7, gold: false }
      ],
      descD: "D1 兩路均排第 2（0.0323），直接反超單路偏科第 1（0.0282）：只靠名次即可穩住排序。",
      descM: ["雙路均第 2 的真答案（0.0323）", "直接反超單路偏科第 1（0.0282）！"]
    }
  ];

  var cur = 2; // start on dual-consensus overtake so RRF magic is instantly clear
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 3 類典型查詢，看 RRF 只用名次 1/(60+r_BM25) + 1/(60+r_Dense) 如何融合互補兩路。";

  function scoreDoc(d) {
    var sb = 1 / (K + d.rB);
    var sd = 1 / (K + d.rD);
    return { sb: sb, sd: sd, total: sb + sd };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var q = QUERIES[cur];

    var ranked = q.docs.map(function (d) {
      var sc = scoreDoc(d);
      return { title: d.title, mob: d.mob, rB: d.rB, rD: d.rD, gold: d.gold, sb: sc.sb, sd: sc.sd, total: sc.total };
    }).sort(function (a, b) { return b.total - a.total; });

    var goldRank = ranked.findIndex(function (x) { return x.gold; }) + 1;
    var goldItem = ranked[goldRank - 1];

    var svg = k.svgBox("混合檢索 RRF 融合：無需歸一化尺度的雙路名次打分（k=60）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "BM25 與稠密檢索 RRF 倒數排名融合即時打分互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "RRF 融合：1/(60+r₁) + 1/(60+r₂)" : "混合檢索與 RRF：兩路各管一段，只用名次融合免分數歸一化", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "藍=BM25 貢獻，棕=稠密貢獻（k=60 實算）" : "查詢：「" + q.qText + "」｜藍段 = BM25 名次貢獻，棕段 = 稠密名次貢獻（k = 60 實算排序）", 11.5, { fill: MUTE }));

    // 3 query archetype buttons
    var btnY = 54, btnH = 32, gap = 8;
    var btnW = (W - padX * 2 - gap * 2) / 3;
    QUERIES.forEach(function (item, idx) {
      var bx = padX + idx * (btnW + gap);
      var active = idx === cur;
      svg.appendChild(k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + btnW / 2, btnY + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: btnY, width: btnW, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "：" + item.qText
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % QUERIES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + QUERIES.length - 1) % QUERIES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Ranked stacked horizontal bar chart (0 -> 0.036 RRF score)
    var chY = 100, chH = mob ? 286 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, mob ? "按 RRF 總分降序（融合別漏，再交重排）" : "按 RRF 總分降序排列（融合目標=別漏，後續交 Cross-Encoder 排準）", 11.5, { "font-weight": 700, fill: INK }));

    var axL = padX + (mob ? 124 : 228), axR = W - padX - (mob ? 16 : 28);
    var axW = axR - axL;
    var maxScore = 0.036;
    var rowY0 = chY + 38, rowStep = mob ? 52 : 46, barH = 22;
    var axisY = rowY0 + ranked.length * rowStep + 2;

    [0, 0.012, 0.024, 0.036].forEach(function (v) {
      var gx = axL + (v / maxScore) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 6, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 15, v.toFixed(3), 11.5, { "text-anchor": v === 0 ? "start" : (v === 0.036 ? "end" : "middle"), fill: MUTE }));
    });

    ranked.forEach(function (doc, idx) {
      var ry = rowY0 + idx * rowStep;
      var wB = (doc.sb / maxScore) * axW;
      var wD = (doc.sd / maxScore) * axW;

      if (doc.gold) {
        svg.appendChild(k.S("rect", {
          x: padX + 4, y: ry - 6, width: W - padX * 2 - 8, height: barH + 20, rx: 6,
          fill: "var(--svg-tint-blue)", stroke: BP, "stroke-width": 1.3
        }));
      }

      svg.appendChild(T(axL - 8, ry + 11, "#" + (idx + 1) + " " + (mob ? doc.mob : doc.title), 11.5, {
        "text-anchor": "end", "font-weight": doc.gold ? 700 : 500, fill: doc.gold ? BP : INK
      }));
      svg.appendChild(T(axL - 8, ry + 26, "BM25 #" + doc.rB + " · Dense #" + doc.rD, 11.5, {
        "text-anchor": "end", fill: MUTE
      }));

      // BM25 segment (blue) + Dense segment (brown)
      svg.appendChild(k.S("rect", { x: axL, y: ry + 2, width: wB, height: barH, fill: BP }));
      svg.appendChild(k.S("rect", { x: axL + wB, y: ry + 2, width: wD, height: barH, fill: BROWN, "fill-opacity": 0.85 }));

      var totX = axL + wB + wD;
      var inside = (wB + wD) > (mob ? 120 : 180) && totX > axR - 50;
      svg.appendChild(T(inside ? totX - 6 : totX + 6, ry + 17, doc.total.toFixed(4), 11.5, {
        "text-anchor": inside ? "end" : "start", "font-weight": doc.gold ? 700 : 500,
        fill: inside ? "var(--on-accent)" : (doc.gold ? BP : MUTE)
      }));
    });

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, q.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, q.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 69, "評估：按 query 型別分桶比單路與雙路差值。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, q.name + "：" + q.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "中文分詞避坑：主詞典分詞 + 字元 n-gram 兜底（編號/型號按字元切），按 query 型別分桶評估雙路淨增益。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("真答案 RRF 排名與得分", "第 " + goldRank + " 名（" + goldItem.total.toFixed(4) + "）");
    k.addStat("單路名次對比", "BM25 #" + goldItem.rB + " ｜ Dense #" + goldItem.rD);
    k.addStat("下一步流水線職責", "融合保召回（別漏）→ Cross-Encoder 重排（排準）");
    k.note.textContent = "點選 3 類典型查詢：看 RRF 如何在錯誤碼、口語改寫與雙路共識場景下免歸一化保住真答案。";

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
