window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q12"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* 示意權重（和為 1.00，圖內披露）；PLUS 只加在 prefill 上，湊出題幹給的 p99 ×2 */
  var SEG = [
    { n: "閘道器排隊", w: 0.18, layer: "上游 · 閘道器", q: "閘道器限流、客戶端重試放大 QPS" },
    { n: "排程等待", w: 0.14, layer: "部署配置", q: "batch / max_num_seqs 是否收緊" },
    { n: "prefill", w: 0.30, layer: "上游 · 模板", q: "新模板是否讓字首快取整段失效" },
    { n: "decode", w: 0.30, layer: "基礎設施 · KV", q: "KV 碎片搶佔、鄰居干擾" },
    { n: "流式回傳", w: 0.08, layer: "基礎設施 · 網路", q: "網路與客戶端回傳" }
  ];
  var BASE = 1.00;              /* 釋出前整條 p99（示意基準） */
  var PLUS = 1.00;              /* 模板改動給 prefill 加的時間（示意） */
  var AXMAX = BASE + PLUS;
  var PRE = 2;
  var sel = PRE;
  var mob = window.innerWidth <= 640;
  var rows = [], d1 = null, d2 = null;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "把一次請求拆成五段，對比釋出前後：變長的是哪一段？";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }
  function setF(el, v) { if (el) el.style.setProperty("fill", v); }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 404 : 372;
    var x0 = mob ? 74 : 106;
    var x1 = mob ? 344 : 700;
    var top = mob ? 92 : 84;
    var rowH = mob ? 34 : 36;
    var sc = (x1 - x0) / AXMAX;
    var bx = function (v) { return x0 + v * sc; };
    var axisY = top + (SEG.length - 1) * rowH + 21 + 13;
    var i;

    var svg = k.svgBox("一次請求的五段耗時：釋出前 1.00，釋出後 2.00，多出的 1.00 全在 prefill");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");

    /* ---------- 標題 ---------- */
    svg.appendChild(T(8, mob ? 16 : 20, "p99 ×2 的典型歸因 · 示意", mob ? 10 : 10.5, { fill: "var(--ink-mute)", "letter-spacing": "0.6" }));
    svg.appendChild(T(8, mob ? 38 : 44, "多出的 1.00 全落在 prefill", mob ? 15 : 18, { fill: "var(--ink)", "font-weight": 700 }));
    svg.appendChild(T(8, mob ? 58 : 66,
      mob ? "先核對口徑，再逐段對比釋出前後（示意）"
          : "先核對口徑，再逐段對比釋出前後。條長為示意份額。",
      mob ? 11 : 12, { fill: "var(--ink-mute)" }));

    /* ---------- 圖例：釋出前 / 釋出後 ---------- */
    var lgY = mob ? 78 : 66, lgX = mob ? 74 : 578;
    svg.appendChild(k.S("rect", { x: lgX, y: lgY - 4.5, width: 14, height: 6, fill: "var(--lab-brown-1, #8a5a2b)" }));
    svg.appendChild(T(lgX + 19, lgY, "釋出前", 10.5, { fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: lgX + 68, y: lgY - 4.5, width: 14, height: 6, fill: "var(--blueprint)" }));
    svg.appendChild(T(lgX + 87, lgY, "釋出後", 10.5, { fill: "var(--ink-mute)" }));

    /* ---------- 選中帶（畫在最底層） ---------- */
    rows = [];
    for (i = 0; i < SEG.length; i++) {
      var yb = top + i * rowH;
      rows.push({
        band: k.S("rect", { x: 2, y: yb - 2, width: W - 8, height: rowH - 6, fill: "var(--blueprint-tint)", opacity: 0, "pointer-events": "none" }),
        tick: k.S("rect", { x: 2, y: yb - 2, width: 2.5, height: rowH - 6, fill: "var(--blueprint)", opacity: 0, "pointer-events": "none" })
      });
      svg.appendChild(rows[i].band);
      svg.appendChild(rows[i].tick);
    }

    /* ---------- 網格 + 軸 ---------- */
    var ticks = [0, 0.5, 1, 1.5, 2];
    ticks.forEach(function (t) {
      var gx = bx(t);
      svg.appendChild(k.S("line", { x1: gx, y1: top - 6, x2: gx, y2: axisY, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: axisY, x2: x1, y2: axisY, stroke: "var(--ink)", "stroke-width": 1.2 }));
    ticks.forEach(function (t, idx) {
      var gx = bx(t);
      svg.appendChild(k.S("line", { x1: gx, y1: axisY, x2: gx, y2: axisY + 4, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(T(gx, axisY + 16, t === 0 ? "0" : t.toFixed(2), 10, {
        "text-anchor": idx === 0 ? "start" : (idx === ticks.length - 1 ? "end" : "middle"),
        fill: "var(--ink-mute)"
      }));
    });
    svg.appendChild(T(x0, axisY + 34, "份額 · 以釋出前整條 p99 = 1.00 計", 10, { fill: "var(--ink-mute)" }));

    /* ---------- 五行：每段各一對條 ---------- */
    for (i = 0; i < SEG.length; i++) {
      (function (i) {
        var s = SEG[i], y0 = top + i * rowH;
        var after = s.w + (i === PRE ? PLUS : 0);
        var name = T(x0 - 9, y0 + 16, s.n, mob ? 11 : 11.5, { "text-anchor": "end", fill: "var(--ink-soft)" });
        var beforeBar = k.S("rect", { x: x0, y: y0 + 2, width: Math.max(1.5, s.w * sc), height: 8, fill: "var(--lab-brown-1, #8a5a2b)" });
        var afterBar = k.S("rect", { x: x0, y: y0 + 13, width: Math.max(1.5, after * sc), height: 8, fill: "var(--blueprint)" });
        var val = T(bx(after) + 5, y0 + 20, after.toFixed(2), 10.5, { fill: "var(--ink-mute)" });
        var hit = k.S("rect", { x: 0, y: y0 - 2, width: Math.min(W - 4, bx(after) + 46), height: rowH - 6, fill: "transparent", "pointer-events": "all", tabindex: "0", role: "button" });
        hit.style.cursor = "pointer";
        hit.setAttribute("data-row", String(i));
        hit.setAttribute("aria-label", s.n + "：釋出前 " + s.w.toFixed(2) + "，釋出後 " + after.toFixed(2));
        hit.setAttribute("aria-pressed", "false");
        hit.addEventListener("click", function () { apply(i); });
        hit.addEventListener("focus", function () { apply(i); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); apply(i); }
        });
        svg.appendChild(name);
        svg.appendChild(beforeBar);
        svg.appendChild(afterBar);
        svg.appendChild(val);
        svg.appendChild(hit);
        rows[i].name = name;
        rows[i].val = val;
        rows[i].hit = hit;
      })(i);
    }

    /* ---------- 唯一的註解：＋1.00 從哪開始 ---------- */
    var py0 = top + PRE * rowH;
    var px = bx(SEG[PRE].w);
    svg.appendChild(k.S("line", { x1: px, y1: py0, x2: px, y2: py0 + 24, stroke: "var(--blueprint)", "stroke-width": 1, "stroke-dasharray": "3 3", opacity: 0.55, "pointer-events": "none" }));

    var coX = mob ? 155 : 214;
    var coY = mob ? 108 : 110;
    var coLead = 16;
    svg.appendChild(T(coX, coY, "＋1.00 全在 prefill", mob ? 10.5 : 11.5, { fill: "var(--blueprint)", "font-weight": 700 }));
    svg.appendChild(T(coX, coY + coLead, "模板讓字首快取失效，每請求重算", mob ? 10.5 : 11, { fill: "var(--ink)" }));
    svg.appendChild(T(coX, coY + 2 * coLead, "GPU 利用率卻沒變", mob ? 10.5 : 11, { fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("line", {
      x1: coX + 2, y1: coY + 2 * coLead + 4, x2: px - 4, y2: py0 + 4,
      stroke: "var(--blueprint)", "stroke-width": 1, "pointer-events": "none"
    }));
    svg.appendChild(k.S("circle", { cx: px, cy: py0 + 4, r: 2, fill: "var(--blueprint)", "pointer-events": "none" }));

    /* ---------- 讀數帶 ---------- */
    var ruleY = axisY + 46;
    svg.appendChild(k.S("line", { x1: 8, y1: ruleY, x2: W - 8, y2: ruleY, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    d1 = T(8, ruleY + 16, "", mob ? 10.5 : 11, { fill: "var(--ink)" });
    svg.appendChild(d1);
    d2 = mob ? T(8, ruleY + 32, "", 10.5, { fill: "var(--ink-soft)" }) : null;
    if (d2) svg.appendChild(d2);

    /* ---------- 腳註：把示意權重寫出來 ---------- */
    if (mob) {
      svg.appendChild(T(8, ruleY + 54, "示意權重：閘道器 .18 / 排程 .14 / prefill .30", 10, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(8, ruleY + 70, "decode .30 / 流式回傳 .08；只給 prefill 加 1.00 → 整條 ×2", 10, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(8, ruleY + 40, "示意權重：閘道器 .18 · 排程 .14 · prefill .30 · decode .30 · 流式回傳 .08；只給 prefill 加 1.00（= 釋出前整條）→ 整條 ×2。", 10, { fill: "var(--ink-mute)" }));
    }

    /* 文字不吞點選；命中由每行的透明矩形接管 */
    Array.prototype.forEach.call(svg.querySelectorAll("text"), function (t) { t.style.pointerEvents = "none"; });

    k.show(svg);
    apply(sel);
  }

  function apply(i) {
    sel = i;
    rows.forEach(function (r, j) {
      var on = j === i;
      if (r.band) r.band.setAttribute("opacity", on ? 1 : 0);
      if (r.tick) r.tick.setAttribute("opacity", on ? 1 : 0);
      if (r.name) {
        r.name.style.setProperty("font-weight", on ? "700" : "400");
        setF(r.name, on ? "var(--ink)" : "var(--ink-soft)");
      }
      setF(r.val, on ? "var(--ink)" : "var(--ink-mute)");
      if (r.hit) r.hit.setAttribute("aria-pressed", on ? "true" : "false");
    });

    var s = SEG[i];
    var after = s.w + (i === PRE ? PLUS : 0);
    if (d1) d1.textContent = mob
      ? "選中 " + s.n + " ｜ 層：" + s.layer
      : "選中 " + s.n + " ｜ 層：" + s.layer + " ｜ 先查：" + s.q;
    if (d2) d2.textContent = "先查：" + s.q;

    k.clearStats();
    k.addStat("選中", s.n);
    k.addStat("示意耗時", s.w.toFixed(2) + " → " + after.toFixed(2));
    k.addStat("佔整條", (s.w / BASE * 100).toFixed(0) + "% → " + (after / AXMAX * 100).toFixed(0) + "%");
    k.addStat("整條 p99", BASE.toFixed(2) + " → " + AXMAX.toFixed(2));

    k.note.textContent = "點任意一段（Tab + 回車也行）：看它歸到哪一層、先查什麼。整條 p99 翻倍，但變長的只有 prefill 一段——GPU 利用率看著正常，只看平均也容易漏。";
  }

  draw();
  var lastMob = mob;
  window.addEventListener("resize", function () {
    var m = window.innerWidth <= 640;
    if (m !== lastMob) { lastMob = m; draw(); }
  });
};
