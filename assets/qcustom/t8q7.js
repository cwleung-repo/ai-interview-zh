/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: 3-signal action-item owner voting (Voiceprint + Named-in-Dialogue + Follow-up Claim)
 *   paired with multi-track capture & topic-segmented summary, grounded in knowledge/full/t8.json["t8q7"].
 * - Computes exact signal consensus (x/3) and enforces confirm-before-ticket when confidence is low.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var SIGNALS = [
    { n: "① 声纹 + 日历对齐", mob: "① 声纹对齐" },
    { n: "② 对话中被点名",    mob: "② 被点名" },
    { n: "③ 后续对话认领",    mob: "③ 后续认领" }
  ];

  var CASES = [
    {
      id: "clear", name: "1. 明确认领（3/3 信号）", mobName: "3/3 认领",
      votes: [true, true, true], track: "多轨（每人一路）",
      quote: "“@小陈 下周三前发压测报告。” — 小陈：“好，我来跟进。”",
      mobQuote: "“@小陈 下周三前发报告”→“好，我跟进”",
      owner: "小陈（待用户一键确认）", deadline: "2026-12-23（相对时间转绝对+时区）",
      action: "生成待办草稿（4/4 字段齐全）→ 确认后写入",
      descD: "三信号一致且多轨无重叠混音：换算相对日期为绝对日期+时区，附原文引用与时间戳，经用户确认后按会议权限写入。",
      descM: ["三信号一致，换算绝对日期与时区，", "带原文引用与时间戳，确认后再建单。"]
    },
    {
      id: "overlap", name: "2. 单轨短句重叠（1/3 信号）", mobName: "1/3 重叠",
      votes: [true, false, false], track: "单轨混音（频谱混叠）",
      quote: "（多人重叠+笑声）“行，那个周五前弄好。”",
      mobQuote: "（重叠+笑声）“行，那个周五前弄好”",
      owner: "未知（禁止硬指派）", deadline: "待确认（须人工指定 owner）",
      action: "标“未知”留人工确认（宁可漏派，绝不乱派）",
      descD: "单轨重叠与笑声会让声纹聚类出错：仅 1/3 信号绝不自动建单，宁可标未知也不把待办派给错人。",
      descM: ["短句重叠易聚错，仅 1/3 信号：", "标未知待人工确认，宁漏派不乱派。"]
    },
    {
      id: "bilingual", name: "3. 跨语种双语发言（2/3 信号）", mobName: "2/3 跨语种",
      votes: [true, false, true], track: "多语种声纹嵌入（不硬做 LID）",
      quote: "“I'll handle the API migration — 明早同步大家。”",
      mobQuote: "“I'll handle migration — 明早同步”",
      owner: "Alex（同一说话人未拆裂）", deadline: "2026-12-19（按会议日+时区换算）",
      action: "2/3 信号匹配 → 进确认列表，沿用会议可见权限",
      descD: "跨语言会议用多语种声纹嵌入即可；语种识别（LID）只用于 ASR 路由而非聚类前提，硬做 LID 会把同一双语人拆成两人。",
      descM: ["用多语种声纹，LID 只路由 ASR，", "不作聚类前提，避免拆裂双语说话人。"]
    }
  ];

  function voteCount(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: 1/3 single-track overlap (spotlights the core diarization/owner failure mode)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点三种会议片段（或 Tab 后按方向键）：归属错比摘要差更严重，用三信号投票且低置信宁标未知不乱派。";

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

    svg = k.svgBox("会议助手：三信号待办归属投票 + 分段滚动摘要 + 隐私合规边界");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "会议助手待办归属三信号投票图：对比 3/3 明确认领、1/3 单轨重叠短句与 2/3 跨语种发言的归属判定与建单策略。");

    if (mob) {
      T(12, 24, "会议助手：三信号投票定 Owner", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "低置信宁标未知，绝不乱派待办", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点 3 类发言片段，查看投票与待办字段", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "会议助手：声纹 + 点名 + 认领三信号投票定 Owner，低置信宁标未知不乱派", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "优先多轨采集与议程热词表；长会议按话题分段摘要再滚动合并（保留时间戳与原话引用回跳核对）", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 6 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 2) / 3;

    for (var i = 0; i < CASES.length; i++) {
      var ca = CASES[i];
      var vc = voteCount(ca.votes);
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? ca.mobName : ca.name, mob ? 12 : 12.5, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, vc + "/3 信号 · " + (vc >= 2 ? "可提名" : "标未知"), 11.5, {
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
      hit.setAttribute("data-case", ca.id);
      hit.setAttribute("aria-label", ca.name + "：" + vc + "/3 信号，" + ca.owner);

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
      T(12, rY + 66, "隐私合规：事先同意、中途停录、日志不留原文、沿用权限。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "隐私与集成：录音须事先同意且支持中途停录；摘要日志不留原文，集成到文档/IM 严格沿用原会议可见权限。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(CASES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var ca = CASES[sel];
    var vc = voteCount(ca.votes);
    var colMain = vc === 3 ? BP : (vc === 1 ? RED : BROWN);

    for (var i = 0; i < CASES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 0 ? BP : (i === 1 ? RED : BROWN)) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 0 ? "rgba(53,83,255,.08)" : (i === 1 ? "rgba(176,52,77,.08)" : "rgba(138,90,43,.09)")) : "none";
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

    /* Transcript snippet box */
    var qY = mob ? 136 : 126;
    dg.appendChild(k.S("rect", {
      x: x0, y: qY, width: wTot, height: mob ? 52 : 48, rx: 4,
      fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1.2
    }));
    dt(x0 + 10, qY + 19, "采集路径：" + ca.track, 11.5, { fill: MUTE, "font-weight": 600 });
    dt(x0 + 10, qY + (mob ? 40 : 38), mob ? ca.mobQuote : ca.quote, mob ? 11.5 : 12.5, { fill: INK, "font-weight": 700 });

    /* 3 Signal voting cards */
    var sY = mob ? 202 : 188;
    var sGap = mob ? 6 : 14;
    var sW = (wTot - sGap * 2) / 3;
    var sH = 54;
    for (var si = 0; si < 3; si++) {
      var ok = ca.votes[si];
      var sx = x0 + si * (sW + sGap);
      var sCol = ok ? BP : MUTE;
      dg.appendChild(k.S("rect", {
        x: sx, y: sY, width: sW, height: sH, rx: 4,
        fill: ok ? "rgba(53,83,255,.09)" : "none",
        stroke: sCol, "stroke-width": ok ? 1.5 : 1,
        "stroke-dasharray": ok ? "none" : "4 3"
      }));
      dt(sx + sW / 2, sY + 22, mob ? SIGNALS[si].mob : SIGNALS[si].n, mob ? 11.5 : 12.5, {
        "text-anchor": "middle", fill: ok ? BP : MUTE, "font-weight": 700
      });
      dt(sx + sW / 2, sY + 42, ok ? "✓ 命中" : "✗ 无信号", 11.5, {
        "text-anchor": "middle", fill: ok ? BP : MUTE, "font-weight": ok ? 700 : 400
      });
    }

    /* Action-item output card */
    var oY = mob ? 272 : 258;
    var oH = mob ? 118 : 82;
    dg.appendChild(k.S("rect", {
      x: x0, y: oY, width: wTot, height: oH, rx: 4,
      fill: vc === 1 ? "rgba(176,52,77,.07)" : "rgba(53,83,255,.06)",
      stroke: colMain, "stroke-width": 1.4
    }));
    dt(x0 + 10, oY + 21, "待办判定（" + vc + "/3 信号投票）→ " + (vc >= 2 ? "生成待办草稿" : "阻断自动派单"), 12, {
      fill: colMain, "font-weight": 700
    });
    if (mob) {
      dt(x0 + 10, oY + 44, "Owner：" + ca.owner, 11.5, { fill: INK, "font-weight": 600 });
      dt(x0 + 10, oY + 66, "期限：" + ca.deadline, 11.5, { fill: INK });
      dt(x0 + 10, oY + 88, "动作：" + ca.action.slice(0, 24), 11.5, { fill: colMain });
      dt(x0 + 10, oY + 108, "摘要：按话题分段 + 滚动合并 + 原话引用", 11.5, { fill: MUTE });
    } else {
      dt(x0 + 10, oY + 46, "Owner：" + ca.owner + "   |   Deadline：" + ca.deadline, 12, { fill: INK, "font-weight": 600 });
      dt(x0 + 10, oY + 69, "写入门禁：" + ca.action + "（附原文引用 + 时间戳）", 12, { fill: colMain });
    }

    if (mob) {
      els.read[0].textContent = ca.mobName + "：" + ca.owner;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = ca.descM[0];
      els.read[2].textContent = ca.descM[1];
    } else {
      els.read[0].textContent = ca.name + "：三信号投票 " + vc + "/3 · Owner＝" + ca.owner;
      els.read[0].style.fill = colMain;
      els.read[1].textContent = ca.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("信号共识", vc + " / 3（声纹 / 点名 / 认领）");
    k.addStat("采集与声纹", ca.track);
    k.addStat("Owner 归属", ca.owner);
    k.addStat("摘要架构", "话题分段摘要 → 滚动合并 + 时间戳引用");
  }

  k.note.textContent = "待办必须携带 owner、绝对日期、原文引用与时间戳并在写入任务系统前经用户确认；切勿把两小时全文一次塞给模型或仅靠声纹硬派单。";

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
