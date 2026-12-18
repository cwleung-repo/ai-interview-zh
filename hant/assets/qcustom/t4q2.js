window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* One prompt, G = 6 binary verifier rewards: 4 correct (r=1), 2 wrong (r=0).
     Mean and std are computed from these 6 values; nothing is typed in. */
  var R = [1, 0, 1, 1, 0, 1];
  var G = R.length, CORR = 0, i;
  for (i = 0; i < G; i++) { CORR += R[i]; }
  var MU = CORR / G;                                   // 0.6667
  var SS = 0;
  for (i = 0; i < G; i++) { SS += (R[i] - MU) * (R[i] - MU); }
  var SD = Math.sqrt(SS / G);                          // 0.4714 (population std, divided by G)
  var ADV = R.map(function (v) { return (v - MU) / SD; });
  var POS = (1 - MU) / SD, NEG = (0 - MU) / SD;        // +0.7071 / -1.4142
  var SEL = 0;

  var mob = window.innerWidth <= 640;
  var W = mob ? 360 : 720;

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  function T(x, y, s, size, extra) {
    var o = extra || {}, t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }
  function num(v) { return (v < 0 ? "−" : "+") + Math.abs(v).toFixed(3); }
  function fmtTick(t) { return t === 0 ? "0" : (t > 0 ? "+" : "−") + Math.abs(t).toString(); }

  var L = mob
    ? { H: 508, r0: 30, r1: 66, dot: 4.2, zm: 200, sc: 50, bar: 9,
        labX: 6, labFs: 12.5, vFs: 12.5, tkFs: 11.5, muFs: 11.5, x: 10,
        yT1: 22, yT2: 45, tFs: 16.5, yS: 66, sFs: 13,
        yH: 88, hFs: 13.5, yMu: 110, top: 116, rowH: 40,
        yAx: 372, yTk: 388, yF1: 414, yF2: 434, fFs: 12.5, eqX: 10,
        yN1: 456, yN2: 474, nFs: 12, yFoot: 496, footFs: 11.5 }
    : { H: 436, r0: 52, r1: 148, dot: 5.2, zm: 460, sc: 130, bar: 9,
        labX: 12, labFs: 14, vFs: 13, tkFs: 12, muFs: 11.5, x: 12,
        yT1: 26, yT2: 26, tFs: 18, yS: 48, sFs: 13.5,
        yH: 74, hFs: 14, yMu: 96, top: 104, rowH: 36,
        yAx: 336, yTk: 352, yF1: 378, yF2: 378, fFs: 13.5, eqX: 152,
        yN1: 402, yN2: 402, nFs: 12.5, yFoot: 424, footFs: 12 };

  function rx(v) { return L.r0 + v * (L.r1 - L.r0); }
  function ax(v) { return L.zm + v * L.sc; }

  var svg = k.svgBox("GRPO 優勢示意：6 條二元驗證獎勵的組內歸一化");
  svg.setAttribute("role", "group");
  svg.setAttribute("viewBox", "0 0 " + W + " " + L.H);
  svg.setAttribute("aria-label", "GRPO 分組優勢圖：6 條二元驗證獎勵，4 對 2 錯；組均值 " +
    MU.toFixed(3) + "、母體標準差 " + SD.toFixed(3) + "；優勢 " + num(POS) + " 與 " +
    num(NEG) + "。點選或按 Tab 到任一條可看算式。");

  /* ---- headline: real counts plus computed mean and std ---- */
  if (mob) {
    T(L.x, L.yT1, "4 對 2 錯 → μ=" + MU.toFixed(3) + "、σ=" + SD.toFixed(3), L.tFs,
      { fill: INK, "font-weight": 700 });
    T(L.x, L.yT2, "優勢 Â = " + num(POS) + " / " + num(NEG), L.tFs,
      { fill: INK, "font-weight": 700 });
  } else {
    T(L.x, L.yT1, "4 對 2 錯 → μ=" + MU.toFixed(3) + "、σ=" + SD.toFixed(3) +
      "，優勢 Â = " + num(POS) + " / " + num(NEG), L.tFs,
      { fill: INK, "font-weight": 700 });
  }
  T(L.x, L.yS, mob
    ? "同一題 6 條互相比較；baseline 是 μ，無 critic。"
    : "同一題取樣 6 條回答互相比較：baseline 是組均值 μ，不需要 critic。",
    L.sFs, { fill: MUTE });

  /* ---- lane headers: both axis units stated ---- */
  T(L.labX, L.yH, mob ? "驗證器獎勵 r 0/1" : "驗證器獎勵 r（0/1）", L.hFs,
    { fill: INK, "font-weight": 700 });
  T(L.zm, L.yH, "優勢 Â = (r − μ) / σ", L.hFs, { "text-anchor": "middle", fill: BP, "font-weight": 700 });
  T(rx(MU), L.yMu, "μ=" + MU.toFixed(3), L.muFs, { "text-anchor": "middle", fill: BP });

  var top = L.top, bot = L.top + G * L.rowH;

  /* ---- baselines: group mean inside the reward lane, advantage zero ---- */
  svg.appendChild(k.S("line", { x1: rx(MU), y1: top - 4, x2: rx(MU), y2: bot,
    stroke: BP, "stroke-width": 1.2, "stroke-dasharray": "4 3", opacity: 0.85 }));
  svg.appendChild(k.S("line", { x1: L.zm, y1: top - 4, x2: L.zm, y2: L.yAx,
    stroke: INK, "stroke-width": 1.4 }));

  /* ---- one row per sampled answer: reward dot at 0 or 1, advantage bar from zero ---- */
  var rows = [];
  for (i = 0; i < G; i++) {
    var v = R[i], a = ADV[i], mid = top + i * L.rowH + L.rowH / 2;
    var col = v === 1 ? BP : BROWN;

    var hl = k.S("rect", { x: 2, y: mid - L.rowH / 2 + 2, width: W - 4, height: L.rowH - 4,
      fill: BP, opacity: 0 });
    svg.appendChild(hl);

    var lab = T(L.labX, mid + 4.5, "a" + (i + 1), L.labFs, { fill: MUTE, "font-weight": 500 });

    svg.appendChild(k.S("line", { x1: L.r0, y1: mid, x2: L.r1, y2: mid, stroke: RULE, "stroke-width": 1 }));
    var dot = k.S("circle", { cx: rx(v), cy: mid, r: L.dot, stroke: col,
      "stroke-width": v === 1 ? 1 : 1.8, fill: v === 1 ? col : "none" });
    svg.appendChild(dot);

    var bx = ax(a);
    var bar = k.S("rect", { x: Math.min(L.zm, bx), y: mid - L.bar / 2,
      width: Math.max(2, Math.abs(bx - L.zm)), height: L.bar, fill: col, opacity: 0.9 });
    svg.appendChild(bar);

    var val = T(bx + (a > 0 ? 7 : -7), mid + 4.5, num(a), L.vFs,
      { "text-anchor": a > 0 ? "start" : "end", fill: col, "font-weight": 600 });

    rows.push({ hl: hl, lab: lab, dot: dot, bar: bar, val: val, v: v, a: a });
  }

  /* ---- axes on one baseline: verifier reward 0/1, then advantage in σ units ---- */
  svg.appendChild(k.S("line", { x1: L.r0 - 3, y1: L.yAx, x2: L.r1 + 3, y2: L.yAx,
    stroke: RULE, "stroke-width": 1 }));
  svg.appendChild(k.S("line", { x1: ax(-1.5), y1: L.yAx, x2: ax(1.5), y2: L.yAx,
    stroke: INK, "stroke-width": 1, opacity: 0.6 }));

  [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].forEach(function (t) {
    var x = ax(t);
    svg.appendChild(k.S("line", { x1: x, y1: L.yAx - 3, x2: x, y2: L.yAx + 3,
      stroke: RULE, "stroke-width": 1 }));
  });
  [0, 1].forEach(function (t) {
    var x = rx(t);
    svg.appendChild(k.S("line", { x1: x, y1: L.yAx - 3, x2: x, y2: L.yAx + 3,
      stroke: RULE, "stroke-width": 1 }));
    T(x, L.yTk, String(t), L.tkFs, { "text-anchor": "middle", fill: MUTE });
  });
  (mob ? [-1, 0, 1] : [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]).forEach(function (t) {
    T(ax(t), L.yTk, fmtTick(t), L.tkFs, { "text-anchor": "middle", fill: MUTE });
  });

  /* ---- selected row: the formula, with σ in the denominator ---- */
  var f1 = T(L.x, L.yF1, "", L.fFs, { fill: MUTE });
  var f2 = T(L.eqX, L.yF2, "", L.fFs, { "font-weight": 700 });

  /* ---- one pointed annotation: what dividing by σ does ---- */
  if (mob) {
    T(L.x, L.yN1, "÷σ = 1/" + SD.toFixed(3) + " = " + (1 / SD).toFixed(2) +
      "：原始偏差 " + (1 - MU).toFixed(3) + " / " + MU.toFixed(3), L.nFs, { fill: MUTE });
    T(L.x, L.yN2, "→ 優勢 " + Math.abs(POS).toFixed(3) + " / " + Math.abs(NEG).toFixed(3) +
      "（以 σ 計，無單位）", L.nFs, { fill: BP, "font-weight": 600 });
    T(L.x, L.yFoot, "σ 用母體標準差；全對或全錯時 σ=0、優勢全為 0。", L.footFs, { fill: MUTE });
  } else {
    T(L.x, L.yN1, "÷σ = 1/" + SD.toFixed(3) + " = " + (1 / SD).toFixed(2) +
      "：原始偏差 " + (1 - MU).toFixed(3) + " / " + MU.toFixed(3) + " → 優勢 " +
      Math.abs(POS).toFixed(3) + " / " + Math.abs(NEG).toFixed(3) + "（以 σ 計，無單位）",
      L.nFs, { fill: BP, "font-weight": 600 });
    T(L.x, L.yFoot, "σ 為母體標準差（除以 G）；全對或全錯時 σ=0，優勢全為 0，這組沒有梯度。",
      L.footFs, { fill: MUTE });
  }

  k.show(svg);

  /* ---- full-row hit areas: real click target + keyboard ---- */
  for (i = 0; i < G; i++) {
    (function (idx) {
      var mid = top + idx * L.rowH + L.rowH / 2;
      var hit = k.S("rect", { x: 2, y: mid - L.rowH / 2, width: W - 4, height: L.rowH,
        fill: "transparent" });
      hit.style.cursor = "pointer";
      hit.style.pointerEvents = "all";
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-i", idx);
      hit.setAttribute("aria-label", "a" + (idx + 1) + "：驗證器獎勵 " + R[idx] +
        "，優勢 " + num(ADV[idx]) + "；選取可看算式");
      hit.addEventListener("click", function () { SEL = idx; update(); });
      hit.addEventListener("focus", function () { SEL = idx; update(); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          SEL = idx;
          update();
        }
      });
      rows[idx].hit = hit;
      svg.appendChild(hit);
    })(i);
  }

  function update() {
    var n, row, on;
    for (n = 0; n < rows.length; n++) {
      row = rows[n];
      on = n === SEL;
      row.hl.setAttribute("opacity", on ? "0.07" : "0");
      row.lab.style.fill = on ? INK : MUTE;
      row.lab.setAttribute("font-weight", on ? 700 : 500);
      row.dot.setAttribute("r", on ? L.dot + 1.4 : L.dot);
      row.bar.setAttribute("opacity", on ? 1 : 0.88);
      row.bar.style.stroke = on ? INK : "none";
      row.bar.style.strokeWidth = on ? "1.2" : "0";
      row.val.setAttribute("font-weight", on ? 700 : 600);
      if (row.hit) row.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }
    var v = R[SEL], a = ADV[SEL];
    if (mob) {
      f1.textContent = "選 a" + (SEL + 1) + "：r = " + v;
      f2.textContent = "Â = (" + v + " − " + MU.toFixed(3) + ") / " + SD.toFixed(3) +
        " = " + num(a);
    } else {
      f1.textContent = "選中 a" + (SEL + 1) + "：r = " + v + " →";
      f2.textContent = "Â = (" + v + " − " + MU.toFixed(3) + ") / " + SD.toFixed(3) +
        " = " + num(a);
    }
    f2.style.fill = v === 1 ? BP : BROWN;

    k.clearStats();
    k.addStat("G", G);
    k.addStat("對 / 錯", CORR + " / " + (G - CORR));
    k.addStat("μ", MU.toFixed(3));
    k.addStat("σ", SD.toFixed(3));
    k.addStat("選中", "a" + (SEL + 1) + " · " + num(a));
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點或按 Tab 到任一條回答：優勢 = (獎勵 − 組均值) / 組標準差；這是 4 對 2 錯的一組。";
  k.note.textContent = "優勢由這 6 個 0/1 獎勵當場算出（σ 除以 G），不是訓練後的 reward；" +
    "優勢軸的 0 對應 r=μ（組均值），所以答對為正、答錯為負。";

  update();
};
