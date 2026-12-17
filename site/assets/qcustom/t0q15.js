window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q15"] = function (k) {
  k.ctrls.innerHTML = "";
  var DW = 400, DH = 300;
  function box(label) {
    var s = k.S("svg", { viewBox: "0 0 " + DW + " " + DH, role: "img", "aria-label": label });
    var t = k.S("title", {}); t.textContent = label; s.appendChild(t);
    return s;
  }
  function rect(x, y, w, h, fill, stroke) {
    return k.S("rect", { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none", stroke: stroke || "none" });
  }
  function line(x1, y1, x2, y2, color) {
    return k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "var(--rule)", "stroke-width": 1 });
  }
  var seq = k.slider("序列 T", 128, 4096, 1024, 128, k.fmt);
  var bat = k.slider("batch B", 1, 8, 1, 1, k.fmt);
  var gqa = k.check("GQA（8 个 KV 头）", true);

  function draw() {
    var T = seq.value, B = bat.value, isGqa = gqa.value;
    var H = 32, d = 4096, dh = 128, hkv = isGqa ? 8 : 32;
    var scores = B * H * T * T;
    var scoreMB = scores * 2 / 1048576;
    var kvToken = 2 * hkv * dh * 2;
    var kvReq = kvToken * T;
    var attn = 2 * d * d + 2 * d * hkv * dh;
    var svg = box("一次前向的张量形状与注意力开销");
    svg.appendChild(k.text(8, 18, "形状从 [B,T] 流到 [B,T,V]", { fill: "var(--ink)", "font-weight": "700" }));
    var rows = ["ids [B,T]", "embed [B,T,d]", "scores [B,H,T,T]", "logits [B,T,V]"];
    rows.forEach(function (label, i) {
      var y = 40 + i * 32;
      svg.appendChild(rect(8, y, 164, 24, "rgba(53,83,255,.06)", "var(--rule-soft)"));
      svg.appendChild(k.text(16, y + 17, label, { fill: "var(--ink)" }));
      if (i < 3) svg.appendChild(line(90, y + 24, 90, y + 32, "var(--ink-mute)"));
    });
    svg.appendChild(k.text(8, 188, "params/层 ≈", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(8, 208, "4d² + 3d·d_ff", { fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 230, "GQA 只缩 K/V 投影", { fill: "var(--ink-mute)" }));
    var side = 34 + 66 * Math.sqrt(T / 4096);
    var cell = (side - 2) / 6;
    svg.appendChild(rect(196, 44, side, side, "none", "var(--rule)"));
    for (var r = 0; r < 6; r++) {
      for (var c = 0; c < 6; c++) {
        svg.appendChild(rect(197 + c * cell, 45 + r * cell, cell - 1, cell - 1,
          c <= r ? "var(--blueprint)" : "var(--bg-surface)", "var(--rule-soft)", { opacity: c <= r ? 0.55 : 1 }));
      }
    }
    svg.appendChild(k.text(196, 44 + side + 16, "scores T×T（因果掩码）", { fill: "var(--ink-mute)" }));
    svg.appendChild(k.text(196, 186, "单请求 KV", { fill: "var(--ink-mute)" }));
    svg.appendChild(line(196, 194, 384, 194, "var(--rule-soft)"));
    var kw = Math.min(188, kvReq / (64 * 1048576) * 188);
    svg.appendChild(rect(196, 188, Math.max(1, kw), 8, "var(--blueprint)", "none"));
    svg.appendChild(k.text(196, 216, "cache " + k.fmt(kvReq / 1048576, 1) + " MB", { fill: "var(--ink)" }));
    svg.appendChild(k.text(196, 238, "每 token " + k.fmt(kvToken / 1024, 0) + " KB", { fill: "var(--ink-mute)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("scores 元素", k.fmt(scores / 1e6, 1) + " M");
    k.addStat("scores fp16", k.fmt(scoreMB, 1) + " MB");
    k.addStat("每 token KV", k.fmt(kvToken / 1024, 0) + " KB");
    k.addStat("单请求 KV", k.fmt(kvReq / 1048576, 1) + " MB");
    k.addStat("每层 attn 参数", k.fmt(attn / 1e6, 1) + " M");
    k.note.textContent = "scores 是 [B,H,T,T]，随 T 平方增长；KV 缓存只按 T 线性增长，GQA 把 K/V 头数从 32 降到 8，每 token 的 KV 直接缩到 1/4。";
  }
  seq.on(draw); bat.on(draw); gqa.on(draw); draw();
};
