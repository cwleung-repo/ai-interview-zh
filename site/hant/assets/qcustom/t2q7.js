window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var N = 24;

  var sK = k.slider("top-k", 1, 12, 6, 1, function (v) { return v; });
  var sRatio = k.slider("有權文件比例", 10, 90, 50, 5, function (v) { return v + "%"; });
  var cPre = k.check("檢索層前置過濾（pre-filter）", true);
  var cPart = k.check("強制租戶分割槽", true);
  [sK, sRatio, cPre, cPart].forEach(function (c) { c.on(draw); });
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動 top-k 或有權比例，看黑框視窗裡返回、漏召回與越權三種點；勾掉前置過濾，越權點會直接進入上下文。";

  function draw() {
    var topK = sK.value, ratio = sRatio.value / 100, pre = cPre.value, part = cPart.value;
    var docs = [];
    for (var i = 0; i < N; i++) {
      docs.push({ i: i, score: ((i * 53 + 17) % 89) / 89, acl: ((i * 37 + 11) % 100) / 100 < ratio });
    }
    var ranked = docs.slice().sort(function (a, b) { return b.score - a.score; });
    var allowedIdx = ranked.map(function (d, i) { return d.acl ? i : -1; }).filter(function (i) { return i >= 0; });
    var ret = {}, leak = {}, miss = {}, depth = topK;
    if (pre) {
      var take = allowedIdx.slice(0, topK);
      take.forEach(function (i) { ret[i] = 1; });
      depth = take.length ? take[take.length - 1] + 1 : 0;
    } else {
      ranked.forEach(function (d, i) { if (i < topK) { if (d.acl) ret[i] = 1; else leak[i] = 1; } });
      var need = topK - Object.keys(ret).length;
      allowedIdx.filter(function (i) { return i >= topK; }).slice(0, need).forEach(function (i) { miss[i] = 1; });
    }
    var retN = Object.keys(ret).length, leakN = Object.keys(leak).length, missN = Object.keys(miss).length;

    var W = 600, H = 300, x0 = 70, x1 = 550, y0 = 66, y1 = 220;
    var rx = function (rank) { return x0 + (rank - 1) / (N - 1) * (x1 - x0); };
    var sy = function (score) { return y1 - score * (y1 - y0); };
    var title = pre ? "前置過濾：掃到 rank " + depth + " 才湊滿 top-" + topK + "，越權 0"
      : "後置過濾：top-" + topK + " 中越權 " + leakN + " 條";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "24 篇文件：橫軸 = 相關性排名，縱軸 = 固定打分（示意）", { "font-size": 11, fill: "var(--ink-mute)" }));

    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
      var y = sy(v);
      svg.appendChild(k.S("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.text(x0 - 8, y + 4, (v * 100).toFixed(0) + "%", { "text-anchor": "end", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    [1, 6, 12, 18, 24].forEach(function (r) {
      var x = rx(r);
      svg.appendChild(k.S("line", { x1: x, y1: y0, x2: x, y2: y1, stroke: "var(--rule-soft)", "stroke-width": 0.8 }));
      svg.appendChild(k.text(x, y1 + 18, "rank " + r, { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.S("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(x0 - 40, y0 - 10, "打分", { "font-size": 10, fill: "var(--ink-mute)" }));

    var bandX = rx(1), bandW = rx(Math.min(topK, N)) - rx(1);
    svg.appendChild(k.S("rect", { x: bandX, y: y0 - 6, width: Math.max(2, bandW), height: y1 - y0 + 12, fill: "rgba(53,83,255,.06)", stroke: "var(--blueprint)", "stroke-width": 1 }));
    svg.appendChild(k.text(bandX + bandW / 2, y0 - 14, "top-k 視窗", { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "var(--blueprint)" }));

    ranked.forEach(function (d, i) {
      var rank = i + 1;
      var st = ret[i] ? "ret" : leak[i] ? "leak" : miss[i] ? "miss" : d.acl ? "allow" : "deny";
      var fill = st === "ret" || st === "allow" ? "var(--blueprint)" : st === "leak" ? "var(--wrong,#b0344d)" : "var(--ink-mute)";
      svg.appendChild(k.S("circle", { cx: rx(rank), cy: sy(d.score), r: 4.2, fill: fill, opacity: st === "deny" || st === "allow" ? 0.38 : 0.95,
        stroke: st === "miss" ? "var(--blueprint)" : "none", "stroke-width": st === "miss" ? 1.5 : 0, "stroke-dasharray": st === "miss" ? "3 2" : "" }));
    });
    if (leakN) {
      var lr = ranked.findIndex(function (d, i) { return leak[i]; }) + 1;
      svg.appendChild(k.text(rx(lr), sy(ranked[lr - 1].score) - 10, "越權", { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));
    }
    svg.appendChild(k.text(x0, y1 + 38, pre ? "掃描深度 rank " + depth : "返回 " + retN + " / 漏 " + missN + " / 越權 " + leakN, { "font-size": 10, fill: pre ? "var(--ink-soft)" : "var(--wrong,#b0344d)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("返回", retN + " / " + topK);
    k.addStat("漏召回", missN + " 條");
    k.addStat("越權", leakN + " 條");
    k.addStat("掃描深度", "rank " + depth);
    k.addStat("召回@k", (retN / topK * 100).toFixed(0) + "%");
    k.addStat("租戶隔離", part ? "強制分割槽" : "未強制");
    k.note.textContent = "24 篇文件按固定相關性打分排序，ACL 權限按 " + Math.round(ratio * 100) + "% 散佈。前置過濾要掃得更深，但越權為 0；後置過濾便宜，卻把無權內容先拉進記憶體與日誌，還漏掉排在第 k+1 名的有權文件。";
  }
  draw();
};
