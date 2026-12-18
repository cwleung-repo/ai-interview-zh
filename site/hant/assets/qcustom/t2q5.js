/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Agentic RAG Super-Linear Cumulative Token Cost Σ(P + (t-1)·O) across Plan-Act-Observe rounds
 *   grounded strictly in knowledge/full/t2.json["t2q5"] (何時值得 / 成本按輪數乘 / 工程剎車 / 迴圈檢索).
 * - Exact arithmetic progression math: Base prompt P=1.0k, per-round retrieved observation O=2.0k;
 *   Round t reads P + (t-1)*O; Cumulative N-round input = N*P + O*N*(N-1)/2 (1k -> 4k -> 9k -> 25k -> 64k!).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q5"] = function (k) {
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

  var P = 1.0; // base prompt + query (k tokens, 示意)
  var O = 2.0; // accumulated observation appended each round (k tokens, 示意)

  var ROUNDS = [
    { n: 1, tag: "標準 RAG（1 輪）", mobTag: "1 輪(標準)", safe: true,
      descD: "固定流程「改寫 → 檢索 1 次 → 生成」：單篇 FAQ 場景最快最省，加迴圈反而把原問題改丟。",
      descM: ["單篇文件 FAQ 走標準 1 輪 RAG，", "最快最省，無需引入 Agent 迴圈。"] },
    { n: 2, tag: "雙跳核對（2 輪）", mobTag: "2 輪雙跳", safe: true,
      descD: "第一跳結果決定第二跳查什麼：成本升至 4×，在跨文件/跨系統核對上換回關鍵準確率。",
      descM: ["第 1 跳決定第 2 跳檢索目標；", "成本 4×，換回跨文件核對能力。"] },
    { n: 3, tag: "多跳上限（3 輪）", mobTag: "3 輪上限", safe: true,
      descD: "常見線上預算剎車線：累計讀入 9k tokens（標準 RAG 的 9×），需把中間結論落外部狀態防擠出目標。",
      descM: ["常見預算剎車線：累計 9k（9×），", "中間結論應落外部狀態防目標被擠出。"] },
    { n: 5, tag: "重度多跳（5 輪）", mobTag: "5 輪超標", safe: false,
      descD: "每輪重讀前 4 輪累積觀察，累計輸入飆至 25k（25×）；p95 延遲劇烈抖動，上下文汙染風險陡增。",
      descM: ["重讀累積觀察使成本飆至 25×，", "長文件淹沒約束，易越查越偏。"] },
    { n: 8, tag: "無剎車死迴圈（8 輪）", mobTag: "8 輪失控", safe: false,
      descD: "換措辭反覆查同一問題卻未設步數/配額上限：單次請求燒掉 64k 輸入（64×），一次耗光整天配額！",
      descM: ["無剎車迴圈檢索：單次燒 64k（64×）！", "必須靠外部狀態與硬步數上限兜底。"] }
  ];

  var cur = 2; // start on 3-round budget brake line
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選檢索迴圈輪數 N，看累積上下文重讀如何讓 Agentic RAG 成本呈超線性（N² 級）暴漲。";

  function cumTokens(n) { return n * P + O * n * (n - 1) / 2; }
  function lastRoundCtx(n) { return P + (n - 1) * O; }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var r = ROUNDS[cur];
    var totK = cumTokens(r.n);
    var lastK = lastRoundCtx(r.n);

    var svg = k.svgBox("Agentic RAG 成本曲線：重讀累積觀察導致超線性增長");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "標準 RAG 與多輪 Agentic RAG 累計輸入 Token 成本超線性對比圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "Agentic RAG：成本超線性暴漲" : "Agentic RAG 賬本：每輪重讀歷史 Observation，輸入成本呈 N² 級上升", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "基座 1k + 每輪新增 2k 觀察（示意實算）" : "基座 Prompt P=1k，每輪追加檢索觀察 O=2k（示意）：累計輸入 = N·P + O·N(N−1)/2", 11.5, { fill: MUTE }));

    // 5 round selector buttons
    var btnH = 32, gap = 6;
    ROUNDS.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var row = idx < 3 ? 0 : 1, col = idx < 3 ? idx : idx - 3, cols = row === 0 ? 3 : 2;
        bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        bx = padX + col * (bw + gap);
        by = 54 + row * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 4) / 5;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var col = item.safe ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? col : BG, stroke: active ? col : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobTag : item.tag, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.tag + "，累計輸入 " + cumTokens(item.n) + "k tokens"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % ROUNDS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + ROUNDS.length - 1) % ROUNDS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Vertical Bar Chart: Cumulative Input Tokens (0 -> 70k) across N = 1, 2, 3, 5, 8
    var chY = mob ? 132 : 100;
    var chH = mob ? 276 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, "累計輸入 Token 總量（k tokens，示意）vs 3 輪預算剎車線", 11.5, { "font-weight": 700, fill: INK }));

    var cL = padX + (mob ? 44 : 58), cR = W - padX - (mob ? 18 : 28);
    var cT = chY + 42, cB = chY + chH - 44;
    var cW = cR - cL, cH = cB - cT;
    var maxK = 70;

    [0, 20, 40, 60].forEach(function (v) {
      var gy = cB - (v / maxK) * cH;
      svg.appendChild(k.S("line", { x1: cL, y1: gy, x2: cR, y2: gy, stroke: RULE, "stroke-width": 1, "stroke-dasharray": v === 0 ? "" : "3,3" }));
      svg.appendChild(T(cL - 6, gy + 4, v + "k", 11.5, { "text-anchor": "end", fill: MUTE }));
    });
    // Linear reference line N * P (if context didn't grow!)
    var yBrake = cB - (12 / maxK) * cH;
    svg.appendChild(k.S("line", { x1: cL, y1: yBrake, x2: cR, y2: yBrake, stroke: BP, "stroke-width": 1.2, "stroke-dasharray": "4,3" }));
    svg.appendChild(T(cL + 8, cT + 14, mob ? "虛線：≤3 輪預算剎車線" : "虛線：典型會話預算剎車區（≤3 輪）", 11.5, { fill: BP, "font-weight": 600 }));

    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));

    var slotW = cW / ROUNDS.length;
    var barW = Math.min(mob ? 38 : 68, slotW - 14);
    ROUNDS.forEach(function (item, idx) {
      var cx = cL + (idx + 0.5) * slotW;
      var val = cumTokens(item.n);
      var bh = Math.max(5, (val / maxK) * cH);
      var by = cB - bh;
      var active = idx === cur;
      var col = item.safe ? BP : BROWN;

      svg.appendChild(k.S("rect", {
        x: cx - barW / 2, y: by, width: barW, height: bh, rx: 4,
        fill: active ? col : (item.safe ? "var(--svg-bar-blue-mid)" : "var(--svg-bar-brown-mid)"),
        stroke: active ? col : "none", "stroke-width": 1.5
      }));
      svg.appendChild(T(cx, by - 6, val + "k (" + val + "×)", 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? col : MUTE
      }));
      svg.appendChild(T(cx, cB + 16, "N=" + item.n + " 輪", 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 400, fill: active ? col : INK
      }));
      svg.appendChild(T(cx, cB + 33, "末輪 " + lastRoundCtx(item.n) + "k", 11.5, { "text-anchor": "middle", fill: MUTE }));
    });

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: r.safe ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: r.safe ? BP : BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, r.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, r.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "工程四件套：充分判據+最大輪數+配額+外部狀態。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, r.tag + "：" + r.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "防失控四件套：顯式證據充分判據、最大輪數、單輪工具配額、子查詢與中間結論落外部狀態。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("累計輸入 Token（示意）", totK.toFixed(0) + "k tokens（末輪上下文 " + lastK.toFixed(0) + "k）");
    k.addStat("相對標準 RAG 成本倍數", totK.toFixed(0) + "×（標準 1 輪 = 1k）");
    k.addStat("架構決策建議", r.n === 1 ? "單篇 FAQ 首選" : (r.safe ? "多跳可控（需外部狀態剎車）" : "成本失控（觸發步數熔斷降級）"));
    k.note.textContent = "點選不同迴圈輪數 N：看累積觀察如何推高每輪上下文，理解為何單篇 FAQ 不該上 Agentic RAG，多跳必須配硬剎車。";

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
