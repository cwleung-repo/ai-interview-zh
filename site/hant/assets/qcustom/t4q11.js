window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q11"] = function (k) {
  k.ctrls.innerHTML = "";
  var LOGITS = [3.6, 3.1, 2.4, 1.8, 1.2, 0.6, 0.1, -0.6];
  var PMAX = 0.35;

  var modeLabel = k.E("label");
  modeLabel.appendChild(k.E("span", "", "蒸餾方式"));
  modeLabel.appendChild(document.createTextNode(" "));
  var sel = k.E("select");
  sel.setAttribute("aria-label", "蒸餾方式");
  [["logit", "logit"], ["reason", "推理軌跡"], ["seq", "序列"]].forEach(function (o) {
    var op = k.E("option", "", o[1]); op.value = o[0]; if (o[0] === "logit") op.selected = true; sel.appendChild(op);
  });
  modeLabel.appendChild(sel);
  k.ctrls.appendChild(modeLabel);
  k.ctrls.appendChild(document.createTextNode(" "));

  var sT = k.slider("溫度 T", 1, 10, 3, 0.5, function (v) { return v.toFixed(1); });
  var sK = k.slider("top-k logits", 0, 8, 4, 1, function (v) { return v === 0 ? "全量" : "前 " + v; });
  var sCov = k.slider("題型覆蓋", 0, 100, 60, 5, function (v) { return v + "%"; });
  [sT, sK, sCov].forEach(function (c) { c.on(draw); });
  sel.addEventListener("change", draw);

  function draw() {
    var T = sT.value, K = sK.value, cov = sCov.value, mode = sel.value;
    var ex = LOGITS.map(function (z) { return Math.exp(z / T); });
    var sum = ex.reduce(function (a, b) { return a + b; }, 0);
    var p = ex.map(function (e) { return e / sum; });
    var ent = -p.reduce(function (a, v) { return a + (v > 0 ? v * Math.log(v) : 0); }, 0);
    var eff = Math.exp(ent);
    var sorted = p.slice().sort(function (a, b) { return b - a; });
    var kept = K === 0 ? 8 : K;
    var mass = sorted.slice(0, kept).reduce(function (a, b) { return a + b; }, 0);
    var tail = 1 - mass;
    var maxP = Math.max.apply(null, p);

    var bars = p.map(function (v, i) {
      var inK = i < kept, h = Math.min(100, v / PMAX * 100);
      return '<div style="flex:1 1 0;min-width:0">' +
        '<div style="height:104px;display:flex;align-items:flex-end;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
        '<div style="width:100%;height:' + Math.max(2, h).toFixed(1) + '%;background:' + (inK ? "var(--blueprint)" : "var(--rule-strong)") + '"></div></div>' +
        '<div style="font:9px/1.7 var(--font-mono);text-align:center;color:' + (inK ? "var(--ink)" : "var(--ink-mute)") + '">c' + (i + 1) + '</div></div>';
    }).join("");

    var sig = mode === "logit" ? "整條分佈（8 個機率）" : (mode === "reason" ? "軌跡 + 最終答案" : "僅取樣答案（one-hot）");
    var note = mode === "logit" ? "logit 蒸餾能用到負類機率裡的暗知識；溫度越高分佈越平，但教師噪聲也被放大。" :
      (mode === "reason" ? "沒有 logits 時只能學思維鏈：資訊少一截，但過程可檢查，錯誤軌跡要過濾。" :
        "黑盒 API 只有答案：退化成 SFT，靠取樣多樣性與資料篩選補資訊。");

    k.stage.innerHTML =
      '<div style="font:11px/1.5 var(--font-mono);color:var(--ink-mute);margin-bottom:6px">教師分佈 @T=' + T.toFixed(1) +
      ' · 熵 ' + ent.toFixed(2) + ' nats · 有效類別 ' + eff.toFixed(1) + '</div>' +
      '<div style="display:flex;gap:3px;align-items:flex-end">' + bars + '</div>' +
      '<div style="display:flex;justify-content:space-between;font:10px/1.4 var(--font-mono);color:var(--ink-mute);margin-top:4px">' +
      '<span>top-' + kept + ' 保留 ' + (mass * 100).toFixed(1) + '%</span><span>長尾丟棄 ' + (tail * 100).toFixed(1) + '%</span></div>' +
      '<div style="margin-top:10px;font:10px/1.4 var(--font-mono);color:var(--ink-mute)">題型覆蓋 ' + cov + '%</div>' +
      '<div style="height:14px;border:1px solid var(--rule-soft);background:var(--bg-surface);margin-top:3px">' +
      '<div style="height:100%;width:' + cov + '%;background:var(--lab-brown-1)"></div></div>' +
      '<div style="margin-top:8px;font:11px/1.5 var(--font-mono);color:var(--ink-soft)">' + note + '</div>';

    k.clearStats();
    k.addStat("軟標籤熵", ent.toFixed(2) + " nats");
    k.addStat("有效類別", eff.toFixed(1));
    k.addStat("top-" + kept + " 品質", (mass * 100).toFixed(1) + "%");
    k.addStat("長尾噪聲", (tail * 100).toFixed(1) + "%");
    k.addStat("監督訊號", sig);
    k.addStat("覆蓋缺口", (100 - cov) + "%");
    k.note.textContent = "溫度把 softmax 壓平：熵升高 = 類間相似性暴露，同時也把噪聲填進長尾。資訊量 logit > 推理軌跡 > 序列；先補題型覆蓋，再談資料量翻倍。";
  }
  draw();
};
