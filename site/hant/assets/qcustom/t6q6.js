window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var rec = k.slider("檢測召回率", 50, 100, 90, 5, function (v) { return v + "%"; });
  var mask = k.check("寫入前脫敏（日誌/trace）", true);
  var deid = k.check("訓練資料去標識", true);
  var del = k.check("刪除傳播到索引/快取/向量/備份", true);
  function draw() {
    var R = rec.value / 100, N = 8, det = Math.round(N * R), missed = N - det;
    var prompt = mask.value ? missed : N;
    var logs = mask.value ? missed : N;
    var train = deid.value ? missed : N;
    var vec = del.value ? 0 : N, backup = del.value ? 0 : N;
    var total = prompt + logs + train + vec + backup;
    var sinks = [["Prompt / 第三方模型", prompt], ["日誌 / trace", logs], ["訓練資料", train], ["向量庫", vec], ["備份", backup]];
    var html = '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:8px">一段會話含 8 處 PII：姓名·手機·身份證·銀行卡·地址·郵箱·醫療·親屬關係</div>';
    sinks.forEach(function (s) {
      var bad = s[1] > 0;
      html += '<div style="display:flex;align-items:center;gap:8px;border-bottom:1px dashed var(--rule-soft);padding:6px 0"><span style="flex:1 1 auto;min-width:0">' + s[0] + '</span><span style="flex:0 0 auto;font:11px var(--font-mono);color:' + (bad ? "var(--wrong)" : "var(--ink-mute)") + '">' + (bad ? s[1] + " 條明文" : "0 條") + '</span></div>';
    });
    html += '<div style="font:12px var(--font-mono);color:' + (del.value ? "var(--lab-ok)" : "var(--wrong)") + ';margin-top:8px">' + (del.value ? "刪除請求 → 索引 / 快取 / 向量庫 / 備份：4 處可驗證回執" : "刪除只覆蓋主庫，備份與向量庫仍有明文") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("明文副本總數", total);
    k.addStat("漏檢 PII", missed + " 條");
    k.addStat("已脫敏", det + " 條");
    k.addStat("刪除傳播點", del.value ? "4/4" : "0/4");
    k.note.textContent = "最小化最有效：能不留就不留；脫敏必須在寫入前完成，事後清洗往往已擴散到備份與下游。";
  }
  rec.on(draw); mask.on(draw); deid.on(draw); del.on(draw); draw();
};
