window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var hosts = 4, servers = 8, mcp = true;
  var h = k.slider("宿主數", 2, 8, 4, 1, function (v) { return v; });
  var s = k.slider("server 數", 2, 10, 8, 1, function (v) { return v; });
  var c = k.check("啟用 MCP", true);

  function draw() {
    hosts = h.value; servers = s.value; mcp = c.value;
    var svg = k.svgBox("MCP 適配層：" + hosts + " 個宿主與 " + servers + " 個 server，適配點 " + (mcp ? hosts + servers : hosts * servers));
    var y0 = 42, avail = k.H - 82;
    var hn = Math.min(18, avail / hosts - 4);
    var sn = Math.min(18, avail / servers - 4);
    var hx = 18, hw = 62, sx = k.W - 80, sw = 62;
    var hostY = function (i) { return y0 + (avail / hosts) * i + (avail / hosts - hn) / 2; };
    var srvY = function (j) { return y0 + (avail / servers) * j + (avail / servers - sn) / 2; };

    if (mcp) {
      svg.appendChild(k.S("rect", { x: k.W / 2 - 34, y: k.H / 2 - 26, width: 68, height: 52, fill: "var(--blueprint-tint-strong, rgba(53,83,255,.18))", stroke: "var(--blueprint)" }));
      svg.appendChild(k.text(k.W / 2 - 24, k.H / 2 - 2, "MCP", { "font-size": 13, fill: "var(--ink)" }));
      svg.appendChild(k.text(k.W / 2 - 20, k.H / 2 + 14, hosts + "+" + servers, { "font-size": 10 }));
      for (var i = 0; i < hosts; i++) {
        svg.appendChild(k.S("line", { x1: hx + hw, y1: hostY(i) + hn / 2, x2: k.W / 2 - 34, y2: k.H / 2, stroke: "var(--blueprint)", "stroke-width": 1, opacity: .45 }));
        svg.appendChild(k.S("rect", { x: hx, y: hostY(i), width: hw, height: hn, fill: "var(--bg-surface)", stroke: "var(--rule)" }));
        svg.appendChild(k.text(hx + 8, hostY(i) + hn / 2 + 4, "宿主 " + (i + 1), { "font-size": 10 }));
      }
      for (var j = 0; j < servers; j++) {
        svg.appendChild(k.S("line", { x1: k.W / 2 + 34, y1: k.H / 2, x2: sx, y2: srvY(j) + sn / 2, stroke: "var(--blueprint)", "stroke-width": 1, opacity: .45 }));
        svg.appendChild(k.S("rect", { x: sx, y: srvY(j), width: sw, height: sn, fill: "var(--bg-surface)", stroke: "var(--rule)" }));
        svg.appendChild(k.text(sx + 6, srvY(j) + sn / 2 + 4, "S" + (j + 1), { "font-size": 10 }));
      }
      svg.appendChild(k.text(hx, k.H - 14, "每個宿主一條協議客戶端", { "font-size": 10 }));
      svg.appendChild(k.text(sx - 20, k.H - 14, "每個 server 實現一次", { "font-size": 10 }));
    } else {
      for (var a = 0; a < hosts; a++) {
        for (var b = 0; b < servers; b++) {
          svg.appendChild(k.S("line", { x1: hx + hw, y1: hostY(a) + hn / 2, x2: sx, y2: srvY(b) + sn / 2, stroke: "var(--wrong, #b0344d)", "stroke-width": 0.8, opacity: .22 }));
        }
        svg.appendChild(k.S("rect", { x: hx, y: hostY(a), width: hw, height: hn, fill: "var(--bg-surface)", stroke: "var(--rule)" }));
        svg.appendChild(k.text(hx + 8, hostY(a) + hn / 2 + 4, "宿主 " + (a + 1), { "font-size": 10 }));
      }
      for (var q = 0; q < servers; q++) {
        svg.appendChild(k.S("rect", { x: sx, y: srvY(q), width: sw, height: sn, fill: "var(--bg-surface)", stroke: "var(--rule)" }));
        svg.appendChild(k.text(sx + 6, srvY(q) + sn / 2 + 4, "S" + (q + 1), { "font-size": 10 }));
      }
      svg.appendChild(k.text(hx, k.H - 14, "直連：每對宿主 × server 各寫一套適配", { "font-size": 10 }));
    }
    k.show(svg);

    k.clearStats();
    k.addStat("對接點", mcp ? hosts + servers : hosts * servers);
    k.addStat("全直連需要", (hosts * servers) + " 套");
    k.addStat("節省", ((1 - (mcp ? (hosts + servers) : hosts * servers) / (hosts * servers)) * 100).toFixed(0) + "%");
    k.addStat("模式", mcp ? "MCP（宿主+server）" : "點對點適配");
    k.note.textContent = "MCP 把工具一次實現、多宿主複用：適配量從「宿主×server」降到「宿主+server」；模型與宿主之間仍是函式呼叫，MCP 是宿主與外部能力之間的一層。";
  }
  h.on(draw); s.on(draw); c.on(draw); draw();
};
