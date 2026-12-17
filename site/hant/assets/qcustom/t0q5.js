window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var BASE = ["low", "lower", "lowest", "new", "newer", "newest", "wide", "wider",
    "1234", "1235", "12345", "123456", "1234567", "12345678",
    "2024", "2025", "2026", "2027", "20240", "20241", "12024", "12025", "12026", "123456789", "3456", "4567"];
  var ms = k.slider("merge 次數（小語料）", 0, 20, 12, 1, function (v) { return v; });
  var dg = k.check("數字逐位切分（緩解手段）", false);
  function syms(w) { return w.split(""); }
  function pairs(seq) {
    var out = [];
    for (var i = 0; i < seq.length - 1; i++) out.push(seq[i] + "\u0001" + seq[i + 1]);
    return out;
  }
  function build(merges) {
    var seqs = BASE.map(syms), ranks = [];
    for (var m = 0; m < merges; m++) {
      var cnt = {}, best = null, bestN = 0;
      seqs.forEach(function (s) {
        pairs(s).forEach(function (p) {
          cnt[p] = (cnt[p] || 0) + 1;
          if (cnt[p] > bestN) { bestN = cnt[p]; best = p; }
        });
      });
      if (!best || bestN < 2) break;
      ranks.push(best);
      seqs = seqs.map(function (s) {
        var out = [], i = 0;
        while (i < s.length) {
          if (i < s.length - 1 && s[i] + "\u0001" + s[i + 1] === best) { out.push(s[i] + s[i + 1]); i += 2; }
          else { out.push(s[i]); i += 1; }
        }
        return out;
      });
    }
    return { ranks: ranks, seqs: seqs };
  }
  function encode(str, ranks) {
    var s = str.split(""), pi = 0;
    while (pi < ranks.length) {
      var r = ranks[pi], merged = [], i = 0;
      while (i < s.length) {
        if (i < s.length - 1 && s[i] + "\u0001" + s[i + 1] === r) { merged.push(s[i] + s[i + 1]); i += 2; }
        else { merged.push(s[i]); i += 1; }
      }
      s = merged; pi++;
    }
    return s;
  }
  function tokenize(str, ranks, digits) {
    if (digits && /^[0-9]+$/.test(str)) return str.split("");
    return encode(str, ranks);
  }
  function draw() {
    var m = ms.value, digits = dg.value;
    var t = build(m);
    var corpus = t.seqs.reduce(function (a, s) { return a + s.length; }, 0);
    var p1234 = tokenize("1234", t.ranks, digits).length;
    var p2024 = tokenize("2024", t.ranks, digits).length;
    var p2025 = tokenize("2025", t.ranks, digits).length;
    var pCn = tokenize("深度學習", t.ranks, digits).length;
    var rows = ["1234", "1235", "2024", "2025", "12345", "深度學習"];
    var svg = k.svgBox("在 26 條小語料上學 BPE，merge=" + m);
    var x0 = 96, avail = k.W - x0 - 12, rowH = 25, top = 34;
    svg.appendChild(k.text(12, 22, "同一條合併表切不同串（每格 = 一個 token）", { "font-size": 13, fill: "var(--ink)" }));
    rows.forEach(function (w, r) {
      var toks = tokenize(w, t.ranks, digits);
      var y = top + r * rowH;
      svg.appendChild(k.text(12, y + 13, w, { "font-size": 10, fill: r >= 4 ? "var(--ink)" : "var(--ink-mute)" }));
      var cw = Math.max(2, Math.min(13, avail / Math.max(1, toks.length)) - 1);
      toks.forEach(function (sym, i) {
        svg.appendChild(k.S("rect", { x: x0 + i * (cw + 1), y: y, width: cw, height: 18, fill: i % 2 ? "var(--bg-surface)" : "var(--blueprint)", opacity: 0.85, stroke: "var(--rule-soft)" }));
        if (cw >= 9 && sym.length <= 3) svg.appendChild(k.text(x0 + i * (cw + 1) + cw / 2, y + 12, sym, { "text-anchor": "middle", "font-size": 9, fill: i % 2 ? "var(--ink)" : "#fff" }));
      });
      svg.appendChild(k.text(k.W - 8, y + 13, toks.length + " tok", { "text-anchor": "end", "font-size": 10 }));
    });
    svg.appendChild(k.text(12, 202, "詞表 = 256 基礎位元組 + " + t.ranks.length + " 次 merge；合併表順序就是詞表。", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 224, digits ? "逐位切分後 2024 / 2025 都是 4 個 token，數位對齊。" : "同一張表：2024 = " + p2024 + " token，2025 = " + p2025 + " token，切法不一致。", { "font-size": 11, fill: "var(--ink-soft)" }));
    svg.appendChild(k.text(12, 246, "中文不在訓練語料裡：\"深度學習\" 4 個字 = " + pCn + " 個 token。", { "font-size": 11 }));
    svg.appendChild(k.text(12, 268, "真實詞表 5 萬時 embedding = V×d = 50000×4096 ≈ 205M 引數。", { "font-size": 11 }));
    k.show(svg);
    k.clearStats();
    k.addStat("詞表", String(256 + t.ranks.length));
    k.addStat("語料 token", String(corpus));
    k.addStat("1234", p1234 + " tok");
    k.addStat("2024", p2024 + " tok");
    k.addStat("2025", p2025 + " tok");
    k.addStat("中文 4 字", pCn + " tok");
    k.note.textContent = "26 條小語料上真的跑 BPE（含數字串），語料外字元不合並。數字切分隨出現頻次變化、中文一字一 token，就是本題的兩個失效點；詞表大小則直接進 V×d 引數。";
  }
  ms.on(draw); dg.on(draw); draw();
};
