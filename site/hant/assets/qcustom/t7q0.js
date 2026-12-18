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
      shortM: "低分單塊",
      shortD: "低分整圖直入 (1 塊)",
      tiles: 1, gridR: 1, gridC: 1, fixedQ: 0,
      proj: "2層 MLP（原生拼接）",
      posTag: "全域性座標",
      ocrOk: false,
      ocrLabel: "小字/表格易崩（幻覺文字）",
      warn: true,
      descD: "整圖縮成 1 塊只佔 256 token，自然圖夠用，但截圖、票據與密集表格小字幾乎不可讀。",
      descM1: "整圖壓成 1 塊僅 256 token，自然圖夠用，",
      descM2: "遇截圖、票據與小字表格會明顯漏讀或幻覺。"
    },
    {
      id: "tiling",
      shortM: "動態切圖+MLP",
      shortD: "動態切圖 + 2層MLP (6 塊)",
      tiles: 6, gridR: 2, gridC: 3, fixedQ: 0,
      proj: "2層 MLP（原生拼接）",
      posTag: "位置插值 + 行列 ID",
      ocrOk: true,
      ocrLabel: "小字/圖表清晰（需行列座標）",
      warn: false,
      descD: "切圖（tiling）按塊數線性增加 token，並用位置插值/行列 ID 保住全域性座標，決定 OCR 上限。",
      descM1: "切圖保住小字與表格解析度，token 隨塊數增長，",
      descM2: "須加位置插值或行列 ID 否則定位引用會錯。"
    },
    {
      id: "resampler",
      shortM: "Resampler壓縮",
      shortD: "切圖 + Resampler 固定壓縮",
      tiles: 6, gridR: 2, gridC: 3, fixedQ: 64,
      proj: "Resampler / Q-Former",
      posTag: "壓成固定 64 query",
      ocrOk: false,
      ocrLabel: "省 token 但丟細節小字",
      warn: true,
      descD: "Resampler 把 6 塊共 1536 個 patch 壓成固定 64 個 query，省視訊記憶體與成本，但細粒度文字與計數易丟。",
      descM1: "把多塊 patch 壓成固定 64 query 省 token，",
      descM2: "但壓縮瓶頸會丟失密集表格與小字細節。"
    },
    {
      id: "hier",
      shortM: "長文件分層",
      shortD: "長文件分層：縮圖→精看區",
      tiles: 2, gridR: 1, gridC: 2, fixedQ: 0,
      proj: "粗看縮圖 + 候選區高分",
      posTag: "先定位頁/區再精編碼",
      ocrOk: true,
      ocrLabel: "兼顧可讀性與長文件預算",
      warn: false,
      descD: "長文件全部高分切圖會 token 爆炸；先用縮圖檢索相關頁/區域再區域性高分編碼，把預算花在刀刃上。",
      descM1: "其餘頁留縮圖，僅對命中頁/區域高分編碼，",
      descM2: "避免長文件 token 爆炸同時保住關鍵細節。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種視覺編碼與投影方案（或 Tab + 方向鍵）：觀察解析度切圖、投影器壓縮如何共同決定 OCR 上限與 token 預算。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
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

    svg = k.svgBox("多模態視覺理解：切圖解析度、投影器與 Token 預算權衡");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "多模態視覺語言模型三段式結構與切圖解析度 Token 預算互動圖");

    var cur = MODES[sel];
    var rawPatches = cur.tiles * PATCHES_PER_TILE;
    var llmTokens = cur.fixedQ > 0 ? cur.fixedQ : rawPatches;
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "VLM 視覺編碼：解析度決定上限" : "VLM 三段式結構：解析度切圖 × 投影壓縮 × Token 預算（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 種方案（按單塊 256 patch 示意計算）" : "點下方 4 種方案（常量示意：每塊 256 patch），看“看得清（OCR）”與“付得起（token）”如何權衡", 11.5, {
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
      T(b1x + 12, y0 + 22, "① 視覺編碼器（ViT/SigLIP）", 12, { fill: INK, "font-weight": "700" });
      T(b1x + 12, y0 + 39, "切分 " + cur.tiles + " 塊 × " + PATCHES_PER_TILE + " = " + rawPatches + " patch", 11.5, { fill: MUTE });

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
          T(px + pw / 2, py + ph / 2 + 4, hit ? "精看頁" : "縮圖", 11.5, {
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
      T(b1x + 12, y0 + 196, "座標：" + cur.posTag, 11.5, { fill: mainCol, "font-weight": "600" });

      // Arrow 1 -> 2
      S("line", { x1: b1x + b1w + 4, y1: y0 + bh / 2, x2: 242, y2: y0 + bh / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "244," + (y0 + bh / 2) + " 236," + (y0 + bh / 2 - 4) + " 236," + (y0 + bh / 2 + 4), fill: mainCol });

      // Box 2: Projector
      var b2x = 248, b2w = 186;
      S("rect", { x: b2x, y: y0, width: b2w, height: bh, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(b2x + 12, y0 + 22, "② 模態投影器（瓶頸）", 12, { fill: INK, "font-weight": "700" });
      T(b2x + 12, y0 + 39, cur.proj, 11.5, { fill: mainCol, "font-weight": "600" });

      S("rect", { x: b2x + 14, y: y0 + 62, width: b2w - 28, height: 52, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
      T(b2x + b2w / 2, y0 + 83, "輸入特徵：" + rawPatches + " 塊向量", 11.5, { "text-anchor": "middle", fill: INK });
      T(b2x + b2w / 2, y0 + 102, "→ 對映至 LLM 詞嵌入空間", 11.5, { "text-anchor": "middle", fill: MUTE });

      S("rect", {
        x: b2x + 14, y: y0 + 132, width: b2w - 28, height: 56, rx: 4,
        fill: cur.fixedQ > 0 ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(b2x + b2w / 2, y0 + 155, "輸出：" + llmTokens + " 視覺 token", 12, {
        "text-anchor": "middle", fill: mainCol, "font-weight": "700"
      });
      T(b2x + b2w / 2, y0 + 176, cur.fixedQ > 0 ? "壓縮比 " + Math.round(rawPatches / llmTokens) + ":1（易丟細節）" : "1:1 保留 patch（原生拼接）", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });

      // Arrow 2 -> 3
      S("line", { x1: b2x + b2w + 4, y1: y0 + bh / 2, x2: 464, y2: y0 + bh / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "466," + (y0 + bh / 2) + " 458," + (y0 + bh / 2 - 4) + " 458," + (y0 + bh / 2 + 4), fill: mainCol });

      // Box 3: LLM Sequence Budget & OCR outcome
      var b3x = 470, b3w = 234;
      S("rect", { x: b3x, y: y0, width: b3w, height: bh, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(b3x + 12, y0 + 22, "③ LLM 序列佔用與可讀性", 12, { fill: INK, "font-weight": "700" });
      T(b3x + 12, y0 + 39, "視覺 token + 文字 token 同序列", 11.5, { fill: MUTE });

      // Token bar relative to max 1536
      var maxTok = 1536;
      var barX = b3x + 14, barW = b3w - 28;
      T(barX, y0 + 68, "視覺 token 佔用（相對 6 塊=1536）", 11.5, { fill: INK, "font-weight": "600" });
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
      T(barX + 10, y0 + 150, "OCR / 小字 / 表格表現", 11.5, { fill: MUTE });
      T(barX + 10, y0 + 174, cur.ocrLabel, 12, { fill: cur.ocrOk ? BP : BROWN, "font-weight": "700" });

      // Bottom readout
      var rY = 342;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 84, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, "核心權衡：不要只換更大 ViT，解析度切圖與位置編碼才決定 OCR 上限", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 69, "訓練常態：先凍 LLM 訓投影器對齊，再聯合微調；評估須單獨測小字與計數，避免被總體 caption 分掩蓋。", 11.5, { fill: MUTE });
    } else {
      // Mobile stacked layout
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 152, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y1 + 20, "① 切圖方案：" + cur.tiles + " 塊 × 256 = " + rawPatches + " patch", 12, { fill: INK, "font-weight": "700" });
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
          T(mpx + mpw / 2, mpy + mph / 2 + 4, mhit ? "命中頁高分編碼" : "其餘頁縮圖", 11.5, {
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
      T(26, y2 + 21, "② 送入 LLM 視覺 token 佔用（示意）", 12, { fill: INK, "font-weight": "700" });
      var mbarW = W - 52;
      S("rect", { x: 26, y: y2 + 32, width: mbarW, height: 16, rx: 3, fill: "rgba(100,116,139,0.12)" });
      S("rect", { x: 26, y: y2 + 32, width: Math.max(10, mbarW * (llmTokens / 1536)), height: 16, rx: 3, fill: mainCol, opacity: "0.85" });
      T(26, y2 + 66, "輸出 token：" + llmTokens + "（相對 6 塊 " + Math.round(llmTokens / 1536 * 100) + "%）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, y2 + 90, "OCR/表格：" + cur.ocrLabel, 11.5, { fill: cur.ocrOk ? BP : BROWN, "font-weight": "600" });

      var rYm = 412;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 86, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 21, "設計邊界：解析度與位置編碼優先於換大編碼器", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 45, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 66, cur.descM2, 11.5, { fill: INK });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("視覺輸入 token（示意）", llmTokens + "（原始 " + rawPatches + " patch）");
    k.addStat("壓縮比", cur.fixedQ > 0 ? Math.round(rawPatches / llmTokens) + ":1（固定 query）" : "1:1（原生拼接）");
    k.addStat("小字/OCR 可讀性", cur.ocrLabel);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "三段式結構讓視覺 token 複用現成文字 LLM 棧，但 OCR 上限取決於切圖解析度與全域性位置編碼，長文件則需先粗看檢索再對候選區域精看。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
