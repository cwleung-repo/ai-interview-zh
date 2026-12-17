window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q10"] = function (k) {
  k.ctrls.innerHTML = "";
  var DW = 400, DH = 300;
  function box(label) {
    var s = k.S("svg", { viewBox: "0 0 " + DW + " " + DH, role: "img", "aria-label": label });
    var t = k.S("title", {}); t.textContent = label; s.appendChild(t);
    return s;
  }
  function rect(x, y, w, h, fill, stroke, extra) {
    var a = { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), fill: fill || "none", stroke: stroke || "none" };
    if (extra) Object.keys(extra).forEach(function (key) { a[key] = extra[key]; });
    return k.S("rect", a);
  }
  var hit = k.slider("字首命中率", 0, 90, 40, 10, function (v) { return v + "%"; });
  var arch = k.check("新架構當天支援", false);
  var fix = k.check("固定模型/卡，可編譯", false);
  var special = k.check("超大規模/特殊 kernel", false);

  function draw() {
    var h = hit.value;
    var items = [
      { n: "vLLM", d: "通用預設", s: 90 - 0.35 * h, ok: true },
      { n: "SGLang", d: "字首複用強", s: 58 + 0.35 * h, ok: true },
      { n: "TensorRT-LLM", d: "固定模型編譯", s: fix.value ? 86 : 40, ok: !arch.value },
      { n: "自研", d: "極端規模/kernel", s: special.value ? 92 : 22, ok: true }
    ];
    var okItems = items.filter(function (it) { return it.ok; });
    var best = okItems[0];
    okItems.forEach(function (it) { if (it.s > best.s) best = it; });
    var second = null;
    okItems.forEach(function (it) { if (it !== best && (!second || it.s > second.s)) second = it; });
    var svg = box("推理引擎選型的啟發式評分");
    svg.appendChild(k.text(8, 18, "按負載與約束選引擎", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(8, 36, "評分是啟發式排序，不是 benchmark", { fill: "var(--ink-mute)" }));
    items.forEach(function (it, i) {
      var x = i % 2 === 0 ? 14 : 206, y = i < 2 ? 52 : 156;
      var rec = it === best;
      svg.appendChild(rect(x, y, 180, 92, rec ? "rgba(53,83,255,.10)" : "var(--bg-surface)", rec ? "var(--blueprint)" : "var(--rule-soft)", { "stroke-width": rec ? 2 : 1 }));
      svg.appendChild(k.text(x + 12, y + 26, it.n, { fill: it.ok ? "var(--ink)" : "var(--ink-mute)", "font-weight": "700" }));
      if (rec) svg.appendChild(k.text(x + 168, y + 26, "推薦", { fill: "var(--blueprint)", "text-anchor": "end", "font-weight": "700" }));
      if (!it.ok) svg.appendChild(k.text(x + 168, y + 26, "排除", { fill: "var(--wrong)", "text-anchor": "end", "font-weight": "700" }));
      svg.appendChild(k.text(x + 12, y + 46, it.d, { fill: "var(--ink-mute)" }));
      svg.appendChild(k.text(x + 12, y + 66, "評分 " + k.fmt(it.s, 0), { fill: it.ok ? "var(--ink-soft)" : "var(--ink-mute)" }));
      svg.appendChild(rect(x + 12, y + 74, 156, 8, "var(--bg-surface)", "var(--rule-soft)"));
      svg.appendChild(rect(x + 12, y + 74, Math.max(2, 156 * Math.max(0, Math.min(100, it.s)) / 100), 8,
        it.ok ? "var(--blueprint)" : "rgba(176,52,77,.35)", "none"));
    });
    svg.appendChild(k.text(8, 268, "硬門檻：模型支援與精度先跑通，再談效能", { fill: "var(--ink-mute)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("推薦", best.n);
    k.addStat("最高分", k.fmt(best.s, 0));
    k.addStat("備選", second ? second.n : "—");
    k.addStat("硬門檻", arch.value ? "排除 TRT-LLM" : "無");
    k.note.textContent = "字首命中越高，SGLang 的字首樹複用越佔優；固定模型/卡且接受編譯時 TensorRT-LLM 領先；只有極端規模或特殊 kernel 才值得自研。多引擎可用閘道器路由組合。";
  }
  hit.on(draw); arch.on(draw); fix.on(draw); special.on(draw); draw();
};
