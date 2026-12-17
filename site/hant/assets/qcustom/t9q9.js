window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var limit = 160, ov = 24, smart = true, merge = true;

  var l = k.slider("塊上限 tokens", 64, 512, 160, 32, function (v) { return v + ""; });
  var o = k.slider("重疊 tokens", 0, 64, 24, 8, function (v) { return v + ""; });
  var sm = k.check("按結構/句子邊界切", true);
  var mg = k.check("過短塊向上合併", true);

  // 示意文件：結構單元固定，語義單元邊界在 unit 內
  var DOC = [];
  function add(type, size, sentences) {
    var s = sentences || 1, part = size / s;
    for (var i = 0; i < s; i++) DOC.push({ type: type, len: part, unitStart: i === 0, unitEnd: i === s - 1 });
  }
  add("標題", 8, 1);
  add("段落", 180, 4);
  add("列表", 96, 3);
  add("程式碼塊", 144, 1);
  add("段落", 260, 5);
  add("表格", 72, 1);
  add("段落", 40, 1);
  var TOTAL = DOC.reduce(function (a, d) { return a + d.len; }, 0);

  function draw() {
    limit = l.value; ov = o.value; smart = sm.value; merge = mg.value;

    var chunks = [], cur = null, curLen = 0, cuts = 0;
    function flush() { if (cur) { chunks.push(cur); cur = null; curLen = 0; } }
    function start(from) {
      var prev = chunks[chunks.length - 1];
      var carry = (prev && ov > 0 && from > 0) ? Math.min(ov, prev.len) : 0;
      cur = { start: Math.max(0, from - carry), len: carry, items: [] };
      curLen = carry;
    }

    var pos = 0;
    start(0);
    DOC.forEach(function (d, di) {
      if (!smart) { // 硬切字元：完全無視邊界
        var remain = d.len;
        while (remain > 0) {
          if (!cur) start(pos);
          var take = Math.min(limit - curLen, remain);
          cur.len += take; curLen += take; remain -= take; pos += take;
          if (curLen >= limit) {
            flush();
            if (remain > 0 || di < DOC.length - 1) cuts++;
          }
        }
        return;
      }
      var len = d.len;
      if (!cur) start(pos);
      if (curLen + len <= limit) { cur.len += len; curLen += len; pos += len; return; }
      if (cur && curLen > 0) flush();
      if (len <= limit) { start(pos); cur.len += len; curLen += len; pos += len; }
      else { // 句子級再切；程式碼塊/表格整體保留
        if (d.type === "程式碼塊" || d.type === "表格") { start(pos); cur.len += len; pos += len; cuts += 0; return; }
        var left = len, st = pos;
        while (left > 0) {
          if (!cur) start(st);
          var take2 = Math.min(limit - curLen, left);
          cur.len += take2; curLen += take2; left -= take2; st += take2;
          if (curLen >= limit && left > 0) { flush(); cuts++; }
        }
        pos = st;
      }
    });
    flush();

    if (merge) {
      for (var i = chunks.length - 1; i > 0; i--) {
        if (chunks[i].len < limit * 0.35 && chunks[i].len + chunks[i - 1].len <= limit * 1.15) {
          chunks[i - 1].len += chunks[i].len;
          chunks.splice(i, 1);
        }
      }
    }

    var rows = chunks.slice(0, 14).map(function (c, i) {
      var left = c.start / TOTAL * 100, wid = c.len / TOTAL * 100;
      var big = c.len > limit * 1.02;
      return '<div style="display:grid;grid-template-columns:52px minmax(0,1fr);gap:8px;align-items:center;height:19px">' +
        '<span style="font:10px var(--font-mono);color:var(--ink-mute)">#' + (i + 1) + '</span>' +
        '<div style="position:relative;height:12px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden">' +
        '<i style="position:absolute;left:' + left.toFixed(2) + '%;width:' + wid.toFixed(2) + '%;height:100%;background:' +
        (big || (smart === false) ? "var(--lab-brown-1,#8a5a2b)" : "var(--blueprint)") + '"></i></div></div>';
    }).join("");
    if (chunks.length > 14) rows += '<div style="font:10px var(--font-mono);color:var(--ink-mute);padding-left:60px">+ ' + (chunks.length - 14) + ' 塊</div>';

    var avg = chunks.reduce(function (a, c) { return a + c.len; }, 0) / chunks.length;
    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:6px">塊在文件中的位置（總 ' + Math.round(TOTAL) + ' token；棕=超限或硬切）</div>' +
      rows +
      '<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px 14px;font:10px var(--font-mono);color:var(--ink-mute)">' +
      '<span>上限 ' + limit + '</span><span>重疊 ' + ov + '</span>' +
      '<span>' + (smart ? "結構優先" : "按字元硬切") + '</span>' +
      '<span>切斷 ' + cuts + ' 處</span></div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("塊數", chunks.length);
    k.addStat("平均塊", avg.toFixed(0) + " tok");
    var overlapTotal = chunks.reduce(function (a, c, i) { return a + (i ? Math.min(ov, c.len) : 0); }, 0);
    k.addStat("重疊 token 佔比", (overlapTotal / Math.max(1, TOTAL) * 100).toFixed(1) + "%");
    k.addStat("切斷語義單元", cuts + " 處");
    k.addStat("超限塊", chunks.filter(function (c) { return c.len > limit * 1.02; }).length);
    k.note.textContent = "按 token 計塊大小，邊界優先順序：結構單元 > 句子 > 字元；程式碼塊與表格不切開。" +
      (smart ? (cuts ? " 超長段落落到句子級仍有 " + cuts + " 處句子被切斷，說明上限對這段文字偏小。" : " 沒有句子被從中間切開。") : " 硬切字元會把句子、程式碼塊和表格攔腰截斷，檢索片段不可引用。") +
      " 重疊只加在相鄰塊之間，塊內同時帶標題路徑。" + (merge ? " 過短塊已向上合併。" : " 過短塊未合併，嵌入沒有資訊量。");
  }
  l.on(draw); o.on(draw); sm.on(draw); mg.on(draw); draw();
};
