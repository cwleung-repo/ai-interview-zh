/* Per-question visualisation engine. Every q page mounts one .iv-viz. */
(function () {
  "use strict";

  var host = document.querySelector(".iv-viz");
  if (!host) return;

  var kind = host.getAttribute("data-viz") || "answer-map";
  var stage = host.querySelector(".viz-stage");
  var controls = host.querySelector(".viz-controls");
  var note = host.querySelector(".viz-note");

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function svgEl(tag, attrs) {
    var n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if ((k === "fill" || k === "stroke") && String(attrs[k]).indexOf("var(") === 0) n.style[k] = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    return n;
  }

  /* ------------------------------------------------------------------ GRPO */
  function grpo() {
    var G = 8, pass = 0.5, useStd = true, seed = 20261215;
    var box = el("div");
    box.style.display = "flex"; box.style.flexWrap = "wrap"; box.style.gap = "12px 22px";
    box.style.alignItems = "center"; box.style.fontFamily = "var(--font-mono)";
    box.style.fontSize = ".78rem"; box.style.marginTop = "8px";

    function control(labelText) {
      var l = el("label");
      l.appendChild(el("span", "", labelText));
      box.appendChild(l);
      return l;
    }
    var gLabel = control("组大小 G ");
    var gInput = el("input"); gInput.type = "range"; gInput.min = "2"; gInput.max = "16"; gInput.value = "8";
    var gOut = el("output", "", "8");
    gLabel.appendChild(gInput); gLabel.appendChild(gOut);

    var pLabel = control("通过率 ");
    var pInput = el("input"); pInput.type = "range"; pInput.min = "0"; pInput.max = "100"; pInput.value = "50";
    var pOut = el("output", "", "50%");
    pLabel.appendChild(pInput); pLabel.appendChild(pOut);

    var stdLabel = el("label");
    var stdInput = el("input"); stdInput.type = "checkbox"; stdInput.checked = true;
    stdLabel.appendChild(stdInput); stdLabel.appendChild(el("span", "", "除以组内 std"));
    box.appendChild(stdLabel);

    var resample = el("button", "btn", "重新采样");
    resample.type = "button"; box.appendChild(resample);
    controls.appendChild(box);

    var stats = el("div", "viz-stats");
    stats.setAttribute("role", "status"); stats.setAttribute("aria-live", "polite");
    var formula = el("p", "viz-formula");
    stage.parentNode.insertBefore(stats, controls);
    stage.parentNode.insertBefore(formula, stats);

    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function sample() {
      var out = [];
      for (var i = 0; i < G; i++) out.push(rnd() < pass ? 1 : 0);
      return out;
    }

    function draw() {
      gOut.textContent = G;
      pOut.textContent = Math.round(pass * 100) + "%";
      var r = sample();
      var mean = r.reduce(function (a, b) { return a + b; }, 0) / G;
      var varr = r.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / G;
      var sd = Math.sqrt(varr);
      var adv = r.map(function (x) { return useStd ? (sd === 0 ? 0 : (x - mean) / sd) : (x - mean); });

      var narrow = window.innerWidth <= 640;
      var W = narrow ? 420 : 560, H = narrow ? 330 : 300, pad = narrow ? 34 : 44, axisMax = 3.0;
      var fsTitle = narrow ? 13 : 11, fsAxis = narrow ? 12 : 10, fsCaption = narrow ? 12 : 11;
      var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "GRPO 组内奖励与优势图：G 条回答，均值 " + mean.toFixed(2) + "，标准差 " + sd.toFixed(2) });
      var title = svgEl("title", {});
      title.textContent = "GRPO 组内奖励与优势；奖励 0/1，组均值 " + mean.toFixed(2) + "，组内标准差 " + sd.toFixed(2);
      svg.appendChild(title);

      var bw = Math.min(30, (W - 2 * pad) / G - 4);
      var gap = ((W - 2 * pad) - bw * G) / Math.max(1, G - 1);
      var baseY = narrow ? 116 : 108, topY = 36, rh = narrow ? 58 : 62, zeroY = narrow ? 238 : 218, ah = 58;

      // vertical guides tying sample i across both panels
      r.forEach(function (_, i) {
        var x = pad + i * (bw + gap) + bw / 2;
        svg.appendChild(svgEl("line", { x1: x, y1: baseY + 6, x2: x, y2: zeroY - 8, stroke: "var(--rule-soft)", "stroke-width": 1, "stroke-dasharray": "2 5" }));
      });
      svg.appendChild(svgEl("line", { x1: pad, y1: baseY, x2: W - pad, y2: baseY, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      r.forEach(function (v, i) {
        var x = pad + i * (bw + gap);
        var y = baseY - v * rh;
        svg.appendChild(svgEl("rect", { x: x, y: y, width: bw, height: v * rh, fill: v ? "var(--lab-brown-1, #8a5a2b)" : "var(--bg-surface)", stroke: "var(--ink)", "stroke-width": 1 }));
        var idx = svgEl("text", { x: x + bw / 2, y: baseY + 16, "text-anchor": "middle", fill: "var(--ink-mute)", "font-size": fsAxis });
        idx.textContent = String(i + 1);
        svg.appendChild(idx);
      });
      var meanY = baseY - mean * rh;
      svg.appendChild(svgEl("line", { x1: pad, y1: meanY, x2: W - pad, y2: meanY, stroke: "var(--blueprint)", "stroke-width": 2, "stroke-dasharray": "5 4" }));
      var t1 = svgEl("text", { x: pad, y: 20, fill: "var(--ink-mute)", "font-size": fsTitle });
      t1.textContent = "组内奖励 r_i（虚线 = 组均值 " + mean.toFixed(2) + "）";
      svg.appendChild(t1);

      // fixed ±3 advantage axis: the scale never rescales between modes
      svg.appendChild(svgEl("line", { x1: pad, y1: zeroY, x2: W - pad, y2: zeroY, stroke: "var(--ink)", "stroke-width": 1 }));
      adv.forEach(function (v, i) {
        var x = pad + i * (bw + gap);
        var clipped = Math.max(-axisMax, Math.min(axisMax, v));
        var h = Math.abs(clipped) / axisMax * ah;
        var y = clipped >= 0 ? zeroY - h : zeroY;
        svg.appendChild(svgEl("rect", { x: x, y: y, width: bw, height: h, fill: clipped >= 0 ? "var(--blueprint)" : "var(--wrong, #b0344d)", opacity: .9 }));
      });
      [[axisMax, zeroY - ah - 2], [0, zeroY + 4], [-axisMax, zeroY + ah + 10]].forEach(function (a) {
        var yl = svgEl("text", { x: pad - 8, y: a[1], "text-anchor": "end", fill: "var(--ink-mute)", "font-size": fsAxis });
        yl.textContent = a[0] ? (a[0] > 0 ? "+" + a[0] : a[0]) : "0";
        svg.appendChild(yl);
      });
      if (!narrow) {
        var t2 = svgEl("text", { x: pad, y: H - 8, fill: "var(--ink-mute)", "font-size": fsCaption });
        t2.textContent = useStd ? "优势 Â_i = (r_i − mean) / std（固定轴 ±3）" : "优势 Â_i = r_i − mean（未归一化，固定轴 ±3）";
        svg.appendChild(t2);
      }
      formula.textContent = useStd ? "优势 Â_i = (r_i − mean) / std · 固定轴 ±3" : "优势 Â_i = r_i − mean（未归一化）· 固定轴 ±3";

      stage.innerHTML = ""; stage.appendChild(svg);
      var k = r.reduce(function (a, b) { return a + b; }, 0);
      stats.innerHTML = "";
      [["样本 " + k + "/" + G, ""], ["mean", mean.toFixed(2)], ["std", sd.toFixed(2)], ["状态", sd === 0 ? "全对/全错，优势全 0" : "有组内差异"]].forEach(function (pair) {
        var d = el("span");
        if (pair[1]) { d.appendChild(el("span", "", pair[0] + " ")); d.appendChild(el("b", "", pair[1])); }
        else d.appendChild(el("b", "", pair[0]));
        stats.appendChild(d);
      });
      note.textContent = "每次重画都重新采样；G 小的时候均值/std 会明显跳动。通过率拉到 0 或 100 时 std=0，这一组优势全 0。";
    }

    gInput.addEventListener("input", function () { G = +gInput.value; draw(); });
    pInput.addEventListener("input", function () { pass = +pInput.value / 100; draw(); });
    stdInput.addEventListener("change", function () { useStd = stdInput.checked; draw(); });
    resample.addEventListener("click", function () { seed = (seed + 7919) >>> 0; draw(); });
    draw();
  }

  /* ------------------------------------------------------------- answer map */
  function answerMap() {
    var prose = Array.prototype.slice.call(document.querySelectorAll(".iv-prose")).filter(function (p) {
      return p.querySelector("h3");
    })[0];
    if (!prose) {
      stage.innerHTML = '<p class="viz-note">这一页没有可切分的完整回答小节，请看上方答案。</p>';
      return;
    }
    var hs = Array.prototype.slice.call(prose.querySelectorAll("h3"));
    var items = hs.map(function (h) {
      var p = h.nextElementSibling;
      var text = "";
      while (p && p.tagName !== "H3") { text += (p.textContent || "") + " "; p = p.nextElementSibling; }
      return { title: h.textContent.trim(), text: text.trim() };
    });
    var active = 0;
    var map = el("div", "viz-flow");
    var reader = el("div", "viz-reader");
    var buttons = [];

    items.forEach(function (it, i) {
      var b = el("button", "flow-node");
      b.type = "button";
      b.setAttribute("aria-current", i === 0 ? "true" : "false");
      b.style.borderTopColor = i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)";
      b.appendChild(el("span", "n", String(i + 1).padStart(2, "0")));
      b.appendChild(el("span", "t", it.title));
      b.addEventListener("click", function () { show(i); reader.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
      map.appendChild(b); buttons.push(b);
      if (i < items.length - 1 && host.getAttribute("data-flow") !== "facets") {
        var arrow = el("span", "flow-arrow", "→"); arrow.setAttribute("aria-hidden", "true"); map.appendChild(arrow);
      }
    });

    var h = el("h3");
    var p = el("p");
    var nav = el("div", "nav");
    var prev = el("button", "btn", "上一节");
    var next = el("button", "btn", "下一节");
    var brk = el("button", "btn", "让这一步失效");
    var reveal = el("button", "btn", "显示本节答案");
    prev.type = "button"; next.type = "button"; brk.type = "button"; reveal.type = "button";
    prev.addEventListener("click", function () { show(active - 1); });
    next.addEventListener("click", function () { show(active + 1); });
    nav.appendChild(prev); nav.appendChild(next); nav.appendChild(reveal); nav.appendChild(brk);
    reader.setAttribute("role", "region");
    reader.setAttribute("aria-live", "polite");
    reader.appendChild(h); reader.appendChild(p); reader.appendChild(nav);
    stage.appendChild(map); stage.appendChild(reader);

    var broken = false;
    var revealed = false;
    var fail = (host.getAttribute("data-fail") || "").trim();
    reveal.addEventListener("click", function () {
      if (broken) { broken = false; brk.textContent = "让这一步失效"; reader.classList.remove("is-broken"); }
      revealed = !revealed;
      reveal.textContent = revealed ? "收起答案" : "显示本节答案";
      p.textContent = revealed ? items[active].text.slice(0, 420) : "先口述这一节，再显示答案。";
    });
    brk.addEventListener("click", function () {
      broken = !broken;
      brk.textContent = broken ? "恢复这一步" : "让这一步失效";
      var b = buttons[active];
      if (b) b.classList.toggle("is-broken", broken);
      reader.classList.toggle("is-broken", broken);
      if (broken) {
        p.textContent = fail || "去掉「" + items[active].title + "」后，后面的步骤失去前提：这条链路会在下游暴露为错误、延迟或不可用。先讲它保护了什么，再决定能不能省。";
      } else {
        p.textContent = revealed ? items[active].text.slice(0, 420) : "先口述这一节，再显示答案。";
      }
    });

    function show(i) {
      active = Math.max(0, Math.min(items.length - 1, i));
      broken = false; revealed = false;
      brk.textContent = "让这一步失效"; reveal.textContent = "显示本节答案";
      reader.classList.remove("is-broken");
      buttons.forEach(function (b, j) { b.setAttribute("aria-current", j === active ? "true" : "false"); b.classList.remove("is-broken"); });
      h.textContent = String(active + 1).padStart(2, "0") + " · " + items[active].title;
      p.textContent = "先口述这一节，再显示答案。";
      prev.disabled = active === 0;
      next.disabled = active === items.length - 1;
      if (note) note.textContent = "沿答案的 " + items.length + " 个小节逐步读；先口述这一节，再点下一节。";
    }
    show(0);
  }

  /* ---------------------------------------------------------- bar chart */
  function bars() {
    var raw = [];
    try { raw = JSON.parse(host.getAttribute("data-bars") || "[]"); } catch (e) { raw = []; }
    if (!raw.length) return answerMap();
    var descending = true;
    var btn = el("button", "btn", "按数值降序");
    btn.type = "button";
    btn.addEventListener("click", function () {
      descending = !descending;
      btn.textContent = descending ? "按数值降序" : "按名称排序";
      render();
    });
    controls.appendChild(btn);

    function render() {
      var data = raw.slice();
      if (!descending) data.sort(function (a, b) { return String(a.label).localeCompare(String(b.label), "zh"); });
      else data.sort(function (a, b) { return (+b.value || 0) - (+a.value || 0); });
      var narrow = window.innerWidth <= 640;
      var W = narrow ? 420 : 560, H = (narrow ? 46 : 40) + data.length * (narrow ? 44 : 38), pad = narrow ? 10 : 12;
      var fsLabel = narrow ? 17 : 12, fsValue = narrow ? 15 : 11;
      var labelW = narrow ? 128 : 150;
      var max = Math.max.apply(null, data.map(function (d) { return +d.value || 0; }).concat([1]));
      var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
      var aria = "条形图：" + data.map(function (d) { return d.label + " " + d.value; }).join("，");
      svg.setAttribute("aria-label", aria);
      var title = svgEl("title", {}); title.textContent = aria; svg.appendChild(title);
      data.forEach(function (d, i) {
        var row = narrow ? 44 : 38, y = 12 + i * row;
        var bw = (W - labelW - 40) * ((+d.value || 0) / max);
        var lab = svgEl("text", { x: pad, y: y + 18, fill: "var(--ink)", "font-size": fsLabel });
        lab.textContent = d.label; svg.appendChild(lab);
        svg.appendChild(svgEl("rect", { x: labelW, y: y + 6, width: W - labelW - 40, height: 22, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
        svg.appendChild(svgEl("rect", { x: labelW, y: y + 6, width: Math.max(2, bw), height: 22, fill: i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)" }));
        var val = svgEl("text", { x: W - 8, y: y + 22, "text-anchor": "end", fill: "var(--ink-mute)", "font-size": fsValue });
        val.textContent = d.value; svg.appendChild(val);
      });
      stage.innerHTML = ""; stage.appendChild(svg);
    }
    render();
  }

  if (kind === "grpo") grpo(); else if (kind === "bars") bars(); else answerMap();
})();
