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
  function show(svg) { stage.innerHTML = ""; stage.appendChild(svg); }
  function clearStats() { stats.innerHTML = ""; }
  function addStat(name, value) {
    var d = E("span");
    d.appendChild(E("span", "", name + " "));
    d.appendChild(E("b", "", value));
    stats.appendChild(d);
  }
  function slider(name, min, max, val, step, fmt) {
    var l = E("label");
    l.appendChild(E("span", "", name));
    var i = E("input"); i.type = "range"; i.min = min; i.max = max; i.step = step || 1; i.value = val;
    var o = E("output", "", fmt(val));
    l.appendChild(i); l.appendChild(o); ctrls.appendChild(l);
    return { input: i, out: o, get value() { return parseFloat(i.value); },
      on: function (fn) { i.addEventListener("input", function () { o.textContent = fmt(parseFloat(i.value)); fn(); }); } };
  }
  function check(name, on) {
    var l = E("label"); var i = E("input"); i.type = "checkbox"; i.checked = on;
    l.appendChild(i); l.appendChild(E("span", "", name)); ctrls.appendChild(l);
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
    var ml = 52, mr = 16, mt = 22, mb = 36;
    var maxY = Math.max.apply(null, ys.concat([1])) * 1.08;
    if (/概率|recall|准确率|拦截|%/.test(ylab) && maxY > 1) maxY = 1.0;
    var minY = 0;
    var x = function (i) { return ml + (i / Math.max(1, xs.length - 1)) * (W - ml - mr); };
    var y = function (v) { return H - mb - ((v - minY) / (maxY - minY)) * (H - mt - mb); };
    var svg = svgBox(ylab + " 随 " + xlab + " 变化");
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
    svg.appendChild(text(ml, 14, ylab));
    show(svg);
  }

  function barsChart(labels, vals, lab, fmtV, active) {
    var ml = 8, labelW = 150, right = 48, rowH = Math.min(38, (H - 20) / labels.length);
    var max = Math.max.apply(null, vals.concat([1]));
    var svg = svgBox(lab);
    labels.forEach(function (name, i) {
      var y = 10 + i * rowH;
      svg.appendChild(text(ml, y + 18, name, { "font-size": 12, fill: "var(--ink)" }));
      svg.appendChild(S("rect", { x: labelW, y: y + 5, width: W - labelW - right, height: 22, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      svg.appendChild(S("rect", { x: labelW, y: y + 5, width: Math.max(2, (W - labelW - right) * vals[i] / max), height: 22,
        fill: (active != null ? (i === active ? "var(--lab-brown-1, #8a5a2b)" : (i % 2 ? "var(--bg-surface)" : "var(--blueprint)")) : (i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)")) }));
      svg.appendChild(text(W - 8, y + 21, fmtV ? fmtV(vals[i]) : vals[i], { "text-anchor": "end", "font-size": 11 }));
    });
    show(svg);
  }

  /* ------------------------------------------------------------- attention */
  function attention() {
    var seq = 12, dk = 64, scaled = true, causal = true;
    var s1 = slider("序列长度", 4, 24, 12, 1, function (v) { return v; });
    var d1 = slider("d_k", 16, 256, 64, 16, function (v) { return v; });
    var c1 = check("除以 √d_k", true);
    var c2 = check("因果掩码", true);
    s1.on(draw); d1.on(draw); c1.on(draw); c2.on(draw);
    function draw() {
      seq = s1.value; dk = d1.value; scaled = c1.value; causal = c2.value;
      var n = Math.round(seq), cell = 280 / n, ox = 40, oy = 30;
      var svg = svgBox("注意力权重热力图，d_k=" + dk);
      var rows = [], logitVars = [];
      for (var i = 0; i < n; i++) {
        var scores = [], sum = 0, m = 0, m2 = 0;
        for (var j = 0; j < n; j++) {
          var dot = 0;
          for (var d = 0; d < dk; d++) dot += Math.sin((i + 1) * (d + 1) * 0.11) * Math.cos((j + 1) * (d + 1) * 0.13);
          var s = causal && j > i ? -1e9 : (scaled ? dot / Math.sqrt(dk) : dot);
          scores.push(s);
          if (s > -1e8) { sum += Math.exp(s); m += s; m2 += s * s; }
        }
        var w = scores.map(function (s) { return s < -1e8 ? 0 : Math.exp(s) / sum; });
        rows.push(w); logitVars.push(m2 / n - (m / n) * (m / n));
        w.forEach(function (v, j) {
          svg.appendChild(S("rect", { x: ox + j * cell, y: oy + i * cell, width: cell - 1, height: cell - 1,
            fill: "rgba(53,83,255," + Math.min(0.95, v * 2.2) + ")", stroke: "var(--bg)" }));
        });
      }
      svg.appendChild(text(ox, oy - 8, "key →", { "font-size": 10 }));
      svg.appendChild(text(ox - 30, oy + 10, "query", { "font-size": 10 }));
      show(svg);
      clearStats();
      var ent = rows.map(function (w) { return -w.reduce(function (a, p) { return p > 0 ? a + p * Math.log(p) : a; }, 0); });
      addStat("平均熵", fmt(ent.reduce(function (a, b) { return a + b; }, 0) / ent.length, 2));
      addStat("logit 方差", fmt(logitVars.reduce(function (a, b) { return a + b; }, 0) / logitVars.length, 1));
      addStat("缩放", scaled ? "1/√" + dk + " = " + (1 / Math.sqrt(dk)).toFixed(3) : "关闭");
      note.textContent = "q·k 未缩放时方差随 d_k 增长；除以 √d_k 后方差约 1，softmax 不会过早饱和。";
    }
    draw();
  }

  /* -------------------------------------------------------------------- KV */
  function kv() {
    var ctx = 8, batch = 8;
    var c = slider("上下文 k", 4, 128, 8, 4, function (v) { return v + "k"; });
    var b = slider("并发 batch", 1, 64, 8, 1, function (v) { return v; });
    c.on(draw); b.on(draw);
    function draw() {
      ctx = c.value; batch = b.value;
      var bpt = 2 * 32 * 8 * 128 * 2; // Llama-3-8B style: 2*L*H*head_dim*2 bytes
      var xs = [4, 8, 16, 32, 64, 128];
      var ys = xs.map(function (k) { return bpt * k * 1000 * batch / 1e9; });
      var cur = near(xs, ctx);
      lineChart(xs, ys, "上下文长度（k tokens）", "KV 显存（GB）", Math.max(0, cur), function (v) { return fmt(v, 0); });
      clearStats();
      addStat("每 token", fmt(bpt / 1024, 0) + " KB");
      addStat("单请求", fmt(bpt * ctx * 1000 / 1e9, 1) + " GB");
      addStat("batch 合计", fmt(ys[Math.max(0, cur)], 1) + " GB");
      note.textContent = "按 32 层、8 个 KV 头、head_dim=128、fp16 计算；GQA 的 KV 头数比 Q 少，所以缓存小。";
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
      var bound = curBytes / 3.35e12 > curFlops / 989e12 ? "带宽" : "算力";
      addStat("当前", fmt(tok(batch) / 1000, 2) + "k tok/s");
      addStat("主导", bound);
      note.textContent = "70B、H100（3.35 TB/s、989 TFLOPS bf16）；取内存时间与算力时间的较大者。";
    }
    draw();
  }

  /* --------------------------------------------------------------- sampling */
  function sampling() {
    var temp = 0.7, topP = 0.9, topK = 8;
    var t = slider("温度", 0.1, 2, 0.7, 0.1, function (v) { return v.toFixed(1); });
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
      barsChart(labels, probs, "温度 " + temp.toFixed(1) + "、top-p " + topP + " 下的采样分布", function (v) { return (v * 100).toFixed(1) + "%"; });
      clearStats();
      addStat("保留 token", Object.keys(keep).length + "/" + probs.length);
      addStat("截断质量", (sorted.reduce(function (a, x) { return keep[x.i] ? a + x.v : a; }, 0) * 100).toFixed(1) + "%");
      note.textContent = "logits 固定为 8 个示例 token；温度改变 softmax 锐度，top-p 砍掉累积概率尾部。";
    }
    draw();
  }

  /* -------------------------------------------------------------- retrieval */
  function retrieval() {
    var k = 5, hybrid = false, acl = true;
    var s = slider("top-k", 1, 20, 5, 1, function (v) { return v; });
    var h = check("混合检索", false);
    var a = check("ACL 前置过滤", true);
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
      addStat("单条命中率", (r * 100).toFixed(0) + "%");
      addStat("ACL", acl ? "检索前过滤" : "未过滤（有越权风险）");
      note.textContent = "这是 recall@k 的上界模型：1-(1-r)^k；ACL 前置过滤会降低可见召回，但未过滤时越权片段可能进入上下文。";
    }
    draw();
  }

  /* ------------------------------------------------------------------ agent */
  function agent() {
    var useRetrieval = true, useTool = true, useVerify = true, budget = 8;
    var c1 = check("检索", true), c2 = check("工具", true), c3 = check("校验", true);
    var bu = slider("步数预算", 2, 10, 8, 1, function (v) { return v; });
    c1.on(draw); c2.on(draw); c3.on(draw); bu.on(draw);
    function draw() {
      useRetrieval = c1.value; useTool = c2.value; useVerify = c3.value; budget = bu.value;
      var stages = [
        { n: "请求", ms: 20, ok: true },
        { n: "检索", ms: 180, ok: useRetrieval },
        { n: "模型", ms: 420, ok: true },
        { n: "工具", ms: useTool ? 260 : 0, ok: useTool },
        { n: "校验", ms: useVerify ? 60 : 0, ok: useVerify },
        { n: "输出", ms: 10, ok: true }
      ];
      var svg = svgBox("Agent 链路，关闭一个阶段后的延迟与成功率");
      var n = stages.length, cell = (W - 50) / n;
      stages.forEach(function (st, i) {
        var x = 20 + i * cell;
        svg.appendChild(S("rect", { x: x, y: 40, width: cell - 8, height: 54, fill: st.ok ? "var(--bg-surface)" : "rgba(176,52,77,.12)", stroke: st.ok ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));
        svg.appendChild(text(x + 6, 62, st.n, { "font-size": 12, fill: "var(--ink)" }));
        svg.appendChild(text(x + 6, 82, st.ok ? st.ms + "ms" : "关", { "font-size": 10 }));
        if (i < n - 1) svg.appendChild(S("line", { x1: x + cell - 8, y1: 67, x2: x + cell, y2: 67, stroke: "var(--ink)" }));
      });
      var success = 0.95 * (useRetrieval ? 0.9 : 0.55) * (useTool ? 0.95 : 1) * (useVerify ? 0.98 : 1);
      if (budget < stages.length) success = 0;
      var latency = stages.reduce(function (a, s) { return a + s.ms; }, 0);
      var bars = [success * 100, latency / 10];
      svg.appendChild(text(20, 140, "成功率 " + (success * 100).toFixed(0) + "% · 延迟 " + latency + " ms", { "font-size": 13, fill: "var(--ink)" }));
      svg.appendChild(S("rect", { x: 20, y: 155, width: success * 400, height: 20, fill: "var(--blueprint)" }));
      svg.appendChild(S("rect", { x: 20, y: 190, width: Math.min(400, latency / 4), height: 20, fill: "var(--lab-brown-1, #8a5a2b)" }));
      var cap = !useRetrieval ? "关掉检索：成功率降到 " + (success * 100).toFixed(0) + "%" : (!useVerify ? "关掉校验：错误直接出门" : "六阶段全开；关掉一层看它保护了什么。");
      svg.appendChild(text(20, 230, cap, { "font-size": 11 }));
      show(svg);
      clearStats();
      addStat("成功率", (success * 100).toFixed(0) + "%");
      addStat("端到端", latency + " ms");
      addStat("预算", budget + " 步" + (budget < stages.length ? "（不够，失败）" : "（够走完）"));
      note.textContent = "开关直接改变链路结果；预算小于 6 个阶段时直接失败。假设基础成功率 95%，检索贡献 90%，校验拦截 2%。";
    }
    draw();
  }

  /* ------------------------------------------------------------------- GRPO */
  function grpo() {
    var G = 8, pass = 0.5, useStd = true, seed = 20261215;
    var g = slider("组大小 G", 2, 16, 8, 1, function (v) { return v; });
    var p = slider("通过率", 0, 100, 50, 1, function (v) { return v + "%"; });
    var c = check("除以 std", true);
    var re = E("button", "btn", "重新采样"); re.type = "button"; ctrls.appendChild(re);
    g.on(draw); p.on(draw); c.on(draw); re.addEventListener("click", function () { seed = (seed + 7919) >>> 0; draw(); });
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    function draw() {
      G = g.value; pass = p.value / 100; useStd = c.value;
      var rewards = [];
      for (var i = 0; i < G; i++) rewards.push(rnd() < pass ? 1 : 0);
      var mean = rewards.reduce(function (a, b) { return a + b; }, 0) / G;
      var sd = Math.sqrt(rewards.reduce(function (a, x) { return a + (x - mean) * (x - mean); }, 0) / G);
      var adv = rewards.map(function (x) { return useStd ? (sd ? (x - mean) / sd : 0) : x - mean; });
      var W2 = 600, pad = 42, bw = Math.min(34, (W2 - 2 * pad) / G - 5), gap = ((W2 - 2 * pad) - bw * G) / Math.max(1, G - 1);
      var svg = svgBox("GRPO 组内奖励与优势，G=" + G);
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
      svg.appendChild(text(pad, 285, "固定轴 ±3 · 优势 Â_i", { "font-size": 11 }));
      show(svg);
      clearStats();
      addStat("样本 " + rewards.reduce(function (a, b) { return a + b; }, 0) + "/" + G, "");
      addStat("mean", mean.toFixed(2)); addStat("std", sd.toFixed(2));
      note.textContent = "每次重画都重新采样；G 小的时候 mean/std 会明显跳动，全对/全错时 std=0、优势全 0。去掉 critic 省一份与策略同规模的权重与优化器状态，代价是每组 G 次 rollout。";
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
      addStat("当前 loss", loss.toFixed(2));
      addStat("梯度", (beta / (1 + Math.exp(beta * margin))).toFixed(2));
      note.textContent = "β 越大越保守；margin 越大 loss 越小。曲线用 log(1+exp(-βz))，不含参考模型项。";
    }
    draw();
  }

  /* ------------------------------------------------------------------- LoRA */
  function lora() {
    var rank = 16;
    var r = slider("秩 r", 2, 64, 16, 2, function (v) { return v; });
    r.on(draw);
    function draw() {
      rank = r.value;
      var d = 4096, L = 32, params = 2 * rank * d * L / 1e6;
      var ranks = [4, 8, 16, 32, 64];
      if (ranks.indexOf(rank) < 0) ranks.push(rank);
      ranks.sort(function (a, b) { return a - b; });
      var labels = ranks.map(function (x) { return "r=" + x; });
      var vals = ranks.map(function (x) { return 2 * x * d * L / 1e6; });
      barsChart(labels, vals, "LoRA 可训练参数量（M）", function (v) { return v.toFixed(1) + "M"; }, ranks.indexOf(rank));
      clearStats();
      addStat("当前", params.toFixed(1) + "M");
      addStat("占 7B", (params / 7000 * 100).toFixed(2) + "%");
      note.textContent = "每层两个低秩矩阵，参数 2·r·d；这里 d=4096、32 层，未计 bias。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- eval CI */
  function evalq() {
    var n = 100, p = 0.5;
    var s = slider("样本数 n", 10, 1000, 100, 10, function (v) { return v; });
    var q = slider("准确率 p", 0.1, 0.9, 0.5, 0.01, function (v) { return v; });
    s.on(draw); q.on(draw);
    function draw() {
      n = s.value; p = q.value;
      var ns = [10, 20, 50, 100, 200, 500, 1000];
      var ys = ns.map(function (x) { return 1.96 * Math.sqrt(p * (1 - p) / x) * 100; });
      lineChart(ns, ys, "样本数", "95% CI 半宽（百分点）", near(ns, n), function (v) { return v.toFixed(1); });
      clearStats();
      addStat("当前", (1.96 * Math.sqrt(p * (1 - p) / n) * 100).toFixed(1) + " pp");
      addStat("区间", ((p - 1.96 * Math.sqrt(p * (1 - p) / n)) * 100).toFixed(0) + "–" + ((p + 1.96 * Math.sqrt(p * (1 - p) / n)) * 100).toFixed(0) + "%");
      note.textContent = "正态近似：1.96·sqrt(p(1-p)/n)。样本少时区间很宽，别拿 20 条样本宣布模型变好。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- latency */
  function latency() {
    var net = 60, vad = 100, asr = 180, llm = 350, tts = 120;
    var n = slider("网络 ms", 10, 250, 60, 5, function (v) { return v; });
    var vd = slider("VAD 尾点 ms", 20, 300, 100, 10, function (v) { return v; });
    var a = slider("ASR ms", 80, 400, 180, 10, function (v) { return v; });
    var l = slider("LLM 首 token ms", 100, 800, 350, 10, function (v) { return v; });
    var t = slider("TTS 首块 ms", 40, 300, 120, 10, function (v) { return v; });
    n.on(draw); vd.on(draw); a.on(draw); l.on(draw); t.on(draw);
    function draw() {
      net = n.value; vad = vd.value; asr = a.value; llm = l.value; tts = t.value;
      var total = net * 2 + vad + asr + llm + tts;
      var parts = [["网络", net * 2], ["VAD", vad], ["ASR", asr], ["LLM", llm], ["TTS", tts]];
      var svg = svgBox("实时语音端到端延迟预算");
      var x = 30, y = 40, w = 520;
      parts.forEach(function (p, i) {
        var sw = w * p[1] / total;
        svg.appendChild(S("rect", { x: x, y: y, width: sw, height: 36, fill: i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)" }));
        svg.appendChild(text(x + 4, y + 23, p[0], { "font-size": 10, fill: i % 2 ? "#fff" : "#0a0d1a" }));
        x += sw;
      });
      svg.appendChild(text(30, 110, "端到端 " + total + " ms（不含用户说话）", { "font-size": 14, fill: "var(--ink)" }));
      svg.appendChild(text(30, 140, "首音频延迟；VAD 尾点常是最大项。", { "font-size": 11 }));
      show(svg);
      clearStats(); addStat("总计", total + " ms"); addStat("LLM 占比", (llm / total * 100).toFixed(0) + "%");
      note.textContent = "网络按往返两段计；VAD 尾点单独列出，抖动缓冲另计。目标值是产品 SLO，不是物理常数。";
    }
    draw();
  }

  /* --------------------------------------------------------------- capacity */
  function capacity() {
    var replicas = 4, lat = 120;
    var r = slider("副本数", 1, 32, 4, 1, function (v) { return v; });
    var l = slider("单请求延迟 ms", 40, 400, 120, 10, function (v) { return v; });
    r.on(draw); l.on(draw);
    function draw() {
      replicas = r.value; lat = l.value;
      var qps = replicas * 1000 / lat;
      var xs = [1, 2, 4, 8, 16, 32];
      var ys = xs.map(function (x) { return x * 1000 / lat; });
      lineChart(xs, ys, "副本数", "理论 QPS", near(xs, replicas), function (v) { return fmt(v, 0); });
      clearStats(); addStat("QPS", qps.toFixed(0)); addStat("每副本", (1000 / lat).toFixed(1) + " QPS");
      note.textContent = "QPS = 副本数 × 1000/延迟；没算排队与尾延迟，真实容量要留 30% 余量。";
    }
    draw();
  }

  /* ------------------------------------------------------------------ guard */
  function guard() {
    var layers = 3, p = 0.4;
    var l = slider("层数", 1, 6, 3, 1, function (v) { return v; });
    var q = slider("单层拦截率", 0.1, 0.9, 0.4, 0.01, function (v) { return v; });
    l.on(draw); q.on(draw);
    function draw() {
      layers = l.value; p = q.value;
      var xs = [1, 2, 3, 4, 5, 6];
      var ys = xs.map(function (n) { return 1 - Math.pow(1 - p, n); });
      lineChart(xs, ys, "独立层数", "至少一层拦截概率", layers - 1, function (v) { return (v * 100).toFixed(0) + "%"; });
      clearStats(); addStat("组合拦截", (Math.pow(1 - p, layers) < 1 ? ((1 - Math.pow(1 - p, layers)) * 100).toFixed(1) : "0") + "%");
      addStat("漏过", (Math.pow(1 - p, layers) * 100).toFixed(1) + "%");
      note.textContent = "假设各层独立；真实系统相关性高，不能把层数当乘法护城河。";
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
      lineChart(xs, ys, "缓存容量（条目）", "命中率（近似）", xs.indexOf(cap), function (v) { return (v * 100).toFixed(0) + "%"; });
      clearStats(); addStat("命中率", ((1 - Math.exp(-cap / ws)) * 100).toFixed(1) + "%");
      note.textContent = "指数近似，工作集 64 条；容量超过工作集后收益递减。";
    }
    draw();
  }

  /* ------------------------------------------------------------------- rate */
  function rate() {
    var rate = 5, burst = 10;
    var r = slider("补充速率/s", 1, 20, 5, 1, function (v) { return v; });
    var b = slider("桶容量", 1, 30, 10, 1, function (v) { return v; });
    r.on(draw); b.on(draw);
    function draw() {
      rate = r.value; burst = b.value;
      var tokens = burst, out = [];
      for (var s = 0; s < 20; s++) {
        tokens = Math.min(burst, tokens + rate);
        if (tokens >= 1) { tokens -= 1; out.push(tokens); } else out.push(0);
      }
      lineChart(Array.from({ length: out.length }, function (_, i) { return i; }), out, "秒", "桶内 token", -1, function (v) { return fmt(v, 0); });
      clearStats(); addStat("补充", rate + " token/s"); addStat("突发", burst + " 次");
      note.textContent = "每秒补 rate 个 token、每请求耗 1 个；桶容量决定突发上限。";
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
      lineChart(xs, ys, "n", "n log n 操作数", xs.indexOf(Math.round(n)), function (v) { return v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : fmt(v, 0); });
      clearStats(); addStat("n log n", fmt(n * Math.log2(n), 0)); addStat("n²", fmt(n * n, 0));
      note.textContent = "对比 n log n 与 n²；常数项和缓存局部性没算。";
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
      var vals = prec.map(function (p) { return (70e9 * p[1] + 2 * 80 * 8 * 128 * p[1] * ctx * 1000 * 8) / 1e9; });
      barsChart(prec.map(function (p) { return p[0]; }), vals, "70B 权重 + batch8 KV 的显存（GB）", function (v) { return v.toFixed(1) + "G"; });
      clearStats(); addStat("INT4 权重", (70e9 * 0.5 / 1e9).toFixed(1) + " GB");
      note.textContent = "只算权重和 KV，不含激活、碎片与框架开销；低精度会牺牲质量。";
    }
    draw();
  }


  /* --------------------------------------------------------------- scaling */
  function scaling() {
    var params = 7;
    var s = slider("模型参数 B", 0.1, 70, 7, 0.1, function (v) { return v + "B"; });
    s.on(draw);
    function draw() {
      params = s.value;
      var xs = [0.1, 0.3, 1, 3, 7, 13, 30, 70];
      var ys = xs.map(function (n) { return 1.8 * Math.pow(n, -0.07) + 0.6; });
      lineChart(xs, ys, "参数量（B）", "示意 loss", near(xs, params), function (v) { return v.toFixed(2); });
      clearStats(); addStat("当前示意 loss", (1.8 * Math.pow(params, -0.07) + 0.6).toFixed(2));
      addStat("10× 参数", "loss 约降 " + ((1 - Math.pow(10, -0.07)) * 100).toFixed(1) + "%");
      note.textContent = "Power-law 示意，不是某篇论文的拟合；真实缩放还取决于数据量与训练配比。";
    }
    draw();
  }

  /* ------------------------------------------------------------------- RoPE */
  function rope() {
    var dim = 64, theta = 10000;
    var d = slider("维度", 16, 128, 64, 16, function (v) { return v; });
    var t = slider("θ 基数", 1000, 500000, 10000, 1000, function (v) { return v; });
    d.on(draw); t.on(draw);
    function draw() {
      dim = d.value; theta = t.value;
      var xs = []; for (var i = 0; i < dim / 2; i++) xs.push(i);
      var ys = xs.map(function (i) { return Math.pow(theta, -2 * i / dim); });
      lineChart(xs, ys, "维度对 i", "旋转频率", -1, function (v) { return v.toExponential(0); });
      clearStats(); addStat("最低频周期", (2 * Math.PI / ys[ys.length - 1]).toFixed(0) + " tokens");
      addStat("最高频周期", (2 * Math.PI / ys[0]).toFixed(1) + " tokens");
      note.textContent = "频率按 θ^(-2i/d) 衰减；YaRN 改的就是低频部分的缩放。";
    }
    draw();
  }

  /* -------------------------------------------------------------- tokenizer */
  function tokenizer() {
    var merges = 8000;
    var m = slider("merge 次数", 0, 50000, 8000, 500, function (v) { return v; });
    m.on(draw);
    function draw() {
      merges = m.value;
      var vocab = 256 + merges;
      var xs = [0, 1000, 5000, 10000, 20000, 50000];
      var ys = xs.map(function (x) { return 256 + x; });
      lineChart(xs, ys, "BPE merge 步数", "词表大小", near(xs, merges), function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + "k" : fmt(v, 0); });
      clearStats(); addStat("词表", vocab >= 1000 ? (vocab / 1000).toFixed(1) + "k" : String(vocab));
      addStat("每 1k 字符", "约 " + Math.max(1, Math.round(1000 / (2 + merges / 8000)) ) + " tokens");
      note.textContent = "示意：词表 ≈ 基础字符 + merge 数；实际压缩率取决于语料。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- memory */
  function memory() {
    var params = 7, batch = 4;
    var p = slider("参数 B", 1, 70, 7, 1, function (v) { return v + "B"; });
    var b = slider("batch", 1, 32, 4, 1, function (v) { return v; });
    p.on(draw); b.on(draw);
    function draw() {
      params = p.value; batch = b.value;
      var full = params * 16 + batch * params * 0.12;
      var lora = params * 2 + 0.04 + batch * params * 0.12;
      var qlora = params * 0.5 + 0.04 + batch * params * 0.12;
      var vals = [full, lora, qlora];
      barsChart(["全量", "LoRA", "QLoRA"], vals, "训练显存估算（GB）", function (v) { return v.toFixed(1) + "G"; });
      clearStats(); addStat("全量", full.toFixed(1) + " GB"); addStat("QLoRA", qlora.toFixed(1) + " GB");
      note.textContent = "全量 16 B/参数（bf16 权重 2 + 梯度 2 + fp32 主权重 8 + 动量 4）；LoRA 仍驻留 bf16 基座 2 B/参数；QLoRA 基座 4-bit 0.5 B/参数；激活按 batch 粗估。";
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
      lineChart(xs, ys, "KL(π || ref)", "奖励 − β·KL", Math.round(kl * 5), function (v) { return v.toFixed(2); });
      clearStats();
      var obj = 2.5 * (1 - Math.exp(-0.5 * kl)) - beta * kl;
      addStat("目标", obj.toFixed(2)); addStat("β·KL", (beta * kl).toFixed(2));
      note.textContent = "β 是惩罚系数，不是直接控制 KL 的旋钮：KL 是优化后的结果。曲线用饱和奖励示意，不是某模型的真实奖励。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- vision */
  function vision() {
    var size = 336;
    var s = slider("图像边长 px", 224, 896, 336, 16, function (v) { return v; });
    s.on(draw);
    function draw() {
      size = s.value;
      var patch = 14;
      var xs = [224, 336, 448, 672, 896];
      var ys = xs.map(function (x) { return Math.pow(x / patch, 2) + 1; });
      lineChart(xs, ys, "图像边长", "视觉 token 数", near(xs, size), function (v) { return v >= 1000 ? (v / 1000).toFixed(1) + "k" : fmt(v, 0); });
      clearStats(); addStat("token", fmt(Math.pow(size / patch, 2) + 1, 0)); addStat("14px patch", "含 1 个 cls/连接 token");
      note.textContent = "按 14px patch 计算；动态分辨率会把大图切成多个 tile，token 再乘 tile 数。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- chunk */
  function chunk() {
    var size = 512, overlap = 0.15;
    var s = slider("块大小", 128, 1024, 512, 32, function (v) { return v; });
    var o = slider("重叠", 0, 0.5, 0.15, 0.01, function (v) { return (v * 100).toFixed(0) + "%"; });
    s.on(draw); o.on(draw);
    function draw() {
      size = s.value; overlap = o.value;
      var xs = [128, 256, 384, 512, 640, 768, 1024];
      var ys = xs.map(function (x) { return (1 - overlap) * 120 / x; });
      lineChart(xs, ys, "块大小", "边界切断风险（示意）", near(xs, size), function (v) { return (v * 100).toFixed(1) + "%"; });
      clearStats(); addStat("风险", ((1 - overlap) * 120 / size * 100).toFixed(1) + "%");
      addStat("块数/1k 字", fmt(1000 / size, 1));
      note.textContent = "示意模型：块越大边界越少，重叠越高风险越低；真实分块要按语义单元切。";
    }
    draw();
  }

  /* ----------------------------------------------------------------- spec */
  function spec() {
    var alpha = 0.7, k = 4;
    var a = slider("接受率 α", 0.1, 0.95, 0.7, 0.05, function (v) { return v.toFixed(2); });
    var kk = slider("草稿长度 k", 1, 8, 4, 1, function (v) { return v; });
    a.on(draw); kk.on(draw);
    function draw() {
      alpha = a.value; k = kk.value;
      var xs = [0.1, 0.3, 0.5, 0.7, 0.9, 0.95];
      var ys = xs.map(function (p) { return 1 / (1 - p + p / k); });
      lineChart(xs, ys, "接受率 α", "理论加速比", near(xs, alpha), function (v) { return v.toFixed(1) + "×"; });
      clearStats(); addStat("加速", (1 / (1 - alpha + alpha / k)).toFixed(1) + "×");
      note.textContent = "理想公式；草稿模型的额外开销和拒绝后的重算没算进去。";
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
      lineChart(xs, ys, "batch", "吞吐（相对）", near(xs, batch), function (v) { return v.toFixed(0); });
      clearStats(); addStat("吞吐", (batch / (0.2 + batch * 0.01)).toFixed(1)); addStat("单请求延迟", (20 + batch).toFixed(0) + " ms");
      note.textContent = "示意服务时间随 batch 线性增加；真实系统要看显存上限与 SLO。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- forget */
  function forget() {
    var steps = 1000;
    var s = slider("微调步数", 0, 5000, 1000, 100, function (v) { return v; });
    s.on(draw);
    function draw() {
      steps = s.value;
      var xs = [0, 500, 1000, 2000, 3000, 5000];
      var full = xs.map(function (x) { return Math.exp(-x / 2500) * 100; });
      var lora = xs.map(function (x) { return Math.exp(-x / 6000) * 100; });
      var W2 = 600, H2 = 300, ml = 50, mr = 16, mt = 24, mb = 36;
      var svg = svgBox("灾难性遗忘：旧任务保留率随步数变化");
      var x = function (i) { return ml + i / (xs.length - 1) * (W2 - ml - mr); };
      var y = function (v) { return H2 - mb - v / 100 * (H2 - mt - mb); };
      [0, 25, 50, 75, 100].forEach(function (g) {
        svg.appendChild(S("line", { x1: ml, y1: y(g), x2: W2 - mr, y2: y(g), stroke: "var(--rule-soft)" }));
        svg.appendChild(text(ml - 8, y(g) + 4, g + "%", { "text-anchor": "end" }));
      });
      svg.appendChild(S("polyline", { points: full.map(function (v, i) { return x(i) + "," + y(v); }).join(" "), fill: "none", stroke: "var(--wrong, #b0344d)", "stroke-width": 2 }));
      svg.appendChild(S("polyline", { points: lora.map(function (v, i) { return x(i) + "," + y(v); }).join(" "), fill: "none", stroke: "var(--blueprint)", "stroke-width": 2 }));
      svg.appendChild(text(ml, H2 - 12, "全量微调（红） vs LoRA（蓝）"));
      show(svg);
      clearStats(); addStat("全量保留", (Math.exp(-steps / 2500) * 100).toFixed(0) + "%"); addStat("LoRA 保留", (Math.exp(-steps / 6000) * 100).toFixed(0) + "%");
      note.textContent = "指数遗忘示意；真实保留率要靠旧任务评测集量，不能只看训练 loss。";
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
      barsChart(models.map(function (m) { return m[0]; }), vals, "每百万 token 的相对成本（示意）", function (v) { return "$" + v.toFixed(2); });
      clearStats(); addStat("7B/8k", "$0.15"); addStat("70B/8k", "$1.20");
      note.textContent = "按公开 API 量级的示意价；自建还要算 GPU 利用率与闲置。";
    }
    draw();
  }


  /* --------------------------------------------------------------- distill */
  function distill() {
    var student = 1, T = 2;
    var s = slider("学生参数量 B", 0.1, 7, 1, 0.1, function (v) { return v + "B"; });
    var t = slider("温度 T", 1, 10, 2, 0.5, function (v) { return v; });
    s.on(draw); t.on(draw);
    function draw() {
      student = s.value; T = t.value;
      var xs = [0.1, 0.3, 0.5, 1, 3, 7];
      var ys = xs.map(function (n) { return 1 - Math.exp(-n * 1.2) * (0.55 + 0.1 * Math.log(T)); });
      lineChart(xs, ys, "学生参数量（B）", "相对教师能力（示意）", near(xs, student), function (v) { return (v * 100).toFixed(0) + "%"; });
      clearStats(); addStat("学生", student + "B"); addStat("软标签熵倍率", "T=" + T);
      note.textContent = "示意：T 提高软标签信息，但学生容量太小会先饱和；不是某模型的实测准确率。";
    }
    draw();
  }

  /* ---------------------------------------------------------------- stream */
  function stream() {
    var chunk = 64, buffer = 0;
    var c = slider("chunk 字节", 1, 512, 64, 1, function (v) { return v; });
    c.on(draw);
    function draw() {
      chunk = c.value;
      var payload = 'data: {"text":"' + "x".repeat(80) + '"}\n\n';
      var frames = 0, partial = 0, maxBuf = 0;
      for (var i = 0; i < payload.length; i += chunk) {
        buffer += Math.min(chunk, payload.length - i);
        if (payload.slice(i, i + chunk).indexOf("\n\n") >= 0 || (buffer >= 84 && frames === 0)) { frames++; buffer = 0; }
        else partial++;
        maxBuf = Math.max(maxBuf, buffer);
      }
      var svg = svgBox("SSE 分块：chunk=" + chunk + " 字节");
      svg.appendChild(text(20, 30, "payload 84 字节 · 以空行分帧", { "font-size": 12, fill: "var(--ink)" }));
      var bars = [["完成帧", frames], ["未完成块", partial], ["峰值缓冲", maxBuf]];
      bars.forEach(function (b, i) {
        var y = 70 + i * 55;
        svg.appendChild(text(20, y + 18, b[0], { "font-size": 12 }));
        svg.appendChild(S("rect", { x: 150, y: y, width: Math.min(400, b[1] * 3), height: 24, fill: i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)" }));
        svg.appendChild(text(560, y + 18, String(b[1]), { "text-anchor": "end", "font-size": 12 }));
      });
      show(svg); clearStats(); addStat("完成帧", frames); addStat("峰值缓冲", maxBuf + " B");
      note.textContent = "按字节切块、遇空行分帧；chunk 小于一帧时缓冲必须跨块保留，否则会在 JSON 字符串中间截断。";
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
      var ttft = prompt / 10000 * 1000;            // prefill 10k tok/s, illustrative
      var tpot = 140e9 / 3.35e12 * 1000;           // 70B bf16 weights / H100 bandwidth
      var total = ttft + output * tpot;
      var labels = ["TTFT", "TPOT", "总延迟", "吞吐/s"];
      var vals = [ttft, tpot, total, batch / (tpot / 1000)];
      barsChart(labels, vals, "prefill/decode 延迟（ms）与吞吐", function (v) { return v >= 100 ? v.toFixed(0) : v.toFixed(1); });
      clearStats(); addStat("TTFT", ttft.toFixed(0) + " ms"); addStat("TPOT", tpot.toFixed(1) + " ms"); addStat("总", total.toFixed(0) + " ms");
      note.textContent = "prefill 10k tok/s 为示意；TPOT = 权重字节/带宽（70B bf16 / 3.35TB/s）。实际受 KV 与并行影响。";
    }
    draw();
  }


  /* --------------------------------------------------------------- forward */
  function forward() {
    var seq = 512, batch = 1;
    var s = slider("序列长度", 64, 2048, 512, 64, function (v) { return v; });
    var b = slider("batch", 1, 16, 1, 1, function (v) { return v; });
    s.on(draw); b.on(draw);
    function draw() {
      seq = s.value; batch = b.value;
      var tensors = [["hidden", 4096], ["FFN", 11008], ["vocab logits", 128000]];
      var vals = tensors.map(function (t) { return batch * seq * t[1] * 2 / 1e6; });
      barsChart(tensors.map(function (t) { return t[0]; }), vals, "单层张量占用（MB, bf16）", function (v) { return v.toFixed(1) + "M"; });
      clearStats(); addStat("token 数", batch * seq); addStat("logits", vals[2].toFixed(0) + " MB");
      note.textContent = "只算单层激活与 logits 的 bf16 字节；真实前向还有 attention 中间张量与 KV。";
    }
    draw();
  }

  /* --------------------------------------------------------- observability */
  function obs() {
    var sample = 10;
    var s = slider("trace 采样 %", 1, 100, 10, 1, function (v) { return v + "%"; });
    s.on(draw);
    function draw() {
      sample = s.value;
      var reqs = 1e6, spans = 8, bytes = 2e3;
      var storage = reqs * (sample / 100) * spans * bytes / 1e9;
      var coverage = Math.min(100, 25 + sample * 0.75);
      barsChart(["trace 覆盖", "span 完整度", "成本可见", "反馈闭环"], [coverage, coverage * 0.8, 60, 40], "可观测性覆盖（示意 %）", function (v) { return v.toFixed(0) + "%"; });
      clearStats(); addStat("采样", sample + "%"); addStat("存储/百万请求", storage.toFixed(1) + " GB");
      note.textContent = "覆盖比例是分层采样的示意；没有 trace 就只能看到聚合指标，无法定位单次失败。";
    }
    draw();
  }

/* ------------------------------------------------------- text-to-sql schema */
/* 数千张表的 schema linking：shortlist 提高召回，但 prompt 随 k 线性变贵；
   全量 schema 很快越过上下文预算。以下常数均为示意标定。 */
function schema() {
  var TOK_TABLE = 40;   // 每表：表名 + 描述 + 12 列（列名按 ~2.5 token/列估）
  var TOK_JOIN = 8;     // shortlist 内补主外键 / join 路径行
  var TOK_PROMPT = 500; // system、问题、输出格式与少量 few-shot
  var BUDGET = 32768;   // 示意上下文预算，仅用于演示溢出，不是厂商参数
  var N = 3000, k = 20, tokenView = false;

  var sN = slider("表数量", 100, 10000, 3000, 100, function (v) { return v; });
  var sK = slider("shortlist k", 1, 50, 20, 1, function (v) { return v; });
  var cT = check("看 token 预算", false);
  sN.on(draw); sK.on(draw); cT.on(draw);

  function hitRate(n, kk) { return 1 - Math.exp(-kk / (Math.pow(n, 0.35) / 1.8)); }
  function tok(v) { return v >= 1000 ? (v / 1000).toFixed(1) + "k" : fmt(v, 0); }
  function pct(v, d) { return (v * 100).toFixed(d == null ? 0 : d) + "%"; }

  function draw() {
    N = sN.value; k = Math.round(sK.value); tokenView = cT.value;
    var full = TOK_PROMPT + N * TOK_TABLE;
    var shortlist = TOK_PROMPT + k * (TOK_TABLE + TOK_JOIN);
    var hit = hitRate(N, k);
    var recall = hit * hit; // 双表 join：两张必需表都进 shortlist 才算命中
    var fit = Math.floor((BUDGET - TOK_PROMPT) / TOK_TABLE);

    if (tokenView) {
      barsChart(["全量 schema", "shortlist k", "示意预算"], [full, shortlist, BUDGET],
        "prompt token 占用：全量 " + tok(full) + " vs 预算 " + tok(BUDGET),
        function (v) { return tok(v); });
    } else {
      var ks = [], ys = [], i, h;
      for (i = 1; i <= 50; i++) { ks.push(i); h = hitRate(N, i); ys.push(h * h); }
      lineChart(ks, ys, "shortlist k（表）", "schema linking recall（示意）", k - 1,
        function (v) { return pct(v, 0); });
    }

    clearStats();
    addStat("全量 prompt", tok(full) + " tok");
    addStat("shortlist", tok(shortlist) + " tok");
    addStat("全量占预算", pct(full / BUDGET, 0) + (full > BUDGET ? "，溢出" : ""));
    addStat("recall@k（双表）", pct(recall, 1));
    addStat("预算可容表数", fmt(fit, 0));

    note.textContent = "假设每表 40 token（表名+描述+12 列）、shortlist 每表再加 8 token 的 join 路径、固定开销 500 token；32k 预算为示意，不是任何厂商的真实限制。"
      + "单表命中率取 1−e^(−k/(N^0.35/1.8))，双表 join 取平方：这是标定曲线，不是基准实测；列值索引与 few-shot 未计入。"
      + "全量 schema 只有前 " + fmt(fit, 0) + " 张表放得下，之后必须靠 shortlist。";
  }
  draw();
}

/* ANN index lab: flat exact search vs HNSW graph vs IVF-PQ.
   All numbers are an illustrative analytical model, not vendor benchmarks. */
function ann() {
  var N = 1e6;          // vectors in the collection
  var D = 768;          // embedding dimension
  var M = 32;           // HNSW max links per layer (layer 0 uses 2M)
  var NLIST = 1024;     // IVF coarse centroids
  var PQBYTES = 96;     // 96 subquantizers x 8 bit = 96 B/vector
  var FLOP_RATE = 18e9; // illustrative single-core effective dot-product rate
  var PQ_RATE = 25e9;   // illustrative byte-table lookup rate
  var H_A = 0.137, H_TAU = 49.7, H_KP = 0.18; // HNSW recall curve calibration
  var V_CAP = 0.985, V_A = 0.55, V_TAU = 14, V_KP = 0.12; // IVF-PQ recall curve

  H = 150; // three stacked panels share the stage

  var order = ["flat", "hnsw", "ivfpq"];
  var names = { flat: "Flat", hnsw: "HNSW", ivfpq: "IVF-PQ" };
  var type = "hnsw", knob = 64, k = 10;

  /* ------------------------------------------------------------- controls */
  var picker = E("span", "ann-picker");
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-label", "索引类型");
  picker.style.display = "inline-flex";
  picker.style.flexWrap = "wrap";
  picker.style.gap = "6px";
  picker.style.alignItems = "center";
  picker.appendChild(E("span", "", "索引 "));
  ctrls.appendChild(picker);

  var btns = order.map(function (id) {
    var b = E("button", "btn", names[id]);
    b.type = "button";
    b.setAttribute("aria-pressed", id === type ? "true" : "false");
    b.addEventListener("click", function () { type = id; draw(); });
    picker.appendChild(b);
    return b;
  });

  var efCtl = slider("efSearch", 1, 200, knob, 1, function (v) { return v; });
  var efLabel = efCtl.input.parentNode.querySelector("span");
  var kCtl = slider("k", 1, 20, k, 1, function (v) { return v; });
  efCtl.on(draw);
  kCtl.on(draw);

  /* ---------------------------------------------------------------- model */
  function recallAt(x) {
    if (type === "flat") return 1;
    if (type === "hnsw") {
      var e = Math.max(x, k);
      return Math.min(0.999, 1 - H_A * Math.exp(-e / H_TAU) * Math.pow(k / 10, H_KP));
    }
    return Math.min(V_CAP, Math.max(0, V_CAP -
      V_A * Math.exp(-x / V_TAU) * Math.pow(k / 10, V_KP)));
  }

  function p99At(x) {
    if (type === "flat") {
      return 0.5 + 1000 * N * D * 2 / (FLOP_RATE * 0.88);
    }
    if (type === "hnsw") {
      var e = Math.max(x, k);
      var dists = e * (M + 1) + 2 * Math.ceil(Math.log(N) / Math.log(M)) * M;
      return 0.09 + 1000 * dists * D * 2 / (FLOP_RATE * 0.70);
    }
    var vecs = x * (N / NLIST);
    return 0.06 + 1000 * vecs * PQBYTES / (PQ_RATE * 0.60);
  }

  function memOf(id) {
    if (id === "flat") return (D * 4 + 8) * N / 1e9;
    if (id === "hnsw") return (D * 4 + (2 * M + M) * 4 + 8) * N / 1e9;
    return ((PQBYTES + 8) * N + NLIST * D * 4) / 1e9;
  }

  function memFmt(v) {
    return v >= 1 ? v.toFixed(2) + " GB" : (v * 1000).toFixed(0) + " MB";
  }
  function msFmt(v) {
    return v >= 10 ? v.toFixed(0) + " ms" : v >= 1 ? v.toFixed(1) + " ms" : v.toFixed(2) + " ms";
  }
  function latFmt(v) {
    return v >= 10 ? v.toFixed(0) : v.toFixed(2);
  }

  /* ----------------------------------------------------------------- draw */
  function draw() {
    knob = efCtl.value;
    k = kCtl.value;

    btns.forEach(function (b, i) {
      var on = order[i] === type;
      b.className = "btn" + (on ? " btn-solid" : "");
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    efLabel.textContent = type === "flat" ? "efSearch（Flat 全扫）" : type === "hnsw" ? "efSearch" : "nprobe";
    efCtl.out.textContent = type === "flat" ? "全扫" : String(knob);

    var xs = [];
    for (var i = 1; i <= 200; i++) xs.push(i);
    var recalls = xs.map(recallAt);
    var lats = xs.map(p99At);

    lineChart(xs, recalls, "efSearch / nprobe", "recall@" + k, knob - 1, function (v) {
      return (v * 100).toFixed(0) + "%";
    });
    var svgR = stage.firstChild;
    stage.removeChild(svgR);

    lineChart(xs, lats, "efSearch / nprobe", "p99 延迟（ms）", knob - 1, latFmt);
    var svgL = stage.firstChild;
    stage.removeChild(svgL);

    var memLabels = ["Flat 精确", "HNSW 图索引", "IVF-PQ 量化"];
    var memVals = order.map(memOf);
    barsChart(memLabels, memVals, "构建后常驻内存（GB）：Flat / HNSW / IVF-PQ", memFmt, null);
    var svgM = stage.firstChild;
    stage.removeChild(svgM);

    /* Outline the selected index row instead of recolouring the other bars. */
    var active = order.indexOf(type);
    var rowH = Math.min(38, (H - 20) / memLabels.length);
    svgM.appendChild(S("rect", {
      x: 146, y: 10 + active * rowH + 2,
      width: W - 150 - 48 + 8, height: 28,
      fill: "none", stroke: "var(--ink)", "stroke-width": 1.5
    }));
    svgM.appendChild(text(W - 8, H - 6, "构建后常驻 · 线性刻度", {
      "text-anchor": "end", "font-size": 10
    }));

    svgL.style.borderTop = "1px dashed var(--rule-soft)";
    svgM.style.borderTop = "1px dashed var(--rule-soft)";
    stage.innerHTML = "";
    stage.appendChild(svgR);
    stage.appendChild(svgL);
    stage.appendChild(svgM);

    var recall = recallAt(knob);
    var p99 = p99At(knob);
    var mem = memOf(type);
    clearStats();
    addStat("索引", names[type] + (type === "flat" ? "（精确）" : ""));
    addStat("recall@" + k, (recall * 100).toFixed(1) + "%");
    addStat("p99", msFmt(p99));
    addStat("常驻内存", memFmt(mem));
    addStat("扫描", type === "flat" ? "全量 1M" :
      type === "hnsw" ? "ef=" + Math.max(knob, k) + " × " + M :
        "nprobe=" + knob + " × ~977");
    note.textContent = "示意常数：N=100 万、d=768、fp32；HNSW M=32；IVF nlist=1024、PQ 96 字节（8× 压缩）；单核有效点积 18 GFLOP/s、PQ 查表 25 GOPS。recall 曲线：HNSW 用 1−0.137·e^(−ef/49.7)（ef<k 时按 k），IVF-PQ 用 0.985−0.55·e^(−nprobe/14)，0.985 是 96B 量化的上限；Flat 全扫恒为 1。p99 按中位数 ×1.3–1.6 估算；HNSW 内存 = 原向量 + 约 3×M 条边/向量，IVF-PQ 内存 = 96B 码 + id + 质心。全部为解析示意，不是厂商实测。";
  }

  draw();
}

  /* ---------------------------------------------------------------- barge-in */
  function barge() {
    var onset = 100, asrPartial = 150, ttsStop = 80, utter = 1600, endpad = 300, tol = 200;
    var needPartial = false, aec = true, cancelDeep = true;

    var s1 = slider("VAD 起始确认", 20, 400, onset, 10, function (v) { return v + " ms"; });
    var s2 = slider("ASR 首个 partial", 40, 600, asrPartial, 10, function (v) { return v + " ms"; });
    var s3 = slider("TTS 停播延迟", 30, 400, ttsStop, 10, function (v) { return v + " ms"; });
    var s4 = slider("用户这句话", 400, 4000, utter, 100, function (v) { return v + " ms"; });
    var s5 = slider("VAD 尾点", 100, 800, endpad, 50, function (v) { return v + " ms"; });
    var s6 = slider("可容忍重叠", 0, 600, tol, 20, function (v) { return v + " ms"; });
    var c1 = check("等 partial 再停", needPartial);
    var c2 = check("AEC 回声消除", aec);
    var c3 = check("取消贯穿 LLM+TTS", cancelDeep);
    [s1, s2, s3, s4, s5, s6].forEach(function (s) { s.on(draw); });
    c1.on(draw); c2.on(draw); c3.on(draw);

    function tw(s) {
      var w = 0;
      for (var i = 0; i < s.length; i++) w += s.charCodeAt(i) > 255 ? 13 : 7.8;
      return w;
    }

    function draw() {
      onset = s1.value; asrPartial = s2.value; ttsStop = s3.value;
      utter = s4.value; endpad = s5.value; tol = s6.value;
      needPartial = c1.value; aec = c2.value; cancelDeep = c3.value;

      var cancelAt = needPartial ? onset + asrPartial : onset;
      var stopAt = cancelAt + ttsStop;
      var replyAt = Math.max(stopAt, utter + endpad);
      var overlap = Math.max(0, stopAt);
      var hold = Math.max(0, replyAt - stopAt);
      var ok = overlap <= tol;

      var labW = W <= 460 ? 58 : 74, padR = 12;
      var tMin = -160;
      var tMax = Math.max(replyAt, utter + endpad) + 160;
      if (tMax < 900) tMax = 900;
      var x = function (t) { return labW + (t - tMin) / (tMax - tMin) * (W - labW - padR); };

      var svg = svgBox("打断时间线：用户在 0 ms 开口，Agent 在 " + stopAt + " ms 静音，重叠 " + overlap + " ms");
      svg.appendChild(text(labW, 16, "t=0 用户开口；Agent 已在播放", { "font-size": 11 }));

      // 重叠区：用户已开口，Agent 还在说
      svg.appendChild(S("rect", { x: x(0), y: 26, width: Math.max(1, x(stopAt) - x(0)), height: 52,
        fill: ok ? "rgba(53,83,255,.07)" : "rgba(176,52,77,.16)" }));

      // 用户语音 + 尾点静音
      svg.appendChild(S("rect", { x: x(0), y: 30, width: Math.max(1, x(utter) - x(0)), height: 18,
        fill: "rgba(53,83,255,.42)", stroke: "var(--blueprint)" }));
      svg.appendChild(S("rect", { x: x(utter), y: 30, width: Math.max(1, x(utter + endpad) - x(utter)), height: 18,
        fill: "none", stroke: "var(--rule-soft)", "stroke-dasharray": "4 3" }));
      svg.appendChild(text(labW - 6, 44, "用户", { "text-anchor": "end", "font-size": 12, fill: "var(--ink)" }));

      // Agent 语音：从窗口左端一直说到停播
      svg.appendChild(S("rect", { x: x(tMin), y: 58, width: Math.max(1, x(stopAt) - x(tMin)), height: 18,
        fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)" }));
      svg.appendChild(text(labW - 6, 72, "Agent", { "text-anchor": "end", "font-size": 12, fill: "var(--ink)" }));

      // 事件：检测 / partial / 取消 / 静音 / 可回复
      var evs = [];
      if (needPartial) {
        evs.push({ t: onset, s: "VAD", c: "var(--blueprint)", dash: true });
        evs.push({ t: onset + asrPartial, s: "ASR+取消", c: "var(--blueprint)", dash: false });
      } else {
        evs.push({ t: onset, s: "VAD·取消", c: "var(--blueprint)", dash: false });
        evs.push({ t: onset + asrPartial, s: "ASR", c: "var(--ink-mute)", dash: true });
      }
      evs.push({ t: stopAt, s: "静音", c: "var(--wrong, #b0344d)", dash: false });
      evs.push({ t: replyAt, s: "可回复", c: "var(--ink)", dash: false });

      evs.forEach(function (ev) {
        var px = x(ev.t);
        var g = { x1: px, y1: 26, x2: px, y2: 96, stroke: ev.c, "stroke-width": ev.dash ? 1 : 1.6, opacity: ev.dash ? 0.5 : 0.95 };
        if (ev.dash) g["stroke-dasharray"] = "3 3";
        svg.appendChild(S("line", g));
        svg.appendChild(S("circle", { cx: px, cy: 98, r: 3, fill: ev.dash ? "var(--bg)" : ev.c, stroke: ev.c }));
      });

      // 标签三行错位，clamp 在绘图区内
      var rowEnd = [-1e9, -1e9, -1e9], rowY = [114, 132, 150];
      evs.forEach(function (ev) {
        var px = x(ev.t), w = tw(ev.s);
        var cx = Math.max(labW + w / 2, Math.min(W - padR - w / 2, px));
        var row = 0;
        while (row < 3 && cx - w / 2 < rowEnd[row] + 6) row++;
        if (row > 2) row = 2;
        rowEnd[row] = cx + w / 2;
        svg.appendChild(text(cx, rowY[row], ev.s, { "text-anchor": "middle", "font-size": 11, fill: ev.c }));
        if (Math.abs(cx - px) > 1) {
          svg.appendChild(S("line", { x1: px, y1: 100, x2: cx, y2: rowY[row] - 12, stroke: "var(--rule-soft)" }));
        }
      });

      var verdict = ok ? ("及时停住：重叠 " + overlap + " ≤ " + tol + " ms")
        : ("抢话 +" + (overlap - tol) + " ms（重叠 " + overlap + "）");
      svg.appendChild(text(labW, 174, verdict, { "font-size": 13, fill: ok ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));

      // 时间轴
      var ay = 190;
      svg.appendChild(S("line", { x1: labW, y1: ay, x2: W - padR, y2: ay, stroke: "var(--ink)" }));
      var span = tMax - tMin;
      var step = span <= 1600 ? 200 : span <= 3200 ? 500 : span <= 6000 ? 1000 : 2000;
      for (var t = 0; t <= tMax; t += step) {
        var px = x(t);
        if (px > W - padR - 26) break;
        svg.appendChild(S("line", { x1: px, y1: ay, x2: px, y2: ay + 5, stroke: "var(--ink)" }));
        svg.appendChild(text(px, ay + 16, String(t), { "text-anchor": "middle", "font-size": 10,
          fill: t === 0 ? "var(--ink)" : "var(--ink-mute)" }));
      }
      svg.appendChild(text(W - padR, ay + 16, "ms", { "text-anchor": "end", "font-size": 10 }));

      // 响应拆解（按比例，不对齐时间轴）
      var parts = [["VAD " + onset, onset, "var(--blueprint)"],
        [" + ASR " + (needPartial ? asrPartial : 0), needPartial ? asrPartial : 0, "var(--ink-mute)"],
        [" + TTS " + ttsStop, ttsStop, "var(--lab-brown-1, #8a5a2b)"],
        [" = " + stopAt + " ms", 0, "var(--ink)"]];
      var cx2 = labW, cy2 = 226;
      parts.forEach(function (p) {
        var w = tw(p[0]);
        if (cx2 + w > W - padR) return;
        svg.appendChild(text(cx2, cy2, p[0], { "font-size": 11, fill: p[2] }));
        cx2 += w + 2;
      });
      var by = 236, bx = labW, bw = W - labW - padR;
      var total = Math.max(1, onset + (needPartial ? asrPartial : 0) + ttsStop);
      var sx = bx;
      [[onset, "var(--blueprint)"], [needPartial ? asrPartial : 0, "var(--ink-mute)"], [ttsStop, "var(--lab-brown-1, #8a5a2b)"]]
        .forEach(function (seg) {
          if (seg[0] <= 0) return;
          var sw = bw * seg[0] / total;
          svg.appendChild(S("rect", { x: sx, y: by, width: Math.max(1, sw - 1), height: 14, fill: seg[1],
            opacity: seg[1] === "var(--ink-mute)" ? 0.45 : 1 }));
          sx += sw;
        });
      svg.appendChild(S("line", { x1: bx, y1: by + 14, x2: W - padR, y2: by + 14, stroke: "var(--ink)", "stroke-width": 1 }));

      var warn = "";
      if (!aec) warn = "AEC 关：回声会自打断，上面数字不成立";
      else if (!cancelDeep) warn = "取消没贯穿：旧合成可能漏到下一轮";
      else if (stopAt > utter) warn = "用户说完 " + (stopAt - utter) + " ms 后 Agent 才静音";
      var foot = needPartial ? "静音 = 音频真的停；可回复要等尾点结束"
        : "虚线 = 没等的那次 ASR；可回复要等尾点";
      svg.appendChild(text(labW, 274, warn || foot, { "font-size": 11,
        fill: warn ? "var(--wrong, #b0344d)" : "var(--ink-mute)" }));
      show(svg);

      clearStats();
      addStat("静音时刻", stopAt + " ms");
      addStat("重叠", overlap + " ms");
      addStat("判定", !aec ? "自打断" : (ok ? "及时" : "抢话"));
      addStat("说完时", stopAt <= utter ? "已静音" : "仍在说");
      addStat("可回复", replyAt + " ms");
      addStat("静默期", hold + " ms");
      note.textContent = "静音时刻 = VAD " + onset + (needPartial ? " + ASR " + asrPartial : " + 0（不等 partial）")
        + " + TTS " + ttsStop + " = " + stopAt + " ms；重叠超过容忍 " + tol + " ms 即抢话。"
        + (needPartial ? "等 partial 多花 " + asrPartial + " ms，换更少的误停。" : "只看 VAD 最快，但咳嗽与背景音会误停。")
        + "可回复还要等尾点 " + endpad + " ms。默认值是示意量级，不是任何产品的实测 SLO；换成你自己系统的 p50/p95 才有决策价值。";
    }
    draw();
  }



  /* -------------------------------------------------------------- judge bias */
  function judge() {
    var N = 16, SIG = 0.12, POS = 0.10, VAMP = 0.16, SCALE = 0.62;
    var n = 3, swap = false, lenfix = false, calfix = false, seed = 20261215;

    /* 固定样本集：人工分从 12 到 88，长度与质量无关（正弦分布，避免与 q 共线）。
       长度偏置因此表现为与 x 无关的上下条纹，而不是一条被旋转的直线。 */
    var qs = [], lens = [], noise = [], calA = 0, calB = 0;
    for (var i = 0; i < N; i++) {
      qs.push(0.12 + 0.76 * i / (N - 1));
      lens.push(0.5 + 0.42 * Math.sin(i * 1.7 + 0.6));
    }
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    function nrm() {
      var u = Math.max(1e-9, rnd()), v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    function refill() {
      noise = [];
      for (var a = 0; a < N; a++) {
        var row = [];
        for (var b = 0; b < 20; b++) row.push(nrm() * SIG);
        noise.push(row);
      }
      /* 校准系数本身的估计误差：来自有限的人工校准集，换更多评委样本也压不掉 */
      calA = nrm() * 0.015; calB = nrm() * 0.03;
    }
    refill();

    /* 生成一条序列。每个开关只控制对应的一项：
       未校准 → 评委刻度被压到 0.62 倍；未换位 → 固定 A 在前的 +10pp；
       未分层 → 长度 ±16pp。三项互相独立，便于看清各自的贡献。 */
    function series(fixPos, fixLen, fixScale, samples) {
      var out = [];
      for (var k = 0; k < N; k++) {
        var q = qs[k];
        var lat = fixScale ? q : 0.5 + SCALE * (q - 0.5);
        var p = fixPos ? 0 : POS;
        var v = fixLen ? 0 : VAMP * (lens[k] - 0.5) * 2;
        var acc = 0;
        for (var j = 0; j < samples; j++) acc += noise[k][j];
        out.push(lat + p + v + acc / samples + (fixScale ? calA + calB * q : 0));
      }
      return out;
    }

    function summarize(m) {
      var mq = 0, mm = 0, vq = 0, vm = 0, cv = 0, ae = 0, se = 0, k, e;
      for (k = 0; k < N; k++) { mq += qs[k]; mm += m[k]; }
      mq /= N; mm /= N;
      for (k = 0; k < N; k++) {
        var dq = qs[k] - mq, dm = m[k] - mm;
        vq += dq * dq; vm += dm * dm; cv += dq * dm;
        e = m[k] - qs[k];
        ae += Math.abs(e); se += e;
      }
      var slope = cv / vq;
      return { slope: slope, r: cv / Math.sqrt(vq * vm), mae: ae / N, bias: se / N,
        icpt: mm - slope * mq };
    }

    var nu = slider("每项采样 n", 1, 20, 3, 1, function (v) { return v + " 次"; });
    var cs = check("位置交换 A/B", false);
    var cl = check("长度分层", false);
    var cc = check("刻度校准", false);
    nu.on(draw); cs.on(draw); cl.on(draw); cc.on(draw);

    var re = E("button", "btn", "重新采样"); re.type = "button"; ctrls.appendChild(re);
    re.addEventListener("click", function () { seed = (seed + 7919) >>> 0; refill(); draw(); });

    function draw() {
      n = nu.value; swap = cs.value; lenfix = cl.value; calfix = cc.value;
      var raw = series(swap, lenfix, calfix, n);
      var cor = series(true, true, true, n);
      var sr = summarize(raw), sc = summarize(cor);
      var hw = 1.96 * SIG / Math.sqrt(n);

      var ml = 46, mr = 16, mt = 28, mb = 40;
      function X(v) { return ml + v * (W - ml - mr); }
      function Y(v) { return H - mb - v * (H - mt - mb); }
      function clamp(v) { return Math.max(0, Math.min(1, v)); }

      var svg = svgBox("评委分与人工分的对照，每项采样 " + n + " 次" +
        (swap ? "，已换位" : "，未换位") + (lenfix ? "，已长度分层" : "") +
        (calfix ? "，已校准" : "") + "；红圈为实测，蓝点为校正后");
      var defs = S("defs", {});
      var clip = S("clipPath", { id: "judgeClip" });
      clip.appendChild(S("rect", { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb }));
      defs.appendChild(clip); svg.appendChild(defs);
      var g = S("g", { "clip-path": "url(#judgeClip)" });

      /* 网格 + 轴标签；两轴都是 0–1 分，100 = 满分 */
      [0, 0.25, 0.5, 0.75, 1].forEach(function (t) {
        svg.appendChild(S("line", { x1: X(0), y1: Y(t), x2: X(1), y2: Y(t), stroke: "var(--rule-soft)", "stroke-width": 1 }));
        svg.appendChild(text(ml - 6, Y(t) + 4, String(t * 100), { "text-anchor": "end", "font-size": 10 }));
        svg.appendChild(text(X(t), H - mb + 15, String(t * 100), { "text-anchor": "middle", "font-size": 10 }));
      });
      svg.appendChild(text(12, H / 2 + 24, "评委分", { transform: "rotate(-90 12 " + (H / 2) + ")", "text-anchor": "middle", "font-size": 10 }));
      svg.appendChild(text(ml, H - 4, "人工分 →", { "font-size": 10 }));

      /* 理想对角线：人工分 = 评委分 */
      g.appendChild(S("line", { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: "var(--ink-mute)", "stroke-width": 1.5, "stroke-dasharray": "6 5" }));

      /* 实测点的最小二乘拟合线：斜率即评委刻度的“灵敏度” */
      var a = sr.icpt, b = sr.slope;
      g.appendChild(S("line", { x1: X(0), y1: Y(clamp(a)), x2: X(1), y2: Y(clamp(a + b)), stroke: "rgba(176,52,77,.55)", "stroke-width": 1.5 }));

      for (var i = 0; i < N; i++) {
        var x = X(qs[i]), mrk = raw[i], mck = cor[i];
        /* 校正把该条从红圈推到蓝点：连线就是这次校正的位移 */
        g.appendChild(S("line", { x1: x, y1: Y(clamp(mrk)), x2: x, y2: Y(clamp(mck)), stroke: "var(--rule-soft)", "stroke-width": 1 }));
        /* 95% 区间：只反映 n 次采样的随机误差，不反映系统偏差 */
        g.appendChild(S("line", { x1: x, y1: Y(clamp(mrk - hw)), x2: x, y2: Y(clamp(mrk + hw)), stroke: "rgba(176,52,77,.42)", "stroke-width": 1.2 }));
        g.appendChild(S("line", { x1: x - 4, y1: Y(clamp(mrk - hw)), x2: x + 4, y2: Y(clamp(mrk - hw)), stroke: "rgba(176,52,77,.42)", "stroke-width": 1.2 }));
        g.appendChild(S("line", { x1: x - 4, y1: Y(clamp(mrk + hw)), x2: x + 4, y2: Y(clamp(mrk + hw)), stroke: "rgba(176,52,77,.42)", "stroke-width": 1.2 }));
        g.appendChild(S("circle", { cx: x, cy: Y(clamp(mrk)), r: 4.5, fill: "none", stroke: "var(--wrong, #b0344d)", "stroke-width": 1.6 }));
        g.appendChild(S("circle", { cx: x, cy: Y(clamp(mck)), r: 3.5, fill: "var(--blueprint)" }));
      }
      svg.appendChild(g);

      /* 图例 */
      var lx = W - mr - 140;
      svg.appendChild(S("circle", { cx: lx + 4, cy: 14, r: 4, fill: "none", stroke: "var(--wrong, #b0344d)", "stroke-width": 1.4 }));
      svg.appendChild(text(lx + 12, 18, "实测", { "font-size": 10 }));
      svg.appendChild(S("circle", { cx: lx + 50, cy: 14, r: 3.5, fill: "var(--blueprint)" }));
      svg.appendChild(text(lx + 58, 18, "校正", { "font-size": 10 }));
      svg.appendChild(S("line", { x1: lx + 94, y1: 14, x2: lx + 106, y2: 14, stroke: "var(--ink-mute)", "stroke-width": 1.5, "stroke-dasharray": "4 3" }));
      svg.appendChild(text(lx + 110, 18, "理想", { "font-size": 10 }));

      show(svg);
      clearStats();
      addStat("随机误差", "±" + fmt(hw * 100, 1) + " pp");
      addStat("MAE 实测", fmt(sr.mae * 100, 1) + " pp");
      addStat("MAE 校正", fmt(sc.mae * 100, 1) + " pp");
      addStat("偏置", (sr.bias >= 0 ? "+" : "") + fmt(sr.bias * 100, 1) + " → " +
        (sc.bias >= 0 ? "+" : "") + fmt(sc.bias * 100, 1) + " pp");
      addStat("斜率", sr.slope.toFixed(2) + " → " + sc.slope.toFixed(2));
      addStat("相关 r", sr.r.toFixed(2) + " → " + sc.r.toFixed(2));

      note.textContent = "合成示意：16 条样本，人工分 12–88；单次评委噪声 σ=12 pp；固定 A 在前的槽位加成 +10 pp；长度偏置 ±16 pp；刻度只有人工的 0.62 倍。数字是教学假设，不对应任何厂商的实测。n 只把随机误差压到 ±1.96σ/√n，不移动系统偏差；换位与长度分层才动偏差，校准只动刻度，且按有限校准集估计会残留几 pp。";
    }
    draw();
  }

/* ------------------------------------------------ Constitutional AI / RLAIF */
function cai() {
  var rounds = 2, aiShare = 0.5, nPairs = 40000;

  var r = slider("批评轮数 R", 0, 5, 2, 1, function (v) { return v; });
  var w = slider("AI 反馈占比", 0, 100, 50, 5, function (v) { return v + "%"; });
  var n = slider("偏好对数", 0, 200000, 40000, 5000, function (v) {
    return v === 0 ? "0" : (v / 1000) + "k";
  });
  r.on(draw); w.on(draw); n.on(draw);

  /* Illustrative mechanism constants, not measured results. */
  var AI_REL = 0.80;      // AI judge preference accuracy
  var HUMAN_REL = 0.96;   // human preference accuracy
  var N0 = 20000;         // preference pairs for ~63% RM coverage
  var H0 = 0.55;          // residual harm before any critique
  var SL_K = 0.55;        // critique-round decay
  var RL_MAX = 0.75;      // share of residual harm RL can remove at q=1
  var HELP0 = 0.90;       // helpfulness before revision pressure
  var HELP_COST = 0.03;   // helpfulness cost per revision round
  var AUDIT = 0.05;       // human spot-check share of AI labels

  function signal(rel) { return Math.max(0, 2 * rel - 1); }

  function model(R, share, pairs) {
    var cov = pairs <= 0 ? 0 : 1 - Math.exp(-pairs / N0);
    var q = cov * (share * signal(AI_REL) + (1 - share) * signal(HUMAN_REL));
    var rsl = H0 * Math.exp(-SL_K * R);
    var safety = 1 - rsl * (1 - RL_MAX * q);
    var help = HELP0 * Math.exp(-HELP_COST * R);
    var score = 100 * Math.sqrt(Math.max(0, safety) * Math.max(0, help));
    var humanShare = (1 - share) + AUDIT * share;
    return {
      score: score, cov: cov, q: q, rsl: rsl, safety: safety, help: help,
      humanShare: humanShare, humanCount: humanShare * pairs
    };
  }

  /* Two-stage strip: SL self-critique on the left, RL feedback on the right. */
  function pipeline(svg) {
    var pad = 10, gap = 10, nBox = 5;
    var bw = (W - 2 * pad - (nBox - 1) * gap) / nBox;
    var by = 6, bh = 44, mid = by + bh / 2;
    var labels = W >= 520
      ? ["采样回答", "自我批评 ×" + rounds, "改写 → SFT", "偏好标签", "RM → RL"]
      : ["采样", "批评×" + rounds, "改写", "标签", "RM→RL"];
    var subs = W >= 520
      ? ["prompt → 多条", "按书面原则", "无逐条人工改写", "人类 / AI 混标", "奖励模型 + RL"]
      : ["", "", "", "", ""];
    for (var i = 0; i < nBox; i++) {
      var bx = pad + i * (bw + gap);
      var sl = i < 3;
      svg.appendChild(S("rect", {
        x: bx, y: by, width: bw, height: bh,
        fill: sl ? "var(--blueprint-tint)" : "rgba(138,90,43,0.10)",
        stroke: sl ? "var(--blueprint)" : "var(--lab-brown-1, #8a5a2b)",
        "stroke-width": 1
      }));
      svg.appendChild(text(bx + bw / 2, by + 16, labels[i], {
        "text-anchor": "middle", "font-size": 11, fill: "var(--ink)"
      }));
      if (subs[i]) svg.appendChild(text(bx + bw / 2, by + 30, subs[i], {
        "text-anchor": "middle", "font-size": 9
      }));
      if (i < nBox - 1) {
        var ax = bx + bw + 1, ay = mid;
        svg.appendChild(S("line", { x1: ax, y1: ay, x2: ax + gap - 4, y2: ay, stroke: "var(--ink)" }));
        svg.appendChild(S("polygon", {
          points: (ax + gap - 5) + "," + (ay - 3) + " " + (ax + gap - 1) + "," + ay +
            " " + (ax + gap - 5) + "," + (ay + 3), fill: "var(--ink)"
        }));
      }
    }
    var pbx = pad + 3 * (bw + gap) + 6;
    var pby = by + bh - 6, pwid = bw - 12;
    svg.appendChild(S("rect", { x: pbx, y: pby, width: pwid, height: 3, fill: "var(--lab-blue)" }));
    svg.appendChild(S("rect", {
      x: pbx, y: pby, width: pwid * (1 - aiShare), height: 3,
      fill: "var(--lab-brown-1, #8a5a2b)"
    }));
  }

  function legend(svg) {
    var y = 66, lx = W < 480 ? 44 : 48;
    svg.appendChild(S("line", {
      x1: lx, y1: y, x2: lx + 18, y2: y,
      stroke: "var(--blueprint)", "stroke-width": 2.5
    }));
    svg.appendChild(text(lx + 24, y + 4, "对齐分（示意）", { "font-size": 10 }));
    var lx2 = W < 480 ? lx + 132 : lx + 210;
    svg.appendChild(S("line", {
      x1: lx2, y1: y, x2: lx2 + 18, y2: y,
      stroke: "var(--lab-brown-1, #8a5a2b)", "stroke-width": 2.5,
      "stroke-dasharray": "6 4"
    }));
    svg.appendChild(text(lx2 + 24, y + 4, W < 480 ? "人类依赖" : "人类标注依赖", { "font-size": 10 }));
    if (W >= 520) {
      svg.appendChild(text(W - 20, y + 4, "R=" + rounds + " · 偏好 " + (nPairs / 1000) + "k 对", {
        "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)"
      }));
    }
  }

  function chart(svg) {
    var ml = W < 480 ? 44 : 48;
    var mr = 34;
    var mt = 82, mb = 36;
    var pw = W - ml - mr, ph = H - mt - mb;
    var X = function (f) { return ml + f * pw; };
    var Y = function (v) { return mt + (1 - v / 100) * ph; };
    var g, i;

    for (g = 0; g <= 4; g++) {
      var gv = g * 25;
      svg.appendChild(S("line", {
        x1: ml, y1: Y(gv), x2: W - mr, y2: Y(gv),
        stroke: "var(--rule-soft)", "stroke-width": 1
      }));
      svg.appendChild(text(ml - 7, Y(gv) + 4, String(gv), {
        "text-anchor": "end", "font-size": 10
      }));
      if (g % 2 === 0) {
        svg.appendChild(text(W - mr + 5, Y(gv) + 4, String(gv), {
          "text-anchor": "start", "font-size": 10,
          fill: "var(--lab-brown-1, #8a5a2b)"
        }));
      }
    }

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      svg.appendChild(S("line", {
        x1: X(f), y1: mt + ph, x2: X(f), y2: mt + ph + 4,
        stroke: "var(--ink)"
      }));
      svg.appendChild(text(X(f), mt + ph + 16, String(f * 100), {
        "text-anchor": "middle", "font-size": 10
      }));
    });
    svg.appendChild(S("line", {
      x1: ml, y1: mt + ph, x2: W - mr, y2: mt + ph, stroke: "var(--ink)"
    }));
    svg.appendChild(text(ml + pw / 2, H - 8, "AI 反馈占比（0 = RLHF，100 = RLAIF）", {
      "text-anchor": "middle", "font-size": 10
    }));

    var pts1 = [], pts2 = [], steps = 40;
    for (i = 0; i <= steps; i++) {
      var share = i / steps;
      var m = model(rounds, share, nPairs);
      pts1.push(X(share) + "," + Y(m.score));
      pts2.push(X(share) + "," + Y(m.humanShare * 100));
    }
    svg.appendChild(S("polyline", {
      points: pts1.join(" "), fill: "none",
      stroke: "var(--blueprint)", "stroke-width": 2.5
    }));
    svg.appendChild(S("polyline", {
      points: pts2.join(" "), fill: "none",
      stroke: "var(--lab-brown-1, #8a5a2b)", "stroke-width": 2.5,
      "stroke-dasharray": "6 4"
    }));

    var cur = model(rounds, aiShare, nPairs);
    var cx = X(aiShare);
    svg.appendChild(S("line", {
      x1: cx, y1: mt, x2: cx, y2: mt + ph,
      stroke: "var(--ink)", "stroke-dasharray": "3 3", "stroke-width": 1
    }));
    svg.appendChild(S("circle", {
      cx: cx, cy: Y(cur.score), r: 5, fill: "var(--blueprint)",
      stroke: "var(--ink)", "stroke-width": 1
    }));
    svg.appendChild(S("circle", {
      cx: cx, cy: Y(cur.humanShare * 100), r: 5,
      fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)", "stroke-width": 1
    }));
  }

  function draw() {
    rounds = r.value;
    aiShare = w.value / 100;
    nPairs = n.value;

    var m = model(rounds, aiShare, nPairs);
    var svg = svgBox("Constitutional AI：自我批评轮数、AI 反馈占比与偏好数据量如何改变对齐分和人类标注依赖");
    pipeline(svg);
    legend(svg);
    chart(svg);
    show(svg);

    clearStats();
    addStat("对齐分", fmt(m.score, 0));
    addStat("人类标签", fmt(m.humanShare * 100, 0) + "%（" +
      (m.humanCount >= 1000 ? fmt(m.humanCount / 1000, 1) + "k" : fmt(m.humanCount, 0)) + " 对）");
    addStat("SL 残害率", fmt(m.rsl * 100, 1) + "%");
    addStat("RM 质量", fmt(m.q * 100, 0) + "%");
    addStat("帮助性", fmt(m.help * 100, 0) + "%");

    var noteText = "示意模型，不是论文实测：对齐分 = sqrt(无害性 × 帮助性)；棕线是偏好标签里仍由人类给出的比例（本模型假设 AI 标签抽检 5%）。" +
      "自我批评在 SL 阶段：模型按书面原则批评并改写自己的回答，再拿改写结果做 SFT；RL 阶段才是反馈来源的分岔，w=0 每条偏好靠人类排序（RLHF），w=1 由 AI 按原则评判（RLAIF）。" +
      "R 轮批评让残余有害率按 e^-0.55R 递减，但每轮也压一点帮助性；偏好对越多，奖励模型越接近标签质量上限。";
    if (rounds === 0) {
      noteText += " R=0：没有改写信号，安全提升只能靠 RL 偏好数据。";
    } else if (aiShare >= 0.9) {
      noteText += " 接近纯 RLAIF：人类退到写原则与抽检，AI 评判的盲点会直接塑造奖励模型。";
    } else if (aiShare <= 0.1) {
      noteText += " 这就是 RLHF：每条偏好都靠人类排序，规模被标注预算卡住。";
    }
    if (nPairs < 10000) {
      noteText += " 偏好对太少，先补数据比换标签来源更有效。";
    }
    note.textContent = noteText;
  }

  draw();
}

/* ------------------------------------------------- enterprise RAG · ACL */
/* 1000 万文档、逐用户 ACL：前置过滤 vs 后置过滤，扇出与选择性如何共同决定
   可见召回、越权暴露和检索 p99。所有常数均为示意标定，不是某产品的基准。 */
function ragacl() {
  var DOCS = 10;          // 百万篇
  var SEL_EXP = -2;       // log10(ACL 可见率)，默认 1%
  var PRE = true;         // ACL 下推到 ANN
  var FAN = 16;           // 每次查询扇出的分片数
  var CHUNKS = 5;         // 每篇 5 块
  var K = 8;              // 上下文块数
  var V0 = 100000;        // 每分片可见块达到约 10 万时，过滤图基本连通
  var R0 = 0.92;          // 未过滤 ANN 的单候选命中率（ef=64 量级）
  var SIGMA = 0.38;       // 单分片检索延迟的对数正态尾
  var ANN_BASE = 3;       // 单分片固定开销 ms
  var ANN_DEC = 1.8;      // 每十倍索引块数增加的 ms
  var ANN_REF = 100000;   // ANN 曲线参考块数
  var CAND_MS = 0.12;     // 每条候选的距离计算 + 取回
  var MERGE_BASE = 1;
  var MERGE_SHARD = 0.2;
  var MERGE_CAND = 0.02;
  var RERANK_MS = 6;      // 每条重排
  var RERANK_TAIL = 1.2;
  var LLM_TTFT = 400;     // 固定首 token，仅用于端到端参考
  var NET = 12;

  var sd = slider("文档数", 0.25, 50, 10, 0.25, function (v) {
    return (v >= 1 ? v.toFixed(1) : v.toFixed(2)) + " M";
  });
  var ss = slider("ACL 可见率", -3, 0, -2, 0.1, function (v) {
    var p = Math.pow(10, v) * 100;
    return (p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toFixed(2)) + "%";
  });
  var pc = check("前置过滤（关闭=后置）", true);
  var sf = slider("分片扇出", 1, 64, 16, 1, function (v) { return v + " 片"; });
  sd.on(draw); ss.on(draw); pc.on(draw); sf.on(draw);

  function pct(v, d) { return (v * 100).toFixed(d == null ? 1 : d) + "%"; }

  /* Acklam 逆正态近似：用来算 F 个分片最大值的 p99 尾分位。 */
  function probit(p) {
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
      1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
      6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
      -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00,
      3.754408661907416e+00];
    var pl = 0.02425, q, r;
    if (p < pl) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p > 1 - pl) {
      q = Math.sqrt(-2 * Math.log(1 - p));
      return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  function model(docs, s, pre, fan) {
    var M = docs * 1e6 * CHUNKS;
    var shardPool = M / fan;
    var ann = ANN_BASE + ANN_DEC * Math.log(1 + shardPool / ANN_REF) / Math.LN10;
    var vShard = s * M / fan;
    var conn = 1 - Math.exp(-vShard / V0);
    var rPre = 1 - Math.pow(1 - R0 * conn, K);
    var dPost = Math.min(2048, Math.max(K, Math.ceil(K / (s * fan))));
    var coverage = Math.min(1, s * fan * dPost / K);
    var rPost = R0 * coverage;
    var depth = pre ? K : dPost;
    var median = ann * (pre ? 1.25 : 1) + CAND_MS * depth;
    var z = probit(1 - 0.01 / fan);
    var searchP99 = median * Math.exp(SIGMA * z);
    var merge = (MERGE_BASE + MERGE_SHARD * fan + MERGE_CAND * fan * depth) * 1.2;
    var rerank = K * RERANK_MS * RERANK_TAIL;
    var retrieval = searchP99 + merge + rerank;
    var leak = pre ? 0 : 1 - s;
    var cand = fan * depth;
    return {
      M: M, conn: conn, vShard: vShard,
      rPre: rPre, rPost: rPost, dPost: dPost, depth: depth,
      searchP99: searchP99, merge: merge, rerank: rerank,
      retrieval: retrieval, e2e: retrieval + LLM_TTFT + NET,
      leak: leak, cand: cand, leakedCand: Math.round(cand * (1 - s)),
      mem: M * 4800 * 1.2 * 2 / 1e9
    };
  }

  var FGRID = [1, 4, 16, 64];

  function draw() {
    DOCS = sd.value;
    SEL_EXP = ss.value;
    PRE = pc.value;
    FAN = Math.round(sf.value);
    var s = Math.pow(10, SEL_EXP);
    var cur = model(DOCS, s, PRE, FAN);
    var recall = PRE ? cur.rPre : cur.rPost;

    var svg = svgBox("ACL 感知 RAG：可见召回 " + pct(recall) + "，越权泄漏 " +
      pct(cur.leak) + "，检索 p99 " + fmt(cur.retrieval, 0) + " ms");

    /* ---------------- 上半：召回 / 泄漏随 ACL 可见率（对数轴） ---------------- */
    var ml = 48, mr = 12, y0 = 26, y1 = 172;
    var pw = W - ml - mr;
    var es = [], i;
    for (i = 0; i <= 30; i++) es.push(-3 + i * 0.1);
    var xAt = function (e) { return ml + (e + 3) / 3 * pw; };
    var yAt = function (v) { return y1 - v * (y1 - y0); };

    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
      svg.appendChild(S("line", { x1: ml, y1: yAt(v), x2: W - mr, y2: yAt(v), stroke: "var(--rule-soft)" }));
      svg.appendChild(text(ml - 6, yAt(v) + 4, (v * 100) + "%", { "text-anchor": "end" }));
    });
    [[-3, "0.1%"], [-2, "1%"], [-1, "10%"], [0, "100%"]].forEach(function (t, ti) {
      svg.appendChild(S("line", { x1: xAt(t[0]), y1: y0, x2: xAt(t[0]), y2: y1,
        stroke: "var(--rule-soft)", "stroke-dasharray": "2 4" }));
      svg.appendChild(text(xAt(t[0]), y1 + 13, t[1], {
        "text-anchor": ti === 0 ? "start" : ti === 3 ? "end" : "middle"
      }));
    });

    var preYs = es.map(function (e) { return model(DOCS, Math.pow(10, e), true, FAN).rPre; });
    var postYs = es.map(function (e) { return model(DOCS, Math.pow(10, e), false, FAN).rPost; });
    var leakYs = es.map(function (e) { return 1 - Math.pow(10, e); });
    function poly(ys, color, dash, width) {
      var pts = ys.map(function (v, j) { return xAt(es[j]) + "," + yAt(v); }).join(" ");
      var attrs = { points: pts, fill: "none", stroke: color, "stroke-width": width };
      if (dash) attrs["stroke-dasharray"] = dash;
      svg.appendChild(S("polyline", attrs));
    }
    poly(leakYs, "var(--wrong, #b0344d)", "3 4", 1.8);
    poly(postYs, "var(--lab-brown-1, #8a5a2b)", "6 4", PRE ? 1.6 : 2.6);
    poly(preYs, "var(--blueprint)", null, PRE ? 2.8 : 1.6);

    var ci = Math.max(0, Math.min(es.length - 1, near(es, SEL_EXP)));
    svg.appendChild(S("line", { x1: xAt(es[ci]), y1: y0, x2: xAt(es[ci]), y2: y1,
      stroke: "var(--ink-mute)", "stroke-width": 1, "stroke-dasharray": "2 3" }));
    svg.appendChild(S("circle", { cx: xAt(es[ci]), cy: yAt(preYs[ci]), r: 4,
      fill: "var(--blueprint)", stroke: "var(--ink)" }));
    svg.appendChild(S("circle", { cx: xAt(es[ci]), cy: yAt(postYs[ci]), r: 4,
      fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)", opacity: PRE ? 0.55 : 1 }));
    svg.appendChild(S("circle", { cx: xAt(es[ci]), cy: yAt(leakYs[ci]), r: 3,
      fill: "var(--wrong, #b0344d)", stroke: "var(--ink)", opacity: PRE ? 0.55 : 1 }));

    /* 图例 */
    var ly = 12;
    function legend(x, label, color, dash) {
      var attrs = { x1: x, y1: ly, x2: x + 14, y2: ly, stroke: color, "stroke-width": 2 };
      if (dash) attrs["stroke-dasharray"] = dash;
      svg.appendChild(S("line", attrs));
      svg.appendChild(text(x + 18, ly + 4, label, { "font-size": 10, fill: "var(--ink)" }));
    }
    legend(14, "前置召回", "var(--blueprint)", null);
    legend(Math.round(W * 0.37), "后置召回", "var(--lab-brown-1, #8a5a2b)", "6 4");
    legend(Math.round(W * 0.7), "后置泄漏", "var(--wrong, #b0344d)", "3 4");

    /* ---------------- 下半：p99 随扇出，前置 vs 后置 ---------------- */
    var baseY = 280, maxH = 54, gx0 = 58, gw = (W - gx0 - 14) / 4;
    var groups = FGRID.map(function (f) {
      return { f: f, pre: model(DOCS, s, true, f), post: model(DOCS, s, false, f) };
    });
    var bmax = 1;
    groups.forEach(function (g) { bmax = Math.max(bmax, g.pre.retrieval, g.post.retrieval); });
    bmax *= 1.05;
    var bh = function (v) { return Math.max(2, v / bmax * maxH); };

    svg.appendChild(text(14, 204, "检索 p99（ms）· 前置 / 后置 × 扇出", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(S("line", { x1: gx0 - 4, y1: baseY, x2: W - mr, y2: baseY, stroke: "var(--ink)" }));

    groups.forEach(function (g, gi) {
      var x = gx0 + gi * gw;
      var preH = bh(g.pre.retrieval), postH = bh(g.post.retrieval);
      svg.appendChild(S("rect", { x: x, y: baseY - preH, width: 15, height: preH,
        fill: "var(--blueprint)", "fill-opacity": PRE ? 0.95 : 0.28 }));
      svg.appendChild(S("rect", { x: x + 18, y: baseY - postH, width: 15, height: postH,
        fill: "var(--lab-brown-1, #8a5a2b)", "fill-opacity": PRE ? 0.28 : 0.95 }));
      svg.appendChild(text(x + 16, baseY + 13, "F=" + g.f, {
        "text-anchor": "middle", "font-size": 9,
        fill: g.f === FAN ? "var(--ink)" : "var(--ink-mute)"
      }));
      var activeV = PRE ? g.pre.retrieval : g.post.retrieval;
      var activeX = x + (PRE ? 7 : 25);
      svg.appendChild(text(activeX, baseY - bh(activeV) - 4, fmt(activeV, 0), {
        "text-anchor": "middle", "font-size": 8, fill: "var(--ink)" }));
    });

    show(svg);

    clearStats();
    addStat("可见召回", pct(recall));
    addStat("越权泄漏", pct(cur.leak));
    addStat("检索 p99", fmt(cur.retrieval, 0) + " ms");
    addStat("端到端 p99", fmt(cur.e2e, 0) + " ms");
    addStat("候选/请求", fmt(cur.cand, 0) + (PRE ? "（全可见）" : "（无权 " + fmt(cur.leakedCand, 0) + "）"));
    addStat("索引", fmt(cur.mem, 0) + " GB");

    var modeTxt = PRE
      ? "前置过滤：ACL 谓词下推到 ANN，无权片段不离开分片；当前每分片可见 " +
        fmt(cur.vShard, 0) + " 块，过滤图连通性因子 " + cur.conn.toFixed(2) + "。"
      : "后置过滤：为凑满 k=8，每分片取回 " + cur.dPost + " 条再过滤；下游已接触 " +
        fmt(cur.leakedCand, 0) + " 条无权候选，最终删掉也不等于没泄漏。";
    note.textContent = modeTxt +
      "前置召回=1−(1−0.92·c)^8，c=1−e^(−分片可见块/10万)；后置按 d=⌈8/(s·F)⌉（封顶 2048）取回再过滤，" +
      "召回=0.92·min(1,s·F·d/8)，泄漏=无权候选离开索引进入下游的比例。" +
      "假设每篇 5 块、k=8、1200 维 fp32、HNSW 图 1.2×、两副本；p99 取 F 个分片最大值的对数正态尾（σ=0.38）" +
      "加合并与重排（8×6ms×1.2），不含 LLM 首 token（端到端另加 400ms）。示意标定，不是基准实测。";
  }

  draw();
}

  var engines = { attention: attention, kv: kv, roofline: roofline, sampling: sampling, retrieval: retrieval,
    agent: agent, grpo: grpo, dpo: dpo, lora: lora, eval: evalq, latency: latency, capacity: capacity,
    guard: guard, lru: lru, rate: rate, complexity: complexity, quant: quant, distill: distill, stream: stream, serving_latency: servingLatency, schema: schema, ann: ann, barge: barge, judge: judge,  ragacl: ragacl, cai: cai, forward: forward, obs: obs, scaling: scaling, rope: rope, tokenizer: tokenizer, memory: memory, rlhf: rlhf, vision: vision, chunk: chunk, spec: spec, batching: batching, forget: forget, cost: cost };
  (engines[kind] || attention)();
})();
