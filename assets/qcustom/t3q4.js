/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Tool Schema Context Tax & Selection-Confusion Inflection (30–50 visible tools)
 *   comparing Flat Exposure vs Intent-Based Hierarchical Routing, grounded strictly in t3.json["t3q4"].
 * - Exact token budget math: ~180 tokens/tool schema (disclosed schematic constant 示意) against a 32k context
 *   window; Hierarchical routing of 80 tools into 8 intent groups exposes only 8 + 6 = 14 schemas (-82.5% tokens!).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q4"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "图示设计：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var TOK_PER_TOOL = 180; // schematic average JSON schema + description tokens (示意)
  var CTX = 32000;

  var CONFIGS = [
    {
      name: "8 个工具（扁平）", mobName: "8 扁平", total: 8, vis: 8, hops: 1, zone: "健康清晰区", good: true,
      descD: "工具少且语义边界清晰：动宾命名（查订单/改地址）+ 扁平枚举参数，一次选择准确率极高。",
      descM: ["8 个工具语义清晰、无同义词冲突，", "仅占 32k 窗口 4.5%，扁平暴露最优。"]
    },
    {
      name: "20 个工具（扁平）", mobName: "20 扁平", total: 20, vis: 20, hops: 1, zone: "注意相似描述", good: true,
      descD: "若存在功能重叠的别名工具，此时已开始选错；描述须写清「何时用、何时不用」并附反例。",
      descM: ["20 工具尚可扁平，但禁留别名工具；", "描述必写「何时不用」并附反例。"]
    },
    {
      name: "40 个工具（拐点区）", mobName: "40 拐点", total: 40, vis: 40, hops: 1, zone: "30–50 经验拐点", good: false,
      descD: "进入 Anthropic 文档指出的 30–50 经验拐点：仅 Schema 就吃掉 7.2k token（22.5%），误选率上升。",
      descM: ["落入 30–50 经验拐点：Schema 吃掉", "7.2k token（22.5%），模型易选错。"]
    },
    {
      name: "80 个工具（全扁平）", mobName: "80 全扁平", total: 80, vis: 80, hops: 1, zone: "严重过载区", good: false,
      descD: "用户还没说话，80 份 Schema 已先占走 14.4k（45% 窗口），相似工具密集撞车，必须规模化改造。",
      descM: ["未开口先占走 45% 上下文（14.4k）！", "工具描述密集冲突，必须改分层或 SDK。"]
    },
    {
      name: "80 工具→分层路由", mobName: "80→分层", total: 80, vis: 14, hops: 2, zone: "分层收敛（推荐）", good: true,
      descD: "按用户意图分 8 组（不按组织架构），首跳选组再暴露组内 6 个：可见数压至 14，Schema 省 82.5%！",
      descM: ["按用户意图分 8 组，首跳选组再露 6 个：", "可见数 80→14，Schema 省 82.5%！"]
    }
  ];

  var cur = 4; // start on hierarchical routing so contrast with 80 flat is immediately obvious
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选不同工具数量与分层方案，对比 Schema 占用的上下文预算与 30–50 经验拐点（示意）。";

  function calc(c) {
    var toks = c.vis * TOK_PER_TOOL;
    var pct = (toks / CTX) * 100;
    return { toks: toks, pct: pct };
  }

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CONFIGS[cur];
    var m = calc(c);

    var svg = k.svgBox("Agent 工具规模化：Schema 上下文税与分层路由（30–50 经验拐点）");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "不同可见工具数量的 Schema Token 占用与分层路由降本交互对比图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "工具规模化：Schema 税与分层路由" : "工具设计规模化：Schema 上下文占用与 30–50 经验拐点（按意图分层）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "按 180 tok/工具、32k 窗口估算（示意）" : "每工具 Schema 约 180 tokens（示意），基准上下文 32k；拐点看「语义可区分度」而非死数字", 11.5, { fill: MUTE }));

    // 5 selector buttons
    var btnH = 32, gap = 6;
    CONFIGS.forEach(function (item, idx) {
      var bx, by, bw;
      if (mob) {
        var r = idx < 3 ? 0 : 1, col = idx < 3 ? idx : idx - 3, cols = r === 0 ? 3 : 2;
        bw = (W - padX * 2 - gap * (cols - 1)) / cols;
        bx = padX + col * (bw + gap);
        by = 54 + r * (btnH + 6);
      } else {
        bw = (W - padX * 2 - gap * 4) / 5;
        bx = padX + idx * (bw + gap);
        by = 54;
      }
      var active = idx === cur;
      var colr = item.good ? BP : BROWN;
      svg.appendChild(k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: active ? colr : BG, stroke: active ? colr : RULE, "stroke-width": active ? 1.8 : 1.1
      }));
      svg.appendChild(T(bx + bw / 2, by + 20, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "middle", "font-weight": active ? 700 : 500, fill: active ? "var(--on-accent)" : INK
      }));
      var hit = k.S("rect", {
        x: bx, y: by, width: bw, height: btnH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，可见工具 " + item.vis + " 个，Schema 占 " + calc(item).toks + " tokens"
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cur = (idx + 1) % CONFIGS.length; draw(true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cur = (idx + CONFIGS.length - 1) % CONFIGS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Horizontal Bar Chart: Visible tools (0 -> 85) with 30–50 shaded inflection band
    var chY = mob ? 132 : 100;
    var chH = mob ? 286 : 254;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));
    svg.appendChild(T(padX + 12, chY + 21, mob ? "可见工具数与 Schema 税（棕影=30–50 拐点）" : "单步可见工具数与 Schema Token 占用（棕影区 = 30–50 经验拐点）", 11.5, { "font-weight": 700, fill: INK }));

    var axL = padX + (mob ? 76 : 128), axR = W - padX - (mob ? 18 : 28);
    var axW = axR - axL;
    var maxN = 85;
    var rowY0 = chY + 38, rowStep = mob ? 44 : 38, barH = 22;
    var axisY = rowY0 + CONFIGS.length * rowStep + 2;

    // 30-50 shaded empirical inflection band (from t3q4)
    var x30 = axL + (30 / maxN) * axW, x50 = axL + (50 / maxN) * axW;
    svg.appendChild(k.S("rect", { x: x30, y: rowY0 - 6, width: x50 - x30, height: axisY - rowY0 + 6, fill: "var(--svg-tint-brown)" }));
    svg.appendChild(k.S("line", { x1: x30, y1: rowY0 - 6, x2: x30, y2: axisY, stroke: BROWN, "stroke-width": 1, "stroke-dasharray": "4,3" }));
    svg.appendChild(k.S("line", { x1: x50, y1: rowY0 - 6, x2: x50, y2: axisY, stroke: BROWN, "stroke-width": 1, "stroke-dasharray": "4,3" }));

    [0, 20, 40, 60, 80].forEach(function (v) {
      var gx = axL + (v / maxN) * axW;
      svg.appendChild(T(gx, axisY + 15, v + " 个", 11.5, { "text-anchor": v === 0 ? "start" : (v === 80 ? "end" : "middle"), fill: MUTE }));
    });

    CONFIGS.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var st = calc(item);
      var active = idx === cur;
      var bw = Math.max(8, (item.vis / maxN) * axW);
      var col = item.good ? BP : BROWN;

      if (active) {
        svg.appendChild(k.S("rect", {
          x: padX + 4, y: ry - 5, width: W - padX * 2 - 8, height: barH + 10, rx: 6,
          fill: item.good ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)", stroke: col, "stroke-width": 1.3
        }));
      }
      svg.appendChild(T(axL - 8, ry + 15, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "end", "font-weight": active ? 700 : 500, fill: active ? col : INK
      }));
      svg.appendChild(k.S("rect", {
        x: axL, y: ry, width: bw, height: barH, rx: 3,
        fill: active ? col : (item.good ? "var(--svg-bar-blue-mid)" : "var(--svg-bar-brown-mid)")
      }));

      var valStr = item.vis + " 个 · " + (st.toks / 1000).toFixed(1) + "k";
      var inside = bw > (mob ? 92 : 120);
      svg.appendChild(T(inside ? axL + bw - 6 : axL + bw + 6, ry + 15, mob ? item.vis + "个/" + (st.toks / 1000).toFixed(1) + "k" : valStr + " (" + st.pct.toFixed(0) + "%)", 11.5, {
        "text-anchor": inside ? "end" : "start", "font-weight": active ? 700 : 400, fill: inside ? (active ? "var(--on-accent)" : INK) : (active ? col : MUTE)
      }));
    });

    // Bottom takeaway
    var botY = chY + chH + 14;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", {
      x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7,
      fill: c.good ? "var(--svg-tint-blue)" : "var(--svg-tint-brown)",
      stroke: c.good ? BP : BROWN, "stroke-width": 1.2
    }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 23, c.descM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 45, c.descM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, botY + 71, "另解：沙箱内代码调用 SDK（压成单编程动作）。", 11.5, { "font-weight": 600, fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, botY + 26, c.name + "：" + c.descD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 50, "设计铁律：参数少而扁（用枚举忌自由文本）；返回值精简分页；规模大时按用户意图分层或沙箱 Code-SDK。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("单步可见工具 / Schema 占用", c.vis + " 个（约 " + m.toks + " tokens 示意）");
    k.addStat("占 32k 上下文比例", m.pct.toFixed(1) + "%（" + c.hops + " 跳选择）");
    k.addStat("选型风险评估", c.zone);
    k.note.textContent = "点选不同工具规模与分层路由：对比 80 工具全扁平吃掉 45% 上下文，而按意图分层如何压低 82.5% Schema 开销。";

    if (restoreFocus) {
      var el = svg.querySelector('[data-idx="' + cur + '"]');
      if (el) el.focus();
    }
  }

  draw(false);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(false); }
  });
};
