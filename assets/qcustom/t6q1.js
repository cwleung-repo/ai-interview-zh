window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var read = k.check("能读私有内容", true);
  var egress = k.check("能发 HTTP 出网", true);
  var write = k.check("能调用写接口", true);
  var ext = k.check("能检索外部网页", true);
  var enc = k.check("输出按上下文编码", false);
  var limit = k.check("token/步数上限", false);
  read.on(draw); egress.on(draw); write.on(draw); ext.on(draw); enc.on(draw); limit.on(draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "关掉读权限、出网或写接口，看四条危害链有几条仍活跃；再打开输出编码与步数上限，看最后两条能否被切断。";

  function draw() {
    var perms = (read.value ? 1 : 0) + (egress.value ? 1 : 0) + (write.value ? 1 : 0) + (ext.value ? 1 : 0);
    var chainA = read.value && (egress.value || write.value);
    var chainB = ext.value && write.value;
    var chainC = !enc.value;
    var chainD = !limit.value;
    var chains = (chainA ? 1 : 0) + (chainB ? 1 : 0) + (chainC ? 1 : 0) + (chainD ? 1 : 0);
    var rows = [
      [chainA, "读私有 + 出网/写", "数据外泄"],
      [chainB, "外部网页 + 写接口", "破坏动作"],
      [chainC, "输出未净化", "SQL/HTML/shell"],
      [chainD, "无步数/token 上限", "账单失控"]
    ];
    var W = 600, H = 300, x0 = 170, x1 = 540, y0 = 64;
    var title = "4 条危害链中 " + chains + " 条仍活跃";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "组合风险：单条权限可控，链条同时满足才出事", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 1, 2, 3, 4].forEach(function (t) {
      var x = x0 + t / 4 * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: y0 - 6, x2: x, y2: y0 + 30, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: y0 + 30, x2: x, y2: y0 + 35, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, y0 + 49, t + " 条", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("rect", { x: x0, y: y0, width: Math.max(2, chains / 4 * (x1 - x0)), height: 26, fill: chains >= 3 ? "var(--wrong,#b0344d)" : chains >= 2 ? "var(--lab-brown-1)" : "var(--blueprint)" }));
    svg.appendChild(k.text(x0 + 8, y0 + 17, chains + " / 4 活跃", { "font-size": 11, "font-weight": 700, fill: "#fff" }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0 + 30, x2: x1, y2: y0 + 30, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 + 76, "活跃危害链", { "font-size": 10, fill: "var(--ink-mute)" }));

    y0 = 118;
    rows.forEach(function (r, i) {
      var y = y0 + i * 36, on = r[0];
      svg.appendChild(k.text(8, y + 16, r[1], { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("circle", { cx: 154, cy: y + 11, r: 5, fill: on ? "var(--wrong,#b0344d)" : "var(--ink-mute)", opacity: on ? 1 : 0.4 }));
      svg.appendChild(k.text(166, y + 16, on ? "活跃 · " + r[2] : "已切断", { "font-size": 10, "font-weight": on ? 700 : 400, fill: on ? "var(--wrong,#b0344d)" : "var(--ink-mute)" }));
    });

    if (chainA) {
      svg.appendChild(k.text(8, 292, "最直接外泄：能读私有内容 + 能发 HTTP 或写接口", { "font-size": 10, fill: "var(--wrong,#b0344d)" }));
    } else {
      svg.appendChild(k.text(8, 292, "读与出站/写未同时具备，数据外泄链已断。", { "font-size": 10, fill: "var(--ink-mute)" }));
    }

    k.show(svg);

    k.clearStats();
    k.addStat("活跃权限", perms + " / 4");
    k.addStat("活跃危害链", chains + " / 4");
    k.addStat("风险等级", chains <= 1 ? "低" : chains <= 2 ? "中" : "高");
    k.note.textContent = "过度代理常和注入组合：能读邮件 + 能发请求 = 数据外泄；输出不净化等于把模型变成注入入口。先收紧工具与出站权限，过滤可以迭代，权限事故不可逆。";
  }
  draw();
};
