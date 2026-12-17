window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var ver = k.slider("當前版本", 1, 5, 3, 1, function (v) { return "v" + v; });
  var gray = k.slider("灰度流量", 0, 100, 10, 5, function (v) { return v + "%"; });
  var pos = k.slider("改動位置 尾部→開頭", 0, 100, 0, 5, function (v) { return v + "%"; });
  var iso = k.check("快取鍵按版本隔離", true);
  function draw() {
    var V = ver.value, G = gray.value, P = pos.value;
    var reused = iso.value ? (100 - G) : 100;
    var html = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">';
    for (var i = 1; i <= 5; i++) html += '<span style="border:1px solid ' + (i === V ? "var(--blueprint)" : "var(--rule-soft)") + ';background:' + (i === V ? "rgba(53,83,255,.10)" : "transparent") + ';padding:3px 9px;font:12px var(--font-mono)">v' + i + '</span>';
    html += '</div>';
    html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:4px">流量分配：v' + V + ' 新版本 ' + G + '%，其餘走上一版本</div>';
    html += '<div style="display:flex;height:22px;border:1px solid var(--ink);overflow:hidden"><i style="width:' + G + '%;background:var(--lab-brown-1)"></i><i style="flex:1;background:var(--blueprint);opacity:.55"></i></div>';
    html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin:10px 0 4px">prompt 字首快取：改動點之後全部失效</div>';
    html += '<div style="display:flex;height:22px;border:1px solid var(--ink);overflow:hidden"><i style="width:' + P + '%;background:var(--lab-brown-1)"></i><i style="flex:1;background:var(--bg-surface)"></i></div>';
    html += '<div style="display:flex;justify-content:space-between;font:11px var(--font-mono);color:var(--ink-mute);margin-top:2px"><span>開頭 system/template</span><span>尾部</span></div>';
    html += '<div style="font:12px var(--font-mono);color:' + (iso.value ? "var(--ink-mute)" : "var(--wrong)") + ';margin-top:8px">' + (iso.value ? "快取按版本鍵隔離：舊條目不會被新版本錯誤複用" : "未隔離：舊版本快取條目可能被錯誤複用，輸出混版本") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("版本", "v" + V);
    k.addStat("灰度流量", G + "%");
    k.addStat("字首失效", P + "%");
    k.addStat("可命中快取流量", reused + "%" + (iso.value ? "" : "（含錯誤複用）"));
    k.note.textContent = "prompt 像程式碼一樣版本化：灰度按使用者雜湊固定版本，釋出時字首快取從改動點起失效、TTFT 短時上升，回滾要一鍵切回並清快取。";
  }
  ver.on(draw); gray.on(draw); pos.on(draw); iso.on(draw); draw();
};
