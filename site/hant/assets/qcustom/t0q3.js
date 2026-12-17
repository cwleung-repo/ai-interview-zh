window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q3"] = function (k) {
  k.ctrls.innerHTML = "";
  var DH = 128, DC = 512, DR = 64, CTX = 32768;
  var hs = k.slider("MHA 頭數 H", 8, 128, 128, 8, function (v) { return v; });
  var rs = k.check("解耦 RoPE 保留 64 維", true);
  var ab = k.check("吸收矩陣（latent 空間算）", true);
  function draw() {
    var H = hs.value, rope = rs.value, absorb = ab.value;
    var mha = 2 * H * DH, mla = DC + (rope ? DR : 0);
    var bM = mha * 2, bL = mla * 2;
    var cut = (1 - bL / bM) * 100;
    var x0 = 118, bw = k.W - 190;
    var lg = function (v) { return Math.log10(v) / Math.log10(32768); };
    var svg = k.svgBox("每 token 快取：MHA " + mha + " 個數 vs MLA " + mla + " 個數");
    svg.appendChild(k.text(12, 22, "每 token、每層快取（fp16，條形按對數刻度）", { "font-size": 13, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 55, "MHA", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x0, y: 40, width: Math.max(3, bw * lg(mha)), height: 22, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(k.W - 8, 55, k.fmt(bM / 1024, 0) + " KB", { "text-anchor": "end", "font-size": 12 }));
    svg.appendChild(k.text(12, 91, "MLA", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: x0, y: 76, width: Math.max(3, bw * lg(mla)), height: 22, fill: "var(--lab-brown-1, #8a5a2b)" }));
    svg.appendChild(k.text(k.W - 8, 91, k.fmt(bL / 1024, 2) + " KB", { "text-anchor": "end", "font-size": 12 }));
    var bandW = k.W - 40, bc = bandW * (DC / mla), br = bandW - bc;
    svg.appendChild(k.text(12, 125, "MLA 內部", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.S("rect", { x: 20, y: 134, width: bc, height: 26, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(24, 151, "latent c " + DC, { "font-size": 11, fill: "#fff" }));
    if (rope) {
      svg.appendChild(k.S("rect", { x: 20 + bc, y: 134, width: br, height: 26, fill: "var(--lab-brown-1, #8a5a2b)" }));
      svg.appendChild(k.text(20 + bc + 3, 151, "RoPE " + DR, { "font-size": 10, fill: "#fff" }));
    }
    svg.appendChild(k.text(12, 186, "32k 上下文、單層：MHA " + k.fmt(CTX * bM / 1e9, 2) + " GB → MLA " + k.fmt(CTX * bL / 1e6, 1) + " MB", { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(12, 206, "每 token 少存 " + k.fmt(cut, 1) + "%；低秩瓶頸起到正則作用。", { "font-size": 11 }));
    svg.appendChild(k.text(12, 236, absorb ? "吸收矩陣：Q 投影吃掉 W_dk，decode 直接在 latent 上算 attention。" : "未吸收：每步要把全部 cached latent 解壓成 K、V，乘算約 2×d_head 倍。", { "font-size": 11, fill: "var(--ink-soft)" }));
    svg.appendChild(k.text(12, 256, "DeepSeek-V2 報告：對 MHA 約 98%，對 DeepSeek 67B（GQA）少 93.3%。", { "font-size": 11 }));
    k.show(svg);
    k.clearStats();
    k.addStat("每 token MHA", k.fmt(bM / 1024, 0) + " KB");
    k.addStat("每 token MLA", k.fmt(bL / 1024, 2) + " KB");
    k.addStat("壓縮", k.fmt(cut, 1) + "%");
    k.addStat("decode 乘算", absorb ? "≈ 1×" : "≈ " + (2 * DH) + "×");
    k.addStat("32k 單層", k.fmt(CTX * bL / 1e6, 1) + " MB");
    k.note.textContent = "緩衝量 = 2×H×d_head 對 MHA，對比 MLA 的 d_c + d_h^R（512 + 64）。拉動 H 或關掉解耦 RoPE，壓縮比隨之變化；不吸收矩陣時低秩反而多一層解壓。";
  }
  hs.on(draw); rs.on(draw); ab.on(draw); draw();
};
