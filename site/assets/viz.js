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
    var G = 8, pass = 0.5, useStd = true;

    var box = el("div");
    box.style.display = "flex";
    box.style.flexWrap = "wrap";
    box.style.gap = "12px 22px";
    box.style.alignItems = "center";
    box.style.fontFamily = "var(--font-mono)";
    box.style.fontSize = ".78rem";
    box.style.marginTop = "8px";

    var gLabel = el("label");
    gLabel.appendChild(el("span", "", "组大小 G "));
    var gInput = el("input");
    gInput.type = "range"; gInput.min = "2"; gInput.max = "16"; gInput.value = "8";
    var gOut = el("output", "", "8");
    gLabel.appendChild(gInput); gLabel.appendChild(gOut);
    box.appendChild(gLabel);

    var pLabel = el("label");
    pLabel.appendChild(el("span", "", "通过率 "));
    var pInput = el("input");
    pInput.type = "range"; pInput.min = "0"; pInput.max = "100"; pInput.value = "50";
    var pOut = el("output", "", "50%");
    pLabel.appendChild(pInput); pLabel.appendChild(pOut);
    box.appendChild(pLabel);

    var stdLabel = el("label");
    var stdInput = el("input");
    stdInput.type = "checkbox"; stdInput.checked = true;
    stdLabel.appendChild(stdInput); stdLabel.appendChild(el("span", "", "除以组内 std"));
    box.appendChild(stdLabel);

    controls.appendChild(box);

    var stats = el("div", "viz-stats");
    stage.parentNode.insertBefore(stats, controls);

    function rewards() {
      var k = Math.round((passG(0)) * G);
      var out = [];
      for (var i = 0; i < G; i++) out.push(0);
      // deterministic spread: place successes evenly, so the bar pattern is stable
      if (k > 0) {
        for (var j = 0; j < k; j++) {
          var idx = Math.round(j * (G - 1) / Math.max(1, k - 1));
          out[idx] = 1;
        }
      }
      return out;
    }
    function passG() { return pass; }

    function draw() {
      gOut.textContent = G;
      pOut.textContent = Math.round(pass * 100) + "%";
      var r = rewards();
      var mean = r.reduce(function (a, b) { return a + b; }, 0) / G;
      var varr = r.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / G;
      var sd = Math.sqrt(varr);
      var adv = r.map(function (x) {
        return useStd ? (sd === 0 ? 0 : (x - mean) / sd) : (x - mean);
      });

      var W = 560, H = 270, pad = 36;
      var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
      var bw = Math.min(30, (W - 2 * pad) / G - 4);
      var gap = ((W - 2 * pad) - bw * G) / Math.max(1, G - 1);

      // reward area
      var baseY = 120, topY = 30, rh = 90;
      svg.appendChild(svgEl("line", { x1: pad, y1: baseY, x2: W - pad, y2: baseY, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      r.forEach(function (v, i) {
        var x = pad + i * (bw + gap);
        var y = baseY - v * rh;
        var rect = svgEl("rect", {
          x: x, y: y, width: bw, height: v * rh,
          fill: v ? "var(--lab-brown-1, #8a5a2b)" : "var(--bg-surface)",
          stroke: "var(--ink)", "stroke-width": 1
        });
        svg.appendChild(rect);
      });
      // mean line
      var meanY = baseY - mean * rh;
      svg.appendChild(svgEl("line", { x1: pad, y1: meanY, x2: W - pad, y2: meanY, stroke: "var(--blueprint)", "stroke-width": 2, "stroke-dasharray": "5 4" }));
      var t1 = svgEl("text", { x: pad, y: 18, fill: "var(--ink-mute)", "font-size": 11 });
      t1.textContent = "组内奖励 r_i（虚线 = 组均值 " + mean.toFixed(2) + "）";
      svg.appendChild(t1);

      // advantage area
      var zeroY = 195, ah = 52;
      svg.appendChild(svgEl("line", { x1: pad, y1: zeroY, x2: W - pad, y2: zeroY, stroke: "var(--ink)", "stroke-width": 1 }));
      var maxAbs = Math.max.apply(null, adv.map(Math.abs).concat([1]));
      adv.forEach(function (v, i) {
        var x = pad + i * (bw + gap);
        var h = Math.abs(v) / maxAbs * ah;
        var y = v >= 0 ? zeroY - h : zeroY;
        svg.appendChild(svgEl("rect", {
          x: x, y: y, width: bw, height: h,
          fill: v >= 0 ? "var(--blueprint)" : "var(--wrong, #b0344d)",
          opacity: .9
        }));
      });
      // axes
      [[1, topY + 4], [0, baseY - 4]].forEach(function (a) {
        var yl = svgEl("text", { x: pad - 8, y: a[1], "text-anchor": "end", fill: "var(--ink-mute)", "font-size": 10 });
        yl.textContent = a[0];
        svg.appendChild(yl);
      });
      var zl = svgEl("text", { x: pad - 8, y: zeroY + 4, "text-anchor": "end", fill: "var(--ink-mute)", "font-size": 10 });
      zl.textContent = "0";
      svg.appendChild(zl);
      var t2 = svgEl("text", { x: pad, y: 258, fill: "var(--ink-mute)", "font-size": 11 });
      t2.textContent = useStd ? "优势 Â_i = (r_i − mean) / std" : "优势 Â_i = r_i − mean（未归一化）";
      svg.appendChild(t2);

      stage.innerHTML = "";
      stage.appendChild(svg);

      stats.innerHTML = "";
      [["mean", mean.toFixed(2)], ["std", sd.toFixed(2)], ["全对/全错组", sd === 0 ? "是，优势全 0" : "否"]].forEach(function (p) {
        var d = el("span");
        d.appendChild(el("span", "", p[0] + " "));
        d.appendChild(el("b", "", p[1]));
        stats.appendChild(d);
      });
      note.textContent = "把 G 调小看组均值噪声；把通过率拉到 0 或 100，std=0，所有优势归零，这一组白采样。";
    }

    gInput.addEventListener("input", function () { G = +gInput.value; draw(); });
    pInput.addEventListener("input", function () { pass = +pInput.value / 100; draw(); });
    stdInput.addEventListener("change", function () { useStd = stdInput.checked; draw(); });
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
      b.appendChild(el("span", "n", String(i + 1).padStart(2, "0")));
      b.appendChild(el("span", "t", it.title));
      b.addEventListener("click", function () { show(i); });
      map.appendChild(b); buttons.push(b);
      if (i < items.length - 1) map.appendChild(el("span", "flow-arrow", "→"));
    });

    var h = el("h3");
    var p = el("p");
    var nav = el("div", "nav");
    var prev = el("button", "btn", "上一节");
    var next = el("button", "btn", "下一节");
    var play = el("button", "btn", "播放");
    var timer = null;
    prev.type = "button"; next.type = "button"; play.type = "button";
    prev.addEventListener("click", function () { stop(); show(active - 1); });
    next.addEventListener("click", function () { stop(); show(active + 1); });
    play.addEventListener("click", function () {
      if (timer) { stop(); return; }
      play.textContent = "暂停";
      timer = setInterval(function () {
        if (active >= items.length - 1) { stop(); return; }
        show(active + 1);
      }, 1100);
    });
    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
      play.textContent = "播放";
    }
    nav.appendChild(prev); nav.appendChild(next); nav.appendChild(play);
    reader.appendChild(h); reader.appendChild(p); reader.appendChild(nav);
    stage.appendChild(map); stage.appendChild(reader);

    function show(i) {
      active = Math.max(0, Math.min(items.length - 1, i));
      buttons.forEach(function (b, j) { b.setAttribute("aria-current", j === active ? "true" : "false"); });
      h.textContent = String(active + 1).padStart(2, "0") + " · " + items[active].title;
      p.textContent = items[active].text.slice(0, 420);
      prev.disabled = active === 0;
      next.disabled = active === items.length - 1;
      if (note) note.textContent = "沿答案的 " + items.length + " 个小节逐步读；先口述这一节，再点下一节。";
    }
    show(0);
  }

  /* ---------------------------------------------------------- bar chart */
  function bars() {
    var data = [];
    try { data = JSON.parse(host.getAttribute("data-bars") || "[]"); } catch (e) { data = []; }
    if (!data.length) return answerMap();
    var W = 560, H = 40 + data.length * 38, pad = 12, max = Math.max.apply(null, data.map(function (d) { return +d.value || 0; }).concat([1]));
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    data.forEach(function (d, i) {
      var y = 12 + i * 38;
      var bw = (W - 190) * ((+d.value || 0) / max);
      var lab = svgEl("text", { x: pad, y: y + 18, fill: "var(--ink)", "font-size": 12 });
      lab.textContent = d.label;
      svg.appendChild(lab);
      svg.appendChild(svgEl("rect", { x: 150, y: y + 6, width: W - 190, height: 22, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      svg.appendChild(svgEl("rect", { x: 150, y: y + 6, width: Math.max(2, bw), height: 22, fill: i % 2 ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)" }));
      var val = svgEl("text", { x: W - 8, y: y + 22, "text-anchor": "end", fill: "var(--ink-mute)", "font-size": 11 });
      val.textContent = d.value;
      svg.appendChild(val);
    });
    stage.innerHTML = "";
    stage.appendChild(svg);
  }

  if (kind === "grpo") grpo(); else if (kind === "bars") bars(); else answerMap();
})();
