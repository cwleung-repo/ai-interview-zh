window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q0"] = function (k) {
  k.ctrls.innerHTML = "";

  /* 常量：拐點 295 FLOP/Byte 是答案裡 H100 bf16 的數值；AI_decode ≈ batch、
     AI_prefill ∝ T 都是答案給的近似（忽略 KV 讀取、kernel launch 開銷與啟用流量）。
     decode 的 B 檔 1 / 8 / 64 與兩個軸的範圍是示意，不是某次實測配置。 */
  var RIDGE = 295;
  var BS = [1, 8, 64];
  var XMIN = 0.295, XMAX = 20000, YMIN = 0.001, YMAX = 1;
  var SEL = 1;
  var mob = window.innerWidth <= 640;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點四個工作點：prefill 與 decode 各被哪條屋頂卡住；讀數在圖下面按拐點和 batch 算出來。";

  var G = { x0: 0, x1: 0, top: 0, base: 0, pw: 0, ph: 0 };
  function lg(v, a, b) { return Math.log(v / a) / Math.log(b / a); }
  function PX(ai) { return G.x0 + lg(ai, XMIN, XMAX) * G.pw; }
  function PY(r) { return G.base - lg(r, YMIN, YMAX) * G.ph; }
  function rel(ai) { return Math.min(1, ai / RIDGE); }
  function pct(r) { var p = r * 100; return (p >= 1 ? p.toFixed(1) : p.toFixed(2)) + "%"; }
  function gapTxt(b) { var v = RIDGE / b; return (v >= 10 ? Math.round(v) : v.toFixed(1)) + "×"; }

  var el = { dot: [], halo: [], lab: [], hit: [] };

  function draw() {
    var W = mob ? 360 : 720;
    var H = mob ? 480 : 452;
    var x0 = mob ? 58 : 66, x1 = mob ? 352 : 704;
    var top = mob ? 100 : 84, base = mob ? 432 : 398;
    G.x0 = x0; G.x1 = x1; G.top = top; G.base = base;
    G.pw = x1 - x0; G.ph = base - top;

    var svg = k.svgBox("roofline：算術強度把 prefill 放在算力屋頂、把 decode 放在頻寬屋頂");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label",
      "Roofline 示意圖。橫軸算術強度（FLOPs / Byte），縱軸相對 token 吞吐（屋頂 = 1.00×）。" +
      "decode 的三個 batch 檔位都在左側頻寬受限區，貼著頻寬屋頂往上；prefill 在右側算力受限區，貼平屋頂。" +
      "Tab 聚焦、左右方向鍵切換、Enter 選取。");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      if (o.pe !== false) o["pointer-events"] = "none";
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      return t;
    }
    function push(node) { svg.appendChild(node); return node; }
    function yTitle(size, s) {
      var cy = (top + base) / 2;
      return T(mob ? 12 : 13, cy, s, size, { "text-anchor": "middle", fill: "var(--ink-mute)",
        transform: "rotate(-90 " + (mob ? 12 : 13) + " " + cy + ")" });
    }

    /* 屋頂以上不畫：那是任何實現都達不到的區域，留白本身就是資訊。 */
    push(k.S("path", { d: "M" + x0 + " " + base + " L" + x0 + " " + PY(rel(XMIN)) +
        " L" + PX(RIDGE) + " " + top + " L" + PX(RIDGE) + " " + base + " Z",
      fill: "var(--blueprint)", "fill-opacity": "0.085", stroke: "none", "pointer-events": "none" }));
    push(k.S("rect", { x: PX(RIDGE), y: top, width: x1 - PX(RIDGE), height: G.ph,
      fill: "var(--lab-brown-1)", "fill-opacity": "0.055", stroke: "none", "pointer-events": "none" }));

    /* 網格 + 軸 */
    [0.01, 0.1].forEach(function (r) {
      push(k.S("line", { x1: x0, y1: PY(r), x2: x1, y2: PY(r), stroke: "var(--rule-soft)",
        "stroke-width": 1, "pointer-events": "none" }));
    });
    [10, 100, 1000].forEach(function (v) {
      push(k.S("line", { x1: PX(v), y1: top, x2: PX(v), y2: base, stroke: "var(--rule-soft)",
        "stroke-width": 1, "pointer-events": "none" }));
    });
    push(k.S("line", { x1: x0, y1: top, x2: x0, y2: base, stroke: "var(--ink)", "stroke-width": 1.2, "pointer-events": "none" }));
    push(k.S("line", { x1: x0, y1: base, x2: x1, y2: base, stroke: "var(--ink)", "stroke-width": 1.2, "pointer-events": "none" }));

    /* 兩條屋頂：斜線 = 頻寬屋頂，平線 = 算力屋頂，相交處是拐點 */
    push(k.S("line", { x1: x0, y1: base, x2: PX(RIDGE), y2: top, stroke: "var(--ink)", "stroke-width": 2.2, "pointer-events": "none" }));
    push(k.S("line", { x1: PX(RIDGE), y1: top, x2: x1, y2: top, stroke: "var(--ink)", "stroke-width": 2.2, "pointer-events": "none" }));
    push(k.S("line", { x1: x1, y1: top, x2: x1, y2: top + 6, stroke: "var(--ink)", "stroke-width": 1.2, "pointer-events": "none" }));
    el.roofHi = push(k.S("line", { x1: PX(RIDGE), y1: top, x2: x1, y2: top, stroke: "var(--lab-brown-1)",
      "stroke-width": 3.4, opacity: 0, "pointer-events": "none" }));

    /* 拐點豎線 + 拐點標記 */
    push(k.S("line", { x1: PX(RIDGE), y1: top, x2: PX(RIDGE), y2: base, stroke: "var(--lab-brown-1)",
      "stroke-width": 1.3, "stroke-dasharray": "5 4", opacity: .85, "pointer-events": "none" }));
    push(k.S("circle", { cx: PX(RIDGE), cy: top, r: 3.6, fill: "var(--lab-brown-1)", "pointer-events": "none" }));

    /* 選中點的豎向投影線（先畫，壓不壓字無所謂：文字後畫就蓋住它） */
    el.vg = push(k.S("line", { x1: 0, y1: 0, x2: 0, y2: 0, stroke: "var(--blueprint)", "stroke-width": 1,
      "stroke-dasharray": "4 4", opacity: 0, "pointer-events": "none" }));

    /* 刻度 */
    [[0.001, "0.1%"], [0.01, "1%"], [0.1, "10%"], [1, "100%"]].forEach(function (p) {
      var yy = PY(p[0]);
      push(k.S("line", { x1: x0 - 4, y1: yy, x2: x0, y2: yy, stroke: "var(--ink-mute)", "stroke-width": 1, "pointer-events": "none" }));
      push(T(x0 - 7, yy + 4, p[1], mob ? 11 : 11.4, { "text-anchor": "end", fill: "var(--ink-mute)" }));
    });
    [[1, "1"], [10, "10"], [100, "100"], [1000, "1k"], [10000, "10k"]].forEach(function (p) {
      var xx = PX(p[0]);
      push(k.S("line", { x1: xx, y1: base, x2: xx, y2: base + 4, stroke: "var(--ink-mute)", "stroke-width": 1, "pointer-events": "none" }));
      push(T(xx, base + 18, p[1], mob ? 11 : 11.4, { "text-anchor": "middle", fill: "var(--ink-mute)" }));
    });

    /* 標題與軸說明 */
    if (mob) {
      push(T(14, 28, "一張卡，兩條屋頂", 18, { fill: "var(--ink)", "font-weight": 700 }));
      push(T(14, 54, "算術強度決定誰受限", 18, { fill: "var(--ink)", "font-weight": 700 }));
      push(T(12, 78, "prefill 落算力屋頂，decode 落頻寬屋頂", 11.8, { fill: "var(--ink-mute)" }));
      push(yTitle(10.2, "相對 token 吞吐（屋頂 1.00×）"));
      push(T(x0, base + 40, "算術強度 FLOPs / Byte（對數軸）", 10.8, { fill: "var(--ink-mute)" }));
    } else {
      push(T(16, 24, "一張卡、兩條屋頂：算術強度決定誰受限", 18, { fill: "var(--ink)", "font-weight": 700 }));
      push(T(16, 46, "prefill 一次乘完整段 prompt，AI ∝ T；decode 每步只算一個 token，卻要讀一遍權重，AI ≈ batch。",
        12.6, { fill: "var(--ink-mute)" }));
      push(T(16, 64, "斜線 = 頻寬屋頂，平線 = 算力屋頂；兩個階段的效能數字不能互相推斷。",
        11.2, { fill: "var(--ink-mute)" }));
      push(yTitle(10.8, "相對 token 吞吐（屋頂 = 1.00×）"));
      push(T(x0, base + 40, "算術強度 = FLOPs / Byte（對數軸，越右越喂得飽算力）", 11.4, { fill: "var(--ink-mute)" }));
    }

    /* 區域命名 = 機制本身：左邊頻寬受限，右邊算力受限，各自認領一種負載 */
    if (mob) {
      push(T(PX(RIDGE) + 4, top + 16, "算力受限區", 12.5, { fill: "var(--lab-brown-1)", "font-weight": 700 }));
      push(T(PX(RIDGE) + 4, top + 33, "prefill · AI ∝ T", 10.8, { fill: "var(--ink)" }));
      push(T(PX(RIDGE) + 4, top + 49, "T 越長越靠右", 10.5, { fill: "var(--ink-mute)" }));

      push(T(126, 332, "頻寬受限區", 12.5, { fill: "var(--blueprint)", "font-weight": 700 }));
      push(T(126, 350, "AI ≈ batch", 11.2, { fill: "var(--ink)" }));
      push(T(126, 366, "每步讀一遍權重", 10.5, { fill: "var(--ink-mute)" }));

      push(T(PX(RIDGE) + 4, base - 34, "拐點 ≈295", 11, { fill: "var(--lab-brown-1)", "font-weight": 700 }));
      push(T(PX(RIDGE) + 4, base - 16, "越過只增延遲", 10.5, { fill: "var(--lab-brown-1)" }));
    } else {
      push(T(PX(RIDGE) + 12, top + 17, "算力受限區 · prefill", 12.5, { fill: "var(--lab-brown-1)", "font-weight": 700 }));
      push(T(PX(RIDGE) + 12, top + 35, "AI ∝ T：prompt 越長越靠右，貼頂", 11.2, { fill: "var(--ink)" }));

      push(T(240, 330, "decode · 頻寬受限區", 12.5, { fill: "var(--blueprint)", "font-weight": 700 }));
      push(T(240, 348, "AI ≈ batch：每步讀一遍權重", 11.2, { fill: "var(--ink)" }));
      push(T(240, 366, "加 batch 就攤薄單位成本", 11.2, { fill: "var(--blueprint)" }));

      push(T(PX(RIDGE) + 12, base - 34, "拐點 ≈295 FLOP/Byte", 11.5, { fill: "var(--lab-brown-1)", "font-weight": 700 }));
      push(T(PX(RIDGE) + 12, base - 16, "越過：tok/s 到頂，只增延遲", 10.8, { fill: "var(--lab-brown-1)" }));
    }

    /* 三個 decode 工作點：AI = batch，沿著頻寬屋頂往上爬 */
    BS.forEach(function (b, i) {
      var dx = PX(b), dy = PY(rel(b));
      el.halo[i] = push(k.S("circle", { cx: dx, cy: dy, r: 9, fill: "none", stroke: "var(--rule-strong)",
        "stroke-width": 0.9, "pointer-events": "none" }));
      el.dot[i] = push(k.S("circle", { cx: dx, cy: dy, r: 4.4, fill: "var(--blueprint)", "pointer-events": "none" }));
      el.lab[i] = push(T(dx + 9, dy + 15, "B=" + b, 10.8, { "text-anchor": "start", fill: "var(--blueprint)", "font-weight": 600 }));
    });

    /* 命中區：點與 batch 標籤一起可點；prefill 用屋頂下整條窄區 */
    BS.forEach(function (b, i) {
      var dx = PX(b), dy = PY(rel(b));
      var r = push(k.S("rect", { x: dx - 10, y: dy - 12, width: 46, height: 36, fill: "#000",
        "fill-opacity": 0.001, "pointer-events": "all", cursor: "pointer" }));
      r.setAttribute("data-i", i);
      r.setAttribute("tabindex", "0");
      r.setAttribute("role", "button");
      r.setAttribute("aria-label", "decode，batch = " + b + "：算術強度 " + b +
        " FLOP/Byte，相對天花板 " + pct(b / RIDGE) + "，距拐點 " + gapTxt(b));
      r.setAttribute("aria-pressed", "false");
      el.hit[i] = push(r);
    });
    el.phit = push(k.S("rect", { x: PX(RIDGE) + 2, y: top, width: x1 - PX(RIDGE) - 2, height: mob ? 56 : 60,
      fill: "#000", "fill-opacity": 0.001, "pointer-events": "all", cursor: "pointer" }));
    el.phit.setAttribute("data-i", 3);
    el.phit.setAttribute("tabindex", "0");
    el.phit.setAttribute("role", "button");
    el.phit.setAttribute("aria-label", "prefill：算術強度 O(T)，貼算力屋頂，相對天花板 100%，手段是更大 tile / FP8 / FlashAttention");
    el.phit.setAttribute("aria-pressed", "false");

    k.show(svg);
    bind();
    update();
  }

  function bind() {
    el.hit.concat([el.phit]).forEach(function (r, i) {
      r.addEventListener("click", function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        setSel(i);
      });
      r.addEventListener("focus", function () { if (SEL !== i) setSel(i); });
      r.addEventListener("keydown", function (e) {
        var n = -1;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(i); return; }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") n = i + (e.key === "ArrowLeft" ? -1 : 1);
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = 3;
        if (n >= 0 && n <= 3) {
          e.preventDefault();
          setSel(n);
          var t = n === 3 ? el.phit : el.hit[n];
          if (t && t.focus) t.focus();
        }
      });
    });
  }

  function setSel(i) { SEL = i; update(); }

  function update() {
    for (var i = 0; i < BS.length; i++) {
      var on = SEL === i;
      el.dot[i].setAttribute("r", on ? 5.7 : 4.4);
      el.dot[i].setAttribute("opacity", on ? "1" : (SEL === 3 ? "0.5" : "0.85"));
      el.halo[i].style.stroke = on ? "var(--blueprint)" : "var(--rule-strong)";
      el.halo[i].style.strokeWidth = on ? "2" : "0.9";
      el.halo[i].setAttribute("opacity", on ? "1" : (SEL === 3 ? "0.45" : "0.8"));
      el.lab[i].style.opacity = on ? "1" : (SEL === 3 ? "0.45" : "0.8");
      el.hit[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    var onP = SEL === 3;
    el.phit.setAttribute("aria-pressed", onP ? "true" : "false");
    el.roofHi.setAttribute("opacity", onP ? 1 : 0);

    k.clearStats();
    if (onP) {
      el.vg.setAttribute("opacity", 0);
      k.addStat("選中", "prefill（整段 prompt 一次乘）");
      k.addStat("算術強度", "≈ T（O(T)）");
      k.addStat("相對天花板", "100% = 1.00×");
      k.addStat("短板", "算力：FLOPs");
      k.addStat("該用的手段", "更大 tile / FP8 / FlashAttention");
      k.addStat("對照", "decode 要 B≈" + Math.round(RIDGE) + " 才追平");
    } else {
      var b = BS[SEL], dx = PX(b), dy = PY(rel(b)), r = b / RIDGE;
      el.vg.setAttribute("x1", dx); el.vg.setAttribute("x2", dx);
      el.vg.setAttribute("y1", dy); el.vg.setAttribute("y2", G.base);
      el.vg.setAttribute("opacity", 0.45);
      k.addStat("選中", "decode · B=" + b);
      k.addStat("算術強度", b + " FLOP/Byte");
      k.addStat("相對天花板", pct(r));
      k.addStat("距拐點", gapTxt(b));
      k.addStat("短板", "頻寬：每步讀一遍權重");
      k.addStat("該用的手段", "GQA / KV 量化 / 投機解碼");
    }
  }

  k.note.textContent = "點圓點，或 Tab 聚焦後用 ←/→ 切換。縱軸是相對 token 吞吐，按峰值歸一化：屋頂 = min(1, AI / 295)，" +
    "頻寬屋頂的斜率就是 1/295。AI_decode ≈ batch、AI_prefill ∝ T 都是答案給的近似，忽略了 KV 讀取、kernel launch 開銷與啟用流量；" +
    "B 檔 1 / 8 / 64 與兩個軸的範圍均為示意。拐點隨模型大小、量化精度、顯示卡的算力頻寬比移動，所以這些比例只在同一張卡上有意義。";

  draw();
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var m = window.innerWidth <= 640;
      if (m !== mob) { mob = m; draw(); }
    }, 150);
  });
};
