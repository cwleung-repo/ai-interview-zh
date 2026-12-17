window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var dur = k.slider("会议时长", 30, 240, 120, 10, function (v) { return v + " 分钟"; });
  var seg = k.slider("分段长度", 5, 60, 15, 5, function (v) { return v + " 分钟"; });
  var fan = k.slider("合并扇入", 2, 6, 3, 1, function (v) { return v + " 段/轮"; });
  dur.on(draw); seg.on(draw); fan.on(draw);

  function draw() {
    var minutes = dur.value, segLen = seg.value, f = fan.value;
    var n = Math.ceil(minutes / segLen);
    var counts = [n], cur = n, levels = 0;
    while (cur > 1) { cur = Math.ceil(cur / f); counts.push(cur); levels++; }
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    var html = '<div style="padding:4px 0">';
    var segBlocks = "", i;
    for (i = 0; i < n; i++) {
      segBlocks += '<i style="flex:1 1 0;min-width:0;height:30px;background:' +
        (i % 2 ? "var(--lab-brown-2)" : "var(--blueprint)") + '"></i>';
    }
    html += '<div style="display:flex;gap:2px">' + segBlocks + '</div>';
    html += '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin:5px 0 2px">原始转写按话题分 ' +
      n + ' 段（每段 ≤ ' + segLen + ' 分钟），先做段内摘要</div>';
    for (var j = 0; j < counts.length; j++) {
      var cells = "";
      for (i = 0; i < counts[j]; i++) {
        cells += '<i style="flex:1 1 0;min-width:0;height:' + (j === 0 ? 14 : 12) + 'px;background:' +
          (j === counts.length - 1 ? "var(--lab-brown-1)" : (j % 2 ? "var(--lab-brown-2)" : "var(--blueprint)")) + '"></i>';
      }
      html += '<div style="display:flex;align-items:center;gap:8px;margin-top:' + (j === 0 ? 7 : 3) + 'px">' +
        '<span style="flex:0 0 96px;font:11px var(--font-mono);color:var(--ink-mute)">' +
        (j === 0 ? "段摘要" : "合并 L" + j) + ' × ' + counts[j] + '</span>' +
        '<div style="flex:1 1 auto;min-width:0;display:flex;gap:2px">' + cells + '</div></div>';
    }
    html += "</div>";
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("分段摘要", n + " 段");
    k.addStat("合并轮数", levels + " 轮");
    k.addStat("摘要调用总数", total + " 次");
    k.addStat("单片时长", segLen + " 分钟");
    k.note.textContent = "两小时会议一次喂给模型，中段细节最易丢；先按话题分段做段内摘要，再滚动合并成全局纪要，细节靠时间戳与引用回跳核对。";
  }
  draw();
};
