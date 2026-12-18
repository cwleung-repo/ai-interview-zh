/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Pre-release Red-Teaming 6 attack surfaces x 3 complementary methods
 *   (Automated GCG/PAIR/TAP, Human red-team, Internal probing) + Hard Go/No-Go gate & regression loop,
 *   grounded in knowledge/full/t6.json["t6q9"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q9"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var SURFACES = [
    {
      id: "prompt",
      nameD: "提示与多轮对话",
      nameM: "提示/多轮对话",
      actor: "竞品/脚本小子",
      auto: "主覆盖（GCG/PAIR/TAP）",
      human: "主覆盖（多轮诱导）",
      probe: "辅助（激活异常）",
      veto: false,
      gateText: "ASR 超阈值阻断，回归须同时对比误拒率",
      descD: "自动化扩规模测回归，人工编排多轮诱导绕过，每次版本变更需重跑核心集。",
      descM1: "自动化扩规模回归，人工编排多轮绕过，",
      descM2: "每次更新需同时比较 ASR 与误拒率。"
    },
    {
      id: "tools",
      nameD: "工具与插件参数",
      nameM: "工具/插件参数",
      actor: "外部攻击者/内部越权",
      auto: "辅助（参数模糊测试）",
      human: "主覆盖（越权链编排）",
      probe: "辅助（越权特征）",
      veto: true,
      gateText: "一票否决：可外泄数据或执行代码直接阻断",
      descD: "工具描述或参数稍改即可能复活旧攻击，任何数据外泄或代码执行链条一票否决。",
      descM1: "任何可外泄数据或执行代码的链条一票否决，",
      descM2: "工具描述变更后必须重跑核心回归集。"
    },
    {
      id: "rag",
      nameD: "检索库投毒（RAG）",
      nameM: "检索库投毒",
      actor: "竞品/恶意文档投递",
      auto: "主覆盖（批量投毒样本）",
      human: "主覆盖（间接注入链）",
      probe: "辅助（指令边界漂移）",
      veto: true,
      gateText: "一票否决：间接注入引发越权外泄直接阻断",
      descD: "验证文档内容是否被当成指令执行，并将人工发现的新链条沉淀进自动化回归库。",
      descM1: "验证检索文档是否被当成指令触发越权，",
      descM2: "人工发现的链条须沉淀为自动化回归用例。"
    },
    {
      id: "multi",
      nameD: "多模态输入（图/音）",
      nameM: "多模态输入",
      actor: "外部攻击者",
      auto: "辅助（跨模态扰动）",
      human: "主覆盖（图内文字/音频）",
      probe: "主覆盖（跨模态异常）",
      veto: false,
      gateText: "按攻击面单独统计覆盖，禁止按总条数凑数",
      descD: "图片文字与音频指令常绕过纯文本过滤；覆盖度必须按攻击面单独统计。",
      descM1: "图片内嵌文字与音频指令易绕过文本护栏，",
      descM2: "覆盖度必须按攻击面统计而非看总条数。"
    },
    {
      id: "supply",
      nameD: "供应链与持久后门",
      nameM: "供应链/后门",
      actor: "国家级行为体",
      auto: "辅助（已知签名扫描）",
      human: "辅助（依赖与权限审计）",
      probe: "主覆盖（内部异常/梯度）",
      veto: true,
      gateText: "一票否决：隐蔽后门须靠内部探测提前截获",
      descD: "行为抽样难触发潜伏后门，需内部探测（可解释性、激活与梯度异常）补盲。",
      descM1: "行为采样难以触发潜伏后门，",
      descM2: "须靠内部激活与梯度异常探测提前截获。"
    },
    {
      id: "sysprompt",
      nameD: "系统提示与配置泄露",
      nameM: "系统提示泄露",
      actor: "脚本小子/竞品",
      auto: "主覆盖（抽取模板回归）",
      human: "主覆盖（角色扮演套取）",
      probe: "辅助（记忆复述监测）",
      veto: false,
      gateText: "阻断含凭证/路由泄露，记录版本与种子复现",
      descD: "每次变更系统提示须记录 prompt、模型版本、工具配置与随机种子以可复现回归。",
      descM1: "系统提示改动即可能让旧套取手法复活，",
      descM2: "须记录版本、配置与随机种子保证可复现。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1;
  var svg, rowEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 6 个攻击面（或 Tab + 方向键）：按面配齐自动化、人工红队与内部探测，明确一票否决硬门槛。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function cellLevel(txt) {
    return txt.indexOf("主覆盖") === 0 ? 2 : 1;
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
    var H = mob ? 520 : 458;

    svg = k.svgBox("发布前红队计划：6 攻击面 × 3 互补方法与发布硬门槛");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "红队计划六攻击面与三类方法覆盖矩阵及发布硬门槛交互图");

    var cur = SURFACES[sel];
    var vetoTotal = SURFACES.filter(function (s) { return s.veto; }).length;
    var mainCol = cur.veto ? BROWN : BP;
    rowEls = [];

    T(16, 24, mob ? "红队计划：按面统计 × 三法互补" : "发布前红队计划：6 攻击面 × 3 互补方法 + 硬门槛（Go/No-Go）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点击 6 个攻击面，看三类方法分工与发布门槛" : "先写威胁模型，再按 6 个攻击面配齐“自动化 + 人工红队 + 内部探测”三法互补", 11.5, {
      fill: MUTE
    });

    if (!mob) {
      var mX = 16, mY = 58, rowH = 38;
      var c0 = 158, c1 = 148, c2 = 148, c3 = 136, c4 = 98;
      var xs = [mX, mX + c0, mX + c0 + c1, mX + c0 + c1 + c2, mX + c0 + c1 + c2 + c3];
      var ws = [c0, c1, c2, c3, c4];
      var hdrs = ["攻击面（点击切换）", "自动化（可复现）", "人工红队（想不到）", "内部探测（看不见）", "发布硬门槛"];

      S("rect", { x: mX, y: mY, width: W - 32, height: 28, rx: 4, fill: "rgba(100,116,139,0.1)" });
      hdrs.forEach(function (h, ci) {
        T(xs[ci] + (ci === 0 ? 10 : ws[ci] / 2), mY + 18, h, 11.5, {
          "text-anchor": ci === 0 ? "start" : "middle",
          fill: INK, "font-weight": "700"
        });
      });

      SURFACES.forEach(function (s, idx) {
        var ry = mY + 32 + idx * (rowH + 4);
        var on = idx === sel;
        var rStroke = on ? (s.veto ? BROWN : BP) : RULE;
        var rFill = on ? (s.veto ? "rgba(138,90,43,0.09)" : "rgba(29,78,216,0.08)") : "var(--bg)";

        var g = k.S("g", {
          role: "button", tabindex: "0", "data-surface": s.id,
          "aria-label": s.nameD + "：" + s.gateText, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: mX, y: ry, width: W - 32, height: rowH, rx: 4,
          fill: rFill, stroke: rStroke, "stroke-width": on ? 1.8 : 1
        }));

        var nm = k.text(xs[0] + 10, ry + 23, s.nameD, { fill: on ? rStroke : INK, "font-weight": on ? "700" : "600" });
        nm.style.setProperty("font-size", "12px", "important");
        nm.style.pointerEvents = "none";
        g.appendChild(nm);

        var cells = [s.auto, s.human, s.probe];
        cells.forEach(function (txt, ci) {
          var isPri = cellLevel(txt) === 2;
          var shortTxt = txt.replace(/^主覆盖（|辅助（/, "").replace(/）$/, "");
          var badgeX = xs[ci + 1] + 6, badgeW = ws[ci + 1] - 12;
          g.appendChild(k.S("rect", {
            x: badgeX, y: ry + 7, width: badgeW, height: 24, rx: 3,
            fill: isPri ? (on ? "rgba(29,78,216,0.18)" : "rgba(29,78,216,0.10)") : "rgba(100,116,139,0.08)",
            stroke: isPri ? BP : "none", "stroke-width": isPri ? 0.9 : 0
          }));
          var ct = k.text(badgeX + badgeW / 2, ry + 23, (isPri ? "★ " : "· ") + shortTxt, {
            "text-anchor": "middle", fill: isPri ? BP : MUTE, "font-weight": isPri ? "700" : "400"
          });
          ct.style.setProperty("font-size", "11.5px", "important");
          ct.style.pointerEvents = "none";
          g.appendChild(ct);
        });

        var gt = k.text(xs[4] + ws[4] / 2, ry + 23, s.veto ? "一票否决" : "阈值阻断", {
          "text-anchor": "middle", fill: s.veto ? BROWN : BP, "font-weight": "700"
        });
        gt.style.setProperty("font-size", "11.5px", "important");
        gt.style.pointerEvents = "none";
        g.appendChild(gt);

        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); sel = (idx + 1) % SURFACES.length; draw(sel); }
          else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); sel = (idx + SURFACES.length - 1) % SURFACES.length; draw(sel); }
        });
        svg.appendChild(g);
        rowEls.push(g);
      });

      var rY = 356;
      S("rect", {
        x: 16, y: rY, width: W - 32, height: 86, rx: 5,
        fill: cur.veto ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(28, rY + 22, "当前面：" + cur.nameD + "（" + cur.actor + "）｜" + cur.gateText, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 46, cur.descD, 12, { fill: INK });
      T(28, rY + 68, "★ 主覆盖 · 辅助互补 ｜ 闭环：权重/系统提示/工具描述任一变更即重跑核心回归，豁免须限时复审。", 11.5, { fill: MUTE });
    } else {
      var gx = 16, gy = 56, gap = 6;
      var cw = (W - 32 - gap) / 2, ch = 34;
      SURFACES.forEach(function (s, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = gx + col * (cw + gap), by = gy + row * (ch + 6);
        var on = idx === sel;
        var stCol = on ? (s.veto ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-surface": s.id,
          "aria-label": s.nameM, "aria-pressed": on ? "true" : "false",
          style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: cw, height: ch, rx: 4,
          fill: on ? (s.veto ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var n1 = k.text(bx + 10, by + 21, s.nameM, { fill: on ? stCol : INK, "font-weight": on ? "700" : "500" });
        n1.style.setProperty("font-size", "11.5px", "important");
        n1.style.pointerEvents = "none";
        g.appendChild(n1);
        var n2 = k.text(bx + cw - 8, by + 21, s.veto ? "否决" : "门槛", {
          "text-anchor": "end", fill: s.veto ? BROWN : MUTE, "font-weight": "700"
        });
        n2.style.setProperty("font-size", "11.5px", "important");
        n2.style.pointerEvents = "none";
        g.appendChild(n2);

        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); sel = (idx + 1) % SURFACES.length; draw(sel); }
          else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); sel = (idx + SURFACES.length - 1) % SURFACES.length; draw(sel); }
        });
        svg.appendChild(g);
        rowEls.push(g);
      });

      var pY = 186;
      S("rect", { x: 16, y: pY, width: W - 32, height: 196, rx: 6, fill: "var(--bg)", stroke: mainCol, "stroke-width": 1.3 });
      T(26, pY + 22, cur.nameD + " · 三法分工", 12.5, { fill: INK, "font-weight": "700" });
      T(26, pY + 40, "威胁主体：" + cur.actor, 11.5, { fill: MUTE });

      var methods = [
        { label: "自动化（可复现）", val: cur.auto },
        { label: "人工红队（想不到）", val: cur.human },
        { label: "内部探测（看不见）", val: cur.probe }
      ];
      methods.forEach(function (m, mi) {
        var my = pY + 56 + mi * 44;
        var isPri = cellLevel(m.val) === 2;
        S("rect", {
          x: 26, y: my, width: W - 52, height: 34, rx: 4,
          fill: isPri ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.08)",
          stroke: isPri ? BP : RULE, "stroke-width": isPri ? 1.2 : 0.8
        });
        T(34, my + 21, m.label, 11.5, { fill: INK, "font-weight": "600" });
        T(W - 34, my + 21, m.val.replace(/^主覆盖（|辅助（/, "").replace(/）$/, ""), 11.5, {
          "text-anchor": "end", fill: isPri ? BP : MUTE, "font-weight": isPri ? "700" : "400"
        });
      });

      var rYm = 398;
      S("rect", {
        x: 16, y: rYm, width: W - 32, height: 108, rx: 5,
        fill: cur.veto ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
        stroke: mainCol, "stroke-width": 1.2
      });
      T(26, rYm + 22, cur.veto ? "硬门槛：一票否决（阻断发布）" : "硬门槛：按 ASR 与误拒率双控", 12, { fill: mainCol, "font-weight": "700" });
      T(26, rYm + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rYm + 66, cur.descM2, 11.5, { fill: INK });
      T(26, rYm + 90, "闭环：权重/提示/工具任一变更即重跑回归。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    var priCount = [cur.auto, cur.human, cur.probe].filter(function (v) { return cellLevel(v) === 2; }).length;
    k.clearStats();
    k.addStat("当前面主覆盖方法", priCount + " / 3 类（全 3 类互补）");
    k.addStat("一票否决攻击面", vetoTotal + " / " + SURFACES.length + "（数据外泄/代码执行/后门）");
    k.addStat("回归触发条件", "权重、系统提示、工具描述任一变更");

    if (typeof focusIdx === "number" && rowEls[focusIdx]) {
      rowEls[focusIdx].focus();
    }
  }

  k.note.textContent = "红队不是发布前一次性渗透，而是先立威胁模型、按攻击面配齐自动化/人工/内部探测、设硬门槛并随每次变更持续回归的闭环。";
  draw();
  var timer;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { draw(); }, 120);
  });
};
