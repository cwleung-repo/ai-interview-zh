/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RAG Permission/ACL enforcement comparing Prompt-only, Post-filter (Top-K eviction + log leak),
 *   Pre-filter (flattened inherited ACL in retrieval), and Full-chain (pre-filter + namespace + cache/tombstone
 *   revocation & negative regression tests), grounded in knowledge/full/t2.json["t2q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Low-privilege user queries Top-3 docs; corpus ranked by raw similarity:
  // #1 Secret-A (no ACL), #2 Secret-B (no ACL), #3 Secret-C (no ACL), #4 Public-1 (OK), #5 Public-2 (OK), #6 Public-3 (OK)
  var MODES = [
    {
      id: "prompt",
      shortM: "Prompt叮嘱",
      shortD: "仅靠 Prompt 写“不要泄露机密”",
      top3: [
        { lbl: "机密文档 A", ok: false, state: "进入上下文·泄露!" },
        { lbl: "机密文档 B", ok: false, state: "进入上下文·泄露!" },
        { lbl: "机密文档 C", ok: false, state: "进入上下文·泄露!" }
      ],
      validCnt: 0, leakCnt: 3, bypassRisk: "高危：一句注入即绕过，且写入日志/缓存",
      warn: true,
      descD: "Prompt 里的叮嘱只是话术而非权限控制：无权文档已经塞进模型上下文、日志与缓存，任何提示注入都会直接吐出机密。",
      descM1: "Prompt 叮嘱不是权限控制，注入一句即绕过；",
      descM2: "且机密已进入模型上下文、服务日志与缓存。"
    },
    {
      id: "post",
      shortM: "后置Post-filter",
      shortD: "先取 Top-3 再后置过滤（挤出+泄露面已开）",
      top3: [
        { lbl: "机密 A（删）", ok: false, state: "曾进服务内存/日志" },
        { lbl: "机密 B（删）", ok: false, state: "曾进服务内存/日志" },
        { lbl: "机密 C（删）", ok: false, state: "曾进服务内存/日志" }
      ],
      validCnt: 0, leakCnt: 3, bypassRisk: "中危：有权文档排第 4 名被挤掉 + 内存日志泄露",
      warn: true,
      descD: "先取 Top-3 再过滤会返回 0 条——排第 4 名的公开文档被挤出，且无权内容已进服务内存与日志。",
      descM1: "后置过滤会把排第 4 名的有权文档直接挤掉，",
      descM2: "导致返回为空，且无权内容已进入内存与日志。"
    },
    {
      id: "pre",
      shortM: "前置Pre-filter",
      shortD: "向量检索期 Pre-filter + 展平继承 ACL",
      top3: [
        { lbl: "公开文档 1", ok: true, state: "有权命中 ✓" },
        { lbl: "公开文档 2", ok: true, state: "有权命中 ✓" },
        { lbl: "公开文档 3", ok: true, state: "有权命中 ✓" }
      ],
      validCnt: 3, leakCnt: 0, bypassRisk: "仍需补齐：撤权滞后与缓存/Trace 旁路残留",
      warn: false,
      descD: "入库时把父目录继承权限展平为可过滤字段，召回阶段即按身份 pre-filter：无权文档零进入，有权文档顺利填满 Top-3。",
      descM1: "入库展平继承 ACL 并在召回期 pre-filter，",
      descM2: "无权内容零进入，但仍须封堵缓存与撤权旁路。"
    },
    {
      id: "full",
      shortM: "全链路+撤权闭环",
      shortD: "前置强制分区 + ACL版本缓存 + 越权负向回归",
      top3: [
        { lbl: "公开文档 1", ok: true, state: "命名空间隔离 ✓" },
        { lbl: "公开文档 2", ok: true, state: "缓存带 ACL 版本 ✓" },
        { lbl: "公开文档 3", ok: true, state: "Tombstone 对账 ✓" }
      ],
      validCnt: 3, leakCnt: 0, bypassRisk: "零旁路：强制服务层注入 + 负向越权用例回归",
      warn: false,
      descD: "服务层强制注入租户分区 filter、答案与前缀缓存绑定 ACL 版本遇撤权立即失效，并用“低权查高密必返空”负向用例持续回归。",
      descM1: "服务层强制租户分区 + 缓存绑定 ACL 版本，",
      descM2: "配 tombstone 定期对账与越权负向回归验收。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Post-filter to immediately visualize the Top-K eviction bug
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 种权限方案（或 Tab + 方向键）：观察低权限用户检索 Top-3 时，后置过滤与前置过滤在候选集与泄露面上的差异。";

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

    svg = k.svgBox("RAG 权限控制（ACL）：前置过滤 vs 后置过滤与旁路防泄");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 权限控制交互图：对比 Prompt 叮嘱、后置过滤、前置过滤与全链路撤权对 Top-3 召回和泄露面的影响");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "RAG 权限控制：必须在召回层生效" : "RAG 权限控制（ACL）：前置 Pre-filter vs 后置 Post-filter 与旁路封堵（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "场景：低权限用户查 Top-3（库内前 3 条为机密）" : "场景：低权限用户查 Top-3（相似度前 3 条为无权机密，第 4–6 条为有权公开文档）", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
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
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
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
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 23, "Top-3 召回槽位实际进入内容（蓝=有权文档，棕=无权机密已触达服务）", 12, { fill: INK, "font-weight": "700" });

      var sw = (W - 56 - 20) / 3;
      cur.top3.forEach(function (slot, si) {
        var sx = 28 + si * (sw + 10), sy = pY + 42;
        S("rect", {
          x: sx, y: sy, width: sw, height: 86, rx: 5,
          fill: slot.ok ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.14)",
          stroke: slot.ok ? BP : BROWN, "stroke-width": 1.4,
          "stroke-dasharray": (cur.id === "post" && !slot.ok) ? "4 3" : "none"
        });
        T(sx + sw / 2, sy + 24, "Top-" + (si + 1) + " 槽位", 11.5, { "text-anchor": "middle", fill: MUTE });
        T(sx + sw / 2, sy + 49, slot.lbl, 12.5, { "text-anchor": "middle", fill: slot.ok ? BP : BROWN, "font-weight": "700" });
        T(sx + sw / 2, sy + 72, slot.state, 11.5, { "text-anchor": "middle", fill: INK });
      });

      // Side-channel audit bar
      var scY = pY + 148;
      S("rect", {
        x: 28, y: scY, width: W - 56, height: 48, rx: 4,
        fill: cur.id === "full" ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.08)",
        stroke: cur.id === "full" ? BP : BROWN, "stroke-width": 1.1
      });
      T(38, scY + 20, "旁路与撤权状态（缓存 / Trace / 会话历史 / 跨租户前缀缓存）：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38, scY + 39, cur.bypassRisk, 12, { fill: cur.id === "full" ? BP : BROWN, "font-weight": "700" });
    } else {
      T(26, pY + 21, "Top-3 召回槽位结果", 12, { fill: INK, "font-weight": "700" });
      cur.top3.forEach(function (slot, si) {
        var sy = pY + 34 + si * 46;
        S("rect", {
          x: 26, y: sy, width: W - 52, height: 38, rx: 4,
          fill: slot.ok ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.14)",
          stroke: slot.ok ? BP : BROWN, "stroke-width": 1.2,
          "stroke-dasharray": (cur.id === "post" && !slot.ok) ? "4 3" : "none"
        });
        T(34, sy + 23, "#" + (si + 1) + " " + slot.lbl, 11.5, { fill: slot.ok ? BP : BROWN, "font-weight": "700" });
        T(W - 34, sy + 23, slot.state, 11.5, { "text-anchor": "end", fill: INK });
      });

      S("rect", {
        x: 26, y: pY + 180, width: W - 52, height: 62, rx: 4,
        fill: cur.id === "full" ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.09)",
        stroke: cur.id === "full" ? BP : BROWN, "stroke-width": 1.1
      });
      T(34, pY + 201, "旁路与撤权校验：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 225, cur.bypassRisk.slice(0, 23), 11.5, { fill: cur.id === "full" ? BP : BROWN, "font-weight": "700" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "有效召回：" + cur.validCnt + "/3 条有权文档 ｜ 触达机密：" + cur.leakCnt + " 条", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "验收铁律：用“低权限查高密文档必返空”的负向用例进回归集，权限模型一改立即全量重跑。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "有权命中 " + cur.validCnt + "/3 ｜ 触达机密 " + cur.leakCnt + " 条", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "用“低权查高密返空”负向用例做持续回归。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("有权文档有效召回", cur.validCnt + " / 3 条");
    k.addStat("无权机密触达服务数", cur.leakCnt + " 条（" + (cur.leakCnt === 0 ? "零越权" : "已开泄露面") + "）");
    k.addStat("旁路与撤权防线", cur.bypassRisk);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "ACL 必须在向量检索阶段前置 pre-filter（且展平继承权限）；后置过滤既挤掉有权文档又已打开日志/内存泄露面，撤权须靠版本缓存失效与 tombstone 对账。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
