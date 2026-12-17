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

  function row(on, name, detail) {
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;margin-top:4px;' +
      'border:1px solid ' + (on ? "var(--wrong, #b0344d)" : "var(--rule-soft)") + ';background:' +
      (on ? "rgba(176,52,77,.08)" : "var(--bg-surface)") + '">' +
      '<b style="flex:0 0 92px;font:11px var(--font-mono);color:' + (on ? "var(--wrong, #b0344d)" : "var(--ink-mute)") + '">' +
      (on ? "危害链活跃" : "已切断") + '</b>' +
      '<span style="flex:1 1 auto;min-width:0;font:11px var(--font-mono);color:var(--ink)">' + name + '</span>' +
      '<span style="flex:0 0 auto;font:11px var(--font-mono);color:var(--ink-mute)">' + detail + '</span></div>';
  }

  function draw() {
    var perms = (read.value ? 1 : 0) + (egress.value ? 1 : 0) + (write.value ? 1 : 0) + (ext.value ? 1 : 0);
    var chainA = read.value && (egress.value || write.value);
    var chainB = ext.value && write.value;
    var chainC = !enc.value;
    var chainD = !limit.value;
    var chains = (chainA ? 1 : 0) + (chainB ? 1 : 0) + (chainC ? 1 : 0) + (chainD ? 1 : 0);
    var outCh = enc.value ? 0 : 3;
    var html = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:2px">OWASP 组合风险：单条可控，组合才出事</div>' +
      row(chainA, "提示注入 → 读私有 → 出网/写接口", "数据外泄") +
      row(chainB, "间接注入（外部网页）→ 写接口", "破坏动作") +
      row(chainC, "模型输出直接拼进 SQL/HTML/shell", "3 条通道") +
      row(chainD, "无 token/步数上限", "账单失控") +
      '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("活跃权限", perms + " / 4");
    k.addStat("活跃危害链", chains + " / 4");
    k.addStat("输出注入通道", outCh + " 条");
    k.addStat("风险等级", chains <= 1 ? "低" : chains <= 2 ? "中" : "高");
    k.note.textContent = "过度代理常和注入组合：能读邮件 + 能发请求 = 数据外泄；输出不净化等于把模型变成注入入口。先收紧工具与出站权限，过滤可以迭代，权限事故不可逆。";
  }
  draw();
};
