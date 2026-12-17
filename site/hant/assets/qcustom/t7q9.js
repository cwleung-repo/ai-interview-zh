window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var dur = k.slider("影片時長", 2, 60, 30, 1, function (v) { return v + " 分鐘"; });
  var clip = k.slider("片段長度", 10, 60, 30, 5, function (v) { return v + " 秒"; });
  var frame = k.check("幀級二級定位", true);
  dur.on(draw); clip.on(draw); frame.on(draw);

  function draw() {
    var totalSec = dur.value * 60, c = clip.value;
    var n = Math.ceil(totalSec / c);
    var hit = Math.floor(n * 0.6);
    var segs = "", i;
    for (i = 0; i < n; i++) {
      segs += '<i style="flex:1 1 0;min-width:0;height:26px;background:' +
        (i === hit ? "var(--lab-brown-1)" : (i % 2 ? "rgba(53,83,255,.20)" : "rgba(53,83,255,.38)")) + '"></i>';
    }
    var zoom;
    if (frame.value) {
      var fr = "";
      for (i = 0; i < 6; i++) {
        fr += '<i style="flex:1 1 0;min-width:0;height:18px;background:' +
          (i === 4 ? "var(--lab-brown-1)" : "rgba(53,83,255,.25)") + '"></i>';
      }
      zoom = '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-top:10px">命中片段再展開到幀：時間碼能精確到幀</div>' +
        '<div style="display:flex;gap:2px;margin-top:4px">' + fr + '</div>';
    } else {
      zoom = '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-top:10px">只有片段級：使用者還得自己拖進度條找秒</div>';
    }
    k.stage.innerHTML = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:4px">影片時間線 · ' + n +
      ' 個片段，命中片段高亮</div><div style="display:flex;gap:2px">' + segs + '</div>' + zoom + '</div>';
    k.clearStats();
    k.addStat("片段數", n);
    k.addStat("每小時片段", Math.round(3600 / c));
    k.addStat("定位粒度", frame.value ? "幀級" : c + " 秒片段");
    k.note.textContent = "影片先切片做片段級索引，命中後再對片段做幀級定位並保留時間戳；片段太長稀釋語義，太短丟上下文，切片長度本身是超參。";
  }
  draw();
};
