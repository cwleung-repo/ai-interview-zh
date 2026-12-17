window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var G = 8;
  var gl = k.E("label");
  gl.appendChild(k.E("span", "", "KV 頭數 G"));
  var gb = k.E("div", "qviz-seg");
  [1, 8, 32].forEach(function (v) {
    var b = k.E("button", "", v === 1 ? "1（MQA）" : v === 32 ? "32（MHA）" : "8（GQA）");
    b.type = "button"; b.setAttribute("aria-pressed", v === G ? "true" : "false");
    b.addEventListener("click", function () {
      G = v;
      gb.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      b.setAttribute("aria-pressed", "true"); draw();
    });
    gb.appendChild(b);
  });
  gl.appendChild(gb); k.ctrls.appendChild(gl);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點 G=1 / 8 / 32，看 KV 頭數從 MQA 到 GQA 再到 MHA 時每 token 快取怎樣線性增長。";
  function draw() {
    var H = 32, D = 128, L = 32;
    var kv = 2 * G * D * 2; // bytes/token/layer fp16
    var mha = 2 * H * D * 2;
    var W = 600, Hh = 300, x0 = 132, x1 = 540, y0 = 84, rowH = 46;
    var title = (G === 1 ? "MQA" : G === 32 ? "MHA" : "GQA") + ": " + G + " 個 KV 頭，每 token/層 " + (kv / 1024).toFixed(1) + " KB";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + Hh);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "32 個 query 頭，d_head=128，fp16；G=1 時所有 query 共用一組 KV", { "font-size": 11, fill: "var(--ink-mute)" }));
    var max = Math.max(mha, kv, 1);
    [0, 0.5, 1].forEach(function (t) {
      var x = x0 + t * (x1 - x0);
      svg.appendChild(k.S("line", { x1: x, y1: y0 - 10, x2: x, y2: y0 + rowH * 2 + 18, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: y0 + rowH * 2 + 18, x2: x, y2: y0 + rowH * 2 + 23, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, y0 + rowH * 2 + 38, (t * 100).toFixed(0) + "%", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: y0 + rowH * 2 + 18, x2: x1, y2: y0 + rowH * 2 + 18, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(8, y0 + rowH * 2 + 54, "相對 MHA 的 KV 快取", { "font-size": 10, fill: "var(--ink-mute)" }));
    var rows = [["當前 G=" + G, kv, "var(--blueprint)"], ["MHA G=32", mha, "var(--lab-brown-1)"]];
    rows.forEach(function (r, i) {
      var y = y0 + i * rowH, w = Math.max(2, r[1] / max * (x1 - x0));
      svg.appendChild(k.text(8, y + 17, r[0], { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y + 3, width: w, height: 22, fill: r[2], opacity: i ? 0.55 : 0.9 }));
      svg.appendChild(k.text(Math.min(x1 - 4, x0 + w + 6), y + 17, (r[1] / 1024).toFixed(1) + " KB", { "text-anchor": x0 + w > x1 - 55 ? "end" : "start", "font-size": 10, "font-weight": 700, fill: "var(--ink)" }));
    });
    var cut = (1 - kv / mha) * 100;
    svg.appendChild(k.text(8, 278, "MHA → G=" + G + "：" + (cut >= 0 ? "少存 " + cut.toFixed(1) + "%" : "多存 " + (-cut).toFixed(1) + "%") + "；GQA 的 group size = " + (H / G) + "。", { "font-size": 10, fill: "var(--ink-soft)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("KV 頭數", G);
    k.addStat("group size", H / G);
    k.addStat("每 token/層", (kv / 1024).toFixed(1) + " KB");
    k.addStat("相對 MHA", (kv / mha * 100).toFixed(1) + "%");
    k.note.textContent = "MHA 每個 query 頭一組 KV；MQA 全共享 1 組；GQA 取 G 組。KV 位元組隨 G 線性增長；這是快取量示意，不是模型實測。";
  }
  draw();
};
