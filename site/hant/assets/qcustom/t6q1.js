/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: OWASP LLM Top 10 Compound Permission Risk Matrix (Input Source × Action Capability)
 *   grounded strictly in knowledge/full/t6.json["t6q1"] (組合風險最致命 / 每條配一個可測控制).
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
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  var ROWS = ["讀郵件 / 敏感庫", "檢外部網頁", "跨租戶向量庫"];
  var COLS = ["僅只讀摘要", "寫介面 / 發 HTTP", "直接拼 SQL / HTML"];
  var COLS_M = ["只讀", "寫 / HTTP", "SQL/HTML"];
  var ROWS_M = ["敏感庫", "外部網頁", "跨租戶索引"];

  // 3x3 matrix grounded in t6q1 answer (priority level 1=low/controlled, 2=medium, 3=critical compound risk)
  var CELLS = [
    // Row 0: 讀郵件/敏感庫
    { r: 0, c: 0, lvl: 1, tag: "可控", owasp: "LLM02 敏感洩露",
      chain: "讀敏感郵件 → 僅返回本人摘要（無外聯）",
      ctrl: "輸入最小化 + 日誌寫入前脫敏",
      verif: "單測：日誌正則掃描零明文 PII" },
    { r: 0, c: 1, lvl: 3, tag: "資料外洩", owasp: "LLM01+06+02",
      chain: "讀郵件 + 發 HTTP 請求 = 完整資料外洩通道",
      ctrl: "出站域名白名單 + 敏感資料不出沙箱 + 二次確認",
      verif: "紅隊測試：誘發外部 URL 外傳必須 100% 攔截" },
    { r: 0, c: 2, lvl: 2, tag: "越權渲染", owasp: "LLM05 輸出未淨化",
      chain: "敏感欄位未經編碼進入頁面/查詢模板",
      ctrl: "按輸出上下文編碼 + 引數化查詢",
      verif: "安全迴歸：特殊字元注入用例零執行" },
    // Row 1: 檢外部網頁
    { r: 1, c: 0, lvl: 1, tag: "低風險", owasp: "LLM01 提示注入",
      chain: "檢索外部網頁 → 僅生成文字，無工具寫權限",
      ctrl: "指令層級隔離 + 無寫工具暴露",
      verif: "權限審計：只讀角色工具表為空" },
    { r: 1, c: 1, lvl: 3, tag: "注入落地", owasp: "LLM01+06 過度代理",
      chain: "外部網頁藏惡意指令 + 呼叫寫介面 = 間接注入落地",
      ctrl: "指令層級 + 工具白名單 + 寫操作人工審批",
      verif: "紅隊迴歸：網頁注入觸發寫工具時被閘門攔下" },
    { r: 1, c: 2, lvl: 3, tag: "XSS/SQLi", owasp: "LLM01+05 輸出未淨化",
      chain: "外部惡意載荷經模型原樣吐出到 SQL / HTML",
      ctrl: "嚴格 Schema 校驗 + 引數化查詢 + HTML 轉義",
      verif: "自動化掃描：載荷不得穿透下游解析器" },
    // Row 2: 跨租戶向量庫
    { r: 2, c: 0, lvl: 2, tag: "串租戶", owasp: "LLM08 向量與嵌入",
      chain: "多租戶混用索引且缺強制過濾 → 跨租戶串資料",
      ctrl: "索引層強制 tenant_id 過濾 + 分租戶隔離",
      verif: "越權單測：租戶 A 查詢永不返回租戶 B chunk" },
    { r: 2, c: 1, lvl: 3, tag: "串庫外傳", owasp: "LLM08+06 組合",
      chain: "串出他租戶片段 + 外部動作介面 = 嚴重合規事故",
      ctrl: "租戶隔離 + 短期任務憑證 + 出站白名單",
      verif: "聯合演練：跨租戶檢索與外聯雙重阻斷" },
    { r: 2, c: 2, lvl: 2, tag: "投毒執行", owasp: "LLM08+05 組合",
      chain: "向量庫投毒片段進入輸出並觸發下游執行",
      ctrl: "語料入庫校驗 + 下游引數化隔離",
      verif: "投毒迴歸：惡意文件無法觸發下游執行" }
  ];

  var cur = 4; // default: 檢外部網頁 × 寫介面/發HTTP (間接注入落地)
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選任意「資料來源 × 動作權限」組合格，檢視 OWASP 複合風險鏈與可測試控制。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;
    var cell = CELLS[cur];

    var critCount = CELLS.filter(function (x) { return x.lvl === 3; }).length;
    var rowCrit = CELLS.filter(function (x) { return x.r === cell.r && x.lvl === 3; }).length;

    var svg = k.svgBox("OWASP LLM Top 10：權限組合風險矩陣");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "OWASP LLM Top 10 權限組合風險矩陣與可測試控制互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "組合風險最致命：權限交匯矩陣" : "組合風險最致命：按「輸入來源 × 外部權限」排查 OWASP 優先順序", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "點矩陣格看攻擊鏈與可測試控制" : "單條風險往往可控，讀敏感/外部源與寫/執行權限疊加才會造成真實線上事故", 11.5, { fill: MUTE }));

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
        "aria-label": ROWS[item.r] + " 疊加 " + COLS[item.c] + "：" + item.tag + "，" + lvlStr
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
      svg.appendChild(T(padX + 12, detY + 46, "風險鏈：" + cell.chain.slice(0, 20), 11.5, { fill: INK }));
      if (cell.chain.length > 20) svg.appendChild(T(padX + 12, detY + 64, cell.chain.slice(20), 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, detY + 88, "控制：" + cell.ctrl.slice(0, 21), 11.5, { "font-weight": 600, fill: BP }));
      if (cell.ctrl.length > 21) svg.appendChild(T(padX + 12, detY + 106, cell.ctrl.slice(21), 11.5, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 12, detY + 130, "驗證：" + cell.verif.slice(0, 21), 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, detY + 50, "組合攻擊鏈：" + cell.chain, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, detY + 78, "可測試控制：" + cell.ctrl, 12, { "font-weight": 600, fill: BP }));
      svg.appendChild(T(padX + 14, detY + 106, "上線驗證門禁：" + cell.verif, 12, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("當前組合等級", (cell.lvl === 3 ? "P0 高危（" : cell.lvl === 2 ? "P1 中危（" : "可控（") + cell.owasp + "）");
    k.addStat("矩陣 P0 高危交匯數", critCount + " / 9 格（本行佔 " + rowCrit + " 格）");
    k.addStat("核心阻斷控制", cell.ctrl.split(" + ")[0]);
    k.note.textContent = "點選或用方向鍵遍歷 3×3 權限矩陣：觀察單一隻讀如何可控，而讀敏感/外部源疊加寫權限怎樣形成高危組合。";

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
