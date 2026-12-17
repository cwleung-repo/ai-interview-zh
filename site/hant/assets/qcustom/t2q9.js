window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var cols = k.slider("欄數", 1, 3, 2, 1, function (v) { return v + " 欄"; });
  var lines = k.slider("每欄行數", 2, 6, 3, 1, function (v) { return v + " 行"; });
  var layout = k.check("先做版面分析", false);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "關掉版面分析，看編號如何左右欄交錯；開啟後，編號變成先讀完一欄再進下一欄。";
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
    var svg = k.svgBox((aware ? "版面分析後：" : "按字元流讀：") + "編號順序" + (aware ? "按欄連續" : "左右交錯"));
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, (aware ? "先讀完一欄，再進下一欄" : "同一行被左右欄交錯讀"), { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, c + " 欄 × " + L + " 行；數字 = 閱讀順序", { "font-size": 11, fill: "var(--ink-mute)" }));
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
      svg.appendChild(k.text((ax + bx2) / 2, Math.min(ay, by2) - 10, "跨欄", { "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));
    } else if (aware) {
      svg.appendChild(k.text(gx + gw, gy + gh + 20, "欄內順序連續", { "text-anchor": "end", "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));
    }
    svg.appendChild(k.text(8, gy + gh + 38, "版面塊 = 一欄，不是一行；分塊邊界要對齊欄邊界。", { "font-size": 10, fill: "var(--ink-mute)" }));

    var wrong = aware ? 0 : (c - 1) * L;
    var trans = c * L - 1;
    var correct = trans > 0 ? (1 - wrong / trans) * 100 : 100;
    var mixed = aware ? 0 : (c - 1) / c * 100;

    k.show(svg);

    k.clearStats();
    k.addStat("跨欄錯序轉移", wrong + " 處");
    k.addStat("順序正確率", correct.toFixed(0) + "%");
    k.addStat("塊內混欄率", mixed.toFixed(0) + "%");
    k.note.textContent = "多欄 PDF 不先分欄，左右欄會被交錯讀成一句話；分塊邊界要對齊版面邊界。表格轉 Markdown/HTML 並保留表頭，圖表靠多模態描述加正文一起索引。";
  }
  draw();
};
