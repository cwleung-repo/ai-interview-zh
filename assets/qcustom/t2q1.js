window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q1"] = function (k) {
  "use strict";

  k.ctrls.innerHTML = "";
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点名单里任意一条文档：同一篇在两路的名次不同，融合只把 1/(k+名次) 相加。";

  /* k 是 RRF 的平滑常数：图上标注为示意值，答案只说它「常用几十量级」。 */
  var KB = 60;
  var BLUE = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";

  /* 示意语料：7 篇文档，每一路只取前 5。
     s = 稀疏 BM25 名次，d = 稠密向量名次；null 表示这一路没把它排进前 5。
     名次与文档名对得上：进稀疏前 5 的都含「重置 / 凭据 / ERR-5021」的字面词，
     进稠密前 5 的都只是语义相近；漏掉的两篇恰好是错误码与数字这类生僻词。 */
  var DOCS = [
    { id: "D", zh: "重置凭据的完整步骤", s: 1, d: 2 },
    { id: "A", zh: "ERR-5021 错误码表", s: 2, d: null },
    { id: "G", zh: "凭据与密码术语表", s: 3, d: 4 },
    { id: "H", zh: "重置接口返回 5021", s: 4, d: null },
    { id: "E", zh: "SSO 凭据配置", s: 5, d: 3 },
    { id: "B", zh: "忘了密码怎么办", s: null, d: 1 },
    { id: "F", zh: "密码策略条款", s: null, d: 5 }
  ];

  var BYID = {};
  DOCS.forEach(function (d) { BYID[d.id] = d; });

  function scoreOf(d) {
    return (d.s ? 1 / (KB + d.s) : 0) + (d.d ? 1 / (KB + d.d) : 0);
  }
  var FUSION = DOCS.map(function (d) { return { doc: d, sc: scoreOf(d) }; })
    .sort(function (a, b) { return b.sc - a.sc || (a.doc.id < b.doc.id ? -1 : 1); });
  var FIDX = {};
  FUSION.forEach(function (row, i) { FIDX[row.doc.id] = i; });
  var BOTH = DOCS.filter(function (d) { return d.s && d.d; }).length;

  var sel = "B";
  var mob = window.innerWidth <= 640;
  var CHIP = {}, CONN = {};
  var annEl = null;

  function T(x, y, s, size, extra) {
    var o = extra || {};
    if (o.pe !== false) o["pointer-events"] = "none";
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }
  function R(x, y, w, h, stroke, fill, sw, rx) {
    var r = k.S("rect", { x: x, y: y, width: w, height: h, rx: rx == null ? 2 : rx, "stroke-width": sw == null ? 1 : sw });
    r.style.stroke = stroke || "none";
    r.style.fill = fill || "none";
    return r;
  }
  function L(x1, y1, x2, y2, color, sw) {
    var l = k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, "stroke-width": sw == null ? 1 : sw });
    l.style.stroke = color || "var(--ink)";
    return l;
  }

  function addChip(doc, lane, x, w, y, h, rankTxt, isMiss, sc, fs) {
    var cx = isMiss ? x + 7 : x, cw = isMiss ? w - 7 : w;
    var size = lane === "f" ? (mob ? 10.5 : 10) : fs;
    var laneName = lane === "s" ? "稀疏 BM25" : lane === "d" ? "稠密向量" : "RRF 融合";
    var g = k.S("g", { tabindex: "0", role: "button" });
    g.setAttribute("data-doc", doc.id);
    g.setAttribute("data-lane", lane);
    g.setAttribute("aria-pressed", "false");
    g.setAttribute("aria-label", isMiss
      ? laneName + "未召回：" + doc.zh + "，这一路的前 5 里没有它；选中看它落在融合第几"
      : laneName + "第 " + rankTxt + " 名：" + doc.zh + (lane === "f" ? "，RRF 分 " + sc.toFixed(4) : ""));
    g.style.cursor = "pointer";

    var rect = R(cx, y, cw, h, isMiss ? BROWN : "var(--rule-soft)", isMiss ? "none" : "var(--bg)", 1, 2);
    if (isMiss) rect.setAttribute("stroke-dasharray", "4 3");
    g.appendChild(rect);

    var base = y + h / 2 + size * 0.36;
    var rankDx = mob ? 6 : 11, labelDx = mob ? 16 : 23;
    var rk = T(cx + rankDx, base, rankTxt, size - 0.5, {
      fill: isMiss ? BROWN : "var(--ink-mute)", "font-weight": 700
    });
    g.appendChild(rk);
    var lab = T(cx + labelDx, base, doc.zh, size, { fill: isMiss ? BROWN : "var(--ink)" });
    g.appendChild(lab);

    var scEl = null, barEl = null;
    if (lane === "f") {
      var bmax = FUSION[0].sc;
      barEl = R(cx + 2, y + h - 4, Math.max(3, (cw - 4) * sc / bmax), 2.4, "none", BLUE, 0, 1);
      barEl.style.opacity = "0.45";
      barEl.style.pointerEvents = "none";
      g.appendChild(barEl);
      scEl = T(cx + cw - 8, base, sc.toFixed(4), size, { fill: "var(--ink-soft)", "text-anchor": "end" });
      g.appendChild(scEl);
    }

    var ring = R(cx - 2.5, y - 2.5, cw + 5, h + 5, "var(--ink)", "none", 1.2, 3);
    ring.setAttribute("stroke-dasharray", "3 2");
    ring.style.display = "none";
    ring.style.pointerEvents = "none";
    g.appendChild(ring);
    g.addEventListener("focus", function () { ring.style.display = "inline"; });
    g.addEventListener("blur", function () { ring.style.display = "none"; });

    g.addEventListener("click", function () { sel = doc.id; apply(); });
    g.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        sel = doc.id;
        apply();
      }
    });

    (CHIP[doc.id] = CHIP[doc.id] || {})[lane] = {
      g: g, rect: rect, rank: rk, label: lab, score: scEl, bar: barEl, miss: isMiss
    };
    return g;
  }

  function apply() {
    var d = BYID[sel];
    var sc = scoreOf(d);

    DOCS.forEach(function (dz) {
      var set = CHIP[dz.id] || {};
      Object.keys(set).forEach(function (lane) {
        var c = set[lane];
        var on = dz.id === sel;
        c.g.setAttribute("aria-pressed", on ? "true" : "false");
        c.g.style.opacity = on ? "1" : "0.78";
        if (on) {
          if (c.miss) {
            c.rect.style.fill = "var(--bg-surface)";
            c.rect.style.stroke = BROWN;
            c.rect.setAttribute("stroke-width", "1.8");
          } else {
            c.rect.style.fill = BLUE;
            c.rect.style.stroke = BLUE;
            c.rect.setAttribute("stroke-width", "1.6");
          }
        } else {
          c.rect.style.fill = c.miss ? "none" : "var(--bg)";
          c.rect.style.stroke = c.miss ? BROWN : "var(--rule-soft)";
          c.rect.setAttribute("stroke-width", "1");
        }
        c.rank.style.fill = on ? (c.miss ? BROWN : "#fff") : (c.miss ? BROWN : "var(--ink-mute)");
        c.label.style.fill = on ? (c.miss ? BROWN : "#fff") : (c.miss ? BROWN : "var(--ink)");
        if (c.score) c.score.style.fill = on ? "#fff" : "var(--ink-soft)";
        if (c.bar) c.bar.style.opacity = on ? "0" : "0.45";
      });
    });

    Object.keys(CONN).forEach(function (id) {
      CONN[id].forEach(function (ln) { ln.style.opacity = id === sel ? "0.95" : "0"; });
    });

    var txt;
    if (d.s && d.d) {
      txt = mob
        ? "1/" + (KB + d.s) + " + 1/" + (KB + d.d) + " = " + sc.toFixed(4) + " → 融合第 " + (FIDX[d.id] + 1) + "。"
        : "两项相加：1/" + (KB + d.s) + " + 1/" + (KB + d.d) + " = " + sc.toFixed(4) +
          " → 融合第 " + (FIDX[d.id] + 1) + "。";
    } else {
      var one = d.s || d.d;
      txt = mob
        ? "只加 1/" + (KB + one) + " 一项 → 融合第 " + (FIDX[d.id] + 1) + "；两路都在的 " + BOTH + " 篇在前面。"
        : "只加得起 1/" + (KB + one) + " 一项（" + (d.s ? "稠密" : "稀疏") + "未召回）→ 融合第 " +
          (FIDX[d.id] + 1) + "；两路都在的 " + BOTH + " 篇全排在它前面。";
    }
    if (annEl) annEl.textContent = txt;

    k.clearStats();
    k.addStat("已选", d.id + " · " + d.zh);
    k.addStat("稀疏", d.s ? "#" + d.s : "未召回");
    k.addStat("稠密", d.d ? "#" + d.d : "未召回");
    k.addStat("RRF 分", sc.toFixed(4));
    k.addStat("融合", "#" + (FIDX[d.id] + 1) + " / " + DOCS.length);
    k.addStat("两路都在", BOTH + " / " + DOCS.length + " 篇");
    k.addStat("融合前 3", FUSION.slice(0, 3).every(function (r) { return r.doc.s && r.doc.d; })
      ? "全为两路共有" : "含单路文档");
  }

  function draw() {
    mob = window.innerWidth <= 640;
    CHIP = {}; CONN = {}; annEl = null;

    var W = mob ? 360 : 720;
    var H = mob ? 524 : 444;
    var x1 = 10, x2 = mob ? 188 : 258, x3 = mob ? 10 : 506;
    var lw = mob ? 162 : 196, fw = mob ? 340 : 198;
    var rowY0 = mob ? 86 : 108, rowH = mob ? 28 : 42, chipH = mob ? 24 : 34;
    var fs = 11;
    var titleY = mob ? 18 : 26, subY = mob ? 34 : 47;
    var headY = mob ? 56 : 76, headSubY = mob ? 72 : 91, ruleY = mob ? 78 : 98;
    var fusHeadY = mob ? 300 : headY, fusSubY = mob ? 316 : headSubY, fusRuleY = mob ? 322 : ruleY;
    var fusY0 = mob ? 330 : rowY0, fusRowH = mob ? 24 : rowH, fusChipH = mob ? 20 : chipH;
    var annY = mob ? 509 : 424;

    var svg = k.svgBox("双路召回与 RRF 名次融合：同一篇文档在两路的名次不同，融合只把名次的倒数和相加");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label",
      "示意图：稀疏 BM25 名单、稠密向量名单、RRF 融合名单三处，按名次从上到下排列；" +
      "每一路只取前 5，未进前 5 的文档以棕色虚线框列在名单下方。" +
      "点选或 Tab 聚焦后按 Enter 选中一条文档，三处一起高亮并给出名次、融合分与融合名次。");

    /* 标题与查询 */
    svg.appendChild(T(x1, titleY, mob ? "两路名单不同名次，融合只加名次" : "双路召回：两路名单不同名次，融合只加名次",
      mob ? 16 : 18, { fill: "var(--ink)", "font-weight": 700 }));
    svg.appendChild(T(x1, subY,
      mob ? "查询「ERR-5021 重置凭据」· 示意语料"
        : "查询「ERR-5021 重置凭据」· 文档名与名次只用来演示机制，不是任何系统的检索结果",
      mob ? 10.5 : 11, { fill: "var(--ink-mute)" }));

    /* 三列表头：桌面三列并排，移动端融合列另起一段，所以 y 跟着列走 */
    [[x1, lw, "稀疏 BM25", mob ? "词面 · 取前 5（虚线 = 未召回）" : "词面命中 · 取前 5（虚线 = 未召回）", headY, headSubY, ruleY],
     [x2, lw, "稠密向量", mob ? "语义 · 取前 5（虚线 = 未召回）" : "语义相近 · 取前 5（虚线 = 未召回）", headY, headSubY, ruleY],
     [x3, fw, "RRF 融合（k=60）", "1/(60+名次) 相加 · 7 篇全排", fusHeadY, fusSubY, fusRuleY]
    ].forEach(function (c) {
      svg.appendChild(T(c[0], c[4], c[2], mob ? 11.5 : 12, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(c[0], c[5], c[3], mob ? 10 : 10, { fill: "var(--ink-mute)" }));
      svg.appendChild(L(c[0], c[6], c[0] + c[1], c[6], "var(--ink)", 1.1));
    });

    /* 两条召回路：前 5 有名次，其余以虚线框列在下面 */
    var laneS = DOCS.filter(function (d) { return d.s; }).sort(function (a, b) { return a.s - b.s; });
    var missS = DOCS.filter(function (d) { return !d.s; });
    var laneD = DOCS.filter(function (d) { return d.d; }).sort(function (a, b) { return a.d - b.d; });
    var missD = DOCS.filter(function (d) { return !d.d; });

    laneS.forEach(function (d, i) {
      svg.appendChild(addChip(d, "s", x1, lw, rowY0 + i * rowH, chipH, String(i + 1), false, 0, fs));
    });
    missS.forEach(function (d, i) {
      svg.appendChild(addChip(d, "s", x1, lw, rowY0 + (laneS.length + i) * rowH, chipH, "—", true, 0, fs));
    });
    laneD.forEach(function (d, i) {
      svg.appendChild(addChip(d, "d", x2, lw, rowY0 + i * rowH, chipH, String(i + 1), false, 0, fs));
    });
    missD.forEach(function (d, i) {
      svg.appendChild(addChip(d, "d", x2, lw, rowY0 + (laneD.length + i) * rowH, chipH, "—", true, 0, fs));
    });
    FUSION.forEach(function (row, i) {
      svg.appendChild(addChip(row.doc, "f", x3, fw, fusY0 + i * fusRowH, fusChipH, String(i + 1), false, row.sc, fs));
    });

    /* 桌面：从两路名单拉一条折线到融合列，选中的文档才亮 */
    if (!mob) {
      ["s", "d"].forEach(function (lane) {
        DOCS.forEach(function (d) {
          var rank = lane === "s" ? d.s : d.d;
          if (!rank) return;
          var sx = lane === "s" ? x1 + lw : x2 + lw;
          var sy = rowY0 + (rank - 1) * rowH + chipH / 2;
          var fy = fusY0 + FIDX[d.id] * fusRowH + fusChipH / 2;
          var vx = lane === "s" ? 228 : 470;
          var busY = lane === "s" ? 406 : 398;
          var dropX = lane === "s" ? 488 : 496;
          var pl = k.S("polyline", {
            points: sx + "," + sy + " " + vx + "," + sy + " " + vx + "," + busY + " " +
              dropX + "," + busY + " " + dropX + "," + fy + " " + (x3 - 3) + "," + fy,
            fill: "none", "stroke-width": 1.3, "stroke-linejoin": "round", "pointer-events": "none"
          });
          pl.style.stroke = BLUE;
          pl.style.opacity = "0";
          svg.appendChild(pl);
          (CONN[d.id] = CONN[d.id] || []).push(pl);
        });
      });
    }

    /* 一句随选中项重算的注解 */
    annEl = T(x1, annY, "", mob ? 10.5 : 11, { fill: "var(--ink)" });

    svg.appendChild(annEl);
    k.show(svg);
    k.note.textContent = "示意语料：7 篇文档、每一路只取前 5，文档名与名次只用来演示机制，不是任何系统的检索结果。" +
      "融合分 = 1/(60+稀疏名次) + 1/(60+稠密名次)，未召回的一路记 0；k=60 是图上标注的示意常数，答案只说它「常用几十量级」。" +
      "分数只由名次决定，不必把 BM25 分和余弦相似度归一化到同一尺度；代价是表达不了「某一路更重要」。" +
      "融合只负责别漏，排准留给后面的交叉编码器重排。";
    apply();
  }

  draw();
  var lastMob = mob;
  function syncBranch() {
    var m = window.innerWidth <= 640;
    if (m !== lastMob) { lastMob = m; draw(); }
  }
  window.addEventListener("resize", syncBranch);
  if (window.matchMedia) {
    var mq = window.matchMedia("(max-width: 640px)");
    if (mq.addEventListener) mq.addEventListener("change", syncBranch);
    else if (mq.addListener) mq.addListener(syncBranch);
  }
};
