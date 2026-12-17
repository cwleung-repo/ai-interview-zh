window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var ver = k.slider("当前版本", 1, 5, 3, 1, function (v) { return "v" + v; });
  var gray = k.slider("灰度流量", 0, 100, 10, 5, function (v) { return v + "%"; });
  var pos = k.slider("改动位置 尾部→开头", 0, 100, 0, 5, function (v) { return v + "%"; });
  var iso = k.check("缓存键按版本隔离", true);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖动灰度流量与改动位置，看新版占比与前缀缓存失效段；勾掉版本隔离，看旧缓存是否会被错误复用。";
  function draw() {
    var V = ver.value, G = gray.value, P = pos.value;
    var reused = iso.value ? (100 - G) : 100;
    var W = 600, H = 300, x0 = 110, x1 = 540, y1 = 100, y2 = 180;
    var title = "v" + V + " 灰度 " + G + "%：改动在" + (P >= 50 ? "开头" : "尾部") + "，前缀缓存失效 " + P + "%";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "上方：流量分配；下方：prompt 前缀缓存可用比例", { "font-size": 11, fill: "var(--ink-mute)" }));

    for (var v = 1; v <= 5; v++) {
      var vx = 8 + (v - 1) * 56;
      svg.appendChild(k.S("rect", { x: vx, y: 54, width: 44, height: 22, fill: v === V ? "rgba(53,83,255,.12)" : "none", stroke: v === V ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": v === V ? 1.5 : 1 }));
      svg.appendChild(k.text(vx + 22, 69, "v" + v, { "text-anchor": "middle", "font-size": 11, "font-weight": v === V ? 700 : 400, fill: v === V ? "var(--blueprint)" : "var(--ink-mute)" }));
    }

    [0, 50, 100].forEach(function (t) {
      var x = x0 + t / 100 * (x1 - x0);
      [y1, y2].forEach(function (y) {
        svg.appendChild(k.S("line", { x1: x, y1: y - 6, x2: x, y2: y + 24, stroke: "var(--rule-soft)", "stroke-width": 1 }));
        svg.appendChild(k.S("line", { x1: x, y1: y + 24, x2: x, y2: y + 28, stroke: "var(--ink)", "stroke-width": 1 }));
      });
      svg.appendChild(k.text(x, y1 - 12, t + "%", { "text-anchor": "middle", "font-size": 10, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.text(8, y1 + 15, "流量", { "font-size": 11, fill: "var(--ink)" }));
    var gw = Math.max(2, G / 100 * (x1 - x0));
    svg.appendChild(k.S("rect", { x: x0, y: y1, width: gw, height: 20, fill: "var(--lab-brown-1)" }));
    svg.appendChild(k.S("rect", { x: x0 + gw, y: y1, width: Math.max(2, (x1 - x0) - gw), height: 20, fill: "var(--blueprint)", opacity: 0.5 }));
    svg.appendChild(k.text(x0 + gw + 6, y1 + 15, "v" + V + " " + G + "% · 旧版 " + (100 - G) + "%", { "font-size": 10, fill: "var(--ink)" }));

    svg.appendChild(k.text(8, y2 + 15, "前缀缓存", { "font-size": 11, fill: "var(--ink)" }));
    var pw = Math.max(0, P / 100 * (x1 - x0));
    svg.appendChild(k.S("rect", { x: x0, y: y2, width: Math.max(0, pw), height: 20, fill: "var(--bg-surface)", opacity: 0 }));
    svg.appendChild(k.S("rect", { x: x0, y: y2, width: Math.max(2, (x1 - x0) - pw), height: 20, fill: "var(--blueprint)", opacity: 0.55 }));
    svg.appendChild(k.S("rect", { x: x0 + (x1 - x0) - pw, y: y2, width: pw, height: 20, fill: "var(--wrong,#b0344d)", opacity: 0.75 }));
    svg.appendChild(k.text(x0 + 6, y2 + 15, "可命中 " + (100 - P) + "%", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(x0 + (x1 - x0) - 6, y2 + 15, "失效 " + P + "%", { "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));
    svg.appendChild(k.S("line", { x1: x0, y1: y2 + 24, x2: x1, y2: y2 + 24, stroke: "var(--ink)", "stroke-width": 1.2 }));

    svg.appendChild(k.text(8, 240, iso.value ? "缓存键按版本隔离：旧条目不会被新版本复用。" : "未隔离：旧缓存可能被新版本错误复用。", { "font-size": 10, fill: iso.value ? "var(--ink-mute)" : "var(--wrong,#b0344d)" }));
    svg.appendChild(k.text(8, 260, "灰度按用户哈希固定版本；回滚要一键切回并清缓存。", { "font-size": 10, fill: "var(--ink-mute)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("版本", "v" + V);
    k.addStat("灰度流量", G + "%");
    k.addStat("前缀失效", P + "%");
    k.addStat("可命中缓存流量", reused + "%" + (iso.value ? "" : "（含错误复用）"));
    k.note.textContent = "prompt 像代码一样版本化：灰度按用户哈希固定版本，发布时前缀缓存从改动点起失效、TTFT 短时上升，回滚要一键切回并清缓存。";
  }
  ver.on(draw); gray.on(draw); pos.on(draw); iso.on(draw); draw();
};
