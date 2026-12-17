window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q0"] = function (k) {
  k.ctrls.innerHTML = "";

  /* 同一段 8 token 樣本（示意，不是模型輸出）：前 4 個是 prompt x，後 4 個是 assistant 回應 y。 */
  var TOK = ["Q", "臺北", "天氣", "如何", "多雲", "午後", "陣雨", "微風"];
  var P = 4, N = TOK.length;
  var STAGES = [
    { name: "預訓練", sup: [1, 1, 1, 1, 1, 1, 1, 1], sig: "下一個 token", obj: "世界知識" },
    { name: "SFT", sup: [0, 0, 0, 0, 1, 1, 1, 1], sig: "只算 assistant", obj: "指令跟隨" },
    { name: "偏好最佳化", sup: [0, 0, 0, 0, 0, 0, 0, 0], sig: "相對排序", obj: "偏好對齊" }
  ];
  var NS = STAGES.length;
  /* loss token 數由 sup 陣列算出來，不是寫死的字串。 */
  STAGES.forEach(function (s) {
    s.loss = s.sup.filter(function (v) { return v === 1; }).length;
    s.pct = Math.round(s.loss * 100 / N);
  });

  var sel = 1, mob = true, rows = [], focusIdx = null;
  var W, H, PAD, GAP, CW, HDR, STP, ANNO;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三列任一處（Tab + Enter 也行）：三段共用同一段 8 token 樣本，差別只在 loss 落在哪些 token。";

  /* qviz.css 在 640px 以下把每個 svg text 都壓成 13px !important，所以字級要 inline !important。 */
  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }

  /* 用實際可畫寬度選版型：720 的畫框被塞進 600 出頭的容器，字會掉到 8px。 */
  function isMob() {
    return window.innerWidth <= 640 || (k.stage.clientWidth > 0 && k.stage.clientWidth < 686);
  }

  function build() {
    mob = isMob();
    W = mob ? 360 : 720;
    PAD = mob ? 12 : 16;
    GAP = mob ? 4 : 6;
    CW = (W - PAD * 2 - GAP * (N - 1)) / N;
    HDR = mob ? [92, 174, 256] : [80, 162, 244];
    H = mob ? 332 : 322;
    ANNO = mob ? 320 : 310;
    STP = HDR.map(function (y) { return y + 8; });
    var x1 = W - PAD, keys = 11;

    var svg = k.svgBox("三段訓練：預訓練 8 / 8、SFT 4 / 8、偏好 0 / 8 個 token 算 loss");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "同一段 8 token 樣本上的三段訓練：預訓練 8 / 8、SFT 4 / 8、偏好最佳化 0 / 8 個 token 算 loss。點一列或按 Enter 看該段。");

    svg.appendChild(T(PAD, mob ? 24 : 26, "三段各算 8 / 4 / 0 個 token 的 loss", mob ? 17 : 18, { fill: "var(--ink)", "font-weight": 700 }));
    svg.appendChild(T(PAD, mob ? 44 : 48, "左 4 = prompt x；右 4 = assistant y", keys, { fill: "var(--ink-mute)" }));
    /* 手機一列放不下兩段 key，第二段另起一列，免得讀成一句。 */
    svg.appendChild(T(mob ? PAD : x1, mob ? 60 : 48, "藍格 = 算 loss；空心 = 不算", keys, { "text-anchor": mob ? "start" : "end", fill: "var(--ink-mute)" }));

    rows = [];
    STAGES.forEach(function (st, i) {
      var hy = HDR[i], sy = STP[i], sb = sy + 34;
      var band = k.S("rect", { x: PAD - 6, y: hy - 16, width: x1 - PAD + 12, height: 62, fill: "var(--blueprint-tint)", opacity: 0 });
      var acc = k.S("rect", { x: PAD - 6, y: hy - 16, width: 3, height: 62, fill: "var(--blueprint)", opacity: 0 });
      svg.appendChild(band); svg.appendChild(acc);

      var g = k.S("g", {});
      g.style.pointerEvents = "none";
      svg.appendChild(g);

      var chip = k.S("rect", { x: PAD, y: hy - 13, width: 18, height: 18, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 });
      var chipT = T(PAD + 9, hy, String(i + 1), mob ? 11 : 12, { "text-anchor": "middle", fill: "var(--ink-mute)", "font-weight": 700 });
      var nm = T(PAD + 26, hy, st.name, mob ? 13 : 14, { fill: "var(--ink)", "font-weight": 700 });
      var cnt = T(x1, hy, st.loss + " / " + N + " 算 loss" + (i === 2 ? " · 1 pair" : ""), mob ? 11 : 12, { "text-anchor": "end", fill: "var(--ink-mute)" });
      g.appendChild(chip); g.appendChild(chipT); g.appendChild(nm); g.appendChild(cnt);

      /* prompt / 回應 的分界：所有列都在同一個 x，才能直接上下比。 */
      var bx = PAD + P * (CW + GAP) - GAP / 2;
      g.appendChild(k.S("line", { x1: bx, y1: sy - 6, x2: bx, y2: sb + 6, stroke: "var(--rule-strong)", "stroke-width": 1, opacity: .5 }));

      for (var j = 0; j < N; j++) {
        if (i === 2 && j >= P) break;
        var cx = PAD + j * (CW + GAP), on = st.sup[j] === 1;
        var cr = k.S("rect", { x: cx, y: sy, width: CW, height: 34, fill: on ? "var(--blueprint)" : "var(--bg-surface)", stroke: on ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1 });
        var ct = T(cx + CW / 2, sy + 21, TOK[j], mob ? 11 : 12.5, { "text-anchor": "middle", fill: on ? "var(--bg)" : "var(--ink-mute)", "font-weight": on ? 700 : 400 });
        g.appendChild(cr); g.appendChild(ct);
      }

      /* 偏好階段：同一個 prompt，兩條候選，只比相對。 */
      if (i === 2) {
        var sx = PAD + P * (CW + GAP), gs = mob ? 18 : 24, bw = (x1 - sx - gs) / 2;
        var ch = k.S("rect", { x: sx, y: sy, width: bw, height: 34, fill: "var(--blueprint-tint-strong)", stroke: "var(--blueprint)", "stroke-width": 1.4 });
        var chT = T(sx + bw / 2, sy + 21, "y_w · 較好", 11, { "text-anchor": "middle", fill: "var(--blueprint)", "font-weight": 700 });
        var rj = k.S("rect", { x: sx + bw + gs, y: sy, width: bw, height: 34, fill: "var(--bg-surface)", stroke: "var(--lab-brown-1)", "stroke-width": 1.4 });
        var rjT = T(sx + bw + gs + bw / 2, sy + 21, "y_l · 較差", 11, { "text-anchor": "middle", fill: "var(--lab-brown-1)", "font-weight": 700 });
        var rel = T(sx + bw + gs / 2, sy + 23, "≻", mob ? 15 : 16, { "text-anchor": "middle", fill: "var(--ink)" });
        g.appendChild(ch); g.appendChild(chT); g.appendChild(rj); g.appendChild(rjT); g.appendChild(rel);
      }

      /* 整列才是點選目標：上面蓋一張透明 rect，文字都包在裡面。 */
      var hit = k.S("rect", { x: PAD - 6, y: hy - 16, width: x1 - PAD + 12, height: 62, fill: "transparent", cursor: "pointer", "pointer-events": "all", role: "button", tabindex: "0", focusable: "true", "aria-pressed": "false", "aria-label": "第 " + (i + 1) + " 段「" + st.name + "」：" + st.loss + " / " + N + " 個 token 算 loss，監督訊號是" + st.sig + "。按 Enter 或空白鍵選取。" });
      hit.setAttribute("data-row", i);
      hit.style.outline = "none";   /* 用自己的虛線 focus ring，避免和瀏覽器外框重複 */
      var ring = k.S("rect", { x: PAD - 6, y: hy - 16, width: x1 - PAD + 12, height: 62, fill: "none", stroke: "transparent", "stroke-width": 2, "stroke-dasharray": "3 3", "pointer-events": "none" });
      svg.appendChild(hit); svg.appendChild(ring);

      hit.addEventListener("click", function () { sel = i; paint(); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); sel = i; paint(); }
        else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); pick(i >= NS - 1 ? i : i + 1); }
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); pick(i <= 0 ? i : i - 1); }
      });
      hit.addEventListener("mouseenter", function () { if (i !== sel) band.setAttribute("opacity", .45); });
      hit.addEventListener("mouseleave", function () { if (i !== sel) band.setAttribute("opacity", 0); });
      hit.addEventListener("focus", function () { focusIdx = i; ring.style.stroke = "var(--blueprint)"; });
      hit.addEventListener("blur", function () { focusIdx = null; ring.style.stroke = "transparent"; });

      rows.push({ band: band, acc: acc, chip: chip, chipT: chipT, nm: nm, cnt: cnt, hit: hit });
    });

    /* 只留一條標註：指在候選對的 ≻ 上。 */
    var sx2 = PAD + P * (CW + GAP), gs2 = mob ? 18 : 24, bw2 = (x1 - sx2 - gs2) / 2;
    var mid = sx2 + bw2 + gs2 / 2, sb3 = STP[2] + 34;
    svg.appendChild(k.S("line", { x1: mid, y1: sb3 + 2, x2: mid, y2: sb3 + 10, stroke: "var(--blueprint)", "stroke-width": 1.4, "pointer-events": "none" }));
    svg.appendChild(T(x1, ANNO, "只比較 y_w ≻ y_l：偏好沒有逐 token 的 loss", 11, { "text-anchor": "end", fill: "var(--ink)" }));

    var want = focusIdx;
    k.show(svg);
    paint();
    if (want != null && rows[want]) rows[want].hit.focus();
  }

  function pick(n) {
    sel = n;
    paint();
    if (rows[n]) rows[n].hit.focus();
  }

  function paint() {
    rows.forEach(function (r, i) {
      var on = i === sel;
      r.band.setAttribute("opacity", on ? 1 : 0);
      r.acc.setAttribute("opacity", on ? 1 : 0);
      r.chip.style.fill = on ? "var(--blueprint)" : "var(--bg-surface)";
      r.chip.style.stroke = on ? "var(--blueprint)" : "var(--rule-soft)";
      r.chipT.style.fill = on ? "var(--bg)" : "var(--ink-mute)";
      r.nm.style.fill = on ? "var(--blueprint)" : "var(--ink)";
      r.cnt.style.fill = on ? "var(--blueprint)" : "var(--ink-mute)";
      r.cnt.style.fontWeight = on ? "700" : "400";
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var st = STAGES[sel];
    k.clearStats();
    k.addStat("階段", (sel + 1) + " / " + NS + " · " + st.name);
    k.addStat("loss token", st.loss + " / " + N + "（" + st.pct + "%）");
    k.addStat("監督訊號", st.sig);
    k.addStat("目標", st.obj);
    k.note.textContent = "三段都跑在同一段 8 token 樣本上（示意）：預訓練每個位置都被當成下一個 token 的預測目標，8 個都算 loss；SFT 只對 assistant 的 4 個算 loss，prompt 那 4 個不算；偏好階段沒有 token 級的 loss，只在同一 prompt 的兩條候選（y_w ≻ y_l）上學相對排序——獎勵模型用這個訊號訓練，PPO 再把它的分數當獎勵。";
  }

  build();
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (isMob() === mob) return;
      build();
    }, 160);
  });
};
