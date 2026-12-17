window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q11"] = function (k) {
  k.ctrls.innerHTML = "";
  var OUT_RATIO = 4;     // 輸出/輸入單價倍率（模型引數，不是廠商價）
  var CACHE_KEEP = 0.1;  // 快取命中部分按 10% 輸入單價計
  var BW = 0.9;          // decode 成本中受視訊記憶體頻寬約束的份額
  var QREL = { bf16: 1, fp8: 0.5, int4: 0.25 };

  var sIn = k.slider("輸入 tokens/請求", 512, 16384, 4096, 512, function (v) { return (v / 1024).toFixed(1) + "k"; });
  var sOut = k.slider("輸出 tokens/請求", 100, 1500, 400, 50, function (v) { return v; });
  var sHit = k.slider("字首快取命中率", 0, 90, 30, 5, function (v) { return v + "%"; });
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
  var cRoute = k.check("路由 40% 到 1/4 單價小模型", false);
  var cSpec = k.check("投機解碼 α=.6 k=3", false);
  [sIn, sOut, sHit, sUtil].forEach(function (c) { c.on(draw); });
  sel.addEventListener("change", draw);
  cRoute.on(draw); cSpec.on(draw);

  function cost(o) {
    var qf = 1 - (1 - QREL[o.prec]) * BW;
    var sf = o.spec ? (1 - 0.6 + 0.6 / 3) : 1;
    var inC = o.inTok / 1e6 * (1 - (1 - CACHE_KEEP) * o.hit);
    var outC = o.outTok / 1e6 * OUT_RATIO * qf / sf;
    var routeF = o.route ? (0.4 * 0.25 + 0.6) : 1;
    return (inC + outC) * routeF * (0.3 / o.util);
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
      ["字首快取", cost({ inTok: inTok, outTok: outTok, hit: 0, util: util, prec: prec, route: route, spec: spec }), hit > 0],
      ["利用率", cost({ inTok: inTok, outTok: outTok, hit: hit, util: 0.3, prec: prec, route: route, spec: spec }), util > 0.3],
      ["路由/蒸餾", cost({ inTok: inTok, outTok: outTok, hit: hit, util: util, prec: prec, route: false, spec: spec }), route],
      ["投機解碼", cost({ inTok: inTok, outTok: outTok, hit: hit, util: util, prec: prec, route: route, spec: false }), spec]
    ];
    var rows = levers.map(function (l) {
      var save = l[2] ? Math.max(0, 1 - now / l[1]) : 0;
      return '<div style="display:grid;grid-template-columns:84px minmax(0,1fr) 52px;gap:8px;align-items:center;margin:5px 0">' +
        '<span style="font:11px/1.3 var(--font-mono);color:var(--ink-soft);overflow-wrap:anywhere">' + l[0] + '</span>' +
        '<div style="height:12px;background:var(--bg-surface);border:1px solid var(--rule-soft)">' +
        '<div style="height:100%;width:' + (save * 100).toFixed(1) + '%;background:' + (l[2] ? 'var(--blueprint)' : 'var(--rule-soft)') + '"></div></div>' +
        '<span style="font:11px/1.3 var(--font-mono);text-align:right;color:var(--blueprint)">' + (l[2] ? "省 " + (save * 100).toFixed(0) + "%" : "未啟用") + '</span></div>';
    }).join("");
    var pct = Math.min(100, speed / 12 * 100);
    k.stage.innerHTML =
      '<div style="font:11px/1.4 var(--font-mono);color:var(--ink-mute);display:flex;justify-content:space-between"><span>基準成本 1.00</span><span>目標 10×</span></div>' +
      '<div style="position:relative;height:26px;border:1px solid var(--rule);background:var(--bg-surface);margin:4px 0 2px">' +
      '<div style="position:absolute;left:0;top:0;bottom:0;width:' + pct.toFixed(1) + '%;background:var(--blueprint)"></div>' +
      '<div style="position:absolute;left:83.3%;top:-5px;bottom:-5px;border-left:2px dashed var(--lab-brown-1)"></div></div>' +
      '<div style="font:12px/1.5 var(--font-mono);margin:8px 0 4px"><b style="color:var(--blueprint)">合計 ×' + speed.toFixed(1) + '</b>' +
      '<span style="color:var(--ink-mute)">　成本降到基準的 ' + (100 / speed).toFixed(0) + '%</span></div>' +
      '<div style="font:10px/1.4 var(--font-mono);color:var(--ink-mute);margin-bottom:4px">每根條：單獨關掉該槓桿時能省的成本份額</div>' + rows;
    k.clearStats();
    k.addStat("基準", "$" + (base * 1000).toFixed(2) + "/千請求");
    k.addStat("最佳化後", "$" + (now * 1000).toFixed(2) + "/千請求");
    k.addStat("合計", "×" + speed.toFixed(1));
    k.addStat("單請求", inTok + " 入 / " + outTok + " 出");
    k.addStat("距 10×", speed >= 10 ? "已達到" : "還差 ×" + (10 / speed).toFixed(1));
    k.note.textContent = "單價用相對單位：輸入 1/百萬 token、輸出按 4×輸入。量化只壓縮頻寬受限的 decode（這裡取九成），prefill 是計算受限，所以 INT4 不是 bf16 成本的 1/4。利用率按 0.3/util 折算固定 GPU 小時的分攤。";
  }
  draw();
};
