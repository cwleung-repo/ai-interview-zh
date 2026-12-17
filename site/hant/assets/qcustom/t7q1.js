window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var frames = k.slider("幀數", 1, 48, 16, 1, function (v) { return v + " 幀"; });
  var res = k.slider("每幀邊長 px", 224, 448, 336, 112, function (v) { return v + " px"; });
  var budget = k.slider("上下文預算 tokens", 4096, 131072, 32768, 4096, function (v) { return (v / 1024) + "k"; });
  var dur = k.slider("影片時長 s", 15, 180, 60, 15, function (v) { return v + " s"; });
  var audio = k.check("音訊軌（ASR + 事件）", true);

  var EV = [
    { n: "開門", t: 5, d: 0.8 },
    { n: "招手", t: 12, d: 1.2 },
    { n: "警報", t: 20, d: 2.0 },
    { n: "笑", t: 29, d: 2.8 },
    { n: "拿起", t: 38, d: 4.0 },
    { n: "轉身", t: 50, d: 5.5 }
  ];

  function draw() {
    var F = frames.value, R = res.value, BUD = budget.value, D = dur.value;
    var tpf = Math.round(Math.pow(R / 14, 2));
    var total = F * tpf;
    var share = total / BUD;
    var gap = D / F;
    var evs = EV.filter(function (e) { return e.t <= D; });
    var missed = evs.filter(function (e) { return e.d < gap; }).length;
    var pairs = F * F;

    var svg = k.svgBox("影片幀取樣、視覺 token 預算與幀數平方的注意力成本");
    svg.appendChild(k.text(12, 20, D + "s → " + F + " 幀 · " + R + "px · 每幀 " + tpf + " token", { "font-size": 11, fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(12, 34, "上：取樣時間線（紅 = 間隔比動作長，可能漏） · 下：預算與全時空注意力", { "font-size": 9 }));

    var x0 = 28, tw = k.W - 56, base = 52;
    svg.appendChild(k.S("line", { x1: x0, y1: base, x2: x0 + tw, y2: base, stroke: "var(--rule)", "stroke-width": 1 }));
    for (var i = 0; i <= 4; i++) {
      var tx = x0 + tw * i / 4;
      svg.appendChild(k.S("line", { x1: tx, y1: base, x2: tx, y2: base + 4, stroke: "var(--rule-soft)" }));
      svg.appendChild(k.text(tx, base + 15, String(Math.round(D * i / 4)), { "text-anchor": "middle", "font-size": 8 }));
    }
    for (var f = 0; f < F; f++) {
      var fx = x0 + tw * f / Math.max(1, F - 1);
      svg.appendChild(k.S("line", { x1: fx, y1: base - 9, x2: fx, y2: base, stroke: "var(--blueprint)", "stroke-width": 1.5 }));
    }
    evs.forEach(function (e) {
      var ex = x0 + tw * Math.min(1, e.t / D);
      var ew = Math.max(2, tw * e.d / D);
      var miss = e.d < gap;
      svg.appendChild(k.S("rect", { x: ex, y: base + 22, width: ew, height: 6,
        fill: miss ? "var(--wrong, #b0344d)" : "var(--blueprint)", stroke: miss ? "var(--wrong, #b0344d)" : "var(--blueprint)" }));
      svg.appendChild(k.text(ex + ew / 2, base + 39, e.n, { "text-anchor": "middle", "font-size": 8, fill: miss ? "var(--wrong, #b0344d)" : "var(--ink-mute)" }));
    });

    var bx = 12, by = 112, bw = k.W - 24;
    svg.appendChild(k.text(bx, by - 6, "視覺 token " + total + " / 預算 " + Math.round(BUD / 1024) + "k（" + (share * 100).toFixed(0) + "%）", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: bx, y: by, width: bw, height: 16, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
    svg.appendChild(k.S("rect", { x: bx, y: by, width: bw * Math.min(1, share), height: 16,
      fill: share > 1 ? "var(--wrong, #b0344d)" : "var(--blueprint)" }));
    if (share > 1) svg.appendChild(k.text(bx + bw - 4, by + 12, "超 ×" + share.toFixed(1), { "text-anchor": "end", "font-size": 9, fill: "#fff", "font-weight": "700" }));

    var cy = 168, cw = k.W - 40, chh = 78;
    svg.appendChild(k.text(12, cy - 6, "全時空注意力的幀對數 = 幀數²（平方增長）", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.S("line", { x1: 20, y1: cy + chh, x2: 20 + cw, y2: cy + chh, stroke: "var(--rule-soft)" }));
    var pts = [];
    for (var q = 1; q <= 48; q++) {
      var px = 20 + cw * (q - 1) / 47;
      var py = cy + chh - chh * (q * q) / 2304;
      pts.push(px.toFixed(1) + "," + py.toFixed(1));
    }
    svg.appendChild(k.S("polyline", { points: pts.join(" "), fill: "none", stroke: "var(--blueprint)", "stroke-width": 1.6 }));
    var mx = 20 + cw * (F - 1) / 47, my = cy + chh - chh * pairs / 2304;
    svg.appendChild(k.S("circle", { cx: mx, cy: my, r: 3.5, fill: "var(--blueprint)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(mx > k.W - 100 ? mx - 6 : mx + 8, my + 3, pairs + " 幀對", { "font-size": 9, fill: "var(--ink)" }));

    var ay = 274;
    svg.appendChild(k.S("rect", { x: 12, y: ay, width: k.W - 24, height: 16, fill: audio.value ? "rgba(53,83,255,.10)" : "var(--bg-surface)", stroke: audio.value ? "var(--blueprint)" : "var(--rule-soft)" }));
    svg.appendChild(k.text(20, ay + 11, audio.value ? "音訊軌：說話人 / 語氣 / 掌聲 / 警報，時間戳對齊到幀" : "音訊軌關閉：說話人、語氣與警報全部丟失（純視覺只看到一半）",
      { "font-size": 9, fill: audio.value ? "var(--ink)" : "var(--wrong, #b0344d)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("每幀 token", tpf);
    k.addStat("視覺 token", total);
    k.addStat("預算佔用", (share * 100).toFixed(0) + "%");
    k.addStat("取樣間隔", gap.toFixed(1) + " s");
    k.addStat("漏掉短動作", missed + " / " + evs.length);
    k.addStat("全時空注意力", pairs + " 幀對");
    k.note.textContent = "影片多一個時間軸：token 隨幀數線性漲，全時空注意力隨幀數平方漲；" +
      (share > 1 ? " 當前已超預算，整段塞進上下文不可行，要抽稀或做分層片段檢索。" : " 當前能單層塞入，但取樣間隔 " + gap.toFixed(1) + "s 仍可能漏掉短促動作。") +
      " 幀數、解析度、上下文三者互相擠壓：先定要看清什麼，再反推取樣引數。" +
      " 長影片先稀疏幀做摘要與索引，按問題檢索片段再密集取樣；音訊軌與 ASR 要並行輸入並對齊時間戳。" +
      " 評估要看先後順序與因果，正序/亂序對照比單幀描述靈敏。";
  }
  frames.on(draw); res.on(draw); budget.on(draw); dur.on(draw); audio.on(draw);
  draw();
};
