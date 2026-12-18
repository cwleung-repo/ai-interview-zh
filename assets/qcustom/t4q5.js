window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t4q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  var MODES = ["全量", "LoRA", "Prefix", "Prompt"];
  var TITLES = [
    "全量：6 個 W 全可訓，沒有旁路",
    "LoRA：6 個 W 凍結，只訓 A/B 旁路",
    "Prefix：6 個 W 凍結，只加 ×32 層前綴",
    "Prompt：6 個 W 凍結，只加 1 段軟提示"
  ];
  var LINES = [
    "6 個 W 全藍＝可訓；沒有旁路、沒有前綴。",
    "W 全凍結；A/B 旁路加到 W 的輸出（每個 W 一組）。",
    "W 全凍結；每層 K/V 左端各插 1 組前綴，共 ×32 層。",
    "W 全凍結；只在輸入前加 1 段軟提示。"
  ];
  var EXTRA = ["無（W 全訓）", "A/B 低秩旁路", "K/V 前綴（×32 層）", "輸入軟提示"];
  var ARIA = [
    "全量微調模式：6 個 W 全部可訓練",
    "LoRA 模式：W 凍結，只訓練 A/B 旁路",
    "Prefix 模式：W 凍結，每層 K/V 加前綴",
    "Prompt 模式：W 凍結，只加輸入軟提示"
  ];
  var sel = 1, needFocus = false;
  var D = 4096, RANK = 8;
  var pct = (2 * RANK / D * 100).toFixed(2); // 2dr / d^2 = 0.39% (illustrative)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點方法或按 Tab＋Enter：同一副層骨架，四種微調只把可訓參數放在不同位置；藍＝可訓練，灰＝凍結。";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }
  function R(x, y, w, h, a) {
    var o = {}, key;
    for (key in a || {}) if (a.hasOwnProperty(key)) o[key] = a[key];
    o.x = x; o.y = y; o.width = w; o.height = h;
    return k.S("rect", o);
  }
  function line(svg, x1, y1, x2, y2, color, w) {
    svg.appendChild(k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color, "stroke-width": w || 1.3 }));
  }
  function arrow(svg, x1, y1, x2, y2, color) {
    line(svg, x1, y1, x2 - 5, y2, color, 1.3);
    svg.appendChild(k.S("polygon", {
      points: x2 + "," + y2 + " " + (x2 - 6) + "," + (y2 - 3.4) + " " + (x2 - 6) + "," + (y2 + 3.4),
      fill: color, stroke: "none"
    }));
  }
  function block(svg, x, y, w, h, name, train, size) {
    svg.appendChild(R(x, y, w, h, {
      fill: train ? "var(--blueprint)" : "var(--bg-surface)",
      stroke: train ? "var(--blueprint)" : "var(--ink-mute)",
      "stroke-width": train ? 1 : 1.4, opacity: train ? 0.92 : 1
    }));
    svg.appendChild(T(x + w / 2, y + h / 2 + size * 0.35, name, size, {
      "text-anchor": "middle", "font-weight": 600, fill: train ? "#fff" : "var(--ink)"
    }));
  }

  function draw() {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720, H = mob ? 540 : 440;
    var svg = k.svgBox("四種微調在同一層 Transformer 的參數位置：全量、LoRA、Prefix、Prompt");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "同一層 Transformer 的參數位置圖；點上方方法或按 Tab＋Enter 切換");
    var fstyle = k.S("style", {});
    fstyle.textContent = "g[data-mode]:focus .focusring{opacity:1;}";
    svg.appendChild(fstyle);

    var FRX = mob ? 12 : 16, FRY = mob ? 130 : 108, FRW = mob ? 336 : 688, FRH = mob ? 382 : 304;
    var BX = mob ? 88 : 100, BW = mob ? 110 : 76, GAP = mob ? 8 : 10;
    var BH = mob ? 54 : 58, ROW1 = mob ? 182 : 160;
    var BLK = mob ? 14 : 13, TXT = mob ? 12 : 11.5;
    var train = sel === 0;

    svg.appendChild(R(FRX, FRY, FRW, FRH, { fill: "none", stroke: "var(--rule-soft)", "stroke-width": 1.2 }));
    svg.appendChild(T(mob ? 24 : 30, mob ? 147 : 126, "一層 Transformer", TXT, { fill: "var(--ink-mute)" }));
    svg.appendChild(T(FRX + FRW - 12, mob ? 147 : 126, "×32 層（示意）", TXT, {
      "text-anchor": "end", fill: "var(--ink-mute)"
    }));

    // Title and hint
    svg.appendChild(T(mob ? 12 : 16, mob ? 27 : 30, TITLES[sel], mob ? 16 : 18, { "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(T(mob ? 12 : 16, mob ? 48 : 52,
      mob ? "點方法或 Tab＋Enter；藍＝可訓，灰＝凍結" : "點方法或按 Tab＋Enter 切換；藍＝可訓練，灰＝凍結（W 不動）",
      TXT, { fill: "var(--ink-mute)" }));

    // Mode tabs
    for (var i = 0; i < 4; i++) {
      var on = i === sel;
      var tx = mob ? 12 + (i % 2) * 172 : 16 + i * 172;
      var ty = mob ? 58 + Math.floor(i / 2) * 36 : 64;
      var tw = 164, th = mob ? 30 : 32;
      var g = k.S("g", {
        "data-mode": i, tabindex: 0, role: "button", cursor: "pointer",
        "aria-label": ARIA[i], "aria-pressed": on ? "true" : "false"
      });
      g.appendChild(R(tx, ty, tw, th, {
        fill: on ? "var(--blueprint)" : "var(--bg)",
        stroke: on ? "var(--blueprint)" : "var(--rule-soft)", "stroke-width": 1
      }));
      g.appendChild(T(tx + tw / 2, ty + th / 2 + (mob ? 12 : 13) * 0.35, MODES[i], mob ? 12 : 13, {
        "text-anchor": "middle", "font-weight": on ? 700 : 500,
        fill: on ? "#fff" : "var(--ink)", "pointer-events": "none"
      }));
      var ring = R(tx - 2, ty - 2, tw + 4, th + 4, {
        fill: "none", stroke: "var(--ink)", "stroke-width": 1.5, opacity: 0, "pointer-events": "none"
      });
      ring.setAttribute("class", "focusring");
      g.appendChild(ring);
      (function (gg, rg) {
        gg.addEventListener("focus", function () { rg.setAttribute("opacity", "1"); });
        gg.addEventListener("blur", function () { rg.setAttribute("opacity", "0"); });
      })(g, ring);
      svg.appendChild(g);
    }

    // Layer skeleton labels
    svg.appendChild(T(BX, mob ? 168 : 148, "Attention 子層", mob ? 12.5 : 13, { "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(T(BX, mob ? 412 : 306, "MLP 子層", mob ? 13 : 13, { "font-weight": 700, fill: "var(--ink)" }));

    // Input: soft-prompt strip (prompt mode), x rail and arrow
    if (sel === 3) {
      svg.appendChild(R(mob ? 16 : 30, mob ? 182 : 160, 14, mob ? 54 : 58, { fill: "var(--blueprint)", opacity: 0.92 }));
      svg.appendChild(T(mob ? 16 : 30, mob ? 171 : 151, "軟提示", mob ? 12 : 11.5, { fill: "var(--blueprint)", "font-weight": 700 }));
    } else {
      svg.appendChild(T(mob ? 16 : 24, mob ? 196 : 176, "x", mob ? 12 : 12, { fill: "var(--ink)" }));
    }
    var ay = mob ? 210 : 189;
    if (sel === 2) {
      arrow(svg, mob ? 18 : 24, ay, mob ? 48 : 48, ay, "var(--ink-mute)");
    } else if (sel === 3) {
      arrow(svg, mob ? 32 : 46, ay, mob ? 88 : 94, ay, "var(--ink-mute)");
    } else {
      arrow(svg, mob ? 18 : 24, ay, mob ? 88 : 94, ay, "var(--ink-mute)");
    }

    // Attention weight blocks: Q K V O
    for (var b = 0; b < 4; b++) {
      var wx = mob ? BX + (b % 2) * (BW + GAP) : BX + b * (BW + GAP);
      var wy = mob ? ROW1 + (b < 2 ? 0 : BH + GAP) : ROW1;
      block(svg, wx, wy, BW, BH, "W_" + ["Q", "K", "V", "O"][b], train, BLK);
    }

    // MLP weight blocks
    for (var m = 0; m < 2; m++) {
      var mx = BX + m * (BW + GAP);
      var my = mob ? 422 : 316;
      block(svg, mx, my, BW, mob ? 50 : 56, "W" + (m + 1), train, BLK);
    }

    // Prefix: extra K/V bars at the left of the attention lane, not over W
    if (sel === 2) {
      var pbx = 52, pby = mob ? 183 : 162;
      if (!mob) {
        svg.appendChild(T(46, 150, "K/V 前綴", 11.5, { fill: "var(--blueprint)", "font-weight": 700 }));
      } else {
        svg.appendChild(T(pbx, 168, "K/V", 12, { fill: "var(--blueprint)", "font-weight": 700 }));
      }
      svg.appendChild(R(pbx, pby, 30, 26, { fill: "var(--blueprint)", opacity: 0.92 }));
      svg.appendChild(R(pbx, pby + 30, 30, 26, { fill: "var(--blueprint)", opacity: 0.92 }));
      svg.appendChild(T(pbx + 15, pby + 18, "P_K", mob ? 12 : 11.5, { "text-anchor": "middle", fill: "#fff", "font-weight": 700 }));
      svg.appendChild(T(pbx + 15, pby + 48, "P_V", mob ? 12 : 11.5, { "text-anchor": "middle", fill: "#fff", "font-weight": 700 }));
      if (!mob) {
        svg.appendChild(T(92, 194, "＋", 13, { "text-anchor": "middle", fill: "var(--blueprint)", "font-weight": 700 }));
        line(svg, 76, 224, 94, 238, "var(--blueprint)", 1);
      } else {
        svg.appendChild(T(48, 252, "×32 層", 12, { fill: "var(--blueprint)", "font-weight": 700 }));
      }
      var pnote = mob ? null : T(100, 246, "每層 K/V 左端各 1 組；共 ×32 層", 12, { fill: "var(--blueprint)" });
      if (pnote) svg.appendChild(pnote);
    }

    // Prompt: annotation at input, never inside the layer
    if (sel === 3) {
      if (mob) {
        svg.appendChild(T(16, 256, "只此一處", 12, { fill: "var(--blueprint)", "font-weight": 700 }));
        line(svg, 23, 240, 27, 246, "var(--blueprint)", 1);
      } else {
        svg.appendChild(T(100, 246, "只加在輸入；6 個 W 全部不動", 12, { fill: "var(--blueprint)" }));
        line(svg, 37, 222, 94, 238, "var(--blueprint)", 1);
      }
    }

    // Full: annotation under the all-blue row
    if (sel === 0) {
      if (mob) {
        svg.appendChild(T(BX, 320, "6 個 W 全藍＝全訓練", 12, { fill: "var(--blueprint)" }));
        line(svg, 300, 300, 230, 314, "var(--blueprint)", 1);
      } else {
        svg.appendChild(T(438, 246, "6 個 W 全藍＝全訓練", 12, { fill: "var(--blueprint)" }));
        line(svg, 434, 220, 444, 238, "var(--blueprint)", 1);
      }
    }

    // LoRA: frozen W plus an attached low-rank A/B bypass and a plus junction
    if (sel === 1) {
      var ox = mob ? BX + BW + GAP : BX + 3 * (BW + GAP);
      var oy = mob ? 244 : 160;
      var aw = mob ? 52 : 40, ah = mob ? 26 : 28;
      var tapx = ox - (mob ? 6 : 8), tapy = mob ? oy + 27 : 189;
      var byy = mob ? 324 : 248;
      line(svg, tapx, tapy, tapx, byy, "var(--blueprint)", 1.2);
      line(svg, tapx, byy, ox, byy, "var(--blueprint)", 1.2);
      svg.appendChild(R(ox, byy - ah / 2, aw, ah, { fill: "var(--blueprint)", opacity: 0.55, stroke: "var(--blueprint)", "stroke-width": 1 }));
      svg.appendChild(R(ox + aw + 6, byy - ah / 2, aw, ah, { fill: "var(--blueprint)", opacity: 0.8, stroke: "var(--blueprint)", "stroke-width": 1 }));
      svg.appendChild(T(ox + aw / 2, byy + 4, "A", mob ? 13 : 12, { "text-anchor": "middle", fill: "#fff", "font-weight": 700 }));
      svg.appendChild(T(ox + aw + 6 + aw / 2, byy + 4, "B", mob ? 13 : 12, { "text-anchor": "middle", fill: "#fff", "font-weight": 700 }));
      line(svg, ox + aw + 1, byy, ox + aw + 5, byy, "var(--blueprint)", 1.2);
      if (mob) {
        line(svg, ox + 2 * aw + 6, byy, 330, byy, "var(--blueprint)", 1.2);
        line(svg, 330, byy, 330, oy + 27, "var(--blueprint)", 1.2);
        svg.appendChild(T(ox + aw / 2, 352, "A d→r", 12, { "text-anchor": "middle", fill: "var(--ink)" }));
        svg.appendChild(T(ox + aw + 6 + aw / 2, 352, "B r→d", 12, { "text-anchor": "middle", fill: "var(--ink)" }));
        arrow(svg, ox + BW, oy + 27, 344, oy + 27, "var(--ink-mute)");
      } else {
        line(svg, ox + 2 * aw + 6, byy, 454, byy, "var(--blueprint)", 1.2);
        line(svg, 454, byy, 454, 189, "var(--blueprint)", 1.2);
        arrow(svg, ox + BW, 189, 472, 189, "var(--ink-mute)");
        svg.appendChild(T(ox + aw / 2, 280, "A d→r", 11.5, { "text-anchor": "middle", fill: "var(--ink)" }));
        svg.appendChild(T(ox + aw + 6 + aw / 2, 280, "B r→d", 11.5, { "text-anchor": "middle", fill: "var(--ink)" }));
      }
      // plus junction on the W output, where the bypass is added back
      var jx = mob ? 330 : 454, jy = mob ? oy + 27 : 189;
      svg.appendChild(k.S("circle", { cx: jx, cy: jy, r: mob ? 7 : 8, fill: "var(--bg)", stroke: "var(--blueprint)", "stroke-width": 1.4 }));
      svg.appendChild(T(jx, jy + 4, "＋", mob ? 12 : 13, { "text-anchor": "middle", fill: "var(--blueprint)", "font-weight": 700 }));
      if (mob) {
        svg.appendChild(T(BX, 314, "2dr/d² = " + pct + "%", 12, { fill: "var(--blueprint)", "font-weight": 700 }));
        svg.appendChild(T(BX, 332, "r=8, d=4096 示意", 12, { fill: "var(--ink-mute)" }));
      } else {
        svg.appendChild(T(470, 228, "每個 W：2dr/d² = " + pct + "%", 11.5, { fill: "var(--blueprint)", "font-weight": 700 }));
        svg.appendChild(T(470, 246, "r=8, d=4096（示意）", 11.5, { fill: "var(--ink-mute)" }));
        svg.appendChild(T(470, 280, "每個 W 各一組；圖示 W_O", 11.5, { fill: "var(--ink-mute)" }));
        line(svg, 462, 198, 468, 216, "var(--blueprint)", 1);
      }
    }

    // Bottom conclusion inside the drawing
    svg.appendChild(T(FRX + (mob ? 4 : 0), mob ? 496 : 396, LINES[sel], mob ? 12 : 12.5, { fill: "var(--ink)" }));

    function modeEl(n) {
      while (n && n !== svg) {
        if (n.getAttribute && n.getAttribute("data-mode") != null) return n;
        n = n.parentNode;
      }
      return null;
    }
    svg.addEventListener("click", function (e) {
      var g = modeEl(e.target);
      if (!g) return;
      pick(Number(g.getAttribute("data-mode")), false);
    });
    svg.addEventListener("keydown", function (e) {
      var g = modeEl(e.target);
      if (!g) return;
      var idx = Number(g.getAttribute("data-mode"));
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault(); pick(idx, true);
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault(); pick((idx + 1) % 4, true);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault(); pick((idx + 3) % 4, true);
      }
    });

    k.show(svg);
    k.clearStats();
    k.addStat("方法", MODES[sel]);
    k.addStat("層內 W", sel === 0 ? "6 / 6 可訓" : "0 / 6 可訓");
    k.addStat("額外可訓", EXTRA[sel]);
    if (sel === 1) k.addStat("參數", "每個 W 約 " + pct + "%（示意）");
    k.note.textContent = "點上方方法或按 Tab＋Enter 切換；同一副骨架只改可訓位置——全量訓 6 個 W，LoRA 只訓 A/B，Prefix 每層加 K/V，Prompt 只加輸入。示意，非模型實測。";

    if (needFocus) {
      needFocus = false;
      var nt = svg.querySelector('[data-mode="' + sel + '"]');
      if (nt && nt.focus) nt.focus();
    }
    return svg;
  }

  function pick(i, focus) {
    if (i === sel) return;
    sel = i;
    needFocus = focus;
    draw();
  }

  draw();
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var m = window.innerWidth <= 640;
    if (m !== lastMob) { lastMob = m; draw(); }
  });
};
