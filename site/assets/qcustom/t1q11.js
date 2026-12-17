window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q11"] = function (k) {
  k.ctrls.innerHTML = "";
  var OUT_RATIO = 4;     // 输出/输入单价倍率（模型参数，不是厂商价）
  var CACHE_KEEP = 0.1;  // 缓存命中部分按 10% 输入单价计
  var BW = 0.9;          // decode 成本中受显存带宽约束的份额
  var QREL = { bf16: 1, fp8: 0.5, int4: 0.25 };

  var sIn = k.slider("输入 tokens/请求", 512, 16384, 4096, 512, function (v) { return (v / 1024).toFixed(1) + "k"; });
  var sOut = k.slider("输出 tokens/请求", 100, 1500, 400, 50, function (v) { return v; });
  var sHit = k.slider("前缀缓存命中率", 0, 90, 30, 5, function (v) { return v + "%"; });
  var sUtil = k.slider("GPU 利用率", 30, 90, 35, 5, function (v) { return v + "%"; });

  var selLabel = k.E("label");
  selLabel.appendChild(k.E("span", "", "精度"));
  selLabel.appendChild(document.createTextNode(" "));
  var sel = k.E("select");
  sel.setAttribute("aria-label", "精度");
  [["bf16", "bf16"], ["fp8", "FP8"], ["int4", "INT4"]].forEach(function (o) {
    var op = k.E("option", "", o[1]); op.value = o[0];
    if (o[0] === "bf16") op.selected = true;
    sel.appendChild(op);
  });
  selLabel.appendChild(sel);
  k.ctrls.appendChild(selLabel);
  k.ctrls.appendChild(document.createTextNode(" "));
  var cRoute = k.check("路由 40% 到 1/4 单价小模型", false);
  var cSpec = k.check("投机解码 α=.6 k=3", false);
  [sIn, sOut, sHit, sUtil].forEach(function (c) { c.on(draw); });
  sel.addEventListener("change", draw);
  cRoute.on(draw); cSpec.on(draw);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "把前缀缓存命中率从 30% 拉到 0，看最大的一根条缩短；再勾选路由 40%，看合计 ×N 能否逼近 ×10。";

  function cost(o) {
    var qf = 1 - (1 - QREL[o.prec]) * BW;
    var sf = o.spec ? (1 - 0.6 + 0.6 / 3) : 1;
    var inC = o.inTok / 1e6 * (1 - (1 - CACHE_KEEP) * o.hit);
    var outC = o.outTok / 1e6 * OUT_RATIO * qf / sf;
    var routeF = o.route ? (0.4 * 0.25 + 0.6) : 1;
    return (inC + outC) * routeF * (0.3 / o.util);
  }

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
    var inTok = sIn.value, outTok = sOut.value, hit = sHit.value / 100, util = sUtil.value / 100;
    var prec = sel.value, route = cRoute.value, spec = cSpec.value;
    var cur = { inTok: inTok, outTok: outTok, hit: hit, util: util, prec: prec, route: route, spec: spec };
    var now = cost(cur);
    var base = cost({ inTok: inTok, outTok: outTok, hit: 0, util: 0.3, prec: "bf16", route: false, spec: false });
    var speed = base / now;
    var levers = [
      ["量化 " + prec.toUpperCase(), cost({ inTok: inTok, outTok: outTok, hit: hit, util: util, prec: "bf16", route: route, spec: spec }), prec !== "bf16"],
      ["前缀缓存", cost({ inTok: inTok, outTok: outTok, hit: 0, util: util, prec: prec, route: route, spec: spec }), hit > 0],
      ["利用率", cost({ inTok: inTok, outTok: outTok, hit: hit, util: 0.3, prec: prec, route: route, spec: spec }), util > 0.3],
      ["路由 40%", cost({ inTok: inTok, outTok: outTok, hit: hit, util: util, prec: prec, route: false, spec: spec }), route],
      ["投机解码", cost({ inTok: inTok, outTok: outTok, hit: hit, util: util, prec: prec, route: route, spec: false }), spec]
    ];
    var saves = levers.map(function (l) {
      return l[2] ? Math.max(0, 1 - now / l[1]) : 0;
    });
    var maxSave = 0, big = -1;
    saves.forEach(function (s, i) { if (levers[i][2] && s > maxSave) { maxSave = s; big = i; } });
    var axisMax = Math.max(40, Math.ceil(maxSave * 100 / 20) * 20);
    var x0 = 100, x1 = 330, baseY = 212, top = 60, rowH = 28, bh = 16;
    var bx = function (pct) { return x0 + pct / axisMax * (x1 - x0); };
    var svg = k.svgBox("成本杠杆：单项省幅与合计 ×" + speed.toFixed(1));
    svg.setAttribute("viewBox", "0 0 420 300");

    var ttl = speed >= 10 ? "叠乘合计 ×" + speed.toFixed(1) + "：已跨过 10× 目标"
      : "叠乘合计 ×" + speed.toFixed(1) + "：离 10× 还差 ×" + (10 / speed).toFixed(1);
    svg.appendChild(k.text(8, 22, ttl, { "font-size": 12, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 40, "每根条：关掉该杠杆能省下的成本份额（%）", { "font-size": 10, fill: "var(--ink-mute)" }));

    for (var g = 0; g <= 4; g++) {
      var pct = axisMax * g / 4;
      var gx = bx(pct);
      svg.appendChild(k.S("line", { x1: gx, y1: top - 4, x2: gx, y2: baseY, stroke: "var(--rule-soft)", "stroke-width": 1 }));
      svg.appendChild(k.S("line", { x1: gx, y1: baseY, x2: gx, y2: baseY + 5, stroke: "var(--ink)", "stroke-width": 1 }));
      svg.appendChild(k.text(gx, baseY + 20, pct + "%", { "text-anchor": "middle", "font-size": 10 }));
    }
    svg.appendChild(k.S("line", { x1: x0, y1: top - 4, x2: x0, y2: baseY, stroke: "var(--ink)", "stroke-width": 1.5 }));
    svg.appendChild(k.S("line", { x1: x0, y1: baseY, x2: x1, y2: baseY, stroke: "var(--ink)", "stroke-width": 1.5 }));
    svg.appendChild(k.text(x0, baseY + 38, "成本降幅（%，相对该杠杆关闭时）", { "font-size": 10, fill: "var(--ink-mute)" }));

    levers.forEach(function (l, i) {
      var y = top + i * rowH, cy = y + bh / 2;
      var on = l[2], s = saves[i];
      svg.appendChild(k.text(8, cy + 5, l[0], { "font-size": 10, fill: on ? "var(--ink)" : "var(--ink-mute)" }));
      if (on) {
        svg.appendChild(k.S("rect", { x: x0, y: y, width: Math.max(2, bx(s * 100) - x0), height: bh, fill: i === big ? "var(--blueprint)" : "var(--lab-brown-1, #8a5a2b)" }));
        svg.appendChild(k.text(bx(s * 100) + 6, cy + 5, "省 " + (s * 100).toFixed(0) + "%", { "font-size": 10, fill: "var(--ink)" }));
      } else {
        svg.appendChild(k.S("line", { x1: x0, y1: cy, x2: x0 + 14, y2: cy, stroke: "var(--rule)", "stroke-width": 1 }));
        svg.appendChild(k.text(x0 + 18, cy + 5, "未启用", { "font-size": 10, fill: "var(--ink-mute)" }));
      }
    });

    var acol = "var(--blueprint)";
    if (big >= 0) {
      var acx = bx(saves[big] * 100), acy = top + big * rowH + bh / 2;
      arrow(svg, 276, 50, acx - 2, acy - 6, acol);
      svg.appendChild(k.text(300, 44, "最大单项 省 " + (maxSave * 100).toFixed(0) + "%", { "font-size": 11, "font-weight": 700, fill: acol }));
    } else {
      svg.appendChild(k.text(300, 44, "先勾选一个杠杆", { "font-size": 11, fill: "var(--ink-mute)" }));
    }

    svg.appendChild(k.text(8, 270, "基准 = bf16 · 命中 0 · 利用率 30 · 无路由/投机。", { "font-size": 10, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 288, "单项省幅是边际值；合计按成本叠乘，不等于各项相加。", { "font-size": 10, fill: "var(--ink-mute)" }));

    k.show(svg);
    k.clearStats();
    k.addStat("基准", "$" + (base * 1000).toFixed(2) + "/千请求");
    k.addStat("优化后", "$" + (now * 1000).toFixed(2) + "/千请求");
    k.addStat("合计", "×" + speed.toFixed(1));
    k.addStat("单请求", inTok + " 入 / " + outTok + " 出");
    k.addStat("距 10×", speed >= 10 ? "已达到" : "还差 ×" + (10 / speed).toFixed(1));
    k.note.textContent = "单价用相对单位：输入 1/百万 token、输出按 4×输入。量化只压缩带宽受限的 decode（这里取九成），prefill 是计算受限，所以 INT4 不是 bf16 成本的 1/4。利用率按 0.3/util 折算固定 GPU 小时的分摊。";
  }
  draw();
};
