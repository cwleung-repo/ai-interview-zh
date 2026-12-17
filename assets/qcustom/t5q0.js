window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q0"] = function (k) {
  k.ctrls.innerHTML = "";
  var qA = 8.0, qB = 7.3, lenB = 1.6; // 固定对照样本：A 真实质量更高，B 更长
  var pos = k.slider("位置偏置", 0, 2.5, 1.2, 0.1, function (v) { return "+" + v.toFixed(1); });
  var len = k.slider("长度偏置", 0, 2.5, 1.5, 0.1, function (v) { return "+" + v.toFixed(1); });
  var swap = k.check("交换 A/B 位置取平均", false);
  var norm = k.check("长度归一", false);
  swap.on(draw); norm.on(draw);
  pos.on(draw); len.on(draw);

  function draw() {
    var p = pos.value, lb = len.value;
    var posA = swap.value ? p / 2 : p;
    var posB = swap.value ? p / 2 : 0;
    var lenAdd = norm.value ? 0 : lb * (lenB - 1);
    var a = qA + posA;
    var b = qB + posB + lenAdd;

    var svg = k.svgBox("LLM-as-judge 偏差：A 与 B 的评委得分构成");
    var x0 = 70, plotW = k.W - x0 - 56, maxScore = 11.5, unit = plotW / maxScore;
    var yA = 66, yB = 140, bh = 30;

    svg.appendChild(k.text(20, 26, "顺序：" + (swap.value ? "B 先出现（已交换取平均）" : "A 先出现"), { "font-size": 12, fill: "var(--ink)" }));
    svg.appendChild(k.text(20, 46, "人工判定 A 更好；B 长度是 A 的 1.6 倍", { "font-size": 11 }));

    function bar(y, name, base, pAdd, lAdd) {
      svg.appendChild(k.text(20, y + 20, name, { "font-size": 14, fill: "var(--ink)", "font-weight": "700" }));
      svg.appendChild(k.S("rect", { x: x0, y: y, width: plotW, height: bh, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
      svg.appendChild(k.S("rect", { x: x0, y: y, width: base * unit, height: bh, fill: "var(--blueprint)" }));
      var xx = x0 + base * unit;
      if (pAdd > 0) {
        svg.appendChild(k.S("rect", { x: xx, y: y, width: pAdd * unit, height: bh, fill: "var(--lab-brown-1, #8a5a2b)" }));
        xx += pAdd * unit;
      }
      if (lAdd > 0) {
        svg.appendChild(k.S("rect", { x: xx, y: y, width: lAdd * unit, height: bh, fill: "var(--wrong, #b0344d)" }));
      }
      var total = base + pAdd + lAdd;
      svg.appendChild(k.text(x0 + plotW + 6, y + 20, total.toFixed(1), { "font-size": 13, "font-weight": "700", fill: "var(--ink)" }));
    }

    bar(yA, "A", qA, posA, 0);
    bar(yB, "B", qB, posB, lenAdd);

    // 图例
    var ly = 214;
    function leg(x, color, label) {
      svg.appendChild(k.S("rect", { x: x, y: ly, width: 10, height: 10, fill: color, stroke: "var(--ink)" }));
      svg.appendChild(k.text(x + 14, ly + 9, label, { "font-size": 11 }));
    }
    leg(20, "var(--blueprint)", "真实质量");
    leg(120, "var(--lab-brown-1, #8a5a2b)", "位置偏置");
    leg(220, "var(--wrong, #b0344d)", "长度偏置");

    var flip = b > a;
    svg.appendChild(k.text(20, 250, "评委判定：" + (flip ? "B 胜" : "A 胜"), { "font-size": 14, "font-weight": "700", fill: flip ? "var(--wrong, #b0344d)" : "var(--blueprint)" }));
    svg.appendChild(k.text(20, 272, flip ? "与人工不一致：偏差把更好的 A 判输" : "与人工一致：偏差没有改变胜负", { "font-size": 11 }));
    k.show(svg);

    k.clearStats();
    k.addStat("评委分 A", a.toFixed(2));
    k.addStat("评委分 B", b.toFixed(2));
    k.addStat("分差 B−A", (b - a >= 0 ? "+" : "") + (b - a).toFixed(2));
    k.addStat("判定", flip ? "B 胜" : "A 胜");
    k.addStat("与人工一致", flip ? "否" : "是");
    k.addStat("偏差合计", "+" + (posA + posB + lenAdd).toFixed(1) + " 分");
    k.note.textContent = "质量固定为 A 8.0、B 7.3，B 长度 1.6×。交换位置取平均只抵消位置偏置；长度偏置跟着内容走，必须靠长度归一或长度分层比较，多评委集成降低方差但不消除方向性偏差。";
  }
  draw();
};
