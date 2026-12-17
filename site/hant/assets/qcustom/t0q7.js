window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t0q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* ------------------------------------------------------------- 引數
     這些常數全部寫進圖裡；每一行的 λ（轉一圈要多少 token）和 Δφ
     （相鄰 token 的相位步進）都由它們算出來，沒有別的外部數值。 */
  var D = 32, PAIRS = D / 2;            /* 示意：d=32 → 16 對維度 */
  var BASE = 10000;                     /* 答案：base 預設 10000 */
  var BASE_NTK = 500000;                /* 答案：NTK-aware 的例子 */
  var S = 32;                           /* 示意：把上下文拉長 32 倍 */
  var SPLIT = PAIRS / 2;                /* YaRN 分段：示意等分 */
  var BLUE = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var LAM0 = [], nn;
  for (nn = 0; nn < PAIRS; nn++) LAM0[nn] = 2 * Math.PI * Math.pow(BASE, 2 * nn / D);

  function lam(st, j) {
    if (st === 0) return LAM0[j];                                     /* 原始 */
    if (st === 1) return LAM0[j] * S;                                 /* PI：全體等比 */
    if (st === 2) return 2 * Math.PI * Math.pow(BASE_NTK, 2 * j / D); /* NTK：改 base */
    return j < SPLIT ? LAM0[j] : LAM0[j] * S;                         /* YaRN：分段 */
  }
  function dphi(l) { return 360 / l; }
  function degfmt(v) { return k.fmt(v, v >= 10 ? 1 : v >= 1 ? 2 : v >= 0.01 ? 3 : 4); }
  function wfmt(v) {
    if (v >= 1e4) return k.fmt(v / 1e4, v >= 1e6 ? 0 : 1) + "萬";
    return k.fmt(v, v < 10 ? 1 : 0);
  }

  var ST = [
    { n: "原始", t: "base=10000" },
    { n: "位置插值 PI", t: "s=32" },
    { n: "NTK-aware", t: "base=500000" },
    { n: "YaRN", t: "分段 + 溫度" }
  ];

  var LO = Math.log(5) / Math.LN10, HI = Math.log(2e6) / Math.LN10;
  var TICKS = [[10, "10"], [100, "100"], [1000, "1000"], [1e4, "1萬"], [1e5, "10萬"], [1e6, "100萬"]];

  var st = 0, sel = 0, mob = window.innerWidth <= 640, lastMob = mob;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點策略，再點或方向鍵選維度對：階梯橫軸 = 轉一圈的 token，鐘面 = 相鄰 token 的相位差。";
  k.note.textContent = "三種擴長在階梯上走法不同：PI 每一行右移同一段；NTK 以最上面一行為支點，越往下拉得越多；YaRN 只拉下半個階梯。鐘面上的點始終落在同一個圓上：旋轉只改相位、不改模長；兩點重合就表示相鄰 token 幾乎同相。";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    return t;
  }

  var CONC = [
    {
      d1: "原始：一套頻率，上面最密、下面最松",
      d2: "i=0 轉一圈 " + wfmt(LAM0[0]) + " token（相鄰 " + degfmt(dphi(LAM0[0])) + "°）；i=15 要 " + wfmt(LAM0[15]) + " token。",
      m1: "原始：同一套頻率，上面密、下面松",
      m2: "i=0 相鄰步進 " + degfmt(dphi(LAM0[0])) + "°，轉一圈 " + wfmt(LAM0[0]) + " token；",
      m3: "i=15 要 " + wfmt(LAM0[15]) + " token 才轉一圈。"
    },
    {
      d1: "PI：每一行右移同樣一段（×" + S + "）",
      d2: "最短波長也被拉到 " + wfmt(lam(1, 0)) + " token：相鄰步進只剩 " + degfmt(dphi(lam(1, 0))) + "°，區域性順序先壞。",
      m1: "PI：整架階梯右移 ×" + S,
      m2: "最短波長 " + wfmt(LAM0[0]) + " → " + wfmt(lam(1, 0)) + " token；",
      m3: "相鄰只剩 " + degfmt(dphi(lam(1, 0))) + "°，m 與 m+1 分不開。"
    },
    {
      d1: "NTK-aware：支點在 i=0，越往下拉得越多",
      d2: "i=0 的步進仍是 " + degfmt(dphi(LAM0[0])) + "°；i=15 從 " + wfmt(LAM0[15]) + " 拉到 " + wfmt(lam(2, PAIRS - 1)) + " token。",
      m1: "NTK：支點在 i=0，越往下拉越多",
      m2: "i=0 步進仍是 " + degfmt(dphi(LAM0[0])) + "°；",
      m3: "i=15 從 " + wfmt(LAM0[15]) + " 拉到 " + wfmt(lam(2, PAIRS - 1)) + " token。"
    },
    {
      d1: "YaRN：前 " + SPLIT + " 對不動，後 " + (PAIRS - SPLIT) + " 對 ×" + S + "，再補溫度",
      d2: "區域性留住；低頻段單獨拉長。頻率變了 logits 會變尖或變平，故按 1/√t 縮放 q、k。",
      m1: "YaRN：上半個階梯不動，下半個 ×" + S,
      m2: "區域性精度留住，低頻段單獨拉長；",
      m3: "另補 1/√t 的 q、k 溫度修正。"
    }
  ];

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 586 : 462;
    var x0 = mob ? 40 : 56, x1 = mob ? 348 : 486;
    var TOP = mob ? 156 : 120;
    var ROWH = mob ? 13.2 : 15.2;
    var AX = TOP + PAIRS * ROWH + 6;
    var cx = mob ? 78 : 600, cy = mob ? 450 : 200, cr = mob ? 34 : 56;

    function X(l) { return x0 + (Math.log(l) / Math.LN10 - LO) / (HI - LO) * (x1 - x0); }

    var svg = k.svgBox("RoPE 頻率階梯：位置插值整體右移，NTK 只拉低頻，YaRN 分段");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");

    /* ---- 標題 ---- */
    if (mob) {
      svg.appendChild(T(12, 24, "頻率階梯：誰被拉長，誰沒動", 16.5, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(12, 44, "每對維度 = 一個鐘；橫軸 = 轉一圈的 token（對數）", 11.5, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(14, 26, "頻率階梯：PI 整體右移，NTK 只拉低頻", 17, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(14, 47, "每對維度 = 一個勻速轉動的鐘；橫軸 = 轉一圈要多少 token（對數刻度）", 12, { fill: "var(--ink-mute)" }));
    }

    /* ---- 策略 chips（點選 / Enter 選擇） ---- */
    var chipRects = [], chipNames = [], chipHits = [];
    var cw = mob ? 166 : 167, chh = mob ? 27 : 28;
    for (var c = 0; c < 4; c++) {
      var cxp = mob ? (c % 2 === 0 ? 12 : 180) : (14 + c * 173);
      var cyp = mob ? (76 + (c < 2 ? 0 : 30)) : 60;
      chipRects[c] = k.S("rect", { x: cxp, y: cyp, width: cw, height: chh, rx: 3, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1 });
      svg.appendChild(chipRects[c]);
      chipNames[c] = T(cxp + cw / 2, cyp + chh / 2 + 4, ST[c].n + " · " + ST[c].t, 11, { "text-anchor": "middle", fill: "var(--ink)", "font-weight": 700 });
      svg.appendChild(chipNames[c]);
      chipHits[c] = k.S("rect", { x: cxp, y: cyp, width: cw, height: chh, fill: "transparent", "pointer-events": "all", cursor: "pointer" });
      chipHits[c].setAttribute("data-strat", c);
      chipHits[c].setAttribute("tabindex", "0");
      chipHits[c].setAttribute("role", "button");
      chipHits[c].setAttribute("aria-label", "切換擴長策略：" + ST[c].n + "（" + ST[c].t + "）");
      chipHits[c].setAttribute("aria-pressed", "false");
      svg.appendChild(chipHits[c]);
    }

    /* ---- 左端表頭與圖例 ---- */
    svg.appendChild(T(6, TOP - 8, mob ? "對 i（0=高頻）" : "維度對 i（0=最高頻）", mob ? 9.5 : 10, { fill: "var(--ink-mute)" }));
    if (mob) {
      svg.appendChild(k.S("circle", { cx: x1 - 92, cy: TOP - 12, r: 3.2, fill: "none", stroke: BROWN, "stroke-width": 1.2 }));
      svg.appendChild(T(x1 - 84, TOP - 8, "原始", 9.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(k.S("circle", { cx: x1 - 46, cy: TOP - 12, r: 3.4, fill: BLUE }));
      svg.appendChild(T(x1 - 38, TOP - 8, "當前", 9.5, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(k.S("circle", { cx: x1 - 92, cy: TOP - 12, r: 3.4, fill: "none", stroke: BROWN, "stroke-width": 1.2 }));
      svg.appendChild(T(x1 - 84, TOP - 8, "原始", 10, { fill: "var(--ink-mute)" }));
      svg.appendChild(k.S("circle", { cx: x1 - 46, cy: TOP - 12, r: 3.6, fill: BLUE }));
      svg.appendChild(T(x1 - 38, TOP - 8, "當前", 10, { fill: "var(--ink-mute)" }));
    }

    /* ---- 對數網格與刻度 ---- */
    for (var t = 0; t < TICKS.length; t++) {
      var tx = X(TICKS[t][0]);
      svg.appendChild(k.S("line", { x1: tx, y1: TOP - 4, x2: tx, y2: AX - 5, stroke: "var(--rule-soft)", "stroke-width": 1, "pointer-events": "none" }));
      svg.appendChild(T(tx, AX + 13, TICKS[t][1], mob ? 9.5 : 10, { "text-anchor": "middle", fill: "var(--ink-mute)" }));
    }
    svg.appendChild(k.S("line", { x1: x0, y1: AX, x2: x1, y2: AX, stroke: "var(--ink-soft)", "stroke-width": 1 }));

    /* ---- 16 行：原始位置（棕圈）→ 當前位置（藍點） ---- */
    var ghosts = [], segs = [], dots = [], rowLabels = [], hits = [], gx = [];
    for (var j = 0; j < PAIRS; j++) {
      var ry = TOP + j * ROWH + ROWH / 2;
      gx[j] = X(LAM0[j]);
      ghosts[j] = k.S("circle", { cx: gx[j], cy: ry, r: mob ? 2.6 : 3.2, fill: "none", stroke: BROWN, "stroke-width": 1.2, "pointer-events": "none" });
      segs[j] = k.S("line", { x1: gx[j], y1: ry, x2: gx[j], y2: ry, stroke: BROWN, "stroke-width": 1, opacity: 0.55, "pointer-events": "none" });
      dots[j] = k.S("circle", { cx: gx[j], cy: ry, r: mob ? 3.4 : 4, fill: BLUE, "pointer-events": "none" });
      svg.appendChild(ghosts[j]);
      svg.appendChild(segs[j]);
      svg.appendChild(dots[j]);

      rowLabels[j] = T(x0 - (mob ? 5 : 9), ry + 3.4, String(j), mob ? 9.5 : 10, { "text-anchor": "end", fill: "var(--ink-mute)" });
      svg.appendChild(rowLabels[j]);

      hits[j] = k.S("rect", {
        x: x0 - (mob ? 12 : 16), y: ry - ROWH / 2,
        width: (x1 - x0) + (mob ? 16 : 22), height: ROWH,
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hits[j].setAttribute("data-pair", j);
      hits[j].setAttribute("tabindex", "0");
      hits[j].setAttribute("role", "button");
      hits[j].setAttribute("aria-pressed", "false");
      svg.appendChild(hits[j]);
    }

    var selFrame = k.S("rect", {
      x: x0 - (mob ? 14 : 20), y: TOP, width: (x1 - x0) + (mob ? 20 : 26), height: ROWH,
      fill: "none", stroke: BROWN, "stroke-width": 1.6, "pointer-events": "none"
    });
    svg.appendChild(selFrame);
    var focusFrame = k.S("rect", {
      x: x0 - (mob ? 14 : 20), y: TOP, width: (x1 - x0) + (mob ? 20 : 26), height: ROWH,
      fill: "none", stroke: "var(--ink)", "stroke-width": 1.2, "stroke-dasharray": "4 3",
      "pointer-events": "none", display: "none"
    });
    svg.appendChild(focusFrame);

    /* ---- 鐘面：選中維度對的相鄰 token 相位 ---- */
    var clockHead = T(cx, mob ? 0 : cy - cr - 34, "", mob ? 11.5 : 12, { "text-anchor": "middle", fill: "var(--ink)", "font-weight": 700 });
    var clockSub = mob ? null : T(cx, cy - cr - 18, "點在圓上：旋轉只改相位，模長不變", 10.5, { "text-anchor": "middle", fill: "var(--ink-mute)" });
    if (mob) {
      clockHead.setAttribute("x", 134);
      clockHead.setAttribute("y", 406);
      clockHead.setAttribute("text-anchor", "start");
    }
    svg.appendChild(clockHead);
    if (clockSub) svg.appendChild(clockSub);

    svg.appendChild(k.S("circle", { cx: cx, cy: cy, r: cr, fill: "none", stroke: "var(--rule-soft)", "stroke-width": 1.2 }));
    for (var m12 = 0; m12 < 12; m12++) {
      var ang = m12 * Math.PI / 6;
      svg.appendChild(k.S("line", {
        x1: cx + (cr - 5) * Math.cos(ang), y1: cy - (cr - 5) * Math.sin(ang),
        x2: cx + cr * Math.cos(ang), y2: cy - cr * Math.sin(ang),
        stroke: "var(--rule-soft)", "stroke-width": 1, "pointer-events": "none"
      }));
    }
    svg.appendChild(k.S("line", { x1: cx, y1: cy, x2: cx + cr, y2: cy, stroke: BLUE, "stroke-width": 1, "stroke-dasharray": "4 3", opacity: 0.5, "pointer-events": "none" }));
    svg.appendChild(k.S("circle", { cx: cx, cy: cy, r: 1.5, fill: "var(--ink-mute)" }));

    var arc = k.S("path", { d: "", fill: "none", stroke: BROWN, "stroke-width": 2, "pointer-events": "none" });
    svg.appendChild(arc);
    var mDot = k.S("circle", { cx: cx + cr, cy: cy, r: mob ? 4.2 : 5, fill: BLUE, "pointer-events": "none" });
    var nDot = k.S("circle", { cx: cx + cr, cy: cy, r: mob ? 3.4 : 4.2, fill: BROWN, "pointer-events": "none" });
    svg.appendChild(mDot);
    svg.appendChild(nDot);

    var mLbl = T(cx + cr + (mob ? 11 : 13), cy + 4, "m", mob ? 11 : 12, { fill: BLUE, "font-weight": 700 });
    var nLbl = T(cx + cr + (mob ? 11 : 13), cy + 4, "m+1", mob ? 11 : 12, { fill: BROWN, "font-weight": 700 });
    svg.appendChild(mLbl);
    svg.appendChild(nLbl);

    var dphiText = mob
      ? T(134, 430, "", 13, { fill: BROWN, "font-weight": 700 })
      : T(cx, cy + cr + 26, "", 13, { "text-anchor": "middle", fill: BROWN, "font-weight": 700 });
    var lamText = T(mob ? 134 : cx, mob ? 450 : cy + cr + 46, "", 11.5, { "text-anchor": mob ? "start" : "middle", fill: "var(--ink)" });
    var ratioText = T(mob ? 134 : cx, mob ? 468 : cy + cr + 64, "", 11.5, { "text-anchor": mob ? "start" : "middle", fill: "var(--ink-mute)" });
    var sameText = T(mob ? 134 : cx, mob ? 486 : cy + cr + 82, "", 10, { "text-anchor": mob ? "start" : "middle", fill: BROWN });
    svg.appendChild(dphiText);
    svg.appendChild(lamText);
    svg.appendChild(ratioText);
    svg.appendChild(sameText);

    var c1 = T(14, mob ? 508 : 402, "", mob ? 12 : 13, { fill: BROWN, "font-weight": 700 });
    var c2 = T(14, mob ? 525 : 422, "", mob ? 10.5 : 11.5, { fill: "var(--ink)" });
    var c3 = mob ? T(14, 541, "", 10.5, { fill: "var(--ink)" }) : null;
    svg.appendChild(c1); svg.appendChild(c2);
    if (c3) svg.appendChild(c3);

    if (mob) {
      svg.appendChild(T(12, 561, "示意：d=32（" + PAIRS + " 對維度）、s=" + S + "；", 9.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(12, 575, "base 10000 / 500000 取自答案；λ 與 Δφ 由此算出。", 9.5, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(14, 444, "示意：d=32（" + PAIRS + " 對維度）、s=" + S + "；base 10000 / 500000 取自答案；λ 與 Δφ 由這些常數算出。", 10, { fill: "var(--ink-mute)" }));
    }

    /* ---------------------------------------------------------- 更新 */
    function arcPath(a) {
      if (a < 0.02) return "";
      var steps = Math.max(2, Math.min(24, Math.ceil(a / 0.1))), pts = [], sI;
      for (sI = 0; sI <= steps; sI++) {
        var ta = a * sI / steps;
        pts.push((cx + cr * Math.cos(ta)) + "," + (cy - cr * Math.sin(ta)));
      }
      return "M" + pts.join(" L");
    }

    function render() {
      var j, c;
      for (j = 0; j < PAIRS; j++) {
        var xc = X(lam(st, j));
        dots[j].setAttribute("cx", xc);
        if (st === 0) {
          ghosts[j].setAttribute("display", "none");
          segs[j].setAttribute("display", "none");
        } else {
          ghosts[j].setAttribute("display", "");
          segs[j].setAttribute("display", "");
          segs[j].setAttribute("x1", gx[j]);
          segs[j].setAttribute("x2", xc);
        }
        var on = j === sel;
        rowLabels[j].style.setProperty("fill", on ? BROWN : "var(--ink-mute)");
        rowLabels[j].setAttribute("font-weight", on ? 700 : 400);
        hits[j].setAttribute("aria-pressed", on ? "true" : "false");
        hits[j].setAttribute("aria-label", "維度對 " + j + "：λ=" + wfmt(lam(st, j)) + " token 一圈，相鄰 token " + degfmt(dphi(lam(st, j))) + "°");
      }
      for (c = 0; c < 4; c++) {
        var onc = c === st;
        chipRects[c].style.setProperty("fill", onc ? BLUE : "var(--bg-surface)");
        chipRects[c].style.setProperty("fill-opacity", onc ? "0.10" : "1");
        chipRects[c].style.setProperty("stroke", onc ? BLUE : "var(--rule-soft)");
        chipHits[c].setAttribute("aria-pressed", onc ? "true" : "false");
      }
      selFrame.setAttribute("y", TOP + sel * ROWH);

      var Ls = lam(st, sel), dd = dphi(Ls), a = dd * Math.PI / 180;
      nDot.setAttribute("cx", cx + cr * Math.cos(a));
      nDot.setAttribute("cy", cy - cr * Math.sin(a));
      arc.setAttribute("d", arcPath(a));
      var off = mob ? 11 : 13;
      nLbl.style.setProperty("visibility", mob && dd < 12 ? "hidden" : "visible");
      if (dd < 12) {
        nLbl.setAttribute("x", cx + cr + off);
        nLbl.setAttribute("y", cy + 20);
        nLbl.setAttribute("text-anchor", "start");
      } else {
        nLbl.setAttribute("x", cx + (cr + off) * Math.cos(a));
        nLbl.setAttribute("y", cy - (cr + off) * Math.sin(a) + 4);
        nLbl.setAttribute("text-anchor", "middle");
      }
      clockHead.textContent = "選中對 i=" + sel + (sel === 0 ? "（最高頻）" : sel === PAIRS - 1 ? "（最低頻）" : "");
      dphiText.textContent = "Δφ = " + degfmt(dd) + "°";
      lamText.textContent = "λ = " + wfmt(Ls) + " token / 圈";
      var ratio = Ls / LAM0[sel];
      ratioText.textContent = "相對原始 " + (Math.abs(ratio - 1) < 1e-9 ? "×1.00（沒動）" : "×" + k.fmt(ratio, ratio >= 100 ? 0 : 1));
      sameText.textContent = dd < 12 ? "m 與 m+1 幾乎同相" : "";
      var cc = CONC[st];
      c1.textContent = mob ? cc.m1 : cc.d1;
      c2.textContent = mob ? cc.m2 : cc.d2;
      if (c3) c3.textContent = cc.m3;

      svg.setAttribute("aria-label", "RoPE 頻率階梯（" + ST[st].n + "）：第 " + sel + " 對維度 λ=" + wfmt(Ls) + " token，相鄰步進 " + degfmt(dd) + "°");

      k.clearStats();
      k.addStat("維度對", "i=" + sel + " · λ=" + wfmt(Ls) + " tok");
      k.addStat("相鄰步進", degfmt(dd) + "°");
      k.addStat("相對原始", Math.abs(ratio - 1) < 1e-9 ? "×1.00" : "×" + k.fmt(ratio, ratio >= 100 ? 0 : 1));
      k.addStat("最短波長", wfmt(lam(st, 0)) + " tok");
    }

    /* 焦點框跟隨真正持有焦點的行；blur 後延遲一幀再判斷，避免舊行的
       blur 把新行的框抹掉。 */
    function paintFocus() {
      var el = document.activeElement, idx = -1, q;
      for (q = 0; q < PAIRS; q++) if (hits[q] === el) idx = q;
      if (idx >= 0) {
        focusFrame.setAttribute("y", TOP + idx * ROWH);
        focusFrame.setAttribute("display", "");
      } else {
        focusFrame.setAttribute("display", "none");
      }
    }

    /* ---------------------------------------------------------- 互動 */
    function setStrat(n) {
      if (n < 0 || n > 3) return;
      st = n;
      render();
    }
    function selPair(n, focus) {
      n = Math.max(0, Math.min(PAIRS - 1, n));
      if (n === sel) return;
      sel = n;
      render();
      if (focus) hits[n].focus();
    }
    for (var b = 0; b < 4; b++) {
      chipHits[b].addEventListener("click", (function (n) { return function () { setStrat(n); }; })(b));
      chipHits[b].addEventListener("keydown", (function (n) {
        return function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); setStrat(n); }
          else if (e.key === "ArrowRight") { e.preventDefault(); setStrat(Math.min(3, n + 1)); chipHits[Math.min(3, n + 1)].focus(); }
          else if (e.key === "ArrowLeft") { e.preventDefault(); setStrat(Math.max(0, n - 1)); chipHits[Math.max(0, n - 1)].focus(); }
        };
      })(b));
    }
    for (var h = 0; h < PAIRS; h++) {
      hits[h].addEventListener("click", (function (n) { return function () { selPair(n, false); }; })(h));
      hits[h].addEventListener("keydown", (function (n) {
        return function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); selPair(n, false); }
          else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); selPair(Math.min(PAIRS - 1, n + 1), true); }
          else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); selPair(Math.max(0, n - 1), true); }
          else if (e.key === "Home") { e.preventDefault(); selPair(0, true); }
          else if (e.key === "End") { e.preventDefault(); selPair(PAIRS - 1, true); }
        };
      })(h));
      hits[h].addEventListener("focus", paintFocus);
      hits[h].addEventListener("blur", function () { window.requestAnimationFrame(paintFocus); });
    }

    k.show(svg);
    render();
  }

  draw();

  function relayout() {
    var now = window.innerWidth <= 640;
    if (now !== lastMob) { lastMob = now; draw(); }
  }
  window.addEventListener("resize", relayout);
  if (window.ResizeObserver) new window.ResizeObserver(relayout).observe(k.stage);
};
