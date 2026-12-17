window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var DH = 128, DC = 512, DR = 64, CTX = 32768;
  var hs = k.slider("MHA 头数 H", 8, 128, 128, 8, function (v) { return v; });
  var rs = k.check("解耦 RoPE 保留 64 维", true);
  var ab = k.check("吸收矩阵（latent 空间算）", true);
  function draw() {
    var H = hs.value, rope = rs.value, absorb = ab.value;
    var mha = 2 * H * DH, mla = DC + (rope ? DR : 0);
    var bM = mha * 2, bL = mla * 2;
    var cut = (1 - bL / bM) * 100;
    var x0 = 118, bw = k.W - 190;
    var lg = function (v) { return Math.log10(v) / Math.log10(32768); };
    var svg = k.svgBox("每 token 缓存：MHA " + mha + " 个数 vs MLA " + mla + " 个数");
    svg.appendChild(k.text(12, 22, "每 token、每层缓存（fp16，条形按对数刻度）", { "font-size": 13, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 55, "MHA", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x0, y: 40, width: Math.max(3, bw * lg(mha)), height: 22, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(k.W - 8, 55, k.fmt(bM / 1024, 0) + " KB", { "text-anchor": "end", "font-size": 12 }));
    svg.appendChild(k.text(12, 91, "MLA", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x0, y: 76, width: Math.max(3, bw * lg(mla)), height: 22, fill: "var(--lab-brown-1, #8a5a2b)" }));
    svg.appendChild(k.text(k.W - 8, 91, k.fmt(bL / 1024, 2) + " KB", { "text-anchor": "end", "font-size": 12 }));
    var bandW = k.W - 40, bc = bandW * (DC / mla), br = bandW - bc;
    svg.appendChild(k.text(12, 125, "MLA 内部", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: 20, y: 134, width: bc, height: 26, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(24, 151, "latent c " + DC, { "font-size": 11, fill: "#fff" }));
    if (rope) {
      svg.appendChild(k.S("rect", { x: 20 + bc, y: 134, width: br, height: 26, fill: "var(--lab-brown-1, #8a5a2b)" }));
      svg.appendChild(k.text(20 + bc + 3, 151, "RoPE " + DR, { "font-size": 10, fill: "#fff" }));
    }
    svg.appendChild(k.text(12, 186, "32k 上下文、单层：MHA " + k.fmt(CTX * bM / 1e9, 2) + " GB → MLA " + k.fmt(CTX * bL / 1e6, 1) + " MB", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 206, "每 token 少存 " + k.fmt(cut, 1) + "%；低秩瓶颈起到正则作用。", { "font-size": 11 }));
    svg.appendChild(k.text(12, 236, absorb ? "吸收矩阵：Q 投影吃掉 W_dk，decode 直接在 latent 上算 attention。" : "未吸收：每步要把全部 cached latent 解压成 K、V，乘算约 2×d_head 倍。", { "font-size": 11, fill: "var(--ink-soft)" }));
    svg.appendChild(k.text(12, 256, "DeepSeek-V2 报告：对 MHA 约 98%，对 DeepSeek 67B（GQA）少 93.3%。", { "font-size": 11 }));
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
