window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var cap = 16, ttl = 12, ws = 32, sweep = false;

  var c = k.slider("容量 cap", 2, 32, 16, 1, function (v) { return v + " 条"; });
  var t = k.slider("TTL", 2, 40, 12, 1, function (v) { return v + " tick"; });
  var w = k.slider("工作集大小", 8, 64, 32, 1, function (v) { return v + " key"; });
  var s = k.check("定期抽样清扫", false);

  function rnd(i) {
    var x = (i * 1664525 + 1013904223) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return ((x >>> 9) % 10000) / 10000;
  }

  function draw() {
    cap = c.value; ttl = t.value; ws = w.value; sweep = s.value;

    var list = []; // index 0 = most recently used
    var hits = 0, misses = 0, evicted = 0, expiredRead = 0, swept = 0;
    var trace = [];

    function idxOf(key) {
      for (var i = 0; i < list.length; i++) if (list[i].key === key) return i;
      return -1;
    }
    function drop(i) { list.splice(i, 1); }

    for (var tick = 1; tick <= 160; tick++) {
      var u = rnd(tick * 13 + 3);
      var key = Math.min(ws - 1, Math.floor(ws * Math.pow(u, 2.6)));
      var now = tick;

      if (sweep) { // 抽样清扫：每 tick 扫全表，代价 O(cap)
        for (var j = list.length - 1; j >= 0; j--) {
          if (list[j].exp <= now) { list.splice(j, 1); swept++; }
        }
      }

      var at = idxOf(key);
      var out;
      if (at >= 0) {
        if (list[at].exp <= now) { drop(at); expiredRead++; misses++; out = "exp"; }
        else {
          var e = list.splice(at, 1)[0];
          list.unshift(e); hits++; out = "hit";
        }
      } else {
        misses++; out = "miss";
        list.unshift({ key: key, exp: now + ttl });
        if (list.length > cap) { list.pop(); evicted++; }
      }
      trace.push(out);
    }

    var stale = 0;
    var nowEnd = 160;
    list.forEach(function (e) { if (e.exp <= nowEnd) stale++; });

    // 槽位：越靠前越新
    var cells = "";
    for (var i = 0; i < cap; i++) {
      if (i < list.length) {
        var e = list[i];
        var dead = e.exp <= nowEnd;
        var alpha = 0.92 - (i / Math.max(1, list.length - 1)) * 0.7;
        cells += '<div title="key ' + e.key + (dead ? " · 已过期未清" : " · exp " + e.exp) + '" style="height:20px;border:1px solid ' +
          (dead ? "var(--lab-brown-1,#8a5a2b)" : "var(--blueprint)") + ';background:' +
          (dead ? "rgba(138,90,43,.35)" : "rgba(53,83,255," + alpha.toFixed(2) + ")") + '"></div>';
      } else {
        cells += '<div style="height:20px;border:1px dashed var(--rule-soft);background:var(--bg-surface)"></div>';
      }
    }

    var tail = trace.slice(-48).map(function (o) {
      var col = o === "hit" ? "var(--blueprint)" : o === "exp" ? "var(--lab-brown-1,#8a5a2b)" : "var(--bg-surface)";
      return '<i style="display:block;flex:1 1 0;min-width:2px;height:' + (o === "hit" ? "12px" : "6px") +
        ';background:' + col + ';border:1px solid ' + (o === "hit" ? "var(--blueprint)" : "var(--rule-soft)") + '"></i>';
    }).join("");

    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">哈希表槽位（左=最新，右=最旧；棕色=已过期未清）</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(16px,1fr));gap:3px">' + cells + '</div>' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin:10px 0 4px">最近 48 次访问（高=命中，棕=读到过期，矮=miss）</div>' +
      '<div style="display:flex;gap:2px;align-items:flex-end;height:14px">' + tail + '</div>' +
      '<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px 14px;font:10px var(--mono);color:var(--ink-mute)">' +
      '<span>cap=' + cap + '</span><span>TTL=' + ttl + ' tick</span><span>工作集=' + ws + '</span>' +
      '<span>' + (sweep ? "清扫开启" : "仅惰性删除") + '</span></div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("命中率", (hits / 160 * 100).toFixed(1) + "%");
    k.addStat("淘汰", evicted + " 次");
    k.addStat("读到过期", expiredRead + " 次");
    k.addStat("过期未清", stale + " 条");
    k.addStat("清扫回收", swept + " 条");
    k.note.textContent = "160 次确定性访问、工作集按幂律偏斜；get/put 命中都把节点移到头部，超容量删尾。" +
      " TTL 是惰性删除：不访问就永远不知道过期，" + (sweep ? "开启清扫后过期项被回收。" : "关闭清扫后过期项继续占着容量，命中率白掉。") +
      " TTL 管过期、LRU 管满时淘汰谁，两者不能互相替代。";
  }
  c.on(draw); t.on(draw); w.on(draw); s.on(draw); draw();
};
