window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var cols = k.slider("栏数", 1, 3, 2, 1, function (v) { return v + " 栏"; });
  var lines = k.slider("每栏行数", 2, 6, 3, 1, function (v) { return v + " 行"; });
  var layout = k.check("先做版面分析", false);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "关掉版面分析，看编号如何左右栏交错；打开后，编号变成先读完一栏再进下一栏。";
  cols.on(draw); lines.on(draw); layout.on(draw);

  function draw() {
    var c = cols.value, L = lines.value, aware = layout.value;
    var order = [], j, i;
    if (aware) {
      for (j = 0; j < c; j++) for (i = 0; i < L; i++) order.push([j, i]);
    } else {
      for (i = 0; i < L; i++) for (j = 0; j < c; j++) order.push([j, i]);
    }
    var nums = {}, pos;
    for (pos = 0; pos < order.length; pos++) nums[order[pos][0] + "," + order[pos][1]] = pos + 1;
    var W = 600, H = 300, gx = 110, gy = 64, gw = 400, gh = 170;
    var cw = gw / c, ch = gh / L;
    var svg = k.svgBox((aware ? "版面分析后：" : "按字符流读：") + "编号顺序" + (aware ? "按栏连续" : "左右交错"));
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, (aware ? "先读完一栏，再进下一栏" : "同一行被左右栏交错读"), { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, c + " 栏 × " + L + " 行；数字 = 阅读顺序", { "font-size": 11, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: gx, y: gy, width: gw, height: gh, fill: "none", stroke: "var(--ink)", "stroke-width": 1.2 }));
    for (j = 0; j < c; j++) {
      if (j) svg.appendChild(k.S("line", { x1: gx + j * cw, y1: gy, x2: gx + j * cw, y2: gy + gh, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    }
    for (i = 1; i < L; i++) svg.appendChild(k.S("line", { x1: gx, y1: gy + i * ch, x2: gx + gw, y2: gy + i * ch, stroke: "var(--rule-soft)", "stroke-width": 0.8 }));

    for (i = 0; i < L; i++) {
      for (j = 0; j < c; j++) {
        var num = nums[j + "," + i], cx = gx + j * cw + cw / 2, cy = gy + i * ch + ch / 2 + 5;
        var col = (j % 2 ? "var(--lab-brown-1)" : "var(--blueprint)");
        svg.appendChild(k.S("circle", { cx: cx, cy: cy - 5, r: Math.min(15, Math.min(cw, ch) / 2 - 3), fill: col, opacity: aware ? 0.9 : 0.55 }));
        svg.appendChild(k.text(cx, cy, String(num), { "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#fff" }));
      }
    }

    var firstCross = null;
    for (pos = 1; pos < order.length; pos++) {
      var a = order[pos - 1], b = order[pos];
      if (a[0] !== b[0] && !firstCross) firstCross = [a, b];
    }
    if (!aware && firstCross) {
      var ax = gx + firstCross[0][0] * cw + cw / 2, ay = gy + firstCross[0][1] * ch + ch / 2;
      var bx2 = gx + firstCross[1][0] * cw + cw / 2, by2 = gy + firstCross[1][1] * ch + ch / 2;
      svg.appendChild(k.S("line", { x1: ax, y1: ay, x2: bx2, y2: by2, stroke: "var(--blueprint)", "stroke-width": 1.5, "stroke-dasharray": "4 3" }));
      svg.appendChild(k.text((ax + bx2) / 2, Math.min(ay, by2) - 10, "跨栏", { "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));
    } else if (aware) {
      svg.appendChild(k.text(gx + gw, gy + gh + 20, "栏内顺序连续", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));
    }
    svg.appendChild(k.text(8, gy + gh + 38, "版面块 = 一栏，不是一行；分块边界要对齐栏边界。", { "font-size": 10, fill: "var(--ink-mute)" }));

    var wrong = aware ? 0 : (c - 1) * L;
    var trans = c * L - 1;
    var correct = trans > 0 ? (1 - wrong / trans) * 100 : 100;
    var mixed = aware ? 0 : (c - 1) / c * 100;

    k.show(svg);

    k.clearStats();
    k.addStat("跨栏错序转移", wrong + " 处");
    k.addStat("顺序正确率", correct.toFixed(0) + "%");
    k.addStat("块内混栏率", mixed.toFixed(0) + "%");
    k.note.textContent = "多栏 PDF 不先分栏，左右栏会被交错读成一句话；分块边界要对齐版面边界。表格转 Markdown/HTML 并保留表头，图表靠多模态描述加正文一起索引。";
  }
  draw();
};
