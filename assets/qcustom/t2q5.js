/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Agentic RAG Super-Linear Cumulative Token Cost Σ(P + (t-1)·O) across Plan-Act-Observe rounds
 *   grounded strictly in knowledge/full/t2.json["t2q5"] (何时值得 / 成本按轮数乘 / 工程刹车 / 循环检索).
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
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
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
    { n: 1, tag: "标准 RAG（1 轮）", mobTag: "1 轮(标准)", safe: true,
      descD: "固定流程「改写 → 检索 1 次 → 生成」：单篇 FAQ 场景最快最省，加循环反而把原问题改丢。",
      descM: ["单篇文档 FAQ 走标准 1 轮 RAG，", "最快最省，无需引入 Agent 循环。"] },
    { n: 2, tag: "双跳核对（2 轮）", mobTag: "2 轮双跳", safe: true,
      descD: "第一跳结果决定第二跳查什么：成本升至 4×，在跨文档/跨系统核对上换回关键准确率。",
      descM: ["第 1 跳决定第 2 跳检索目标；", "成本 4×，换回跨文档核对能力。"] },
    { n: 3, tag: "多跳上限（3 轮）", mobTag: "3 轮上限", safe: true,
      descD: "常见线上预算刹车线：累计读入 9k tokens（标准 RAG 的 9×），需把中间结论落外部状态防挤出目标。",
      descM: ["常见预算刹车线：累计 9k（9×），", "中间结论应落外部状态防目标被挤出。"] },
    { n: 5, tag: "重度多跳（5 轮）", mobTag: "5 轮超标", safe: false,
      descD: "每轮重读前 4 轮累积观察，累计输入飙至 25k（25×）；p95 延迟剧烈抖动，上下文污染风险陡增。",
      descM: ["重读累积观察使成本飙至 25×，", "长文档淹没约束，易越查越偏。"] },
    { n: 8, tag: "无刹车死循环（8 轮）", mobTag: "8 轮失控", safe: false,
      descD: "换措辞反复查同一问题却未设步数/配额上限：单次请求烧掉 64k 输入（64×），一次耗光整天配额！",
      descM: ["无刹车循环检索：单次烧 64k（64×）！", "必须靠外部状态与硬步数上限兜底。"] }
  ];

  var cur = 2; // start on 3-round budget brake line
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选检索循环轮数 N，看累积上下文重读如何让 Agentic RAG 成本呈超线性（N² 级）暴涨。";

  function cumTokens(n) { return n * P + O * n * (n - 1) / 2; }
  function lastRoundCtx(n) { return P + (n - 1) * O; }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var r = ROUNDS[cur];
    var totK = cumTokens(r.n);
    var lastK = lastRoundCtx(r.n);

    var svg = k.svgBox("Agentic RAG 成本曲线：重读累积观察导致超线性增长");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "标准 RAG 与多轮 Agentic RAG 累计输入 Token 成本超线性对比图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "Agentic RAG：成本超线性暴涨" : "Agentic RAG 账本：每轮重读历史 Observation，输入成本呈 N² 级上升", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "基座 1k + 每轮新增 2k 观察（示意实算）" : "基座 Prompt P=1k，每轮追加检索观察 O=2k（示意）：累计输入 = N·P + O·N(N−1)/2", 11.5, { fill: MUTE }));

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
        "aria-label": item.tag + "，累计输入 " + cumTokens(item.n) + "k tokens"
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
    svg.appendChild(T(padX + 12, chY + 21, "累计输入 Token 总量（k tokens，示意）vs 3 轮预算刹车线", 11.5, { "font-weight": 700, fill: INK }));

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
    svg.appendChild(T(cL + 8, cT + 14, mob ? "虚线：≤3 轮预算刹车线" : "虚线：典型会话预算刹车区（≤3 轮）", 11.5, { fill: BP, "font-weight": 600 }));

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
      svg.appendChild(T(cx, cB + 16, "N=" + item.n + " 轮", 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 400, fill: active ? col : INK
      }));
      svg.appendChild(T(cx, cB + 33, "末轮 " + lastRoundCtx(item.n) + "k", 11.5, { "text-anchor": "middle", fill: MUTE }));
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
      svg.appendChild(T(padX + 12, botY + 71, "工程四件套：充分判据+最大轮数+配额+外部状态。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, r.tag + "：" + r.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "防失控四件套：显式证据充分判据、最大轮数、单轮工具配额、子查询与中间结论落外部状态。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("累计输入 Token（示意）", totK.toFixed(0) + "k tokens（末轮上下文 " + lastK.toFixed(0) + "k）");
    k.addStat("相对标准 RAG 成本倍数", totK.toFixed(0) + "×（标准 1 轮 = 1k）");
    k.addStat("架构决策建议", r.n === 1 ? "单篇 FAQ 首选" : (r.safe ? "多跳可控（需外部状态刹车）" : "成本失控（触发步数熔断降级）"));
    k.note.textContent = "点选不同循环轮数 N：看累积观察如何推高每轮上下文，理解为何单篇 FAQ 不该上 Agentic RAG，多跳必须配硬刹车。";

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
