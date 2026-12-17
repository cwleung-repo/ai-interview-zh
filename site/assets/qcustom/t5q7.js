window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var ver = k.slider("当前版本", 1, 5, 3, 1, function (v) { return "v" + v; });
  var gray = k.slider("灰度流量", 0, 100, 10, 5, function (v) { return v + "%"; });
  var pos = k.slider("改动位置 尾部→开头", 0, 100, 0, 5, function (v) { return v + "%"; });
  var iso = k.check("缓存键按版本隔离", true);
  function draw() {
    var V = ver.value, G = gray.value, P = pos.value;
    var reused = iso.value ? (100 - G) : 100;
    var html = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">';
    for (var i = 1; i <= 5; i++) html += '<span style="border:1px solid ' + (i === V ? "var(--blueprint)" : "var(--rule-soft)") + ';background:' + (i === V ? "rgba(53,83,255,.10)" : "transparent") + ';padding:3px 9px;font:12px var(--font-mono)">v' + i + '</span>';
    html += '</div>';
    html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin-bottom:4px">流量分配：v' + V + ' 新版本 ' + G + '%，其余走上一版本</div>';
    html += '<div style="display:flex;height:22px;border:1px solid var(--ink);overflow:hidden"><i style="width:' + G + '%;background:var(--lab-brown-1)"></i><i style="flex:1;background:var(--blueprint);opacity:.55"></i></div>';
    html += '<div style="font:12px var(--font-mono);color:var(--ink-mute);margin:10px 0 4px">prompt 前缀缓存：改动点之后全部失效</div>';
    html += '<div style="display:flex;height:22px;border:1px solid var(--ink);overflow:hidden"><i style="width:' + P + '%;background:var(--lab-brown-1)"></i><i style="flex:1;background:var(--bg-surface)"></i></div>';
    html += '<div style="display:flex;justify-content:space-between;font:11px var(--font-mono);color:var(--ink-mute);margin-top:2px"><span>开头 system/template</span><span>尾部</span></div>';
    html += '<div style="font:12px var(--font-mono);color:' + (iso.value ? "var(--ink-mute)" : "var(--wrong)") + ';margin-top:8px">' + (iso.value ? "缓存按版本键隔离：旧条目不会被新版本错误复用" : "未隔离：旧版本缓存条目可能被错误复用，输出混版本") + '</div>';
    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("版本", "v" + V);
    k.addStat("灰度流量", G + "%");
    k.addStat("前缀失效", P + "%");
    k.addStat("可命中缓存流量", reused + "%" + (iso.value ? "" : "（含错误复用）"));
    k.note.textContent = "prompt 像代码一样版本化：灰度按用户哈希固定版本，发布时前缀缓存从改动点起失效、TTFT 短时上升，回滚要一键切回并清缓存。";
  }
  ver.on(draw); gray.on(draw); pos.on(draw); iso.on(draw); draw();
};
