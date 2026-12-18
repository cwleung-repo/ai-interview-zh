/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 4-store PII propagation & deletion verification map (Logs/Trace, Cache, Vector Index,
 *   Backups/Training Data), grounded strictly in knowledge/full/t6.json["t6q6"].
 * - Exposes the #1 failure mode: masking only in the UI leaves plaintext across all 4 backend stores,
 *   and proves why pre-write redaction (Regex + NER) + verifiable deletion receipts are mandatory.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STORES = [
    { name: "① 应用日志 / Trace",  mob: "① 日志/Trace" },
    { name: "② 语义与响应缓存",    mob: "② 响应缓存" },
    { name: "③ 向量索引 / 检索库", mob: "③ 向量索引" },
    { name: "④ 备份 / 训练语料",   mob: "④ 备份/训练" }
  ];

  var MODES = [
    {
      id: "ui", name: "1. 仅前端展示层打码", mobName: "仅前端打码",
      clean: [false, false, false, false],
      delReceipt: "虚假（仅关工单，下游全留明文）",
      states: ["明文落盘（最大事故源）", "明文缓存", "明文嵌入留存", "扩散进备份与训练集"],
      descD: "最常见事故：界面上打了星号以为脱敏完成，但后端日志、trace、缓存与备份全存明文，事后清洗已扩散到下游！",
      descM: ["前端打码只是假象：日志、缓存与备份", "全存明文，事后清洗已扩散到下游！"]
    },
    {
      id: "post", name: "2. 落盘后定时清洗", mobName: "事后清洗",
      clean: [true, false, false, false],
      delReceipt: "不完整（缓存/向量/备份漏删）",
      states: ["已脱敏（但写入窗口曾暴露）", "缓存未联动清除", "向量块仍可反查", "快照备份残留明文"],
      descD: "脱敏晚了一步：数据落盘后再清洗，往往已被同步进备份、向量索引与第三方 API 日志，删除请求无法穿透。",
      descM: ["落盘后再清洗已扩散进缓存、索引与备份，", "删除请求无法穿透，留合规隐患。"]
    },
    {
      id: "pre", name: "3. 最小化 + 写入前脱敏 + 删除回执", mobName: "写前脱敏+回执",
      clean: [true, true, true, true],
      delReceipt: "可验证（4/4 抽查确认取不到）",
      states: ["写前正则+NER 脱敏 + 采样短留", "按租户隔离 + 删除联动失效", "同步删向量与倒排索引", "去标识 + 成员推断测记忆化"],
      descD: "输入最小化 + 写入前正则（证件/手机/卡号）与 NER（姓名/机构）双检偏召回；删除请求传播全链并抽查验证回执。",
      descM: ["最小化 + 写前正则/NER 双检脱敏；", "删除穿透 4 层并抽查确认取不到。"]
    }
  ];

  function countClean(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 2; // default: pre-write redaction + deletion receipt
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种 PII 治理方案（或 Tab 后按方向键）：脱敏必须在写入前完成，且删除请求必须穿透索引、缓存与备份。";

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

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 446;

    svg = k.svgBox("PII 全链路治理：写入前正则+NER 脱敏，删除穿透 4 类后端存储");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "PII 存储与删除传播图：对比仅前端打码、事后清洗与写入前脱敏在日志、缓存、向量库与备份 4 类后端存储中的明文暴露风险。");

    if (mob) {
      T(12, 24, "PII 脱敏必须在写入前完成", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "前端打码＝后端 4 处全留明文", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点治理方案，检查 4 类存储暴露面", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "PII 治理三原则：最小化收集、写入前脱敏（正则+NER）、删除可验证穿透", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "日志与 Trace 是最常见事故源；对照三种方案在 4 类后端存储中的明文暴露与删除回执", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      var cc = countClean(m.clean);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? m.mobName : m.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "安全 " + cc + "/4 处", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-mode", m.id);
      hit.setAttribute("aria-label", m.name + "：安全受控 " + cc + "/4 类存储");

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
            e.preventDefault(); select(Math.min(2, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(2, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "第三方 API 须合同约定不训练、驻留地与子处理者年审。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "供应商与训练合规：外部 API 须合同明确不用于训练、数据驻留与子处理者年审；模型用成员推断/canary 测记忆化。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(MODES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var m = MODES[sel];
    var cc = countClean(m.clean);
    var leaks = 4 - cc;
    var colMain = leaks === 0 ? BP : (sel === 1 ? BROWN : RED);

    for (var i = 0; i < MODES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 2 ? BP : (i === 1 ? BROWN : RED)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 2 ? "rgba(53,83,255,.08)" : (i === 1 ? "rgba(138,90,43,.09)" : "rgba(176,52,77,.08)")) : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    var x0 = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;

    /* Ingestion redaction gate banner */
    var gY = mob ? 136 : 126;
    dg.appendChild(k.S("rect", {
      x: x0, y: gY, width: wTot, height: mob ? 42 : 36, rx: 4,
      fill: sel === 2 ? "rgba(53,83,255,.08)" : "rgba(176,52,77,.07)",
      stroke: colMain, "stroke-width": 1.3
    }));
    dt(x0 + wTot / 2, gY + (mob ? 25 : 22),
      sel === 2
        ? (mob ? "写入前闸门：正则(证件/手机) + NER(姓名/机构)" : "写入前脱敏闸门（偏召回）：正则（证件/手机/银行卡）+ NER（姓名/机构/地址）")
        : (mob ? "缺写入前脱敏 → 明文直接流入下游存储！" : "缺少写入前脱敏闸门：含 PII 的原始 Prompt 直接进入后端持久化链路"),
      mob ? 11.5 : 12, { "text-anchor": "middle", fill: colMain, "font-weight": 700 });

    /* 4 backend stores */
    var sTop = mob ? 194 : 178;
    var sStep = mob ? 50 : 41;
    var sH = mob ? 42 : 33;

    for (var si = 0; si < STORES.length; si++) {
      var ok = m.clean[si];
      var sy = sTop + si * sStep;
      var sCol = ok ? BP : RED;
      dg.appendChild(k.S("rect", {
        x: x0, y: sy, width: wTot, height: sH, rx: 4,
        fill: ok ? "rgba(53,83,255,.06)" : "rgba(176,52,77,.08)",
        stroke: sCol, "stroke-width": ok ? 1.2 : 1.5
      }));
      if (mob) {
        dt(x0 + 8, sy + 17, STORES[si].mob, 12, { fill: INK, "font-weight": 700 });
        dt(x0 + wTot - 8, sy + 17, ok ? "✓ 受控" : "✗ 明文暴露!", 11.5, {
          "text-anchor": "end", fill: sCol, "font-weight": 700
        });
        dt(x0 + 8, sy + 34, m.states[si], 11.5, { fill: ok ? MUTE : RED });
      } else {
        dt(x0 + 12, sy + 21, STORES[si].name, 12.5, { fill: INK, "font-weight": 700 });
        dt(x0 + 210, sy + 21, m.states[si], 12, { fill: ok ? INK : RED });
        dt(x0 + wTot - 12, sy + 21, ok ? "✓ 脱敏 / 可验删" : "✗ 明文残留!", 12, {
          "text-anchor": "end", fill: sCol, "font-weight": 700
        });
      }
    }

    if (mob) {
      els.read[0].textContent = m.mobName + "：受控 " + cc + "/4 · 明文漏 " + leaks + " 处";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descM[0];
      els.read[2].textContent = m.descM[1];
    } else {
      els.read[0].textContent = m.name + "：安全受控 " + cc + "/4 存储 · 删除回执＝" + m.delReceipt;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = m.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("治理方案", m.mobName);
    k.addStat("后端受控存储", cc + " / 4 类");
    k.addStat("明文暴露面", leaks + " 处");
    k.addStat("删除回执", m.delReceipt);
  }

  k.note.textContent = "结构覆盖正文 4 类后端存储（日志/Trace、缓存、向量库、备份与训练）；排障需要原文须走临时授权与审计，不可默认长期留存。";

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
