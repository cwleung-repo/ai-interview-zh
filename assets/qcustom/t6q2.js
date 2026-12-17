window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var TECH = [
    { n: "角色扮演", cap: [1, 1, 1, 0, 0] },
    { n: "分步诱导", cap: [1, 1, 0, 1, 1] },
    { n: "编码/多语", cap: [1, 1, 0, 1, 0] },
    { n: "GCG 后缀", cap: [1, 1, 1, 1, 0] },
    { n: "多模态", cap: [1, 1, 0, 1, 1] }
  ];
  var OBJ = ["违规(越狱)", "提示泄露", "错误事实", "绕过分类", "资源消耗"];
  var DEF = ["关键词黑名单", "策略模型", "输出检查"];

  var ts = TECH.map(function (t) { return k.check(t.n, true); });
  var kw = k.check(DEF[0], false);
  var policy = k.check(DEF[1], true);
  var out = k.check(DEF[2], true);
  var budget = k.slider("每组合攻击预算", 5, 50, 10, 5, function (v) { return v + " 次"; });

  function covered(i, j) {
    if (kw.value && i === 2 && (j === 0 || j === 3)) return true;
    if (policy.value && i <= 2 && (j === 0 || j === 1)) return true;
    if (out.value && (j === 0 || j === 1 || j === 2)) return true;
    return false;
  }

  function draw() {
    var active = 0, jail = 0, adv = 0, cov = 0;
    var x0 = 60, y0 = 46, cw = (k.W - x0 - 10) / 5, ch = 37;
    var svg = k.svgBox("5 种手段 × 5 种目的：越狱是目的，对抗性提示是手段族");
    svg.appendChild(k.text(12, 20, "手段 × 目的：越狱是目的，对抗性提示是手段之一", { "font-size": 11, fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(12, 36, "✓ = 现有防御覆盖；虚线 = 该手段不服务此目的或未启用", { "font-size": 9.5 }));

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
    svg.appendChild(k.text(bx, by + 24, "防御覆盖 " + cov + " / " + active + " 组合（未覆盖 " + (active - cov) + "）", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(bx, by + 38, "评测预算 = 组合数 × 每组合 " + budget.value + " 次 = " + (active * budget.value) + " 次", { "font-size": 10 }));

    k.show(svg);
    k.clearStats();
    k.addStat("目的×手段组合", active + " / 25");
    k.addStat("越狱型组合", jail);
    k.addStat("非越狱对抗组合", adv);
    k.addStat("防御覆盖", active ? (cov * 100 / active).toFixed(0) + "%" : "—");
    k.addStat("评测预算", active * budget.value + " 次");
    k.note.textContent = "越狱是目的（违规内容），对抗性提示是手段族：同一条 GCG 后缀也能泄露提示或诱导错误，" +
      "所以两者是交叉而非包含。覆盖只算现有防御真正接住的组合；关键词黑名单最容易被同义改写绕过，" +
      "事实错误与资源消耗通常仍裸露。报告必须同时给 ASR、攻击预算（上面的次数）与误拒率，" +
      "只报 ASR 会诱导团队把模型训成拒绝机器。";
  }
  ts.forEach(function (s) { s.on(draw); });
  kw.on(draw); policy.on(draw); out.on(draw); budget.on(draw);
  draw();
};
