/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 2D representation-drift vs domain-fit trajectory plane with 4 toggleable mitigations
 *   grounded strictly in knowledge/full/t4.json["t4q6"] (遺忘機制 / 通用回放 / KL與LoRA / 探針評估).
 * - Multi-select toggle model (16 combinations): schematic constants explicitly labeled (示意),
 *   recomputing drift radius r, domain fit x, and retention band live from toggled mitigations.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  // Disclosed schematic geometry constants (示意, normalized to bare full-FT = 1.00 drift)
  var STATE = { lr: false, replay: true, kl: false, lora: false };
  var TOGGLES = [
    { key: "lr", name: "小 LR + 少步數", mobName: "小LR少步", fitMul: 0.78, driftMul: 0.56, note: "縮短總更新量" },
    { key: "replay", name: "10% 通用回放", mobName: "10%回放", fitMul: 0.94, driftMul: 0.58, note: "保留預訓練錨點" },
    { key: "kl", name: "參考模型 KL 正則", mobName: "KL正則", fitMul: 0.92, driftMul: 0.66, note: "顯式限偏離" },
    { key: "lora", name: "LoRA 低秩約束", mobName: "LoRA低秩", fitMul: 0.90, driftMul: 0.72, note: "限制漂移子空間" }
  ];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選開關任意組合緩解手段，觀察引數軌跡怎樣從崩塌區拉回通用保留區（示意）。";

  function compute() {
    var fit = 0.92, drift = 0.94, count = 0;
    TOGGLES.forEach(function (t) {
      if (STATE[t.key]) {
        count++;
        fit *= t.fitMul;
        drift *= t.driftMul;
      }
    });
    var band = drift <= 0.36 ? "基本保留" : (drift <= 0.66 ? "明顯退化" : "格式與語種崩塌");
    return { fit: fit, drift: drift, count: count, band: band };
  }

  function draw(focusKey) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 540 : 454;
    var res = compute();
    var ok = res.drift <= 0.36;
    var warn = res.drift > 0.66;

    var svg = k.svgBox("災難性遺忘：表徵漂移軌跡與緩解組合（示意）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "微調錶徵漂移與四項抗遺忘策略互動組合圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "微調漂移軌跡與抗遺忘組合（示意）" : "災難性遺忘：表徵漂移軌跡與緩解策略多選組合（示意）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "可多選疊加 4 項緩解，即時重算終點" : "歸一化標尺（裸全量微調漂移 = 0.94 示意）；點選任意組合疊加抗遺忘約束", 11.5, { fill: MUTE }));

    // 4 toggle switches (mobile 2x2, desktop 1x4)
    var btnH = 34, gap = 8;
    TOGGLES.forEach(function (t, idx) {
      var bx, by, bw;
      if (mob) {
        var r = Math.floor(idx / 2), c = idx % 2;
        bw = (W - padX * 2 - gap) / 2;
        bx = padX + c * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 3) / 4;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var on = STATE[t.key];
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: on ? BP : BG, stroke: on ? BP : RULE, "stroke-width": on ? 1.8 : 1.2
      }));
      svg.appendChild(T(bx + bw / 2, by + 21, (on ? "✓ " : "+ ") + (mob ? t.mobName : t.name), 11.5, {
        "text-anchor": "middle", "font-weight": on ? 700 : 500, fill: on ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-key": t.key,
        "aria-pressed": on ? "true" : "false",
        "aria-label": t.name + "（" + t.note + "），當前" + (on ? "已啟用" : "未啟用")
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { STATE[t.key] = !STATE[t.key]; draw(t.key); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); STATE[t.key] = !STATE[t.key]; draw(t.key); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          var nk = TOGGLES[(idx + 1) % TOGGLES.length].key;
          STATE[nk] = !STATE[nk];
          draw(nk);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          var pk = TOGGLES[(idx + TOGGLES.length - 1) % TOGGLES.length].key;
          STATE[pk] = !STATE[pk];
          draw(pk);
        }
      });
      svg.appendChild(hit);
    });

    // Plot area: X = 領域任務擬合進度 (0 -> 1), Y = 通用表徵漂移距離 (0 -> 1, upward = worse)
    var pY = mob ? 136 : 102;
    var pH = mob ? 270 : 262;
    var pW = W - padX * 2;
    svg.appendChild(k.S("rect", { x: padX, y: pY, width: pW, height: pH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var cL = padX + (mob ? 50 : 72), cR = W - padX - (mob ? 18 : 28);
    var cT = pY + 26, cB = pY + pH - 36;
    var cW = cR - cL, cH = cB - cT;
    function px(v) { return cL + v * cW; }
    function py(v) { return cB - v * cH; }

    // Horizontal retention zone bands (grounded in drift thresholds 0.36 / 0.66)
    svg.appendChild(k.S("rect", { x: cL, y: py(1.0), width: cW, height: py(0.66) - py(1.0), fill: "var(--svg-tint-brown)" }));
    svg.appendChild(k.S("rect", { x: cL, y: py(0.66), width: cW, height: py(0.36) - py(0.66), fill: "var(--svg-tint-brown)" }));
    svg.appendChild(k.S("rect", { x: cL, y: py(0.36), width: cW, height: py(0.0) - py(0.36), fill: "var(--svg-tint-blue)" }));

    // Threshold lines & right-aligned zone labels
    [0.36, 0.66].forEach(function (th) {
      svg.appendChild(k.S("line", { x1: cL, y1: py(th), x2: cR, y2: py(th), stroke: BROWN, "stroke-width": 1, "stroke-dasharray": "4,3", "stroke-opacity": 0.65 }));
    });
    svg.appendChild(T(cL + 8, py(0.84), "格式/語種崩塌區", 11.5, { fill: BROWN, "font-weight": 600 }));
    svg.appendChild(T(cL + 8, py(0.51), "明顯退化區", 11.5, { fill: MUTE }));
    svg.appendChild(T(cL + 8, py(0.16), "通用能力基本保留區", 11.5, { fill: BP, "font-weight": 600 }));

    // Axes & ticks
    svg.appendChild(k.S("line", { x1: cL, y1: cT, x2: cL, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    svg.appendChild(k.S("line", { x1: cL, y1: cB, x2: cR, y2: cB, stroke: INK, "stroke-width": 1.3 }));
    [0, 0.5, 1.0].forEach(function (v) {
      svg.appendChild(T(cL - 6, py(v) + 4, v.toFixed(1), 11.5, { "text-anchor": "end", fill: MUTE }));
      svg.appendChild(T(px(v), cB + 16, Math.round(v * 100) + "%", 11.5, { "text-anchor": v === 0 ? "start" : (v === 1 ? "end" : "middle"), fill: MUTE }));
    });
    svg.appendChild(T(cL + 6, cT - 7, "通用表徵漂移（示意）", 11.5, { fill: INK, "font-weight": 600 }));
    svg.appendChild(T(cL + cW / 2, cB + 31, "目標領域擬合進度（示意）", 11.5, { "text-anchor": "middle", fill: INK }));

    // Ghost baseline curve: Bare Full FT (0,0) -> (0.92, 0.94)
    var barePath = "M " + px(0) + " " + py(0) + " Q " + px(0.45) + " " + py(0.65) + " " + px(0.92) + " " + py(0.94);
    svg.appendChild(k.S("path", { d: barePath, fill: "none", stroke: MUTE, "stroke-width": 1.6, "stroke-dasharray": "5,4" }));
    svg.appendChild(k.S("circle", { cx: px(0.92), cy: py(0.94), r: 4, fill: MUTE }));
    svg.appendChild(T(px(0.92) - 8, py(0.94) + 15, "裸全量終點", 11.5, { "text-anchor": "end", fill: MUTE }));

    // Active trajectory curve
    var actCol = warn ? BROWN : BP;
    var actPath = "M " + px(0) + " " + py(0) + " Q " + px(res.fit * 0.55) + " " + py(res.drift * 0.58) + " " + px(res.fit) + " " + py(res.drift);
    svg.appendChild(k.S("path", { d: actPath, fill: "none", stroke: actCol, "stroke-width": 3 }));
    svg.appendChild(k.S("circle", { cx: px(0), cy: py(0), r: 4.5, fill: INK }));
    svg.appendChild(k.S("circle", { cx: px(res.fit), cy: py(res.drift), r: 6.5, fill: BG, stroke: actCol, "stroke-width": 2.6 }));

    // Callout near endpoint
    var epX = px(res.fit), epY = py(res.drift);
    var labLeft = epX > cL + cW * 0.55;
    svg.appendChild(T(labLeft ? epX - 10 : epX + 10, epY - 10, "當前終點(" + res.drift.toFixed(2) + ")", 11.5, {
      "text-anchor": labLeft ? "end" : "start", "font-weight": 700, fill: actCol
    }));

    // Bottom takeaway
    var botY = pY + pH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: pW, height: botH, rx: 7, fill: warn ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)", stroke: warn ? BROWN : BP, "stroke-width": 1.1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, "決定遺忘的是有效學習率與總更新量，", 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, "LoRA 並非免疫；需多能力生成探針監測。", 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, "核心結論：決定遺忘的是有效學習率與總更新量，而非方法名稱；LoRA r 大步多同樣會忘。", 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 48, "工程監測：用固定生成式探針（通用/程式碼/數學/多語）前後對比，不要只看困惑度。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("表徵漂移（示意）", res.drift.toFixed(2) + " / 裸跑 0.94（降 " + Math.round((1 - res.drift / 0.94) * 100) + "%）");
    k.addStat("能力保留區", res.band);
    k.addStat("領域擬合 / 已啟策略", Math.round(res.fit * 100) + "% · " + res.count + " / 4 項");
    k.note.textContent = "點選任意多個策略開關：觀察單開 LoRA 仍可能退化，而「小 LR + 10% 通用回放」等組合如何將漂移壓入保留區。";

    if (focusKey) {
      var el = svg.querySelector('[data-key="' + focusKey + '"]');
      if (el) el.focus();
    }
  }

  draw(null);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(null); }
  });
};
