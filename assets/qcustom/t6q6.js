window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var rec = k.slider("检测召回率", 50, 100, 90, 5, function (v) { return v + "%"; });
  var mask = k.check("写入前脱敏（日志/trace）", true);
  var deid = k.check("训练数据去标识", true);
  var del = k.check("删除传播到索引/缓存/向量/备份", true);
  function draw() {
    var R = rec.value / 100, N = 8, det = Math.round(N * R), missed = N - det;
    var prompt = mask.value ? missed : N;
    var logs = mask.value ? missed : N;
    var train = deid.value ? missed : N;
    var vec = del.value ? 0 : N, backup = del.value ? 0 : N;
    var total = prompt + logs + train + vec + backup;
    var sinks = [["Prompt / 第三方模型", prompt], ["日志 / trace", logs], ["训练数据", train], ["向量库", vec], ["备份", backup]];
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">一段会话含 8 处 PII：姓名·手机·身份证·银行卡·地址·邮箱·医疗·亲属关系</div>';
    sinks.forEach(function (s) {
      var bad = s[1] > 0;
      html += '<div style="display:flex;align-items:center;gap:8px;border-bottom:1px dashed var(--rule-soft);padding:6px 0"><span style="flex:1 1 auto;min-width:0">' + s[0] + '</span><span style="flex:0 0 auto;font:11px var(--font-mono);color:' + (bad ? "var(--wrong)" : "var(--ink-mute)") + '">' + (bad ? s[1] + " 条明文" : "0 条") + '</span></div>';
    });
    html += '<div style="font:12px var(--font-mono);color:' + (del.value ? "var(--lab-ok)" : "var(--wrong)") + ';margin-top:8px">' + (del.value ? "删除请求 → 索引 / 缓存 / 向量库 / 备份：4 处可验证回执" : "删除只覆盖主库，备份与向量库仍有明文") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("明文副本总数", total);
    k.addStat("漏检 PII", missed + " 条");
    k.addStat("已脱敏", det + " 条");
    k.addStat("删除传播点", del.value ? "4/4" : "0/4");
    k.note.textContent = "最小化最有效：能不留就不留；脱敏必须在写入前完成，事后清洗往往已扩散到备份与下游。";
  }
  rec.on(draw); mask.on(draw); deid.on(draw); del.on(draw); draw();
};
