window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var seeds = 50, expand = 3, pass = 60;
  var s = k.slider("專家種子條數", 10, 200, 50, 10, function (v) { return v; });
  var x = k.slider("擴寫倍率", 0, 5, 3, 0.5, function (v) { return "×" + v; });
  var p = k.slider("稽核透過率", 40, 90, 60, 5, function (v) { return v + "%"; });

  function draw() {
    seeds = s.value; expand = x.value; pass = p.value;
    var gen = Math.round(seeds * expand * pass / 100);
    var n = seeds + gen;
    var half = 1.96 * Math.sqrt(0.25 / n) * 100;
    var per = Math.round(n / 6);
    var maxN = 1200;
    var seedPct = seeds / maxN * 100, genPct = gen / maxN * 100;
    var html = '<div style="font:11px var(--mono);color:var(--muted);margin-bottom:8px">從專家種子出發：種子定標準，擴寫定覆蓋，稽核只留能達成一致的候選。</div>' +
      '<div style="display:flex;height:26px;border:1px solid var(--rule-soft);background:var(--bg-surface)">' +
      '<i style="display:block;width:' + seedPct.toFixed(1) + '%;background:var(--blueprint)"></i>' +
      '<i style="display:block;width:' + genPct.toFixed(1) + '%;background:var(--lab-brown-1,#8a5a2b)"></i></div>' +
      '<div style="display:flex;justify-content:space-between;font:11px var(--mono);color:var(--ink-soft);margin:4px 0 10px">' +
      '<span>種子 ' + seeds + '</span><span>擴寫採納 ' + gen + '</span><span>合計 ' + n + '</span></div>' +
      '<div style="font:11px var(--mono);color:var(--muted);margin-bottom:4px">按 6 個意圖/語言桶分層（每桶 ' + per + ' 條）</div>' +
      '<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px">';
    for (var i = 0; i < 6; i++) {
      html += '<div style="border:1px solid ' + (per < 30 ? "var(--wrong,#b0344d)" : "var(--rule-soft)") + ';background:' + (per < 30 ? "rgba(176,52,77,.08)" : "var(--bg-surface)") + ';padding:4px 2px;text-align:center;font:10px var(--mono)">桶 ' + (i + 1) + '<br><b>' + per + '</b></div>';
    }
    html += '</div><div style="margin-top:10px;font:11px var(--mono);color:' + (per < 30 ? "var(--wrong,#b0344d)" : "var(--ink-soft)") + '">' +
      (per < 30 ? "每桶不足 30 條：分層結論不穩，先補樣本或算功效。" : "每桶 ≥30 條：可以開始看分層差異。") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("評估集", n + " 條");
    k.addStat("每桶", per + " 條");
    k.addStat("95% CI 半寬", "±" + half.toFixed(1) + " pp");
    k.addStat("專家佔比", (seeds / n * 100).toFixed(0) + "%");
    k.note.textContent = "95% 區間用 1.96·sqrt(p(1-p)/n)，取 p=0.5 最保守；種子少時區間很寬，別拿幾十條宣佈模型變好。評估集要版本化並保留「應當拒答」負樣本。";
  }
  s.on(draw); x.on(draw); p.on(draw); draw();
};
