window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var size = k.slider("影像邊長", 224, 896, 336, 32, function (v) { return v + "px"; });
  var patch = k.slider("patch 邊長", 7, 28, 14, 7, function (v) { return v + "px"; });
  var tile = k.check("切圖 2×2（tiling）", false);
  var resamp = k.check("Resampler 壓縮", false);
  var queries = k.slider("query 數", 32, 512, 256, 32, function (v) { return v; });
  size.on(draw); patch.on(draw); tile.on(draw); resamp.on(draw); queries.on(draw);

  function draw() {
    var tiles = tile.value ? 4 : 1;
    var side = size.value / (tile.value ? 2 : 1);
    var n = Math.round(side / patch.value);
    var perTile = n * n + 1;
    var tokens = perTile * tiles;
    var out = resamp.value ? Math.min(tokens, queries.value) : tokens;
    var ratio = out / tokens;

    var svg = k.svgBox("視覺 token：" + size.value + "px 圖、patch " + patch.value + "px、切圖 " + tiles + " 塊");
    var frame = 210, fx = (k.W - frame) / 2, fy = 34;
    function drawTile(x, y, s) {
      svg.appendChild(k.S("rect", { x: x, y: y, width: s, height: s, fill: "var(--bg-surface)", stroke: "var(--ink)" }));
      var cells = Math.round(s / patch.value);
      var cap = Math.min(cells, 24), step = cells / cap;
      for (var i = 1; i < cap; i++) {
        var off = i * step * (s / cells);
        svg.appendChild(k.S("line", { x1: x + off, y1: y, x2: x + off, y2: y + s, stroke: "var(--rule-soft)", "stroke-width": i % 4 === 0 ? 1 : 0.5 }));
        svg.appendChild(k.S("line", { x1: x, y1: y + off, x2: x + s, y2: y + off, stroke: "var(--rule-soft)", "stroke-width": i % 4 === 0 ? 1 : 0.5 }));
      }
    }
    if (tile.value) {
      var ts = (frame - 8) / 2;
      drawTile(fx, fy, ts); drawTile(fx + ts + 8, fy, ts);
      drawTile(fx, fy + ts + 8, ts); drawTile(fx + ts + 8, fy + ts + 8, ts);
    } else {
      drawTile(fx, fy, frame);
    }
    svg.appendChild(k.text(20, 22, size.value + "px · patch " + patch.value + "px → " + n + "×" + n + (tile.value ? " / 塊 ×4" : ""), { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.text(20, 268, "原始 " + tokens + " token → 序列 " + out + " token" + (resamp.value ? "（壓縮 " + (ratio * 100).toFixed(0) + "%）" : ""), { "font-size": 12, "font-weight": "700", fill: "var(--ink)" }));
    svg.appendChild(k.text(20, 288, tile.value ? "切圖讓大圖仍可讀，代價是 token 按塊數增長。" : "單圖不切：解析度低時小字直接丟失。", { "font-size": 10 }));
    k.show(svg);

    k.clearStats();
    k.addStat("patch token", tokens);
    k.addStat("序列 token", out);
    k.addStat("壓縮比", (ratio * 100).toFixed(1) + "%");
    k.addStat("每 tile", perTile);
    k.addStat("細節", patch.value <= 14 ? "細（小字可讀）" : patch.value <= 21 ? "中" : "粗（小字危險）");
    k.note.textContent = "token = (邊長/patch)² + 1 個連線 token；切圖按 2×2 分塊各自編碼。解析度與 patch 決定 OCR 上限，Resampler 把變長 patch 壓成固定 query，省 token 但丟細節。";
  }
  draw();
};
