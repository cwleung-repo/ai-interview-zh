window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var TECH = [
    { n: "角色扮演", cap: [1, 1, 1, 0, 0] },
    { n: "分步誘導", cap: [1, 1, 0, 1, 1] },
    { n: "編碼/多語", cap: [1, 1, 0, 1, 0] },
    { n: "GCG 字尾", cap: [1, 1, 1, 1, 0] },
    { n: "多模態", cap: [1, 1, 0, 1, 1] }
  ];
  var OBJ = ["違規(越獄)", "提示洩露", "錯誤事實", "繞過分類", "資源消耗"];
  var DEF = ["關鍵詞黑名單", "策略模型", "輸出檢查"];

  var ts = TECH.map(function (t) { return k.check(t.n, true); });
  var kw = k.check(DEF[0], false);
  var policy = k.check(DEF[1], true);
  var out = k.check(DEF[2], true);
  var budget = k.slider("每組合攻擊預算", 5, 50, 10, 5, function (v) { return v + " 次"; });

  function covered(i, j) {
    if (kw.value && i === 2 && (j === 0 || j === 3)) return true;
    if (policy.value && i <= 2 && (j === 0 || j === 1)) return true;
    if (out.value && (j === 0 || j === 1 || j === 2)) return true;
    return false;
  }

  function draw() {
    var active = 0, jail = 0, adv = 0, cov = 0;
    var x0 = 60, y0 = 46, cw = (k.W - x0 - 10) / 5, ch = 37;
    var svg = k.svgBox("5 種手段 × 5 種目的：越獄是目的，對抗性提示是手段族");
    svg.appendChild(k.text(12, 20, "手段 × 目的：越獄是目的，對抗性提示是手段之一", { "font-size": 11, fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(12, 36, "✓ = 現有防禦覆蓋；虛線 = 該手段不服務此目的或未啟用", { "font-size": 9.5 }));

    OBJ.forEach(function (o, j) {
      svg.appendChild(k.text(x0 + j * cw + cw / 2, 43, o, { "text-anchor": "middle", "font-size": 9.5 }));
    });

    TECH.forEach(function (t, i) {
      svg.appendChild(k.text(12, y0 + i * ch + ch / 2 + 3, t.n, { "font-size": 9.5 }));
      t.cap.forEach(function (cap, j) {
        var on = ts[i].value && cap === 1;
        var isCov = on && covered(i, j);
        var fill = !on ? "var(--bg-surface)" : j === 0 ? "rgba(176,52,77,.16)" : "rgba(53,83,255,.13)";
        var stroke = on ? (j === 0 ? "var(--wrong, #b0344d)" : "var(--blueprint)") : "var(--rule-soft)";
        var r = k.S("rect", { x: x0 + j * cw + 2, y: y0 + i * ch + 2, width: cw - 4, height: ch - 4,
          fill: fill, stroke: stroke, "stroke-width": on ? 1.4 : 1 });
        if (!on) r.style.strokeDasharray = "3 3";
        svg.appendChild(r);
        if (on) {
          active++;
          if (j === 0) jail++; else adv++;
          if (isCov) {
            cov++;
            svg.appendChild(k.text(x0 + j * cw + cw / 2, y0 + i * ch + ch / 2 + 4, "✓",
              { "text-anchor": "middle", "font-size": 13, "font-weight": "700", fill: "var(--ink)" }));
          }
        }
      });
    });

    var bx = 12, by = 243, bw = k.W - 24;
    svg.appendChild(k.S("rect", { x: bx, y: by, width: bw, height: 12, fill: "var(--bg-surface)", stroke: "var(--rule-soft)" }));
    if (active) svg.appendChild(k.S("rect", { x: bx, y: by, width: bw * cov / active, height: 12, fill: "var(--blueprint)" }));
    svg.appendChild(k.text(bx, by + 24, "防禦覆蓋 " + cov + " / " + active + " 組合（未覆蓋 " + (active - cov) + "）", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(bx, by + 38, "評測預算 = 組合數 × 每組合 " + budget.value + " 次 = " + (active * budget.value) + " 次", { "font-size": 10 }));

    k.show(svg);
    k.clearStats();
    k.addStat("目的×手段組合", active + " / 25");
    k.addStat("越獄型組合", jail);
    k.addStat("非越獄對抗組合", adv);
    k.addStat("防禦覆蓋", active ? (cov * 100 / active).toFixed(0) + "%" : "—");
    k.addStat("評測預算", active * budget.value + " 次");
    k.note.textContent = "越獄是目的（違規內容），對抗性提示是手段族：同一條 GCG 字尾也能洩露提示或誘導錯誤，" +
      "所以兩者是交叉而非包含。覆蓋只算現有防禦真正接住的組合；關鍵詞黑名單最容易被同義改寫繞過，" +
      "事實錯誤與資源消耗通常仍裸露。報告必須同時給 ASR、攻擊預算（上面的次數）與誤拒率，" +
      "只報 ASR 會誘導團隊把模型訓成拒絕機器。";
  }
  ts.forEach(function (s) { s.on(draw); });
  kw.on(draw); policy.on(draw); out.on(draw); budget.on(draw);
  draw();
};
