/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Exact live softmax(z / T) temperature softening for knowledge distillation
 *   grounded strictly in knowledge/full/t4.json["t4q11"].
 * - Disclosed 5-class teacher logits z = [4.0, 2.2, 1.5, -0.5, -1.2]; every bar height,
 *   dark-knowledge mass (near-miss classes), tail-noise mass, and Shannon entropy H(p) is computed live.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q11"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var CLASSES = [
    { name: "正确类", mobName: "正确", z: 4.0, role: "top" },
    { name: "近义类 A", mobName: "近义A", z: 2.2, role: "dark" },
    { name: "近义类 B", mobName: "近义B", z: 1.5, role: "dark" },
    { name: "远尾类 1", mobName: "远尾1", z: -0.5, role: "tail" },
    { name: "远尾类 2", mobName: "远尾2", z: -1.2, role: "tail" }
  ];

  var TEMPS = [
    { T: 1.0, tag: "偏硬（近 SFT）", mobTag: "T=1" },
    { T: 2.0, tag: "中等（暴露暗知识）", mobTag: "T=2" },
    { T: 3.0, tag: "偏软（小模型常用）", mobTag: "T=3" },
    { T: 6.0, tag: "过高（放大噪声）", mobTag: "T=6" }
  ];

  function describeTemp(Tval, sm) {
    var topP = (sm.top * 100).toFixed(1) + "%";
    var darkP = (sm.dark * 100).toFixed(1) + "%";
    var tailP = (sm.tail * 100).toFixed(1) + "%";
    if (Tval <= 1.0) {
      return {
        d: "T=1.0 接近硬标签：正确类占 " + topP + "，近义暗知识仅 " + darkP + "，接近只学采样答案的序列蒸馏。",
        m: ["正确类占 " + topP + "，近义暗知识仅 " + darkP + "，", "分布偏尖，接近序列 SFT。"]
      };
    }
    if (Tval <= 2.0) {
      return {
        d: "T=2.0 适中软化：近义类 A/B 升至 " + darkP + " 暴露类间相似性，远尾噪声仅 " + tailP + "，配合硬标签兜底最稳。",
        m: ["近义暗知识升至 " + darkP + " 暴露相似性，", "远尾噪声仅 " + tailP + "，最稳的折中区。"]
      };
    }
    if (Tval <= 3.0) {
      return {
        d: "T=3.0 进一步摊平：近义暗知识达 " + darkP + "，远尾升至 " + tailP + "；适合较小容量学生，或改用 top-k logits 避尾噪。",
        m: ["近义暗知识 " + darkP + "，远尾升至 " + tailP + "；", "可用 top-k logits 避开远尾噪声。"]
      };
    }
    return {
      d: "T=6.0 过度平坦：远尾噪声涨至 " + tailP + "（逼近均匀线 20%），学生学进去的是教师的不确定性与长尾噪声。",
      m: ["远尾噪声飙至 " + tailP + " 趋近均匀，", "学生学进去的是教师不确定性噪声。"]
    };
  }

  function softmax(T) {
    var maxV = -Infinity, i;
    for (i = 0; i < CLASSES.length; i++) {
      var sc = CLASSES[i].z / T;
      if (sc > maxV) maxV = sc;
    }
    var exps = [], sum = 0;
    for (i = 0; i < CLASSES.length; i++) {
      var e = Math.exp(CLASSES[i].z / T - maxV);
      exps.push(e);
      sum += e;
    }
    var probs = exps.map(function (e) { return e / sum; });
    var ent = 0;
    for (i = 0; i < probs.length; i++) {
      if (probs[i] > 1e-12) ent -= probs[i] * Math.log(probs[i]);
    }
    return {
      probs: probs,
      top: probs[0],
      dark: probs[1] + probs[2],
      tail: probs[3] + probs[4],
      ent: ent,
      effK: Math.exp(ent)
    };
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default T = 2.0 (sweet spot)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点温度 T 档位（或 Tab 后按方向键）：观察 softmax(z/T) 如何在暴露近义“暗知识”与放大远尾噪声之间权衡。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 496 : 444;
    var x0 = mob ? 46 : 68;
    var x1 = mob ? 344 : 684;
    var y0 = mob ? 148 : 134;
    var y1 = mob ? 332 : 316;

    function Y(p) { return y1 - (p / 1.0) * (y1 - y0); }

    svg = k.svgBox("知识蒸馏软标签 softmax(z/T)：中等温度暴露暗知识，高温放大远尾噪声");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "蒸馏软标签概率分布柱状图：给定 5 类教师 logits [4.0, 2.2, 1.5, -0.5, -1.2]，切换温度 T=1、2、3、6 查看近义暗知识与远尾噪声占比。");

    if (mob) {
      T(12, 24, "蒸馏温度 T 的双刃剑：", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 46, "抬起近义暗知识，过高放大尾噪", 16.5, { fill: INK, "font-weight": 700 });
      T(12, 68, "固定教师 logits [4.0, 2.2, 1.5, −0.5, −1.2]；选 T", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "蒸馏温度 T 的双刃剑：适度软化暴露暗知识，过高把长尾填成噪声", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "固定 5 类演示教师 logits z = [4.0, 2.2, 1.5, −0.5, −1.2]；点温度档位实时重算 softmax(z/T)", 12.5, { fill: MUTE });
    }

    els = { chips: [], bars: [], vals: [], dynG: null, read: [], Y: Y, x0: x0, x1: x1, y0: y0, y1: y1 };

    /* 4 temperature chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 3) / 4;

    for (var i = 0; i < TEMPS.length; i++) {
      var tm = TEMPS[i];
      var sm = softmax(tm.T);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, "T = " + tm.T.toFixed(1), mob ? 12.5 : 13, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34,
        mob ? ("暗" + (sm.dark * 100).toFixed(0) + "% 尾" + (sm.tail * 100).toFixed(0) + "%")
            : ("暗知识 " + (sm.dark * 100).toFixed(0) + "% · 尾 " + (sm.tail * 100).toFixed(0) + "%"),
        11.5, { "text-anchor": "middle", fill: MUTE });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-temp", String(tm.T));
      hit.setAttribute("aria-label",
        "温度 T=" + tm.T.toFixed(1) + "（" + tm.tag + "）：近义暗知识 " + (sm.dark * 100).toFixed(1) + "%，远尾噪声 " + (sm.tail * 100).toFixed(1) + "%");

      (function (idx, rEl) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          rEl.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { rEl.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault(); select(Math.min(TEMPS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(TEMPS.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Y grid & ticks (0..100%) */
    var yTicks = [0, 0.25, 0.5, 0.75, 1.0];
    for (var yi = 0; yi < yTicks.length; yi++) {
      var yv = yTicks[yi];
      var yy = Y(yv);
      LN(x0, yy, x1, yy, { stroke: yv === 0 ? INK : RULE, "stroke-width": yv === 0 ? 1.3 : 1 });
      T(x0 - 8, yy + 4, Math.round(yv * 100) + "%", 11.5, { "text-anchor": "end", fill: MUTE });
    }
    T(x0, y0 - 8, "教师软标签概率 p_i", 11.5, { fill: MUTE });
    LN(x0, y0, x0, y1, { stroke: INK, "stroke-width": 1.2 });

    /* Uniform baseline reference line (1/5 = 20%); label sits in open upper-right sky */
    LN(x0, Y(0.2), x1, Y(0.2), { stroke: MUTE, "stroke-width": 1, "stroke-dasharray": "4 3", opacity: 0.75 });
    T(x1 - 2, y0 + 14, "虚线：均匀基线 20%", 11.5, { "text-anchor": "end", fill: MUTE });

    /* 5 class bars */
    var nC = CLASSES.length;
    var slotW = (x1 - x0) / nC;
    var barW = Math.min(mob ? 38 : 74, slotW * 0.58);
    els.centers = [];

    for (var ci = 0; ci < nC; ci++) {
      var cl = CLASSES[ci];
      var bxC = x0 + (ci + 0.5) * slotW;
      els.centers.push(bxC);
      var bCol = cl.role === "top" ? INK : (cl.role === "dark" ? BP : BROWN);
      var bar = R(bxC - barW / 2, y1, barW, 1, {
        fill: bCol, opacity: cl.role === "top" ? 0.72 : 0.85, rx: 2, "pointer-events": "none"
      });
      var val = T(bxC, y1 - 6, "", 11.5, { "text-anchor": "middle", fill: bCol, "font-weight": 700 });
      T(bxC, y1 + 17, mob ? cl.mobName : cl.name, 11.5, {
        "text-anchor": "middle", fill: cl.role === "dark" ? BP : INK, "font-weight": 600
      });
      T(bxC, y1 + 33, "z=" + (cl.z > 0 ? "+" : "") + cl.z.toFixed(1), 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
      els.bars.push(bar);
      els.vals.push(val);
    }

    /* Dynamic pointed annotation group */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Bottom readout */
    var rY = y1 + (mob ? 58 : 56);
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: INK, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "信息量：logit > 推理链 > 序列；无 logits 只能做后两种。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "路径对比：信息量 logit 蒸馏 > 推理链蒸馏 > 序列蒸馏；黑盒 API 拿不到 logits，只能补轨迹质量与 on-policy 纠错。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(TEMPS.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var tm = TEMPS[sel];
    var sm = softmax(tm.T);
    var isHot = tm.T >= 6.0;
    var Y = els.Y, y0 = els.y0, y1 = els.y1;

    for (var i = 0; i < TEMPS.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var hotI = TEMPS[i].T >= 6.0;
      var col = on ? (hotI ? RED : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (hotI ? "rgba(176,52,77,.08)" : "rgba(53,83,255,.08)") : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    for (var ci = 0; ci < CLASSES.length; ci++) {
      var p = sm.probs[ci];
      var topY = Y(p);
      var h = Math.max(2, y1 - topY);
      els.bars[ci].setAttribute("y", topY.toFixed(1));
      els.bars[ci].setAttribute("height", h.toFixed(1));
      if (CLASSES[ci].role === "tail") {
        els.bars[ci].style.fill = isHot ? RED : BROWN;
        els.vals[ci].style.fill = isHot ? RED : BROWN;
      }
      els.vals[ci].textContent = (p * 100).toFixed(1) + "%";
      els.vals[ci].setAttribute("y", Math.max(y0 + 12, topY - 6).toFixed(1));
    }

    /* One pointed annotation bracket over either dark-knowledge pair (classes 1..2) or tail-noise pair (classes 3..4) */
    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;
    var bA = isHot ? 3 : 1;
    var bB = isHot ? 4 : 2;
    var bx0 = els.centers[bA] - (mob ? 16 : 32);
    var bx1 = els.centers[bB] + (mob ? 16 : 32);
    var peakP = Math.max(sm.probs[bA], sm.probs[bB]);
    var brY = Math.max(y0 + 26, Y(peakP) - 28);
    var aCol = isHot ? RED : BP;

    dg.appendChild(k.S("line", { x1: bx0, y1: brY, x2: bx1, y2: brY, stroke: aCol, "stroke-width": 1.4 }));
    dg.appendChild(k.S("line", { x1: bx0, y1: brY, x2: bx0, y2: brY + 6, stroke: aCol, "stroke-width": 1.3 }));
    dg.appendChild(k.S("line", { x1: bx1, y1: brY, x2: bx1, y2: brY + 6, stroke: aCol, "stroke-width": 1.3 }));

    var annLabel = isHot
      ? ("远尾噪声 " + (sm.tail * 100).toFixed(1) + "%（偏高）")
      : ("近义暗知识 " + (sm.dark * 100).toFixed(1) + "%");
    var midX = (bx0 + bx1) / 2;
    var anchor = isHot && mob ? "end" : "middle";
    var tx = isHot && mob ? (els.x1 - 2) : midX;
    var t = k.text(tx, brY - 6, annLabel, { "text-anchor": anchor, fill: aCol, "font-weight": 700 });
    t.style.setProperty("font-size", (mob ? 11.5 : 12.5) + "px", "important");
    t.style.pointerEvents = "none";
    dg.appendChild(t);

    var desc = describeTemp(tm.T, sm);
    if (mob) {
      els.read[0].textContent = "T=" + tm.T.toFixed(1) + "（" + tm.tag + "）· 有效类数 " + sm.effK.toFixed(2);
      els.read[0].style.fill = isHot ? RED : BP;
      els.read[1].textContent = desc.m[0];
      els.read[2].textContent = desc.m[1];
    } else {
      els.read[0].textContent =
        "T = " + tm.T.toFixed(1) + "（" + tm.tag + "）：正确类 " + (sm.top * 100).toFixed(1) +
        "% · 近义暗知识 " + (sm.dark * 100).toFixed(1) + "% · 远尾噪声 " + (sm.tail * 100).toFixed(1) + "%";
      els.read[0].style.fill = isHot ? RED : BP;
      els.read[1].textContent = desc.d;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("温度 T", tm.T.toFixed(1));
    k.addStat("近义暗知识（类 2+3）", (sm.dark * 100).toFixed(1) + "%");
    k.addStat("远尾噪声（类 4+5）", (sm.tail * 100).toFixed(1) + "%");
    k.addStat("分布熵 H / 有效类数", sm.ent.toFixed(2) + " nats · " + sm.effK.toFixed(2) + " / 5");
  }

  k.note.textContent = "柱高由演示 logits z = [4.0, 2.2, 1.5, −0.5, −1.2] 经 softmax(z/T) 精确算出；实际蒸馏常配中等温度 + 硬标签损失兜底，并先保证教师轨迹覆盖与正确性。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var now = window.innerWidth <= 640;
      if (now !== mob) draw();
    }, 120);
  });
};
