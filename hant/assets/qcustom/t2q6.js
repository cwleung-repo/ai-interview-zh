/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 2D cosine-similarity embedding plane (schematic) illustrating Semantic Drift
 *   grounded strictly in knowledge/full/t2.json["t2q6"] (近鄰不等於相關 / 成因 / 緩解與版本管理).
 * - Exact vector cosine computation from disclosed 2D angles (示意): cos(theta_q - theta_d)
 *   comparing True Answer (d+) vs High-Cosine Distractor (d-) across drift causes & hybrid rerank.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q6"] = function (k) {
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

  // Angles in degrees relative to Query vector q at 0 deg (示意幾何)
  var CASES = [
    {
      id: "normal", label: "正常對齊", mobLab: "正常",
      aTrue: 14, aTrap: 46, rerankBoost: 0,
      trueLab: "真答案文件", trapLab: "困難負樣本",
      causeD: "語料與模型分佈一致：真答案落在最近鄰區，困難負樣本被推遠。",
      causeM: ["語料與模型分佈一致：", "真答案最近，干擾項距離足夠遠。"],
      fix: "基準狀態：保留困難負樣本回歸集"
    },
    {
      id: "term", label: "領域術語混淆", mobLab: "術語漂移",
      aTrue: 39, aTrap: 16, rerankBoost: 0,
      trueLab: "業務真答案", trapLab: "通用詞偽近鄰",
      causeD: "專有術語被當成通用詞：高分偽近鄰搶佔 Top-1，真答案掉出前排。",
      causeM: ["領域術語被當成通用詞：", "高分偽近鄰搶佔 Top-1 導致誤召回。"],
      fix: "實體擴充套件 + 領域困難負樣本對比微調"
    },
    {
      id: "pool", label: "長文件平均池化", mobLab: "長文池化",
      aTrue: 44, aTrap: 21, rerankBoost: 0,
      trueLab: "5 主題均值文件", trapLab: "單主題寬泛頁",
      causeD: "長文混雜五個主題，平均池化後向量偏離任一主題，檢索呈隨機性。",
      causeM: ["長文 5 主題平均成大雜燴向量：", "離每個主題都遠，召回隨機波動。"],
      fix: "按語義切塊 + 限制單塊主題數"
    },
    {
      id: "silent", label: "靜默升級模型", mobLab: "靜默換模",
      aTrue: 68, aTrap: 26, rerankBoost: 0,
      trueLab: "舊索引真答案", trapLab: "舊索引偶然近鄰",
      causeD: "只升級查詢側模型未重建索引，新舊向量空間錯位，相關性斷崖下跌。",
      causeM: ["只升查詢模型未重建舊索引：", "新舊向量空間錯位，相關性驟降。"],
      fix: "雙寫影子索引 + 全量重嵌後切流量"
    },
    {
      id: "hybrid", label: "混合檢索+重排", mobLab: "混檢糾偏",
      aTrue: 39, aTrap: 16, rerankBoost: 0.24,
      trueLab: "詞面+重排拉回", trapLab: "語義偽近鄰降權",
      causeD: "向量仍漂移，但 BM25 精確詞面與交叉重排加權後，把真答案拉回 Top-1。",
      causeM: ["短期止血：BM25 詞面 + 重排糾偏，", "把漂移的真答案重新拉回 Top-1。"],
      fix: "短期混合檢索+重排，中期分索引/微調"
    }
  ];

  var cur = 1; // start on drift so problem is immediately visible
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選不同漂移成因與糾偏方案，對比真答案與偽近鄰的餘弦相似度（示意）。";

  function cosDeg(deg) { return Math.cos(deg * Math.PI / 180); }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CASES[cur];

    var cosTrue = cosDeg(c.aTrue);
    var cosTrap = cosDeg(c.aTrap);
    var scoreTrue = Math.min(0.99, cosTrue + c.rerankBoost);
    var scoreTrap = c.rerankBoost > 0 ? Math.max(0.50, cosTrap - 0.14) : cosTrap;
    var hitTop1 = scoreTrue >= scoreTrap;
    var delta = scoreTrue - scoreTrap;

    var svg = k.svgBox("語義漂移：近鄰不等於相關（示意向量空間）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "嵌入空間語義漂移成因與混合重排糾偏互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "近鄰 ≠ 相關：語義漂移（示意）" : "近鄰不等於相關：向量空間漂移與糾偏機制（示意）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "餘弦由夾角算得；重排加權標為示意" : "相似度由單位圓夾角 cos θ 實算（示意）；對比真答案 d+ 與高分偽近鄰 d−", 11.5, { fill: MUTE }));

    // Buttons (desktop 1 row of 5; mobile 3 + 2)
    var btnH = 32, gap = 6;
    CASES.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var row = idx < 3 ? 0 : 1;
        var col = idx < 3 ? idx : idx - 3;
        var cols = row === 0 ? 3 : 2;
        bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        bx = padX + col * (bw + gap);
        by = 54 + row * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 4) / 5;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? BP : BG, stroke: active ? BP : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobLab : item.label, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.label + "：真答案餘弦 " + cosDeg(item.aTrue).toFixed(2)
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % CASES.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + CASES.length - 1) % CASES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Main visual area: Left/Top = 2D vector fan from origin; Right/Bottom = Ranking comparison bar
    var panelY = mob ? 132 : 100;
    var leftW = mob ? (W - padX * 2) : 344;
    var leftH = mob ? 194 : 268;
    svg.appendChild(k.S("rect", { x: padX, y: panelY, width: leftW, height: leftH, rx: 8, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, panelY + 20, "向量夾角平面（原點 O → 單位圓，示意）", 11.5, { "font-weight": 600, fill: INK }));

    var ox = padX + (mob ? 34 : 44);
    var oy = panelY + leftH - (mob ? 24 : 30);
    var R = mob ? 132 : 196;

    // Quarter arc & angle ticks
    var arcPath = "M " + (ox + R) + " " + oy + " A " + R + " " + R + " 0 0 0 " + ox + " " + (oy - R);
    svg.appendChild(k.S("path", { d: arcPath, fill: "none", stroke: RULE, "stroke-width": 1.2, "stroke-dasharray": "4,3" }));
    svg.appendChild(k.S("line", { x1: ox, y1: oy, x2: ox + R + 12, y2: oy, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(k.S("line", { x1: ox, y1: oy, x2: ox, y2: oy - R - 8, stroke: RULE, "stroke-width": 1 }));

    // Query vector q at 0 deg (horizontal right)
    svg.appendChild(k.S("line", { x1: ox, y1: oy, x2: ox + R, y2: oy, stroke: INK, "stroke-width": 2.4 }));
    svg.appendChild(k.S("circle", { cx: ox + R, cy: oy, r: 4.5, fill: INK }));
    svg.appendChild(T(ox + R - 4, oy + 16, "查詢 q (0°)", 11.5, { "text-anchor": "end", "font-weight": 700, fill: INK }));

    // Draw vector helper
    function drawVec(deg, color, label, isDashed, labelDy) {
      var rad = deg * Math.PI / 180;
      var vx = ox + R * Math.cos(rad);
      var vy = oy - R * Math.sin(rad);
      svg.appendChild(k.S("line", {
        x1: ox, y1: oy, x2: vx, y2: vy,
        stroke: color, "stroke-width": 2.4,
        "stroke-dasharray": isDashed ? "5,3" : ""
      }));
      svg.appendChild(k.S("circle", { cx: vx, cy: vy, r: 5.5, fill: BG, stroke: color, "stroke-width": 2.2 }));
      var anchor = vx > padX + leftW - 95 ? "end" : "start";
      var tx = anchor === "end" ? vx - 8 : vx + 8;
      var ty = Math.max(panelY + 38, vy + (labelDy || 4));
      svg.appendChild(T(tx, ty, label + " " + deg + "°", 11.5, { "text-anchor": anchor, "font-weight": 700, fill: color }));
    }

    drawVec(c.aTrap, BROWN, "d−", false, c.aTrap < c.aTrue ? 4 : -8);
    drawVec(c.aTrue, BP, "d+", c.id === "silent", c.aTrue < c.aTrap ? 4 : -8);

    // Right / Bottom panel: Effective retrieval score & Top-1 verdict
    var rx = mob ? padX : (padX + leftW + 14);
    var ry = mob ? (panelY + leftH + 12) : panelY;
    var rW = mob ? (W - padX * 2) : (W - padX - rx);
    var rH = mob ? 142 : leftH;
    svg.appendChild(k.S("rect", { x: rx, y: ry, width: rW, height: rH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(rx + 12, ry + 21, c.rerankBoost > 0 ? "融合排序分（餘弦 + 詞面重排）" : "純向量檢索得分（cos θ）", 12, { "font-weight": 700, fill: INK }));

    var bL = rx + 12, bMaxW = rW - 24;
    var bar1Y = ry + 42, bar2Y = ry + (mob ? 86 : 114);
    var items = [
      { y: bar1Y, name: "d+ " + c.trueLab, score: scoreTrue, raw: cosTrue, col: BP },
      { y: bar2Y, name: "d− " + c.trapLab, score: scoreTrap, raw: cosTrap, col: BROWN }
    ];
    items.forEach(function (it) {
      svg.appendChild(T(bL, it.y, it.name, 11.5, { "font-weight": 600, fill: it.col }));
      svg.appendChild(T(bL + bMaxW, it.y, it.score.toFixed(2) + (c.rerankBoost > 0 ? "（原 " + it.raw.toFixed(2) + "）" : ""), 11.5, { "text-anchor": "end", "font-weight": 700, fill: it.col }));
      svg.appendChild(k.S("rect", { x: bL, y: it.y + 6, width: bMaxW, height: 14, rx: 3, fill: "var(--svg-track)" }));
      svg.appendChild(k.S("rect", { x: bL, y: it.y + 6, width: Math.max(4, it.score * bMaxW), height: 14, rx: 3, fill: it.col }));
    });

    // Verdict pill inside right panel (desktop) or below bars
    var vY = mob ? (ry + rH - 22) : (ry + 190);
    var vText = hitTop1 ? "Top-1 命中真答案（Δ = +" + delta.toFixed(2) + "）" : "Top-1 誤召回偽近鄰（Δ = " + delta.toFixed(2) + "）";
    if (!mob) {
      svg.appendChild(k.S("rect", { x: bL, y: vY, width: bMaxW, height: 34, rx: 6, fill: hitTop1 ? "var(--svg-tint-blue)" : "var(--svg-tint-brown-hi)", stroke: hitTop1 ? BP : BROWN, "stroke-width": 1.2 }));
      svg.appendChild(T(bL + bMaxW / 2, vY + 21, vText, 12, { "text-anchor": "middle", "font-weight": 700, fill: hitTop1 ? BP : BROWN }));
      svg.appendChild(T(bL, vY + 56, "建議：" + c.fix, 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(bL, vY + 8, vText, 11.5, { "font-weight": 700, fill: hitTop1 ? BP : BROWN }));
    }

    // Bottom takeaway strip
    var botY = mob ? (ry + rH + 12) : (panelY + leftH + 14);
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 21, c.causeM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 41, c.causeM[1], 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, botY + 28, "機制診斷：" + c.causeD, 12, { fill: INK }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("真答案 d+ 得分", scoreTrue.toFixed(3) + "（cos " + c.aTrue + "° = " + cosTrue.toFixed(3) + "）");
    k.addStat("偽近鄰 d− 得分", scoreTrap.toFixed(3) + "（cos " + c.aTrap + "° = " + cosTrap.toFixed(3) + "）");
    k.addStat("排序間隔 Δ(d+ − d−)", (delta >= 0 ? "+" : "") + delta.toFixed(3) + " → " + (hitTop1 ? "Top-1 命中" : "Top-1 漂移"));
    k.note.textContent = "點選不同漂移成因或「混合檢索+重排」：觀察夾角增大如何把真答案擠出 Top-1，以及詞面重排的糾偏效果。";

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
