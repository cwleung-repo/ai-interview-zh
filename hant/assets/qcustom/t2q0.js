window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q0"] = function (k) {
  k.ctrls.innerHTML = "";

  var mob = window.innerWidth <= 640;
  var W = mob ? 360 : 720;
  var H = 430;
  var rows = mob ? [104, 158, 200, 238, 290, 332, 370] : [100, 156, 198, 236, 290, 332, 370];
  var badgeX = mob ? 232 : 330;
  var badgeW = mob ? 58 : 64;

  // 真實層級：1 個 H1 → 2 個 H2 → 4 個葉子；只有葉子有 chunk
  var nodes = [
    { id: 0, parent: -1, kind: "H1", tag: "H1", label: "第 3 章 檢索增強生成", short: "第 3 章", row: 0 },
    { id: 1, parent: 0, kind: "H2", tag: "H2", label: "3.1 切塊策略", short: "3.1", row: 1 },
    { id: 3, parent: 1, kind: "葉", tag: "葉", label: "段落 · 語意邊界", short: "葉 1", row: 2, chunk: 1 },
    { id: 4, parent: 1, kind: "葉", tag: "葉", label: "表格 · 引數對照", short: "葉 2", row: 3, chunk: 2 },
    { id: 2, parent: 0, kind: "H2", tag: "H2", label: "3.2 召回評估", short: "3.2", row: 4 },
    { id: 5, parent: 2, kind: "葉", tag: "葉", label: "段落 · recall@k", short: "葉 3", row: 5, chunk: 3 },
    { id: 6, parent: 2, kind: "葉", tag: "葉", label: "程式碼 · 評估指令碼", short: "葉 4", row: 6, chunk: 4 }
  ];

  var byId = {};
  nodes.forEach(function (n) {
    n.y = rows[n.row];
    n.cx = n.kind === "H1" ? (mob ? 12 : 36) : (n.kind === "H2" ? (mob ? 38 : 104) : (mob ? 64 : 172));
    byId[n.id] = n;
  });

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點葉子：它和 H1、H2 祖先一起亮；點 H2：只亮路徑，chunk 數不變。";

  var svg = k.svgBox("檔案解析樹：H1 → 2 個 H2 → 4 個葉子；只有 4 個葉子產生 chunk");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "檔案解析樹：H1 第 3 章 → 2 個 H2 → 4 個葉子；只有葉子切成 chunk 1 到 4");
  var ttl = svg.querySelector("title");
  if (ttl && ttl.parentNode) ttl.parentNode.removeChild(ttl);

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  if (mob) {
    T(14, 24, "4 個葉子 → 4 個 chunk", 16, { fill: "var(--ink)", "font-weight": 700 });
    T(14, 46, "2 個 H2 不切塊，只留路徑", 16, { fill: "var(--ink)", "font-weight": 700 });
    T(14, 66, "H1 → H2 → 葉：只有葉子切塊", 12, { fill: "var(--ink-mute)" });
  } else {
    T(14, 28, "4 個葉子 → 4 個 chunk；2 個 H2 只留路徑", 18, { fill: "var(--ink)", "font-weight": 700 });
    T(14, 51, "H1 → H2 → 葉：切塊只發生在葉子，H1/H2 寫進每個 chunk 的 metadata。", 12, { fill: "var(--ink-mute)" });
  }

  var selId = 3, focusKey = "";

  function pathOf(n) {
    var p = [n.id], cur = n.parent;
    while (cur >= 0) { p.push(cur); cur = byId[cur].parent; }
    return p;
  }
  function pathNames(n) {
    var names = [], cur = n;
    while (cur) { names.push(cur.short); cur = cur.parent >= 0 ? byId[cur.parent] : null; }
    return names.reverse().join(" › ");
  }

  function bind(node, key, label, fn) {
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", label);
    node.setAttribute("pointer-events", "all");
    node.addEventListener("click", function (e) { e.preventDefault(); fn(); });
    node.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); fn(); }
    });
    node.addEventListener("focus", function () { focusKey = key; update(); });
    node.addEventListener("blur", function () { if (focusKey === key) focusKey = ""; update(); });
  }

  // 底色與整列命中區
  nodes.forEach(function (n) {
    var hl = k.S("rect", { x: 6, y: n.y - (mob ? 19 : 16), width: W - 12, height: mob ? 38 : 32, fill: "var(--blueprint)", opacity: 0, "pointer-events": "none" });
    svg.appendChild(hl);
    n.hl = hl;
    var hit = k.S("rect", { x: 6, y: n.y - (mob ? 19 : 16), width: W - 12, height: mob ? 38 : 32, fill: "transparent", stroke: "none", "stroke-width": 1.6 });
    svg.appendChild(hit);
    bind(hit, "n" + n.id, (n.kind === "H1" ? "標題 H1 " : n.kind === "H2" ? "標題 H2 " : "葉子 ") + n.label + (n.chunk ? "，chunk " + n.chunk : "，不切塊"), (function (nn) { return function () { selId = nn; update(); }; })(n.id));
    n.hit = hit;
  });

  // 連線線：主幹 + 分叉，選中路徑時一起亮
  var edges = [];
  nodes.forEach(function (p) {
    var kids = nodes.filter(function (n) { return n.parent === p.id; });
    if (!kids.length) return;
    var trunkX = p.cx + 13, top = p.y + 5, bot = kids[kids.length - 1].y - 5;
    var trunk = k.S("line", { x1: trunkX, y1: top, x2: trunkX, y2: bot, stroke: "var(--rule-soft)", "stroke-width": 1, "pointer-events": "none" });
    svg.appendChild(trunk);
    edges.push({ el: trunk, children: kids.map(function (n) { return n.id; }) });
    kids.forEach(function (n) {
      var branch = k.S("line", { x1: trunkX, y1: n.y - 5, x2: n.cx, y2: n.y - 5, stroke: "var(--rule-soft)", "stroke-width": 1, "pointer-events": "none" });
      svg.appendChild(branch);
      edges.push({ el: branch, child: n.id });
    });
  });

  // 節點：型別 chip + 標籤 + 只有葉子有的 chunk 徽章
  nodes.forEach(function (n) {
    var chip = k.S("rect", { x: n.cx, y: n.y - 15, width: 26, height: 20, fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1, "pointer-events": "none" });
    svg.appendChild(chip); n.chip = chip;
    var chipTxt = T(n.cx + 13, n.y - 1, n.tag, 11.5, { "text-anchor": "middle", fill: "var(--ink-mute)" });
    n.chipTxt = chipTxt;
    var lbl = T(n.cx + 32, n.y, n.label, mob ? 12.5 : 13, { fill: "var(--ink)" });
    n.lbl = lbl;
    if (n.chunk) {
      var badge = k.S("rect", { x: badgeX, y: n.y - 15, width: badgeW, height: 20, fill: "var(--blueprint)", "pointer-events": "none" });
      svg.appendChild(badge); n.badge = badge;
      T(badgeX + badgeW / 2, n.y - 1, "chunk " + n.chunk, 11.5, { "text-anchor": "middle", fill: "#fff", "font-weight": 700 });
    }
  });

  // 唯一的註解：H2 不切塊
  T(mob ? 176 : 250, mob ? 160 : 154, mob ? "← H2 不切塊" : "← H2 不切塊（只進 metadata）", 12, { fill: "var(--blueprint)", "font-weight": 700 });

  T(14, mob ? 406 : 408, "4 個 chunk ← 4 個葉子；H1/H2 只進 metadata。", 12, { fill: "var(--ink-mute)" });

  function update() {
    var node = byId[selId];
    var path = pathOf(node);
    nodes.forEach(function (n) {
      var on = path.indexOf(n.id) >= 0;
      var sel = n.id === selId;
      n.hl.setAttribute("opacity", sel ? 0.1 : (on ? 0.05 : 0));
      n.chip.style.fill = on ? "var(--blueprint)" : "var(--bg-surface)";
      n.chip.style.stroke = on ? "var(--blueprint)" : "var(--rule-soft)";
      n.chipTxt.style.fill = on ? "#fff" : "var(--ink-mute)";
      n.lbl.style.fontWeight = on ? "700" : "400";
      n.hit.style.stroke = (focusKey === ("n" + n.id) || sel) ? "var(--blueprint)" : "none";
      n.hit.style.fill = (focusKey === ("n" + n.id)) ? "rgba(53,83,255,.08)" : "transparent";
    });
    edges.forEach(function (e) {
      var on = e.child != null ? path.indexOf(e.child) >= 0
        : e.children.some(function (id) { return path.indexOf(id) >= 0; });
      e.el.style.stroke = on ? "var(--blueprint)" : "var(--rule-soft)";
      e.el.setAttribute("stroke-width", on ? 1.8 : 1);
    });
    k.clearStats();
    k.addStat("選中", node.kind + " · " + node.label);
    k.addStat("路徑", pathNames(node));
    k.addStat("chunk", node.chunk ? "#" + node.chunk : "不切塊");
    k.addStat("chunk 總數", "4（4 個葉子）");
  }

  k.show(svg);
  update();
  k.note.textContent = "H1 與 H2 只是路徑：4 個葉子各產生一個 chunk，標題層級寫進每個 chunk 的 metadata；點 H2 只亮祖先鏈，chunk 數不變。示意：1 個 H1、2 個 H2、4 個葉子；真實檔案層級更深，切塊粒度與重疊由策略決定。";
};
