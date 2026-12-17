window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var cols = k.slider("欄數", 1, 3, 2, 1, function (v) { return v + " 欄"; });
  var lines = k.slider("每欄行數", 2, 6, 3, 1, function (v) { return v + " 行"; });
  var layout = k.check("先做版面分析", false);
  cols.on(draw); lines.on(draw); layout.on(draw);

  function draw() {
    var c = cols.value, L = lines.value, aware = layout.value;
    var order = [], j, i;
    if (aware) {
      for (j = 0; j < c; j++) for (i = 0; i < L; i++) order.push([j, i]);
    } else {
      for (i = 0; i < L; i++) for (j = 0; j < c; j++) order.push([j, i]);
    }
    var nums = {}, pos;
    for (pos = 0; pos < order.length; pos++) nums[order[pos][0] + "," + order[pos][1]] = pos + 1;
    var grid = "";
    for (i = 0; i < L; i++) {
      for (j = 0; j < c; j++) {
        grid += '<div style="min-height:36px;display:flex;align-items:center;justify-content:center;' +
          'border:1px solid var(--rule-soft);background:' +
          (aware ? (j % 2 ? "rgba(138,90,43,.10)" : "rgba(53,83,255,.08)") : "rgba(53,83,255,.06)") +
          ';font:700 15px var(--font-mono);color:var(--ink)">' + nums[j + "," + i] + '</div>';
      }
    }
    var wrong = aware ? 0 : (c - 1) * L;
    var trans = c * L - 1;
    var correct = trans > 0 ? (1 - wrong / trans) * 100 : 100;
    var mixed = aware ? 0 : (c - 1) / c * 100;
    var html = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:5px">' +
      (aware ? "按版面閱讀順序重排：先讀完一欄再進下一欄" : "按字元流抽文字：同一行被左右欄交錯讀") + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(' + c + ',minmax(0,1fr));gap:4px">' + grid + '</div></div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("跨欄錯序轉移", wrong + " 處");
    k.addStat("順序正確率", correct.toFixed(0) + "%");
    k.addStat("塊內混欄率", mixed.toFixed(0) + "%");
    k.note.textContent = "多欄 PDF 不先分欄，左右欄會被交錯讀成一句話；分塊邊界要對齊版面邊界。表格轉 Markdown/HTML 並保留表頭，圖表靠多模態描述加正文一起索引。";
  }
  draw();
};
