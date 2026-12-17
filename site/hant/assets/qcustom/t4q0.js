window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var stages = [
    { n: "預訓練", data: "大規模文字", obj: "學能力／世界知識" },
    { n: "SFT", data: "示範問答", obj: "學格式／指令跟隨" },
    { n: "偏好最佳化", data: "同一 prompt 的排序", obj: "學選擇／對齊偏好" }
  ], sel = 1;
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一階段：看它的資料形態與目標；SFT 不是最終對齊，偏好資料只提供同一 prompt 內的相對排序。";
  function draw() {
    var W = 720, H = 410, y0 = 96, x0 = 44, gap = 220;
    var svg = k.svgBox("預訓練 → SFT → 偏好最佳化：三段資料，三個目標");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(12, 24, "預訓練 → SFT → 偏好最佳化：三段資料，三個目標", { "font-size": 15, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 42, "點階段；每一段只解決一類問題，不能拿偏好資料代替示範。", { "font-size": 11, fill: "var(--ink-mute)" }));
    stages.forEach(function (st, i) {
      var x = x0 + i * gap;
      svg.appendChild(k.text(x, y0, st.n, { "font-size": 14, "font-weight": i === sel ? 700 : 400, fill: i === sel ? "var(--blueprint)" : "var(--ink)" }));
      svg.appendChild(k.text(x, y0 + 24, st.data, { "font-size": 10, fill: "var(--ink-mute)" }));
      svg.appendChild(k.text(x, y0 + 42, st.obj, { "font-size": 10, fill: "var(--ink-mute)" }));
      for (var j = 0; j < 6; j++) {
        var cx = x + 10 + j * 18, cy = y0 + 95 + (j % 2) * 12;
        var c = k.S("circle", { cx: cx, cy: cy, r: i === sel ? 6 : 4, fill: i === sel ? "var(--blueprint)" : "var(--lab-brown-1)", opacity: i === sel ? .9 : .45, cursor: "pointer" });
        c.setAttribute("data-stage", i); svg.appendChild(c);
      }
      if (i < 2) {
        var ax = x + 120, ay = y0 + 85;
        svg.appendChild(k.S("line", { x1: ax, y1: ay, x2: x + gap - 12, y2: ay, stroke: "var(--ink-mute)", "stroke-width": 1, "marker-end": "url(#a)" }));
        svg.appendChild(k.text(ax + 8, ay - 8, "→", { "font-size": 12, fill: "var(--ink-mute)" }));
      }
    });
    var sx = x0 + sel * gap;
    svg.appendChild(k.S("line", { x1: sx, y1: y0 + 130, x2: sx, y2: y0 + 176, stroke: "var(--blueprint)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(sx, y0 + 194, "選中：" + stages[sel].n, { "font-size": 11, "font-weight": 700, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(12, 350, "SFT：loss 只算 assistant token；偏好：同一 prompt 內 chosen > rejected。", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.addEventListener("click", function (e) {
      var i = e.target.getAttribute && e.target.getAttribute("data-stage");
      if (i == null) return; sel = Number(i); draw();
    });
    k.show(svg);
    k.clearStats();
    k.addStat("選中", stages[sel].n);
    k.addStat("資料", stages[sel].data);
    k.addStat("目標", stages[sel].obj);
    k.note.textContent = "點階段；三段資料分開用，SFT 只算 assistant token，偏好資料提供同一 prompt 的相對排序。";
  }
  draw();
};
