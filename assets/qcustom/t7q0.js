/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: VLM 3-stage architecture (Vision Encoder -> Projector -> LLM) comparing resolution/tiling
 *   and token compression strategies (Low-res single tile, Dynamic tiling + MLP, Resampler fixed queries,
 *   Hierarchical coarse-to-fine document reading), grounded in knowledge/full/t7.json["t7q0"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q0"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic constant: 256 patch tokens per tile (e.g., 16x16 patches)
  var PATCHES_PER_TILE = 256;

  var MODES = [
    {
      id: "lowres",
      shortM: "低分单块",
      shortD: "低分整图直入 (1 块)",
      tiles: 1, gridR: 1, gridC: 1, fixedQ: 0,
      proj: "2层 MLP（原生拼接）",
      posTag: "全局坐标",
      ocrOk: false,
      ocrLabel: "小字/表格易崩（幻觉文字）",
      warn: true,
      descD: "整图缩成 1 块只占 256 token，自然图够用，但截图、票据与密集表格小字几乎不可读。",
      descM1: "整图压成 1 块仅 256 token，自然图够用，",
      descM2: "遇截图、票据与小字表格会明显漏读或幻觉。"
    },
    {
      id: "tiling",
      shortM: "动态切图+MLP",
      shortD: "动态切图 + 2层MLP (6 块)",
      tiles: 6, gridR: 2, gridC: 3, fixedQ: 0,
      proj: "2层 MLP（原生拼接）",
      posTag: "位置插值 + 行列 ID",
      ocrOk: true,
      ocrLabel: "小字/图表清晰（需行列坐标）",
      warn: false,
      descD: "切图（tiling）按块数线性增加 token，并用位置插值/行列 ID 保住全局坐标，决定 OCR 上限。",
      descM1: "切图保住小字与表格分辨率，token 随块数增长，",
      descM2: "须加位置插值或行列 ID 否则定位引用会错。"
    },
    {
      id: "resampler",
      shortM: "Resampler压缩",
      shortD: "切图 + Resampler 固定压缩",
      tiles: 6, gridR: 2, gridC: 3, fixedQ: 64,
      proj: "Resampler / Q-Former",
      posTag: "压成固定 64 query",
      ocrOk: false,
      ocrLabel: "省 token 但丢细节小字",
      warn: true,
      descD: "Resampler 把 6 块共 1536 个 patch 压成固定 64 个 query，省显存与成本，但细粒度文字与计数易丢。",
      descM1: "把多块 patch 压成固定 64 query 省 token，",
      descM2: "但压缩瓶颈会丢失密集表格与小字细节。"
    },
    {
      id: "hier",
      shortM: "长文档分层",
      shortD: "长文档分层：缩略图→精看区",
      tiles: 2, gridR: 1, gridC: 2, fixedQ: 0,
      proj: "粗看缩略图 + 候选区高分",
      posTag: "先定位页/区再精编码",
      ocrOk: true,
      ocrLabel: "兼顾可读性与长文档预算",
      warn: false,
      descD: "长文档全部高分切图会 token 爆炸；先用缩略图检索相关页/区域再局部高分编码，把预算花在刀刃上。",
      descM1: "其余页留缩略图，仅对命中页/区域高分编码，",
      descM2: "避免长文档 token 爆炸同时保住关键细节。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种视觉编码与投影方案（或 Tab + 方向键）：观察分辨率切图、投影器压缩如何共同决定 OCR 上限与 token 预算。";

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

  function S(tag, attrs) {
    var el = k.S(tag, attrs || {});
    svg.appendChild(el);
    return el;
  }

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 512 : 444;

    svg = k.svgBox("多模态视觉理解：切图分辨率、投影器与 Token 预算权衡");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "多模态视觉语言模型三段式结构与切图分辨率 Token 预算交互图");

    var cur = MODES[sel];
    var rawPatches = cur.tiles * PATCHES_PER_TILE;
    var llmTokens = cur.fixedQ > 0 ? cur.fixedQ : rawPatches;
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "VLM 视觉编码：分辨率决定上限" : "VLM 三段式结构：分辨率切图 × 投影压缩 × Token 预算（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 种方案（按单块 256 patch 示意计算）" : "点下方 4 种方案（常量示意：每块 256 patch），看“看得清（OCR）”与“付得起（token）”如何权衡", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, i) {
        var col = i % 2, row = Math.floor(i / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = i === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, i) {
        var bx = 16 + i * (bwD + btnGap);
        var on = i === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortD, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = i; draw(i); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; draw(i); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (i + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (i + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    if (!mob) {
      var y0 = 104, bh = 216;
      // Box 1: Input Image Tiling
      var b1x = 16, b1w = 196;
      S("rect", { x: b1x, y: y0, width: b1w, height: bh, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(b1x + 12, y0 + 22, "① 视觉编码器（ViT/SigLIP）", 12, { fill: INK, "font-weight": "700" });
      T(b1x + 12, y0 + 39, "切分 " + cur.tiles + " 块 × " + PATCHES_PER_TILE + " = " + rawPatches + " patch", 11.5, { fill: MUTE });

      // Draw tiling grid inside b1
      var gx = b1x + 18, gy = y0 + 54, gw = b1w - 36, gh = 112;
      if (cur.id === "hier") {
        // 4 doc pages: 3 thumbnails muted + 1 highlighted zoomed region
        var pw = (gw - 12) / 2, ph = (gh - 8) / 2;
        for (var p = 0; p < 4; p++) {
          var pc = p % 2, pr = Math.floor(p / 2);
          var px = gx + pc * (pw + 12), py = gy + pr * (ph + 8);
          var hit = p === 1;
          S("rect", {
            x: px, y: py, width: pw, height: ph, rx: 3,
            fill: hit ? "rgba(29,78,216,0.14)" : "rgba(100,116,139,0.08)",
            stroke: hit ? BP : RULE, "stroke-width": hit ? 1.8 : 1
          });
          T(px + pw / 2, py + ph / 2 + 4, hit ? "精看页" : "缩略图", 11.5, {
            "text-anchor": "middle", fill: hit ? BP : MUTE, "font-weight": hit ? "700" : "400"
          });
        }
      } else {
        var cw = gw / cur.gridC, ch = gh / cur.gridR;
        for (var r = 0; r < cur.gridR; r++) {
          for (var c = 0; c < cur.gridC; c++) {
            var tx = gx + c * cw, ty = gy + r * ch;
            S("rect", {
              x: tx + 2, y: ty + 2, width: cw - 4, height: ch - 4, rx: 3,
              fill: cur.ocrOk ? "rgba(29,78,216,0.12)" : "rgba(138,90,43,0.10)",
              stroke: mainCol, "stroke-width": 1.2
            });
            T(tx + cw / 2, ty + ch / 2 + 4, "(" + (r + 1) + "," + (c + 1) + ")", 11.5, {
              "text-anchor": "middle", fill: mainCol, "font-weight": "600"
            });
          }
        }
      }
      T(b1x + 12, y0 + 196, "坐标：" + cur.posTag, 11.5, { fill: mainCol, "font-weight": "600" });

      // Arrow 1 -> 2
      S("line", { x1: b1x + b1w + 4, y1: y0 + bh / 2, x2: 242, y2: y0 + bh / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "244," + (y0 + bh / 2) + " 236," + (y0 + bh / 2 - 4) + " 236," + (y0 + bh / 2 + 4), fill: mainCol });

      // Box 2: Projector
      var b2x = 248, b2w = 186;
      S("rect", { x: b2x, y: y0, width: b2w, height: bh, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(b2x + 12, y0 + 22, "② 模态投影器（瓶颈）", 12, { fill: INK, "font-weight": "700" });
      T(b2x + 12, y0 + 39, cur.proj, 11.5, { fill: mainCol, "font-weight": "600" });

      S("rect", { x: b2x + 14, y: y0 + 62, width: b2w - 28, height: 52, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
      T(b2x + b2w / 2, y0 + 83, "输入特征：" + rawPatches + " 块向量", 11.5, { "text-anchor": "middle", fill: INK });
      T(b2x + b2w / 2, y0 + 102, "→ 映射至 LLM 词嵌入空间", 11.5, { "text-anchor": "middle", fill: MUTE });

      S("rect", {
        x: b2x + 14, y: y0 + 132, width: b2w - 28, height: 56, rx: 4,
        fill: cur.fixedQ > 0 ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(b2x + b2w / 2, y0 + 155, "输出：" + llmTokens + " 视觉 token", 12, {
        "text-anchor": "middle", fill: mainCol, "font-weight": "700"
      });
      T(b2x + b2w / 2, y0 + 176, cur.fixedQ > 0 ? "压缩比 " + Math.round(rawPatches / llmTokens) + ":1（易丢细节）" : "1:1 保留 patch（原生拼接）", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });

      // Arrow 2 -> 3
      S("line", { x1: b2x + b2w + 4, y1: y0 + bh / 2, x2: 464, y2: y0 + bh / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "466," + (y0 + bh / 2) + " 458," + (y0 + bh / 2 - 4) + " 458," + (y0 + bh / 2 + 4), fill: mainCol });

      // Box 3: LLM Sequence Budget & OCR outcome
      var b3x = 470, b3w = 234;
      S("rect", { x: b3x, y: y0, width: b3w, height: bh, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(b3x + 12, y0 + 22, "③ LLM 序列占用与可读性", 12, { fill: INK, "font-weight": "700" });
      T(b3x + 12, y0 + 39, "视觉 token + 文本 token 同序列", 11.5, { fill: MUTE });

      // Token bar relative to max 1536
      var maxTok = 1536;
      var barX = b3x + 14, barW = b3w - 28;
      T(barX, y0 + 68, "视觉 token 占用（相对 6 块=1536）", 11.5, { fill: INK, "font-weight": "600" });
      S("rect", { x: barX, y: y0 + 76, width: barW, height: 18, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: barX, y: y0 + 76, width: Math.max(10, barW * (llmTokens / maxTok)), height: 18, rx: 3, fill: mainCol, opacity: "0.85" });
      T(barX + barW, y0 + 110, llmTokens + " / " + maxTok + " token（" + Math.round(llmTokens / maxTok * 100) + "%）", 11.5, {
        "text-anchor": "end", fill: mainCol, "font-weight": "700"
      });

      // OCR / Detail box
      S("rect", {
        x: barX, y: y0 + 128, width: barW, height: 68, rx: 4,
        fill: cur.ocrOk ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.10)",
        stroke: cur.ocrOk ? BP : BROWN, "stroke-width": 1.2
      });
      T(barX + 10, y0 + 150, "OCR / 小字 / 表格表现", 11.5, { fill: MUTE });
      T(barX + 10, y0 + 174, cur.ocrLabel, 12, { fill: cur.ocrOk ? BP : BROWN, "font-weight": "700" });

      // Bottom readout
      var rY = 342;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 84, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "核心权衡：不要只换更大 ViT，分辨率切图与位置编码才决定 OCR 上限", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 69, "训练常态：先冻 LLM 训投影器对齐，再联合微调；评估须单独测小字与计数，避免被总体 caption 分掩盖。", 11.5, { fill: MUTE });
    } else {
      // Mobile stacked layout
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 152, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y1 + 20, "① 切图方案：" + cur.tiles + " 块 × 256 = " + rawPatches + " patch", 12, { fill: INK, "font-weight": "700" });
      T(26, y1 + 38, "投影器：" + cur.proj + "（" + cur.posTag + "）", 11.5, { fill: mainCol, "font-weight": "600" });

      var mgx = 26, mgy = y1 + 48, mgw = W - 52, mgh = 88;
      if (cur.id === "hier") {
        var mpw = (mgw - 8) / 2, mph = (mgh - 6) / 2;
        for (var mp = 0; mp < 4; mp++) {
          var mpc = mp % 2, mpr = Math.floor(mp / 2);
          var mpx = mgx + mpc * (mpw + 8), mpy = mgy + mpr * (mph + 6);
          var mhit = mp === 1;
          S("rect", {
            x: mpx, y: mpy, width: mpw, height: mph, rx: 3,
            fill: mhit ? "rgba(29,78,216,0.14)" : "rgba(100,116,139,0.08)",
            stroke: mhit ? BP : RULE, "stroke-width": mhit ? 1.6 : 1
          });
          T(mpx + mpw / 2, mpy + mph / 2 + 4, mhit ? "命中页高分编码" : "其余页缩略图", 11.5, {
            "text-anchor": "middle", fill: mhit ? BP : MUTE, "font-weight": mhit ? "700" : "400"
          });
        }
      } else {
        var mcw = mgw / cur.gridC, mch = mgh / cur.gridR;
        for (var mr = 0; mr < cur.gridR; mr++) {
          for (var mc = 0; mc < cur.gridC; mc++) {
            S("rect", {
              x: mgx + mc * mcw + 2, y: mgy + mr * mch + 2, width: mcw - 4, height: mch - 4, rx: 3,
              fill: cur.ocrOk ? "rgba(29,78,216,0.12)" : "rgba(138,90,43,0.10)",
              stroke: mainCol, "stroke-width": 1.2
            });
            T(mgx + mc * mcw + mcw / 2, mgy + mr * mch + mch / 2 + 4, "(" + (mr + 1) + "," + (mc + 1) + ")", 11.5, {
              "text-anchor": "middle", fill: mainCol, "font-weight": "600"
            });
          }
        }
      }

      var y2 = 290;
      S("rect", { x: 16, y: y2, width: W - 32, height: 108, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y2 + 21, "② 送入 LLM 视觉 token 占用（示意）", 12, { fill: INK, "font-weight": "700" });
      var mbarW = W - 52;
      S("rect", { x: 26, y: y2 + 32, width: mbarW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: 26, y: y2 + 32, width: Math.max(10, mbarW * (llmTokens / 1536)), height: 16, rx: 3, fill: mainCol, opacity: "0.85" });
      T(26, y2 + 66, "输出 token：" + llmTokens + "（相对 6 块 " + Math.round(llmTokens / 1536 * 100) + "%）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, y2 + 90, "OCR/表格：" + cur.ocrLabel, 11.5, { fill: cur.ocrOk ? BP : BROWN, "font-weight": "600" });

      var rYm = 412;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 86, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 21, "设计边界：分辨率与位置编码优先于换大编码器", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 45, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 66, cur.descM2, 11.5, { fill: INK });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("视觉输入 token（示意）", llmTokens + "（原始 " + rawPatches + " patch）");
    k.addStat("压缩比", cur.fixedQ > 0 ? Math.round(rawPatches / llmTokens) + ":1（固定 query）" : "1:1（原生拼接）");
    k.addStat("小字/OCR 可读性", cur.ocrLabel);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "三段式结构让视觉 token 复用现成文本 LLM 栈，但 OCR 上限取决于切图分辨率与全局位置编码，长文档则需先粗看检索再对候选区域精看。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
