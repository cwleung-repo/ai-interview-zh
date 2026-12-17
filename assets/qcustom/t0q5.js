window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q5"] = function (k) {
  k.ctrls.innerHTML = "";
  var BASE = ["low", "lower", "lowest", "new", "newer", "newest", "wide", "wider",
    "1234", "1235", "12345", "123456", "1234567", "12345678",
    "2024", "2025", "2026", "2027", "20240", "20241", "12024", "12025", "12026", "123456789", "3456", "4567"];
  var SEP = String.fromCharCode(1);
  var ms = k.slider("merge 次数（小语料）", 0, 20, 12, 1, function (v) { return v; });
  var dg = k.check("数字逐位切分（缓解手段）", false);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "把 merge 从 0 拉到 20，看 2024 先合并、2025 慢一拍，两条数字差 1 个 token；勾选逐位切分，两条都变 4 个 token。";

  function syms(w) { return w.split(""); }
  function pairs(seq) {
    var out = [];
    for (var i = 0; i < seq.length - 1; i++) out.push(seq[i] + SEP + seq[i + 1]);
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
          if (i < s.length - 1 && s[i] + SEP + s[i + 1] === best) { out.push(s[i] + s[i + 1]); i += 2; }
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
        if (i < s.length - 1 && s[i] + SEP + s[i + 1] === r) { merged.push(s[i] + s[i + 1]); i += 2; }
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

  function arrow(svg, x1, y1, x2, y2, color) {
    var a = Math.atan2(y2 - y1, x2 - x1), L = 7, W = 3.2;
    svg.appendChild(k.S("path", { d: "M" + x1 + " " + y1 + " L" + (x2 - 4 * Math.cos(a)) + " " + (y2 - 4 * Math.sin(a)), stroke: color, "stroke-width": 1.2, fill: "none" }));
    svg.appendChild(k.S("polygon", {
      points: x2 + "," + y2 + " " +
        (x2 - L * Math.cos(a) + W * Math.sin(a)) + "," + (y2 - L * Math.sin(a) - W * Math.cos(a)) + " " +
        (x2 - L * Math.cos(a) - W * Math.sin(a)) + "," + (y2 - L * Math.sin(a) + W * Math.cos(a)),
      fill: color
    }));
  }

  function draw() {
    var m = ms.value, digits = dg.value;
    var t = build(m);
    var corpus = t.seqs.reduce(function (a, s) { return a + s.length; }, 0);
    var p1234 = tokenize("1234", t.ranks, digits).length;
    var p2024 = tokenize("2024", t.ranks, digits).length;
    var p2025 = tokenize("2025", t.ranks, digits).length;
    var pCn = tokenize("深度学习", t.ranks, digits).length;
    var rows = ["2024", "2025", "20240", "深度学习", "12345678"];
    var vals = rows.map(function (w) { return tokenize(w, t.ranks, digits).length; });
    var maxTok = Math.max.apply(null, vals);
    var axisMax = Math.max(6, Math.ceil(maxTok / 2) * 2);
    var x0 = 78, x1 = 340, base = 196, top = 54, rowH = 27, bh = 16;
    var bx = function (v) { return x0 + v / axisMax * (x1 - x0); };
    var svg = k.svgBox("merge=" + m + " 时各词切成几个 token");
    svg.setAttribute("viewBox", "0 0 420 300");

    var ttl;
    if (digits) ttl = "逐位切分：数字都切成 4 token";
    else if (p2024 !== p2025) ttl = "merge=" + m + "：2024=" + p2024 + "，2025=" + p2025 + " token，切法不一致";
    else ttl = "merge=" + m + "：2024 与 2025 同为 " + p2024 + " token";
    svg.appendChild(k.text(8, 20, ttl, { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 38, "26 条语料 merge 表下 5 个词的 token 数", { "font-size": 10, fill: "var(--ink-mute)" }));

    for (var g = 0; g <= axisMax; g += 2) {
      var gx = bx(g);
      svg.appendChild(k.S("line", { x1: gx, y1: top, x2: gx, y2: base, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: gx, y1: base, x2: gx, y2: base + 5, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(gx, base + 20, String(g), { "text-anchor": "middle", "font-size": 10 }));
    }
    svg.appendChild(k.S("line", { x1: x0, y1: top, x2: x0, y2: base, stroke: "var(--ink)", "stroke-width": 1.5 }));
    svg.appendChild(k.S("line", { x1: x0, y1: base, x2: x1, y2: base, stroke: "var(--ink)", "stroke-width": 1.5 }));
    svg.appendChild(k.text(x0, base + 38, "token 数（每格 1 个 token）", { "font-size": 10, fill: "var(--ink-mute)" }));

    rows.forEach(function (w, i) {
      var v = vals[i];
      var y = top + i * rowH;
      var cy = y + bh / 2;
      var col = (w === "2024") ? "var(--blueprint)" : (w === "2025" ? "var(--lab-brown-1, #8a5a2b)" : "var(--rule)");
      svg.appendChild(k.text(8, cy + 5, w, { "font-size": 10, fill: (w === "2024" || w === "2025") ? "var(--ink)" : "var(--ink-mute)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y, width: Math.max(2, bx(v) - x0), height: bh, fill: col }));
      svg.appendChild(k.text(bx(v) + 6, cy + 5, v + " tok", { "font-size": 10, fill: "var(--ink)" }));
    });

    var d2025 = vals[1] - vals[0];
    var aTxt = digits ? "都 4 tok" : (d2025 > 0 ? "多 " + d2025 + " tok" : (d2025 < 0 ? "少 " + (-d2025) + " tok" : "同为 " + vals[0] + " tok"));
    var ax = bx(vals[1]) + 10;
    var acol = "var(--blueprint)";
    arrow(svg, ax + 4, top + rowH + 8, bx(vals[1]) + 1, top + rowH + 8, acol);
    svg.appendChild(k.text(ax + 8, top + rowH + 13, aTxt, { "font-size": 11, "font-weight": 700, fill: acol }));

    svg.appendChild(k.text(8, 252, digits ? "逐位切分：数字串一律 4 个 token，数位对齐优先于压缩。" : "同一张表：2024 = " + p2024 + " tok，2025 = " + p2025 + " tok；合并顺序就是词表。", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 270, "词表 = 256 + " + t.ranks.length + " 次 merge；语料 " + corpus + " token。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(8, 288, "真实词表 5 万时 embedding = 50000×4096 ≈ 205M 参数。", { "font-size": 10, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("词表", String(256 + t.ranks.length));
    k.addStat("语料 token", String(corpus));
    k.addStat("1234", p1234 + " tok");
    k.addStat("2024", p2024 + " tok");
    k.addStat("2025", p2025 + " tok");
    k.addStat("中文 4 字", pCn + " tok");
    k.note.textContent = "26 条小语料上真的跑 BPE（含数字串），语料外字符不合并。数字切分随出现频次变化、中文一字一 token，就是本题的两个失效点；词表大小则直接进 V×d 参数。";
  }
  ms.on(draw); dg.on(draw); draw();
};
