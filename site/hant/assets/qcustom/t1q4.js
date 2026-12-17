window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q4"] = function (k) {
  k.ctrls.innerHTML = "";
  var DW = 400, DH = 300;
  function box(label) {
    var s = k.S("svg", { viewBox: "0 0 " + DW + " " + DH, role: "img", "aria-label": label });
    var t = k.S("title", {}); t.textContent = label; s.appendChild(t);
    return s;
  }
  function rect(x, y, w, h, fill, stroke, extra) {
    var a = { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none", stroke: stroke || "none" };
    if (extra) Object.keys(extra).forEach(function (key) { a[key] = extra[key]; });
    return k.S("rect", a);
  }
  function line(x1, y1, x2, y2, color, dash) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "var(--rule-soft)", "stroke-width": 1 };
    if (dash) a["stroke-dasharray"] = dash;
    return k.S("line", a);
  }
  var pre = k.slider("穩定字首 token", 128, 2048, 1024, 128, k.fmt);
  var q = k.slider("問題 token", 32, 512, 128, 32, k.fmt);
  var bad = k.check("開頭插時間戳/使用者 ID", false);

  function draw() {
    var P = pre.value, Q = q.value, total = P + Q, inval = bad.value;
    var hit = inval ? 0 : P;
    var again = total - hit;
    var save = 1 - again / total;
    var cacheMB = P * 4096 / 1048576;
    var svg = box("字首快取命中：複用 KV 塊，省掉 prefill");
    svg.appendChild(k.text(8, 18, "同字首複用 KV，省掉 prefill", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(12, 46, "首次：" + total + " token 全部 prefill", { fill: "var(--ink-mute)" }));
    var X = 12, BW = 374;
    svg.appendChild(rect(X, 54, BW * P / total, 24, "rgba(53,83,255,.30)", "var(--blueprint)"));
    svg.appendChild(rect(X + BW * P / total, 54, BW * Q / total, 24, "rgba(138,90,43,.55)", "var(--lab-brown-1, #8a5a2b)"));
    svg.appendChild(k.text(12, 102, inval ? "再次：字首失效，全部重算 " + total + " token" : "再次：prefill " + Q + " token（省 " + k.fmt(save * 100, 0) + "%）", { fill: inval ? "var(--wrong)" : "var(--ink-mute)" }));
    if (inval) {
      svg.appendChild(rect(X, 110, BW, 24, "rgba(176,52,77,.18)", "var(--wrong)"));
    } else {
      svg.appendChild(rect(X, 110, BW * P / total, 24, "rgba(53,83,255,.12)", "var(--blueprint)", { "stroke-dasharray": "3 2" }));
      svg.appendChild(rect(X + BW * P / total, 110, BW * Q / total, 24, "rgba(53,83,255,.75)", "var(--blueprint)"));
      svg.appendChild(k.text(X + 8, 126, "複用 " + P, { fill: "var(--ink)" }));
    }
    svg.appendChild(line(12, 154, 386, 154, "var(--ink-mute)", "4 3"));
    svg.appendChild(k.text(12, 172, "prefill 工作量（token）", { fill: "var(--ink-mute)" }));
    [[184, total, "首次", "rgba(138,90,43,.55)"], [220, again, "再次", "var(--blueprint)"]].forEach(function (b) {
      var w = 260 * b[1] / total;
      svg.appendChild(k.text(12, b[0] + 12, b[2], { fill: "var(--ink-mute)" }));
      svg.appendChild(rect(76, b[0], Math.max(2, w), 16, b[3], "none"));
      svg.appendChild(k.text(386, b[0] + 13, b[1] + " token", { fill: "var(--ink)", "text-anchor": "end" }));
    });
    svg.appendChild(k.text(12, 262, "命中需從第一個 token 起逐位相同", { fill: "var(--ink-mute)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("命中 token", String(hit));
    k.addStat("命中率", k.fmt(hit / total * 100, 0) + "%");
    k.addStat("prefill 節省", k.fmt(save * 100, 0) + "%");
    k.addStat("快取佔用", k.fmt(cacheMB, 1) + " MB");
    k.note.textContent = "快取只複用 KV，不改變 decode：省的是 prefill 算力和 TTFT。開頭的任何 token 變化都會讓後面整段失效，所以穩定內容放前面、易變內容放後面。";
  }
  pre.on(draw); q.on(draw); bad.on(draw); draw();
};
