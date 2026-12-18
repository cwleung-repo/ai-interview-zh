/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Cross-modal & Video Hybrid Retrieval Router comparing 4 query types across
 *   CLIP semantic index, OCR+BM25 exact index, hierarchical clip->frame index, and pre-recall ACL filter,
 *   plus verifiable grounding (timestamp / bbox / PDF page). Grounded in knowledge/full/t7.json["t7q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t7q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var QUERIES = [
    {
      id: "semantic",
      shortM: "语义查画面",
      shortD: "“会议室白板架构图”",
      qText: "查询：“会议室白板架构图”",
      clip: { ok: true, label: "命中（共享向量空间）" },
      ocr: { ok: false, label: "未命中（无精确词）" },
      hier: { ok: true, label: "辅助（摘要召回）" },
      acl: "召回前已按权限过滤",
      ground: "图像区域 bbox + 原图页码",
      warn: false,
      descD: "整体语义跨模态匹配是 CLIP 共享嵌入空间的强项；返回时仍须附带 bbox 或页码供用户核验。",
      descM1: "整体语义匹配由 CLIP 共享空间召回，",
      descM2: "返回须带 bbox 或页码以便验证与引用。"
    },
    {
      id: "exact",
      shortM: "型号/错误码",
      shortD: "“报错 ERR-4092 截图”",
      qText: "查询：“报错 ERR-4092 截图”",
      clip: { ok: false, label: "漏检（纯视觉不识小字）" },
      ocr: { ok: true, label: "主命中（OCR + BM25）" },
      hier: { ok: false, label: "辅助（字幕无此码）" },
      acl: "召回前已按权限过滤",
      ground: "截图文字 bbox + 来源页码",
      warn: true,
      descD: "纯视觉 CLIP 对型号、数字与错误码几乎无能为力；必须先做好 OCR 并建 BM25 文本索引兜住精确词。",
      descM1: "纯 CLIP 查不到具体型号与错误码，",
      descM2: "必须先修 OCR 再用 BM25 文本索引兜底。"
    },
    {
      id: "video",
      shortM: "视频定位秒",
      shortD: "“哪一段讲了灰度部署？”",
      qText: "查询：“哪一段讲了灰度部署？”",
      clip: { ok: true, label: "辅助（代表帧语义）" },
      ocr: { ok: true, label: "命中（字幕/PPT OCR）" },
      hier: { ok: true, label: "主命中（片段→帧定位）" },
      acl: "召回前已按权限过滤",
      ground: "精确时间码 14:22–15:08 + 摘要",
      warn: false,
      descD: "视频不能只给整条链接：先按场景/时长切片段建摘要索引，命中后再做帧级定位返回具体分钟与秒。",
      descM1: "先切片建片段摘要索引，命中后再帧级定位，",
      descM2: "直接回到具体分钟与秒，免去手动拖进度条。"
    },
    {
      id: "acl",
      shortM: "受限资料权限",
      shortD: "跨部门机密图表查询",
      qText: "查询：“Q4 薪资预算表截图”",
      clip: { ok: true, label: "语义高相似（高危）" },
      ocr: { ok: true, label: "字面命中（高危）" },
      hier: { ok: true, label: "片段命中（高危）" },
      acl: "召回阶段拦截（零越权返回）",
      ground: "无越权泄露（合规审计可回溯）",
      warn: true,
      descD: "权限过滤必须在召回阶段随元数据执行，事后过滤只是补救；无定位且越权的结果在合规审计下不可用。",
      descM1: "权限过滤必须在召回阶段执行而非事后补救，",
      descM2: "评估除 recall@k 还须盯定位率与权限违规率。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on exact code/model query showing why CLIP alone fails
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 类跨模态查询（或 Tab + 方向键）：看 CLIP 向量、OCR+BM25、视频分层索引与召回期权限过滤如何协同。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("跨模态与视频检索：混合检索路线、权限过滤与可定位证据");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "跨模态与视频混合检索交互图：对比语义、型号错误码、视频时间码定位与权限过滤路径");

    var cur = QUERIES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    var hitBranches = (cur.clip.ok ? 1 : 0) + (cur.ocr.ok ? 1 : 0) + (cur.hier.ok ? 1 : 0);
    btnEls = [];

    T(16, 24, mob ? "跨模态检索：混合召回 + 可定位" : "跨模态与视频检索：混合索引 × 召回期权限过滤 × 可定位返回（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点击 4 类查询，看哪条检索分支兜住结果" : "点击下方 4 类查询，看 CLIP 语义、OCR+BM25、视频分层索引如何互补并输出可验证定位", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      QUERIES.forEach(function (q, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-query": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      QUERIES.forEach(function (q, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (q.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-query": q.id,
          "aria-label": q.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (q.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, q.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % QUERIES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + QUERIES.length - 1) % QUERIES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var branches = [
      { title: "CLIP 共享向量（语义）", st: cur.clip },
      { title: "OCR + BM25（型号/数字）", st: cur.ocr },
      { title: "视频片段→帧（时间码）", st: cur.hier }
    ];

    if (!mob) {
      var topY = 104, boxH = 216;
      // Col 1: Pre-recall Metadata/ACL Gate
      var c1x = 16, c1w = 152;
      S("rect", {
        x: c1x, y: topY, width: c1w, height: boxH, rx: 6,
        fill: cur.id === "acl" ? "rgba(138,90,43,0.10)" : "var(--bg)",
        stroke: cur.id === "acl" ? BROWN : BP, "stroke-width": 1.4
      });
      T(c1x + 12, topY + 24, "① 召回期过滤门", 12, { fill: INK, "font-weight": "700" });
      T(c1x + 12, topY + 44, "时间/来源/权限元数据", 11.5, { fill: MUTE });
      S("rect", { x: c1x + 12, y: topY + 66, width: c1w - 24, height: 54, rx: 4, fill: "rgba(100,116,139,0.08)", stroke: RULE });
      T(c1x + c1w / 2, topY + 88, cur.shortM, 12, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
      T(c1x + c1w / 2, topY + 108, "召回前必检 ACL", 11.5, { "text-anchor": "middle", fill: MUTE });

      S("rect", {
        x: c1x + 12, y: topY + 138, width: c1w - 24, height: 58, rx: 4,
        fill: cur.id === "acl" ? "rgba(138,90,43,0.18)" : "rgba(29,78,216,0.10)",
        stroke: cur.id === "acl" ? BROWN : BP, "stroke-width": 1.2
      });
      T(c1x + c1w / 2, topY + 163, cur.id === "acl" ? "拦截越权召回" : "权限校验通过", 12, {
        "text-anchor": "middle", fill: cur.id === "acl" ? BROWN : BP, "font-weight": "700"
      });
      T(c1x + c1w / 2, topY + 183, cur.id === "acl" ? "不依赖事后补救" : "放行至多路检索", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });

      // Arrow 1 -> 2
      S("line", { x1: c1x + c1w + 4, y1: topY + boxH / 2, x2: 198, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "200," + (topY + boxH / 2) + " 192," + (topY + boxH / 2 - 4) + " 192," + (topY + boxH / 2 + 4), fill: mainCol });

      // Col 2: 3 Parallel Retrieval Branches
      var c2x = 204, c2w = 278;
      S("rect", { x: c2x, y: topY, width: c2w, height: boxH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(c2x + 12, topY + 24, "② 混合索引并行召回（分数须校准）", 12, { fill: INK, "font-weight": "700" });

      branches.forEach(function (br, bi) {
        var by = topY + 42 + bi * 54;
        var blocked = cur.id === "acl";
        var ok = br.st.ok && !blocked;
        var isFailKey = !br.st.ok && bi === 0 && cur.id === "exact";
        var bCol = blocked ? BROWN : (ok ? BP : (isFailKey ? BROWN : MUTE));
        S("rect", {
          x: c2x + 12, y: by, width: c2w - 24, height: 44, rx: 4,
          fill: ok ? "rgba(29,78,216,0.10)" : (isFailKey || blocked ? "rgba(138,90,43,0.10)" : "rgba(100,116,139,0.06)"),
          stroke: bCol, "stroke-width": (ok || isFailKey || blocked) ? 1.4 : 0.9,
          "stroke-dasharray": (!ok && !blocked) ? "4 3" : "none"
        });
        T(c2x + 22, by + 18, br.title, 11.5, { fill: INK, "font-weight": "700" });
        T(c2x + 22, by + 36, blocked ? "已在前置 ACL 过滤（禁止越权返回）" : br.st.label, 11.5, {
          fill: bCol, "font-weight": (ok || isFailKey || blocked) ? "700" : "400"
        });
      });

      // Arrow 2 -> 3
      S("line", { x1: c2x + c2w + 4, y1: topY + boxH / 2, x2: 512, y2: topY + boxH / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "514," + (topY + boxH / 2) + " 506," + (topY + boxH / 2 - 4) + " 506," + (topY + boxH / 2 + 4), fill: mainCol });

      // Col 3: Calibrated Fusion + Verifiable Grounding
      var c3x = 518, c3w = 186;
      S("rect", { x: c3x, y: topY, width: c3w, height: boxH, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.4 });
      T(c3x + 12, topY + 24, "③ 融合与可定位证据", 12, { fill: INK, "font-weight": "700" });
      T(c3x + 12, topY + 44, "不能定位 = 无法验证", 11.5, { fill: MUTE });

      S("rect", {
        x: c3x + 12, y: topY + 64, width: c3w - 24, height: 64, rx: 4,
        fill: cur.warn ? "rgba(138,90,43,0.10)" : "rgba(29,78,216,0.10)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(c3x + c3w / 2, topY + 86, "返回定位句柄", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(c3x + c3w / 2, topY + 110, cur.ground.length > 13 ? cur.ground.slice(0, 13) : cur.ground, 11.5, {
        "text-anchor": "middle", fill: mainCol, "font-weight": "700"
      });

      T(c3x + 12, topY + 154, "完整评估指标：", 11.5, { fill: INK, "font-weight": "700" });
      T(c3x + 12, topY + 174, "· 跨模态 recall@k", 11.5, { fill: MUTE });
      T(c3x + 12, topY + 193, "· 定位率 + 罕见实体 + 权限", 11.5, { fill: MUTE });

      // Bottom readout
      var rY = 342;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 88, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 23, cur.qText + " ｜ 定位返回：" + cur.ground, 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "多模态融合注意：独立模态索引融合前须做分数校准，防止某一模态的分数尺度压过其他模态。", 11.5, { fill: MUTE });
    } else {
      // Mobile stacked layout
      var y1 = 126;
      S("rect", { x: 16, y: y1, width: W - 32, height: 174, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });
      T(26, y1 + 20, cur.qText, 12, { fill: INK, "font-weight": "700" });
      T(26, y1 + 38, "前置门禁：" + cur.acl, 11.5, { fill: cur.id === "acl" ? BROWN : BP, "font-weight": "600" });

      branches.forEach(function (br, bi) {
        var by = y1 + 50 + bi * 38;
        var blocked = cur.id === "acl";
        var ok = br.st.ok && !blocked;
        var bCol = blocked ? BROWN : (ok ? BP : BROWN);
        S("rect", {
          x: 26, y: by, width: W - 52, height: 30, rx: 4,
          fill: ok ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.09)",
          stroke: bCol, "stroke-width": 1.1
        });
        T(34, by + 19, br.title.split("（")[0], 11.5, { fill: INK, "font-weight": "600" });
        T(W - 34, by + 19, blocked ? "前置拦截" : br.st.label.split("（")[0], 11.5, {
          "text-anchor": "end", fill: bCol, "font-weight": "700"
        });
      });

      var y2 = 312;
      S("rect", { x: 16, y: y2, width: W - 32, height: 78, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, y2 + 22, "可定位证据返回", 12, { fill: INK, "font-weight": "700" });
      T(26, y2 + 46, cur.ground, 12, { fill: mainCol, "font-weight": "700" });
      T(26, y2 + 66, "评测三件套：recall@k + 定位准确率 + 权限违规率", 11.5, { fill: MUTE });

      var rYm = 404;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 102, rx: 5,
        fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, "核心防坑：不能只用 CLIP 放弃 OCR 索引", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 89, "独立索引融合前须先做分数校准。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("有效命中分支", cur.id === "acl" ? "0 / 3（召回期 ACL 拦截）" : hitBranches + " / 3 路互补");
    k.addStat("权限过滤时机", cur.acl);
    k.addStat("可验证定位返回", cur.ground);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "跨模态与视频检索须走“CLIP 语义 + OCR/BM25 精确词 + 视频分层时间码”混合路线，权限过滤前置在召回阶段，并返回可回溯的时间码、bbox 或页码。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
