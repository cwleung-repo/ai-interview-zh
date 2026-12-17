window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q11"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* 8 candidate logits, already sorted; schematic values for the demo only. */
  var TOK = ["的", "了", "是", "和", "在", "有", "不", "這"];
  var LOGIT = [3.0, 1.8, 1.0, 0.5, 0.0, -0.6, -1.3, -2.2];
  var N = TOK.length;
  var TEMPS = [0.6, 1.0, 1.8];
  var KT = 3, PP = 0.90, EPS = 1e-9;

  var RULES = ["greedy", "beam", "topk", "topp", "both"];
  var NAME = {
    greedy: "貪心",
    beam: "束搜尋 k=3",
    topk: "top-k=3",
    topp: "top-p=0.90",
    both: "top-k + top-p"
  };
  var CUTL = {
    greedy: "只留第 1 名",
    beam: "k=3 條序列 · 每步 ×3",
    topk: "k=3 固定",
    topp: "留到累積 ≥ p",
    both: "k=3 ∧ p，取交集"
  };

  var rule = "topp", ti = 1, sel = 0;
  var mob = window.innerWidth <= 640, lastMob = mob;
  var focusKey = null, pending = null;
  var brown = "var(--lab-brown-1, #8a5a2b)";

  function softmax(temp) {
    var mx = Math.max.apply(null, LOGIT), e = [], s = 0, i;
    for (i = 0; i < N; i++) { e[i] = Math.exp((LOGIT[i] - mx) / temp); s += e[i]; }
    for (i = 0; i < N; i++) e[i] = e[i] / s;
    return e;
  }
  function cumulate(p) {
    var c = [], s = 0, i;
    for (i = 0; i < N; i++) { s += p[i]; c[i] = s; }
    return c;
  }
  function keptBy(r, p) {
    var c = cumulate(p), kp = N, i;
    for (i = 0; i < N; i++) { if (c[i] >= PP - EPS) { kp = i + 1; break; } }
    if (r === "greedy") return 1;
    if (r === "beam") return KT;
    if (r === "topk") return KT;
    if (r === "topp") return kp;
    return Math.min(KT, kp);
  }
  function sampleDist(r, p, kn) {
    var q = [], s = 0, i;
    for (i = 0; i < kn; i++) s += p[i];
    for (i = 0; i < N; i++) q[i] = 0;
    if (r === "beam") {           /* search, not sampling: model distribution stays */
      for (i = 0; i < N; i++) q[i] = p[i];
      return q;
    }
    for (i = 0; i < kn; i++) q[i] = p[i] / s;
    return q;
  }
  function entropy(q) {
    var h = 0, i;
    for (i = 0; i < N; i++) { if (q[i] > 0) h -= q[i] * Math.log(q[i]); }
    return h;
  }
  function logitStr(i) { return (LOGIT[i] < 0 ? "−" : "") + Math.abs(LOGIT[i]).toFixed(1); }
  function pc(x) {
    var v = x * 100;
    return v.toFixed(v >= 10 ? 0 : 1) + "%";
  }
  function estW(s, size) {
    var w = 0, i;
    for (i = 0; i < s.length; i++) w += (s.charCodeAt(i) > 255 ? 1 : 0.62) * size;
    return w;
  }

  /* text helper: inline !important sizes survive the mobile CSS rule */
  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    return t;
  }

  function bind(node, key, act, arrow, dash, ring) {
    node.setAttribute("data-hit", key);
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.style.cursor = "pointer";
    var restStroke = node.style.getPropertyValue("stroke");
    var restWidth = node.style.getPropertyValue("stroke-width");
    var restDash = node.style.getPropertyValue("stroke-dasharray");
    node.addEventListener("click", function () { act(); pending = key; draw(); });
    node.addEventListener("keydown", function (e) {
      var kn = e.key;
      if (kn === "Enter" || kn === " " || kn === "Spacebar") {
        e.preventDefault(); act(); pending = key; draw();
      } else if (arrow && (kn === "ArrowRight" || kn === "ArrowLeft" || kn === "ArrowUp" || kn === "ArrowDown")) {
        e.preventDefault();
        arrow(kn === "ArrowRight" || kn === "ArrowDown" ? 1 : -1);
      }
    });
    node.addEventListener("focus", function () {
      focusKey = key;
      node.style.setProperty("stroke", ring || "var(--ink)");
      node.style.setProperty("stroke-width", "2.5");
      if (dash) node.style.setProperty("stroke-dasharray", "4 3");
    });
    node.addEventListener("blur", function () {
      if (!node.isConnected) return;
      if (focusKey === key) focusKey = null;
      if (restStroke) node.style.setProperty("stroke", restStroke); else node.style.removeProperty("stroke");
      if (restWidth) node.style.setProperty("stroke-width", restWidth); else node.style.removeProperty("stroke-width");
      if (restDash) node.style.setProperty("stroke-dasharray", restDash); else node.style.removeProperty("stroke-dasharray");
    });
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 442 : 400;
    var X0 = mob ? 34 : 56;
    var X1 = mob ? 344 : 696;
    var Y0 = mob ? 188 : 148;
    var Y1 = mob ? 360 : 330;

    var p = softmax(TEMPS[ti]);
    var kn = keptBy(rule, p);
    var q = sampleDist(rule, p, kn);
    var c = cumulate(p);
    var keptMass = 0, i;
    for (i = 0; i < kn; i++) keptMass += p[i];
    var cutMass = 1 - keptMass;
    var maxq = Math.max.apply(null, q);
    var ent = entropy(q);
    var xb = X0 + ((X1 - X0) / N) * kn;

    function y(v) { return Y1 - v * (Y1 - Y0); }

    var svg = k.svgBox("一步解碼：溫度改形，截斷切集合");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    var css = k.S("style", {});
    css.textContent = '[data-hit]:focus-visible{stroke:var(--ink)!important;stroke-width:2.5px!important}' +
      '[data-hit][data-active="1"]:focus-visible{stroke:var(--bg-surface)!important}' +
      '[data-hit][data-bar="1"]:focus-visible{stroke-dasharray:4 3!important}';
    svg.appendChild(css);

    /* title + what the encodings mean */
    svg.appendChild(T(16, mob ? 25 : 27, "一步解碼：溫度改形，截斷切集合", mob ? 16 : 18, {
      fill: "var(--ink)", "font-weight": 700
    }));
    if (mob) {
      svg.appendChild(T(15, 44, "柱高 = 單個 token 機率（logit 示意）", 11, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(15, 61, "折線 = 累積機率，虛線 = 保留邊界", 11, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(16, 47, "柱高 = 單個 token 機率（logit 為示意值）· 折線 = 累積機率 · 虛線 = 保留邊界", 11.5, {
        fill: "var(--ink-mute)"
      }));
    }

    /* rule chips */
    var chipFont = mob ? 11 : 11.5;
    var cw, cy, ch;
    function chip(x, y, w, h, label, active, key, act, arrow, aria) {
      var bg = k.S("rect", {
        x: x, y: y, width: w, height: h, rx: 5,
        fill: active ? "var(--blueprint)" : "transparent",
        stroke: active ? "var(--blueprint)" : "var(--rule-strong)",
        "stroke-width": 1
      });
      bg.setAttribute("aria-pressed", active ? "true" : "false");
      bg.setAttribute("aria-label", aria || label);
      if (active) bg.setAttribute("data-active", "1");
      bind(bg, key, act, arrow, false, active ? "var(--bg-surface)" : "var(--ink)");
      svg.appendChild(bg);
      svg.appendChild(T(x + w / 2, y + h / 2 + 4, label, chipFont, {
        "text-anchor": "middle",
        fill: active ? "var(--bg-surface, #fff)" : "var(--ink-soft)",
        "font-weight": active ? 700 : 400
      }));
    }

    if (mob) {
      cw = (W - 24 - 12) / 3;
      for (i = 0; i < RULES.length; i++) {
        cy = 70 + (i < 3 ? 0 : 30);
        (function (idx, x, yy) {
          chip(x, yy, cw, 26, NAME[RULES[idx]], rule === RULES[idx], "rule:" + idx,
            function () { rule = RULES[idx]; },
            function (dir) {
              var j = (idx + dir + RULES.length) % RULES.length;
              rule = RULES[j]; pending = "rule:" + j; draw();
            },
            "解碼規則：" + NAME[RULES[idx]]);
        })(i, 12 + (i % 3) * (cw + 6), cy);
      }
    } else {
      cw = (688 - 24) / 5;
      for (i = 0; i < RULES.length; i++) {
        (function (idx, x) {
          chip(x, 58, cw, 26, NAME[RULES[idx]], rule === RULES[idx], "rule:" + idx,
            function () { rule = RULES[idx]; },
            function (dir) {
              var j = (idx + dir + RULES.length) % RULES.length;
              rule = RULES[j]; pending = "rule:" + j; draw();
            },
            "解碼規則：" + NAME[RULES[idx]]);
        })(i, 16 + i * (cw + 6));
      }
    }

    /* temperature chips */
    var tlab = ["T=0.6 尖", "T=1.0", "T=1.8 平"];
    var tf = mob ? 10.5 : 11;
    function tempChip(x, y, w, h, idx) {
      var active = ti === idx;
      var bg = k.S("rect", {
        x: x, y: y, width: w, height: h, rx: 5,
        fill: active ? "var(--blueprint)" : "transparent",
        stroke: active ? "var(--blueprint)" : "var(--rule-strong)",
        "stroke-width": 1
      });
      bg.setAttribute("aria-pressed", active ? "true" : "false");
      bg.setAttribute("aria-label", "溫度 " + TEMPS[idx] + (idx === 0 ? "，分佈更尖" : idx === 2 ? "，分佈更平" : ""));
      if (active) bg.setAttribute("data-active", "1");
      bind(bg, "temp:" + idx,
        function () { ti = idx; },
        function (dir) {
          var j = (idx + dir + 3) % 3;
          ti = j; pending = "temp:" + j; draw();
        }, false, active ? "var(--bg-surface)" : "var(--ink)");
      svg.appendChild(bg);
      svg.appendChild(T(x + w / 2, y + h / 2 + 3.8, tlab[idx], tf, {
        "text-anchor": "middle",
        fill: active ? "var(--bg-surface, #fff)" : "var(--ink-soft)",
        "font-weight": active ? 700 : 400
      }));
    }
    if (mob) {
      svg.appendChild(T(12, 149, "溫度", 11, { fill: "var(--ink-soft)" }));
      for (i = 0; i < 3; i++) tempChip(54 + i * 100, 134, 92, 24, i);
    } else {
      svg.appendChild(T(16, 107, "溫度", 11.5, { fill: "var(--ink-soft)" }));
      for (i = 0; i < 3; i++) tempChip(60 + i * 120, 90, 112, 24, i);
      svg.appendChild(T(424, 107, "T<1 更尖 · T>1 更平", 11, { fill: "var(--ink-mute)" }));
    }

    /* kept region shade */
    svg.appendChild(k.S("rect", {
      x: X0, y: Y0, width: Math.max(0, xb - X0), height: Y1 - Y0,
      fill: "var(--blueprint)", "fill-opacity": 0.06
    }));

    /* grid + tick labels */
    for (i = 0; i <= 4; i++) {
      var gv = i / 4;
      svg.appendChild(k.S("line", { x1: X0, y1: y(gv), x2: X1, y2: y(gv), stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(T(X0 - (mob ? 4 : 5), y(gv) + 3.5, (gv === 1 ? "100" : String(gv * 100)) + "%", 10, {
        "text-anchor": "end", fill: "var(--ink-mute)"
      }));
    }
    svg.appendChild(k.S("line", { x1: X0, y1: Y0, x2: X0, y2: Y1, stroke: "var(--ink)", "stroke-width": 1 }));
    svg.appendChild(k.S("line", { x1: X0, y1: Y1, x2: X1, y2: Y1, stroke: "var(--ink)", "stroke-width": 1 }));

    /* cumulative probability line */
    var pts = [X0 + "," + y(0)];
    for (i = 0; i < N; i++) pts.push((X0 + ((X1 - X0) / N) * (i + 0.5)) + "," + y(c[i]));
    pts.push(X1 + "," + y(1));
    svg.appendChild(k.S("polyline", {
      points: pts.join(" "), fill: "none", stroke: "var(--ink-soft)", "stroke-width": 1.6
    }));
    for (i = 0; i < N; i++) {
      svg.appendChild(k.S("circle", {
        cx: X0 + ((X1 - X0) / N) * (i + 0.5), cy: y(c[i]), r: 1.8,
        fill: "var(--bg-surface)", stroke: "var(--ink-soft)", "stroke-width": 1
      }));
    }

    /* bars: solid = kept, dashed grey = cut */
    var slot = (X1 - X0) / N;
    var barW = mob ? 22 : 44;
    for (i = 0; i < N; i++) {
      var cx = X0 + slot * (i + 0.5);
      var ph = Math.max(1.4, p[i] * (Y1 - Y0));
      var by = Y1 - ph;
      var isKept = i < kn;
      var ba = {
        x: cx - barW / 2, y: by, width: barW, height: ph,
        fill: isKept ? "var(--blueprint)" : "var(--ink-mute)",
        "fill-opacity": isKept ? 0.92 : 0.28
      };
      if (!isKept) {
        ba.stroke = "var(--rule-strong)";
        ba["stroke-width"] = 1;
        ba["stroke-dasharray"] = "3 3";
      }
      if (i === sel) {
        ba.stroke = brown;
        ba["stroke-width"] = 2.5;
        delete ba["stroke-dasharray"];
      }
      svg.appendChild(k.S("rect", ba));

      svg.appendChild(T(cx, Y1 + 16, TOK[i], mob ? 12 : 13, {
        "text-anchor": "middle",
        fill: i === sel ? brown : "var(--ink)",
        "font-weight": i === sel ? 700 : 400
      }));
      svg.appendChild(T(cx, Y1 + 31, logitStr(i), 10, {
        "text-anchor": "middle", fill: "var(--ink-mute)"
      }));
      svg.appendChild(T(cx, Y1 + 46, pc(p[i]), 10.5, {
        "text-anchor": "middle",
        fill: isKept ? "var(--ink)" : "var(--ink-mute)"
      }));
      if (i === sel) {
        svg.appendChild(k.S("line", {
          x1: cx - 7, y1: Y1 + 20, x2: cx + 7, y2: Y1 + 20,
          stroke: brown, "stroke-width": 2
        }));
      }
    }

    /* thresholds */
    if (rule === "topp" || rule === "both") {
      var yp = y(PP);
      svg.appendChild(k.S("line", {
        x1: X0, y1: yp, x2: X1, y2: yp,
        stroke: brown, "stroke-width": 1.4, "stroke-dasharray": "5 4"
      }));
      svg.appendChild(T(X0 + 2, yp - 5, "p = 0.90", 10, { fill: brown }));
    }
    svg.appendChild(k.S("line", {
      x1: xb, y1: Y0, x2: xb, y2: Y1,
      stroke: brown, "stroke-width": 1.4, "stroke-dasharray": "5 4"
    }));
    var lab = CUTL[rule], lsz = mob ? 10.5 : 11;
    var lx = xb + 4, anchor = "start";
    if (lx + estW(lab, lsz) > X1) { lx = xb - 4; anchor = "end"; }
    svg.appendChild(T(lx, Y0 - 6, lab, lsz, {
      "text-anchor": anchor, fill: brown, "font-weight": 600
    }));

    /* legend */
    var ly = Y1 + (mob ? 66 : 61);
    svg.appendChild(k.S("rect", { x: X0, y: ly - 7, width: 9, height: 9, fill: "var(--blueprint)", "fill-opacity": 0.92 }));
    svg.appendChild(T(X0 + 14, ly, "保留", 10, { fill: "var(--ink-soft)" }));
    svg.appendChild(k.S("rect", {
      x: X0 + 56, y: ly - 7, width: 9, height: 9, fill: "var(--ink-mute)", "fill-opacity": 0.28,
      stroke: "var(--rule-strong)", "stroke-width": 1, "stroke-dasharray": "3 3"
    }));
    svg.appendChild(T(X0 + 69, ly, "截斷", 10, { fill: "var(--ink-soft)" }));
    svg.appendChild(k.S("line", { x1: X0 + 112, y1: ly - 2.5, x2: X0 + 130, y2: ly - 2.5, stroke: "var(--ink-soft)", "stroke-width": 1.6 }));
    svg.appendChild(T(X0 + 135, ly, "累積機率", 10, { fill: "var(--ink-soft)" }));

    /* per-bar hit targets (last, so they sit on top) */
    for (i = 0; i < N; i++) {
      (function (idx) {
        var h = k.S("rect", {
          x: X0 + slot * idx, y: Y0 - 4, width: slot, height: Y1 - Y0 + 8,
          fill: "transparent", stroke: "none"
        });
        bind(h, "bar:" + idx,
          function () { sel = idx; },
          function (dir) {
            sel = (idx + dir + N) % N;
            pending = "bar:" + sel; draw();
          }, true);
        h.setAttribute("data-bar", "1");
        h.setAttribute("aria-pressed", idx === sel ? "true" : "false");
        h.setAttribute("aria-label",
          "第 " + (idx + 1) + " 個候選「" + TOK[idx] + "」，logit " + logitStr(idx) +
          "，機率 " + (p[idx] * 100).toFixed(1) + "%，" + (idx < kn ? "保留" : "已截斷"));
        svg.appendChild(h);
      })(i);
    }

    k.show(svg);

    if (pending) {
      var want = pending;
      pending = null;
      var target = svg.querySelector('[data-hit="' + want + '"]');
      if (target) {
        try { target.focus({ preventScroll: true }); } catch (e1) { try { target.focus(); } catch (e2) { /* noop */ } }
        focusKey = want;
      }
    }

    k.clearStats();
    k.addStat("保留", kn + "/" + N);
    k.addStat("截掉機率質量", (cutMass * 100).toFixed(1) + "%");
    k.addStat(rule === "beam" ? "最高 token p" : "歸一化後最大份額", (maxq * 100).toFixed(1) + "%");
    k.addStat(rule === "beam" ? "模型熵" : "取樣熵", ent.toFixed(2) + " nats");
    k.addStat("選中「" + TOK[sel] + "」",
      "logit " + logitStr(sel) + " · p " + (p[sel] * 100).toFixed(1) + "%" + (sel < kn ? " · 保留" : " · 截斷"));
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點規則或溫度切換；點任一根柱子，看該 token 是被留下，還是被截掉。";
  k.note.textContent = "8 個 logit 為示意值（3.0 / 1.8 / 1.0 / 0.5 / 0 / −0.6 / −1.3 / −2.2），機率 = softmax(logit/T)，累積、保留集合、歸一化份額與熵都由這些常數即時算出。截斷只改取樣分佈：留下的重新歸一化到 100%；貪心與束搜尋不取樣——貪心只留第 1 名，束搜尋第一步保留前 3 條、之後按整句機率擴充套件，成本 ×3。切換三檔溫度對比：top-p 的集合跟著分佈走，top-k 恆為 3——平坦時它砍掉更多機率質量，尖銳時它多留低機率 token。失效面由此而來：貪心只剩一條，確定但容易復讀；束搜尋最佳化整句機率，開放對話容易平淡。";

  draw();

  function relayout() {
    var now = window.innerWidth <= 640;
    if (now !== lastMob) {
      lastMob = now;
      pending = null;
      draw();
    }
  }
  window.addEventListener("resize", relayout);
  if (window.ResizeObserver) {
    new window.ResizeObserver(relayout).observe(k.stage);
  }
};
