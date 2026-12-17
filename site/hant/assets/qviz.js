/* Per-question mechanism labs. Every figure is computed from its own controls. */
(function () {
  "use strict";
  var host = document.querySelector(".qviz");
  if (!host) return;
  var stage = host.querySelector(".qviz-stage");
  var ctrls = host.querySelector(".qviz-controls");
  var stats = host.querySelector(".qviz-stats");
  var note = host.querySelector(".qviz-note");
  stats.setAttribute("role", "status"); stats.setAttribute("aria-live", "polite"); stats.setAttribute("aria-atomic", "true");
  var kind = host.getAttribute("data-kind") || "attention";
  var W = window.innerWidth <= 640 ? 400 : 600, H = 300;

  function E(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function S(tag, attrs) {
    var n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if ((k === "fill" || k === "stroke") && String(v).indexOf("var(") === 0) n.style[k] = v;
      else n.setAttribute(k, v);
    });
    return n;
  }
  function text(x, y, s, o) {
    var t = S("text", Object.assign({ x: x, y: y, fill: "var(--ink-mute)", "font-size": 11 }, o || {}));
    t.textContent = s;
    return t;
  }
  function svgBox(label) {
    var svg = S("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": label });
    var title = S("title", {}); title.textContent = label; svg.appendChild(title);
    return svg;
  }
  function separateSvg(svg) {
    var nodes = Array.prototype.slice.call(svg.querySelectorAll("text"));
    nodes.forEach(function (t) {
      if (t.nextSibling) t.parentNode.insertBefore(document.createTextNode("\n"), t.nextSibling);
      else t.parentNode.appendChild(document.createTextNode("\n"));
    });
    var title = svg.querySelector("title");
    if (title && title.nextSibling) title.parentNode.insertBefore(document.createTextNode("\n"), title.nextSibling);
  }
  function show(svg) { separateSvg(svg); stage.innerHTML = ""; stage.appendChild(svg); }
  function clearStats() { stats.innerHTML = ""; }
  function addStat(name, value) {
    if (stats.children.length && stats.lastElementChild) stats.lastElementChild.appendChild(document.createTextNode(" "));
    var d = E("span");
    d.appendChild(E("span", "", name + " "));
    d.appendChild(E("b", "", value));
    stats.appendChild(d);
  }
  function slider(name, min, max, val, step, fmt) {
    var l = E("label", "qviz-ctl-seg");
    l.appendChild(E("span", "", name));
    var i = E("input"); i.type = "range"; i.min = min; i.max = max; i.step = step || 1; i.value = val;
    i.style.display = "none"; i.setAttribute("aria-hidden", "true");
    var o = E("output", "", fmt(val));
    o.setAttribute("aria-live", "off");
    var vals = [min, min + (max - min) / 3, min + 2 * (max - min) / 3, max, val].map(function (v) {
      var n = Math.round(v / (step || 1)) * (step || 1);
      return Math.max(min, Math.min(max, n));
    }).filter(function (v, idx, arr) { return arr.indexOf(v) === idx; }).sort(function (a, b) { return a - b; });
    var seg = E("div", "qviz-seg");
    vals.forEach(function (v) {
      var b = E("button", "", fmt(v)); b.type = "button";
      if (Math.abs(v - val) < 1e-9) b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", function () {
        i.value = v; o.textContent = fmt(v);
        seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        i.dispatchEvent(new Event("input", { bubbles: true }));
      });
      seg.appendChild(b);
    });
    l.appendChild(seg); l.appendChild(o); l.appendChild(i);
    ctrls.appendChild(l); ctrls.appendChild(document.createTextNode(" "));
    return { input: i, out: o, get value() { return parseFloat(i.value); },
      on: function (fn) { i.addEventListener("input", function () { o.textContent = fmt(parseFloat(i.value)); fn(); }); } };
  }
  function check(name, on) {
    var l = E("label"); var i = E("input"); i.type = "checkbox"; i.checked = on;
    l.appendChild(i); l.appendChild(E("span", "", name)); ctrls.appendChild(l); ctrls.appendChild(document.createTextNode(" "));
    return { input: i, get value() { return i.checked; },
      on: function (fn) { i.addEventListener("change", fn); } };
  }
  function fmt(n, d) { return Number(n).toFixed(d == null ? 0 : d); }
  function near(xs, v) {
    var bi = 0, bd = Infinity;
    xs.forEach(function (x, i) { var d = Math.abs(x - v); if (d < bd) { bd = d; bi = i; } });
    return bi;
  }

  function lineChart(xs, ys, xlab, ylab, current, fmtY) {
    var ml = 76, mr = 16, mt = 30, mb = 36;
    var maxY = Math.max.apply(null, ys.concat([1])) * 1.08;
    if (/機率|recall|準確率|攔截|%/.test(ylab) && maxY > 1 && maxY <= 1.2) maxY = 1.0;
    var minY = 0;
    var x = function (i) { return ml + (i / Math.max(1, xs.length - 1)) * (W - ml - mr); };
    var y = function (v) { return H - mb - ((v - minY) / (maxY - minY)) * (H - mt - mb); };
    var svg = svgBox(ylab + " 隨 " + xlab + " 變化");
    for (var g = 0; g <= 4; g++) {
      var gv = minY + (maxY - minY) * g / 4;
      svg.appendChild(S("line", { x1: ml, y1: y(gv), x2: W - mr, y2: y(gv), stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(text(ml - 8, y(gv) + 4, fmtY ? fmtY(gv) : fmt(gv, 1), { "text-anchor": "end" }));
    }
    var pts = ys.map(function (v, i) { return x(i) + "," + y(v); }).join(" ");
    svg.appendChild(S("polyline", { points: pts, fill: "none", stroke: "var(--blueprint)", "stroke-width": 2.5 }));
    if (current != null && current >= 0 && current < xs.length) {
      svg.appendChild(S("circle", { cx: x(current), cy: y(ys[current]), r: 5, fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)" }));
    }
    svg.appendChild(S("line", { x1: ml, y1: H - mb, x2: W - mr, y2: H - mb, stroke: "var(--ink)" }));
    svg.appendChild(text(ml, H - 12, xlab));
    svg.appendChild(text(ml, 22, ylab));
    show(svg);
  }

  function barsChart(labels, vals, lab, fmtV, active) {
    var ml = 8, labelW = 150, right = 48, rowH = Math.min(38, (H - 20) / labels.length);
    var max = Math.max.apply(null, vals.concat([1]));
    var svg = svgBox(lab);
    labels.forEach(function (name, i) {
      var y = 10 + i * rowH;
      svg.appendChild(text(ml, y + 18, name + " ", { "font-size": 12, fill: "var(--ink)" }));

      svg.appendChild(S("rect", { x: labelW, y: y + 5, width: W - labelW - right, height: 22, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      svg.appendChild(S("rect", { x: labelW, y: y + 5, width: Math.max(2, (W - labelW - right) * vals[i] / max), height: 22,
        fill: (active != null ? (i === active ? "var(--lab-brown-1, #8a5a2b)" : (i % 2 ? "var(--bg-surface)" : "var(--blueprint)")) : (i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)")) }));
      svg.appendChild(text(W - 8, y + 21, fmtV ? fmtV(vals[i]) : vals[i], { "text-anchor": "end", "font-size": 11 }));
    });
    show(svg);
  }

  /* ------------------------------------------------------------- attention */
  function attention() {
    var TOK = ["貓", "坐", "在", "墊子", "上", "因為", "它", "很", "累"];
    var DMAX = 128, selected = 4;
    var d = 64, temp = 1, scaled = true, causal = true;
    var ds = slider("d_k", 8, 128, 64, 8, function (v) { return v; });
    var ts = slider("溫度 T", 0.1, 2, 1, 0.05, function (v) { return v.toFixed(2); });
    var sc = check("縮放 1/√d_k", true);
    var ca = check("因果掩碼", true);
    var sel = E("select");
    sel.setAttribute("aria-label", "選中行");
    TOK.forEach(function (tok, i) {
      var o = E("option", "", (i + 1) + " · " + tok); o.value = i;
      if (i === selected) o.selected = true;
      sel.appendChild(o);
    });
    var selLabel = E("label");
    selLabel.appendChild(E("span", "", "選中行"));
    selLabel.appendChild(document.createTextNode(" "));
    selLabel.appendChild(sel);
    ctrls.appendChild(selLabel); ctrls.appendChild(document.createTextNode(" "));
    ds.on(draw); ts.on(draw); sc.on(draw); ca.on(draw);
    sel.addEventListener("change", function () { selected = +sel.value; draw(); });

    function rng(seed) {
      var s = seed >>> 0;
      return function () {
        s = (s * 1664525 + 1013904223) >>> 0;
        return (s / 4294967296) * 2 - 1;
      };
    }
    var Q = TOK.map(function (_, i) { var r = rng(i * 131 + 7); return Array.from({ length: DMAX }, r); });
    var K = TOK.map(function (_, j) { var r = rng(j * 197 + 11); return Array.from({ length: DMAX }, r); });

    function compute() {
      var f = scaled ? Math.sqrt(d) : 1;
      return TOK.map(function (_, i) {
        var logits = [], masked = [];
        for (var j = 0; j < TOK.length; j++) {
          if (causal && j > i) { logits.push(null); masked.push(true); continue; }
          var s = 0;
          for (var k = 0; k < d; k++) s += Q[i][k] * K[j][k];
          logits.push(s / f / temp); masked.push(false);
        }
        var max = -Infinity;
        logits.forEach(function (v) { if (v !== null && v > max) max = v; });
        var sum = 0, ex = [];
        logits.forEach(function (v) { if (v === null) { ex.push(0); return; } var e = Math.exp(v - max); ex.push(e); sum += e; });
        return { p: ex.map(function (e) { return sum ? e / sum : 0; }), masked: masked, logits: logits };
      });
    }

    function draw() {
      d = ds.value; temp = ts.value; scaled = sc.value; causal = ca.value;
      var rows = compute();
      var html = '<div class="att-row"><div class="att-rowlabel" style="visibility:hidden">·</div>';
      TOK.forEach(function (t) { html += '<div class="att-head">' + t + '</div>'; });
      html += '</div>';
      rows.forEach(function (row, i) {
        html += '<div class="att-row' + (i === selected ? ' sel-row' : '') + '"><div class="att-rowlabel">' + TOK[i] + '</div>';
        row.p.forEach(function (p, j) {
          if (row.masked[j]) {
            html += '<div class="att-cell masked" data-row="' + i + '" title="被掩碼"></div>';
          } else {
            html += '<div class="att-cell on" data-row="' + i + '" style="background:rgba(53,83,255,' + (0.08 + p * 0.92).toFixed(3) + ')" title="' + TOK[i] + ' → ' + TOK[j] + ': ' + (p * 100).toFixed(1) + '%"></div>';
          }
        });
        html += '</div>';
      });
      var grid = E("div", "att-grid"); grid.innerHTML = html;
      grid.setAttribute("role", "img");
      grid.setAttribute("aria-label", "9×9 注意力權重矩陣，選中行 " + TOK[selected]);
      var bars = E("div", "att-bars");
      var row = rows[selected];
      var visible = row.p.filter(function (p, j) { return !row.masked[j]; });
      var maxP = Math.max.apply(null, visible);
      bars.innerHTML = TOK.map(function (name, j) {
        var p = row.p[j], isMask = row.masked[j];
        var w = isMask ? 0 : (p / maxP) * 100;
        return '<div class="lab-bar-row"><span>' + name + '</span><div class="lab-bar thin"><i class="' + (isMask ? 'seg-c' : 'seg-a') + '" style="width:' + w + '%;' + (isMask ? 'opacity:.18;' : '') + '"></i></div><span>' + (isMask ? '掩碼' : (p * 100).toFixed(1) + '%') + '</span></div>';
      }).join("");
      stage.innerHTML = "";
      var wrap = E("div", "qviz-att");
      wrap.appendChild(grid); wrap.appendChild(bars); stage.appendChild(wrap);
      grid.addEventListener("click", function (e) {
        var cell = e.target.closest ? e.target.closest(".att-cell") : null;
        if (!cell) return;
        var r = +cell.getAttribute("data-row");
        if (!isNaN(r)) { selected = r; sel.value = String(r); draw(); }
      });
      var ent = -visible.reduce(function (a, p) { return a + (p > 0 ? p * Math.log(p) : 0); }, 0);
      var mean = 0, m2 = 0, cnt = 0;
      row.logits.forEach(function (v) { if (v !== null) { mean += v; m2 += v * v; cnt++; } });
      mean /= cnt; var sigma = Math.sqrt(m2 / cnt - mean * mean);
      clearStats();
      addStat("選中行", TOK[selected]);
      addStat("最大權重", (maxP * 100).toFixed(1) + "%");
      addStat("行熵", ent.toFixed(2) + " nats");
      addStat("有效鍵", Math.exp(ent).toFixed(1));
      addStat("logit σ", (isFinite(sigma) ? sigma : 0).toFixed(2));
      note.textContent = "Q/K 是固定種子的合成向量，只呈現分佈形狀；1/√d_k 讓 logit 方差與 d 解耦，溫度控制尖銳度。";
    }
    draw();
  }


  /* -------------------------------------------------------------------- KV */
  function kv() {
    var ctx = 8, batch = 8;
    var c = slider("上下文 k", 4, 128, 8, 4, function (v) { return v + "k"; });
    var b = slider("併發 batch", 1, 64, 8, 1, function (v) { return v; });
    c.on(draw); b.on(draw);
    function draw() {
      ctx = c.value; batch = b.value;
      var bpt = 2 * 32 * 8 * 128 * 2; // Llama-3-8B style: 2*L*H*head_dim*2 bytes
      var xs = [4, 8, 16, 32, 64, 128];
      var ys = xs.map(function (k) { return bpt * k * 1000 * batch / 1e9; });
      var cur = near(xs, ctx);
      lineChart(xs, ys, "上下文長度（k tokens）", "KV 視訊記憶體（GB）", Math.max(0, cur), function (v) { return fmt(v, 0); });
      clearStats();
      addStat("每 token", fmt(bpt / 1024, 0) + " KB");
      addStat("單請求", fmt(bpt * ctx * 1000 / 1e9, 1) + " GB");
      addStat("batch 合計", fmt(ys[Math.max(0, cur)], 1) + " GB");
      note.textContent = "按 32 層、8 個 KV 頭、head_dim=128、fp16 計算；GQA 的 KV 頭數比 Q 少，所以快取小。";
    }
    draw();
  }

  /* --------------------------------------------------------------- roofline */
  function roofline() {
    var batch = 8, ctx = 8;
    var b = slider("batch", 1, 128, 8, 1, function (v) { return v; });
    var s = slider("上下文 k", 1, 32, 8, 1, function (v) { return v + "k"; });
    b.on(draw); s.on(draw);
    function draw() {
      batch = b.value; ctx = s.value;
      var xs = [1, 2, 4, 8, 16, 32, 64, 128];
      function tok(bb) {
        var weight = 70e9 * 2, kv = 2 * 80 * 8 * 128 * 2 * ctx * 1000 * bb;
        var bytes = weight + kv, flops = 2 * 70e9 * bb;
        var t = Math.max(bytes / 3.35e12, flops / 989e12);
        return bb / t;
      }
      var ys = xs.map(tok);
      var idx = near(xs, batch);
      lineChart(xs, ys, "batch", "tokens/s", Math.max(0, idx), function (v) { return fmt(v / 1000, 1) + "k"; });
      clearStats();
      var curBytes = 70e9 * 2 + 2 * 80 * 8 * 128 * 2 * ctx * 1000 * batch;
      var curFlops = 2 * 70e9 * batch;
      var bound = curBytes / 3.35e12 > curFlops / 989e12 ? "頻寬" : "算力";
      addStat("當前", fmt(tok(batch) / 1000, 2) + "k tok/s");
      addStat("主導", bound);
      note.textContent = "70B、H100（3.35 TB/s、989 TFLOPS bf16）；取記憶體時間與算力時間的較大者。";
    }
    draw();
  }

  /* --------------------------------------------------------------- sampling */
  function sampling() {
    var temp = 0.7, topP = 0.9, topK = 8;
    var t = slider("溫度", 0.1, 2, 0.7, 0.1, function (v) { return v.toFixed(1); });
    var p = slider("top-p", 0.5, 1, 0.9, 0.01, function (v) { return v; });
    var k = slider("top-k", 1, 8, 8, 1, function (v) { return v; });
    t.on(draw); p.on(draw); k.on(draw);
    var logits = [3.2, 2.8, 2.1, 1.5, 1.0, 0.4, -0.2, -1.0];
    function draw() {
      temp = t.value; topP = p.value; topK = k.value;
      var exps = logits.map(function (z) { return Math.exp(z / temp); });
      var sum = exps.reduce(function (a, b) { return a + b; }, 0);
      var probs = exps.map(function (e) { return e / sum; });
      var sorted = probs.map(function (v, i) { return { v: v, i: i }; }).sort(function (a, b) { return b.v - a.v; });
      var cum = 0, keep = {};
      sorted.forEach(function (x, idx) { if (idx < topK && cum < topP) { keep[x.i] = true; cum += x.v; } });
      var labels = probs.map(function (_, i) { return "token " + (i + 1); });
      var shown = probs.map(function (v, i) { return keep[i] ? v : 0; });
      barsChart(labels, shown, "溫度 " + temp.toFixed(1) + "、top-p " + topP + " 下的取樣分佈；0 = 被截斷", function (v) { return (v * 100).toFixed(1) + "%"; });
      clearStats();
      addStat("保留 token", Object.keys(keep).length + "/" + probs.length);
      addStat("截斷品質", (sorted.reduce(function (a, x) { return keep[x.i] ? a + x.v : a; }, 0) * 100).toFixed(1) + "%");
      note.textContent = "logits 固定為 8 個示例 token；溫度改變 softmax 銳度，top-p 砍掉累積機率尾部。";
    }
    draw();
  }

  /* -------------------------------------------------------------- retrieval */
  function retrieval() {
    var k = 5, hybrid = false, acl = true;
    var s = slider("top-k", 1, 20, 5, 1, function (v) { return v; });
    var h = check("混合檢索", false);
    var a = check("ACL 前置過濾", true);
    s.on(draw); h.on(draw); a.on(draw);
    function draw() {
      k = s.value; hybrid = h.value; acl = a.value;
      var r = hybrid ? 0.78 : 0.58;
      if (acl) r = r * 0.85;
      var ks = Array.from({ length: 20 }, function (_, i) { return i + 1; });
      var ys = ks.map(function (n) { return 1 - Math.pow(1 - r, n); });
      lineChart(ks, ys, "k", "recall@k", k - 1, function (v) { return (v * 100).toFixed(0) + "%"; });
      clearStats();
      addStat("recall@" + k, (ys[k - 1] * 100).toFixed(1) + "%");
      addStat("單條命中率", (r * 100).toFixed(0) + "%");
      addStat("ACL", acl ? "檢索前過濾" : "未過濾（有越權風險）");
      note.textContent = "這是 recall@k 的上界模型：1-(1-r)^k；ACL 前置過濾會降低可見召回，但未過濾時越權片段可能進入上下文。";
    }
    draw();
  }

  /* ------------------------------------------------------------------ agent */
  function agent() {
    var useRetrieval = true, useTool = true, useVerify = true, budget = 8;
    var c1 = check("檢索", true), c2 = check("工具", true), c3 = check("校驗", true);
    var bu = slider("步數預算", 2, 10, 8, 1, function (v) { return v; });
    c1.on(draw); c2.on(draw); c3.on(draw); bu.on(draw);
    function draw() {
      useRetrieval = c1.value; useTool = c2.value; useVerify = c3.value; budget = bu.value;
      var stages = [
        { n: "請求", ms: 20, ok: true },
        { n: "檢索", ms: 180, ok: useRetrieval },
        { n: "模型", ms: 420, ok: true },
        { n: "工具", ms: useTool ? 260 : 0, ok: useTool },
        { n: "校驗", ms: useVerify ? 60 : 0, ok: useVerify },
        { n: "輸出", ms: 10, ok: true }
      ];
      var success = 0.95 * (useRetrieval ? 0.9 : 0.55) * (useTool ? 0.95 : 1) * (useVerify ? 0.98 : 1);
      if (budget < stages.length) success = 0;
      var latency = stages.reduce(function (a, s2) { return a + s2.ms; }, 0);
      var W = 600, H = 300, x0 = 62, x1 = 540, yBar = 74, axMax = Math.max(1000, Math.ceil(latency / 100) * 100);
      var sx = function (v) { return x0 + Math.min(v, axMax) / axMax * (x1 - x0); };
      var title = "六階段 " + latency + " ms · 成功率 " + (success * 100).toFixed(0) + "%" + (budget < stages.length ? " · 預算不足，直接失敗" : "");
      var svg = svgBox(title);
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.appendChild(text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
      svg.appendChild(text(8, 42, "階段延遲堆疊（ms）；關掉的階段留空，不是 0ms 的幻覺", { "font-size": 11, fill: "var(--ink-mute)" }));
      [0, 500, 1000].forEach(function (t) {
        var x = sx(t);
        svg.appendChild(S("line", { x1: x, y1: yBar - 8, x2: x, y2: yBar + 34, stroke: "var(--rule-soft)", "stroke-width": 1 }));
        svg.appendChild(S("line", { x1: x, y1: yBar + 34, x2: x, y2: yBar + 39, stroke: "var(--ink)", "stroke-width": 1 }));
        svg.appendChild(text(x, yBar + 53, t + " ms", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
      });
      var acc = x0;
      stages.forEach(function (st) {
        var w = Math.max(0, sx(acc + st.ms) - sx(acc));
        if (st.ms > 0) {
          svg.appendChild(S("rect", { x: sx(acc), y: yBar, width: Math.max(1, w), height: 22, fill: st.ok ? "var(--blueprint)" : "var(--wrong,#b0344d)", opacity: st.ok ? .9 : .35 }));
          if (w > 26) svg.appendChild(text(sx(acc) + w / 2, yBar + 15, st.n, { "text-anchor": "middle", "font-size": 9, "fill": "#fff" }));
        } else if (!st.ok) {
          svg.appendChild(text(sx(acc) + 4, yBar - 4, st.n + " 關", { "font-size": 9, fill: "var(--wrong,#b0344d)" }));
        }
        acc += st.ms;
      });
      svg.appendChild(S("line", { x1: x0, y1: yBar + 34, x2: x1, y2: yBar + 34, stroke: "var(--ink)", "stroke-width": 1.2 }));
      svg.appendChild(text(8, yBar + 72, "階段", { "font-size": 10, fill: "var(--ink-mute)" }));

      var successY = 190;
      [0, 50, 100].forEach(function (t) {
        var x = sx(t * axMax / 100);
        svg.appendChild(S("line", { x1: x, y1: successY - 8, x2: x, y2: successY + 24, stroke: "var(--rule-soft)", "stroke-width": 1 }));
        svg.appendChild(text(x, successY + 38, t + "%", { "text-anchor": "middle", "font-size": 9, fill: "var(--ink-mute)" }));
      });
      svg.appendChild(S("rect", { x: x0, y: successY, width: Math.max(2, success * (x1 - x0)), height: 18, fill: success < .6 ? "var(--wrong,#b0344d)" : "var(--blueprint)" }));
      svg.appendChild(text(8, successY + 14, "成功率", { "font-size": 10, fill: "var(--ink)" }));
      var bad = !useRetrieval ? "檢索" : (!useVerify ? "校驗" : (!useTool ? "工具" : ""));
      if (bad) svg.appendChild(text(x1 - 4, successY - 10, bad + " 關：成功率 " + (success * 100).toFixed(0) + "%", { "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));
      svg.appendChild(text(8, 280, "六階段串聯：延遲相加，成功率相乘；關掉一層看它保護了什麼。", { "font-size": 10, fill: "var(--ink-mute)" }));
      show(svg);
      clearStats();
      addStat("總延遲", latency + " ms");
      addStat("成功率", (success * 100).toFixed(0) + "%");
      addStat("階段", (stages.filter(function (s2) { return s2.ok; }).length) + " / 6");
      addStat("預算", budget + " 步");
      note.textContent = "階段延遲按示意值堆疊；關掉檢索/校驗/工具會改變成功率，預算小於階段數時直接失敗。";
    }
    draw();
  }

  function grpo() {
    var G = 8, pass = 0.5, useStd = true, seed = 20261215;
    var g = slider("組大小 G", 2, 16, 8, 1, function (v) { return v; });
    var p = slider("透過率", 0, 100, 50, 1, function (v) { return v + "%"; });
    var c = check("除以 std", true);
    var re = E("button", "btn", "重新取樣"); re.type = "button"; ctrls.appendChild(re);
    g.on(draw); p.on(draw); c.on(draw); re.addEventListener("click", function () { seed = (seed + 7919) >>> 0; draw(); });
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    function draw() {
      G = g.value; pass = p.value / 100; useStd = c.value;
      var rewards = [];
      for (var i = 0; i < G; i++) rewards.push(rnd() < pass ? 1 : 0);
      var mean = rewards.reduce(function (a, b) { return a + b; }, 0) / G;
      var sd = Math.sqrt(rewards.reduce(function (a, x) { return a + (x - mean) * (x - mean); }, 0) / G);
      var adv = rewards.map(function (x) { return useStd ? (sd ? (x - mean) / sd : 0) : x - mean; });
      var W2 = W, pad = 42, bw = Math.min(34, (W2 - 2 * pad) / G - 5), gap = ((W2 - 2 * pad) - bw * G) / Math.max(1, G - 1);
      var svg = svgBox("GRPO 組內獎勵與優勢，G=" + G);
      rewards.forEach(function (v, i) {
        var x = pad + i * (bw + gap);
        svg.appendChild(S("rect", { x: x, y: 40 + (1 - v) * 70, width: bw, height: v * 70, fill: v ? "var(--lab-brown-1, #8a5a2b)" : "var(--bg-surface)", stroke: "var(--ink)" }));
        svg.appendChild(text(x + bw / 2, 126, String(i + 1), { "text-anchor": "middle", "font-size": 9 }));
      });
      svg.appendChild(S("line", { x1: pad, y1: 40 + (1 - mean) * 70, x2: W2 - pad, y2: 40 + (1 - mean) * 70, stroke: "var(--blueprint)", "stroke-dasharray": "5 4" }));
      adv.forEach(function (v, i) {
        var x = pad + i * (bw + gap), h = Math.abs(Math.max(-3, Math.min(3, v))) / 3 * 60;
        svg.appendChild(S("rect", { x: x, y: v >= 0 ? 210 - h : 210, width: bw, height: h, fill: v >= 0 ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));
      });
      svg.appendChild(S("line", { x1: pad, y1: 210, x2: W2 - pad, y2: 210, stroke: "var(--ink)" }));
      svg.appendChild(text(pad, 285, "固定軸 ±3 · 優勢 Â_i", { "font-size": 11 }));
      show(svg);
      clearStats();
      addStat("樣本 " + rewards.reduce(function (a, b) { return a + b; }, 0) + "/" + G, "");
      addStat("mean", mean.toFixed(2)); addStat("std", sd.toFixed(2));
      note.textContent = "每次重畫都重新取樣；G 小的時候 mean/std 會明顯跳動，全對/全錯時 std=0、優勢全 0。去掉 critic 省一份與策略同規模的權重與最佳化器狀態，代價是每組 G 次 rollout。";
    }
    draw();
  }

  /* -------------------------------------------------------------------- DPO */
  function dpo() {
    var beta = 0.3, margin = 1;
    var b = slider("β", 0.05, 1, 0.3, 0.05, function (v) { return v.toFixed(2); });
    var m = slider("偏好 margin", 0, 3, 1, 0.1, function (v) { return v.toFixed(1); });
    b.on(draw); m.on(draw);
    function draw() {
      beta = b.value; margin = m.value;
      var xs = []; for (var i = 0; i <= 30; i++) xs.push(i / 10);
      var ys = xs.map(function (z) { return Math.log(1 + Math.exp(-beta * z)); });
      lineChart(xs, ys, "reward margin（chosen − rejected）", "DPO loss", Math.round(margin * 10), function (v) { return v.toFixed(2); });
      clearStats();
      var loss = Math.log(1 + Math.exp(-beta * margin));
      addStat("當前 loss", loss.toFixed(2));
      addStat("梯度", (beta / (1 + Math.exp(beta * margin))).toFixed(2));
      note.textContent = "β 越大越保守；margin 越大 loss 越小。曲線用 log(1+exp(-βz))，不含參考模型項。";
    }
    draw();
  }

  /* ------------------------------------------------------------------- LoRA */
  function lora() {
    var rank = 16, projections = 2;
    var r = slider("秩 r", 2, 64, 16, 2, function (v) { return v; });
    var pj = check("適配 q、v（×2）", true);
    r.on(draw); pj.on(draw);
    function draw() {
      rank = r.value; projections = pj.value ? 2 : 1;
      var d = 4096, L = 32, params = 2 * rank * d * L * projections / 1e6;
      var visualRank = Math.max(1, Math.min(6, Math.round(Math.log(rank) / Math.log(2))));
      function cells(rows, cols, cls) {
        var g = E("div", "qviz-mx-grid");
        g.style.gridTemplateColumns = "repeat(" + cols + ", var(--qviz-cell))";
        for (var i = 0; i < rows * cols; i++) g.appendChild(E("span", "qviz-mx-cell " + cls));
        return g;
      }
      function block(name, meta, rows, cols, cls) {
        var b = E("div", "qviz-mx");
        b.appendChild(E("div", "qviz-mx-label", name));
        b.appendChild(E("div", "qviz-mx-meta", meta));
        b.appendChild(cells(rows, cols, cls));
        return b;
      }
      var wrap = E("div", "qviz-lora");
      var mx = E("div", "qviz-lora-matrix");
      mx.setAttribute("role", "img");
      mx.setAttribute("aria-label", "LoRA 低秩分解：凍結 W（d×d）加上 B（d×r）乘 A（r×d）；當前 r=" + rank);
      mx.appendChild(block("W", "d×d 凍結", 6, 6, "frozen"));
      mx.appendChild(E("span", "qviz-mx-op", "+"));
      mx.appendChild(block("B", "d×r", 6, visualRank, "train"));
      mx.appendChild(E("span", "qviz-mx-op", "×"));
      mx.appendChild(block("A", "r×d", visualRank, 6, "train"));
      mx.appendChild(E("span", "qviz-mx-op", "="));
      mx.appendChild(block("W′", "d×d", 6, 6, "merged"));
      wrap.appendChild(mx);
      wrap.appendChild(E("div", "qviz-lora-formula", "ΔW = B·A；W′ = W + ΔW；r=" + rank + "，引數 " + params.toFixed(1) + "M（" + projections + " 個投影/層）"));
      wrap.appendChild(E("div", "qviz-lora-note", "矩陣按 6×6 示意；實際 d=4096，B/A 只佔 r 列/行。"));
      wrap.appendChild(document.createTextNode("\n"));
      stage.innerHTML = ""; stage.appendChild(wrap);
      clearStats();
      addStat("當前", params.toFixed(1) + "M");
      addStat("佔 7B", (params / 7000 * 100).toFixed(2) + "%");
      note.textContent = "每個被適配的 d×d 投影有 A/B 兩個矩陣，引數 2·r·d；本圖按 d=4096、32 層、每層 " + projections + " 個投影（" + (projections === 2 ? "q、v" : "單投影") + "），未計 bias。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- eval CI */
  function evalq() {
    var n = 100, p = 0.5;
    var s = slider("樣本數 n", 10, 1000, 100, 10, function (v) { return v; });
    var q = slider("準確率 p", 0.1, 0.9, 0.5, 0.01, function (v) { return v; });
    s.on(draw); q.on(draw);
    function draw() {
      n = s.value; p = q.value;
      var ns = [10, 20, 50, 100, 200, 500, 1000];
      var ys = ns.map(function (x) { return 1.96 * Math.sqrt(p * (1 - p) / x) * 100; });
      lineChart(ns, ys, "樣本數", "95% CI 半寬（百分點）", near(ns, n), function (v) { return v.toFixed(1); });
      clearStats();
      var half = 1.96 * Math.sqrt(p * (1 - p) / n);
      addStat("當前", (half * 100).toFixed(1) + " pp");
      addStat("區間", (Math.max(0, (p - half) * 100)).toFixed(0) + "–" + (Math.min(100, (p + half) * 100)).toFixed(0) + "%");
      note.textContent = "正態近似：1.96·sqrt(p(1-p)/n)。樣本少時區間很寬，別拿 20 條樣本宣佈模型變好。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- latency */
  function latency() {
    var net = 60, vad = 100, asr = 180, llm = 350, tts = 120;
    var n = slider("網路 ms", 10, 250, 60, 5, function (v) { return v; });
    var vd = slider("VAD 尾點 ms", 20, 300, 100, 10, function (v) { return v; });
    var a = slider("ASR ms", 80, 400, 180, 10, function (v) { return v; });
    var l = slider("LLM 首 token ms", 100, 800, 350, 10, function (v) { return v; });
    var t = slider("TTS 首塊 ms", 40, 300, 120, 10, function (v) { return v; });
    n.on(draw); vd.on(draw); a.on(draw); l.on(draw); t.on(draw);
    function draw() {
      net = n.value; vad = vd.value; asr = a.value; llm = l.value; tts = t.value;
      var total = net * 2 + vad + asr + llm + tts;
      var parts = [["網路", net * 2], ["VAD", vad], ["ASR", asr], ["LLM", llm], ["TTS", tts]];
      var svg = svgBox("即時語音端到端延遲預算");
      var x = 30, y = 40, w = W - 60;
      parts.forEach(function (p, i) {
        var sw = w * p[1] / total;
        svg.appendChild(S("rect", { x: x, y: y, width: sw, height: 36, fill: i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)" }));
        svg.appendChild(text(x + 4, y + 23, p[0], { "font-size": 10, fill: i % 2 ? "#fff" : "#0a0d1a" }));
        x += sw;
      });
      svg.appendChild(text(30, 110, "端到端 " + total + " ms（不含使用者說話）", { "font-size": 14, fill: "var(--ink)" }));
      svg.appendChild(text(30, 140, "首音訊延遲；VAD 尾點常是最大項。", { "font-size": 11 }));
      show(svg);
      clearStats(); addStat("總計", total + " ms"); addStat("LLM 佔比", (llm / total * 100).toFixed(0) + "%");
      note.textContent = "網路按往返兩段計；VAD 尾點單獨列出，抖動緩衝另計。目標值是產品 SLO，不是物理常數。";
    }
    draw();
  }

  /* --------------------------------------------------------------- capacity */
  function capacity() {
    var replicas = 4, lat = 120;
    var r = slider("副本數", 1, 32, 4, 1, function (v) { return v; });
    var l = slider("單請求延遲 ms", 40, 400, 120, 10, function (v) { return v; });
    r.on(draw); l.on(draw);
    function draw() {
      replicas = r.value; lat = l.value;
      var qps = replicas * 1000 / lat;
      var xs = [1, 2, 4, 8, 16, 32];
      var ys = xs.map(function (x) { return x * 1000 / lat; });
      lineChart(xs, ys, "副本數", "理論 QPS", near(xs, replicas), function (v) { return fmt(v, 0); });
      clearStats(); addStat("QPS", qps.toFixed(0)); addStat("每副本", (1000 / lat).toFixed(1) + " QPS");
      note.textContent = "QPS = 副本數 × 1000/延遲；沒算排隊與尾延遲，真實容量要留 30% 餘量。";
    }
    draw();
  }

  /* ------------------------------------------------------------------ guard */
  function guard() {
    var layers = 3, p = 0.4;
    var l = slider("層數", 1, 6, 3, 1, function (v) { return v; });
    var q = slider("單層攔截率", 0.1, 0.9, 0.4, 0.01, function (v) { return v; });
    l.on(draw); q.on(draw);
    function draw() {
      layers = l.value; p = q.value;
      var xs = [1, 2, 3, 4, 5, 6];
      var ys = xs.map(function (n) { return 1 - Math.pow(1 - p, n); });
      lineChart(xs, ys, "獨立層數", "至少一層攔截機率", layers - 1, function (v) { return (v * 100).toFixed(0) + "%"; });
      clearStats(); addStat("組合攔截", (Math.pow(1 - p, layers) < 1 ? ((1 - Math.pow(1 - p, layers)) * 100).toFixed(1) : "0") + "%");
      addStat("漏過", (Math.pow(1 - p, layers) * 100).toFixed(1) + "%");
      note.textContent = "假設各層獨立；真實系統相關性高，不能把層數當乘法護城河。";
    }
    draw();
  }

  /* -------------------------------------------------------------------- LRU */
  function lru() {
    var cap = 64, ws = 64;
    var c = slider("容量", 1, 256, 64, 1, function (v) { return v; });
    c.on(draw);
    function draw() {
      cap = c.value;
      var xs = [8, 16, 32, 64, 128, 256];
      var ys = xs.map(function (k) { return 1 - Math.exp(-k / ws); });
      lineChart(xs, ys, "快取容量（條目）", "命中率（近似）", xs.indexOf(cap), function (v) { return (v * 100).toFixed(0) + "%"; });
      clearStats(); addStat("命中率", ((1 - Math.exp(-cap / ws)) * 100).toFixed(1) + "%");
      note.textContent = "指數近似，工作集 64 條；容量超過工作集後收益遞減。";
    }
    draw();
  }

  /* ------------------------------------------------------------------- rate */
  function rate() {
    var rate = 5, burst = 10;
    var r = slider("補充速率/s", 1, 20, 5, 1, function (v) { return v; });
    var b = slider("桶容量", 1, 30, 10, 1, function (v) { return v; });
    r.on(draw); b.on(draw);
    function draw() {
      rate = r.value; burst = b.value;
      var tokens = burst, out = [];
      for (var s = 0; s < 20; s++) {
        tokens = Math.min(burst, tokens + rate);
        if (tokens >= 1) { tokens -= 1; out.push(tokens); } else out.push(0);
      }
      lineChart(Array.from({ length: out.length }, function (_, i) { return i; }), out, "秒", "桶內 token", -1, function (v) { return fmt(v, 0); });
      clearStats(); addStat("補充", rate + " token/s"); addStat("突發", burst + " 次");
      note.textContent = "每秒補 rate 個 token、每請求耗 1 個；桶容量決定突發上限。";
    }
    draw();
  }

  /* --------------------------------------------------------------- complexity */
  function complexity() {
    var n = 1024;
    var s = slider("n", 8, 4096, 1024, 8, function (v) { return v; });
    s.on(draw);
    function draw() {
      n = s.value;
      var xs = [8, 32, 128, 512, 2048, 4096];
      var ys = xs.map(function (x) { return x * Math.log2(x); });
      lineChart(xs, ys, "n", "n log n 運算元", xs.indexOf(Math.round(n)), function (v) { return v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : fmt(v, 0); });
      clearStats(); addStat("n log n", fmt(n * Math.log2(n), 0)); addStat("n²", fmt(n * n, 0));
      note.textContent = "對比 n log n 與 n²；常數項和快取區域性性沒算。";
    }
    draw();
  }

  /* ------------------------------------------------------------------ quant */
  function quant() {
    var ctx = 8;
    var s = slider("上下文 k", 1, 32, 8, 1, function (v) { return v + "k"; });
    s.on(draw);
    function draw() {
      ctx = s.value;
      var prec = [["FP16", 2], ["BF16", 2], ["FP8", 1], ["INT8", 1], ["INT4", 0.5], ["FP4", 0.5]];
      var kvBytes = 2; // KV 固定 FP16：低精度權重不等於低精度 KV
      var vals = prec.map(function (p) { return (70e9 * p[1] + 2 * 80 * 8 * 128 * kvBytes * ctx * 1000 * 8) / 1e9; });
      barsChart(prec.map(function (p) { return p[0]; }), vals, "70B 權重 + batch8 KV（KV 固定 FP16）", function (v) { return v.toFixed(1) + "G"; });
      clearStats(); addStat("INT4 權重", (70e9 * 0.5 / 1e9).toFixed(1) + " GB"); addStat("KV FP16", (2 * 80 * 8 * 128 * kvBytes * ctx * 1000 * 8 / 1e9).toFixed(1) + " GB");
      note.textContent = "只算權重和 KV：這裡只壓權重，KV 保持 FP16；KV 量化要單獨評估精度。";
    }
    draw();
  }


  /* --------------------------------------------------------------- scaling */
  function scaling() {
    var params = 7;
    var s = slider("模型引數 B", 0.1, 70, 7, 0.1, function (v) { return v + "B"; });
    s.on(draw);
    function draw() {
      params = s.value;
      var xs = [0.1, 0.3, 1, 3, 7, 13, 30, 70];
      var ys = xs.map(function (n) { return 1.8 * Math.pow(n, -0.07) + 0.6; });
      lineChart(xs, ys, "引數量（B）", "示意 loss", near(xs, params), function (v) { return v.toFixed(2); });
      clearStats(); addStat("當前示意 loss", (1.8 * Math.pow(params, -0.07) + 0.6).toFixed(2));
      addStat("10× 引數", "loss 約降 " + ((1 - Math.pow(10, -0.07)) * 100).toFixed(1) + "%");
      note.textContent = "Power-law 示意，不是某篇論文的擬合；真實縮放還取決於資料量與訓練配比。";
    }
    draw();
  }

  /* ------------------------------------------------------------------- RoPE */
  function rope() {
    var dim = 64, theta = 10000;
    var d = slider("維度", 16, 128, 64, 16, function (v) { return v; });
    var t = slider("θ 基數", 1000, 500000, 10000, 1000, function (v) { return v; });
    d.on(draw); t.on(draw);
    function draw() {
      dim = d.value; theta = t.value;
      var xs = []; for (var i = 0; i < dim / 2; i++) xs.push(i);
      var ys = xs.map(function (i) { return Math.pow(theta, -2 * i / dim); });
      lineChart(xs, ys, "維度對 i", "旋轉頻率", -1, function (v) { return v.toExponential(0); });
      clearStats(); addStat("最低頻週期", (2 * Math.PI / ys[ys.length - 1]).toFixed(0) + " tokens");
      addStat("最高頻週期", (2 * Math.PI / ys[0]).toFixed(1) + " tokens");
      note.textContent = "頻率按 θ^(-2i/d) 衰減；YaRN 改的就是低頻部分的縮放。";
    }
    draw();
  }

  /* -------------------------------------------------------------- tokenizer */
  function tokenizer() {
    var merges = 8000;
    var m = slider("merge 次數", 0, 50000, 8000, 500, function (v) { return v; });
    m.on(draw);
    function draw() {
      merges = m.value;
      var vocab = 256 + merges;
      var xs = [0, 1000, 5000, 10000, 20000, 50000];
      var ys = xs.map(function (x) { return 256 + x; });
      lineChart(xs, ys, "BPE merge 步數", "詞表大小", near(xs, merges), function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + "k" : fmt(v, 0); });
      clearStats(); addStat("詞表", vocab >= 1000 ? (vocab / 1000).toFixed(1) + "k" : String(vocab));
      addStat("每 1k 字元", "約 " + Math.max(1, Math.round(1000 / (2 + merges / 8000)) ) + " tokens");
      note.textContent = "示意：詞表 ≈ 基礎字元 + merge 數；實際壓縮率取決於語料。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- memory */
  function memory() {
    var params = 7, batch = 4;
    var p = slider("引數 B", 1, 70, 7, 1, function (v) { return v + "B"; });
    var b = slider("batch", 1, 32, 4, 1, function (v) { return v; });
    var fp32 = check("fp32 主權重（+8 B/引數）", host.dataset.q === "t4q8");
    p.on(draw); b.on(draw); fp32.on(draw);
    function draw() {
      params = p.value; batch = b.value;
      var full = params * (fp32.value ? 16 : 8);
      var lora = params * 2 + 0.04 + batch * params * 0.12;
      var qlora = params * 0.5 + 0.04 + batch * params * 0.12;
      var vals = [full, lora, qlora];
      barsChart(["全量", "LoRA", "QLoRA"], vals, "訓練視訊記憶體估算（GB）", function (v) { return v.toFixed(1) + "G"; });
      clearStats(); addStat("全量", full.toFixed(1) + " GB"); addStat("QLoRA", qlora.toFixed(1) + " GB");
      note.textContent = "全量按 " + (fp32.value ? 16 : 8) + " B/引數（" + (fp32.value ? "bf16 權重 + 梯度 + fp32 主權重 8 + 動量 4" : "bf16 權重 + 梯度 + Adam bf16 狀態") + "）；LoRA 仍駐留 bf16 基座 2 B/引數；QLoRA 基座 4-bit 0.5 B/引數；啟用另估。";
    }
    draw();
  }

  /* ------------------------------------------------------------------ RLHF */
  function rlhf() {
    var beta = 0.3, kl = 1.5;
    var b = slider("β", 0.01, 1, 0.3, 0.01, function (v) { return v.toFixed(2); });
    var k = slider("KL", 0, 10, 1.5, 0.1, function (v) { return v.toFixed(1); });
    b.on(draw); k.on(draw);
    function draw() {
      beta = b.value; kl = k.value;
      var xs = []; for (var i = 0; i <= 50; i++) xs.push(i / 5);
      var ys = xs.map(function (z) { return 2.5 * (1 - Math.exp(-0.5 * z)) - beta * z; });
      lineChart(xs, ys, "KL(π || ref)", "獎勵 − β·KL", Math.round(kl * 5), function (v) { return v.toFixed(2); });
      clearStats();
      var obj = 2.5 * (1 - Math.exp(-0.5 * kl)) - beta * kl;
      addStat("目標", obj.toFixed(2)); addStat("β·KL", (beta * kl).toFixed(2));
      note.textContent = "β 是懲罰係數，不是直接控制 KL 的旋鈕：KL 是最佳化後的結果。曲線用飽和獎勵示意，不是某模型的真實獎勵。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- vision */
  function vision() {
    var size = 336;
    var s = slider("影像邊長 px", 224, 896, 336, 32, function (v) { return v; });
    s.on(draw);
    function draw() {
      size = s.value;
      var patch = 14;
      var xs = [224, 336, 448, 672, 896];
      var ys = xs.map(function (x) { return Math.pow(x / patch, 2) + 1; });
      lineChart(xs, ys, "影像邊長", "視覺 token 數", near(xs, size), function (v) { return v >= 1000 ? (v / 1000).toFixed(1) + "k" : fmt(v, 0); });
      clearStats(); addStat("token", fmt(Math.pow(size / patch, 2) + 1, 0)); addStat("14px patch", "含 1 個 cls/連線 token");
      note.textContent = "按 14px patch 計算；動態解析度會把大圖切成多個 tile，token 再乘 tile 數。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- chunk */
  function chunk() {
    var size = 512, overlap = 0.15;
    var s = slider("塊大小", 128, 1024, 512, 32, function (v) { return v; });
    var o = slider("重疊", 0, 0.5, 0.15, 0.01, function (v) { return (v * 100).toFixed(0) + "%"; });
    s.on(draw); o.on(draw);
    function draw() {
      size = s.value; overlap = o.value;
      var xs = [128, 256, 384, 512, 640, 768, 1024];
      var ys = xs.map(function (x) { return (1 - overlap) * 120 / x; });
      lineChart(xs, ys, "塊大小", "邊界切斷風險（示意）", near(xs, size), function (v) { return (v * 100).toFixed(1) + "%"; });
      clearStats(); addStat("風險", ((1 - overlap) * 120 / size * 100).toFixed(1) + "%");
      addStat("塊數/1k 字", fmt(1000 / size, 1));
      note.textContent = "示意模型：塊越大邊界越少，重疊越高風險越低；真實分塊要按語義單元切。";
    }
    draw();
  }

  /* ----------------------------------------------------------------- spec */
  function spec() {
    var alpha = 0.7, k = 4;
    var a = slider("接受率 α", 0.1, 0.95, 0.7, 0.05, function (v) { return v.toFixed(2); });
    var kk = slider("草稿長度 k", 1, 8, 4, 1, function (v) { return v; });
    a.on(draw); kk.on(draw);
    function draw() {
      alpha = a.value; k = kk.value;
      var xs = [0.1, 0.3, 0.5, 0.7, 0.9, 0.95];
      var ys = xs.map(function (p) { return 1 / (1 - p + p / k); });
      lineChart(xs, ys, "接受率 α", "理論加速比", near(xs, alpha), function (v) { return v.toFixed(1) + "×"; });
      clearStats(); addStat("加速", (1 / (1 - alpha + alpha / k)).toFixed(1) + "×");
      note.textContent = "理想公式；草稿模型的額外開銷和拒絕後的重算沒算進去。";
    }
    draw();
  }

  /* --------------------------------------------------------------- batching */
  function batching() {
    var batch = 8;
    var b = slider("batch", 1, 64, 8, 1, function (v) { return v; });
    b.on(draw);
    function draw() {
      batch = b.value;
      var xs = [1, 2, 4, 8, 16, 32, 64];
      var ys = xs.map(function (x) { return x / (0.2 + x * 0.01); });
      lineChart(xs, ys, "batch", "吞吐（相對）", near(xs, batch), function (v) { return v.toFixed(0); });
      clearStats(); addStat("吞吐", (batch / (0.2 + batch * 0.01)).toFixed(1)); addStat("單請求延遲", (20 + batch).toFixed(0) + " ms");
      note.textContent = "示意服務時間隨 batch 線性增加；真實系統要看視訊記憶體上限與 SLO。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- forget */
  function forget() {
    var steps = 1000;
    var s = slider("微調步數", 0, 5000, 1000, 100, function (v) { return v; });
    s.on(draw);
    function draw() {
      steps = s.value;
      var xs = [0, 500, 1000, 2000, 3000, 5000];
      var full = xs.map(function (x) { return Math.exp(-x / 2500) * 100; });
      var lora = xs.map(function (x) { return Math.exp(-x / 6000) * 100; });
      var W2 = W, H2 = 300, ml = 76, mr = 16, mt = 30, mb = 36;
      var svg = svgBox("災難性遺忘：舊任務保留率隨步數變化");
      var x = function (i) { return ml + i / (xs.length - 1) * (W2 - ml - mr); };
      var y = function (v) { return H2 - mb - v / 100 * (H2 - mt - mb); };
      [0, 25, 50, 75, 100].forEach(function (g) {
        svg.appendChild(S("line", { x1: ml, y1: y(g), x2: W2 - mr, y2: y(g), stroke: "var(--rule-soft)" }));
        svg.appendChild(text(ml - 8, y(g) + 4, g + "%", { "text-anchor": "end" }));
      });
      svg.appendChild(S("polyline", { points: full.map(function (v, i) { return x(i) + "," + y(v); }).join(" "), fill: "none", stroke: "var(--wrong, #b0344d)", "stroke-width": 2 }));
      svg.appendChild(S("polyline", { points: lora.map(function (v, i) { return x(i) + "," + y(v); }).join(" "), fill: "none", stroke: "var(--blueprint)", "stroke-width": 2 }));
      var px = ml + Math.min(steps, 5000) / 5000 * (W2 - ml - mr);
      svg.appendChild(S("line", { x1: px, y1: mt, x2: px, y2: H2 - mb, stroke: "var(--ink-mute)", "stroke-dasharray": "3 3" }));
      svg.appendChild(S("circle", { cx: px, cy: y(Math.exp(-steps / 2500) * 100), r: 4, fill: "var(--wrong, #b0344d)" }));
      svg.appendChild(S("circle", { cx: px, cy: y(Math.exp(-steps / 6000) * 100), r: 4, fill: "var(--blueprint)" }));
      svg.appendChild(text(ml, H2 - 12, "全量微調（紅） vs LoRA（藍）"));
      show(svg);
      clearStats(); addStat("全量保留", (Math.exp(-steps / 2500) * 100).toFixed(0) + "%"); addStat("LoRA 保留", (Math.exp(-steps / 6000) * 100).toFixed(0) + "%");
      note.textContent = "指數遺忘示意；真實保留率要靠舊任務評測集量，不能只看訓練 loss。";
    }
    draw();
  }

  /* ----------------------------------------------------------------- cost */
  function cost() {
    var ctx = 8;
    var c = slider("上下文 k", 1, 32, 8, 1, function (v) { return v + "k"; });
    c.on(draw);
    function draw() {
      ctx = c.value;
      var models = [["7B", 0.15], ["70B", 1.2], ["405B", 4.5]];
      var vals = models.map(function (m) { return m[1] * ctx / 8; });
      barsChart(models.map(function (m) { return m[0]; }), vals, "每百萬 token 的相對成本（示意）", function (v) { return "$" + v.toFixed(2); });
      clearStats(); addStat("7B/" + ctx + "k", "$" + (0.15 * ctx / 8).toFixed(2)); addStat("70B/" + ctx + "k", "$" + (1.20 * ctx / 8).toFixed(2));
      note.textContent = "按公開 API 量級的示意價；自建還要算 GPU 利用率與閒置。";
    }
    draw();
  }


  /* --------------------------------------------------------------- distill */
  function distill() {
    var student = 1, T = 2;
    var s = slider("學生引數量 B", 0.1, 7, 1, 0.1, function (v) { return v + "B"; });
    var t = slider("溫度 T", 1, 10, 2, 0.5, function (v) { return v; });
    s.on(draw); t.on(draw);
    function draw() {
      student = s.value; T = t.value;
      var xs = [0.1, 0.3, 0.5, 1, 3, 7];
      var ys = xs.map(function (n) { return 1 - Math.exp(-n * 1.2) * (0.55 + 0.1 * Math.log(T)); });
      lineChart(xs, ys, "學生引數量（B）", "相對教師能力（示意）", near(xs, student), function (v) { return (v * 100).toFixed(0) + "%"; });
      clearStats(); addStat("學生", student + "B"); addStat("軟標籤熵倍率", "T=" + T);
      note.textContent = "示意：T 提高軟標籤資訊，但學生容量太小會先飽和；不是某模型的實測準確率。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- stream */
  function stream() {
    var chunk = 64, buffer = 0;
    var c = slider("chunk 位元組", 1, 512, 64, 1, function (v) { return v; });
    c.on(draw);
    function draw() {
      chunk = c.value;
      var payload = 'data: {"text":"' + "x".repeat(80) + '"}\n\n';
      var frames = 0, partial = 0, maxBuf = 0;
      for (var i = 0; i < payload.length; i += chunk) {
        buffer += Math.min(chunk, payload.length - i);
        if (payload.slice(i, i + chunk).indexOf("\n\n") >= 0) { frames++; buffer = 0; }
        else partial++;
        maxBuf = Math.max(maxBuf, buffer);
      }
      var svg = svgBox("SSE 分塊：chunk=" + chunk + " 位元組");
      svg.appendChild(text(20, 30, "payload " + payload.length + " 位元組 · 以空行分幀", { "font-size": 12, fill: "var(--ink)" }));
      var bars = [["完成幀", frames], ["未完成塊", partial], ["峰值緩衝", maxBuf]];
      bars.forEach(function (b, i) {
        var y = 70 + i * 55;
        svg.appendChild(text(20, y + 18, b[0], { "font-size": 12 }));
        svg.appendChild(S("rect", { x: 150, y: y, width: Math.min(W - 170, b[1] * 3), height: 24, fill: i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)" }));
        svg.appendChild(text(W - 20, y + 18, String(b[1]), { "text-anchor": "end", "font-size": 12 }));
      });
      show(svg); clearStats(); addStat("完成幀", frames); addStat("峰值緩衝", maxBuf + " B");
      note.textContent = "按位元組切塊、遇空行分幀；chunk 小於一幀時緩衝必須跨塊保留，否則會在 JSON 字串中間截斷。";
    }
    draw();
  }


  /* ------------------------------------------------------- serving latency */
  function servingLatency() {
    var prompt = 1024, output = 128, batch = 8;
    var p = slider("prompt tokens", 128, 8192, 1024, 128, function (v) { return v; });
    var o = slider("output tokens", 16, 512, 128, 16, function (v) { return v; });
    var b = slider("batch", 1, 64, 8, 1, function (v) { return v; });
    p.on(draw); o.on(draw); b.on(draw);
    function draw() {
      prompt = p.value; output = o.value; batch = b.value;
      var waves = Math.ceil(batch / 8);             // 8 個 decode 槽
      var queue = (waves - 1) * 50;                 // 排隊波次的示意等待
      var ttft = prompt / 10000 * 1000 + queue;     // prefill 10k tok/s + queue
      var tpot = 140e9 / 3.35e12 * 1000 * (1 + Math.max(0, batch - 8) / 16 * .5);
      var total = ttft + output * tpot;
      var labels = ["TTFT", "TPOT", "總延遲"];
      var vals = [ttft, tpot, total];
      barsChart(labels, vals, "prefill/decode 延遲（ms）", function (v) { return v >= 100 ? v.toFixed(0) : v.toFixed(1); });
      clearStats(); addStat("TTFT", ttft.toFixed(0) + " ms"); addStat("TPOT", tpot.toFixed(1) + " ms"); addStat("總", total.toFixed(0) + " ms"); addStat("batch", batch + " / " + waves + " 波");
      note.textContent = "prefill 10k tok/s、TPOT = 權重位元組/頻寬（70B bf16 / 3.35TB/s）為示意；batch>8 時按 8 個 decode 槽加排隊等待，故延遲隨併發上升。";
    }
    draw();
  }


  /* --------------------------------------------------------------- forward */
  function forward() {
    var seq = 512, batch = 1;
    var s = slider("序列長度", 64, 2048, 512, 64, function (v) { return v; });
    var b = slider("batch", 1, 16, 1, 1, function (v) { return v; });
    s.on(draw); b.on(draw);
    function draw() {
      seq = s.value; batch = b.value;
      var tensors = [["hidden", 4096], ["FFN", 11008], ["vocab logits", 128000]];
      var vals = tensors.map(function (t) { return batch * seq * t[1] * 2 / 1e6; });
      barsChart(tensors.map(function (t) { return t[0]; }), vals, "單層張量佔用（MB, bf16）", function (v) { return v.toFixed(1) + "M"; });
      clearStats(); addStat("token 數", batch * seq); addStat("logits", vals[2].toFixed(0) + " MB");
      note.textContent = "只算單層啟用與 logits 的 bf16 位元組；真實前向還有 attention 中間張量與 KV。";
    }
    draw();
  }

  /* --------------------------------------------------------- observability */
  function obs() {
    var sample = 10;
    var s = slider("trace 取樣 %", 1, 100, 10, 1, function (v) { return v + "%"; });
    s.on(draw);
    function draw() {
      sample = s.value;
      var reqs = 1e6, spans = 8, bytes = 2e3;
      var storage = reqs * (sample / 100) * spans * bytes / 1e9;
      var coverage = Math.min(100, 25 + sample * 0.75);
      barsChart(["trace 覆蓋", "span 完整度", "成本可見", "回饋閉環"], [coverage, coverage * 0.8, 60, 40], "可觀測性覆蓋（示意 %）", function (v) { return v.toFixed(0) + "%"; });
      clearStats(); addStat("取樣", sample + "%"); addStat("儲存/百萬請求", storage.toFixed(1) + " GB");
      note.textContent = "覆蓋比例是分層取樣的示意；沒有 trace 就只能看到聚合指標，無法定位單次失敗。";
    }
    draw();
  }

  /* ------------------------------------------------------------------ probe */
  function probe() {
    var src = document.querySelector(".qfig svg");
    if (!src) { note.textContent = "沒有可掃描的結論圖。"; return; }
    var svg = src.cloneNode(true);
    separateSvg(svg);
    stage.innerHTML = ""; stage.appendChild(svg);
    svg.setAttribute("role", "img");
    var vb = svg.viewBox.baseVal || { width: 400, height: 260 };
    var texts = Array.prototype.slice.call(svg.querySelectorAll("text"));
    var capNode = document.querySelector(".qfig figcaption");
    var capText = capNode ? capNode.textContent.trim() : "";
    var hl = S("rect", { x: 0, y: 0, width: 0, height: 0, fill: "var(--lab-brown-1, #8a5a2b)", opacity: .12, stroke: "var(--lab-brown-1, #8a5a2b)", "stroke-width": 1, "pointer-events": "none" });
    var ln = S("line", { x1: 0, y1: 0, x2: 0, y2: vb.height, stroke: "var(--blueprint)", "stroke-width": 1.5, "stroke-dasharray": "4 4", "pointer-events": "none" });
    svg.appendChild(hl); svg.appendChild(ln);
    var s = slider("掃描標籤", 0, Math.max(0, texts.length - 1), 0, 1, function (v) { return (v | 0) + 1; });
    var edges = Array.prototype.slice.call(svg.querySelectorAll("line, path"));
    var showEdges = check("顯示連線", true);
    var focusMode = check("聚焦標籤", true);
    showEdges.on(function () { edges.forEach(function (e) { e.style.opacity = showEdges.value ? "" : ".12"; }); });
    focusMode.on(function () { select(s.value); });
    function select(i) {
      i = Math.max(0, Math.min(texts.length - 1, i | 0));
      s.input.value = i; s.out.textContent = String(i + 1);
      var b = texts[i].getBBox();
      hl.setAttribute("x", b.x - 3); hl.setAttribute("y", b.y - 3);
      hl.setAttribute("width", b.width + 6); hl.setAttribute("height", b.height + 6);
      ln.setAttribute("x1", b.x - 3); ln.setAttribute("x2", b.x - 3);
      clearStats();
      addStat("標籤", texts[i].textContent.trim());
      addStat("位置", Math.round(b.x) + ", " + Math.round(b.y));
      addStat("標籤數", texts.length);
      addStat("連線", edges.length);
      if (focusMode.value) texts.forEach(function (t, j) { t.style.opacity = j === i ? "1" : ".28"; });
      else texts.forEach(function (t) { t.style.opacity = ""; });
      note.textContent = capText || "拖動掃描線或點標籤；高亮的是結論圖裡的一個斷言，不是新結論。";
    }
    texts.forEach(function (t, i) {
      t.style.cursor = "pointer"; t.setAttribute("tabindex", "0"); t.setAttribute("role", "button");
      t.addEventListener("click", function () { select(i); });
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(i); } });
    });
    var sourceBox = document.querySelector(".qfig-source");
    if (sourceBox) sourceBox.textContent = "";
    s.on(function () { select(s.value); });
    select(0);
  }

  /* ------------------------------------------------------------- probe HTML */
  function probeHtml() {
    var box = document.querySelector(".qfig .qfig-stage");
    if (!box) { note.textContent = "沒有可掃描的板塊圖。"; return; }
    var capNode = document.querySelector(".iv-category .qfig figcaption");
    var capText = capNode ? capNode.textContent.trim() : "";
    stage.innerHTML = '<div class="qfig qfig-clone"><div class="qfig-stage">' + box.innerHTML + '</div></div>';
    var nodes = Array.prototype.slice.call(stage.querySelectorAll(".dg-node"));
    var s = slider("掃描板塊", 0, Math.max(0, nodes.length - 1), 0, 1, function (v) { return (v | 0) + 1; });
    function select(i) {
      i = Math.max(0, Math.min(nodes.length - 1, i | 0));
      s.input.value = i; s.out.textContent = String(i + 1);
      nodes.forEach(function (n, j) { n.classList.toggle("is-focus", j === i); });
      clearStats(); addStat("板塊", nodes[i] ? nodes[i].textContent.trim() : ""); addStat("位置", (i + 1) + " / " + nodes.length);
      note.textContent = capText || "點板塊或拖動掃描，檢視它在公司題分佈中的位置。";
    }
    nodes.forEach(function (n, i) { n.style.cursor = "pointer"; n.addEventListener("click", function () { select(i); }); });
    s.on(function () { select(s.value); });
    if (box) box.innerHTML = "";
    select(0);
  }

  function custom() {
    var qid = host.getAttribute("data-q") || "";
    function run() {
      var f = window.QCUSTOM && window.QCUSTOM[qid];
      if (f) { f(window.QVLAB); return; }
      probe();
    }
    if (window.QCUSTOM && window.QCUSTOM[qid]) { run(); return; }
    var own = document.querySelector('script[src*="qviz.js"]');
    if (!own) { probe(); return; }
    var sc = document.createElement("script");
    sc.src = own.src.replace(/qviz\.js.*$/, "qcustom/" + qid + ".js");
    sc.onload = run;
    sc.onerror = function () { probe(); };
    document.head.appendChild(sc);
  }

  window.QVLAB = { stage: stage, ctrls: ctrls, stats: stats, note: note, E: E, S: S, text: text,
    svgBox: svgBox, show: show, slider: slider, check: check, addStat: addStat, clearStats: clearStats,
    fmt: fmt, W: W, H: H, host: host };
  var engines = { attention: attention, kv: kv, roofline: roofline, sampling: sampling, retrieval: retrieval,
    agent: agent, grpo: grpo, dpo: dpo, lora: lora, eval: evalq, latency: latency, capacity: capacity,
    guard: guard, lru: lru, rate: rate, complexity: complexity, quant: quant, distill: distill, stream: stream, serving_latency: servingLatency, forward: forward, obs: obs, scaling: scaling, rope: rope, tokenizer: tokenizer, memory: memory, rlhf: rlhf, vision: vision, chunk: chunk, spec: spec, batching: batching, forget: forget, cost: cost, probe: probe, custom: custom, "probe-html": probeHtml };
  (engines[kind] || attention)();
  if (!ctrls.querySelector('input[type="range"]')) ctrls.classList.add("qviz-checks");
})();
