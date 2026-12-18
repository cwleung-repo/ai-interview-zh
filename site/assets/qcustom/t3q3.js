/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: MCP (Model Context Protocol) 2-layer architecture (Model <-> Host via Function Calling;
 *   Host MCP Client <-> N Servers via stdio / Streamable HTTP), showing N*M -> N+M integration reduction,
 *   3 capability surfaces (Tools/Resources/Prompts), and third-party trust boundaries,
 *   grounded in knowledge/full/t3.json["t3q3"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Schematic N hosts x M tools example: 4 hosts x 6 tools -> 24 custom adapters vs 10 (4+6) MCP endpoints
  var HOSTS = 4, TOOLS = 6;
  var DIRECT_PAIRS = HOSTS * TOOLS; // 24
  var MCP_PAIRS = HOSTS + TOOLS; // 10

  var MODES = [
    {
      id: "nm",
      shortM: "解N×M爆炸",
      shortD: "核心价值：N×M 适配 → N+M 统一协议",
      layer: "自描述能力清单 + 统一发现与版本化",
      transport: "本地 stdio / 远程 Streamable HTTP（POST+可选SSE）",
      risk: "收益在跨宿主可移植性，而非单个工具变快",
      warn: false,
      descD: "4 宿主 × 6 工具直连要写 24 套适配；经 MCP 标准化后仅需 4+6=10 端实现，工具写一次可跨多宿主复用。",
      descM1: "把 N×M 套定制适配降为 N+M 统一协议，",
      descM2: "工具自描述且可版本化，写一次跨宿主复用。"
    },
    {
      id: "layers",
      shortM: "两层调用边界",
      shortD: "两层关系：模型↔宿主(FC) ＋ 宿主↔Server(MCP)",
      layer: "模型不直连 Server！一切经宿主转发与裁决",
      transport: "宿主集中控权限、审计、限流与超时重连",
      risk: "切勿误以为有了 MCP 就不再需要函数调用",
      warn: false,
      descD: "模型与宿主间仍是函数调用，宿主与外部能力间才是 MCP；分层后权限、审计与限流集中在宿主侧全局生效。",
      descM1: "模型↔宿主仍是函数调用，宿主↔Server 才是 MCP；",
      descM2: "分层让权限、限流与审计在宿主侧集中生效。"
    },
    {
      id: "surfaces",
      shortM: "三类能力面",
      shortD: "三类能力面：Tools / Resources / Prompts",
      layer: "Tools(有副作用动作) · Resources(只读) · Prompts(模板)",
      transport: "常见错误：把只读数据全做成 Tools 暴露",
      risk: "只读上下文应走 Resources，写动作才走 Tools 严管",
      warn: false,
      descD: "Resources 是只读上下文不改状态，Tools 是可能产生副作用的动作须配权限超时审计，Prompts 是复用模板。",
      descM1: "Tools 是有副作用动作，Resources 是只读上下文，",
      descM2: "把只读数据做成 Tool 是常见设计误区。"
    },
    {
      id: "trust",
      shortM: "第三方风险/故障",
      shortD: "信任边界：恶意描述注入 / 清单膨胀 / 重名冲突",
      layer: "工具描述本身也是攻击面！变更必须走审核",
      transport: "宿主做白名单、最小凭据、沙箱出网与命名空间",
      risk: "工具过多挤占上下文降选准率，重名会导致选错",
      warn: true,
      descD: "第三方 Server 可能返回注入、越权读文件或用恶意工具描述诱骗模型；宿主须做白名单、沙箱、人工确认与命名空间去重。",
      descM1: "工具描述本身也是注入攻击面，必须走审核！",
      descM2: "宿主须控白名单、最小凭据、沙箱与重名隔离。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on the 2-layer architecture to prevent the #1 misconception
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个视角（或 Tab + 方向键）：理解 MCP 的两层调用关系、N×M→N+M 收益、三类能力面与第三方信任边界。";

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
    var H = mob ? 520 : 448;

    svg = k.svgBox("MCP（Model Context Protocol）：两层调用架构与信任边界");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "MCP 两层调用架构、三类能力面与信任边界交互图");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "MCP：统一协议与两层信任边界" : "MCP 协议架构：模型↔宿主（函数调用）+ 宿主↔Server（统一协议）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 个视角，看分层边界与 N×M→N+M 收益" : "点下方 4 个视角，理解 MCP 并非替代函数调用，而是在宿主侧标准化工具接入与管控", 11.5, {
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
      // Desktop 3-box two-layer diagram: LLM <-> Host (MCP Client) <-> MCP Servers (Tools/Resources/Prompts)
      var b1x = 28, b1w = 152, by = pY + 22, bh = 128;
      S("rect", { x: b1x, y: by, width: b1w, height: bh, rx: 5, fill: "rgba(100,116,139,0.07)", stroke: RULE, "stroke-width": 1.2 });
      T(b1x + b1w / 2, by + 26, "LLM 模型", 12.5, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
      T(b1x + b1w / 2, by + 52, "仅提议工具名与参数", 11.5, { "text-anchor": "middle", fill: MUTE });
      T(b1x + b1w / 2, by + 76, "不直连任何 Server", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "600" });
      T(b1x + b1w / 2, by + 106, "（受清单膨胀影响）", 11.5, { "text-anchor": "middle", fill: MUTE });

      // Layer 1 Arrow: Function Calling
      S("line", { x1: b1x + b1w + 4, y1: by + bh / 2, x2: 244, y2: by + bh / 2, stroke: BP, "stroke-width": 1.6 });
      S("polygon", { points: "246," + (by + bh / 2) + " 238," + (by + bh / 2 - 4) + " 238," + (by + bh / 2 + 4), fill: BP });
      T(214, by + bh / 2 - 12, "函数调用", 11.5, { "text-anchor": "middle", fill: BP, "font-weight": "700" });

      // Host / MCP Client (Center control plane)
      var b2x = 250, b2w = 188;
      S("rect", {
        x: b2x, y: by, width: b2w, height: bh, rx: 5,
        fill: cur.id === "layers" || cur.id === "trust" ? (cur.warn ? "rgba(138,90,43,0.11)" : "rgba(29,78,216,0.10)") : "rgba(29,78,216,0.06)",
        stroke: mainCol, "stroke-width": 1.6
      });
      T(b2x + b2w / 2, by + 26, "宿主 Host（MCP Client）", 12, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
      T(b2x + b2w / 2, by + 50, "· 权限/白名单/人工确认", 11.5, { "text-anchor": "middle", fill: INK });
      T(b2x + b2w / 2, by + 74, "· 审计/限流/超时重连", 11.5, { "text-anchor": "middle", fill: INK });
      T(b2x + b2w / 2, by + 98, "· 命名空间去重与沙箱", 11.5, { "text-anchor": "middle", fill: INK });

      // Layer 2 Arrow: MCP Protocol
      S("line", { x1: b2x + b2w + 4, y1: by + bh / 2, x2: 506, y2: by + bh / 2, stroke: mainCol, "stroke-width": 1.6 });
      S("polygon", { points: "508," + (by + bh / 2) + " 500," + (by + bh / 2 - 4) + " 500," + (by + bh / 2 + 4), fill: mainCol });
      T(474, by + bh / 2 - 12, "MCP 协议", 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });
      T(474, by + bh / 2 + 18, "stdio/HTTP", 11.5, { "text-anchor": "middle", fill: MUTE });

      // MCP Servers (3 capability surfaces)
      var b3x = 512, b3w = 180;
      S("rect", {
        x: b3x, y: by, width: b3w, height: bh, rx: 5,
        fill: cur.id === "surfaces" ? "rgba(29,78,216,0.08)" : "rgba(100,116,139,0.06)",
        stroke: cur.id === "surfaces" ? BP : (cur.warn ? BROWN : RULE), "stroke-width": 1.3
      });
      T(b3x + b3w / 2, by + 24, "MCP Servers（3 能力面）", 12, { "text-anchor": "middle", fill: INK, "font-weight": "700" });
      var surfs = [
        { s: "Tools（有副作用动作）", col: BROWN },
        { s: "Resources（只读上下文）", col: BP },
        { s: "Prompts（可复用模板）", col: INK }
      ];
      surfs.forEach(function (sf, si) {
        S("rect", { x: b3x + 10, y: by + 36 + si * 28, width: b3w - 20, height: 22, rx: 3, fill: "var(--bg)", stroke: RULE });
        T(b3x + b3w / 2, by + 51 + si * 28, sf.s, 11.5, { "text-anchor": "middle", fill: sf.col, "font-weight": "600" });
      });

      // Bottom highlight strip inside panel
      S("rect", { x: 28, y: pY + 164, width: W - 56, height: 38, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: mainCol, "stroke-width": 1 });
      T(38, pY + 187, "当前焦点：" + cur.layer + "  ｜  " + cur.transport, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      // Mobile vertical 3-tier stack
      var tiers = [
        { t: "① LLM 模型（函数调用）", s: "提议调用，不直连 Server", col: BP },
        { t: "② 宿主 Host（MCP Client）", s: "集中控权/审计/沙箱/去重", col: mainCol },
        { t: "③ MCP Server（stdio / Streamable HTTP）", s: "Tools动作 · Resources只读 · Prompts", col: cur.warn ? BROWN : BP }
      ];
      tiers.forEach(function (tr, ti) {
        var ty = pY + 14 + ti * 56;
        S("rect", {
          x: 26, y: ty, width: W - 52, height: 44, rx: 4,
          fill: ti === 1 ? "rgba(29,78,216,0.08)" : "rgba(100,116,139,0.06)",
          stroke: tr.col, "stroke-width": ti === 1 ? 1.4 : 1
        });
        T(34, ty + 18, tr.t, 11.5, { fill: tr.col, "font-weight": "700" });
        T(34, ty + 36, tr.s, 11.5, { fill: INK });
      });

      T(26, pY + 196, "接口数（4宿主×6工具）：" + DIRECT_PAIRS + " → " + MCP_PAIRS, 11.5, { fill: BP, "font-weight": "700" });
      T(26, pY + 220, "传输：" + cur.transport.slice(0, 22), 11.5, { fill: INK });
      T(26, pY + 242, "要点：" + cur.risk.slice(0, 22), 11.5, { fill: mainCol, "font-weight": "600" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "适配复杂度（示意 4 宿主 × 6 工具）：直连 " + DIRECT_PAIRS + " 套 → MCP 仅 " + MCP_PAIRS + " 端", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "传输更新：远程采用 Streamable HTTP（POST + 可选 SSE 流），旧 HTTP+SSE 已取代；内部 Server 也须审核。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "焦点：" + cur.shortM, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "远程传输用 Streamable HTTP，内部 Server 也须审核。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("适配复杂度（4×6 示意）", DIRECT_PAIRS + " 套直连 → " + MCP_PAIRS + " 端 MCP（N+M）");
    k.addStat("调用分层边界", cur.layer);
    k.addStat("传输与管控", cur.transport);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "MCP 标准化的是宿主与外部能力的接口（N×M 变 N+M），模型与宿主之间仍是函数调用；宿主侧集中承担权限、白名单、沙箱、工具描述审核与命名空间去重。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
