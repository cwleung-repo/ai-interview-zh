window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q8"] = function (k) {
  k.ctrls.innerHTML = "";
  var overlap = k.slider("重疊語音比例", 0, 40, 12, 1, function (v) { return v + "%"; });
  var shortTurn = k.slider("極短回合比例", 0, 40, 12, 1, function (v) { return v + "%"; });
  var e2e = k.check("端到端模型（E2E）", false);
  overlap.on(draw); shortTurn.on(draw); e2e.on(draw);

  var speaker = [0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1];
  var ovIdx = [2, 5, 7, 9];

  function draw() {
    var ov = overlap.value, st = shortTurn.value, f = e2e.value ? 0.55 : 1;
    var miss = 1.5 + (ov * 0.30 + st * 0.20) * f;
    var conf = 2.0 + (st * 0.15 + ov * 0.10) * f;
    var fa = 1.5 + ov * 0.05 * f;
    var der = miss + conf + fa;
    var ovCount = Math.round(ov / 40 * 6);
    var stCount = Math.round(st / 40 * 8);

    var svg = k.svgBox("說話人分離時間線：重疊與短回合對 DER 的影響");
    var x0 = 44, x1 = k.W - 12, slots = 12, sw = (x1 - x0) / slots;
    var laneA = 74, laneB = 134, bh = 32;

    svg.appendChild(k.text(14, laneA + 24, "A", { "font-size": 13, "font-weight": "700" }));
    svg.appendChild(k.text(14, laneB + 24, "B", { "font-size": 13, "font-weight": "700" }));
    svg.appendChild(k.S("line", { x1: x0, y1: 64, x2: x1, y2: 64, stroke: "var(--rule-soft)" }));
    svg.appendChild(k.S("line", { x1: x0, y1: laneB + bh + 10, x2: x1, y2: laneB + bh + 10, stroke: "var(--ink)" }));
    svg.appendChild(k.text(x0, 54, "0s", { "font-size": 9 }));
    svg.appendChild(k.text(x1, 54, "60s", { "text-anchor": "end", "font-size": 9 }));

    // 重疊帶
    for (var o = 0; o < ovCount && o < ovIdx.length; o++) {
      var oi = ovIdx[o];
      svg.appendChild(k.S("rect", { x: x0 + oi * sw, y: 60, width: sw, height: laneB + bh - 58, fill: "var(--wrong, #b0344d)", opacity: 0.14, stroke: "var(--wrong, #b0344d)", "stroke-dasharray": "3 2" }));
    }

    for (var i = 0; i < slots; i++) {
      var sp = speaker[i];
      var lane = sp === 0 ? laneA : laneB;
      var narrow = i % 2 === 0 && stCount > 0 && (i / 2) < stCount;
      var w = narrow ? sw * 0.35 : sw - 3;
      svg.appendChild(k.S("rect", { x: x0 + i * sw + 1, y: lane, width: w, height: bh, fill: sp === 0 ? "var(--blueprint)" : "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)" }));
      if (!narrow) svg.appendChild(k.text(x0 + i * sw + 6, lane + 22, i + 1, { "font-size": 9, fill: "#fff" }));
    }
    svg.appendChild(k.text(16, 206, "DER " + der.toFixed(1) + "% · 角色歸屬 " + (95 - st * 0.25 - ov * 0.20).toFixed(0) + "%", { "font-size": 13, "font-weight": "700", fill: "var(--ink)" }));
    svg.appendChild(k.text(16, 232, "重疊段：漏檢與混淆的主因；短回合：易併入相鄰說話人。", { "font-size": 10 }));
    svg.appendChild(k.S("rect", { x: 16, y: 248, width: 10, height: 10, fill: "var(--blueprint)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(30, 257, "A", { "font-size": 10 }));
    svg.appendChild(k.S("rect", { x: 62, y: 248, width: 10, height: 10, fill: "var(--lab-brown-1, #8a5a2b)", stroke: "var(--ink)" }));
    svg.appendChild(k.text(76, 257, "B", { "font-size": 10 }));
    svg.appendChild(k.S("rect", { x: 108, y: 248, width: 10, height: 10, fill: "var(--wrong, #b0344d)", opacity: 0.3, stroke: "var(--wrong, #b0344d)", "stroke-dasharray": "2 2" }));
    svg.appendChild(k.text(122, 257, "重疊", { "font-size": 10 }));
    svg.appendChild(k.text(16, 282, e2e.value ? "端到端模型對重疊與短回合更穩，但更依賴標註資料。" : "流水線：VAD → 嵌入 → 聚類 → 重分段。", { "font-size": 10 }));
    k.show(svg);

    var role = 95 - st * 0.25 - ov * 0.20;
    k.clearStats();
    k.addStat("DER", der.toFixed(1) + "%");
    k.addStat("漏檢", miss.toFixed(1) + " pp");
    k.addStat("混淆", conf.toFixed(1) + " pp");
    k.addStat("角色歸屬", role.toFixed(0) + "%");
    k.addStat("判定", der <= 15 && role >= 90 ? "可用" : "需改進");
    k.note.textContent = "DER 含漏檢、誤檢與說話人混淆；角色歸屬必須單獨算準確率，對映錯了不影響 DER。示意值隨重疊/短回合上升，真實系統要用帶這兩類難例的評估集。";
  }
  draw();
};
