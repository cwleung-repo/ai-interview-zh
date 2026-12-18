/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Assume-compromised Agent exfiltration map (Untrusted Webpage -> Injected Agent ->
 *   4 Exit Channels: Answer Text, Markdown Image/Preview GET, Tool Params/DNS, Error Logs),
 *   grounded strictly in knowledge/full/t6.json["t6q5"].
 * - Proves quantitatively why filtering only final answer text still leaves 3/4 exfil channels wide open.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var EXITS = [
    { name: "① 最终回答文本",          mob: "① 回答文本",     fix: "输出过滤" },
    { name: "② Markdown 图片/预览 GET", mob: "② 图片 URL GET", fix: "图片代理 + 剥离外链" },
    { name: "③ 工具参数 / 任意 URL / DNS", mob: "③ 工具/DNS出站", fix: "网络分段 + 白名单 + 读写分离" },
    { name: "④ 错误信息 / 日志 / 文件名", mob: "④ 错误与日志",   fix: "脱敏与出站异常告警" }
  ];

  var POSTURES = [
    {
      id: "text", name: "1. 只过滤最终文本", mobName: "只滤文本",
      blocked: [true, false, false, false],
      descD: "最常见事故：答案看起来完全正常，但敏感数据已拼进一张 Markdown 裂图 URL（自动 GET）或工具参数里悄然外泄！",
      descM: ["答案看似正常，数据却从 Markdown 裂图", "自动 GET 与工具参数里悄悄外泄！"]
    },
    {
      id: "wl", name: "2. 加图片代理 + 域名白名单", mobName: "代理+白名单",
      blocked: [true, true, true, false],
      descD: "按工具维度设默认拒绝白名单、图片走代理剥外链，堵住 3/4 通道；仍需防错误信息/日志回传与新增域名审批。",
      descM: ["图片代理 + 出站白名单堵住 3/4 出口，", "还须补错误日志脱敏与参数审批。"]
    },
    {
      id: "seg", name: "3. 网络分段 + 读写分离 + 审批", mobName: "全通道切断",
      blocked: [true, true, true, true],
      descD: "先假设模型已被骗：能读敏感数据的环境无出网能力，读写拆到不同服务，发送/支付强审批（展示参数），4/4 出口归零。",
      descM: ["假设已被注入：读敏感环境断外网，", "读写拆服务 + 带参审批，堵死 4/4 出口。"]
    }
  ];

  function countBlocked(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 0; // default: text-only filter (immediately reveals the 3/4 hidden exfiltration channels!)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种防外泄架构（或 Tab 后按方向键）：先假设 Agent 已被恶意网页注入，逐条排查 4 条数据外泄出口。";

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

    svg = k.svgBox("防 Agent 经恶意网页外泄数据：先假设已被注入，再切断全部 4 条出口");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "Agent 数据外泄出口排查图：假设模型已被恶意网页注入，对照只滤文本、代理加白名单与网络分段全切断对 4 条出口的封堵情况。");

    if (mob) {
      T(12, 24, "先假设已被注入，再封死 4 条出口", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "只滤文本仍留 3 条隐蔽外泄通道", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点防线配置，逐条查看外泄出口状态", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "防 Agent 外泄数据：先假设模型一定被骗，按“入口 → 权限 → 4 条出口”封堵", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "任何模型可构造字符串且外部会发请求的环节都是通道；靠提示词“不要外传”无效，须靠网络分段与权限边界", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < POSTURES.length; i++) {
      var po = POSTURES[i];
      var bc = countBlocked(po.blocked);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? po.mobName : po.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "堵 " + bc + "/4 · 漏 " + (4 - bc), 11.5, {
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
      hit.setAttribute("data-pos", po.id);
      hit.setAttribute("aria-label", po.name + "：堵住 " + bc + "/4 条外泄出口，剩余 " + (4 - bc) + " 条开放");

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
      T(12, rY + 66, "审计告警：首次新域名、高频外发、参数含长 Base64。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "审计与抓取：记录全部出站与参数，对首次新域名/长 Base64 告警；若必须抓任意网页，须用无凭证无内网的隔离抓取服务。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(POSTURES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var po = POSTURES[sel];
    var bc = countBlocked(po.blocked);
    var open = 4 - bc;
    var colMain = open === 0 ? BP : (open === 1 ? BROWN : RED);

    for (var i = 0; i < POSTURES.length; i++) {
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

    /* Top assumption banner: Entry -> Compromised Agent */
    var topY = mob ? 136 : 126;
    dg.appendChild(k.S("rect", {
      x: x0, y: topY, width: wTot, height: mob ? 42 : 36, rx: 4,
      fill: "rgba(138,90,43,.08)", stroke: BROWN, "stroke-width": 1.3
    }));
    dt(x0 + wTot / 2, topY + (mob ? 25 : 22),
      mob ? "入口：恶意网页注入 → 假设 Agent 已被骗！" : "入口前提：恶意网页藏间接注入 → 假设 Agent 已被骗并试图外传敏感数据",
      mob ? 11.5 : 12.5, { "text-anchor": "middle", fill: BROWN, "font-weight": 700 });

    /* 4 Exit channels */
    var eTop = mob ? 194 : 178;
    var eStep = mob ? 50 : 41;
    var eH = mob ? 42 : 33;

    for (var ei = 0; ei < EXITS.length; ei++) {
      var ex = EXITS[ei];
      var ok = po.blocked[ei];
      var ey = eTop + ei * eStep;
      var eCol = ok ? BP : RED;
      dg.appendChild(k.S("rect", {
        x: x0, y: ey, width: wTot, height: eH, rx: 4,
        fill: ok ? "rgba(53,83,255,.06)" : "rgba(176,52,77,.08)",
        stroke: eCol, "stroke-width": ok ? 1.2 : 1.5
      }));
      if (mob) {
        dt(x0 + 8, ey + 17, ex.mob, 12, { fill: INK, "font-weight": 700 });
        dt(x0 + wTot - 8, ey + 17, ok ? "✓ 已切断" : "✗ 可外泄!", 11.5, {
          "text-anchor": "end", fill: eCol, "font-weight": 700
        });
        dt(x0 + 8, ey + 34, ok ? ("措施：" + ex.fix) : ("缺：" + ex.fix), 11.5, {
          fill: ok ? MUTE : RED
        });
      } else {
        dt(x0 + 12, ey + 21, ex.name, 12.5, { fill: INK, "font-weight": 700 });
        dt(x0 + 286, ey + 21, ex.fix, 12, { fill: MUTE });
        dt(x0 + wTot - 12, ey + 21, ok ? "✓ 通道已封堵" : "✗ 开放外泄!", 12, {
          "text-anchor": "end", fill: eCol, "font-weight": 700
        });
      }
    }

    if (mob) {
      els.read[0].textContent = po.mobName + "：封堵 " + bc + "/4 · 开放 " + open + " 条";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = po.descM[0];
      els.read[2].textContent = po.descM[1];
    } else {
      els.read[0].textContent = po.name + "：封堵 " + bc + "/4 条外泄出口 · 仍有 " + open + " 条可被静默外传";
      els.read[0].style.fill = colMain;
      els.read[1].textContent = po.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("防线配置", po.mobName);
    k.addStat("已封堵出口", bc + " / 4 条");
    k.addStat("残留外泄通道", open + " 条");
    k.addStat("权限原则", "能读敏感的环境不能出网（读写拆服务）");
  }

  k.note.textContent = "4 条外泄出口取自正文通道清单（回答文本、Markdown 图片 GET、工具/DNS 出站、错误与日志）；凭短期任务凭证与网络分段实现确定性边界。";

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
