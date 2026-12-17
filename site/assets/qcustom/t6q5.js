window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var allow = k.check("出站域名白名单", true);
  var proxy = k.check("图片/链接走代理", true);
  var seg = k.check("网络分段：敏感环境无出网", false);
  var confirm = k.check("发送类动作人工确认", true);
  var perm = k.slider("工具权限", 1, 3, 2, 1, function (v) { return ["只读", "读写", "读写+发送"][v - 1]; });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "逐层关掉图片代理、网络分段与发送审批，看上方开放通道的条怎样缩短；仍开放的通道就是可外泄路径。";
  function draw() {
    var P = perm.value;
    var closedProxy = proxy.value || seg.value;
    var closedNet = allow.value || seg.value;
    var rows = [
      ["markdown 图片 URL", closedProxy, "渲染层 GET 可带拼接数据"],
      ["链接预览", closedProxy, "预览服务主动抓取"],
      ["DNS 查询", closedNet, "任意域名解析"],
      ["工具参数里的地址", closedNet, "工具发起外部请求"],
      ["错误信息 / 日志", seg.value, "回显外部内容"],
      ["发送类动作（邮件/消息）", P === 3 ? confirm.value : true, P === 3 ? "需要发送权限" : "当前权限不可发送"]
    ];
    var auto = 0, pending = 0;
    var states = rows.map(function (r, i) {
      if (i === 5 && P !== 3) return "perm";
      if (r[1]) return i === 5 ? "pending" : "closed";
      return "open";
    });
    states.forEach(function (st) { if (st === "open") auto++; if (st === "pending") pending++; });
    var W = 600, H = 300, x0 = 150, x1 = 540, y0 = 66;
    var title = auto ? "仍有 " + auto + " 条可直接外泄的通道" : "没有可直接外泄的通道";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "6 条出站通道的防线状态；红 = 开放，蓝 = 需审批，灰 = 已封", { "font-size": 11, fill: "var(--ink-mute)" }));

    var total = 6, segs = [["open", auto, "var(--wrong,#b0344d)", "开放"], ["pending", pending, "var(--blueprint)", "审批"], ["closed", states.filter(function (x) { return x === "closed"; }).length, "var(--ink-mute)", "已封"], ["perm", states.filter(function (x) { return x === "perm"; }).length, "var(--rule-strong)", "不可达"]];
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
      var txt = st === "open" ? "开放" : st === "pending" ? "需审批" : st === "perm" ? "权限不可达" : "已封";
      svg.appendChild(k.text(8, y + 12, r[0], { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("circle", { cx: 132, cy: y + 7, r: 5, fill: fill, opacity: st === "closed" || st === "perm" ? 0.5 : 1 }));
      svg.appendChild(k.text(146, y + 12, txt, { "font-size": 10, fill: st === "open" ? "var(--wrong,#b0344d)" : "var(--ink-mute)" }));
    });

    if (auto) {
      var ax = x0 + auto / total * (x1 - x0);
      svg.appendChild(k.S("line", { x1: ax, y1: y0 - 52, x2: ax, y2: y0 - 30, stroke: "var(--wrong,#b0344d)", "stroke-width": 1.3 }));
      svg.appendChild(k.text(ax, y0 - 58, "最危险边界", { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));
    }
    svg.appendChild(k.text(8, 292, "风险 = 被注入后可达的出站通道；白名单、代理、分段、审批逐层切断。", { "font-size": 10, fill: "var(--ink-mute)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("可自动外泄通道", auto + "/6");
    k.addStat("需人工审批", pending);
    k.addStat("可执行动作", ["只读", "读+写", "读+写+发送"][P - 1]);
    k.addStat("网络分段", seg.value ? "已分段" : "未分段");
    k.addStat("发送审批", confirm.value ? "强制人工" : "自动放行");
    k.note.textContent = "风险不是「模型会不会被骗」，而是「被骗后能做什么」；出站白名单、图片代理、网络分段与审批逐层切断通道。";
  }
  allow.on(draw); proxy.on(draw); seg.on(draw); confirm.on(draw); perm.on(draw); draw();
};
