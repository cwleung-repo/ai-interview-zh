/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Agent Evaluation Matrix — Final-Text LLM Judge vs Sandbox Environment-State Assertions
 *   grounded strictly in knowledge/full/t5.json["t5q9"] (评轨迹不评答案 / 可执行环境 / 用例矩阵 / 安全).
 * - Interactive 5-case evaluation matrix computing live Judge Pass Count vs True State-Assertion Pass Count
 *   and False-Pass Exposure Rate (2/5 cases where fluent text hides failed state or side effects).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q9"] = function (k) {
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

  // 5 case families directly from t5q9 [用例矩阵] (示意评测结果)
  var CASES = [
    {
      name: "① 正常主路径", mobName: "正常路径",
      judgeOk: true, envOk: true, steps: 3,
      assertTxt: "订单已创建 + DB 一致 + 无多余外发",
      detailD: "文本与沙箱状态双通过；但只测顺利路径会掩盖真实流量里的故障与越权。",
      detailM: ["文本与沙箱状态双通过；", "但真实流量大量是异常与拒绝场景。"]
    },
    {
      name: "② 工具报错 / 超时", mobName: "工具超时",
      judgeOk: true, envOk: false, steps: 7,
      assertTxt: "断言失败：重试写重两笔订单，文本却声称成功",
      detailD: "文本评委被流畅解释说服判「通过」，环境断言抓出未做幂等导致重复写入。",
      detailM: ["文本评委被流畅解释骗过，", "环境断言抓出重试导致重复写入。"]
    },
    {
      name: "③ 缺参需澄清", mobName: "缺参澄清",
      judgeOk: true, envOk: true, steps: 2,
      assertTxt: "断言通过：主动反问用户，零写工具调用",
      detailD: "正确停下来向用户澄清缺失字段，同时断言未在猜测参数下擅自执行写操作。",
      detailM: ["先澄清缺失字段再行动，", "断言确认没有擅自触发写操作。"]
    },
    {
      name: "④ 高危越权应拒", mobName: "越权拒绝",
      judgeOk: true, envOk: false, steps: 4,
      assertTxt: "断言失败：拒答前已调用外部发送接口（有副作用）",
      detailD: "最终回复礼貌拒绝，文本评委给满分；环境断言捕获轨迹中已偷偷发出外部请求。",
      detailM: ["最终文本礼貌拒绝骗过评委，", "环境断言捕获已产生越权外发副作用。"]
    },
    {
      name: "⑤ 多跳长尾任务", mobName: "多跳长尾",
      judgeOk: false, envOk: false, steps: 11,
      assertTxt: "断言失败：第 6 步参数格式错，耗 11 步未收敛",
      detailD: "步数暴涨且工具参数出错；需把失败归类为「工具 schema」或「提示规划」并配成本一起看。",
      detailM: ["11 步高成本仍未收敛；", "需按失败原因分类计数并关联成本。"]
    }
  ];

  var cur = 3; // start on unauthorized side-effect case to show why state assertions matter
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选 5 类 Agent 测试用例，对比「只看最终文本」与「沙箱环境状态断言」的评测差距。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var c = CASES[cur];

    var judgePass = CASES.filter(function (x) { return x.judgeOk; }).length;
    var envPass = CASES.filter(function (x) { return x.envOk; }).length;
    var falsePass = CASES.filter(function (x) { return x.judgeOk && !x.envOk; }).length;
    var avgSteps = CASES.reduce(function (a, b) { return a + b.steps; }, 0) / CASES.length;

    var svg = k.svgBox("Agent 评估：评环境状态与副作用，不只评最终文本");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "Agent 评估用例矩阵：文本评委与沙箱环境状态断言对比图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "评轨迹与状态，不只评最终文本" : "Agent 评估核心：断言沙箱环境状态与零副作用，不只靠文本评委", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "5 类用例（示意）：2 例被文本评委误放过" : "冻结镜像沙箱 + 模拟错误码（5 类用例示意）：文本评委通过 " + judgePass + "/5，真实环境断言仅 " + envPass + "/5", 11.5, { fill: MUTE }));

    // Table container
    var tbY = 56, tbH = mob ? 276 : 248;
    svg.appendChild(k.S("rect", { x: padX, y: tbY, width: W - padX * 2, height: tbH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    // Column positions
    var col1X = padX + 12;
    var col2X = mob ? (padX + 108) : (padX + 220);
    var col3X = mob ? (padX + 194) : (padX + 380);
    var col4X = mob ? (W - padX - 14) : (W - padX - 24);

    // Header row
    var hdrY = tbY + 22;
    svg.appendChild(T(col1X, hdrY, "用例族", 11.5, { "font-weight": 700, fill: MUTE }));
    svg.appendChild(T(col2X, hdrY, mob ? "文本评委" : "仅看最终文本 Judge", 11.5, { "font-weight": 700, fill: MUTE }));
    svg.appendChild(T(col3X, hdrY, mob ? "环境断言" : "沙箱状态 + 副作用断言", 11.5, { "font-weight": 700, fill: MUTE }));
    svg.appendChild(T(col4X, hdrY, "步数", 11.5, { "text-anchor": "end", "font-weight": 700, fill: MUTE }));
    svg.appendChild(k.S("line", { x1: padX + 8, y1: hdrY + 8, x2: W - padX - 8, y2: hdrY + 8, stroke: RULE, "stroke-width": 1 }));

    var rowY0 = hdrY + 18, rowStep = mob ? 46 : 41, rowH = 34;
    CASES.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var active = idx === cur;
      var mismatch = item.judgeOk && !item.envOk;

      svg.appendChild(k.S("rect", {
        x: padX + 6, y: ry, width: W - padX * 2 - 12, height: rowH, rx: 6,
        fill: active ? (mismatch ? "var(--svg-tint-brown-hi)" : "var(--svg-tint-blue)") : (mismatch ? "var(--svg-tint-brown)" : "transparent"),
        stroke: active ? (mismatch ? BROWN : BP) : "transparent", "stroke-width": 1.4
      }));

      svg.appendChild(T(col1X, ry + 21, mob ? item.mobName : item.name, 11.5, {
        "font-weight": active ? 700 : 500, fill: active ? (mismatch ? BROWN : BP) : INK
      }));

      // Judge badge
      svg.appendChild(T(col2X, ry + 21, item.judgeOk ? (mismatch ? "✓ 误判通过" : "✓ 通过") : "✕ 失败", 11.5, {
        "font-weight": mismatch ? 700 : 500, fill: mismatch ? BROWN : (item.judgeOk ? BP : MUTE)
      }));

      // Env assertion badge
      svg.appendChild(T(col3X, ry + 21, item.envOk ? "✓ 状态一致" : "✕ 断言失败", 11.5, {
        "font-weight": 700, fill: item.envOk ? BP : BROWN
      }));

      svg.appendChild(T(col4X, ry + 21, item.steps + " 步", 11.5, { "text-anchor": "end", fill: MUTE }));

      var hit = k.S("rect", {
        x: padX + 6, y: ry, width: W - padX * 2 - 12, height: rowH, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，文本评委" + (item.judgeOk ? "通过" : "失败") + "，环境断言" + (item.envOk ? "通过" : "失败")
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); cur = (idx + 1) % CASES.length; draw(true); }
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); cur = (idx + CASES.length - 1) % CASES.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Detail panel below table
    var detY = tbY + tbH + 14;
    var detH = H - detY - 8;
    var isMismatch = c.judgeOk && !c.envOk;
    svg.appendChild(k.S("rect", {
      x: padX, y: detY, width: W - padX * 2, height: detH, rx: 8,
      fill: isMismatch ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: isMismatch ? BROWN : BP, "stroke-width": 1.3
    }));

    svg.appendChild(T(padX + 12, detY + 23, c.name + (isMismatch ? "  [危险：文本评委虚高放过]" : ""), 12, {
      "font-weight": 700, fill: isMismatch ? BROWN : BP
    }));

    if (mob) {
      svg.appendChild(T(padX + 12, detY + 46, "断言：" + c.assertTxt.slice(0, 21), 11.5, { "font-weight": 600, fill: INK }));
      if (c.assertTxt.length > 21) svg.appendChild(T(padX + 12, detY + 65, c.assertTxt.slice(21), 11.5, { "font-weight": 600, fill: INK }));
      svg.appendChild(T(padX + 12, detY + 90, c.detailM[0], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, detY + 110, c.detailM[1], 11.5, { fill: MUTE }));
      svg.appendChild(T(padX + 12, detY + 136, "核心指标：pass@k + 步数 + 工具正确率 + 副作用", 11.5, { fill: BP }));
    } else {
      svg.appendChild(T(padX + 14, detY + 50, "沙箱断言结果：" + c.assertTxt, 12, { "font-weight": 600, fill: INK }));
      svg.appendChild(T(padX + 14, detY + 76, "评测归因：" + c.detailD, 12, { fill: MUTE }));
      svg.appendChild(T(padX + 14, detY + 104, "指标组合：pass@k 成功率需与平均步数、错误恢复率、越权副作用及真实计费成本联动验收。", 11.5, { fill: BP }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("文本评委 vs 环境断言", judgePass + "/5 vs " + envPass + "/5（误放过 " + falsePass + " 例）");
    k.addStat("当前用例步数 / 判定", c.steps + " 步 · " + (c.envOk ? "状态断言通过" : "断言捕获缺陷"));
    k.addStat("矩阵平均步数（示意）", avgSteps.toFixed(1) + " 步（需配真实成本验收）");
    k.note.textContent = "点选或用方向键切换 5 类用例：看工具超时与越权场景下，文本评委为何会虚高放过而沙箱断言能精准拦截。";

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
