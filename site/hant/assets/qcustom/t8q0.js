window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var nodes = [
    { n: "來原始檔", x: 40, y: 120 },
    { n: "解析 / 切塊", x: 190, y: 120 },
    { n: "向量 + 倒排索引", x: 340, y: 120 },
    { n: "ACL 前置過濾", x: 490, y: 120 },
    { n: "檢索 + 重排", x: 490, y: 250 },
    { n: "答案 + 引用", x: 340, y: 250 }
  ], sel = 3;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一節點：看檔案如何進索引、查詢如何在檢索前套 ACL；越權內容不能先進候選。";
  function draw() {
    var W = 720, H = 430;
    var defs = k.S("defs");
    var marker = k.S("marker", { id: "a", markerWidth: 6, markerHeight: 6, refX: 5, refY: 3, orient: "auto" });
    marker.appendChild(k.S("path", { d: "M0,0 L6,3 L0,6 Z", fill: "var(--ink-mute)" }));
    defs.appendChild(marker);
    var svg = k.svgBox("企業 RAG：檔案進索引，查詢先過 ACL 再檢索");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(defs);
    svg.appendChild(k.text(12, 24, "企業 RAG：索引與查詢兩條路，ACL 必須在檢索前", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "點節點；檔案 ingestion 與 query path 共用同一套 tenant / ACL。", { "font-size": 11, fill: "var(--ink-mute)" }));
    nodes.forEach(function (nd, i) {
      var b = k.S("rect", { x: nd.x, y: nd.y, width: 142, height: 48, fill: i === sel ? "var(--blueprint)" : "var(--bg)", opacity: i === sel ? .9 : 1, stroke: i === sel ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1.2, cursor: "pointer" });
      b.setAttribute("data-node", i); svg.appendChild(b);
      svg.appendChild(k.text(nd.x + 71, nd.y + 29, nd.n, { "text-anchor": "middle", "font-size": 10, "font-weight": i === sel ? 700 : 400, fill: i === sel ? "#fff" : "var(--ink)" }));
    });
    [["40", "190"], ["190", "340"], ["340", "490"]].forEach(function (p, i) {
      var a = p[0] === "40" ? nodes[0] : p[0] === "190" ? nodes[1] : nodes[2], b = p[1] === "190" ? nodes[1] : p[1] === "340" ? nodes[2] : nodes[3];
      svg.appendChild(k.S("line", { x1: a.x + 142, y1: a.y + 24, x2: b.x - 2, y2: b.y + 24, stroke: "var(--ink-mute)", "stroke-width": 1, "marker-end": "url(#a)" }));
    });
    svg.appendChild(k.S("line", { x1: 490, y1: 168, x2: 490, y2: 250, stroke: "var(--blueprint)", "stroke-width": 1.4, "stroke-dasharray": "4 3" }));
    svg.appendChild(k.S("line", { x1: 632, y1: 274, x2: 682, y2: 274, stroke: "var(--ink-mute)", "stroke-width": 1, "marker-end": "url(#a)" }));
    svg.appendChild(k.text(646, 268, "→", { "font-size": 11, fill: "var(--ink-mute)" }));
    svg.appendChild(k.S("line", { x1: 490, y1: 298, x2: 482, y2: 298, stroke: "var(--ink-mute)", "stroke-width": 1, "marker-end": "url(#a)" }));
    svg.appendChild(k.text(12, 380, "查詢：ACL 先過濾候選集；租戶與引用沿用 ingestion metadata。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-node");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中", nodes[sel].n);
    k.addStat("查詢路徑", "ACL → 檢索 → 重排");
    k.addStat("索引", "向量 + 倒排");
    k.addStat("租戶", "分割槽");
    k.note.textContent = "點節點；ACL 必須在候選集之前過濾，否則越權 chunk 會先進上下文。";
  }
  draw();
};
