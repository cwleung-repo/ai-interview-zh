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
  var hit = k.slider("前缀命中率", 0, 90, 40, 10, function (v) { return v + "%"; });
  var arch = k.check("新架构当天支持", false);
  var fix = k.check("固定模型/卡，可编译", false);
  var special = k.check("超大规模/特殊 kernel", false);

  function draw() {
    var h = hit.value;
    var items = [
      { n: "vLLM", d: "通用默认", s: 90 - 0.35 * h, ok: true },
      { n: "SGLang", d: "前缀复用强", s: 58 + 0.35 * h, ok: true },
      { n: "TensorRT-LLM", d: "固定模型编译", s: fix.value ? 86 : 40, ok: !arch.value },
      { n: "自研", d: "极端规模/kernel", s: special.value ? 92 : 22, ok: true }
    ];
    var okItems = items.filter(function (it) { return it.ok; });
    var best = okItems[0];
    okItems.forEach(function (it) { if (it.s > best.s) best = it; });
    var second = null;
    okItems.forEach(function (it) { if (it !== best && (!second || it.s > second.s)) second = it; });
    var svg = box("推理引擎选型的启发式评分");
    svg.appendChild(k.text(8, 18, "按负载与约束选引擎", { fill: "var(--ink)", "font-weight": "700" }));
    svg.appendChild(k.text(8, 36, "评分是启发式排序，不是 benchmark", { fill: "var(--ink-mute)" }));
    items.forEach(function (it, i) {
      var x = i % 2 === 0 ? 14 : 206, y = i < 2 ? 52 : 156;
      var rec = it === best;
      svg.appendChild(rect(x, y, 180, 92, rec ? "rgba(53,83,255,.10)" : "var(--bg-surface)", rec ? "var(--blueprint)" : "var(--rule-soft)", { "stroke-width": rec ? 2 : 1 }));
      svg.appendChild(k.text(x + 12, y + 26, it.n, { fill: it.ok ? "var(--ink)" : "var(--ink-mute)", "font-weight": "700" }));
      if (rec) svg.appendChild(k.text(x + 168, y + 26, "推荐", { fill: "var(--blueprint)", "text-anchor": "end", "font-weight": "700" }));
      if (!it.ok) svg.appendChild(k.text(x + 168, y + 26, "排除", { fill: "var(--wrong)", "text-anchor": "end", "font-weight": "700" }));
      svg.appendChild(k.text(x + 12, y + 46, it.d, { fill: "var(--ink-mute)" }));
      svg.appendChild(k.text(x + 12, y + 66, "评分 " + k.fmt(it.s, 0), { fill: it.ok ? "var(--ink-soft)" : "var(--ink-mute)" }));
      svg.appendChild(rect(x + 12, y + 74, 156, 8, "var(--bg-surface)", "var(--rule-soft)"));
      svg.appendChild(rect(x + 12, y + 74, Math.max(2, 156 * Math.max(0, Math.min(100, it.s)) / 100), 8,
        it.ok ? "var(--blueprint)" : "rgba(176,52,77,.35)", "none"));
    });
    svg.appendChild(k.text(8, 268, "硬门槛：模型支持与精度先跑通，再谈性能", { fill: "var(--ink-mute)" }));
    k.show(svg);
    k.clearStats();
    k.addStat("推荐", best.n);
    k.addStat("最高分", k.fmt(best.s, 0));
    k.addStat("备选", second ? second.n : "—");
    k.addStat("硬门槛", arch.value ? "排除 TRT-LLM" : "无");
    k.note.textContent = "前缀命中越高，SGLang 的前缀树复用越占优；固定模型/卡且接受编译时 TensorRT-LLM 领先；只有极端规模或特殊 kernel 才值得自研。多引擎可用网关路由组合。";
  }
  hit.on(draw); arch.on(draw); fix.on(draw); special.on(draw); draw();
};
