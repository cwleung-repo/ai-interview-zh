window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var DH = 128, DC = 512, DR = 64, CTX = 32768;
  var hs = k.slider("MHA 头数 H", 8, 128, 128, 8, function (v) { return v; });
  var rs = k.check("解耦 RoPE 保留 64 维", true);
  var ab = k.check("吸收矩阵（latent 空间算）", true);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "把 H 从 128 拉到 8，看 MHA 条按比例变短、MLA 条原地不动；再关掉解耦 RoPE，看 MLA 只少 64 维。";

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
    var H = hs.value, rope = rs.value, absorb = ab.value;
    var mha = 2 * H * DH, mla = DC + (rope ? DR : 0);
    var bM = mha * 2, bL = mla * 2;
    var cut = (1 - bL / bM) * 100;
    var mkb = bM / 1024, lkb = bL / 1024;
    var x0 = 64, x1 = 332, base = 196;
    var lx = function (kb) { return x0 + (Math.log(kb) / Math.log(10)) / 2 * (x1 - x0); };
    var svg = k.svgBox("每 token KV 缓存：MHA " + k.fmt(mkb, 1) + " KB 对 MLA " + k.fmt(lkb, 2) + " KB");
    svg.setAttribute("viewBox", "0 0 420 300");

    svg.appendChild(k.text(8, 20, "H=" + H + "：MLA 少存 " + k.fmt(cut, 1) + "% 的 KV 缓存", { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 38, "每 token、每层 KV 缓存（fp16，横轴对数）", { "font-size": 10, fill: "var(--ink-mute)" }));

    [1, 10, 100].forEach(function (t) {
      var x = lx(t);
      svg.appendChild(k.S("line", { x1: x, y1: 58, x2: x, y2: base, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: x, y1: base, x2: x, y2: base + 5, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(x, base + 20, t + " KB", { "text-anchor": "middle", "font-size": 10 }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: 58, x2: x0, y2: base, stroke: "var(--ink)", "stroke-width": 1.5 }));
    svg.appendChild(k.S("line", { x1: x0, y1: base, x2: x1, y2: base, stroke: "var(--ink)", "stroke-width": 1.5 }));

    var by1 = 68, by2 = 116, bh = 24;
    svg.appendChild(k.text(8, by1 + 16, "MHA", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x0, y: by1, width: Math.max(2, lx(mkb) - x0), height: bh, fill: "var(--lab-brown-1, #8a5a2b)" }));
    svg.appendChild(k.text(lx(mkb) + 6, by1 + 16, k.fmt(mkb, 1) + " KB", { "font-size": 10, fill: "var(--ink)" }));

    svg.appendChild(k.text(8, by2 + 16, "MLA", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x0, y: by2, width: Math.max(2, lx(lkb) - x0), height: bh, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(lx(lkb) + 6, by2 + 16, k.fmt(lkb, 2) + " KB", { "font-size": 10, fill: "var(--ink)" }));

    arrow(svg, 100, 172, lx(lkb) + 9, by2 + bh, "var(--blueprint)");
    svg.appendChild(k.text(104, 176, "−" + k.fmt(cut, 1) + "%", { "font-size": 12, "font-weight": 700, fill: "var(--blueprint)" }));

    svg.appendChild(k.text(x0, 234, "每 token KV 缓存（KB，对数轴）", { "font-size": 10, fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(8, 256, "MLA = " + DC + " 维 latent + " + (rope ? DR : 0) + " 维 RoPE（位置）", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 274, "32k 上下文单层：MHA " + k.fmt(CTX * bM / 1e9, 2) + " GB → MLA " + k.fmt(CTX * bL / 1e6, 1) + " MB", { "font-size": 11, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 282, absorb ? "已吸收：decode 直接算 latent attention。" : "未吸收：每步解压 latent，乘算 ×" + (2 * DH) + "。", { "font-size": 10, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("每 token MHA", k.fmt(bM / 1024, 0) + " KB");
    k.addStat("每 token MLA", k.fmt(bL / 1024, 2) + " KB");
    k.addStat("压缩", k.fmt(cut, 1) + "%");
    k.addStat("decode 乘算", absorb ? "≈ 1×" : "≈ " + (2 * DH) + "×");
    k.addStat("32k 单层", k.fmt(CTX * bL / 1e6, 1) + " MB");
    k.note.textContent = "缓冲量 = 2×H×d_head 对 MHA，对比 MLA 的 d_c + d_h^R（512 + 64）。拉动 H 或关掉解耦 RoPE，压缩比随之变化；不吸收矩阵时低秩反而多一层解压。";
  }
  hs.on(draw); rs.on(draw); ab.on(draw); draw();
};
