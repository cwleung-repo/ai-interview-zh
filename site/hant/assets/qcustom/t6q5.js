window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var allow = k.check("出站域名白名單", true);
  var proxy = k.check("圖片/連結走代理", true);
  var seg = k.check("網路分段：敏感環境無出網", false);
  var confirm = k.check("傳送類動作人工確認", true);
  var perm = k.slider("工具權限", 1, 3, 2, 1, function (v) { return ["只讀", "讀寫", "讀寫+傳送"][v - 1]; });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "逐層關掉圖片代理、網路分段與傳送審批，看上方開放通道的條怎樣縮短；仍開放的通道就是可外洩路徑。";
  function draw() {
    var P = perm.value;
    var closedProxy = proxy.value || seg.value;
    var closedNet = allow.value || seg.value;
    var rows = [
      ["markdown 圖片 URL", closedProxy, "渲染層 GET 可帶拼接資料"],
      ["連結預覽", closedProxy, "預覽服務主動抓取"],
      ["DNS 查詢", closedNet, "任意域名解析"],
      ["工具引數裡的地址", closedNet, "工具發起外部請求"],
      ["錯誤資訊 / 日誌", seg.value, "回顯外部內容"],
      ["傳送類動作（郵件/訊息）", P === 3 ? confirm.value : true, P === 3 ? "需要傳送權限" : "當前權限不可傳送"]
    ];
    var auto = 0, pending = 0;
    var states = rows.map(function (r, i) {
      if (i === 5 && P !== 3) return "perm";
      if (r[1]) return i === 5 ? "pending" : "closed";
      return "open";
    });
    states.forEach(function (st) { if (st === "open") auto++; if (st === "pending") pending++; });
    var W = 600, H = 300, x0 = 150, x1 = 540, y0 = 66;
    var title = auto ? "仍有 " + auto + " 條可直接外洩的通道" : "沒有可直接外洩的通道";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "6 條出站通道的防線狀態；紅 = 開放，藍 = 需審批，灰 = 已封", { "font-size": 11, fill: "var(--ink-mute)" }));

    var total = 6, segs = [["open", auto, "var(--wrong,#b0344d)", "開放"], ["pending", pending, "var(--blueprint)", "審批"], ["closed", states.filter(function (x) { return x === "closed"; }).length, "var(--ink-mute)", "已封"], ["perm", states.filter(function (x) { return x === "perm"; }).length, "var(--rule-strong)", "不可達"]];
    [0, 3, 6].forEach(function (t) {
      var x = x0 + t / total * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: y0 - 6, x2: x, y2: y0 + 30, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: y0 + 30, x2: x, y2: y0 + 35, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, y0 + 49, t + " / 6", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    var x = x0;
    segs.forEach(function (sg) {
      if (!sg[1]) return;
      var w = sg[1] / total * (x1 - x0);
      svg.appendChild(k.S("rect", { x: x, y: y0, width: w, height: 26, fill: sg[2], opacity: sg[0] === "closed" || sg[0] === "perm" ? 0.35 : 0.95 }));
      if (w > 34) svg.appendChild(k.text(x + w / 2, y0 + 17, sg[3] + " " + sg[1], { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: sg[0] === "closed" || sg[0] === "perm" ? "var(--ink)" : "#fff" }));
      x += w;
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y0 + 30, x2: x1, y2: y0 + 30, stroke: "var(--ink)", "stroke-width": 1.2 }));

    y0 = 100;
    rows.forEach(function (r, i) {
      var y = y0 + i * 30, st = states[i];
      var fill = st === "open" ? "var(--wrong,#b0344d)" : st === "pending" ? "var(--blueprint)" : st === "perm" ? "var(--rule-strong)" : "var(--ink-mute)";
      var txt = st === "open" ? "開放" : st === "pending" ? "需審批" : st === "perm" ? "權限不可達" : "已封";
      svg.appendChild(k.text(8, y + 12, r[0], { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("circle", { cx: 132, cy: y + 7, r: 5, fill: fill, opacity: st === "closed" || st === "perm" ? 0.5 : 1 }));
      svg.appendChild(k.text(146, y + 12, txt, { "font-size": 10, fill: st === "open" ? "var(--wrong,#b0344d)" : "var(--ink-mute)" }));
    });

    if (auto) {
      var ax = x0 + auto / total * (x1 - x0);
      svg.appendChild(k.S("line", { x1: ax, y1: y0 - 52, x2: ax, y2: y0 - 30, stroke: "var(--wrong,#b0344d)", "stroke-width": 1.3 }));
      svg.appendChild(k.text(ax, y0 - 58, "最危險邊界", { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));
    }
    svg.appendChild(k.text(8, 292, "風險 = 被注入後可達的出站通道；白名單、代理、分段、審批逐層切斷。", { "font-size": 10, fill: "var(--ink-mute)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("可自動外洩通道", auto + "/6");
    k.addStat("需人工審批", pending);
    k.addStat("可執行動作", ["只讀", "讀+寫", "讀+寫+傳送"][P - 1]);
    k.addStat("網路分段", seg.value ? "已分段" : "未分段");
    k.addStat("傳送審批", confirm.value ? "強制人工" : "自動放行");
    k.note.textContent = "風險不是「模型會不會被騙」，而是「被騙後能做什麼」；出站白名單、圖片代理、網路分段與審批逐層切斷通道。";
  }
  allow.on(draw); proxy.on(draw); seg.on(draw); confirm.on(draw); perm.on(draw); draw();
};
