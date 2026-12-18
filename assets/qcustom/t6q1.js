/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: OWASP LLM Top 10 Compound Permission Risk Matrix (Input Source × Action Capability)
 *   grounded strictly in knowledge/full/t6.json["t6q1"] (组合风险最致命 / 每条配一个可测控制).
 * - Exact answer scenarios: read mail + HTTP out = exfiltration; external web + write API = indirect injection;
 *   untrusted output + SQL/HTML sink = improper output handling; cross-tenant index + no filter = vector leakage.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q1"] = function (k) {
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

  var ROWS = ["读邮件 / 敏感库", "检外部网页", "跨租户向量库"];
  var COLS = ["仅只读摘要", "写接口 / 发 HTTP", "直接拼 SQL / HTML"];
  var COLS_M = ["只读", "写 / HTTP", "SQL/HTML"];
  var ROWS_M = ["敏感库", "外部网页", "跨租户索引"];

  // 3x3 matrix grounded in t6q1 answer (priority level 1=low/controlled, 2=medium, 3=critical compound risk)
  var CELLS = [
    // Row 0: 读邮件/敏感库
    { r: 0, c: 0, lvl: 1, tag: "可控", owasp: "LLM02 敏感泄露",
      chain: "读敏感邮件 → 仅返回本人摘要（无外联）",
      ctrl: "输入最小化 + 日志写入前脱敏",
      verif: "单测：日志正则扫描零明文 PII" },
    { r: 0, c: 1, lvl: 3, tag: "数据外泄", owasp: "LLM01+06+02",
      chain: "读邮件 + 发 HTTP 请求 = 完整数据外泄通道",
      ctrl: "出站域名白名单 + 敏感数据不出沙箱 + 二次确认",
      verif: "红队测试：诱发外部 URL 外传必须 100% 拦截" },
    { r: 0, c: 2, lvl: 2, tag: "越权渲染", owasp: "LLM05 输出未净化",
      chain: "敏感字段未经编码进入页面/查询模板",
      ctrl: "按输出上下文编码 + 参数化查询",
      verif: "安全回归：特殊字符注入用例零执行" },
    // Row 1: 检外部网页
    { r: 1, c: 0, lvl: 1, tag: "低风险", owasp: "LLM01 提示注入",
      chain: "检索外部网页 → 仅生成文本，无工具写权限",
      ctrl: "指令层级隔离 + 无写工具暴露",
      verif: "权限审计：只读角色工具表为空" },
    { r: 1, c: 1, lvl: 3, tag: "注入落地", owasp: "LLM01+06 过度代理",
      chain: "外部网页藏恶意指令 + 调用写接口 = 间接注入落地",
      ctrl: "指令层级 + 工具白名单 + 写操作人工审批",
      verif: "红队回归：网页注入触发写工具时被闸门拦下" },
    { r: 1, c: 2, lvl: 3, tag: "XSS/SQLi", owasp: "LLM01+05 输出未净化",
      chain: "外部恶意载荷经模型原样吐出到 SQL / HTML",
      ctrl: "严格 Schema 校验 + 参数化查询 + HTML 转义",
      verif: "自动化扫描：载荷不得穿透下游解析器" },
    // Row 2: 跨租户向量库
    { r: 2, c: 0, lvl: 2, tag: "串租户", owasp: "LLM08 向量与嵌入",
      chain: "多租户混用索引且缺强制过滤 → 跨租户串数据",
      ctrl: "索引层强制 tenant_id 过滤 + 分租户隔离",
      verif: "越权单测：租户 A 查询永不返回租户 B chunk" },
    { r: 2, c: 1, lvl: 3, tag: "串库外传", owasp: "LLM08+06 组合",
      chain: "串出他租户片段 + 外部动作接口 = 严重合规事故",
      ctrl: "租户隔离 + 短期任务凭证 + 出站白名单",
      verif: "联合演练：跨租户检索与外联双重阻断" },
    { r: 2, c: 2, lvl: 2, tag: "投毒执行", owasp: "LLM08+05 组合",
      chain: "向量库投毒片段进入输出并触发下游执行",
      ctrl: "语料入库校验 + 下游参数化隔离",
      verif: "投毒回归：恶意文档无法触发下游执行" }
  ];

  var cur = 4; // default: 检外部网页 × 写接口/发HTTP (间接注入落地)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点选任意「数据源 × 动作权限」组合格，查看 OWASP 复合风险链与可测试控制。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;
    var cell = CELLS[cur];

    var critCount = CELLS.filter(function (x) { return x.lvl === 3; }).length;
    var rowCrit = CELLS.filter(function (x) { return x.r === cell.r && x.lvl === 3; }).length;

    var svg = k.svgBox("OWASP LLM Top 10：权限组合风险矩阵");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "OWASP LLM Top 10 权限组合风险矩阵与可测试控制交互图");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "组合风险最致命：权限交汇矩阵" : "组合风险最致命：按「输入来源 × 外部权限」排查 OWASP 优先级", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "点矩阵格看攻击链与可测试控制" : "单条风险往往可控，读敏感/外部源与写/执行权限叠加才会造成真实线上事故", 11.5, { fill: MUTE }));

    // 3x3 Matrix
    var matY = 62;
    var rowLabW = mob ? 76 : 124;
    var colHdrH = 26;
    var gap = mob ? 6 : 10;
    var gridW = W - padX * 2 - rowLabW;
    var cellW = (gridW - gap * 2) / 3;
    var cellH = mob ? 58 : 56;

    // Column headers
    for (var ci = 0; ci < 3; ci++) {
      var cx = padX + rowLabW + ci * (cellW + gap) + cellW / 2;
      svg.appendChild(T(cx, matY + 16, mob ? COLS_M[ci] : COLS[ci], 11.5, { "text-anchor": "middle", "font-weight": 700, fill: INK }));
    }
    // Row headers
    for (var ri = 0; ri < 3; ri++) {
      var ry = matY + colHdrH + ri * (cellH + gap) + cellH / 2 + 4;
      svg.appendChild(T(padX + rowLabW - 8, ry, mob ? ROWS_M[ri] : ROWS[ri], 11.5, { "text-anchor": "end", "font-weight": 600, fill: INK }));
    }

    // Cells
    CELLS.forEach(function (item, idx) {
      var x = padX + rowLabW + item.c * (cellW + gap);
      var y = matY + colHdrH + item.r * (cellH + gap);
      var active = idx === cur;
      var fillCol = item.lvl === 3 ? "var(--svg-tint-brown-hi)" : (item.lvl === 2 ? "var(--svg-tint-blue)" : "var(--svg-tint-blue)");
      var strokeCol = active ? BP : (item.lvl === 3 ? BROWN : RULE);
      var lvlStr = item.lvl === 3 ? "P0 高危" : (item.lvl === 2 ? "P1 中危" : "可控");

      svg.appendChild(k.S("rect", {
        x: x, y: y, width: cellW, height: cellH, rx: 7,
        fill: active ? BP : fillCol,
        stroke: strokeCol,
        "stroke-width": active ? 2.4 : 1.2
      }));
      svg.appendChild(T(x + cellW / 2, y + 24, item.tag, 12, {
        "text-anchor": "middle", "font-weight": 700,
        fill: active ? "var(--on-accent)" : (item.lvl === 3 ? BROWN : INK)
      }));
      svg.appendChild(T(x + cellW / 2, y + 44, lvlStr, 11.5, {
        "text-anchor": "middle",
        fill: active ? "var(--on-accent-soft)" : MUTE
      }));

      var hit = k.S("rect", {
        x: x, y: y, width: cellW, height: cellH, rx: 7,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": ROWS[item.r] + " 叠加 " + COLS[item.c] + "：" + item.tag + "，" + lvlStr
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        var nr = item.r, nc = item.c;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); return; }
        if (e.key === "ArrowRight") nc = (nc + 1) % 3;
        else if (e.key === "ArrowLeft") nc = (nc + 2) % 3;
        else if (e.key === "ArrowDown") nr = (nr + 1) % 3;
        else if (e.key === "ArrowUp") nr = (nr + 2) % 3;
        else return;
        e.preventDefault();
        cur = nr * 3 + nc;
        draw(true);
      });
      svg.appendChild(hit);
    });

    // Detail panel below matrix
    var detY = matY + colHdrH + 3 * cellH + 2 * gap + 14;
    var detH = H - detY - 8;
    var isCrit = cell.lvl === 3;
    svg.appendChild(k.S("rect", {
      x: padX, y: detY, width: W - padX * 2, height: detH, rx: 8,
      fill: isCrit ? "var(--svg-tint-brown)" : "var(--svg-tint-blue)",
      stroke: isCrit ? BROWN : BP, "stroke-width": 1.3
    }));

    var headerStr = (mob ? ROWS_M[cell.r] + " × " + COLS_M[cell.c] : ROWS[cell.r] + " × " + COLS[cell.c]) + "  [" + cell.owasp + "]";
    svg.appendChild(T(padX + 12, detY + 23, headerStr, mob ? 12 : 13, { "font-weight": 700, fill: isCrit ? BROWN : BP }));

    if (mob) {
      svg.appendChild(T(padX + 12, detY + 46, "风险链：" + cell.chain.slice(0, 20), 11.5, { fill: INK }));
      if (cell.chain.length > 20) svg.appendChild(T(padX + 12, detY + 64, cell.chain.slice(20), 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, detY + 88, "控制：" + cell.ctrl.slice(0, 21), 11.5, { "font-weight": 600, fill: BP }));
      if (cell.ctrl.length > 21) svg.appendChild(T(padX + 12, detY + 106, cell.ctrl.slice(21), 11.5, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 12, detY + 130, "验证：" + cell.verif.slice(0, 21), 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, detY + 50, "组合攻击链：" + cell.chain, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, detY + 78, "可测试控制：" + cell.ctrl, 12, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 14, detY + 106, "上线验证门禁：" + cell.verif, 12, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("当前组合等级", (cell.lvl === 3 ? "P0 高危（" : cell.lvl === 2 ? "P1 中危（" : "可控（") + cell.owasp + "）");
    k.addStat("矩阵 P0 高危交汇数", critCount + " / 9 格（本行占 " + rowCrit + " 格）");
    k.addStat("核心阻断控制", cell.ctrl.split(" + ")[0]);
    k.note.textContent = "点选或用方向键遍历 3×3 权限矩阵：观察单一只读如何可控，而读敏感/外部源叠加写权限怎样形成高危组合。";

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
