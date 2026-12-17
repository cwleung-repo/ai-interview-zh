window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var leaves = [
    { name: "標題", y: 72, h: 28 },
    { name: "段落 1", y: 112, h: 52 },
    { name: "表格", y: 176, h: 38 },
    { name: "段落 2", y: 226, h: 46 },
    { name: "程式碼", y: 284, h: 34 }
  ], sel = 2;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一葉子：左邊頁面區塊與右邊檔案樹同時亮；切塊只發生在葉子，不在整頁或整段。";
  function draw() {
    var W = 760, H = 400, px = 64, py = 62, pw = 250, tx = 390, ty = 78;
    var svg = k.svgBox("檔案解析樹：只在葉子節點切塊");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "檔案解析樹：只在葉子節點切塊", { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "左：版面區塊；右：標題 / 段落 / 表格 / 程式碼的樹；點葉子看對應區塊。", { "font-size": 11, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("rect", { x: px, y: py, width: pw, height: 300, fill: "var(--bg-surface)", stroke: "var(--rule)", "stroke-width": 1 }));
    leaves.forEach(function (l, i) {
      var y = py + l.y - 62, h = l.h;
      var rect = k.S("rect", { x: px + 10, y: y, width: pw - 20, height: h, fill: "var(--blueprint)", opacity: i === sel ? .28 : .08, stroke: i === sel ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": i === sel ? 1.6 : 1, cursor: "pointer" });
      rect.setAttribute("data-leaf", i); svg.appendChild(rect);
      svg.appendChild(k.text(px + 20, y + Math.min(h - 8, 18), l.name, { "font-size": 11, fill: i === sel ? "var(--blueprint)" : "var(--ink)" }));
    });

    svg.appendChild(k.text(tx, ty, "檔案", { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.S("line", { x1: tx + 28, y1: ty + 16, x2: tx + 28, y2: ty + 34, stroke: "var(--ink-mute)", "stroke-width": 1 }));
    leaves.forEach(function (l, i) {
      var y = ty + 42 + i * 48;
      svg.appendChild(k.S("line", { x1: tx + 28, y1: y - 12, x2: tx + 64, y2: y - 12, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      var node = k.S("rect", { x: tx + 64, y: y - 22, width: 130, height: 30, fill: i === sel ? "var(--blueprint)" : "var(--bg)", opacity: i === sel ? .92 : 1, stroke: i === sel ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1, cursor: "pointer" });
      node.setAttribute("data-leaf", i); svg.appendChild(node);
      svg.appendChild(k.text(tx + 74, y - 3, l.name, { "font-size": 10, "font-weight": i === sel ? 700 : 400, fill: i === sel ? "#fff" : "var(--ink)" }));
      svg.appendChild(k.S("line", { x1: tx + 194, y1: y - 7, x2: tx + 216, y2: y - 7, stroke: "var(--blueprint)", "stroke-width": 1 }));
      svg.appendChild(k.text(tx + 222, y - 3, "chunk " + (i + 1), { "font-size": 10, fill: "var(--blueprint)" }));
    });
    svg.appendChild(k.text(px, 384, "葉子 = 可切塊單元；標題路徑保留在 metadata。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-leaf");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中葉子", leaves[sel].name);
    k.addStat("葉子數", leaves.length);
    k.addStat("切塊層級", "葉子 / 結構單元");
    k.note.textContent = "點葉子：切塊只在葉子，不把整頁或整段當一個 chunk；表格與程式碼保留結構。";
  }
  draw();
};
