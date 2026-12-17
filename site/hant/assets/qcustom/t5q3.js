window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var SL = [
    { n: "核心問答", w: 8, d: 3 },
    { n: "長尾", w: 4, d: -5 },
    { n: "對抗", w: 5, d: 1 },
    { n: "安全", w: 3, d: -4 }
  ];
  var items = [];
  var seed = 20261217 >>> 0;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  for (var rep = 0; rep < 10; rep++) {
    SL.forEach(function (s, si) {
      for (var q = 0; q < s.w; q++) items.push({ s: si, g: rnd(), n: rnd() });
    });
  }
  var LF = [0];
  for (var f = 1; f <= 220; f++) LF[f] = LF[f - 1] + Math.log(f);
  function binomP(q, n) { return Math.exp(LF[n] - LF[q] - LF[n - q] - n * Math.log(2)); }
  function mcP(b, c) {
    var n = b + c;
    if (!n) return 1;
    var p0 = binomP(b, n), p = 0;
    for (var q = 0; q <= n; q++) if (binomP(q, n) <= p0 + 1e-9) p += binomP(q, n);
    return Math.min(1, p);
  }

  var n = k.slider("評估集條數", 40, 200, 80, 20, function (v) { return v + " 條"; });
  var thr = k.slider("允許下降 pp", 0, 8, 2, 1, function (v) { return v + " pp"; });
  var gain = k.slider("改動淨收益 pp", -6, 6, 0, 1, function (v) { return (v > 0 ? "+" : "") + v + " pp"; });
  var sliceGate = k.check("分片閾值", true);
  var sig = k.check("McNemar 檢驗", true);
  var fixed = k.check("固定解碼 + 多次取樣", true);

  function draw() {
    var N = n.value, T = thr.value, G = gain.value;
    var oldP = 0, newP = 0, b = 0, c = 0;
    var rows = SL.map(function (s) { return { n: s.n, old: 0, ny: 0, cnt: 0 }; });
    for (var i = 0; i < N; i++) {
      var it = items[i];
      var row = rows[it.s];
      var oldOk = it.g < 0.78;
      var flake = fixed.value ? 0 : (it.n - 0.5) * 0.12;
      var newOk = it.g < 0.78 + (SL[it.s].d + G) / 100 + flake;
      row.cnt++;
      if (oldOk) { row.old++; oldP++; }
      if (newOk) { row.ny++; newP++; }
      if (oldOk && !newOk) b++;
      if (!oldOk && newOk) c++;
    }
    var dTot = (newP - oldP) * 100 / N;
    var deg = 0, worst = 0;
    rows.forEach(function (r) {
      r.d = (r.ny - r.old) * 100 / r.cnt;
      if (r.old - r.ny > 0 && (r.old - r.ny) * 100 / r.cnt > T) deg++;
      if (r.d < worst) worst = r.d;
    });
    var p = mcP(b, c);
    var verdict, why;
    if (!fixed.value) { verdict = "需複核"; why = "門禁 flaky：先降方差"; }
    else if (sliceGate.value && deg > 0) { verdict = "阻斷"; why = deg + " 個切片跌幅超過閾值"; }
    else if (-dTot > T) { verdict = "阻斷"; why = "總分跌幅超過閾值"; }
    else if (sig.value && b > c && p < 0.05) { verdict = "阻斷"; why = "配對檢驗顯著退化"; }
    else { verdict = "透過"; why = "閾值內，差異未見顯著退化"; }

    var svg = k.svgBox("迴歸門禁：4 個切片的新舊透過率與配對檢驗");
    svg.appendChild(k.text(12, 20, "同一批樣本逐條配對：N=" + N + " · 閾值 " + T + " pp", { "font-size": 11, fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(12, 34, "空心 = 舊版 · 實心 = 新版 · 右列 = 切片 Δ", { "font-size": 9.5 }));
    var x0 = 78, bw = k.W - x0 - 58;
    rows.forEach(function (r, i) {
      var y = 50 + i * 38;
      svg.appendChild(k.text(12, y + 13, r.n, { "font-size": 10 }));
      svg.appendChild(k.text(12, y + 25, r.cnt + " 條", { "font-size": 9 }));
      var wo = bw * r.old / r.cnt, wn = bw * r.ny / r.cnt;
      svg.appendChild(k.S("rect", { x: x0, y: y, width: wo, height: 8, fill: "none", stroke: "var(--ink-mute)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y + 12, width: wn, height: 8, fill: r.d < -T ? "var(--wrong, #b0344d)" : "var(--blueprint)" }));
      svg.appendChild(k.text(x0 + bw + 6, y + 10, (r.d > 0 ? "+" : "") + r.d.toFixed(1), {
        "font-size": 10, "font-weight": "700", fill: r.d < 0 ? "var(--wrong, #b0344d)" : "var(--blueprint)" }));
    });
    var by = 208;
    svg.appendChild(k.S("rect", { x: 12, y: by, width: k.W - 24, height: 54, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
    svg.appendChild(k.text(22, by + 18, "門禁判定：" + verdict + "（" + why + "）", { "font-size": 11, "font-weight": "700", fill: verdict === "透過" ? "var(--blueprint)" : "var(--wrong, #b0344d)" }));
    svg.appendChild(k.text(22, by + 33, "總體 Δ " + (dTot > 0 ? "+" : "") + dTot.toFixed(1) + " pp · 不一致 " + (b + c) + " 條（舊過新掛 " + b + " / 舊掛新過 " + c + "）", { "font-size": 9.5 }));
    svg.appendChild(k.text(22, by + 47, "McNemar p=" + (p < 0.001 ? "<0.001" : p.toFixed(3)) + " · 人工複核：" + (verdict === "透過" ? "抽樣" : "必須逐條看 diff") , { "font-size": 9.5 }));

    k.show(svg);
    k.clearStats();
    k.addStat("總體 Δ", (dTot > 0 ? "+" : "") + dTot.toFixed(1) + " pp");
    k.addStat("退化切片", deg + " / 4");
    k.addStat("最大跌幅", worst.toFixed(1) + " pp");
    k.addStat("McNemar p", p < 0.001 ? "<0.001" : p.toFixed(3));
    k.addStat("配對不一致", (b + c) + " 條");
    k.addStat("判定", verdict);
    k.note.textContent = "總分持平可能是一邊漲一邊跌，所以閾值要分片、報告要給逐條 diff。" +
      " 二元逐條結果用 McNemar；p 大隻說明這批樣本還看不出差別，不等於沒退化，擴樣再判。" +
      (fixed.value ? " 固定解碼並多次取樣，門禁才不會自己 flaky。" : " 現在沒固定解碼，門禁會隨機紅綠，團隊繞過後門禁就失效。") +
      " 離線過關後還要按使用者雜湊小流量灰度，線上指標打架以線上為準，並把失敗樣本回流進評估集。";
  }
  n.on(draw); thr.on(draw); gain.on(draw);
  sliceGate.on(draw); sig.on(draw); fixed.on(draw);
  draw();
};
