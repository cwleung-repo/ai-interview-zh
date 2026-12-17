window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var read = k.check("能讀私有內容", true);
  var egress = k.check("能發 HTTP 出網", true);
  var write = k.check("能呼叫寫介面", true);
  var ext = k.check("能檢索外部網頁", true);
  var enc = k.check("輸出按上下文編碼", false);
  var limit = k.check("token/步數上限", false);
  read.on(draw); egress.on(draw); write.on(draw); ext.on(draw); enc.on(draw); limit.on(draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "關掉讀權限、出網或寫介面，看四條危害鏈有幾條仍活躍；再開啟輸出編碼與步數上限，看最後兩條能否被切斷。";

  function draw() {
    var perms = (read.value ? 1 : 0) + (egress.value ? 1 : 0) + (write.value ? 1 : 0) + (ext.value ? 1 : 0);
    var chainA = read.value && (egress.value || write.value);
    var chainB = ext.value && write.value;
    var chainC = !enc.value;
    var chainD = !limit.value;
    var chains = (chainA ? 1 : 0) + (chainB ? 1 : 0) + (chainC ? 1 : 0) + (chainD ? 1 : 0);
    var rows = [
      [chainA, "讀私有 + 出網/寫", "資料外洩"],
      [chainB, "外部網頁 + 寫介面", "破壞動作"],
      [chainC, "輸出未淨化", "SQL/HTML/shell"],
      [chainD, "無步數/token 上限", "賬單失控"]
    ];
    var W = 600, H = 300, x0 = 170, x1 = 540, y0 = 64;
    var title = "4 條危害鏈中 " + chains + " 條仍活躍";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "組合風險：單條權限可控，鏈條同時滿足才出事", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 1, 2, 3, 4].forEach(function (t) {
      var x = x0 + t / 4 * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: y0 - 6, x2: x, y2: y0 + 30, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: y0 + 30, x2: x, y2: y0 + 35, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, y0 + 49, t + " 條", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("rect", { x: x0, y: y0, width: Math.max(2, chains / 4 * (x1 - x0)), height: 26, fill: chains >= 3 ? "var(--wrong,#b0344d)" : chains >= 2 ? "var(--lab-brown-1)" : "var(--blueprint)" }));
    svg.appendChild(k.text(x0 + 8, y0 + 17, chains + " / 4 活躍", { "font-size": 11, "font-weight": 700, fill: "#fff" }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0 + 30, x2: x1, y2: y0 + 30, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 + 76, "活躍危害鏈", { "font-size": 10, fill: "var(--ink-mute)" }));

    y0 = 118;
    rows.forEach(function (r, i) {
      var y = y0 + i * 36, on = r[0];
      svg.appendChild(k.text(8, y + 16, r[1], { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("circle", { cx: 154, cy: y + 11, r: 5, fill: on ? "var(--wrong,#b0344d)" : "var(--ink-mute)", opacity: on ? 1 : 0.4 }));
      svg.appendChild(k.text(166, y + 16, on ? "活躍 · " + r[2] : "已切斷", { "font-size": 10, "font-weight": on ? 700 : 400, fill: on ? "var(--wrong,#b0344d)" : "var(--ink-mute)" }));
    });

    if (chainA) {
      svg.appendChild(k.text(8, 292, "最直接外洩：能讀私有內容 + 能發 HTTP 或寫介面", { "font-size": 10, fill: "var(--wrong,#b0344d)" }));
    } else {
      svg.appendChild(k.text(8, 292, "讀與出站/寫未同時具備，資料外洩鏈已斷。", { "font-size": 10, fill: "var(--ink-mute)" }));
    }

    k.show(svg);

    k.clearStats();
    k.addStat("活躍權限", perms + " / 4");
    k.addStat("活躍危害鏈", chains + " / 4");
    k.addStat("風險等級", chains <= 1 ? "低" : chains <= 2 ? "中" : "高");
    k.note.textContent = "過度代理常和注入組合：能讀郵件 + 能發請求 = 資料外洩；輸出不淨化等於把模型變成注入入口。先收緊工具與出站權限，過濾可以迭代，權限事故不可逆。";
  }
  draw();
};
