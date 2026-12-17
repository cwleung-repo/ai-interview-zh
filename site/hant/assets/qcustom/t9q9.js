window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q9"] = function (k) {
  k.ctrls.innerHTML = "";
  var limit = 160, ov = 24, smart = true, merge = true;

  var l = k.slider("塊上限 tokens", 64, 512, 160, 32, function (v) { return v + ""; });
  var o = k.slider("重疊 tokens", 0, 64, 24, 8, function (v) { return v + ""; });
  var sm = k.check("按結構/句子邊界切", true);
  var mg = k.check("過短塊向上合併", true);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動塊上限或重疊，看每塊的起止怎樣移動；把重疊拉到 64，再看相鄰塊咬合變深。";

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

    var overN = chunks.filter(function (c) { return c.len > limit * 1.02; }).length;
    var title = !smart
      ? "硬切字元：" + chunks.length + " 塊裡有 " + cuts + " 處句子斷開"
      : overN
        ? (ov ? "重疊 " + ov + " token 讓 " : "整塊保留讓 ") + overN + " 塊超限：" + chunks.length + " 塊，句子" + (cuts ? "仍斷 " + cuts + " 處" : "零切斷")
        : cuts
          ? "上限 " + limit + " 偏小：" + cuts + " 處句子被切斷"
          : "上限 " + limit + " token：" + chunks.length + " 塊全不超限，句子零切斷";

    var W = 600;
    var x0 = 96, x1 = 560;
    var rowH = 21, bh = 13, y0 = 58;
    var axisY = y0 + chunks.length * rowH + 6;
    var H = axisY + 44;
    var xt = function (t) { return x0 + Math.max(0, Math.min(TOTAL, t)) / TOTAL * (x1 - x0); };
    var svg = k.svgBox(title + "（總 " + Math.round(TOTAL) + " token）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 22, title, { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 40, "塊在文件中的位置：橫軸 0–800 token，每行一塊", { "font-size": 10, fill: "var(--ink-mute)" }));

    // 重疊標註：取第一處相鄰塊的真實咬合，淺色帶橫跨兩行
    var ai = -1, aov = 0, aEnd = 0;
    for (var j = 1; j < chunks.length; j++) {
      var e = Math.min(TOTAL, chunks[j - 1].start + chunks[j - 1].len);
      if (e > chunks[j].start) { ai = j; aov = e - chunks[j].start; aEnd = e; break; }
    }
    if (ai > 0) {
      var ax = xt(chunks[ai].start), aw = Math.max(1, xt(aEnd) - ax);
      var ay = y0 + (ai - 1) * rowH, ah = rowH + bh;
      svg.appendChild(k.S("rect", { x: ax, y: ay, width: aw, height: ah, fill: "var(--blueprint)", opacity: 0.12 }));
      svg.appendChild(k.S("line", { x1: ax, y1: ay - 6, x2: ax, y2: ay + ah, stroke: "var(--blueprint)", "stroke-width": 1, "stroke-dasharray": "3 3" }));
      svg.appendChild(k.text(ax + 4, y0 - 8, "重疊 " + Math.round(aov) + " token", { "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));
    } else if (chunks.length > 1) {
      var nx = xt(chunks[1].start);
      svg.appendChild(k.S("line", { x1: nx, y1: y0 + bh + 2, x2: nx, y2: y0 + rowH, stroke: "var(--rule-soft)", "stroke-width": 1, "stroke-dasharray": "3 3" }));
      svg.appendChild(k.text(nx + 4, y0 - 8, "無重疊：塊首尾相接", { "font-size": 10, fill: "var(--ink-mute)" }));
    }

    chunks.forEach(function (c, i) {
      var y = y0 + i * rowH;
      var xa = xt(c.start), xb = xt(c.start + c.len);
      var big = c.len > limit * 1.02 || !smart;
      svg.appendChild(k.text(x0 - 10, y + bh - 2, "#" + (i + 1), { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));
      svg.appendChild(k.S("rect", { x: xa, y: y, width: Math.max(1.5, xb - xa), height: bh, fill: big ? "var(--lab-brown-1, #8a5a2b)" : "var(--blueprint)", opacity: big ? 0.95 : 0.85 }));
      svg.appendChild(k.text(Math.min(xb + 6, 566), y + bh - 2, Math.round(c.len), { "font-size": 10, fill: big ? "var(--lab-brown-1, #8a5a2b)" : "var(--ink)" }));
    });

    [0, 200, 400, 800].forEach(function (t) {
      var x = xt(t);
      svg.appendChild(k.S("line", { x1: x, y1: y0 - 6, x2: x, y2: axisY, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: axisY, x2: x, y2: axisY + 5, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, axisY + 18, t, { "text-anchor": t === 0 ? "start" : (t === TOTAL ? "end" : "middle"), "font-size": 10 }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: axisY, x2: x1, y2: axisY, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(x0, H - 8, "文件位置（token）；條長即塊大小", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(x1, H - 8, "棕 = 超限 / 硬切", { "text-anchor": "end", "font-size": 10, fill: "var(--lab-brown-1, #8a5a2b)" }));

    k.show(svg);
    k.clearStats();
    var avg = chunks.reduce(function (a, c) { return a + c.len; }, 0) / chunks.length;
    k.addStat("塊數", chunks.length);
    k.addStat("平均塊", avg.toFixed(0) + " tok");
    var overlapTotal = chunks.reduce(function (a, c, i) { return a + (i ? Math.min(ov, c.len) : 0); }, 0);
    k.addStat("重疊 token 佔比", (overlapTotal / Math.max(1, TOTAL) * 100).toFixed(1) + "%");
    k.addStat("切斷語義單元", cuts + " 處");
    k.addStat("超限塊", overN);
    k.note.textContent = "按 token 計塊大小，邊界優先順序：結構單元 > 句子 > 字元；程式碼塊與表格不切開。" +
      (smart ? (cuts ? " 超長段落落到句子級仍有 " + cuts + " 處句子被切斷，說明上限對這段文字偏小。" : " 沒有句子被從中間切開。") : " 硬切字元會把句子、程式碼塊和表格攔腰截斷，檢索片段不可引用。") +
      " 重疊只加在相鄰塊之間，塊內同時帶標題路徑。" + (merge ? " 過短塊已向上合併。" : " 過短塊未合併，嵌入沒有資訊量。");
  }
  l.on(draw); o.on(draw); sm.on(draw); mg.on(draw); draw();
};
