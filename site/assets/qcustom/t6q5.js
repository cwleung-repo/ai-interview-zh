window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var allow = k.check("出站域名白名单", true);
  var proxy = k.check("图片/链接走代理", true);
  var seg = k.check("网络分段：敏感环境无出网", false);
  var confirm = k.check("发送类动作人工确认", true);
  var perm = k.slider("工具权限", 1, 3, 2, 1, function (v) { return ["只读", "读写", "读写+发送"][v - 1]; });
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
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">假设 agent 已被注入：下面每个通道能否把数据送出去</div>';
    rows.forEach(function (r, i) {
      var state, col;
      if (i === 5 && P !== 3) { state = "权限不可达"; col = "var(--ink-mute)"; }
      else if (r[1]) { state = i === 5 ? "需人工审批" : "已封"; col = "var(--ink-mute)"; }
      else { state = "开放"; col = "var(--wrong)"; }
      if (state === "开放") auto++;
      if (state === "需人工审批") pending++;
      html += '<div style="display:flex;align-items:center;gap:8px;border-bottom:1px dashed var(--rule-soft);padding:6px 0"><span style="flex:1 1 auto;min-width:0">' + r[0] + '</span><span style="flex:0 0 auto;font:11px var(--font-mono);color:' + col + '">' + state + '</span></div>';
    });
    html += '<div style="font:12px var(--font-mono);color:' + (auto ? "var(--wrong)" : "var(--lab-ok)") + ';margin-top:8px">' + (auto ? auto + " 条通道可直接外泄 → 攻击者服务器" : "没有可直接外泄的通道；仍要审计审批流") + '</div>';
    k.stage.innerHTML = html;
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
