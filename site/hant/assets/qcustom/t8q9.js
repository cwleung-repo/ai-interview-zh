window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var nodes = [
    { n: "使用者", x: 50 },
    { n: "CDN / 邊緣", x: 180 },
    { n: "無狀態閘道", x: 320 },
    { n: "推理池", x: 460 },
    { n: "SSE / WS", x: 590 }
  ], sel = 1;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一段：看請求從 CDN 到閘道、推理池再到串流回傳；只有需要上行/打斷才從 SSE 換 WebSocket。";
  function draw() {
    var W = 720, H = 420, y = 90;
    var defs = k.S("defs");
    var marker = k.S("marker", { id: "a", markerWidth: 6, markerHeight: 6, refX: 5, refY: 3, orient: "auto" });
    marker.appendChild(k.S("path", { d: "M0,0 L6,3 L0,6 Z", fill: "var(--ink-mute)" }));
    defs.appendChild(marker);
    var svg = k.svgBox("即時聊天入口：CDN → 閘道 → 推理 → SSE/WS");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(defs);
    svg.appendChild(k.text(12, 24, "即時聊天入口：先 SSE，必要時才 WebSocket", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "上：請求方向；下：串流回傳。點任一節點看它在延遲與狀態上的角色。", { "font-size": 11, fill: "var(--ink-mute)" }));
    nodes.forEach(function (nd, i) {
      var box = k.S("rect", { x: nd.x, y: y - 28, width: 112, height: 56, fill: i === sel ? "var(--blueprint)" : "var(--bg)", opacity: i === sel ? .92 : 1, stroke: i === sel ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1.2, cursor: "pointer" });
      box.setAttribute("data-node", i); svg.appendChild(box);
      svg.appendChild(k.text(nd.x + 56, y, nd.n, { "text-anchor": "middle", "font-size": 11, "font-weight": i === sel ? 700 : 400, fill: i === sel ? "#fff" : "var(--ink)" }));
      if (i < nodes.length - 1) {
        var x1 = nd.x + 112, x2 = nodes[i + 1].x;
        svg.appendChild(k.S("line", { x1: x1, y1: y, x2: x2, y2: y, stroke: "var(--blueprint)", "stroke-width": 1.2, "marker-end": "url(#a)" }));
      }
    });
    svg.appendChild(k.S("line", { x1: 590, y1: 140, x2: 590, y2: 210, stroke: "var(--lab-brown-1)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: 590, y1: 210, x2: 340, y2: 210, stroke: "var(--lab-brown-1)", "stroke-width": 1.2, "marker-end": "url(#a)" }));
    svg.appendChild(k.S("line", { x1: 340, y1: 210, x2: 100, y2: 210, stroke: "var(--lab-brown-1)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(350, 230, "串流回傳：單向下行（SSE）", { "font-size": 10, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.text(590, 260, "需要上行 / 打斷 / 語音", { "text-anchor": "middle", "font-size": 10, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.S("line", { x1: 590, y1: 265, x2: 590, y2: 300, stroke: "var(--lab-brown-1)", "stroke-width": 1.2, "stroke-dasharray": "3 3" }));
    svg.appendChild(k.text(590, 318, "WebSocket", { "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.text(12, 356, "首 token 延遲是體驗核心：閘道不能等整段生成完；CDN 只做靜態與邊緣快取。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(12, 390, "點節點；無狀態閘道可水平擴，推理池按模型分池。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-node");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中", nodes[sel].n);
    k.addStat("入口", "CDN + 無狀態閘道");
    k.addStat("串流", "SSE 下行；必要時 WS");
    k.addStat("首 token", "先回，不整段等");
    k.note.textContent = "點節點；預設 SSE 單向下行，只有需要上行、打斷或語音時才換 WebSocket。";
  }
  draw();
};
