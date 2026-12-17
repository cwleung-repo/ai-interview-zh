window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var limit = 160, ov = 24, smart = true, merge = true;

  var l = k.slider("块上限 tokens", 64, 512, 160, 32, function (v) { return v + ""; });
  var o = k.slider("重叠 tokens", 0, 64, 24, 8, function (v) { return v + ""; });
  var sm = k.check("按结构/句子边界切", true);
  var mg = k.check("过短块向上合并", true);

  // 示意文档：结构单元固定，语义单元边界在 unit 内
  var DOC = [];
  function add(type, size, sentences) {
    var s = sentences || 1, part = size / s;
    for (var i = 0; i < s; i++) DOC.push({ type: type, len: part, unitStart: i === 0, unitEnd: i === s - 1 });
  }
  add("标题", 8, 1);
  add("段落", 180, 4);
  add("列表", 96, 3);
  add("代码块", 144, 1);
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
      if (!smart) { // 硬切字符：完全无视边界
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
      else { // 句子级再切；代码块/表格整体保留
        if (d.type === "代码块" || d.type === "表格") { start(pos); cur.len += len; pos += len; cuts += 0; return; }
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
    if (chunks.length > 14) rows += '<div style="font:10px var(--font-mono);color:var(--ink-mute);padding-left:60px">+ ' + (chunks.length - 14) + ' 块</div>';

    var avg = chunks.reduce(function (a, c) { return a + c.len; }, 0) / chunks.length;
    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:6px">块在文档中的位置（总 ' + Math.round(TOTAL) + ' token；棕=超限或硬切）</div>' +
      rows +
      '<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px 14px;font:10px var(--font-mono);color:var(--ink-mute)">' +
      '<span>上限 ' + limit + '</span><span>重叠 ' + ov + '</span>' +
      '<span>' + (smart ? "结构优先" : "按字符硬切") + '</span>' +
      '<span>切断 ' + cuts + ' 处</span></div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("块数", chunks.length);
    k.addStat("平均块", avg.toFixed(0) + " tok");
    var overlapTotal = chunks.reduce(function (a, c, i) { return a + (i ? Math.min(ov, c.len) : 0); }, 0);
    k.addStat("重叠 token 占比", (overlapTotal / Math.max(1, TOTAL) * 100).toFixed(1) + "%");
    k.addStat("切断语义单元", cuts + " 处");
    k.addStat("超限块", chunks.filter(function (c) { return c.len > limit * 1.02; }).length);
    k.note.textContent = "按 token 计块大小，边界优先级：结构单元 > 句子 > 字符；代码块与表格不切开。" +
      (smart ? (cuts ? " 超长段落落到句子级仍有 " + cuts + " 处句子被切断，说明上限对这段文本偏小。" : " 没有句子被从中间切开。") : " 硬切字符会把句子、代码块和表格拦腰截断，检索片段不可引用。") +
      " 重叠只加在相邻块之间，块内同时带标题路径。" + (merge ? " 过短块已向上合并。" : " 过短块未合并，嵌入没有信息量。");
  }
  l.on(draw); o.on(draw); sm.on(draw); mg.on(draw); draw();
};
