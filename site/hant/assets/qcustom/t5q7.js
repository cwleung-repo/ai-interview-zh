window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q7"] = function (k) {
  k.ctrls.innerHTML = "";
  var ver = k.slider("當前版本", 1, 5, 3, 1, function (v) { return "v" + v; });
  var gray = k.slider("灰度流量", 0, 100, 10, 5, function (v) { return v + "%"; });
  var pos = k.slider("改動位置 尾部→開頭", 0, 100, 0, 5, function (v) { return v + "%"; });
  var iso = k.check("快取鍵按版本隔離", true);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "拖動灰度流量與改動位置，看新版佔比與字首快取失效段；勾掉版本隔離，看舊快取是否會被錯誤複用。";
  function draw() {
    var V = ver.value, G = gray.value, P = pos.value;
    var reused = iso.value ? (100 - G) : 100;
    var W = 600, H = 300, x0 = 110, x1 = 540, y1 = 100, y2 = 180;
    var title = "v" + V + " 灰度 " + G + "%：改動在" + (P >= 50 ? "開頭" : "尾部") + "，字首快取失效 " + P + "%";
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "上方：流量分配；下方：prompt 字首快取可用比例", { "font-size": 11, fill: "var(--ink-mute)" }));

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
    svg.appendChild(k.text(x0 + gw + 6, y1 + 15, "v" + V + " " + G + "% · 舊版 " + (100 - G) + "%", { "font-size": 10, fill: "var(--ink)" }));

    svg.appendChild(k.text(8, y2 + 15, "字首快取", { "font-size": 11, fill: "var(--ink)" }));
    var pw = Math.max(0, P / 100 * (x1 - x0));
    svg.appendChild(k.S("rect", { x: x0, y: y2, width: Math.max(0, pw), height: 20, fill: "var(--bg-surface)", opacity: 0 }));
    svg.appendChild(k.S("rect", { x: x0, y: y2, width: Math.max(2, (x1 - x0) - pw), height: 20, fill: "var(--blueprint)", opacity: 0.55 }));
    svg.appendChild(k.S("rect", { x: x0 + (x1 - x0) - pw, y: y2, width: pw, height: 20, fill: "var(--wrong,#b0344d)", opacity: 0.75 }));
    svg.appendChild(k.text(x0 + 6, y2 + 15, "可命中 " + (100 - P) + "%", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(x0 + (x1 - x0) - 6, y2 + 15, "失效 " + P + "%", { "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: "var(--wrong,#b0344d)" }));
    svg.appendChild(k.S("line", { x1: x0, y1: y2 + 24, x2: x1, y2: y2 + 24, stroke: "var(--ink)", "stroke-width": 1.2 }));

    svg.appendChild(k.text(8, 240, iso.value ? "快取鍵按版本隔離：舊條目不會被新版本複用。" : "未隔離：舊快取可能被新版本錯誤複用。", { "font-size": 10, fill: iso.value ? "var(--ink-mute)" : "var(--wrong,#b0344d)" }));
    svg.appendChild(k.text(8, 260, "灰度按使用者雜湊固定版本；回滾要一鍵切回並清快取。", { "font-size": 10, fill: "var(--ink-mute)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("版本", "v" + V);
    k.addStat("灰度流量", G + "%");
    k.addStat("字首失效", P + "%");
    k.addStat("可命中快取流量", reused + "%" + (iso.value ? "" : "（含錯誤複用）"));
    k.note.textContent = "prompt 像程式碼一樣版本化：灰度按使用者雜湊固定版本，釋出時字首快取從改動點起失效、TTFT 短時上升，回滾要一鍵切回並清快取。";
  }
  ver.on(draw); gray.on(draw); pos.on(draw); iso.on(draw); draw();
};
